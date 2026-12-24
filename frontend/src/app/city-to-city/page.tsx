'use client';

import React, { Suspense, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { AppHeader } from '@/components/AppHeader';
import { AppFooter } from '@/components/AppFooter';
import { MobileNavBar } from '@/components/MobileNavBar';
import { recordLead } from '@/data/activityTracker';
import { getWhatsAppTargetUrl } from '@/data/chatEngine';
import {
  ArrowRight,
  MapPin,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import {
  CityRideItem,
  getCustomCityRides,
} from '@/data/marketplaceData';
import { isListingPaused, getActiveUser } from '@/data/userAuth';
import {
  saveWishlistItem,
  removeWishlistItem,
  getSavedWishlistItems,
  setPendingWishlist,
  WishlistItem,
} from '@/data/wishlist';
import { useUiPreferences } from '@/app/context/UiPreferencesContext';
import { useCountry } from '@/app/context/CountryContext';
import { RidoUnifiedSearchCard } from '@/components/search/RidoUnifiedSearchCard';
import { UnifiedSearchState } from '@/components/search/NaturalSearchParser';
import { RidoIntercityCard } from '@/components/cards/RidoMarketplaceCards';
import { primeInstantEntities } from '@/lib/instantTransitCache';

function CityToCityContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { t } = useUiPreferences();
  const { formatPrice, detectedCity, country } = useCountry();
  const explicitFromParam = searchParams?.get('from');

  const [searchState, setSearchState] = useState<UnifiedSearchState>({
    service: 'CITY_TO_CITY',
    city: 'ALL',
    pickupDate: searchParams?.get('date') || searchParams?.get('from_date') || '',
    returnDate: '',
    driverMode: 'ALL',
    vehicleCategory: 'ALL',
    keyword: searchParams?.get('search') || '',
    fromCity: searchParams?.get('from') || '',
    toCity: searchParams?.get('to') || '',
    bookingMode:
      searchParams?.get('mode') === 'FULL_VEHICLE' || searchParams?.get('type') === 'FULL_CAR'
        ? 'FULL_VEHICLE'
        : 'SEAT',
    seats: 1,
    shuttlePurpose: 'ALL',
    pickupArea: '',
    dropArea: '',
    truckSize: 'ALL',
    distanceKm: 15,
    helpers: 2,
  });

  const [rideTypeFilter, setRideTypeFilter] = useState<'ALL' | 'SEAT_SHARING' | 'FULL_CAR'>('ALL');
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [revealedPhones, setRevealedPhones] = useState<Record<string, boolean>>({});
  const [customRides, setCustomRides] = useState<CityRideItem[]>([]);
  const [remoteRides, setRemoteRides] = useState<CityRideItem[]>([]);
  const [loadingRides, setLoadingRides] = useState<boolean>(true);
  const [savedRideIds, setSavedRideIds] = useState<string[]>([]);
  const [isCustomerRole, setIsCustomerRole] = useState(false);

  useEffect(() => {
    if (explicitFromParam || !detectedCity || remoteRides.length === 0) return;
    const pkCities = country?.cities || [];
    const matched = pkCities.find(
      (c) => !c.toLowerCase().startsWith('all ') && c.toLowerCase() === detectedCity.toLowerCase()
    );
    if (
      matched &&
      remoteRides.some((r) => r.fromCity?.toLowerCase() === matched.toLowerCase())
    ) {
      setSearchState((prev) => (!prev.fromCity ? { ...prev, fromCity: matched } : prev));
    }
  }, [detectedCity, explicitFromParam, country?.cities, remoteRides]);

  useEffect(() => {
    const syncRole = () => {
      const u = getActiveUser();
      setIsCustomerRole(u?.role === 'CUSTOMER');
    };
    syncRole();
    window.addEventListener('safarpk_auth_state_changed', syncRole);
    return () => window.removeEventListener('safarpk_auth_state_changed', syncRole);
  }, []);

  useEffect(() => {
    setCustomRides(getCustomCityRides());
    const onUpdated = () => setCustomRides(getCustomCityRides());
    window.addEventListener('safarpk_city_rides_updated', onUpdated);

    fetch(`/api/intercity?t=${Date.now()}`, { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.success && Array.isArray(data.trips)) {
          const mapped: CityRideItem[] = data.trips.map((trip: any) => {
            const seatFare = Number(trip.per_seat_fare_pkr) || 1500;
            const totalSeats = Number(trip.total_seats) || 4;
            const fullFare = Number(trip.full_car_fare_pkr) || seatFare * totalSeats;
            const rawMode = String(trip.booking_mode || 'BOTH').toUpperCase();
            const normalizedRideType: 'SEAT_SHARING' | 'FULL_CAR' | 'BOTH' =
              rawMode === 'SEATS' || rawMode === 'SEAT_SHARING'
                ? 'SEAT_SHARING'
                : rawMode === 'FULL_CAR'
                ? 'FULL_CAR'
                : 'BOTH';
            return {
              id: String(trip.id),
              providerId: trip.provider_id ? String(trip.provider_id) : undefined,
              op: trip.operator_name || trip.provider_name || 'Intercity Operator',
              car: trip.vehicle_type || 'Sedan',
              fromCity: trip.origin_city || 'Origin',
              toCity: trip.destination_city || 'Destination',
              via: trip.route_via || 'Motorway',
              bag: trip.baggage_allowance || '2 bags',
              time:
                trip.schedule_label ||
                (trip.departure_time
                  ? new Date(trip.departure_time).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })
                  : 'Daily'),
              duration: trip.route_via || 'Direct Route',
              one: fullFare,
              ret: Math.round(fullFare * 1.8),
              ver: Boolean(trip.is_verified_partner),
              isVerified: Boolean(trip.is_verified_partner),
              isFeaturedDb: Boolean(trip.is_featured),
              isTopTrusted: Boolean(trip.is_top_trusted),
              tags: ['Scheduled Route', trip.route_via || 'Motorway'].filter(Boolean),
              category:
                normalizedRideType === 'FULL_CAR'
                  ? 'Private Car (Full Vehicle)'
                  : 'Seat Sharing (Carpool)',
              phone: trip.phone || trip.provider_phone || '+92 300 1234567',
              whatsapp: (trip.phone || trip.provider_phone || '923001234567').replace(/\D/g, ''),
              rideType: normalizedRideType,
              pricePerSeat: seatFare,
              availableSeats: Number(trip.available_seats ?? 3),
              totalSeats,
              pickupPoint: trip.pickup_point || `${trip.origin_city} Main Interchange`,
              dropPoint: trip.drop_point || `${trip.destination_city} Main Terminal`,
              image:
                Array.isArray(trip.image_gallery) && trip.image_gallery[0]
                  ? String(trip.image_gallery[0])
                  : '',
              images: Array.isArray(trip.image_gallery)
                ? trip.image_gallery.map(String).filter(Boolean).slice(0, 5)
                : [],
              rating: Number(trip.rating || 4.8),
            } as any;
          });
          primeInstantEntities('intercity', data.trips);
          primeInstantEntities('intercity', mapped);
          setRemoteRides(mapped);
        }
      })
      .catch(() => {})
      .finally(() => setLoadingRides(false));

    const syncSaved = () => {
      const items = getSavedWishlistItems();
      setSavedRideIds(
        items
          .filter((it) => it.category === 'ride' || it.id.startsWith('r-') || it.id.startsWith('c2c-'))
          .map((it) => it.id)
      );
    };
    syncSaved();
    window.addEventListener('safarpk_saved_updated', syncSaved);
    window.addEventListener('safarpk_favorites_updated', syncSaved);
    window.addEventListener('safarpk_auth_state_changed', syncSaved);

    return () => {
      window.removeEventListener('safarpk_city_rides_updated', onUpdated);
      window.removeEventListener('safarpk_saved_updated', syncSaved);
      window.removeEventListener('safarpk_favorites_updated', syncSaved);
      window.removeEventListener('safarpk_auth_state_changed', syncSaved);
    };
  }, []);

  const allRides = useMemo(() => {
    const merged = [...remoteRides, ...customRides];
    const seen = new Set<string>();
    return merged.filter((item) => {
      if (seen.has(item.id)) return false;
      seen.add(item.id);
      return true;
    });
  }, [customRides, remoteRides]);

  const filteredRides = useMemo(() => {
    return allRides
      .filter((r) => {
        if (isListingPaused(r.id, r.op) || isListingPaused(r.id, r.phone)) return false;
        if (searchState.fromCity.trim()) {
          if (!(r.fromCity || '').toLowerCase().includes(searchState.fromCity.toLowerCase().trim())) {
            return false;
          }
        }
        if (searchState.toCity.trim()) {
          if (!(r.toCity || '').toLowerCase().includes(searchState.toCity.toLowerCase().trim())) {
            return false;
          }
        }
        if (rideTypeFilter === 'SEAT_SHARING' && r.rideType === 'FULL_CAR') return false;
        if (rideTypeFilter === 'FULL_CAR' && r.rideType === 'SEAT_SHARING') return false;
        if (searchState.bookingMode === 'FULL_VEHICLE' && r.rideType === 'SEAT_SHARING') return false;
        if (
          searchState.bookingMode === 'SEAT' &&
          r.rideType === 'SEAT_SHARING' &&
          Number(r.availableSeats ?? 4) < searchState.seats
        ) {
          return false;
        }
        if (searchState.keyword.trim()) {
          const q = searchState.keyword.toLowerCase();
          const hay = `${r.op} ${r.car} ${r.fromCity} ${r.toCity} ${r.pickupPoint || ''} ${r.dropPoint || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const aTop = Boolean((a as any).isTopTrusted);
        const bTop = Boolean((b as any).isTopTrusted);
        if (aTop !== bTop) return aTop ? -1 : 1;
        const aFeat = Boolean((a as any).isFeaturedDb);
        const bFeat = Boolean((b as any).isFeaturedDb);
        if (aFeat !== bFeat) return aFeat ? -1 : 1;
        return 0;
      });
  }, [allRides, searchState, rideTypeFilter]);

  const handleToggleSaveRide = (e: React.MouseEvent, r: CityRideItem) => {
    e.preventDefault();
    e.stopPropagation();
    const activeUser = getActiveUser();
    const fare = r.pricePerSeat || r.one;
    const rideItem: WishlistItem = {
      id: r.id,
      category: 'ride',
      name: `${r.fromCity} → ${r.toCity}`,
      title: `${r.fromCity} → ${r.toCity} (${r.car})`,
      sub: `${r.car} · ${r.duration}`,
      specs: `${r.car} · ${r.time}`,
      city: r.fromCity,
      rate: formatPrice(fare),
      price: formatPrice(fare),
      href: `/city-to-city/${r.id}`,
    };

    if (!activeUser) {
      setPendingWishlist(rideItem, '/city-to-city');
      router.push(`/login?pending_wishlist=1&redirect=${encodeURIComponent('/city-to-city')}`);
      return;
    }

    if (savedRideIds.includes(r.id)) {
      removeWishlistItem(r.id);
      setSavedRideIds((prev) => prev.filter((id) => id !== r.id));
    } else {
      saveWishlistItem(rideItem);
      setSavedRideIds((prev) => [...prev, r.id]);
    }
  };

  const handleWhatsApp = (ride: CityRideItem) => {
    recordLead({
      providerId: (ride as any).providerId,
      listingId: ride.id,
      listingTitle: `City-to-City: ${ride.fromCity} to ${ride.toCity}`,
      listerPhone: ride.phone,
      targetRole: 'CITY_TO_CITY',
      targetOwnerName: ride.op,
      customerCity: ride.fromCity,
      type: 'WHATSAPP_CLICK',
    });

    const rawMsg = `Assalam-o-Alaikum ${ride.op}, I found your route ${ride.fromCity} → ${ride.toCity} (${ride.car}) on GoRido. Is it available${
      searchState.pickupDate ? ` on ${searchState.pickupDate}` : ''
    }?`;
    window.open(getWhatsAppTargetUrl(ride.whatsapp || ride.phone, rawMsg), '_blank');
  };

  const handleCall = (ride: CityRideItem) => {
    const already = Boolean(revealedPhones[ride.id]);
    setRevealedPhones((prev) => ({ ...prev, [ride.id]: true }));
    recordLead({
      providerId: (ride as any).providerId,
      listingId: ride.id,
      listingTitle: `City-to-City: ${ride.fromCity} to ${ride.toCity}`,
      listerPhone: ride.phone,
      targetRole: 'CITY_TO_CITY',
      targetOwnerName: ride.op,
      customerCity: ride.fromCity,
      type: 'CALL_CLICK',
    });
    if (already || (typeof window !== 'undefined' && window.innerWidth < 768)) {
      window.location.href = `tel:${ride.phone.replace(/[^0-9+]/g, '')}`;
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--ink)] flex flex-col pb-24 md:pb-0">
      <AppHeader />

      {/* Search Bar */}
      <div className="bg-[var(--card)] border-b border-[var(--line)]">
        <div className="max-w-[1240px] mx-auto px-4 sm:px-6 py-3">
          <div className="md:hidden">
            <button
              type="button"
              onClick={() => setMobileSearchOpen((v) => !v)}
              className="w-full min-h-[50px] px-3.5 py-2 rounded-2xl bg-[var(--bg)] border border-[var(--line)] flex items-center justify-between gap-2 text-left cursor-pointer"
            >
              <span className="text-sm font-semibold text-[var(--ink)] truncate">
                {searchState.fromCity || t('Any city', 'Koi sheher')} →{' '}
                {searchState.toCity || t('Any city', 'Koi sheher')} ·{' '}
                {searchState.bookingMode === 'FULL_VEHICLE'
                  ? t('Whole car', 'Puri gaari')
                  : `${searchState.seats} ${t('seats', 'seats')}`}
              </span>
              <span className="text-xs font-heading font-bold text-[var(--a)] inline-flex items-center gap-1 shrink-0">
                <span>{mobileSearchOpen ? t('Done', 'Band') : t('Change', 'Badlein')}</span>
                {mobileSearchOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </span>
            </button>

            {mobileSearchOpen && (
              <div className="pt-3">
                <RidoUnifiedSearchCard
                  state={searchState}
                  onChange={(patch) => setSearchState((p) => ({ ...p, ...patch }))}
                  onSubmit={() => setMobileSearchOpen(false)}
                  liveCount={loadingRides ? null : filteredRides.length}
                  loadingCount={loadingRides}
                  showServiceTabs={false}
                  floating={false}
                />
              </div>
            )}
          </div>

          <div className="hidden md:block">
            <RidoUnifiedSearchCard
              state={searchState}
              onChange={(patch) => setSearchState((p) => ({ ...p, ...patch }))}
              onSubmit={() => {}}
              liveCount={loadingRides ? null : filteredRides.length}
              loadingCount={loadingRides}
              showServiceTabs={false}
              floating={false}
            />
          </div>
        </div>
      </div>

      <main className="flex-1 max-w-[1240px] w-full mx-auto px-4 sm:px-6 py-5 md:py-8 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h1 className="font-heading font-extrabold text-2xl md:text-3xl text-[var(--ink)]">
              {t('City to city rides', 'Sheher se sheher ride')}
            </h1>
            <p className="text-sm text-[var(--mut)] mt-0.5">
              {t(
                'Book shared seats or reserve the whole private vehicle directly.',
                'Seat book karein ya puri gaari direct reserve karein.'
              )}
            </p>
          </div>

          {!isCustomerRole && (
            <Link
              href="/intercity"
              className="self-start sm:self-auto min-h-[44px] px-4 rounded-2xl bg-[var(--g)] text-white font-heading font-bold text-xs sm:text-sm inline-flex items-center gap-1.5"
            >
              <span>+ {t('Add a route', 'Route lagayein')}</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          )}
        </div>

        {/* Filter Chips & Popular Routes */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          {(
            [
              { k: 'ALL', l: t('Both', 'Dono') },
              { k: 'SEAT_SHARING', l: t('Shared seats', 'Seats') },
              { k: 'FULL_CAR', l: t('Whole car', 'Puri gaari') },
            ] as const
          ).map((f) => {
            const active = rideTypeFilter === f.k;
            return (
              <button
                key={f.k}
                type="button"
                aria-pressed={active}
                onClick={() => setRideTypeFilter(f.k)}
                className={`min-h-[40px] px-4 rounded-[14px] border text-[13px] font-semibold whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-[var(--g)] border-[var(--g)] text-white font-bold'
                    : 'bg-[var(--card)] border-[var(--line)] text-[var(--ink)]'
                }`}
              >
                {f.l}
              </button>
            );
          })}

          <span className="w-px h-6 bg-[var(--line)] shrink-0 mx-1" />

          {[
            ['Karachi', 'Hyderabad'],
            ['Lahore', 'Islamabad'],
            ['Islamabad', 'Peshawar'],
            ['Islamabad', 'Murree'],
          ].map(([a, b]) => {
            const active =
              searchState.fromCity.toLowerCase() === a.toLowerCase() &&
              searchState.toCity.toLowerCase() === b.toLowerCase();
            return (
              <button
                key={`${a}-${b}`}
                type="button"
                onClick={() =>
                  setSearchState((p) =>
                    active ? { ...p, fromCity: '', toCity: '' } : { ...p, fromCity: a, toCity: b }
                  )
                }
                className={`min-h-[40px] px-3.5 rounded-[14px] border text-[13px] font-semibold whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-[var(--mint)] border-[var(--a)] text-[var(--gd)] font-bold'
                    : 'bg-[var(--card)] border-[var(--line)] text-[var(--ink)]'
                }`}
              >
                {a} → {b}
              </button>
            );
          })}
        </div>

        {/* Rides Grid */}
        {loadingRides ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="rido-skeleton h-[260px]" />
            ))}
          </div>
        ) : filteredRides.length === 0 ? (
          <div className="rido-card p-10 text-center space-y-3">
            <MapPin className="w-10 h-10 text-[var(--a)] mx-auto" />
            <h3 className="font-heading font-bold text-lg text-[var(--ink)]">
              {t('No matching intercity rides found', 'Is rastay par abhi koi ride nahi mili')}
            </h3>
            <p className="text-sm text-[var(--mut)] max-w-md mx-auto">
              {t('Try viewing all routes across Pakistan.', 'Poore Pakistan ke routes dekhein.')}
            </p>
            <div className="flex items-center justify-center gap-2.5 flex-wrap pt-1">
              <button
                type="button"
                onClick={() => {
                  setSearchState((p) => ({ ...p, fromCity: '', toCity: '', keyword: '' }));
                  setRideTypeFilter('ALL');
                }}
                className="min-h-[46px] px-5 rounded-2xl bg-[var(--g)] text-white font-heading font-bold text-sm cursor-pointer"
              >
                {t('View all routes', 'Sab routes dekhein')}
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredRides.map((r) => (
              <RidoIntercityCard
                key={r.id}
                ride={r}
                href={`/city-to-city/${r.id}`}
                isSaved={savedRideIds.includes(r.id)}
                phoneRevealed={Boolean(revealedPhones[r.id])}
                onToggleSave={(e) => handleToggleSaveRide(e, r)}
                onCall={() => handleCall(r)}
                onWhatsApp={() => handleWhatsApp(r)}
              />
            ))}
          </div>
        )}
      </main>

      <AppFooter />
      <MobileNavBar />
    </div>
  );
}

export default function CityToCityPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[var(--bg)]" />}>
      <CityToCityContent />
    </Suspense>
  );
}
