'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useCountry } from '@/app/context/CountryContext';
import { useSettings } from '@/app/context/SettingsContext';
import { useUiPreferences } from '@/app/context/UiPreferencesContext';
import { resolveAnyCountry } from '@/data/countries';
import { getActiveUser, isListingPaused, RegisteredUser, logoutActiveUser } from '@/data/userAuth';
import {
  consumeWishlistToast,
  getSavedWishlistItems,
  removeWishlistItem,
  saveWishlistItem,
  setPendingWishlist,
} from '@/data/wishlist';
import { recordClickEvent, recordLead } from '@/data/activityTracker';
import { slugify } from '@/data/storefrontEngine';
import { matchesShuttleRoute } from '@/data/marketplaceData';
import {
  isListingBookedOnDates,
  parseNaturalSearchInput,
  RidoSearchService,
  UnifiedSearchState,
} from '@/components/search/NaturalSearchParser';
import { resolveFallbackVehicleWebp } from '@/components/ui/VehicleShowcaseVisual';
import { primeInstantEntities, primeInstantEntity } from '@/lib/instantTransitCache';
import { maskPlate } from '@/lib/plate';
import { UnifiedHomeCardItem } from '@/components/home/parts/HomeListingCard';
import { ConciergeBookingPreset } from '@/components/home/parts/ConciergeBookingModal';
import { PRIMARY_SEVEN_CITIES, TRUCK_SIZE_SPECS } from '@/components/home/shapes';

export type ShortServiceCode = 'car' | 'drv' | 'ride' | 'van' | 'mov';
export type HomeOpenPanel =
  | ''
  | 'city'
  | 'from'
  | 'to'
  | 'd1'
  | 'd2'
  | 'day'
  | 'bk'
  | 'a'
  | 'b'
  | 'tr'
  | 'car'
  | 'country'
  | 'currency'
  | 'notif'
  | 'account'
  | 'menu';

export type OccasionKey = '' | 'wed' | 'air' | 'fam';

export const SERVICE_TO_SHORT: Record<RidoSearchService, ShortServiceCode> = {
  RENT_CAR: 'car',
  HIRE_DRIVER: 'drv',
  CITY_TO_CITY: 'ride',
  PICK_DROP: 'van',
  MOVERS: 'mov',
};

export const SHORT_TO_SERVICE: Record<ShortServiceCode, RidoSearchService> = {
  car: 'RENT_CAR',
  drv: 'HIRE_DRIVER',
  ride: 'CITY_TO_CITY',
  van: 'PICK_DROP',
  mov: 'MOVERS',
};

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

const HOME_FEED_STORAGE_KEY = 'rido_home_feed_snapshot_v5';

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

export function normalizeCarStandCategory(rawCat: string, title = ''): string {
  const hay = `${rawCat || ''} ${title || ''}`.toLowerCase();
  if (hay.includes('van') || hay.includes('hiace') || hay.includes('coaster') || hay.includes('apv') || hay.includes('bolan')) {
    return 'Van & HiAce';
  }
  if (hay.includes('luxury') || hay.includes('fortuner') || hay.includes('prado') || hay.includes('cruiser') || hay.includes('sonata') || hay.includes('audi') || hay.includes('mercedes') || hay.includes('bmw')) {
    return 'Luxury';
  }
  if (hay.includes('suv') || hay.includes('4x4') || hay.includes('4×4') || hay.includes('sportage') || hay.includes('tucson') || hay.includes('haval') || hay.includes('revo') || hay.includes('br-v') || hay.includes('crossover')) {
    return 'SUV & 4×4';
  }
  if (hay.includes('hatch') || hay.includes('alto') || hay.includes('cultus') || hay.includes('wagon') || hay.includes('swift') || hay.includes('mira') || hay.includes('passo') || hay.includes('picanto') || hay.includes('vitz')) {
    return 'Hatchback';
  }
  return 'Sedan';
}

export function formatIsoDateChip(iso: string, t: (en: string, ur?: string) => string): string {
  if (!iso) return '';
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  const now = new Date();
  const todayMid = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const targetMid = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diff = Math.round((targetMid - todayMid) / 86_400_000);
  const shortMd = d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  if (diff === 0) return `${t('Today', 'Aaj')}, ${shortMd}`;
  if (diff === 1) return `${t('Tomorrow', 'Kal')}, ${shortMd}`;
  return d
    .toLocaleDateString('en-GB', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
    })
    .replace(',', '');
}

export function formatIsoWhatsAppDate(iso: string): string {
  if (!iso) return '';
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return d
    .toLocaleDateString('en-GB', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
    })
    .replace(',', '');
}

export function computeInclusiveDays(d1: string, d2: string): number {
  if (!d1 || !d2) return 0;
  const a = new Date(`${d1}T00:00:00`).getTime();
  const b = new Date(`${d2}T00:00:00`).getTime();
  if (Number.isNaN(a) || Number.isNaN(b) || b < a) return 0;
  return Math.round((b - a) / 86_400_000) + 1;
}

export function toWhatsAppNumber(rawPhone: string): string {
  const digits = String(rawPhone || '').replace(/\D/g, '');
  if (digits.startsWith('03') && digits.length === 11) {
    return `92${digits.slice(1)}`;
  }
  if (digits.startsWith('3') && digits.length === 10) {
    return `92${digits}`;
  }
  return digits;
}

export function buildCardWhatsAppUrl(params: {
  phone: string;
  service: ShortServiceCode;
  title: string;
  facts: string[];
  priceText: string;
  unitText: string;
  placeLine: string;
  pickupDate: string;
  returnDate: string;
  href: string;
}): string {
  const svcPrefix: Record<ShortServiceCode, string> = {
    car: 'Car: ',
    drv: 'Driver: ',
    ride: 'Ride: ',
    van: 'Pick and drop: ',
    mov: 'Truck: ',
  };
  const lines: string[] = [
    'Assalam o Alaikum, I saw this on GoRido. Is it available?',
    '',
    `${svcPrefix[params.service]}${params.title}`,
  ];
  if (params.facts.length > 0) {
    lines.push(params.facts.join(', '));
  }
  lines.push(`Rate: ${params.priceText} ${params.unitText}`);
  if (params.placeLine) {
    lines.push(params.placeLine);
  }
  if (params.pickupDate && (params.service === 'car' || params.service === 'drv')) {
    const startFmt = formatIsoWhatsAppDate(params.pickupDate);
    const endFmt = params.returnDate ? formatIsoWhatsAppDate(params.returnDate) : '';
    lines.push(`Dates: ${startFmt}${endFmt ? ` to ${endFmt}` : ''}`);
  }
  const origin =
    typeof window !== 'undefined' && window.location.origin
      ? window.location.origin
      : 'https://gorido.co';
  lines.push(`${origin}${params.href}`);

  const waNum = toWhatsAppNumber(params.phone);
  return `https://wa.me/${waNum}?text=${encodeURIComponent(lines.join('\n'))}`;
}

