'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  ChevronRight,
  RotateCcw,
  Check,
  Car,
} from 'lucide-react';
import { AppHeader } from '@/components/AppHeader';
import { AppFooter } from '@/components/AppFooter';
import { MobileNavBar } from '@/components/MobileNavBar';
import { InternationalComingSoon } from '@/components/InternationalComingSoon';
import { useCountry } from '@/app/context/CountryContext';
import { useSettings } from '@/app/context/SettingsContext';
import { useUiPreferences } from '@/app/context/UiPreferencesContext';
import { resolveAnyCountry } from '@/data/countries';
import { getActiveUser, isListingPaused } from '@/data/userAuth';
import {
  consumeWishlistToast,
  getSavedWishlistItems,
  removeWishlistItem,
  saveWishlistItem,
  setPendingWishlist,
} from '@/data/wishlist';
import { recordClickEvent, recordLead } from '@/data/activityTracker';
import { getWhatsAppTargetUrl } from '@/data/chatEngine';
import { slugify } from '@/data/storefrontEngine';
import { matchesShuttleRoute } from '@/data/marketplaceData';
import { RidoUnifiedSearchCard } from '@/components/search/RidoUnifiedSearchCard';
import {
  isListingBookedOnDates,
  RidoSearchService,
  UnifiedSearchState,
} from '@/components/search/NaturalSearchParser';
import {
  CitySkylineSilhouette,
  resolveFallbackVehicleWebp,
  resolveHeroServiceVehicleWebp,
} from '@/components/ui/VehicleShowcaseVisual';
import {
  RidoCarCard,
  RidoDriverCard,
  RidoIntercityCard,
  RidoMoverCard,
  RidoShuttleCard,
} from '@/components/cards/RidoMarketplaceCards';
import { primeInstantEntities, primeInstantEntity } from '@/lib/instantTransitCache';

const HOME_FEED_CACHE: {
  cars: any[] | null;
  drivers: any[] | null;
  rides: any[] | null;
  shuttles: any[] | null;
  movers: any[] | null;
} = {
  cars: null,
  drivers: null,
  rides: null,
  shuttles: null,
  movers: null,
};

const HOME_FEED_STORAGE_KEY = 'rido_home_feed_snapshot_v4';

function readCachedHomeFeed() {
  if (HOME_FEED_CACHE.cars) return HOME_FEED_CACHE;
  if (typeof window === 'undefined') return HOME_FEED_CACHE;
  try {
    const raw = localStorage.getItem(HOME_FEED_STORAGE_KEY);
    if (!raw) return HOME_FEED_CACHE;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && Array.isArray(parsed.cars)) {
      HOME_FEED_CACHE.cars = parsed.cars;
      if (Array.isArray(parsed.drivers)) HOME_FEED_CACHE.drivers = parsed.drivers;
      if (Array.isArray(parsed.rides)) HOME_FEED_CACHE.rides = parsed.rides;
      if (Array.isArray(parsed.shuttles)) HOME_FEED_CACHE.shuttles = parsed.shuttles;
      if (Array.isArray(parsed.movers)) HOME_FEED_CACHE.movers = parsed.movers;
    }
  } catch {}
  return HOME_FEED_CACHE;
}

function persistCachedHomeFeed() {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(HOME_FEED_STORAGE_KEY, JSON.stringify(HOME_FEED_CACHE));
  } catch {}
}

const POPULAR_CITIES = ['Karachi', 'Lahore', 'Islamabad', 'Rawalpindi', 'Hyderabad', 'Faisalabad', 'Peshawar'];

const POPULAR_C2C_CORRIDORS: Array<{ from: string; to: string }> = [
  { from: 'Karachi', to: 'Hyderabad' },
  { from: 'Lahore', to: 'Islamabad' },
  { from: 'Islamabad', to: 'Murree' },
  { from: 'Islamabad', to: 'Peshawar' },
  { from: 'Lahore', to: 'Faisalabad' },
];

const POPULAR_SHUTTLE_CORRIDORS: Array<{ city: string; from: string; to: string }> = [
  { city: 'Karachi', from: 'Malir', to: 'Clifton' },
  { city: 'Karachi', from: 'Gulshan', to: 'Saddar' },
  { city: 'Karachi', from: 'Johar', to: 'DHA' },
  { city: 'Lahore', from: 'Johar Town', to: 'Gulberg' },
  { city: 'Islamabad', from: 'Saddar', to: 'Blue Area' },
];

