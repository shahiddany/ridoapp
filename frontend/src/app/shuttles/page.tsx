'use client';

import React, { Suspense, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Phone,
  Bus,
  Navigation,
  RotateCcw,
  Heart,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { AppHeader } from '@/components/AppHeader';
import { AppFooter } from '@/components/AppFooter';
import { MobileNavBar } from '@/components/MobileNavBar';
import { WhatsAppIcon } from '@/components/WhatsAppIcon';
import { BlueVerifiedBadge } from '@/components/BlueVerifiedBadge';
import { RidoUnifiedSearchCard } from '@/components/search/RidoUnifiedSearchCard';
import { UnifiedSearchState } from '@/components/search/NaturalSearchParser';
import { resolveFallbackVehicleWebp } from '@/components/ui/VehicleShowcaseVisual';
import { useUiPreferences } from '@/app/context/UiPreferencesContext';
import { useCountry } from '@/app/context/CountryContext';
import { recordLead } from '@/data/activityTracker';
import { getWhatsAppTargetUrl } from '@/data/chatEngine';
import {
  ShuttleItem,
  CITY_COMMUTE_AREAS,
  matchesShuttleRoute,
  shuttleMatchesAreaPoint,
  areaQueryMatchesStopText,
} from '@/data/marketplaceData';
import { isListingPaused, getActiveUser } from '@/data/userAuth';
import { primeInstantEntities, primeInstantEntity } from '@/lib/instantTransitCache';
import {
  saveWishlistItem,
  removeWishlistItem,
  getSavedWishlistItems,
  setPendingWishlist,
  WishlistItem,
} from '@/data/wishlist';

const POPULAR_COMMUTE_CORRIDORS: Record<string, { from: string; to: string; label: string }[]> = {
  Karachi: [
    { from: 'Malir Cantt', to: 'Clifton', label: 'Malir → Clifton' },
    { from: 'Gulshan-e-Iqbal', to: 'I.I. Chundrigar Road', label: 'Gulshan → I.I. Chundrigar' },
    { from: 'Gulistan-e-Johar', to: 'Saddar', label: 'Johar → Saddar' },
    { from: 'North Nazimabad', to: 'DHA (Defence)', label: 'North Nazimabad → DHA' },
    { from: 'Bahria Town Karachi', to: 'FTC (Shahrah-e-Faisal)', label: 'Bahria Town → FTC' },
  ],
  Lahore: [
    { from: 'Johar Town', to: 'Gulberg', label: 'Johar Town → Gulberg' },
    { from: 'DHA Phase 5', to: 'Kalma Chowk', label: 'DHA Phase 5 → Kalma Chowk' },
    { from: 'Wapda Town', to: 'Mall Road', label: 'Wapda Town → Mall Road' },
    { from: 'Bahria Town', to: 'Canal Road', label: 'Bahria Town → Canal Road' },
  ],
  Islamabad: [
    { from: 'Rawalpindi Saddar', to: 'Blue Area', label: 'Saddar → Blue Area' },
    { from: 'Bahria Town Phase 7', to: 'Blue Area', label: 'Bahria Town → Blue Area' },
    { from: 'G-11 Markaz', to: 'F-8 Markaz', label: 'G-11 → F-8' },
  ],
  Rawalpindi: [
    { from: 'Saddar', to: 'Blue Area Islamabad', label: 'Saddar → Blue Area' },
    { from: 'Bahria Town Phase 4', to: 'Faizabad', label: 'Bahria Town → Faizabad' },
  ],
};

function ShuttlesDirectoryContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { t } = useUiPreferences();
  const { formatPrice, detectedCity, country } = useCountry();
  const explicitCityParam = searchParams?.get('city');

  const initialPurpose = (searchParams?.get('purpose')?.toUpperCase() || 'ALL') as UnifiedSearchState['shuttlePurpose'];

  const [searchState, setSearchState] = useState<UnifiedSearchState>({
    service: 'PICK_DROP',
    city: searchParams?.get('city') || 'ALL',
    pickupDate: '',
    returnDate: '',
    driverMode: 'ALL',
    vehicleCategory: 'ALL',
    keyword: searchParams?.get('search') || '',
    fromCity: '',
    toCity: '',
    bookingMode: 'SEAT',
    seats: 1,
    shuttlePurpose:
      initialPurpose === 'SCHOOL' ||
      initialPurpose === 'COLLEGE' ||
      initialPurpose === 'OFFICE' ||
      initialPurpose === 'WOMEN_ONLY'
        ? initialPurpose
        : 'ALL',
    pickupArea: searchParams?.get('from') || '',
    dropArea: searchParams?.get('to') || '',
    truckSize: 'ALL',
    distanceKm: 15,
    helpers: 2,
  });

  const [audienceFilter, setAudienceFilter] = useState<'Any' | 'Girls' | 'Boys'>('Any');
  const [mobileSearchExpanded, setMobileSearchExpanded] = useState<boolean>(false);
  const [revealedPhones, setRevealedPhones] = useState<Record<string, boolean>>({});
  const [requestedIds, setRequestedIds] = useState<Record<string, boolean>>({});
  const [savedShuttleIds, setSavedShuttleIds] = useState<string[]>([]);
  const [dbShuttles, setDbShuttles] = useState<ShuttleItem[]>([]);
  const [loadingShuttles, setLoadingShuttles] = useState<boolean>(true);
  const [enableSplitProviderMode, setEnableSplitProviderMode] = useState<boolean>(false);
  const [selectedLeg1Id, setSelectedLeg1Id] = useState<string>('');
  const [selectedLeg2Id, setSelectedLeg2Id] = useState<string>('');

  useEffect(() => {
    if (explicitCityParam || !detectedCity || dbShuttles.length === 0) return;
    const pkCities = country?.cities || [];
    const matched = pkCities.find(
      (c) => !c.toLowerCase().startsWith('all ') && c.toLowerCase() === detectedCity.toLowerCase()
    );
    if (
      matched &&
      dbShuttles.some((s) => s.city?.toLowerCase() === matched.toLowerCase())
    ) {
      setSearchState((prev) => (prev.city === 'ALL' ? { ...prev, city: matched } : prev));
    }
  }, [detectedCity, explicitCityParam, country?.cities, dbShuttles]);

  const selectedCity =
    !searchState.city || searchState.city === 'ALL' ? 'Karachi' : searchState.city;
  const fromArea = searchState.pickupArea || '';
  const toArea = searchState.dropArea || '';

  useEffect(() => {
    const syncSaved = () => {
      const items = getSavedWishlistItems();
      const ids = items
        .filter((it) => it.category === 'shuttle' || it.id.startsWith('s-'))
        .map((it) => it.id);
      setSavedShuttleIds(ids);
    };
    syncSaved();
    window.addEventListener('safarpk_saved_updated', syncSaved);
    window.addEventListener('safarpk_favorites_updated', syncSaved);
    window.addEventListener('safarpk_auth_state_changed', syncSaved);

    fetch(`/api/shuttles?t=${Date.now()}`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.success && Array.isArray(data.shuttles)) {
          const mapped: ShuttleItem[] = data.shuttles.map((s: any) => {
            const fare = Number(s.monthly_fare_pkr || 14000);
            const parts = String(s.route_name || '')
              .split(/➔|→|⇄|->|\bto\b/i)
              .map((p: string) => p.trim())
              .filter(Boolean);
            const pickups = Array.isArray(s.pickup_stops) ? s.pickup_stops : [];
            const drops = Array.isArray(s.dropoff_stops) ? s.dropoff_stops : [];
            const uniqueStops = Array.from(new Set([...pickups, ...drops].filter(Boolean)));
            const pickLabel =
              s.morning_time_label ||
              (s.morning_departure_time ? String(s.morning_departure_time).slice(0, 5) : '07:45 AM');
            const backLabel =
              s.evening_time_label ||
              (s.evening_return_time ? String(s.evening_return_time).slice(0, 5) : '05:30 PM');
            const totalSeatsNum = Math.max(1, Number(s.total_seats || 14));
            const availSeatsNum = Math.max(0, Number(s.available_seats ?? 6));
            const gallery = Array.isArray(s.image_gallery)
              ? s.image_gallery
                  .map(String)
                  .filter((u: string) => Boolean(u && !u.includes('images.unsplash.com')))
                  .slice(0, 5)
              : [];
            return {
              id: String(s.id),
              providerId: s.provider_id ? String(s.provider_id) : undefined,
              routeName: s.route_name || '',
              pickupStops: pickups,
              dropoffStops: drops,
              op: s.operator || s.operator_name || 'GoRido Shuttle',
              city: s.city || 'Karachi',
              from: parts[0] || pickups[0] || s.city || 'Main Hub',
              to:
                parts[1] ||
                drops[drops.length - 1] ||
                pickups[pickups.length - 1] ||
                'City Center',
              stops: uniqueStops,
              pick: pickLabel,
              back: backLabel,
              days: s.operating_days || 'Mon – Fri',
              van: s.vehicle_model || 'Toyota Hiace AC',
              fare: `Rs. ${fare.toLocaleString()}`,
              fareNum: fare,
              seats: availSeatsNum,
              total: totalSeatsNum,
              timing: `${pickLabel} - ${backLabel}`,
              tags: [s.category || 'Office & Corporate', s.ac_status || 'AC Van'].filter(Boolean),
              phone: s.operator_phone || s.phone || '+92 300 1234567',
              whatsapp: (s.operator_phone || s.phone || '923001234567').replace(/\D/g, ''),
              category: s.category || 'Office & Corporate',
              rating: Number(s.rating || 4.8),
              tint: '#DCEBE3',
              image: gallery[0] || '',
              images: gallery,
              isFeaturedDb: Boolean(s.is_featured),
              isTopTrusted: Boolean(s.is_top_trusted),
              isVerified: Boolean(s.is_verified_partner),
            } as any;
          });
          primeInstantEntities('shuttle', data.shuttles);
          primeInstantEntities('shuttle', mapped);
          setDbShuttles(mapped);
        }
      })
      .catch(() => {})
      .finally(() => setLoadingShuttles(false));

    return () => {
      window.removeEventListener('safarpk_saved_updated', syncSaved);
      window.removeEventListener('safarpk_favorites_updated', syncSaved);
      window.removeEventListener('safarpk_auth_state_changed', syncSaved);
    };
  }, []);

  const handleToggleSaveShuttle = (e: React.MouseEvent, r: ShuttleItem) => {
    e.stopPropagation();
    const activeUser = getActiveUser();
    const fareFormatted = `Rs. ${(r.fareNum || r.fare).toLocaleString()} / month`;
    const shuttleItem: WishlistItem = {
      id: r.id,
      category: 'shuttle',
      name: `${r.op} (${r.from} → ${r.to})`,
      title: `${r.op} · ${r.from} to ${r.to}`,
      sub: `${r.van} · ${r.city}`,
      specs: `${r.van} · ${r.seats} seats vacant`,
      city: r.city,
      rate: fareFormatted,
      price: fareFormatted,
      href: `/shuttles/${r.id}`,
    };

    if (!activeUser) {
      setPendingWishlist(shuttleItem, '/shuttles');
      router.push(`/login?pending_wishlist=1&redirect=${encodeURIComponent('/shuttles')}`);
      return;
    }

    if (savedShuttleIds.includes(r.id)) {
      removeWishlistItem(r.id);
      setSavedShuttleIds((prev) => prev.filter((id) => id !== r.id));
    } else {
      saveWishlistItem(shuttleItem);
      setSavedShuttleIds((prev) => [...prev, r.id]);
    }
  };

  const cityAreas = useMemo(() => {
    const base = CITY_COMMUTE_AREAS[selectedCity] || CITY_COMMUTE_AREAS['Karachi'] || [];
    const dynamicStops = dbShuttles
      .filter(
        (s) =>
          !searchState.city ||
          searchState.city === 'ALL' ||
          s.city.toLowerCase() === selectedCity.toLowerCase()
      )
      .flatMap((s) => [s.from, ...(s.stops || []), s.to])
      .filter((x): x is string => Boolean(x && x.trim().length > 1));
    return Array.from(new Set([...dynamicStops, ...base]));
  }, [selectedCity, searchState.city, dbShuttles]);

  const filteredShuttles = useMemo(() => {
    return dbShuttles
      .filter((shuttle) => {
        if (isListingPaused(shuttle.id, shuttle.phone)) return false;

        // Audience / Gender filter
        if (
          (audienceFilter === 'Girls' || searchState.shuttlePurpose === 'WOMEN_ONLY') &&
          !shuttle.tags.some((tag) => /girl|women|female|ladies/i.test(tag))
        ) {
          return false;
        }
        if (
          audienceFilter === 'Boys' &&
          !shuttle.tags.some((tag) => /boy|male/i.test(tag))
        ) {
          return false;
        }

        // Purpose filter
        if (
          searchState.shuttlePurpose === 'SCHOOL' &&
          !shuttle.tags.some((tag) => /school|student/i.test(tag))
        ) {
          return false;
        }
        if (
          searchState.shuttlePurpose === 'COLLEGE' &&
          !shuttle.tags.some((tag) => /college|university|school/i.test(tag))
        ) {
          return false;
        }
        if (
          searchState.shuttlePurpose === 'OFFICE' &&
          !shuttle.tags.some((tag) => /office|corporate/i.test(tag))
        ) {
          return false;
        }

        // Corridor & intermediate stop matching
        const cityForMatch =
          !searchState.city || searchState.city === 'ALL' ? '' : searchState.city;
        if (cityForMatch || fromArea || toArea) {
          const matchesRoute = matchesShuttleRoute(
            shuttle,
            fromArea,
            toArea,
            cityForMatch || shuttle.city
          );
          if (!matchesRoute) return false;
        }

        // Fuzzy keyword search
        if (searchState.keyword.trim()) {
          const q = searchState.keyword.trim();
          const match =
            areaQueryMatchesStopText(q, shuttle.op) ||
            areaQueryMatchesStopText(q, shuttle.van) ||
            areaQueryMatchesStopText(q, shuttle.from) ||
            areaQueryMatchesStopText(q, shuttle.to) ||
            (shuttle.stops || []).some((st) => areaQueryMatchesStopText(q, st)) ||
            shuttle.tags.some((tag) => areaQueryMatchesStopText(q, tag));
          if (!match) return false;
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
  }, [dbShuttles, searchState, audienceFilter, fromArea, toArea]);

  // Dual / Split Provider matching (Pickup from Provider 1 & Dropoff from Provider 2)
  const splitProviderCandidates = useMemo(() => {
    if (!fromArea.trim() || !toArea.trim()) {
      return { pickupProviders: [] as ShuttleItem[], dropoffProviders: [] as ShuttleItem[] };
    }
    const cityScoped = dbShuttles.filter((s) => {
      if (isListingPaused(s.id, s.phone)) return false;
      if (!searchState.city || searchState.city === 'ALL') return true;
      return s.city.toLowerCase().includes(selectedCity.toLowerCase());
    });
    const pickupProviders = cityScoped.filter((s) => shuttleMatchesAreaPoint(s, fromArea));
    const dropoffProviders = cityScoped.filter((s) => shuttleMatchesAreaPoint(s, toArea));
    return { pickupProviders, dropoffProviders };
  }, [dbShuttles, searchState.city, selectedCity, fromArea, toArea]);

  const handleWhatsApp = (shuttle: ShuttleItem) => {
    const partnerUuid = (shuttle as any).providerId;
    recordLead({
      providerId: partnerUuid,
      listingId: shuttle.id,
      listingTitle: `Pick & Drop Route: ${shuttle.from} to ${shuttle.to}`,
      targetOwnerId: partnerUuid,
      targetOwnerName: shuttle.op,
      targetOwnerPhone: shuttle.phone,
      listerPhone: shuttle.phone,
      customerCity: shuttle.city,
      type: 'WHATSAPP_CLICK',
    });

    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://rido.pk';
    const routeUrl = `${origin}/shuttles/${shuttle.id}`;
    const rawMsg = `Hi, I would like to reserve a monthly seat with ${shuttle.op} on GoRido: Route: ${shuttle.from} to ${shuttle.to} (${shuttle.city}) | Vehicle: ${shuttle.van} | Monthly Fare: Rs. ${(shuttle.fareNum || shuttle.fare).toLocaleString()}/month | Details: ${routeUrl}`;
    window.open(getWhatsAppTargetUrl(shuttle.whatsapp || shuttle.phone, rawMsg), '_blank');
  };

  const handleCall = (shuttle: ShuttleItem) => {
    const already = Boolean(revealedPhones[shuttle.id]);
    setRevealedPhones((prev) => ({ ...prev, [shuttle.id]: true }));
    const partnerUuid = (shuttle as any).providerId;
    recordLead({
      providerId: partnerUuid,
      listingId: shuttle.id,
      listingTitle: `Pick & Drop Route: ${shuttle.from} to ${shuttle.to}`,
      targetOwnerId: partnerUuid,
      targetOwnerName: shuttle.op,
      targetOwnerPhone: shuttle.phone,
      listerPhone: shuttle.phone,
      customerCity: shuttle.city,
      type: 'CALL_CLICK',
    });
    if (already || (typeof window !== 'undefined' && window.innerWidth < 768)) {
      window.location.href = `tel:${shuttle.phone.replace(/[^0-9+]/g, '')}`;
    }
  };

  const handleRequestSeat = async (shuttle: ShuttleItem) => {
    const user = getActiveUser();
    if (!user) {
      router.push(`/login?redirect=${encodeURIComponent('/shuttles')}`);
      return;
    }

    const partnerUuid = (shuttle as any).providerId;
    const todayStr = new Date().toISOString().slice(0, 10);
    const endObj = new Date();
    endObj.setDate(endObj.getDate() + 29);
    const endStr = endObj.toISOString().slice(0, 10);

    try {
      const res = await fetch('/api/bookings', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          serviceType: 'PICK_AND_DROP',
          listerId: partnerUuid,
          listingId: shuttle.id,
          listingTitle: `${shuttle.from} to ${shuttle.to} (${shuttle.op})`,
          startDate: todayStr,
          endDate: endStr,
          pickupLocation: fromArea || shuttle.from,
          dropoffLocation: toArea || shuttle.to,
          totalAmountPkr: Number(shuttle.fareNum || 0),
          specialRequests: `Monthly seat pass request for ${shuttle.from} to ${shuttle.to}`,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => null);
        alert(err?.error || 'Could not submit seat request.');
        return;
      }
    } catch {
      alert('Network error while submitting seat request.');
      return;
    }

    recordLead({
      providerId: partnerUuid,
      listingId: shuttle.id,
      listingTitle: `Pick & Drop Route: ${shuttle.from} to ${shuttle.to}`,
      targetOwnerId: partnerUuid,
      targetOwnerName: shuttle.op,
      targetOwnerPhone: shuttle.phone,
      listerPhone: shuttle.phone,
      customerName: user.name,
      customerPhone: user.phone,
      customerCity: shuttle.city,
      type: 'BOOKING_REQUEST',
    });

    setRequestedIds((prev) => ({ ...prev, [shuttle.id]: true }));
    router.push('/customer?tab=shuttles');
  };

  const compactSummaryLabel = useMemo(() => {
    const cityLabel =
      !searchState.city || searchState.city === 'ALL'
        ? t('All cities', 'Tamam sheher')
        : searchState.city;
    const corridor =
      fromArea && toArea
        ? `${fromArea} → ${toArea}`
        : fromArea
        ? `${t('From', 'Se')} ${fromArea}`
        : toArea
        ? `${t('To', 'Tak')} ${toArea}`
        : t('Any corridor', 'Koi bhi route');
    return `${cityLabel} · ${corridor}`;
  }, [searchState.city, fromArea, toArea, t]);

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--ink)] flex flex-col">
      <AppHeader />

      <main className="flex-1 max-w-[1280px] w-full mx-auto px-4 sm:px-6 py-5 md:py-8 pb-28 md:pb-14 space-y-5">
        {/* Heading */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--mint)] text-[var(--gd)] text-xs font-heading font-bold mb-1.5">
              <Bus className="w-3.5 h-3.5" />
              <span>{t('Monthly school, college & office vans', 'Mahana school, college aur office vans')}</span>
            </span>
            <h1 className="font-heading font-extrabold text-2xl sm:text-3xl tracking-tight text-[var(--ink)]">
              {t('Pick & drop daily routes', 'Pick & drop rozana routes')}
            </h1>
            <p className="text-[13.5px] sm:text-sm text-[var(--mut)] mt-0.5">
              {t(
                'Pick any two areas along a corridor — intermediate stops match automatically.',
                'Apne ghar aur school/office ka area chunein — beech ke stops khud match ho jayein ge.'
              )}
            </p>
          </div>
          <Link
            href="/register?role=PROVIDER&sub=PICK_AND_DROP"
            className="self-start sm:self-auto px-3.5 py-2 rounded-xl bg-[var(--mint)] text-[var(--gd)] font-heading font-bold text-xs hover:opacity-90 transition"
          >
            + {t('Add a shuttle route', 'Apna route lagayein')}
          </Link>
        </div>

        {/* City Hub Quick Chips */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
          <button
            type="button"
            onClick={() =>
              setSearchState((prev) => ({ ...prev, city: 'ALL', pickupArea: '', dropArea: '' }))
            }
            className={`min-h-[34px] px-3.5 rounded-full text-xs font-heading font-bold transition cursor-pointer shrink-0 ${
              searchState.city === 'ALL'
                ? 'bg-[var(--a)] text-white'
                : 'bg-[var(--card)] border border-[var(--line)] text-[var(--ink)] hover:border-[var(--a)]'
            }`}
          >
            {t('All Cities', 'Tamam sheher')}
          </button>
          {Object.keys(CITY_COMMUTE_AREAS).map((cityName) => {
            const active = searchState.city.toLowerCase() === cityName.toLowerCase();
            return (
              <button
                key={cityName}
                type="button"
                onClick={() =>
                  setSearchState((prev) => ({
                    ...prev,
                    city: cityName,
                    pickupArea: '',
                    dropArea: '',
                  }))
                }
                className={`min-h-[34px] px-3.5 rounded-full text-xs font-heading font-bold transition cursor-pointer shrink-0 ${
                  active
                    ? 'bg-[var(--a)] text-white'
                    : 'bg-[var(--card)] border border-[var(--line)] text-[var(--ink)] hover:border-[var(--a)]'
                }`}
              >
                {cityName}
              </button>
            );
          })}
        </div>

        {/* Mobile Compact Search Bar */}
        <div className="md:hidden">
          <div className="rido-card p-3 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--mut)] block">
                {t('Pick & drop corridor', 'Pick & drop route')}
              </span>
              <strong className="font-heading font-bold text-sm text-[var(--ink)] truncate block">
                {compactSummaryLabel}
              </strong>
            </div>
            <button
              type="button"
              onClick={() => setMobileSearchExpanded((v) => !v)}
              className="min-h-[38px] px-3.5 rounded-xl bg-[var(--mint)] text-[var(--gd)] font-heading font-bold text-xs flex items-center gap-1 shrink-0 cursor-pointer"
            >
              <span>{mobileSearchExpanded ? t('Done', 'Theek hai') : t('Change', 'Badlein')}</span>
              {mobileSearchExpanded ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
          {mobileSearchExpanded && (
            <div className="mt-2.5">
              <RidoUnifiedSearchCard
                state={searchState}
                onChange={(patch) => setSearchState((prev) => ({ ...prev, ...patch }))}
                onSubmit={() => setMobileSearchExpanded(false)}
                liveCount={loadingShuttles ? null : filteredShuttles.length}
                loadingCount={loadingShuttles}
                showServiceTabs={false}
                floating={false}
                availableAreas={cityAreas}
              />
            </div>
          )}
        </div>

        {/* Desktop Unified Search Card */}
        <div className="hidden md:block">
          <RidoUnifiedSearchCard
            state={searchState}
            onChange={(patch) => setSearchState((prev) => ({ ...prev, ...patch }))}
            onSubmit={() => {}}
            liveCount={loadingShuttles ? null : filteredShuttles.length}
            loadingCount={loadingShuttles}
            showServiceTabs={false}
            floating={false}
            availableAreas={cityAreas}
          />
        </div>

        {/* Popular Corridors + Passenger Gender Filter + Dual-Provider Option */}
        <div className="flex flex-col gap-2.5">
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5 text-xs">
            <span className="text-[var(--a)] font-heading font-bold shrink-0 flex items-center gap-1">
              <Navigation className="w-3.5 h-3.5" />
              <span>
                {t('Popular', 'Mashhoor')} {selectedCity}:
              </span>
            </span>
            {(POPULAR_COMMUTE_CORRIDORS[selectedCity] || POPULAR_COMMUTE_CORRIDORS['Karachi']).map(
              (corr) => {
                const active =
                  fromArea.toLowerCase().includes(corr.from.toLowerCase()) &&
                  toArea.toLowerCase().includes(corr.to.toLowerCase());
                return (
                  <button
                    key={corr.label}
                    type="button"
                    onClick={() =>
                      setSearchState((prev) => ({
                        ...prev,
                        pickupArea: corr.from,
                        dropArea: corr.to,
                      }))
                    }
                    className={`min-h-[32px] px-3 rounded-full border font-bold shrink-0 transition cursor-pointer ${
                      active
                        ? 'bg-[var(--a)] text-white border-[var(--a)]'
                        : 'bg-[var(--card)] border-[var(--line)] text-[var(--ink)] hover:border-[var(--a)]'
                    }`}
                  >
                    {corr.label}
                  </button>
                );
              }
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="rido-seg inline-flex">
              {(['Any', 'Girls', 'Boys'] as const).map((aud) => (
                <button
                  key={aud}
                  type="button"
                  onClick={() => setAudienceFilter(aud)}
                  className={`min-h-[34px] px-3 rounded-xl text-xs font-heading font-bold transition cursor-pointer ${
                    audienceFilter === aud
                      ? 'rido-seg-active'
                      : 'text-[var(--mut)] hover:text-[var(--ink)]'
                  }`}
                >
                  {aud === 'Any'
                    ? t('Both', 'Dono')
                    : aud === 'Girls'
                    ? t('Girls / Women', 'Khawateen')
                    : t('Boys', 'Boys')}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              {fromArea.trim() && toArea.trim() && (
                <button
                  type="button"
                  onClick={() => setEnableSplitProviderMode((v) => !v)}
                  className={`min-h-[36px] px-3.5 rounded-xl text-xs font-heading font-bold border transition cursor-pointer flex items-center gap-1.5 ${
                    enableSplitProviderMode
                      ? 'bg-[var(--a)] text-white border-[var(--a)]'
                      : 'bg-[var(--mint)] text-[var(--gd)] border-[var(--line)] hover:border-[var(--a)]'
                  }`}
                >
                  <Bus className="w-3.5 h-3.5" />
                  <span>
                    {enableSplitProviderMode
                      ? t('✓ Separate Pickup & Drop Providers On', '✓ Alag Pickup aur Drop Vans On')
                      : t(
                          'Timing mismatch? Pair separate Pickup & Drop vans',
                          'Timing alag chahiye? Alag Pickup aur Drop van jorein'
                        )}
                  </span>
                </button>
              )}

              {(fromArea || toArea || searchState.keyword || audienceFilter !== 'Any') && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchState((prev) => ({
                      ...prev,
                      pickupArea: '',
                      dropArea: '',
                      keyword: '',
                      shuttlePurpose: 'ALL',
                    }));
                    setAudienceFilter('Any');
                    setEnableSplitProviderMode(false);
                  }}
                  className="min-h-[36px] px-3 rounded-xl text-xs font-bold text-[var(--bad)] hover:bg-[var(--bad-bg)] flex items-center gap-1 transition cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{t('Reset', 'Saaf karein')}</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Flexible Dual / Split Provider Pairing Panel (100% preserved) */}
        {fromArea.trim() &&
          toArea.trim() &&
          (enableSplitProviderMode ||
            (filteredShuttles.length === 0 &&
              (splitProviderCandidates.pickupProviders.length > 0 ||
                splitProviderCandidates.dropoffProviders.length > 0))) && (
            <div className="rido-card p-4 sm:p-5 space-y-4 border-[var(--a)]">
              <div>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[var(--mint)] text-[var(--gd)] text-[11px] font-heading font-extrabold uppercase">
                  {t('Flexible Dual-Provider Option', 'Do alag vans ka intikhab')}
                </span>
                <h3 className="font-heading font-extrabold text-sm sm:text-base text-[var(--ink)] mt-1">
                  {t(
                    'Pick-up with one van & return/drop-off with another van',
                    'Aik van se pick-up aur doosri van se drop-off / waapsi'
                  )}
                </h3>
                <p className="text-xs text-[var(--mut)] mt-0.5">
                  {t(
                    `By default GoRido matches both "${fromArea}" and "${toArea}" on the same van. If timings differ, pick separate providers below:`,
                    `Aam taur par GoRido "${fromArea}" aur "${toArea}" aik hi van mein milata hai. Agar timing mukhtalif ho toh neeche alag vans chunein:`
                  )}
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Leg 1: Pickup */}
                <div className="rounded-2xl p-3.5 bg-[var(--bg)] border border-[var(--line)] space-y-2.5">
                  <span className="text-xs font-heading font-extrabold text-[var(--ink)] block">
                    1. {t('Pickup vans matching', 'Pickup vans baraye')} &ldquo;{fromArea}&rdquo; (
                    {splitProviderCandidates.pickupProviders.length})
                  </span>
                  {splitProviderCandidates.pickupProviders.length === 0 ? (
                    <p className="text-xs text-[var(--mut)] py-2">
                      {t('No routes match this pickup area yet.', 'Is pickup area ka koi route nahi mila.')}
                    </p>
                  ) : (
                    <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                      {splitProviderCandidates.pickupProviders.map((p) => {
                        const chosen =
                          (selectedLeg1Id || splitProviderCandidates.pickupProviders[0]?.id) === p.id;
                        return (
                          <div
                            key={p.id}
                            onClick={() => setSelectedLeg1Id(p.id)}
                            className={`p-3 rounded-xl border text-xs cursor-pointer transition bg-[var(--card)] ${
                              chosen
                                ? 'border-[var(--a)] ring-1 ring-[var(--a)]'
                                : 'border-[var(--line)] hover:border-[var(--a)]'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <strong className="text-[var(--ink)] font-heading font-bold">
                                {p.op}
                              </strong>
                              <span className="font-heading font-bold text-[var(--a)]">
                                {formatPrice(p.fareNum)}/mo
                              </span>
                            </div>
                            <p className="text-[11px] text-[var(--mut)] mt-0.5">
                              {p.from} → {p.to} · {t('Pick', 'Subah')} {p.pick}
                            </p>
                            <div className="flex items-center gap-2 mt-2">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  void handleRequestSeat(p);
                                }}
                                className="px-2.5 py-1.5 rounded-lg bg-[var(--a)] text-white font-heading font-bold text-[11px] cursor-pointer"
                              >
                                {t('Request Pickup Seat →', 'Pickup Seat Mangein →')}
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleWhatsApp(p);
                                }}
                                className="px-2.5 py-1.5 rounded-lg bg-[var(--mint)] text-[var(--gd)] font-heading font-bold text-[11px] cursor-pointer"
                              >
                                WhatsApp
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Leg 2: Dropoff */}
                <div className="rounded-2xl p-3.5 bg-[var(--bg)] border border-[var(--line)] space-y-2.5">
                  <span className="text-xs font-heading font-extrabold text-[var(--ink)] block">
                    2. {t('Drop-off / return vans matching', 'Drop-off / waapsi vans baraye')} &ldquo;{toArea}&rdquo; (
                    {splitProviderCandidates.dropoffProviders.length})
                  </span>
                  {splitProviderCandidates.dropoffProviders.length === 0 ? (
                    <p className="text-xs text-[var(--mut)] py-2">
                      {t('No routes match this drop-off area yet.', 'Is drop-off area ka koi route nahi mila.')}
                    </p>
                  ) : (
                    <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                      {splitProviderCandidates.dropoffProviders.map((p) => {
                        const chosen =
                          (selectedLeg2Id || splitProviderCandidates.dropoffProviders[0]?.id) === p.id;
                        return (
                          <div
                            key={p.id}
                            onClick={() => setSelectedLeg2Id(p.id)}
                            className={`p-3 rounded-xl border text-xs cursor-pointer transition bg-[var(--card)] ${
                              chosen
                                ? 'border-[var(--a)] ring-1 ring-[var(--a)]'
                                : 'border-[var(--line)] hover:border-[var(--a)]'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <strong className="text-[var(--ink)] font-heading font-bold">
                                {p.op}
                              </strong>
                              <span className="font-heading font-bold text-[var(--a)]">
                                {formatPrice(p.fareNum)}/mo
                              </span>
                            </div>
                            <p className="text-[11px] text-[var(--mut)] mt-0.5">
                              {p.from} → {p.to} · {t('Return', 'Waapsi')} {p.back}
                            </p>
                            <div className="flex items-center gap-2 mt-2">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  void handleRequestSeat(p);
                                }}
                                className="px-2.5 py-1.5 rounded-lg bg-[var(--a)] text-white font-heading font-bold text-[11px] cursor-pointer"
                              >
                                {t('Request Drop-off Seat →', 'Drop-off Seat Mangein →')}
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleWhatsApp(p);
                                }}
                                className="px-2.5 py-1.5 rounded-lg bg-[var(--mint)] text-[var(--gd)] font-heading font-bold text-[11px] cursor-pointer"
                              >
                                WhatsApp
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

        {/* Shuttle Route Cards */}
        {loadingShuttles ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {Array.from({ length: 4 }).map((_, sIdx) => (
              <div key={sIdx} className="rido-card p-5 space-y-3">
                <div className="h-5 w-2/3 rounded rido-skeleton" />
                <div className="h-3.5 w-1/2 rounded rido-skeleton" />
                <div className="h-14 rounded-2xl rido-skeleton" />
                <div className="h-10 rounded-xl rido-skeleton" />
              </div>
            ))}
          </div>
        ) : filteredShuttles.length === 0 ? (
          <div className="rido-card p-8 text-center space-y-3">
            <Bus className="w-10 h-10 text-[var(--mut)] mx-auto" />
            <h3 className="font-heading font-bold text-base text-[var(--ink)]">
              {t(
                'No active commuter routes along this exact corridor',
                'Is route par abhi koi pick & drop van nahi mili'
              )}
            </h3>
            <p className="text-xs text-[var(--mut)] max-w-md mx-auto">
              {t(
                'Try clearing area filters or picking one of the popular corridors above.',
                'Area filter saaf karein ya upar mashhoor routes mein se chunein.'
              )}
            </p>
            <button
              type="button"
              onClick={() =>
                setSearchState((prev) => ({
                  ...prev,
                  city: 'ALL',
                  pickupArea: '',
                  dropArea: '',
                  keyword: '',
                  shuttlePurpose: 'ALL',
                }))
              }
              className="px-4 py-2 rounded-xl bg-[var(--a)] text-white font-heading font-bold text-xs cursor-pointer"
            >
              {t('Show all routes', 'Tamam routes dikhayein')}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {filteredShuttles.map((r) => {
              const isTop = Boolean((r as any).isTopTrusted);
              const isFeat = Boolean((r as any).isFeaturedDb);
              const isVer = Boolean((r as any).isVerified);
              const photos: string[] = Array.isArray((r as any).images) ? (r as any).images : [];
              const stopsLine =
                r.stops && r.stops.length > 0
                  ? [r.from, ...r.stops.slice(0, 3), r.to]
                  : [r.from, r.to];
              const isSaved = savedShuttleIds.includes(r.id);

              return (
                <article
                  key={r.id}
                  className={`rido-card overflow-hidden flex flex-col justify-between transition hover:border-[var(--a)] ${
                    isTop ? 'ring-2 ring-[#FFC93C]' : isFeat ? 'border-[var(--a)]' : ''
                  }`}
                >
                  <div>
                    {/* Vehicle / Van Media Banner */}
                    <div className="relative h-36 rido-vehicle-stage overflow-hidden border-b border-[var(--line)]">
                      <Link href={`/shuttles/${r.id}`} className="block w-full h-full">
                        {photos.length > 0 ? (
                          <img
                            src={photos[0]}
                            alt={`${r.van} — ${r.op}`}
                            loading="lazy"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <img
                            src={resolveFallbackVehicleWebp(r.van || 'hiace')}
                            alt={r.van}
                            loading="lazy"
                            className="w-[82%] h-[82%] mx-auto mt-3 object-contain"
                          />
                        )}
                      </Link>

                      <div className="absolute left-3 top-3 flex items-center gap-1.5 flex-wrap">
                        {isTop && (
                          <span className="px-2.5 py-1 rounded-lg bg-[#0F1B2D] text-[#FFC93C] text-[11px] font-heading font-extrabold">
                            👑 #1 {t('Top Trusted', 'Top Trusted')}
                          </span>
                        )}
                        {isFeat && !isTop && (
                          <span className="px-2.5 py-1 rounded-lg bg-[#FFC93C] text-[#1A1A1A] text-[11px] font-heading font-extrabold">
                            ★ {t('Featured', 'Featured')}
                          </span>
                        )}
                        <span className="px-2.5 py-1 rounded-lg bg-[var(--card)]/90 text-[var(--ink)] text-[11px] font-bold border border-[var(--line)]">
                          {r.city}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => handleToggleSaveShuttle(e, r)}
                        aria-label={isSaved ? 'Remove from saved' : 'Save route'}
                        className="absolute right-2.5 top-2.5 w-10 h-10 rounded-full bg-[var(--card)]/90 border border-[var(--line)] flex items-center justify-center cursor-pointer active:scale-90 transition"
                      >
                        <Heart
                          className={`w-4 h-4 ${
                            isSaved ? 'fill-[#C62F3B] text-[#C62F3B]' : 'text-[var(--ink)]'
                          }`}
                        />
                      </button>
                    </div>

                    {/* Route Info Body */}
                    <Link href={`/shuttles/${r.id}`} className="block p-4 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <h3 className="font-heading font-extrabold text-[17px] text-[var(--ink)] truncate">
                              {r.from} → {r.to}
                            </h3>
                            <BlueVerifiedBadge verified={isVer} />
                          </div>
                          <p className="text-[13px] text-[var(--mut)] truncate">
                            {r.op} · {r.van} · {r.days}
                          </p>
                        </div>

                        <span
                          className={`px-2.5 py-1 rounded-lg text-xs font-bold shrink-0 ${
                            r.seats === 0
                              ? 'bg-[var(--bad-bg)] text-[var(--bad)]'
                              : r.seats <= 2
                              ? 'bg-[var(--warn-bg)] text-[var(--warn)]'
                              : 'bg-[var(--mint)] text-[var(--gd)]'
                          }`}
                        >
                          {r.seats === 0
                            ? t('Full · Waitlist', 'Full · Waitlist')
                            : `${r.seats}/${r.total} ${t('seats open', 'khali')}`}
                        </span>
                      </div>

                      {/* Timings Strip */}
                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <div className="px-3 py-2 rounded-xl bg-[var(--bg)] border border-[var(--line)]">
                          <span className="text-[var(--mut)] block">{t('Morning pick', 'Subah pick')}</span>
                          <strong className="font-heading font-bold text-[var(--ink)]">{r.pick}</strong>
                        </div>
                        <div className="px-3 py-2 rounded-xl bg-[var(--bg)] border border-[var(--line)]">
                          <span className="text-[var(--mut)] block">{t('Return drop', 'Waapsi drop')}</span>
                          <strong className="font-heading font-bold text-[var(--ink)]">{r.back}</strong>
                        </div>
                      </div>

                      {/* Visual Horizontal Corridor Stops Line with Matching Highlight */}
                      <div className="pt-1">
                        <div className="flex items-start">
                          {stopsLine.map((stop, idx) => {
                            const matched =
                              (fromArea && areaQueryMatchesStopText(fromArea, stop)) ||
                              (toArea && areaQueryMatchesStopText(toArea, stop));
                            return (
                              <div key={`${stop}-${idx}`} className="flex-1 min-w-0 relative pt-3.5 pr-1">
                                <span
                                  className={`w-2.5 h-2.5 rounded-full absolute top-0 left-0 z-10 ${
                                    matched
                                      ? 'bg-[#FFC93C] ring-2 ring-[var(--a)]'
                                      : 'bg-[var(--a)]'
                                  }`}
                                />
                                {idx < stopsLine.length - 1 && (
                                  <span className="h-[2px] bg-[var(--line)] absolute top-[4px] left-2.5 right-0" />
                                )}
                                <span
                                  className={`block text-[11px] truncate ${
                                    matched
                                      ? 'font-extrabold text-[var(--ink)] bg-[#FFC93C]/35 px-1 rounded'
                                      : 'text-[var(--mut)]'
                                  }`}
                                >
                                  {stop}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      {/* Tags + Monthly Fare */}
                      <div className="flex items-baseline justify-between gap-2 pt-1">
                        <div>
                          <strong className="font-heading font-extrabold text-xl text-[var(--ink)]">
                            {formatPrice(r.fareNum || 12000)}
                          </strong>{' '}
                          <span className="text-xs text-[var(--mut)]">
                            {t('/ month per seat', '/ mahina fee seat')}
                          </span>
                        </div>
                        <div className="flex items-center gap-1 flex-wrap justify-end">
                          {r.tags.slice(0, 2).map((tag) => (
                            <span
                              key={tag}
                              className="px-2 py-0.5 rounded-md bg-[var(--seg)] text-[var(--mut)] text-[11px] font-semibold"
                            >
                              {tag}
                            </span>
                          ))}
                        </div>
                      </div>

                      {requestedIds[r.id] && (
                        <span className="inline-block px-2.5 py-1 rounded-lg bg-[var(--mint)] text-[var(--gd)] text-xs font-bold">
                          ✓ {t('Seat request submitted', 'Seat ki darkhwast bhej di gayi')}
                        </span>
                      )}
                    </Link>
                  </div>

                  {/* Action Bar: Call | WhatsApp | Request a Seat */}
                  <div className="grid grid-cols-3 border-t border-[var(--line)]">
                    <button
                      type="button"
                      onClick={() => handleCall(r)}
                      className="min-h-[46px] px-2 flex items-center justify-center gap-1.5 text-[13px] font-heading font-bold text-[var(--a)] hover:bg-[var(--mint)] transition cursor-pointer"
                    >
                      <Phone className="w-4 h-4 shrink-0" />
                      <span className="truncate">
                        {revealedPhones[r.id] ? r.phone : t('Call', 'Call')}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleWhatsApp(r)}
                      className="min-h-[46px] px-2 border-l border-[var(--line)] flex items-center justify-center gap-1.5 text-[13px] font-heading font-bold text-[var(--a)] hover:bg-[var(--mint)] transition cursor-pointer"
                    >
                      <WhatsAppIcon className="w-4 h-4 text-[#25D366] shrink-0" />
                      <span className="truncate">WhatsApp</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleRequestSeat(r)}
                      className="min-h-[46px] px-2 border-l border-[var(--line)] bg-[var(--a)] hover:opacity-95 text-white flex items-center justify-center gap-1 text-[13px] font-heading font-bold transition cursor-pointer"
                    >
                      <span>{t('Book seat', 'Seat lein')}</span>
                      <span>→</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        <p className="text-xs text-[var(--mut)]">
          {t(
            'GoRido connects you directly with registered commuter van operators. Monthly fee, exact door/gate timing, and seat allocation are settled directly with the operator.',
            'GoRido aap ko seedha pick & drop van operator se milata hai. Mahana fee aur exact stop timing operator ke saath tay hoti hai.'
          )}
        </p>
      </main>

      <AppFooter />
      <MobileNavBar />
    </div>
  );
}

export default function ShuttlesPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[var(--bg)]" />}>
      <ShuttlesDirectoryContent />
    </Suspense>
  );
}