export function useHomeMarketplace() {
  const router = useRouter();
  const {
    country,
    ipCountry,
    detectedCity,
    currency,
    setCountry,
    setCurrency,
    formatPrice,
  } = useCountry();
  const { settings, websiteCms, isCategoryActive } = useSettings();
  const { theme, isDark, toggleTheme, lang, toggleLang, t } = useUiPreferences();

  const isPakistan = !country || country.code === 'PK';
  const [returnToCountryCode, setReturnToCountryCode] = useState<string | null>(null);
  const userTouchedCityRef = useRef(false);

  const [activeUser, setActiveUser] = useState<RegisteredUser | null>(null);
  const [unreadInboxCount, setUnreadInboxCount] = useState(0);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [unreadNotifCount, setUnreadNotifCount] = useState(0);

  useEffect(() => {
    const syncUser = () => {
      setActiveUser(getActiveUser());
    };
    syncUser();
    window.addEventListener('safarpk_auth_state_changed', syncUser);
    window.addEventListener('storage', syncUser);
    return () => {
      window.removeEventListener('safarpk_auth_state_changed', syncUser);
      window.removeEventListener('storage', syncUser);
    };
  }, []);

  useEffect(() => {
    if (!activeUser) {
      setNotifications([]);
      setUnreadNotifCount(0);
      setUnreadInboxCount(0);
      return;
    }
    fetch('/api/notifications', { credentials: 'include', cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.success) {
          setNotifications(Array.isArray(d.notifications) ? d.notifications : []);
          setUnreadNotifCount(Number(d.unreadCount || 0));
        }
      })
      .catch(() => {});

    fetch('/api/chat', { credentials: 'include', cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (Array.isArray(d?.conversations)) {
          const unread = d.conversations.reduce(
            (sum: number, c: any) => sum + Number(c.unread_count || 0),
            0
          );
          setUnreadInboxCount(unread);
        }
      })
      .catch(() => {});
  }, [activeUser]);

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

  // Unified Search State
  const [searchState, setSearchState] = useState<UnifiedSearchState>({
    service: 'RENT_CAR',
    city: 'Karachi',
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

  const [occasion, setOccasion] = useState<OccasionKey>('');
  const [openPanel, setOpenPanel] = useState<HomeOpenPanel>('');
  const [pickerQuery, setPickerQuery] = useState('');
  const [pickedPinIdx, setPickedPinIdx] = useState(0);
  const [calendarMonthOffset, setCalendarMonthOffset] = useState(0);
  const [naturalText, setNaturalText] = useState('');
  const [flashedFields, setFlashedFields] = useState<Record<string, boolean>>({});
  const [activeCallKey, setActiveCallKey] = useState('');
  const [copiedCallKey, setCopiedCallKey] = useState('');
  const [mobileExpandedList, setMobileExpandedList] = useState(false);
  const [mobilePreviewCard, setMobilePreviewCard] = useState<UnifiedHomeCardItem | null>(null);

  const [conciergePreset, setConciergePreset] = useState<ConciergeBookingPreset>({
    open: false,
    requestType: 'CUSTOM',
    serviceCategory: 'RENT_CAR',
    city: 'Karachi',
    initialDate: '',
    returnDate: '',
    initialDetails: '',
  });
  const [customRequestDraft, setCustomRequestDraft] = useState('');

  const updateSearch = useCallback((patch: Partial<UnifiedSearchState>) => {
    if (patch.city !== undefined || patch.fromCity !== undefined) {
      userTouchedCityRef.current = true;
    }
    if (patch.service !== undefined) {
      setPickedPinIdx(0);
      setOpenPanel('');
    }
    setSearchState((prev) => ({ ...prev, ...patch }));
  }, []);

  // Live PostgreSQL Feeds
  const [dbCars, setDbCars] = useState<any[]>(() => HOME_FEED_CACHE.cars || []);
  const [dbDrivers, setDbDrivers] = useState<any[]>(() => HOME_FEED_CACHE.drivers || []);
  const [dbRides, setDbRides] = useState<any[]>(() => HOME_FEED_CACHE.rides || []);
  const [dbShuttles, setDbShuttles] = useState<any[]>(() => HOME_FEED_CACHE.shuttles || []);
  const [dbMovers, setDbMovers] = useState<any[]>(() => HOME_FEED_CACHE.movers || []);
  const [loadingCars, setLoadingCars] = useState<boolean>(() => HOME_FEED_CACHE.cars === null);
  const [loadingServices, setLoadingServices] = useState<boolean>(() => HOME_FEED_CACHE.drivers === null);

  const [feedError, setFeedError] = useState<Record<RidoSearchService, boolean>>({
    RENT_CAR: false,
    HIRE_DRIVER: false,
    CITY_TO_CITY: false,
    PICK_DROP: false,
    MOVERS: false,
  });

  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [lastCompletedTrip, setLastCompletedTrip] = useState<{
    id: string;
    title: string;
    serviceType: string;
    city: string;
    image: string;
  } | null>(null);

  const lastFetchRef = useRef<number>(0);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 2800);
  }, []);

  // Auto-select visitor's IP city when detected (or fallback cleanly to All of Pakistan if default Karachi has 0 cars and other cities have cars)
  useEffect(() => {
    if (userTouchedCityRef.current) return;
    if (!isPakistan) return;
    if (detectedCity) {
      const pkCities = country?.cities || [...PRIMARY_SEVEN_CITIES];
      const matched = pkCities.find(
        (c) => !c.toLowerCase().startsWith('all ') && c.toLowerCase() === detectedCity.toLowerCase()
      );
      if (matched) {
        const hasCarsInDetected =
          dbCars.length === 0 ||
          dbCars.some(
            (c) =>
              !isListingPaused(c.id, c.owner) &&
              c.city?.toLowerCase() === matched.toLowerCase()
          );
        if (hasCarsInDetected) {
          setSearchState((prev) => ({
            ...prev,
            city: matched,
          }));
          return;
        }
      }
    }
    // If Karachi has 0 live cars in DB while other cities DO have cars, default to ALL so visitor sees live inventory immediately
    if (
      dbCars.length > 0 &&
      !dbCars.some(
        (c) => !isListingPaused(c.id, c.owner) && c.city?.toLowerCase() === 'karachi'
      )
    ) {
      setSearchState((prev) => (prev.city === 'Karachi' ? { ...prev, city: 'ALL' } : prev));
    }
  }, [detectedCity, isPakistan, country?.cities, dbCars]);

  const loadFeeds = useCallback((manualRetry = false) => {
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
          const rate = Number(l.daily_rate_pkr || 0);
          const rawImg =
            Array.isArray(l.image_gallery) &&
            l.image_gallery[0] &&
            !String(l.image_gallery[0]).includes('images.unsplash.com')
              ? String(l.image_gallery[0]).trim()
              : '';
          const rawCat = String(l.category || '').trim();
          const standCategory = normalizeCarStandCategory(rawCat, String(l.title || ''));
          const rawPlate = l.registration_number ? String(l.registration_number).trim() : '';
          const plateMasked = rawPlate
            ? rawPlate.includes('*')
              ? rawPlate
              : maskPlate(rawPlate)
            : '';

          return {
            id: String(l.id),
            name: String(l.title || `${l.brand || ''} ${l.model || ''}`.trim() || 'Vehicle'),
            category: rawCat || standCategory,
            standCategory,
            modelYear: l.model_year ? String(l.model_year).trim() : '',
            transmission: l.transmission ? String(l.transmission).trim() : '',
            fuelType: l.fuel_type ? String(l.fuel_type).trim() : '',
            seats: l.seats ? Number(l.seats) : 0,
            color: l.color ? String(l.color).trim() : '',
            city: String(l.city || '').trim(),
            pickupAddress: l.pickup_address ? String(l.pickup_address).trim() : '',
            priceNum: rate,
            owner: String(l.business_name || l.owner_name || '').trim(),
            phone: String(l.owner_phone || '').trim(),
            image: rawImg,
            registrationNumber: plateMasked,
            withDriver: Boolean(l.with_driver),
            serviceScope: String(
              l.service_scope || (l.with_driver ? 'BOTH' : 'WITHOUT_DRIVER')
            ).toUpperCase(),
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
            const nm = String(d.name || d.full_name || 'Driver').trim();
            const initials =
              nm
                .split(/\s+/)
                .filter(Boolean)
                .slice(0, 2)
                .map((w: string) => w[0]?.toUpperCase() || '')
                .join('') || 'DR';
            const dayNum = Number(d.daily_12h_rate_pkr || 0);
            const gallery = Array.isArray(d.image_gallery)
              ? d.image_gallery
                  .map((u: unknown) => String(u || '').trim())
                  .filter(
                    (u: string) =>
                      u && !u.includes('images.unsplash.com') && !u.toLowerCase().endsWith('.svg')
                  )
              : [];
            const langs = Array.isArray(d.languages)
              ? d.languages.map((x: unknown) => String(x || '').trim()).filter(Boolean).join(', ')
              : d.languages
              ? String(d.languages).trim()
              : '';
            return {
              id: String(d.id),
              name: nm,
              slug: slugify(nm),
              initials,
              image: gallery[0] || '',
              city: String(d.city || '').trim(),
              experienceYears:
                d.experience_years !== null && d.experience_years !== undefined && d.experience_years !== ''
                  ? Number(d.experience_years)
                  : null,
              licenseCategory: d.license_category ? String(d.license_category).trim() : '',
              languages: langs,
              city12Num: dayNum,
              phone: String(d.driver_phone || '').trim(),
              unavailableDates: Array.isArray(d.unavailable_dates) ? d.unavailable_dates : [],
              isVerified: Boolean(d.is_verified_partner || d.verified_chauffeur),
              isFeaturedDb: Boolean(d.is_featured),
              isTopTrusted: Boolean(d.is_top_trusted),
            };
          });
          HOME_FEED_CACHE.drivers = mappedDrivers;
          primeInstantEntities('driver', dRes.drivers);
          for (const drv of mappedDrivers) {
            primeInstantEntity('driver', drv.id, drv);
            primeInstantEntity('driver', drv.slug, drv);
          }
          setDbDrivers(mappedDrivers);
        }

        if (iRes?.success && Array.isArray(iRes.trips)) {
          const mappedRides = iRes.trips.map((trip: any) => {
            const gallery = Array.isArray(trip.image_gallery)
              ? trip.image_gallery
                  .map((u: unknown) => String(u || '').trim())
                  .filter(
                    (u: string) =>
                      u && !u.includes('images.unsplash.com') && !u.toLowerCase().endsWith('.svg')
                  )
              : [];
            let timeLabel = '';
            if (trip.departure_time) {
              const dt = new Date(trip.departure_time);
              if (!Number.isNaN(dt.getTime())) {
                timeLabel = dt
                  .toLocaleTimeString('en-US', {
                    hour: 'numeric',
                    minute: '2-digit',
                    hour12: true,
                  })
                  .toLowerCase();
              } else {
                timeLabel = String(trip.departure_time).trim();
              }
            } else if (trip.schedule_label) {
              timeLabel = String(trip.schedule_label).trim();
            }

            return {
              id: String(trip.id),
              image: gallery[0] || '',
              fromCity: String(trip.origin_city || '').trim(),
              toCity: String(trip.destination_city || '').trim(),
              pickupPoint: trip.pickup_point ? String(trip.pickup_point).trim() : '',
              car: trip.vehicle_type ? String(trip.vehicle_type).trim() : '',
              time: timeLabel,
              fullFareNum: Number(trip.full_car_fare_pkr || 0),
              pricePerSeat: Number(trip.per_seat_fare_pkr || 0),
              rideType: String(trip.booking_mode || 'BOTH').toUpperCase(),
              availableSeats:
                trip.available_seats !== null && trip.available_seats !== undefined
                  ? Number(trip.available_seats)
                  : null,
              op: String(trip.operator_name || trip.provider_name || '').trim(),
              phone: String(trip.phone || trip.provider_phone || '').trim(),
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
            const monFare = Number(s.monthly_fare_pkr || s.monthly_fee_pkr || 0);
            const gallery = Array.isArray(s.image_gallery)
              ? s.image_gallery
                  .map((u: unknown) => String(u || '').trim())
                  .filter(
                    (u: string) =>
                      u && !u.includes('images.unsplash.com') && !u.toLowerCase().endsWith('.svg')
                  )
              : [];
            return {
              id: String(s.id),
              image: gallery[0] || '',
              city: String(s.city || '').trim(),
              from:
                Array.isArray(s.pickup_stops) && s.pickup_stops[0]
                  ? String(s.pickup_stops[0]).trim()
                  : String(s.start_point || s.route_name || s.city || '').trim(),
              to:
                Array.isArray(s.dropoff_stops) && s.dropoff_stops[0]
                  ? String(s.dropoff_stops[0]).trim()
                  : String(s.end_point || '').trim(),
              stops: [
                ...(Array.isArray(s.pickup_stops) ? s.pickup_stops : []),
                ...(Array.isArray(s.dropoff_stops) ? s.dropoff_stops : []),
              ],
              veh: s.vehicle_model ? String(s.vehicle_model).trim() : '',
              pick: s.morning_departure_time ? String(s.morning_departure_time).trim() : '',
              back: s.evening_return_time ? String(s.evening_return_time).trim() : '',
              fareNum: monFare,
              category: s.category ? String(s.category).trim() : '',
              op: String(s.operator || s.operator_name || '').trim(),
              phone: String(s.operator_phone || s.phone || '').trim(),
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
            const baseNum = Number(m.base_rate_pkr || 0);
            const kmNum = Number(m.per_km_rate_pkr || 120);
            const helperNum = Number(m.per_helper_rate_pkr || 1000);
            const gallery = Array.isArray(m.image_gallery)
              ? m.image_gallery
                  .map((u: unknown) => String(u || '').trim())
                  .filter(
                    (u: string) =>
                      u && !u.includes('images.unsplash.com') && !u.toLowerCase().endsWith('.svg')
                  )
              : [];
            return {
              id: String(m.id),
              image: gallery[0] || '',
              name: String(m.company_name || '').trim(),
              city: String(m.city || '').trim(),
              trucks: String(m.trucks || m.truck_type || m.truck_size || 'Shehzore').trim(),
              baseFareNum: baseNum,
              perKmNum: kmNum,
              helperNum,
              category: m.category ? String(m.category).trim() : '',
              phone: String(m.phone || m.owner_phone || '').trim(),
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
  }, []);

  useEffect(() => {
    const cached = readCachedHomeFeed();
    if (cached.cars && cached.cars.length > 0) {
      primeInstantEntities('car', cached.cars);
      setDbCars(cached.cars);
      setLoadingCars(false);
    }
    if (cached.drivers) {
      setDbDrivers(cached.drivers);
      setLoadingServices(false);
    }
    if (cached.rides) setDbRides(cached.rides);
    if (cached.shuttles) setDbShuttles(cached.shuttles);
    if (cached.movers) setDbMovers(cached.movers);

    loadFeeds(false);
    const interval = setInterval(() => loadFeeds(false), 180_000);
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
              const title = String(done.listing_title || done.vehicle_title || 'Recent trip');
              setLastCompletedTrip({
                id: String(done.id),
                title,
                serviceType: String(done.service_type || 'CAR_RENTAL'),
                city: String(done.vehicle_city || done.city || ''),
                image: resolveFallbackVehicleWebp(title),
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
  }, [loadFeeds, showToast]);

  // Filtered raw feeds
  const occasionBodies: Record<Exclude<OccasionKey, ''>, string[]> = useMemo(
    () => ({
      wed: ['Luxury', 'SUV & 4×4'],
      air: ['Sedan', 'Hatchback', 'Luxury'],
      fam: ['Van & HiAce', 'SUV & 4×4'],
    }),
    []
  );

  const cityActiveCars = useMemo(() => {
    return dbCars.filter((car) => {
      if (isListingPaused(car.id, car.owner)) return false;
      if (searchState.city && searchState.city !== 'ALL') {
        if (car.city.toLowerCase() !== searchState.city.toLowerCase()) return false;
      }
      return true;
    });
  }, [dbCars, searchState.city]);

  const filteredCars = useMemo(() => {
    return cityActiveCars
      .filter((car) => {
        if (searchState.driverMode === 'SELF_DRIVE') {
          if (car.serviceScope === 'WITH_DRIVER_ONLY' || car.serviceScope === 'WITH_DRIVER') {
            return false;
          }
        } else if (searchState.driverMode === 'WITH_DRIVER') {
          if (!car.withDriver && car.serviceScope === 'WITHOUT_DRIVER') return false;
        }
        if (occasion) {
          if (!occasionBodies[occasion].includes(car.standCategory)) return false;
        } else if (searchState.vehicleCategory && searchState.vehicleCategory !== 'ALL') {
          if (car.standCategory !== searchState.vehicleCategory) return false;
        }
        if (searchState.keyword.trim()) {
          const q = searchState.keyword.trim().toLowerCase();
          const hay = `${car.name} ${car.category} ${car.standCategory} ${car.city} ${car.owner}`.toLowerCase();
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
        if (a.isBookedOnDates !== b.isBookedOnDates) return a.isBookedOnDates ? 1 : -1;
        if (Boolean(a.isTopTrusted) !== Boolean(b.isTopTrusted)) return a.isTopTrusted ? -1 : 1;
        if (Boolean(a.isFeaturedDb) !== Boolean(b.isFeaturedDb)) return a.isFeaturedDb ? -1 : 1;
        return 0;
      });
  }, [
    cityActiveCars,
    searchState.driverMode,
    searchState.vehicleCategory,
    searchState.keyword,
    searchState.pickupDate,
    searchState.returnDate,
    occasion,
    occasionBodies,
  ]);

  const filteredDrivers = useMemo(() => {
    return dbDrivers
      .filter((d) => {
        if (searchState.city && searchState.city !== 'ALL') {
          if (d.city.toLowerCase() !== searchState.city.toLowerCase()) return false;
        }
        if (searchState.keyword.trim()) {
          const q = searchState.keyword.trim().toLowerCase();
          if (!`${d.name} ${d.city} ${d.languages}`.toLowerCase().includes(q)) return false;
        }
        return true;
      })
      .map((d) => ({
        ...d,
        isBookedOnDates: isListingBookedOnDates(
          d.unavailableDates,
          searchState.pickupDate,
          searchState.returnDate
        ),
      }))
      .sort((a, b) => {
        if (a.isBookedOnDates !== b.isBookedOnDates) return a.isBookedOnDates ? 1 : -1;
        if (Boolean(a.isTopTrusted) !== Boolean(b.isTopTrusted)) return a.isTopTrusted ? -1 : 1;
        if (Boolean(a.isFeaturedDb) !== Boolean(b.isFeaturedDb)) return a.isFeaturedDb ? -1 : 1;
        return 0;
      });
  }, [dbDrivers, searchState.city, searchState.keyword, searchState.pickupDate, searchState.returnDate]);

  const filteredRides = useMemo(() => {
    return dbRides
      .filter((ride) => {
        if (isListingPaused(ride.id, ride.op)) return false;
        if (
          searchState.fromCity &&
          ride.fromCity.toLowerCase() !== searchState.fromCity.toLowerCase()
        ) {
          return false;
        }
        if (
          searchState.toCity &&
          ride.toCity.toLowerCase() !== searchState.toCity.toLowerCase()
        ) {
          return false;
        }
        if (
          searchState.bookingMode === 'FULL_VEHICLE' &&
          (ride.rideType === 'SEAT_SHARING' || ride.rideType === 'SEATS')
        ) {
          return false;
        }
        if (
          searchState.bookingMode === 'SEAT' &&
          ride.availableSeats !== null &&
          ride.availableSeats < searchState.seats &&
          ride.rideType !== 'FULL_CAR'
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (Boolean(a.isTopTrusted) !== Boolean(b.isTopTrusted)) return a.isTopTrusted ? -1 : 1;
        if (Boolean(a.isFeaturedDb) !== Boolean(b.isFeaturedDb)) return a.isFeaturedDb ? -1 : 1;
        return 0;
      });
  }, [
    dbRides,
    searchState.fromCity,
    searchState.toCity,
    searchState.bookingMode,
    searchState.seats,
  ]);

  const filteredShuttles = useMemo(() => {
    return dbShuttles
      .filter((s) => {
        if (searchState.city && searchState.city !== 'ALL') {
          if (s.city.toLowerCase() !== searchState.city.toLowerCase()) return false;
        }
        if (searchState.shuttlePurpose !== 'ALL') {
          const cat = String(s.category || '').toUpperCase();
          if (
            searchState.shuttlePurpose === 'SCHOOL' &&
            !cat.includes('SCHOOL') &&
            !cat.includes('COLLEGE') &&
            !cat.includes('STUDENT')
          ) {
            return false;
          }
          if (
            searchState.shuttlePurpose === 'OFFICE' &&
            !cat.includes('OFFICE') &&
            !cat.includes('COMMUTER')
          ) {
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
  }, [
    dbShuttles,
    searchState.city,
    searchState.shuttlePurpose,
    searchState.pickupArea,
    searchState.dropArea,
  ]);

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

  // Unified Card Items for Active Service (Strictly matching CARDS.md — zero guessed facts!)
  const activeUnifiedCards: UnifiedHomeCardItem[] = useMemo(() => {
    const svc = SERVICE_TO_SHORT[searchState.service];

    if (svc === 'car') {
      return filteredCars.map((c, idx) => {
        const isReal = Boolean(c.image);
        const img = c.image || resolveFallbackVehicleWebp(`${c.standCategory} ${c.name}`, c.color);
        const facts = [c.modelYear, c.transmission, c.fuelType].filter(Boolean);
        const placeLine = [c.pickupAddress, c.city].filter(Boolean).join(', ');
        const priceText = formatPrice(c.priceNum);
        const unitText = t('a day', 'rozana');
        const href = `/listing/${c.id}`;
        const tag: UnifiedHomeCardItem['tag'] = c.isBookedOnDates
          ? 'bkd'
          : c.isTopTrusted
          ? 'top1'
          : c.isFeaturedDb
          ? 'fea'
          : '';
        const tagLabel =
          tag === 'bkd'
            ? t('Booked on your dates', 'In dino book hai')
            : tag === 'top1'
            ? t('Top Trusted', 'Top Trusted')
            : tag === 'fea'
            ? t('Featured', 'Featured')
            : '';

        return {
          key: `car:${c.id}:${idx}`,
          id: c.id,
          service: 'car',
          serviceTypeLabel: 'CAR_RENTAL',
          href,
          title: c.name,
          image: img,
          isRealPhoto: isReal,
          initials: '',
          isVerified: c.isVerified,
          plateMasked: c.registrationNumber || '',
          tag,
          tagLabel,
          isOff: Boolean(c.isBookedOnDates),
          facts,
          placeLine,
          priceText,
          priceNum: c.priceNum,
          unitText,
          ownerLabel: t('Owner', 'Owner'),
          ownerName: c.owner || 'GoRido Host',
          phone: c.phone,
          whatsappHref: buildCardWhatsAppUrl({
            phone: c.phone,
            service: 'car',
            title: c.name,
            facts,
            priceText,
            unitText,
            placeLine,
            pickupDate: searchState.pickupDate,
            returnDate: searchState.returnDate,
            href,
          }),
          isSaved: savedIds.includes(c.id),
        };
      });
    }

    if (svc === 'drv') {
      return filteredDrivers.map((d, idx) => {
        const expFact =
          d.experienceYears !== null && d.experienceYears > 0
            ? `${d.experienceYears} ${d.experienceYears === 1 ? t('year', 'saal') : t('years', 'saal')}`
            : '';
        const facts = [expFact, d.licenseCategory].filter(Boolean);
        const placeLine = d.city || 'Pakistan';
        const priceText = formatPrice(d.city12Num);
        const unitText = t('a day', 'rozana');
        const href = `/driver/${d.slug || d.id}`;
        const tag: UnifiedHomeCardItem['tag'] = d.isBookedOnDates
          ? 'bkd'
          : d.isTopTrusted
          ? 'top1'
          : d.isFeaturedDb
          ? 'fea'
          : '';
        const tagLabel =
          tag === 'bkd'
            ? t('Booked on your dates', 'In dino book hai')
            : tag === 'top1'
            ? t('Top Trusted', 'Top Trusted')
            : tag === 'fea'
            ? t('Featured', 'Featured')
            : '';

        return {
          key: `drv:${d.id}:${idx}`,
          id: d.id,
          service: 'drv',
          serviceTypeLabel: 'CHAUFFEUR',
          href,
          title: d.name,
          image: d.image || '',
          isRealPhoto: Boolean(d.image),
          initials: d.image ? '' : d.initials,
          isVerified: d.isVerified,
          plateMasked: '',
          tag,
          tagLabel,
          isOff: Boolean(d.isBookedOnDates),
          facts,
          placeLine,
          priceText,
          priceNum: d.city12Num,
          unitText,
          ownerLabel: d.languages ? t('Speaks', 'Bolta hai') : t('City', 'Sheher'),
          ownerName: d.languages || d.city || 'Urdu',
          phone: d.phone,
          whatsappHref: buildCardWhatsAppUrl({
            phone: d.phone,
            service: 'drv',
            title: d.name,
            facts,
            priceText,
            unitText,
            placeLine,
            pickupDate: searchState.pickupDate,
            returnDate: searchState.returnDate,
            href,
          }),
          isSaved: savedIds.includes(d.id),
        };
      });
    }

    if (svc === 'ride') {
      const isWhole = searchState.bookingMode === 'FULL_VEHICLE';
      return filteredRides.map((r, idx) => {
        const isReal = Boolean(r.image);
        const img = r.image || resolveFallbackVehicleWebp(r.car || 'SUV');
        const seatsFact =
          r.availableSeats !== null
            ? `${r.availableSeats} ${r.availableSeats === 1 ? 'seat' : 'seats'} left`
            : '';
        const facts = [r.time, r.car, seatsFact].filter(Boolean);
        const placeLine = r.pickupPoint
          ? `${r.pickupPoint}, ${r.fromCity}`
          : r.fromCity
          ? `${t('Leaves from', 'Nikalti hai')} ${r.fromCity}`
          : '';
        const fareNum = isWhole
          ? r.fullFareNum || r.pricePerSeat * 4
          : r.pricePerSeat || r.fullFareNum;
        const priceText = formatPrice(fareNum);
        const unitText = isWhole ? t('whole car', 'puri gaari') : t('a seat', 'aik seat');
        const href = `/city-to-city/${r.id}`;
        const title = `${r.fromCity} to ${r.toCity}`;
        const tag: UnifiedHomeCardItem['tag'] = r.isTopTrusted
          ? 'top1'
          : r.isFeaturedDb
          ? 'fea'
          : '';
        const tagLabel =
          tag === 'top1'
            ? t('Top Trusted', 'Top Trusted')
            : tag === 'fea'
            ? t('Featured', 'Featured')
            : '';

        return {
          key: `ride:${r.id}:${idx}`,
          id: r.id,
          service: 'ride',
          serviceTypeLabel: 'CITY_TO_CITY',
          href,
          title,
          image: img,
          isRealPhoto: isReal,
          initials: '',
          isVerified: r.isVerified,
          plateMasked: '',
          tag,
          tagLabel,
          isOff: false,
          facts,
          placeLine,
          priceText,
          priceNum: fareNum,
          unitText,
          ownerLabel: t('Driver', 'Driver'),
          ownerName: r.op || 'Operator',
          phone: r.phone,
          whatsappHref: buildCardWhatsAppUrl({
            phone: r.phone,
            service: 'ride',
            title,
            facts,
            priceText,
            unitText,
            placeLine,
            pickupDate: searchState.pickupDate,
            returnDate: '',
            href,
          }),
          isSaved: savedIds.includes(r.id),
        };
      });
    }

    if (svc === 'van') {
      return filteredShuttles.map((s, idx) => {
        const isReal = Boolean(s.image);
        const img = s.image || '/vehicles/van-white.webp';
        const backFact = s.back ? `${t('back', 'wapsi')} ${s.back}` : '';
        const facts = [s.pick, backFact].filter(Boolean);
        const title = s.to ? `${s.from} to ${s.to}` : s.from || 'Pick & drop van';
        const placeLine = s.from ? `${t('Comes to', 'Aati hai')} ${s.from}` : s.city;
        const priceText = formatPrice(s.fareNum);
        const unitText = t('a month', 'mahinay ka');
        const href = `/shuttles/${s.id}`;
        const tag: UnifiedHomeCardItem['tag'] = s.isTopTrusted
          ? 'top1'
          : s.isFeaturedDb
          ? 'fea'
          : '';
        const tagLabel =
          tag === 'top1'
            ? t('Top Trusted', 'Top Trusted')
            : tag === 'fea'
            ? t('Featured', 'Featured')
            : '';

        return {
          key: `van:${s.id}:${idx}`,
          id: s.id,
          service: 'van',
          serviceTypeLabel: 'PICK_DROP',
          href,
          title,
          image: img,
          isRealPhoto: isReal,
          initials: '',
          isVerified: s.isVerified,
          plateMasked: '',
          tag,
          tagLabel,
          isOff: false,
          facts,
          placeLine,
          priceText,
          priceNum: s.fareNum,
          unitText,
          ownerLabel: s.category || t('Daily', 'Rozana'),
          ownerName: s.op || 'Shuttle Operator',
          phone: s.phone,
          whatsappHref: buildCardWhatsAppUrl({
            phone: s.phone,
            service: 'van',
            title,
            facts,
            priceText,
            unitText,
            placeLine,
            pickupDate: '',
            returnDate: '',
            href,
          }),
          isSaved: savedIds.includes(s.id),
        };
      });
    }

    // MOVERS
    return filteredMovers.map((m, idx) => {
      const isReal = Boolean(m.image);
      const img = m.image || resolveFallbackVehicleWebp(`truck ${m.trucks}`);
      const estNum =
        m.baseFareNum +
        searchState.distanceKm * m.perKmNum +
        searchState.helpers * m.helperNum;
      const facts = [
        `${searchState.distanceKm} km`,
        searchState.helpers === 0
          ? t('no helpers', 'koi mazdoor nahi')
          : `${searchState.helpers} ${
              searchState.helpers === 1 ? t('helper', 'mazdoor') : t('helpers', 'mazdoor')
            }`,
      ];
      const placeLine = `${t('Picks up in', ' Aata hai')} ${
        searchState.city === 'ALL' ? t('any city', 'kisi bhi sheher') : m.city || searchState.city
      }`.trim();
      const priceText = formatPrice(estNum);
      const unitText = t('estimate', 'andaza');
      const href = `/movers/${m.id}`;
      const title = m.trucks || m.name || 'Moving Truck';
      const tag: UnifiedHomeCardItem['tag'] = m.isTopTrusted
        ? 'top1'
        : m.isFeaturedDb
        ? 'fea'
        : '';
      const tagLabel =
        tag === 'top1'
          ? t('Top Trusted', 'Top Trusted')
          : tag === 'fea'
          ? t('Featured', 'Featured')
          : '';

      return {
        key: `mov:${m.id}:${idx}`,
        id: m.id,
        service: 'mov',
        serviceTypeLabel: 'HOME_SHIFTING',
        href,
        title,
        image: img,
        isRealPhoto: isReal,
        initials: '',
        isVerified: m.isVerified,
        plateMasked: '',
        tag,
        tagLabel,
        isOff: false,
        facts,
        placeLine,
        priceText,
        priceNum: estNum,
        unitText,
        ownerLabel: t('Company', 'Company'),
        ownerName: m.name || 'Moving Company',
        phone: m.phone,
        whatsappHref: buildCardWhatsAppUrl({
          phone: m.phone,
          service: 'mov',
          title,
          facts,
          priceText,
          unitText,
          placeLine,
          pickupDate: searchState.pickupDate,
          returnDate: '',
          href,
        }),
        isSaved: savedIds.includes(m.id),
      };
    });
  }, [
    searchState,
    filteredCars,
    filteredDrivers,
    filteredRides,
    filteredShuttles,
    filteredMovers,
    formatPrice,
    savedIds,
    t,
  ]);

  // Live lowest prices per service in the selected city (for service strip / phone stage)
  const serviceLowestPrices = useMemo(() => {
    const cityFilter = (itemCity: string) =>
      !searchState.city ||
      searchState.city === 'ALL' ||
      itemCity.toLowerCase() === searchState.city.toLowerCase();

    const carRates = dbCars
      .filter((c) => !isListingPaused(c.id, c.owner) && cityFilter(c.city) && c.priceNum > 0)
      .map((c) => c.priceNum);
    const drvRates = dbDrivers
      .filter((d) => cityFilter(d.city) && d.city12Num > 0)
      .map((d) => d.city12Num);
    const rideRates = dbRides
      .filter((r) => !isListingPaused(r.id, r.op) && (r.pricePerSeat > 0 || r.fullFareNum > 0))
      .map((r) => (r.pricePerSeat > 0 ? r.pricePerSeat : r.fullFareNum));
    const vanRates = dbShuttles
      .filter((s) => cityFilter(s.city) && s.fareNum > 0)
      .map((s) => s.fareNum);

    return {
      car: carRates.length > 0 ? Math.min(...carRates) : null,
      drv: drvRates.length > 0 ? Math.min(...drvRates) : null,
      ride: rideRates.length > 0 ? Math.min(...rideRates) : null,
      van: vanRates.length > 0 ? Math.min(...vanRates) : null,
    };
  }, [dbCars, dbDrivers, dbRides, dbShuttles, searchState.city]);

  // Mover truck size live estimator using lowest active company rates (fallback to standard formula if 0 movers in city)
  const lowestMoverRateBasis = useMemo(() => {
    const pool = filteredMovers.length > 0 ? filteredMovers : dbMovers;
    if (pool.length === 0) {
      return { baseAdd: 0, perKm: 120, perHelper: 1000 };
    }
    let best = pool[0];
    let bestEst =
      best.baseFareNum +
      searchState.distanceKm * best.perKmNum +
      searchState.helpers * best.helperNum;
    for (const m of pool.slice(1)) {
      const est =
        m.baseFareNum + searchState.distanceKm * m.perKmNum + searchState.helpers * m.helperNum;
      if (est < bestEst) {
        best = m;
        bestEst = est;
      }
    }
    return {
      baseAdd: Math.max(0, best.baseFareNum - 4500),
      perKm: best.perKmNum || 120,
      perHelper: best.helperNum || 1000,
    };
  }, [filteredMovers, dbMovers, searchState.distanceKm, searchState.helpers]);

  const estimateTruckPrice = useCallback(
    (truckBase: number) => {
      return (
        truckBase +
        lowestMoverRateBasis.baseAdd +
        searchState.distanceKm * lowestMoverRateBasis.perKm +
        searchState.helpers * lowestMoverRateBasis.perHelper
      );
    },
    [lowestMoverRateBasis, searchState.distanceKm, searchState.helpers]
  );

  // Save / Wishlist toggle for any unified card
  const handleToggleSaveCard = useCallback(
    (card: UnifiedHomeCardItem) => {
      const user = getActiveUser();
      const catMap: Record<ShortServiceCode, 'car' | 'driver' | 'ride' | 'shuttle' | 'mover'> = {
        car: 'car',
        drv: 'driver',
        ride: 'ride',
        van: 'shuttle',
        mov: 'mover',
      };
      const item = {
        id: card.id,
        category: catMap[card.service],
        title: card.title,
        name: card.title,
        specs: card.facts.join(' · '),
        city: searchState.city === 'ALL' ? 'Pakistan' : searchState.city,
        rate: card.priceText,
        price: card.priceText,
        image: card.image || '',
        href: card.href,
      };
      if (!user) {
        setPendingWishlist(item as any, '/');
        router.push('/login?returnUrl=%2F&pendingWishlist=1');
        return;
      }
      if (savedIds.includes(card.id)) {
        removeWishlistItem(card.id);
        setSavedIds((p) => p.filter((x) => x !== card.id));
        showToast(t('Removed from saved', 'Pasand se hata diya'));
      } else {
        saveWishlistItem(item as any);
        setSavedIds((p) => [...p, card.id]);
        showToast(t('Saved', 'Save ho gaya'));
      }
    },
    [router, savedIds, searchState.city, showToast, t]
  );

  // Call action: Phone (<768px) dials immediately; Desktop reveals digits on 1st click, copies on 2nd click
  const handleCallCard = useCallback(
    (card: UnifiedHomeCardItem, isPhoneViewport: boolean) => {
      const cleanTel = String(card.phone || '').replace(/[^0-9+]/g, '');
      if (isPhoneViewport) {
        recordClickEvent({
          clickType: 'CALL_CLICK',
          targetId: card.id,
          targetTitle: card.title,
          targetCategory: card.serviceTypeLabel,
          targetOwnerName: card.ownerName,
          city: searchState.city === 'ALL' ? 'Pakistan' : searchState.city,
        });
        recordLead({
          userId: card.id,
          customerName: activeUser?.name || 'Marketplace Caller',
          customerPhone: activeUser?.phone || 'Phone Dial',
          customerCity: searchState.city === 'ALL' ? 'Pakistan' : searchState.city,
          serviceType: card.serviceTypeLabel,
          notes: `Call tapped for ${card.title}`,
        });
        if (cleanTel) {
          window.location.href = `tel:${cleanTel}`;
        }
        return;
      }

      // Desktop behavior
      if (activeCallKey === card.key) {
        // 2nd click -> copy phone number, do NOT record extra lead
        try {
          navigator.clipboard?.writeText(cleanTel).catch(() => {});
        } catch {}
        setCopiedCallKey(card.key);
        setTimeout(() => {
          setCopiedCallKey((curr) => (curr === card.key ? '' : curr));
        }, 1800);
        return;
      }

      // 1st click -> reveal phone number & record 1 lead
      setActiveCallKey(card.key);
      setCopiedCallKey('');
      recordClickEvent({
        clickType: 'CALL_CLICK',
        targetId: card.id,
        targetTitle: card.title,
        targetCategory: card.serviceTypeLabel,
        targetOwnerName: card.ownerName,
        city: searchState.city === 'ALL' ? 'Pakistan' : searchState.city,
      });
      recordLead({
        userId: card.id,
        customerName: activeUser?.name || 'Marketplace Caller',
        customerPhone: activeUser?.phone || 'Desktop Call Reveal',
        customerCity: searchState.city === 'ALL' ? 'Pakistan' : searchState.city,
        serviceType: card.serviceTypeLabel,
        notes: `Phone revealed for ${card.title}`,
      });
    },
    [activeCallKey, activeUser, searchState.city]
  );

  const handleWhatsAppCard = useCallback(
    (card: UnifiedHomeCardItem) => {
      recordClickEvent({
        clickType: 'WHATSAPP_CLICK',
        targetId: card.id,
        targetTitle: card.title,
        targetCategory: card.serviceTypeLabel,
        targetOwnerName: card.ownerName,
        city: searchState.city === 'ALL' ? 'Pakistan' : searchState.city,
      });
      recordLead({
        userId: card.id,
        customerName: activeUser?.name || 'WhatsApp Inquirer',
        customerPhone: activeUser?.phone || 'WhatsApp Chat',
        customerCity: searchState.city === 'ALL' ? 'Pakistan' : searchState.city,
        serviceType: card.serviceTypeLabel,
        notes: `WhatsApp inquiry for ${card.title}`,
      });
    },
    [activeUser, searchState.city]
  );

  const flashChangedFields = useCallback((fields: string[]) => {
    if (!fields.length) return;
    const map: Record<string, boolean> = {};
    for (const f of fields) map[f] = true;
    setFlashedFields(map);
    setTimeout(() => setFlashedFields({}), 1150);
  }, []);

  // Natural Language Search ("Or type: i need car in karachi from tomorrow for 2 days")
  const handleApplyNaturalSearch = useCallback(
    async (rawOverride?: string) => {
      const query = (rawOverride ?? naturalText).trim();
      if (!query) return;

      const localParsed = parseNaturalSearchInput(query, searchState);
      if (localParsed.matchedCount > 0) {
        if (localParsed.patch.city || localParsed.patch.fromCity) {
          userTouchedCityRef.current = true;
        }
        setOccasion('');
        setSearchState((prev) => ({ ...prev, ...localParsed.patch }));
        flashChangedFields(localParsed.changedFields);
      }

      if (localParsed.matchedCount < 2) {
        try {
          const res = await fetch('/api/ai-search', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ query, currentService: searchState.service }),
          });
          const data = await res.json().catch(() => null);
          if (res.ok && data?.patch && typeof data.patch === 'object') {
            const keys = Object.keys(data.patch);
            if (keys.length > 0) {
              if (data.patch.city || data.patch.fromCity) {
                userTouchedCityRef.current = true;
              }
              setOccasion('');
              setSearchState((prev) => ({ ...prev, ...data.patch }));
              flashChangedFields(keys);
            }
          }
        } catch {}
      }
    },
    [naturalText, searchState, flashChangedFields]
  );

  // Navigate to dedicated category search page ("See all")
  const handleSearchNavigate = useCallback(
    (override?: Partial<UnifiedSearchState>) => {
      const s = { ...searchState, ...(override || {}) };
      const params = new URLSearchParams();
      if (s.city && s.city !== 'ALL') params.set('city', s.city);
      if (s.pickupDate) params.set('from', s.pickupDate);
      if (s.returnDate) params.set('to', s.returnDate);
      if (s.keyword) params.set('search', s.keyword);

      if (s.service === 'RENT_CAR') {
        if (s.vehicleCategory && s.vehicleCategory !== 'ALL') {
          params.set('category', s.vehicleCategory);
        }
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
    },
    [router, searchState]
  );

  // Occasion click (Wedding / Airport pickup / Family trip):
  // 1) Filters matching cars in the list, AND
  // 2) Opens the Date & Time Concierge Booking Modal so customer can place direct booking to Super Admin!
  const handlePickOccasion = useCallback(
    (occKey: Exclude<OccasionKey, ''>) => {
      const driverMode = occKey === 'fam' ? 'ALL' : 'WITH_DRIVER';
      const reqTypeMap: Record<
        Exclude<OccasionKey, ''>,
        'WEDDING' | 'AIRPORT_PICKUP' | 'FAMILY_TRIP'
      > = {
        wed: 'WEDDING',
        air: 'AIRPORT_PICKUP',
        fam: 'FAMILY_TRIP',
      };
      setOccasion(occKey);
      setOpenPanel('');
      setSearchState((prev) => ({
        ...prev,
        service: 'RENT_CAR',
        vehicleCategory: 'ALL',
        driverMode,
      }));

      const matchCount = cityActiveCars.filter((car) => {
        if (driverMode === 'WITH_DRIVER' && !car.withDriver && car.serviceScope === 'WITHOUT_DRIVER') {
          return false;
        }
        return occasionBodies[occKey].includes(car.standCategory);
      }).length;

      setConciergePreset({
        open: true,
        requestType: reqTypeMap[occKey],
        serviceCategory: 'RENT_CAR',
        city: searchState.city === 'ALL' ? 'Karachi' : searchState.city,
        initialDate: searchState.pickupDate,
        returnDate: searchState.returnDate,
        initialDetails: '',
        matchingCarsCount: matchCount,
      });
    },
    [cityActiveCars, occasionBodies, searchState.city, searchState.pickupDate, searchState.returnDate]
  );

  // Custom Request ("Could not find what you need? / Ask owners")
  const openCustomConciergeModal = useCallback(
    (initialText?: string) => {
      setConciergePreset({
        open: true,
        requestType: 'CUSTOM',
        serviceCategory: searchState.service,
        city:
          searchState.service === 'CITY_TO_CITY'
            ? searchState.fromCity || 'Karachi'
            : searchState.city === 'ALL'
            ? 'Karachi'
            : searchState.city,
        initialDate: searchState.pickupDate,
        returnDate: searchState.returnDate,
        initialDetails: (initialText ?? customRequestDraft).trim(),
      });
    },
    [
      customRequestDraft,
      searchState.city,
      searchState.fromCity,
      searchState.pickupDate,
      searchState.returnDate,
      searchState.service,
    ]
  );

  const handleClearSearch = useCallback(() => {
    setOpenPanel('');
    setOccasion('');
    setPickedPinIdx(0);
    setCalendarMonthOffset(0);
    setNaturalText('');
    setSearchState((prev) => ({
      ...prev,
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
    }));
  }, []);

  // Role-aware partner portal link ("Earn with GoRido" / "Post my vehicle" / "My dashboard")
  const partnerPortalInfo = useMemo(() => {
    if (!activeUser) {
      return {
        headerLabel: t('Earn with GoRido', 'GoRido se kamayein'),
        postHref: '/register?role=LISTER',
        portalHref: '/register?role=LISTER',
        dashboardHref: '/login',
      };
    }
    const role = String(activeUser.role || '').toUpperCase();
    if (role === 'SUPER_ADMIN') {
      return {
        headerLabel: t('Admin Console', 'Admin Console'),
        postHref: '/admin?tab=listings',
        portalHref: '/admin',
        dashboardHref: '/admin',
      };
    }
    if (role === 'AGENT') {
      return {
        headerLabel: t('Staff Desk', 'Staff Desk'),
        postHref: '/agent',
        portalHref: '/agent',
        dashboardHref: '/agent',
      };
    }
    if (role === 'LISTER') {
      return {
        headerLabel: t('My Fleet Portal', 'Mera Fleet Portal'),
        postHref: '/post-ad',
        portalHref: '/lister',
        dashboardHref: '/lister',
      };
    }
    if (role === 'DRIVER') {
      return {
        headerLabel: t('Driver Portal', 'Driver Portal'),
        postHref: '/driver-dashboard',
        portalHref: '/driver-dashboard',
        dashboardHref: '/driver-dashboard',
      };
    }
    if (role === 'PROVIDER') {
      const sub = String(activeUser.providerSubtype || '').toUpperCase();
      const href =
        sub === 'CITY_TO_CITY'
          ? '/city-to-city-dashboard'
          : sub === 'COMMERCIAL_CARGO'
          ? '/moving-dashboard'
          : '/pick-drop-dashboard';
      return {
        headerLabel: t('Partner Portal', 'Partner Portal'),
        postHref: href,
        portalHref: href,
        dashboardHref: href,
      };
    }
    return {
      headerLabel: t('Earn with GoRido', 'GoRido se kamayein'),
      postHref: '/register?role=LISTER',
      portalHref: '/register?role=LISTER',
      dashboardHref: '/customer',
    };
  }, [activeUser, t]);

  const handleSignOut = useCallback(async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' });
    } catch {}
    logoutActiveUser();
    setActiveUser(null);
    setOpenPanel('');
    showToast(t('Signed out', 'Sign out ho gaya'));
  }, [showToast, t]);

  const isServiceLoading =
    searchState.service === 'RENT_CAR' ? loadingCars : loadingServices;
  const isCurrentServiceError = feedError[searchState.service];

  return {
    router,
    country,
    ipCountry,
    detectedCity,
    currency,
    setCountry,
    setCurrency,
    formatPrice,
    settings,
    websiteCms,
    isCategoryActive,
    theme,
    isDark,
    toggleTheme,
    lang,
    toggleLang,
    t,
    isPakistan,
    returnCountryInfo,
    activeUser,
    unreadInboxCount,
    notifications,
    unreadNotifCount,
    searchState,
    updateSearch,
    occasion,
    setOccasion,
    openPanel,
    setOpenPanel,
    pickerQuery,
    setPickerQuery,
    pickedPinIdx,
    setPickedPinIdx,
    calendarMonthOffset,
    setCalendarMonthOffset,
    naturalText,
    setNaturalText,
    flashedFields,
    activeCallKey,
    copiedCallKey,
    mobileExpandedList,
    setMobileExpandedList,
    mobilePreviewCard,
    setMobilePreviewCard,
    conciergePreset,
    setConciergePreset,
    customRequestDraft,
    setCustomRequestDraft,
    dbCars,
    dbDrivers,
    dbRides,
    dbShuttles,
    dbMovers,
    cityActiveCars,
    filteredCars,
    filteredDrivers,
    filteredRides,
    filteredShuttles,
    filteredMovers,
    activeUnifiedCards,
    serviceLowestPrices,
    estimateTruckPrice,
    isServiceLoading,
    isCurrentServiceError,
    loadFeeds,
    savedIds,
    toastMessage,
    showToast,
    lastCompletedTrip,
    handleToggleSaveCard,
    handleCallCard,
    handleWhatsAppCard,
    handleApplyNaturalSearch,
    handleSearchNavigate,
    handlePickOccasion,
    openCustomConciergeModal,
    handleClearSearch,
    partnerPortalInfo,
    handleSignOut,
    TRUCK_SIZE_SPECS,
  };
}

export type HomeMarketplaceController = ReturnType<typeof useHomeMarketplace>;