export default function HomePage() {
  const router = useRouter();
  const { country, ipCountry, detectedCity, currency, setCountry, formatPrice } = useCountry();
  const { settings, isCategoryActive } = useSettings();
  const { t } = useUiPreferences();

  const isPakistan = !country || country.code === 'PK';
  const activeRegionName = detectedCity || ipCountry?.name || country?.name || 'Pakistan';
  const activeCountryName = ipCountry?.name || country?.name || 'Pakistan';
  const [returnToCountryCode, setReturnToCountryCode] = useState<string | null>(null);
  const userTouchedCityRef = useRef(false);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem('safarpk_return_to_country');
      if (stored && country?.code === 'PK') setReturnToCountryCode(stored);
      else setReturnToCountryCode(null);
    }
  }, [country?.code]);

  const returnCountryInfo = useMemo(
    () => (returnToCountryCode ? resolveAnyCountry(returnToCountryCode) : null),
    [returnToCountryCode]
  );

  // Unified Search State across all 5 services
  const [searchState, setSearchState] = useState<UnifiedSearchState>({
    service: 'RENT_CAR',
    city: 'ALL',
    pickupDate: '',
    returnDate: '',
    driverMode: 'ALL',
    vehicleCategory: 'ALL',
    keyword: '',
    fromCity: '',
    toCity: '',
    bookingMode: 'SEAT',
    seats: 1,
    shuttlePurpose: 'ALL',
    pickupArea: '',
    dropArea: '',
    truckSize: 'ALL',
    distanceKm: 15,
    helpers: 2,
  });

  const updateSearch = (patch: Partial<UnifiedSearchState>) => {
    if (patch.city !== undefined || patch.fromCity !== undefined) {
      userTouchedCityRef.current = true;
    }
    setSearchState((prev) => ({ ...prev, ...patch }));
  };

  // Live Neon DB Feeds (100% real DB — zero dummy fallback)
  const [dbCars, setDbCars] = useState<any[]>(() => HOME_FEED_CACHE.cars || []);
  const [dbDrivers, setDbDrivers] = useState<any[]>(() => HOME_FEED_CACHE.drivers || []);
  const [dbRides, setDbRides] = useState<any[]>(() => HOME_FEED_CACHE.rides || []);
  const [dbShuttles, setDbShuttles] = useState<any[]>(() => HOME_FEED_CACHE.shuttles || []);
  const [dbMovers, setDbMovers] = useState<any[]>(() => HOME_FEED_CACHE.movers || []);
  const [loadingCars, setLoadingCars] = useState<boolean>(() => HOME_FEED_CACHE.cars === null);
  const [loadingServices, setLoadingServices] = useState<boolean>(() => HOME_FEED_CACHE.drivers === null);

  // Auto-select visitor's IP-detected city ONLY when that city actually has live listings (prevents sudden empty-state flash / CLS jerk after Geo resolves!)
  useEffect(() => {
    if (!detectedCity || userTouchedCityRef.current) return;
    if (!isPakistan) return;
    const pkCities = country?.cities || POPULAR_CITIES;
    const matched = pkCities.find(
      (c) => !c.toLowerCase().startsWith('all ') && c.toLowerCase() === detectedCity.toLowerCase()
    );
    if (!matched) return;
    const hasCarsInDetectedCity =
      dbCars.length > 0 &&
      dbCars.some((c) => !isListingPaused(c.id, c.owner) && c.city?.toLowerCase() === matched.toLowerCase());
    setSearchState((prev) => ({
      ...prev,
      city: prev.city === 'ALL' && hasCarsInDetectedCity ? matched : prev.city,
      fromCity:
        !prev.fromCity && dbRides.some((r) => r.fromCity?.toLowerCase() === matched.toLowerCase())
          ? matched
          : prev.fromCity,
    }));
  }, [detectedCity, isPakistan, country?.cities, dbCars, dbRides]);
  const [feedError, setFeedError] = useState<Record<RidoSearchService, boolean>>({
    RENT_CAR: false,
    HIRE_DRIVER: false,
    CITY_TO_CITY: false,
    PICK_DROP: false,
    MOVERS: false,
  });

  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [revealedPhones, setRevealedPhones] = useState<Record<string, boolean>>({});
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [lastCompletedTrip, setLastCompletedTrip] = useState<{
    id: string;
    title: string;
    serviceType: string;
  } | null>(null);

  const lastFetchRef = useRef<number>(0);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 2800);
  };

  const loadFeeds = (manualRetry = false) => {
    const now = Date.now();
    if (!manualRetry && now - lastFetchRef.current < 15000) return;
    lastFetchRef.current = now;

    if (manualRetry) {
      if (!HOME_FEED_CACHE.cars) setLoadingCars(true);
      setFeedError({
        RENT_CAR: false,
        HIRE_DRIVER: false,
        CITY_TO_CITY: false,
        PICK_DROP: false,
        MOVERS: false,
      });
    }

    fetch(`/api/listings?t=${now}`, { cache: 'no-store' })
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then((data) => {
        if (!data?.success || !Array.isArray(data.listings)) throw new Error('Invalid listings');
        const mapped = data.listings.map((l: any) => {
          const rate = Number(l.daily_rate_pkr || 5000);
          const img =
            Array.isArray(l.image_gallery) &&
            l.image_gallery[0] &&
            !String(l.image_gallery[0]).includes('images.unsplash.com')
              ? String(l.image_gallery[0])
              : '';
          return {
            id: String(l.id),
            name: String(l.title || 'Vehicle'),
            category: String(l.category || 'Sedan'),
            specs: `${l.model_year || 2024} · ${l.transmission || 'Automatic'} · ${l.fuel_type || 'Petrol'}`,
            city: String(l.city || 'Karachi'),
            priceNum: rate,
            price: `Rs ${rate.toLocaleString()}`,
            owner: String(l.business_name || l.owner_name || 'Fleet Host'),
            phone: String(l.owner_phone || '+92 300 1234567'),
            whatsapp: String(l.owner_phone || '923001234567').replace(/\D/g, ''),
            image: img,
            registrationNumber: l.registration_number ? String(l.registration_number) : '',
            withDriver: Boolean(l.with_driver),
            serviceScope: String(l.service_scope || (l.with_driver ? 'BOTH' : 'WITHOUT_DRIVER')).toUpperCase(),
            unavailableDates: Array.isArray(l.unavailable_dates) ? l.unavailable_dates : [],
            isFeaturedDb: Boolean(l.is_featured === true || l.ad_tier === 'FEATURED'),
            isVerified: Boolean(l.is_verified_partner),
            isTopTrusted: Boolean(l.is_top_trusted),
          };
        });
        HOME_FEED_CACHE.cars = mapped;
        primeInstantEntities('car', data.listings);
        primeInstantEntities('car', mapped);
        persistCachedHomeFeed();
        setDbCars(mapped);
        setFeedError((p) => ({ ...p, RENT_CAR: false }));
      })
      .catch(() => {
        if (!HOME_FEED_CACHE.cars) setFeedError((p) => ({ ...p, RENT_CAR: true }));
      })
      .finally(() => setLoadingCars(false));

    Promise.all([
      fetch(`/api/drivers?t=${now}`, { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : { __error: true }))
        .catch(() => ({ __error: true })),
      fetch(`/api/intercity?t=${now}`, { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : { __error: true }))
        .catch(() => ({ __error: true })),
      fetch(`/api/shuttles?t=${now}`, { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : { __error: true }))
        .catch(() => ({ __error: true })),
      fetch(`/api/movers?t=${now}`, { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : { __error: true }))
        .catch(() => ({ __error: true })),
    ])
      .then(([dRes, iRes, sRes, mRes]) => {
        setFeedError((p) => ({
          ...p,
          HIRE_DRIVER: Boolean(dRes?.__error && !HOME_FEED_CACHE.drivers),
          CITY_TO_CITY: Boolean(iRes?.__error && !HOME_FEED_CACHE.rides),
          PICK_DROP: Boolean(sRes?.__error && !HOME_FEED_CACHE.shuttles),
          MOVERS: Boolean(mRes?.__error && !HOME_FEED_CACHE.movers),
        }));

        if (dRes?.success && Array.isArray(dRes.drivers)) {
          const mappedDrivers = dRes.drivers.map((d: any) => {
            const nm = String(d.name || d.full_name || 'Driver');
            const initials =
              nm
                .split(/\s+/)
                .filter(Boolean)
                .slice(0, 2)
                .map((w: string) => w[0]?.toUpperCase() || '')
                .join('') || 'DR';
            const dayNum = Number(d.daily_12h_rate_pkr || 3000);
            const gallery = Array.isArray(d.image_gallery)
              ? d.image_gallery
                  .map((u: unknown) => String(u || '').trim())
                  .filter((u: string) => u && !u.includes('images.unsplash.com') && !u.toLowerCase().endsWith('.svg'))
              : [];
            return {
              id: String(d.id),
              name: nm,
              initials,
              image: gallery[0] || '',
              avail: d.duty_status === 'OFFLINE' ? 'Offline' : d.duty_status === 'BUSY' ? 'Busy' : 'Available',
              city: String(d.city || 'Karachi'),
              exp: `${d.experience_years || 5}+ yrs`,
              city12Num: dayNum,
              outstationAvailable: Boolean(d.outstation_available),
              rating: Number(d.rating || 4.8),
              phone: String(d.driver_phone || '+92 300 1234567'),
              whatsapp: String(d.driver_phone || '923001234567').replace(/\D/g, ''),
              unavailableDates: Array.isArray(d.unavailable_dates) ? d.unavailable_dates : [],
              isVerified: Boolean(d.is_verified_partner),
              isFeaturedDb: Boolean(d.is_featured),
              isTopTrusted: Boolean(d.is_top_trusted),
            };
          });
          HOME_FEED_CACHE.drivers = mappedDrivers;
          primeInstantEntities('driver', dRes.drivers);
          for (const drv of mappedDrivers) {
            primeInstantEntity('driver', drv.id, drv);
            primeInstantEntity('driver', slugify(drv.name), drv);
          }
          setDbDrivers(mappedDrivers);
        }

        if (iRes?.success && Array.isArray(iRes.trips)) {
          const mappedRides = iRes.trips.map((trip: any) => {
            const gallery = Array.isArray(trip.image_gallery)
              ? trip.image_gallery
                  .map((u: unknown) => String(u || '').trim())
                  .filter((u: string) => u && !u.includes('images.unsplash.com') && !u.toLowerCase().endsWith('.svg'))
              : [];
            return {
              id: String(trip.id),
              image: gallery[0] || '',
              fromCity: String(trip.origin_city || ''),
              toCity: String(trip.destination_city || ''),
              via: String(trip.route_via || 'Motorway'),
              car: String(trip.vehicle_type || 'Sedan'),
              time: trip.departure_time
                ? new Date(trip.departure_time).toLocaleString('en-GB', {
                    day: 'numeric',
                    month: 'short',
                    hour: '2-digit',
                    minute: '2-digit',
                  })
                : 'Daily',
              one: Number(trip.full_car_fare_pkr || trip.per_seat_fare_pkr || 5000),
              pricePerSeat: Number(trip.per_seat_fare_pkr || 1500),
              rideType: trip.booking_mode || 'BOTH',
              availableSeats: Number(trip.available_seats ?? 3),
              totalSeats: Number(trip.total_seats ?? 4),
              op: String(trip.operator_name || trip.provider_name || 'Operator'),
              phone: String(trip.phone || trip.provider_phone || '+92 300 1234567'),
              whatsapp: String(trip.phone || trip.provider_phone || '923001234567').replace(/\D/g, ''),
              isVerified: Boolean(trip.is_verified_partner),
              isFeaturedDb: Boolean(trip.is_featured),
              isTopTrusted: Boolean(trip.is_top_trusted),
            };
          });
          HOME_FEED_CACHE.rides = mappedRides;
          primeInstantEntities('intercity', iRes.trips);
          primeInstantEntities('intercity', mappedRides);
          setDbRides(mappedRides);
        }

        if (sRes?.success && Array.isArray(sRes.shuttles)) {
          const mappedShuttles = sRes.shuttles.map((s: any) => {
            const monFare = Number(s.monthly_fare_pkr || 10000);
            return {
              id: String(s.id),
              city: String(s.city || 'Karachi'),
              from:
                Array.isArray(s.pickup_stops) && s.pickup_stops[0]
                  ? s.pickup_stops[0]
                  : s.route_name || s.city || '',
              to:
                Array.isArray(s.dropoff_stops) && s.dropoff_stops[0]
                  ? s.dropoff_stops[0]
                  : 'Destination',
              stops: [
                ...(Array.isArray(s.pickup_stops) ? s.pickup_stops : []),
                ...(Array.isArray(s.dropoff_stops) ? s.dropoff_stops : []),
              ],
              veh: String(s.vehicle_model || 'HiAce Van'),
              pick: String(s.morning_departure_time || '07:30 AM'),
              back: String(s.evening_return_time || '05:30 PM'),
              seats: `${s.available_seats ?? 4}`,
              fareNum: monFare,
              category: String(s.category || 'Office'),
              op: String(s.operator || s.operator_name || 'Shuttle Operator'),
              phone: String(s.operator_phone || s.phone || '+92 300 1234567'),
              whatsapp: String(s.operator_phone || s.phone || '923001234567').replace(/\D/g, ''),
              isVerified: Boolean(s.is_verified_partner),
              isFeaturedDb: Boolean(s.is_featured),
              isTopTrusted: Boolean(s.is_top_trusted),
            };
          });
          HOME_FEED_CACHE.shuttles = mappedShuttles;
          primeInstantEntities('shuttle', sRes.shuttles);
          primeInstantEntities('shuttle', mappedShuttles);
          setDbShuttles(mappedShuttles);
        }

        if (mRes?.success && Array.isArray(mRes.movers)) {
          const mappedMovers = mRes.movers.map((m: any) => {
            const baseNum = Number(m.base_rate_pkr || 4500);
            const kmNum = Number(m.per_km_rate_pkr || 120);
            const helperNum = Number(m.per_helper_rate_pkr || 1000);
            const gallery = Array.isArray(m.image_gallery)
              ? m.image_gallery
                  .map((u: unknown) => String(u || '').trim())
                  .filter((u: string) => u && !u.includes('images.unsplash.com') && !u.toLowerCase().endsWith('.svg'))
              : [];
            return {
              id: String(m.id),
              image: gallery[0] || '',
              name: String(m.company_name || 'Moving Fleet'),
              city: String(m.city || 'Karachi'),
              trucks: String(m.trucks || m.truck_type || 'Shehzore'),
              baseFareNum: baseNum,
              perKmNum: kmNum,
              helperNum,
              category: String(m.category || 'Home shifting'),
              phone: String(m.phone || m.owner_phone || '+92 300 1234567'),
              whatsapp: String(m.phone || m.owner_phone || '923001234567').replace(/\D/g, ''),
              isVerified: Boolean(m.is_verified_partner),
              isFeaturedDb: Boolean(m.is_featured),
              isTopTrusted: Boolean(m.is_top_trusted),
            };
          });
          HOME_FEED_CACHE.movers = mappedMovers;
          primeInstantEntities('mover', mRes.movers);
          primeInstantEntities('mover', mappedMovers);
          setDbMovers(mappedMovers);
        }
        persistCachedHomeFeed();
      })
      .finally(() => setLoadingServices(false));
  };

  useEffect(() => {
    const cached = readCachedHomeFeed();
    if (cached.cars && cached.cars.length > 0) {
      primeInstantEntities('car', cached.cars);
      setDbCars(cached.cars);
      setLoadingCars(false);
    }
    if (cached.drivers) {
      for (const drv of cached.drivers) {
        primeInstantEntity('driver', drv.id, drv);
        primeInstantEntity('driver', slugify(drv.name), drv);
      }
      setDbDrivers(cached.drivers);
      setLoadingServices(false);
    }
    if (cached.rides) {
      primeInstantEntities('intercity', cached.rides);
      setDbRides(cached.rides);
    }
    if (cached.shuttles) {
      primeInstantEntities('shuttle', cached.shuttles);
      setDbShuttles(cached.shuttles);
    }
    if (cached.movers) {
      primeInstantEntities('mover', cached.movers);
      setDbMovers(cached.movers);
    }

    loadFeeds(false);
    const interval = setInterval(() => loadFeeds(false), 180000);
    const onFocus = () => loadFeeds(false);
    window.addEventListener('focus', onFocus);

    const syncSaved = () => {
      try {
        setSavedIds(getSavedWishlistItems().map((i) => i.id));
      } catch {
        setSavedIds([]);
      }
    };
    syncSaved();
    window.addEventListener('safarpk_saved_updated', syncSaved);
    window.addEventListener('safarpk_favorites_updated', syncSaved);
    window.addEventListener('safarpk_auth_state_changed', syncSaved);

    const pending = consumeWishlistToast();
    if (pending) showToast(pending);

    // Load signed-in customer's last completed trip for "Go again?" shortcut
    const u = getActiveUser();
    if (u && u.role === 'CUSTOMER') {
      fetch('/api/bookings', { credentials: 'include', cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (Array.isArray(d?.bookings)) {
            const done = d.bookings.find((b: any) =>
              ['COMPLETED', 'CONFIRMED'].includes(String(b.status || '').toUpperCase())
            );
            if (done) {
              setLastCompletedTrip({
                id: String(done.id),
                title: String(done.listing_title || done.vehicle_title || 'Recent trip'),
                serviceType: String(done.service_type || 'CAR_RENTAL'),
              });
            }
          }
        })
        .catch(() => {});
    }

    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('safarpk_saved_updated', syncSaved);
      window.removeEventListener('safarpk_favorites_updated', syncSaved);
      window.removeEventListener('safarpk_auth_state_changed', syncSaved);
    };
  }, []);

  // Filtered & Date-Sorted Feeds
  const filteredCars = useMemo(() => {
    return dbCars
      .filter((car) => {
        if (isListingPaused(car.id, car.owner)) return false;
        if (searchState.city && searchState.city !== 'ALL') {
          if (car.city.toLowerCase() !== searchState.city.toLowerCase()) return false;
        }
        if (searchState.driverMode === 'SELF_DRIVE') {
          if (car.serviceScope === 'WITH_DRIVER_ONLY') return false;
        } else if (searchState.driverMode === 'WITH_DRIVER') {
          if (!car.withDriver && car.serviceScope === 'WITHOUT_DRIVER') return false;
        }
        if (searchState.vehicleCategory && searchState.vehicleCategory !== 'ALL') {
          const cat = searchState.vehicleCategory.toLowerCase();
          if (
            !car.category.toLowerCase().includes(cat) &&
            !car.name.toLowerCase().includes(cat)
          ) {
            return false;
          }
        }
        if (searchState.keyword.trim()) {
          const q = searchState.keyword.trim().toLowerCase();
          const hay = `${car.name} ${car.category} ${car.specs} ${car.city} ${car.owner}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .map((car) => ({
        ...car,
        isBookedOnDates: isListingBookedOnDates(
          car.unavailableDates,
          searchState.pickupDate,
          searchState.returnDate
        ),
      }))
      .sort((a, b) => {
        // Available on selected dates come first; booked ones move to the bottom faded!
        if (a.isBookedOnDates !== b.isBookedOnDates) return a.isBookedOnDates ? 1 : -1;
        if (Boolean(a.isTopTrusted) !== Boolean(b.isTopTrusted)) return a.isTopTrusted ? -1 : 1;
        if (Boolean(a.isFeaturedDb) !== Boolean(b.isFeaturedDb)) return a.isFeaturedDb ? -1 : 1;
        return 0;
      });
  }, [
    dbCars,
    searchState.city,
    searchState.driverMode,
    searchState.vehicleCategory,
    searchState.keyword,
    searchState.pickupDate,
    searchState.returnDate,
  ]);

  const filteredDrivers = useMemo(() => {
    return dbDrivers
      .filter((d) => {
        if (searchState.city && searchState.city !== 'ALL') {
          if (d.city.toLowerCase() !== searchState.city.toLowerCase()) return false;
        }
        if (searchState.keyword.trim()) {
          const q = searchState.keyword.trim().toLowerCase();
          if (!`${d.name} ${d.city} ${d.exp}`.toLowerCase().includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (Boolean(a.isTopTrusted) !== Boolean(b.isTopTrusted)) return a.isTopTrusted ? -1 : 1;
        if (Boolean(a.isFeaturedDb) !== Boolean(b.isFeaturedDb)) return a.isFeaturedDb ? -1 : 1;
        return 0;
      });
  }, [dbDrivers, searchState.city, searchState.keyword]);

  const filteredRides = useMemo(() => {
    return dbRides
      .filter((ride) => {
        if (isListingPaused(ride.id, ride.op)) return false;
        if (searchState.fromCity && ride.fromCity.toLowerCase() !== searchState.fromCity.toLowerCase()) {
          return false;
        }
        if (searchState.toCity && ride.toCity.toLowerCase() !== searchState.toCity.toLowerCase()) {
          return false;
        }
        if (searchState.bookingMode === 'FULL_VEHICLE' && ride.rideType === 'SEAT_SHARING') {
          return false;
        }
        if (searchState.bookingMode === 'SEAT' && ride.availableSeats < searchState.seats && ride.rideType === 'SEAT_SHARING') {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (Boolean(a.isTopTrusted) !== Boolean(b.isTopTrusted)) return a.isTopTrusted ? -1 : 1;
        if (Boolean(a.isFeaturedDb) !== Boolean(b.isFeaturedDb)) return a.isFeaturedDb ? -1 : 1;
        return 0;
      });
  }, [dbRides, searchState.fromCity, searchState.toCity, searchState.bookingMode, searchState.seats]);

  const filteredShuttles = useMemo(() => {
    return dbShuttles
      .filter((s) => {
        if (searchState.city && searchState.city !== 'ALL') {
          if (s.city.toLowerCase() !== searchState.city.toLowerCase()) return false;
        }
        if (searchState.shuttlePurpose !== 'ALL') {
          const cat = String(s.category || '').toUpperCase();
          if (searchState.shuttlePurpose === 'SCHOOL' && !cat.includes('SCHOOL') && !cat.includes('COLLEGE') && !cat.includes('STUDENT')) {
            return false;
          }
          if (searchState.shuttlePurpose === 'OFFICE' && !cat.includes('OFFICE') && !cat.includes('COMMUTER')) {
            return false;
          }
        }
        if (searchState.pickupArea || searchState.dropArea) {
          return matchesShuttleRoute(s as any, searchState.pickupArea, searchState.dropArea);
        }
        return true;
      })
      .sort((a, b) => {
        if (Boolean(a.isTopTrusted) !== Boolean(b.isTopTrusted)) return a.isTopTrusted ? -1 : 1;
        if (Boolean(a.isFeaturedDb) !== Boolean(b.isFeaturedDb)) return a.isFeaturedDb ? -1 : 1;
        return 0;
      });
  }, [dbShuttles, searchState.city, searchState.shuttlePurpose, searchState.pickupArea, searchState.dropArea]);

  const filteredMovers = useMemo(() => {
    return dbMovers
      .filter((m) => {
        if (searchState.city && searchState.city !== 'ALL') {
          if (m.city.toLowerCase() !== searchState.city.toLowerCase()) return false;
        }
        if (searchState.truckSize && searchState.truckSize !== 'ALL') {
          const hay = `${m.trucks} ${m.category} ${m.name}`.toLowerCase();
          if (!hay.includes(searchState.truckSize.toLowerCase())) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (Boolean(a.isTopTrusted) !== Boolean(b.isTopTrusted)) return a.isTopTrusted ? -1 : 1;
        if (Boolean(a.isFeaturedDb) !== Boolean(b.isFeaturedDb)) return a.isFeaturedDb ? -1 : 1;
        return 0;
      });
  }, [dbMovers, searchState.city, searchState.truckSize]);

  const activeLiveCount = useMemo(() => {
    switch (searchState.service) {
      case 'RENT_CAR':
        return loadingCars ? null : filteredCars.length;
      case 'HIRE_DRIVER':
        return loadingServices ? null : filteredDrivers.length;
      case 'CITY_TO_CITY':
        return loadingServices ? null : filteredRides.length;
      case 'PICK_DROP':
        return loadingServices ? null : filteredShuttles.length;
      case 'MOVERS':
        return loadingServices ? null : filteredMovers.length;
    }
  }, [
    searchState.service,
    loadingCars,
    loadingServices,
    filteredCars.length,
    filteredDrivers.length,
    filteredRides.length,
    filteredShuttles.length,
    filteredMovers.length,
  ]);

  const handleSearchNavigate = (override?: UnifiedSearchState) => {
    const s = override || searchState;
    const params = new URLSearchParams();
    if (s.city && s.city !== 'ALL') params.set('city', s.city);
    if (s.pickupDate) params.set('from', s.pickupDate);
    if (s.returnDate) params.set('to', s.returnDate);
    if (s.keyword) params.set('search', s.keyword);

    if (s.service === 'RENT_CAR') {
      if (s.vehicleCategory && s.vehicleCategory !== 'ALL') params.set('category', s.vehicleCategory);
      if (s.driverMode !== 'ALL') params.set('driver', s.driverMode);
      router.push(`/cars${params.toString() ? `?${params.toString()}` : ''}`);
    } else if (s.service === 'HIRE_DRIVER') {
      router.push(`/drivers${params.toString() ? `?${params.toString()}` : ''}`);
    } else if (s.service === 'CITY_TO_CITY') {
      const p2 = new URLSearchParams();
      if (s.fromCity) p2.set('from', s.fromCity);
      if (s.toCity) p2.set('to', s.toCity);
      if (s.pickupDate) p2.set('date', s.pickupDate);
      if (s.bookingMode) p2.set('mode', s.bookingMode);
      router.push(`/city-to-city${p2.toString() ? `?${p2.toString()}` : ''}`);
    } else if (s.service === 'PICK_DROP') {
      const p3 = new URLSearchParams();
      if (s.city && s.city !== 'ALL') p3.set('city', s.city);
      if (s.pickupArea) p3.set('pickup', s.pickupArea);
      if (s.dropArea) p3.set('drop', s.dropArea);
      router.push(`/shuttles${p3.toString() ? `?${p3.toString()}` : ''}`);
    } else {
      const p4 = new URLSearchParams();
      if (s.city && s.city !== 'ALL') p4.set('city', s.city);
      if (s.truckSize && s.truckSize !== 'ALL') p4.set('size', s.truckSize);
      router.push(`/movers${p4.toString() ? `?${p4.toString()}` : ''}`);
    }
  };

  // Lead & Wishlist Actions
  const handleToggleSaveCar = (car: any) => {
    const user = getActiveUser();
    const item = {
      id: car.id,
      category: 'car' as const,
      title: car.name,
      name: car.name,
      specs: car.specs,
      city: car.city,
      rate: car.price,
      price: car.price,
      image: car.image || '',
      href: `/listing/${car.id}`,
    };
    if (!user) {
      setPendingWishlist(item, '/');
      router.push('/login?returnUrl=%2F&pendingWishlist=1');
      return;
    }
    if (savedIds.includes(car.id)) {
      removeWishlistItem(car.id);
      setSavedIds((p) => p.filter((x) => x !== car.id));
      showToast(t('Removed from saved', 'Pasand se hata diya'));
    } else {
      saveWishlistItem(item);
      setSavedIds((p) => [...p, car.id]);
      showToast(t('Saved', 'Save ho gaya'));
    }
  };

  const toggleSaveRide = (e: React.MouseEvent, ride: any) => {
    e.preventDefault();
    e.stopPropagation();
    const user = getActiveUser();
    const fare = ride.pricePerSeat || ride.one || 1500;
    const item = {
      id: ride.id,
      category: 'ride' as const,
      title: `${ride.fromCity} → ${ride.toCity}`,
      name: `${ride.fromCity} → ${ride.toCity}`,
      specs: `${ride.car} · ${ride.time}`,
      city: ride.fromCity,
      rate: formatPrice(fare),
      price: formatPrice(fare),
      image: ride.image || '',
      href: `/city-to-city/${ride.id}`,
    };
    if (!user) {
      setPendingWishlist(item, '/');
      router.push('/login?returnUrl=%2F&pendingWishlist=1');
      return;
    }
    if (savedIds.includes(ride.id)) {
      removeWishlistItem(ride.id);
      setSavedIds((p) => p.filter((x) => x !== ride.id));
      showToast(t('Removed from saved', 'Pasand se hata diya'));
    } else {
      saveWishlistItem(item);
      setSavedIds((p) => [...p, ride.id]);
      showToast(t('Saved', 'Save ho gaya'));
    }
  };

  const handleCallLead = (id: string, title: string, phone: string, serviceType: string, owner?: string) => {
    recordClickEvent({
      clickType: 'CALL_CLICK',
      targetId: id,
      targetTitle: title,
      targetCategory: serviceType,
      targetOwnerName: owner,
      city: searchState.city === 'ALL' ? 'Pakistan' : searchState.city,
    });
    recordLead({
      userId: id,
      customerName: 'Marketplace Caller',
      customerPhone: 'Phone Dial',
      customerCity: searchState.city === 'ALL' ? 'Pakistan' : searchState.city,
      serviceType,
      notes: `Call clicked for ${title}`,
    });
    const already = Boolean(revealedPhones[id]);
    setRevealedPhones((p) => ({ ...p, [id]: true }));
    if (already || (typeof window !== 'undefined' && window.innerWidth < 768)) {
      window.location.href = `tel:${phone.replace(/[^0-9+]/g, '')}`;
    }
  };

  const handleWhatsAppLead = (id: string, title: string, whatsappOrPhone: string, serviceType: string, urlPath: string, owner?: string) => {
    recordClickEvent({
      clickType: 'WHATSAPP_CLICK',
      targetId: id,
      targetTitle: title,
      targetCategory: serviceType,
      targetOwnerName: owner,
      city: searchState.city === 'ALL' ? 'Pakistan' : searchState.city,
    });
    recordLead({
      userId: id,
      customerName: 'WhatsApp Inquirer',
      customerPhone: 'WhatsApp Chat',
      customerCity: searchState.city === 'ALL' ? 'Pakistan' : searchState.city,
      serviceType,
      notes: `WhatsApp inquiry for ${title}`,
    });
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://gorido.co';
    const msg = `Assalam-o-Alaikum, I saw "${title}" on GoRido (${origin}${urlPath}). Is it available?`;
    window.open(getWhatsAppTargetUrl(whatsappOrPhone, msg), '_blank');
  };

  // Hero Headline synced strictly to active service tab & visitor's IP city/country
  const heroCopyByService: Record<RidoSearchService, { h1: string; sub: string }> = {
    RENT_CAR: {
      h1: t(
        `Cars, drivers and rides across ${activeRegionName}.`,
        `Poore ${activeRegionName} mein gaariyan, drivers aur rides.`
      ),
      sub: t('You talk to the owner and pay in hand.', 'Malik se direct baat karein aur haath mein paise dein.'),
    },
    HIRE_DRIVER: {
      h1: t('A driver for your car or trip.', 'Aap ki gaari ya ride ke liye driver.'),
      sub: t('Daily city duty, outstation trips, or monthly hire.', 'Sheher ke andar, doosre sheher, ya mahana driver.'),
    },
    CITY_TO_CITY: {
      h1: t('Rides to another city, by seat or whole car.', 'Doosre sheher ki ride, seat ya puri gaari.'),
      sub: t('Direct highway operators with clear seat and car fares.', 'Seedha operator se rabta aur saaf kiraya.'),
    },
    PICK_DROP: {
      h1: t('Daily school and office vans on your road.', 'Rozana school aur office ki vans aap ke rastay par.'),
      sub: t('Match your pickup and drop stops with one commuter van.', 'Apne pickup aur drop stop ki van dhoondein.'),
    },
    MOVERS: {
      h1: t('Trucks and helpers to shift your home.', 'Ghar shift karne ke liye truck aur mazdoor.'),
      sub: t('See estimated fare by distance and helpers upfront.', 'Faaslay aur mazdoor ke hisaab se andazan kiraya dekhein.'),
    },
  };

  const otherServicesList = useMemo(() => {
    const all: Array<{
      id: RidoSearchService;
      title: string;
      sub: string;
      img: string;
      enabled: boolean;
    }> = [
      {
        id: 'RENT_CAR',
        title: t('Rent a car', 'Gaari kiraye par'),
        sub:
          dbCars.length > 0
            ? `${t('From', 'Shuru')} ${formatPrice(Math.min(...dbCars.map((c) => c.priceNum || 5000)))} / ${t('day', 'din')}`
            : t('Self-drive or with driver', 'Khud ya driver ke saath'),
        img: '/vehicles/sedan-e9eceb.webp',
        enabled: isCategoryActive('carRental'),
      },
      {
        id: 'HIRE_DRIVER',
        title: t('Hire a driver', 'Driver lein'),
        sub:
          dbDrivers.length > 0
            ? `${t('From', 'Shuru')} ${formatPrice(Math.min(...dbDrivers.map((d) => d.city12Num || 3000)))} / ${t('day', 'din')}`
            : t('City & outstation drivers', 'Sheher aur bahar ke drivers'),
        img: '/vehicles/suv-3c4a52.webp',
        enabled: isCategoryActive('hireDriver'),
      },
      {
        id: 'CITY_TO_CITY',
        title: t('City to city', 'Sheher se sheher'),
        sub:
          dbRides.length > 0
            ? `${t('From', 'Shuru')} ${formatPrice(Math.min(...dbRides.map((r) => r.pricePerSeat || r.one || 1500)))} / ${t('seat', 'seat')}`
            : t('Seats or full private car', 'Seat ya puri gaari'),
        img: '/vehicles/sedan-1f3a5f.webp',
        enabled: isCategoryActive('cityToCity'),
      },
      {
        id: 'PICK_DROP',
        title: t('Pick & drop', 'Pick & drop'),
        sub:
          dbShuttles.length > 0
            ? `${t('From', 'Shuru')} ${formatPrice(Math.min(...dbShuttles.map((s) => s.fareNum || 9500)))} / ${t('month', 'mahina')}`
            : t('School & office vans', 'School aur office vans'),
        img: '/vehicles/van-f1f3f2.webp',
        enabled: isCategoryActive('pickAndDrop'),
      },
      {
        id: 'MOVERS',
        title: t('Movers', 'Ghar shifting'),
        sub:
          dbMovers.length > 0
            ? `${t('From', 'Shuru')} ${formatPrice(Math.min(...dbMovers.map((m) => m.baseFareNum || 4500)))}`
            : t('Trucks with helpers', 'Truck aur mazdoor'),
        img: '/vehicles/truck-e0a100.webp',
        enabled: isCategoryActive('homeShifting'),
      },
    ];
    return all.filter((s) => s.enabled && s.id !== searchState.service);
  }, [
    dbCars,
    dbDrivers,
    dbRides,
    dbShuttles,
    dbMovers,
    formatPrice,
    isCategoryActive,
    searchState.service,
    t,
  ]);

  const dateQuerySuffix = useMemo(() => {
    const p = new URLSearchParams();
    if (searchState.pickupDate) p.set('from', searchState.pickupDate);
    if (searchState.returnDate) p.set('to', searchState.returnDate);
    return p.toString() ? `?${p.toString()}` : '';
  }, [searchState.pickupDate, searchState.returnDate]);

  if (!isPakistan && country) {
    return (
      <div className="min-h-screen bg-[var(--bg)] text-[var(--ink)] flex flex-col">
        <AppHeader />
        <main className="flex-1">
          <InternationalComingSoon
            country={country}
            currency={currency}
            onBrowsePakistanInbound={() => {
              if (typeof window !== 'undefined') {
                localStorage.setItem('safarpk_return_to_country', country.code);
              }
              const pk = resolveAnyCountry('PK');
              if (pk) setCountry(pk);
            }}
          />
        </main>
        <AppFooter />
        <MobileNavBar />
      </div>
    );
  }

  const isCurrentServiceLoading =
    searchState.service === 'RENT_CAR' ? loadingCars : loadingServices;
  const isCurrentServiceError = feedError[searchState.service];

  const sectionHeadingByService: Record<RidoSearchService, { title: string; allHref: string }> = {
    RENT_CAR: {
      title:
        searchState.city && searchState.city !== 'ALL'
          ? `${t('Cars in', 'Gaariyan')} ${searchState.city}`
          : t('Cars ready to book', 'Kiraye ke liye gaariyan'),
      allHref: '/cars',
    },
    HIRE_DRIVER: {
      title:
        searchState.city && searchState.city !== 'ALL'
          ? `${t('Drivers in', 'Drivers')} ${searchState.city}`
          : t('Drivers ready now', 'Drivers abhi hazir'),
      allHref: '/drivers',
    },
    CITY_TO_CITY: {
      title: t('City to city rides', 'Sheher se sheher ride'),
      allHref: '/city-to-city',
    },
    PICK_DROP: {
      title: t('Daily school & office vans', 'Rozana school aur office vans'),
      allHref: '/shuttles',
    },
    MOVERS: {
      title: t('Home & office movers', 'Ghar aur office movers'),
      allHref: '/movers',
    },
  };

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--ink)] flex flex-col pb-24 md:pb-0">
      {/* Toast */}
      {toastMessage && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-[1200] px-4 py-2.5 rounded-2xl bg-[var(--ink)] text-[var(--card)] font-heading font-bold text-sm shadow-xl flex items-center gap-2 animate-calm-in">
          <Check className="w-4 h-4 text-[#4ADE9F]" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* International Return Strip (if browsing PK fleet from abroad) */}
      {returnCountryInfo && (
        <div className="bg-[var(--st2)] text-white px-4 py-2 text-xs flex items-center justify-between gap-2">
          <span>
            Viewing live Pakistan fleet in your selected currency ({returnCountryInfo.flag}{' '}
            {returnCountryInfo.name})
          </span>
          <button
            type="button"
            onClick={() => {
              localStorage.removeItem('safarpk_return_to_country');
              setReturnToCountryCode(null);
              setCountry(returnCountryInfo, false);
            }}
            className="underline font-bold cursor-pointer"
          >
            Back to {returnCountryInfo.name}
          </button>
        </div>
      )}

      <AppHeader />

      {/* ===================================================================== */}
      {/* 1. DEEP EMERALD HERO + VEHICLE SHOWCASE                               */}
      {/* ===================================================================== */}
      <section className="rido-hero-gradient text-white relative overflow-hidden pt-5 pb-12 md:pt-8 md:pb-24">
        {/* City Skyline Silhouette */}
        <div className="absolute inset-x-0 bottom-0 h-28 md:h-44 pointer-events-none">
          <CitySkylineSilhouette
            city={searchState.city !== 'ALL' ? searchState.city : 'Karachi'}
            opacity={0.18}
          />
        </div>

        <div className="max-w-[1240px] mx-auto px-4 sm:px-6 relative z-10 grid grid-cols-[minmax(0,1fr)_148px] sm:grid-cols-[minmax(0,1fr)_220px] md:grid-cols-[minmax(0,1fr)_460px] items-center gap-3 md:gap-8">
          <div className="space-y-2 md:space-y-3">
            <h1 className="font-heading font-extrabold text-[25px] sm:text-[32px] md:text-[48px] leading-[1.1] tracking-tight text-white">
              {heroCopyByService[searchState.service].h1}
            </h1>
            <p className="text-[13.5px] sm:text-[15px] md:text-[18px] text-[#CFE9DF] max-w-[44ch] leading-snug">
              {heroCopyByService[searchState.service].sub}
            </p>
          </div>

          <div className="flex items-center justify-end">
            <img
              src={resolveHeroServiceVehicleWebp(searchState.service)}
              alt=""
              width={450}
              height={224}
              loading="eager"
              fetchPriority="high"
              decoding="async"
              className="w-full max-w-[160px] sm:max-w-[230px] md:max-w-[450px] h-[98px] sm:h-[135px] md:h-[224px] object-contain drop-shadow-[0_18px_24px_rgba(0,0,0,0.35)] transition-opacity duration-200"
            />
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* 2. FLOATING UNIFIED SEARCH CARD + POPULAR PILLS                       */}
      {/* ===================================================================== */}
      <main className="flex-1 max-w-[1240px] w-full mx-auto px-4 sm:px-6">
        <div className="-mt-8 md:-mt-16">
          <RidoUnifiedSearchCard
            state={searchState}
            onChange={updateSearch}
            onSubmit={handleSearchNavigate}
            liveCount={activeLiveCount}
            loadingCount={isCurrentServiceLoading}
            showServiceTabs={true}
            floating={true}
          />
        </div>

        {/* Popular Cities / Corridors Quick Pills */}
        <div className="pt-3.5 flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          <span className="text-[13px] font-semibold text-[var(--mut)] shrink-0">
            {searchState.service === 'CITY_TO_CITY' || searchState.service === 'PICK_DROP'
              ? t('Popular routes', 'Mashhoor rastay') + ':'
              : t('Popular cities', 'Mashhoor sheher') + ':'}
          </span>

          {searchState.service === 'CITY_TO_CITY' ? (
            <>
              {(searchState.fromCity || searchState.toCity) && (
                <button
                  type="button"
                  onClick={() => updateSearch({ fromCity: '', toCity: '' })}
                  className="min-h-[40px] px-3.5 rounded-full bg-[var(--mint)] text-[var(--gd)] border border-[var(--a)] text-[13px] font-bold whitespace-nowrap cursor-pointer"
                >
                  {t('All routes', 'Sab rastay')}
                </button>
              )}
              {POPULAR_C2C_CORRIDORS.map((cor) => {
                const active =
                  searchState.fromCity.toLowerCase() === cor.from.toLowerCase() &&
                  searchState.toCity.toLowerCase() === cor.to.toLowerCase();
                return (
                  <button
                    key={`${cor.from}-${cor.to}`}
                    type="button"
                    aria-pressed={active}
                    onClick={() =>
                      updateSearch(
                        active ? { fromCity: '', toCity: '' } : { fromCity: cor.from, toCity: cor.to }
                      )
                    }
                    className={`min-h-[40px] px-3.5 rounded-full border text-[13px] font-semibold whitespace-nowrap transition cursor-pointer ${
                      active
                        ? 'bg-[var(--mint)] border-[var(--a)] text-[var(--gd)] font-bold'
                        : 'bg-[var(--card)] border-[var(--line)] text-[var(--ink)] hover:border-[var(--a)]'
                    }`}
                  >
                    {cor.from} → {cor.to}
                  </button>
                );
              })}
            </>
          ) : searchState.service === 'PICK_DROP' ? (
            <>
              {(searchState.pickupArea || searchState.dropArea) && (
                <button
                  type="button"
                  onClick={() => updateSearch({ pickupArea: '', dropArea: '' })}
                  className="min-h-[40px] px-3.5 rounded-full bg-[var(--mint)] text-[var(--gd)] border border-[var(--a)] text-[13px] font-bold whitespace-nowrap cursor-pointer"
                >
                  {t('All areas', 'Sab ilaqay')}
                </button>
              )}
              {POPULAR_SHUTTLE_CORRIDORS.map((cor) => {
                const active =
                  searchState.pickupArea.toLowerCase() === cor.from.toLowerCase() &&
                  searchState.dropArea.toLowerCase() === cor.to.toLowerCase();
                return (
                  <button
                    key={`${cor.from}-${cor.to}`}
                    type="button"
                    aria-pressed={active}
                    onClick={() =>
                      updateSearch(
                        active
                          ? { pickupArea: '', dropArea: '' }
                          : { city: cor.city, pickupArea: cor.from, dropArea: cor.to }
                      )
                    }
                    className={`min-h-[40px] px-3.5 rounded-full border text-[13px] font-semibold whitespace-nowrap transition cursor-pointer ${
                      active
                        ? 'bg-[var(--mint)] border-[var(--a)] text-[var(--gd)] font-bold'
                        : 'bg-[var(--card)] border-[var(--line)] text-[var(--ink)] hover:border-[var(--a)]'
                    }`}
                  >
                    {cor.from} → {cor.to}
                  </button>
                );
              })}
            </>
          ) : (
            <>
              <button
                type="button"
                aria-pressed={searchState.city === 'ALL'}
                onClick={() => updateSearch({ city: 'ALL' })}
                className={`min-h-[40px] px-3.5 rounded-full border text-[13px] font-semibold whitespace-nowrap transition cursor-pointer ${
                  searchState.city === 'ALL'
                    ? 'bg-[var(--mint)] border-[var(--a)] text-[var(--gd)] font-bold'
                    : 'bg-[var(--card)] border-[var(--line)] text-[var(--ink)] hover:border-[var(--a)]'
                }`}
              >
                {`${t('All of', 'Poora')} ${country?.name || 'Pakistan'}`}
              </button>
              {POPULAR_CITIES.map((c) => {
                const active = searchState.city.toLowerCase() === c.toLowerCase();
                return (
                  <button
                    key={c}
                    type="button"
                    aria-pressed={active}
                    onClick={() => updateSearch({ city: active ? 'ALL' : c })}
                    className={`min-h-[40px] px-3.5 rounded-full border text-[13px] font-semibold whitespace-nowrap transition cursor-pointer ${
                      active
                        ? 'bg-[var(--mint)] border-[var(--a)] text-[var(--gd)] font-bold'
                        : 'bg-[var(--card)] border-[var(--line)] text-[var(--ink)] hover:border-[var(--a)]'
                    }`}
                  >
                    {c}
                  </button>
                );
              })}
            </>
          )}
        </div>

        {/* =================================================================== */}
        {/* 3. "GO AGAIN?" LAST TRIP SHORTCUT (Signed-in Customer with History) */}
        {/* =================================================================== */}
        {lastCompletedTrip && (
          <Link
            href="/customer"
            className="mt-4 rido-card p-3.5 flex items-center gap-3.5 hover:border-[var(--a)] transition"
          >
            <img
              src={resolveFallbackVehicleWebp(lastCompletedTrip.title)}
              alt=""
              className="w-20 h-11 object-contain shrink-0"
            />
            <div className="min-w-0 flex-1">
              <small className="block text-xs text-[var(--mut)]">
                {t('Go again?', 'Phir jana hai?')}
              </small>
              <b className="block font-heading font-bold text-[15px] text-[var(--ink)] truncate">
                {lastCompletedTrip.title}
              </b>
            </div>
            <ChevronRight className="w-5 h-5 text-[var(--a)] shrink-0" />
          </Link>
        )}

        {/* =================================================================== */}
        {/* 4. CHOSEN SERVICE LIVE LISTINGS SECTION                             */}
        {/* =================================================================== */}
        <section className="pt-7 md:pt-10">
          <div className="flex items-center justify-between gap-3 pb-3">
            <h2 className="font-heading font-extrabold text-[21px] md:text-[28px] text-[var(--ink)]">
              {sectionHeadingByService[searchState.service].title}
            </h2>
            <button
              type="button"
              onClick={() => handleSearchNavigate()}
              className="min-h-[44px] px-2 font-heading font-bold text-sm md:text-[15px] text-[var(--a)] inline-flex items-center gap-1 cursor-pointer"
            >
              <span>{t('See all', 'Sab dekhein')}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          {/* Car Body Type Chips when on Rent Car */}
          {searchState.service === 'RENT_CAR' && (
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-4">
              {[
                { k: 'ALL', label: t('All cars', 'Sab gaariyan') },
                { k: 'Sedan', label: 'Sedan' },
                { k: 'SUV', label: 'SUV & 4×4' },
                { k: 'Hatchback', label: 'Hatchback' },
                { k: 'Luxury', label: 'Luxury' },
                { k: 'Van', label: 'Van & HiAce' },
              ].map((cat) => {
                const active = searchState.vehicleCategory === cat.k;
                return (
                  <button
                    key={cat.k}
                    type="button"
                    aria-pressed={active}
                    onClick={() => updateSearch({ vehicleCategory: cat.k })}
                    className={`min-h-[40px] px-4 rounded-[14px] border text-[13.5px] font-semibold whitespace-nowrap transition cursor-pointer ${
                      active
                        ? 'bg-[var(--g)] border-[var(--g)] text-white font-bold'
                        : 'bg-[var(--card)] border-[var(--line)] text-[var(--ink)] hover:border-[var(--a)]'
                    }`}
                  >
                    {cat.label}
                  </button>
                );
              })}
            </div>
          )}

          {/* Loading Skeletons */}
          {isCurrentServiceLoading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[0, 1, 2, 3].map((k) => (
                <div key={k} className="rido-skeleton h-[268px]" />
              ))}
            </div>
          ) : isCurrentServiceError ? (
            /* Error State (Mutually exclusive from empty state!) */
            <div className="rido-card p-8 text-center space-y-3">
              <h3 className="font-heading font-bold text-lg text-[var(--ink)]">
                {t('Could not load listings right now', 'Abhi listings load nahi ho sakein')}
              </h3>
              <p className="text-sm text-[var(--mut)]">
                {t('Check your connection and try again.', 'Internet check kar ke dobara koshish karein.')}
              </p>
              <button
                type="button"
                onClick={() => loadFeeds(true)}
                className="min-h-[46px] px-5 rounded-2xl bg-[var(--g)] text-white font-heading font-bold text-sm inline-flex items-center gap-2 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>{t('Try again', 'Dobara koshish karein')}</span>
              </button>
            </div>
          ) : searchState.service === 'RENT_CAR' ? (
            filteredCars.length === 0 ? (
              <div className="rido-card p-8 text-center space-y-3">
                <Car className="w-10 h-10 text-[var(--a)] mx-auto" />
                <h3 className="font-heading font-bold text-lg text-[var(--ink)]">
                  {t('No matching cars found', 'Is filter mein koi gaari nahi mili')}
                </h3>
                <p className="text-sm text-[var(--mut)]">
                  {t('Try all cities or clear filters to see every live vehicle.', 'Poora Pakistan chunein ya filter reset karein.')}
                </p>
                <button
                  type="button"
                  onClick={() =>
                    updateSearch({
                      city: 'ALL',
                      vehicleCategory: 'ALL',
                      driverMode: 'ALL',
                      keyword: '',
                      pickupDate: '',
                      returnDate: '',
                    })
                  }
                  className="min-h-[46px] px-5 rounded-2xl bg-[var(--g)] text-white font-heading font-bold text-sm inline-flex items-center gap-2 cursor-pointer"
                >
                  <span>{t('Show all cars', 'Sab gaariyan dikhayein')}</span>
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {filteredCars.slice(0, 8).map((car, idx) => (
                  <RidoCarCard
                    key={car.id}
                    car={car}
                    href={`/listing/${car.id}${dateQuerySuffix}`}
                    priority={idx < 4}
                    isSaved={savedIds.includes(car.id)}
                    phoneRevealed={Boolean(revealedPhones[car.id])}
                    onToggleSave={() => handleToggleSaveCar(car)}
                    onCall={() => handleCallLead(car.id, car.name, car.phone, 'Car Rental', car.owner)}
                    onWhatsApp={() =>
                      handleWhatsAppLead(car.id, car.name, car.whatsapp || car.phone, 'Car Rental', `/listing/${car.id}`, car.owner)
                    }
                  />
                ))}
              </div>
            )
          ) : searchState.service === 'HIRE_DRIVER' ? (
            filteredDrivers.length === 0 ? (
              <div className="rido-card p-8 text-center space-y-3">
                <h3 className="font-heading font-bold text-lg text-[var(--ink)]">
                  {t('No drivers match this filter', 'Is filter mein koi driver nahi mila')}
                </h3>
                <button
                  type="button"
                  onClick={() => updateSearch({ city: 'ALL', keyword: '' })}
                  className="min-h-[46px] px-5 rounded-2xl bg-[var(--g)] text-white font-heading font-bold text-sm inline-flex items-center gap-2 cursor-pointer"
                >
                  <span>{t('Show all drivers', 'Sab drivers dikhayein')}</span>
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredDrivers.slice(0, 6).map((driver) => (
                  <RidoDriverCard
                    key={driver.id}
                    driver={driver}
                    href={`/driver/${slugify(driver.name)}${dateQuerySuffix}`}
                    phoneRevealed={Boolean(revealedPhones[driver.id])}
                    onCall={() => handleCallLead(driver.id, driver.name, driver.phone, 'Hire a Driver', driver.name)}
                    onWhatsApp={() =>
                      handleWhatsAppLead(
                        driver.id,
                        driver.name,
                        driver.whatsapp || driver.phone,
                        'Hire a Driver',
                        `/driver/${slugify(driver.name)}`,
                        driver.name
                      )
                    }
                  />
                ))}
              </div>
            )
          ) : searchState.service === 'CITY_TO_CITY' ? (
            filteredRides.length === 0 ? (
              <div className="rido-card p-8 text-center space-y-3">
                <h3 className="font-heading font-bold text-lg text-[var(--ink)]">
                  {t('No rides on this route yet', 'Is rastay par abhi koi ride nahi')}
                </h3>
                <button
                  type="button"
                  onClick={() => updateSearch({ fromCity: '', toCity: '' })}
                  className="min-h-[46px] px-5 rounded-2xl bg-[var(--g)] text-white font-heading font-bold text-sm inline-flex items-center gap-2 cursor-pointer"
                >
                  <span>{t('Show all routes', 'Sab routes dikhayein')}</span>
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {filteredRides.slice(0, 8).map((ride) => (
                  <RidoIntercityCard
                    key={ride.id}
                    ride={ride}
                    href={`/city-to-city/${ride.id}`}
                    isSaved={savedIds.includes(ride.id)}
                    onToggleSave={(e) => toggleSaveRide(e, ride)}
                    phoneRevealed={Boolean(revealedPhones[ride.id])}
                    onCall={() =>
                      handleCallLead(ride.id, `${ride.fromCity} to ${ride.toCity}`, ride.phone, 'City to City', ride.op)
                    }
                    onWhatsApp={() =>
                      handleWhatsAppLead(
                        ride.id,
                        `${ride.fromCity} to ${ride.toCity}`,
                        ride.whatsapp || ride.phone,
                        'City to City',
                        `/city-to-city/${ride.id}`,
                        ride.op
                      )
                    }
                  />
                ))}
              </div>
            )
          ) : searchState.service === 'PICK_DROP' ? (
            filteredShuttles.length === 0 ? (
              <div className="rido-card p-8 text-center space-y-3">
                <h3 className="font-heading font-bold text-lg text-[var(--ink)]">
                  {t('No commuter vans match these stops', 'In stops par abhi koi van nahi mili')}
                </h3>
                <button
                  type="button"
                  onClick={() => updateSearch({ city: 'ALL', pickupArea: '', dropArea: '', shuttlePurpose: 'ALL' })}
                  className="min-h-[46px] px-5 rounded-2xl bg-[var(--g)] text-white font-heading font-bold text-sm inline-flex items-center gap-2 cursor-pointer"
                >
                  <span>{t('Show all vans', 'Sab vans dikhayein')}</span>
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredShuttles.slice(0, 6).map((shuttle) => (
                  <RidoShuttleCard
                    key={shuttle.id}
                    shuttle={shuttle}
                    href={`/shuttles/${shuttle.id}`}
                    phoneRevealed={Boolean(revealedPhones[shuttle.id])}
                    onCall={() =>
                      handleCallLead(shuttle.id, `${shuttle.from} to ${shuttle.to}`, shuttle.phone, 'Pick & Drop', shuttle.op)
                    }
                    onWhatsApp={() =>
                      handleWhatsAppLead(
                        shuttle.id,
                        `${shuttle.from} to ${shuttle.to}`,
                        shuttle.whatsapp || shuttle.phone,
                        'Pick & Drop',
                        `/shuttles/${shuttle.id}`,
                        shuttle.op
                      )
                    }
                  />
                ))}
              </div>
            )
          ) : filteredMovers.length === 0 ? (
            <div className="rido-card p-8 text-center space-y-3">
              <h3 className="font-heading font-bold text-lg text-[var(--ink)]">
                {t('No movers match this filter', 'Is filter mein koi mover nahi mila')}
              </h3>
              <button
                type="button"
                onClick={() => updateSearch({ city: 'ALL', truckSize: 'ALL' })}
                className="min-h-[46px] px-5 rounded-2xl bg-[var(--g)] text-white font-heading font-bold text-sm inline-flex items-center gap-2 cursor-pointer"
              >
                <span>{t('Show all movers', 'Sab movers dikhayein')}</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {filteredMovers.slice(0, 8).map((mover) => (
                <RidoMoverCard
                  key={mover.id}
                  mover={mover}
                  href={`/movers/${mover.id}`}
                  distanceKm={searchState.distanceKm}
                  helpers={searchState.helpers}
                  phoneRevealed={Boolean(revealedPhones[mover.id])}
                  onCall={() => handleCallLead(mover.id, mover.name, mover.phone, 'Cargo & Movers', mover.name)}
                  onWhatsApp={() =>
                    handleWhatsAppLead(
                      mover.id,
                      mover.name,
                      mover.whatsapp || mover.phone,
                      'Cargo & Movers',
                      `/movers/${mover.id}`,
                      mover.name
                    )
                  }
                />
              ))}
            </div>
          )}
        </section>

        {/* =================================================================== */}
        {/* 5. OTHER SERVICES (4 Cards with Transparent Vehicle Artwork)        */}
        {/* =================================================================== */}
        {otherServicesList.length > 0 && (
          <section className="pt-10 md:pt-12">
            <h2 className="font-heading font-extrabold text-[21px] md:text-[28px] text-[var(--ink)] pb-3.5">
              {t('Other services', 'Doosri services')}
            </h2>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 md:gap-4">
              {otherServicesList.map((svc) => (
                <button
                  key={svc.id}
                  type="button"
                  onClick={() => {
                    updateSearch({ service: svc.id });
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="rido-card p-4 text-left hover:border-[var(--a)] transition cursor-pointer flex flex-col justify-between gap-2"
                >
                  <img
                    src={svc.img}
                    alt=""
                    loading="lazy"
                    className="w-28 md:w-40 h-16 md:h-24 mx-auto object-contain"
                  />
                  <div>
                    <b className="block font-heading font-bold text-[15px] md:text-[17px] text-[var(--ink)]">
                      {svc.title}
                    </b>
                    <small className="block text-[12.5px] md:text-[13.5px] text-[var(--mut)] mt-0.5">
                      {svc.sub}
                    </small>
                  </div>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* =================================================================== */}
        {/* 6. HOW IT WORKS (3 Clear Direct-Dealing Steps)                      */}
        {/* =================================================================== */}
        <section className="pt-10 md:pt-12">
          <h2 className="font-heading font-extrabold text-[21px] md:text-[28px] text-[var(--ink)] pb-3.5">
            {t('How it works', 'Kaise kaam karta hai')}
          </h2>
          <ol className="rido-card md:bg-transparent md:border-0 divide-y md:divide-y-0 divide-[var(--line)] px-4 md:px-0 grid grid-cols-1 md:grid-cols-3 md:gap-4">
            {[
              {
                num: '1',
                title: t('Choose', 'Chunein'),
                desc: t(
                  'See the real price and vehicle details before you message.',
                  'Message se pehle kiraya aur gaari ki tafseel dekhein.'
                ),
              },
              {
                num: '2',
                title: t('Talk', 'Baat karein'),
                desc: t(
                  'Call, chat or WhatsApp the owner directly.',
                  'Malik ko seedha call, chat ya WhatsApp karein.'
                ),
              },
              {
                num: '3',
                title: t('Go and pay', 'Jayein aur dein'),
                desc: t(
                  'Inspect the vehicle when you meet and settle directly.',
                  'Milne par gaari check karein aur direct hisaab karein.'
                ),
              },
            ].map((step) => (
              <li
                key={step.num}
                className="py-4 md:p-5 md:rounded-[24px] md:bg-[var(--card)] md:border md:border-[var(--line)] flex items-start gap-3.5"
              >
                <span className="w-10 h-10 rounded-[14px] bg-[var(--mint)] text-[var(--a)] font-heading font-extrabold text-lg flex items-center justify-center shrink-0">
                  {step.num}
                </span>
                <div>
                  <b className="block font-heading font-bold text-base md:text-lg text-[var(--ink)]">
                    {step.title}
                  </b>
                  <p className="text-sm text-[var(--mut)] mt-0.5 leading-relaxed">{step.desc}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        {/* =================================================================== */}
        {/* 7. PICK A CITY (4 Emerald Skyline Cards with Live DB Counts)        */}
        {/* =================================================================== */}
        <section className="pt-10 md:pt-12">
          <h2 className="font-heading font-extrabold text-[21px] md:text-[28px] text-[var(--ink)] pb-3.5">
            {t('Pick a city', 'Sheher chunein')}
          </h2>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 md:gap-4">
            {['Karachi', 'Lahore', 'Islamabad', 'Peshawar'].map((cityName) => {
              const count = dbCars.filter(
                (c) => c.city.toLowerCase() === cityName.toLowerCase()
              ).length;
              return (
                <button
                  key={cityName}
                  type="button"
                  onClick={() => {
                    updateSearch({ city: cityName });
                    router.push(`/cars?city=${encodeURIComponent(cityName)}`);
                  }}
                  className="relative h-[122px] md:h-[186px] rounded-[22px] md:rounded-[26px] overflow-hidden rido-hero-gradient text-white p-4 md:p-5 text-left flex flex-col justify-between cursor-pointer transition hover:opacity-95"
                >
                  <div className="relative z-10">
                    <b className="block font-heading font-extrabold text-lg md:text-2xl">
                      {cityName}
                    </b>
                    <small className="block text-xs md:text-sm text-[#CFE9DF] mt-0.5">
                      {count > 0
                        ? `${count} ${count === 1 ? t('car', 'gaari') : t('cars', 'gaariyan')}`
                        : t('Cars & rides', 'Gaariyan aur rides')}
                    </small>
                  </div>
                  <div className="absolute inset-x-0 bottom-0 h-20 md:h-28 pointer-events-none">
                    <CitySkylineSilhouette city={cityName} opacity={0.22} />
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* =================================================================== */}
        {/* 8. EARN WITH RIDO PARTNER BANNER (+ Active DB Promo if enabled)     */}
        {/* =================================================================== */}
        <section className="pt-10 md:pt-12 pb-6 grid grid-cols-1 lg:grid-cols-1 gap-4">
          {settings.announcement?.enabled && settings.announcement?.heading && (
            <div className="rounded-[22px] bg-[#FFC93C] text-[#1A1A1A] p-5 md:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <b className="block font-heading font-extrabold text-lg md:text-xl">
                  {settings.announcement.heading}
                </b>
                {settings.announcement.message && (
                  <p className="text-sm opacity-85 mt-0.5">{settings.announcement.message}</p>
                )}
              </div>
              {settings.announcement.badge && (
                <span className="self-start sm:self-center px-3.5 py-1.5 rounded-xl border-2 border-dashed border-[#1A1A1A]/50 font-heading font-extrabold text-sm">
                  {settings.announcement.badge}
                </span>
              )}
            </div>
          )}

          <div className="rounded-[26px] md:rounded-[34px] rido-hero-gradient text-white p-6 md:p-10 relative overflow-hidden flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="relative z-10 space-y-2.5 max-w-lg">
              <h2 className="font-heading font-extrabold text-2xl md:text-4xl text-white">
                {t('Earn with GoRido', 'GoRido se kamayein')}
              </h2>
              <p className="text-sm md:text-lg text-[#CFE9DF]">
                {t(
                  'Post your car, van, route or truck in 3 minutes and get direct customer calls & WhatsApp leads.',
                  'Apni gaari, van, route ya truck 3 minute mein lagayein aur direct customer calls aur WhatsApp leads payein.'
                )}
              </p>
              <div className="pt-2">
                <Link
                  href="/register"
                  className="keep-light min-h-[50px] px-6 rounded-2xl bg-white text-[#07503B] font-heading font-extrabold text-base inline-flex items-center gap-2 hover:opacity-95 transition"
                >
                  <span>{t('Start', 'Shuru karein')}</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>

            <img
              src="/vehicles/truck-e0a100.webp"
              alt=""
              loading="lazy"
              className="w-52 md:w-80 h-28 md:h-44 object-contain self-end md:self-center drop-shadow-[0_14px_20px_rgba(0,0,0,0.3)]"
            />
          </div>
        </section>
      </main>

      <AppFooter />
      <MobileNavBar />
    </div>
  );
}
