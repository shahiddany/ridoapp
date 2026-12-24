'use client';

import React, { Suspense, useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Check, Car, RotateCcw, ChevronDown, ChevronUp } from 'lucide-react';
import { AppHeader } from '@/components/AppHeader';
import { AppFooter } from '@/components/AppFooter';
import { MobileNavBar } from '@/components/MobileNavBar';
import { useUiPreferences } from '@/app/context/UiPreferencesContext';
import { useCountry } from '@/app/context/CountryContext';
import { formatShortHumanDate } from '@/data/uiCopy';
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
import { RidoUnifiedSearchCard } from '@/components/search/RidoUnifiedSearchCard';
import {
  isListingBookedOnDates,
  UnifiedSearchState,
} from '@/components/search/NaturalSearchParser';
import { RidoCarCard } from '@/components/cards/RidoMarketplaceCards';
import { primeInstantEntities } from '@/lib/instantTransitCache';

const CARS_DIR_CACHE_KEY = 'rido_cars_dir_snapshot_v4';

function CarsDirectoryContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { t, lang } = useUiPreferences();
  const { detectedCity, country } = useCountry();
  const explicitCityParam = searchParams?.get('city');

  const [searchState, setSearchState] = useState<UnifiedSearchState>({
    service: 'RENT_CAR',
    city: searchParams?.get('city') || 'ALL',
    pickupDate: searchParams?.get('from') || '',
    returnDate: searchParams?.get('to') || '',
    driverMode:
      (searchParams?.get('driver') as UnifiedSearchState['driverMode']) || 'ALL',
    vehicleCategory: searchParams?.get('category') || 'ALL',
    keyword: searchParams?.get('search') || '',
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

  const [transmissionFilter, setTransmissionFilter] = useState<'ALL' | 'Automatic' | 'Manual'>(
    (searchParams?.get('transmission') as any) || 'ALL'
  );
  const [sortBy, setSortBy] = useState<'recommended' | 'price_low' | 'price_high'>('recommended');
  const [mobileSearchExpanded, setMobileSearchExpanded] = useState(false);

  const [dbCars, setDbCars] = useState<any[]>([]);
  const [loadingDbCars, setLoadingDbCars] = useState(true);
  const [carsLoadError, setCarsLoadError] = useState(false);
  const [savedCarIds, setSavedCarIds] = useState<string[]>([]);
  const [revealedPhones, setRevealedPhones] = useState<Record<string, boolean>>({});
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [visibleCount, setVisibleCount] = useState<number>(24);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 2800);
  };

  const loadCars = () => {
    setLoadingDbCars(true);
    setCarsLoadError(false);
    fetch(`/api/listings?t=${Date.now()}`, { cache: 'no-store' })
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then((data) => {
        if (!data?.success || !Array.isArray(data.listings)) throw new Error('Invalid');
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
            transmission: String(l.transmission || 'Automatic'),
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
        primeInstantEntities('car', data.listings);
        primeInstantEntities('car', mapped);
        setDbCars(mapped);
        try {
          localStorage.setItem(CARS_DIR_CACHE_KEY, JSON.stringify(mapped));
        } catch {}
      })
      .catch(() => setCarsLoadError(true))
      .finally(() => setLoadingDbCars(false));
  };

  useEffect(() => {
    if (explicitCityParam || !detectedCity || dbCars.length === 0) return;
    const pkCities = country?.cities || [];
    const matched = pkCities.find(
      (c) => !c.toLowerCase().startsWith('all ') && c.toLowerCase() === detectedCity.toLowerCase()
    );
    if (
      matched &&
      dbCars.some((c) => !isListingPaused(c.id, c.owner) && c.city?.toLowerCase() === matched.toLowerCase())
    ) {
      setSearchState((prev) => (prev.city === 'ALL' ? { ...prev, city: matched } : prev));
    }
  }, [detectedCity, explicitCityParam, country?.cities, dbCars]);

  useEffect(() => {
    try {
      const cachedRaw = localStorage.getItem(CARS_DIR_CACHE_KEY);
      if (cachedRaw) {
        const parsed = JSON.parse(cachedRaw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          primeInstantEntities('car', parsed);
          setDbCars(parsed);
          setLoadingDbCars(false);
        }
      }
    } catch {}
    loadCars();
    const syncSaved = () => {
      try {
        setSavedCarIds(getSavedWishlistItems().map((c) => c.id));
      } catch {}
    };
    syncSaved();
    window.addEventListener('safarpk_saved_updated', syncSaved);
    window.addEventListener('safarpk_favorites_updated', syncSaved);
    window.addEventListener('safarpk_auth_state_changed', syncSaved);
    const pending = consumeWishlistToast();
    if (pending) showToast(pending);

    return () => {
      window.removeEventListener('safarpk_saved_updated', syncSaved);
      window.removeEventListener('safarpk_favorites_updated', syncSaved);
      window.removeEventListener('safarpk_auth_state_changed', syncSaved);
    };
  }, []);

  const filteredCars = useMemo(() => {
    return dbCars
      .filter((car) => {
        if (isListingPaused(car.id, car.owner)) return false;
        if (searchState.city && searchState.city !== 'ALL' && searchState.city !== 'All Cities') {
          if (car.city.toLowerCase() !== searchState.city.toLowerCase()) return false;
        }
        if (searchState.driverMode === 'SELF_DRIVE' && car.serviceScope === 'WITH_DRIVER_ONLY') {
          return false;
        }
        if (
          searchState.driverMode === 'WITH_DRIVER' &&
          !car.withDriver &&
          car.serviceScope === 'WITHOUT_DRIVER'
        ) {
          return false;
        }
        if (searchState.vehicleCategory && searchState.vehicleCategory !== 'ALL' && searchState.vehicleCategory !== 'All Cars') {
          const cat = searchState.vehicleCategory.toLowerCase().replace(/s$/, '');
          if (
            !car.category.toLowerCase().includes(cat) &&
            !car.name.toLowerCase().includes(cat)
          ) {
            return false;
          }
        }
        if (transmissionFilter !== 'ALL') {
          const isAuto = /auto|cvt|ags/i.test(car.transmission || car.specs);
          if (transmissionFilter === 'Automatic' && !isAuto) return false;
          if (transmissionFilter === 'Manual' && isAuto) return false;
        }
        if (searchState.keyword.trim()) {
          const q = searchState.keyword.trim().toLowerCase();
          const hay = `${car.name} ${car.category} ${car.specs} ${car.city} ${car.owner} ${car.registrationNumber || ''}`.toLowerCase();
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
        if (sortBy === 'price_low') return a.priceNum - b.priceNum;
        if (sortBy === 'price_high') return b.priceNum - a.priceNum;
        if (Boolean(a.isTopTrusted) !== Boolean(b.isTopTrusted)) return a.isTopTrusted ? -1 : 1;
        if (Boolean(a.isFeaturedDb) !== Boolean(b.isFeaturedDb)) return a.isFeaturedDb ? -1 : 1;
        return 0;
      });
  }, [dbCars, searchState, transmissionFilter, sortBy]);

  const toggleSaveCar = (car: any) => {
    const user = getActiveUser();
    const currentUrl = typeof window !== 'undefined' ? window.location.pathname + window.location.search : '/cars';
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
      setPendingWishlist(item, currentUrl);
      router.push(`/login?returnUrl=${encodeURIComponent(currentUrl)}&pendingWishlist=1`);
      return;
    }
    if (savedCarIds.includes(car.id)) {
      removeWishlistItem(car.id);
      setSavedCarIds((p) => p.filter((x) => x !== car.id));
      showToast(t('Removed from saved', 'Pasand se hata diya'));
    } else {
      saveWishlistItem(item);
      setSavedCarIds((p) => [...p, car.id]);
      showToast(t('Saved', 'Save ho gaya'));
    }
  };

  const handleCall = (car: any) => {
    recordClickEvent({
      clickType: 'CALL_CLICK',
      targetId: car.id,
      targetTitle: car.name,
      targetCategory: 'Car Rental',
      targetOwnerName: car.owner,
      city: car.city,
    });
    recordLead({
      userId: car.id,
      customerName: 'Direct Caller',
      customerPhone: 'Phone Dial',
      customerCity: car.city,
      serviceType: 'Car Rental',
      notes: `Call clicked for ${car.name}`,
    });
    const already = Boolean(revealedPhones[car.id]);
    setRevealedPhones((p) => ({ ...p, [car.id]: true }));
    if (already || (typeof window !== 'undefined' && window.innerWidth < 768)) {
      window.location.href = `tel:${car.phone.replace(/[^0-9+]/g, '')}`;
    }
  };

  const handleWhatsApp = (car: any) => {
    recordClickEvent({
      clickType: 'WHATSAPP_CLICK',
      targetId: car.id,
      targetTitle: car.name,
      targetCategory: 'Car Rental',
      targetOwnerName: car.owner,
      city: car.city,
    });
    recordLead({
      userId: car.id,
      customerName: 'WhatsApp Inquirer',
      customerPhone: 'WhatsApp Chat',
      customerCity: car.city,
      serviceType: 'Car Rental',
      notes: `WhatsApp inquiry for ${car.name}`,
    });
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://ridoapp.vercel.app';
    const msg = `Assalam-o-Alaikum ${car.owner}, I found your ${car.name} (${car.city}) on GoRido (${origin}/listing/${car.id}). Is it available?`;
    window.open(getWhatsAppTargetUrl(car.whatsapp || car.phone, msg), '_blank');
  };

  const dateSuffix = useMemo(() => {
    const p = new URLSearchParams();
    if (searchState.pickupDate) p.set('from', searchState.pickupDate);
    if (searchState.returnDate) p.set('to', searchState.returnDate);
    return p.toString() ? `?${p.toString()}` : '';
  }, [searchState.pickupDate, searchState.returnDate]);

  const summaryText = useMemo(() => {
    const cityLabel =
      !searchState.city || searchState.city === 'ALL'
        ? t('All of Pakistan', 'Poora Pakistan')
        : searchState.city;
    const datesLabel = searchState.pickupDate
      ? `${formatShortHumanDate(searchState.pickupDate, lang)}${
          searchState.returnDate ? ` – ${formatShortHumanDate(searchState.returnDate, lang)}` : ''
        }`
      : t('Any dates', 'Koi bhi tareekh');
    const drvLabel =
      searchState.driverMode === 'SELF_DRIVE'
        ? t('Self-drive', 'Khud')
        : searchState.driverMode === 'WITH_DRIVER'
        ? t('With driver', 'Driver ke saath')
        : t('Both', 'Dono');
    return `${cityLabel} · ${datesLabel} · ${drvLabel}`;
  }, [searchState.city, searchState.pickupDate, searchState.returnDate, searchState.driverMode, t, lang]);

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--ink)] flex flex-col pb-24 md:pb-0">
      {toastMessage && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-[1200] px-4 py-2.5 rounded-2xl bg-[var(--ink)] text-[var(--card)] font-heading font-bold text-sm shadow-xl flex items-center gap-2">
          <Check className="w-4 h-4 text-[#4ADE9F]" />
          <span>{toastMessage}</span>
        </div>
      )}

      <AppHeader />

      {/* Search Summary / Ready Fields Bar */}
      <div className="bg-[var(--card)] border-b border-[var(--line)]">
        <div className="max-w-[1240px] mx-auto px-4 sm:px-6 py-3">
          {/* Mobile Compact Summary Pill with [Change] */}
          <div className="md:hidden">
            <button
              type="button"
              onClick={() => setMobileSearchExpanded((v) => !v)}
              className="w-full min-h-[50px] px-3.5 py-2 rounded-2xl bg-[var(--bg)] border border-[var(--line)] flex items-center justify-between gap-2 text-left cursor-pointer"
            >
              <span className="text-sm font-semibold text-[var(--ink)] truncate">
                {summaryText}
              </span>
              <span className="text-xs font-heading font-bold text-[var(--a)] inline-flex items-center gap-1 shrink-0">
                <span>{mobileSearchExpanded ? t('Done', 'Band') : t('Change', 'Badlein')}</span>
                {mobileSearchExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </span>
            </button>

            {mobileSearchExpanded && (
              <div className="pt-3">
                <RidoUnifiedSearchCard
                  state={searchState}
                  onChange={(patch) => setSearchState((prev) => ({ ...prev, ...patch }))}
                  onSubmit={() => setMobileSearchExpanded(false)}
                  liveCount={loadingDbCars ? null : filteredCars.length}
                  loadingCount={loadingDbCars}
                  showServiceTabs={false}
                  floating={false}
                />
              </div>
            )}
          </div>

          {/* Desktop Ready Fields */}
          <div className="hidden md:block">
            <RidoUnifiedSearchCard
              state={searchState}
              onChange={(patch) => setSearchState((prev) => ({ ...prev, ...patch }))}
              onSubmit={() => {}}
              liveCount={loadingDbCars ? null : filteredCars.length}
              loadingCount={loadingDbCars}
              showServiceTabs={false}
              floating={false}
            />
          </div>
        </div>
      </div>

      {/* Main Listings Grid */}
      <main className="flex-1 max-w-[1240px] w-full mx-auto px-4 sm:px-6 py-5 md:py-8 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h1 className="font-heading font-extrabold text-2xl md:text-3xl text-[var(--ink)]">
              {!searchState.city || searchState.city === 'ALL'
                ? t('Rent a car across Pakistan', 'Poore Pakistan mein gaari kiraye par')
                : `${t('Rent a car in', 'Gaari kiraye par')} ${searchState.city}`}
            </h1>
            <p className="text-sm text-[var(--mut)] mt-0.5">
              {t('Talk directly to the car owner on phone, chat or WhatsApp.', 'Malik se phone, chat ya WhatsApp par seedhi baat karein.')}
            </p>
          </div>

          {/* Sort Select */}
          <div className="flex items-center gap-2 self-end sm:self-auto">
            <select suppressHydrationWarning
              aria-label="Sort cars"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="min-h-[42px] px-3.5 rounded-xl bg-[var(--card)] border border-[var(--line)] text-xs font-bold text-[var(--ink)] outline-none cursor-pointer"
            >
              <option value="recommended">{t('Recommended', 'Behtareen')}</option>
              <option value="price_low">{t('Cheapest first', 'Kam kiraya pehle')}</option>
              <option value="price_high">{t('Highest price', 'Zyada kiraya pehle')}</option>
            </select>
          </div>
        </div>

        {/* Category & Gearbox Chips */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          {[
            { k: 'ALL', l: t('All cars', 'Sab') },
            { k: 'Sedan', l: 'Sedan' },
            { k: 'SUV', l: 'SUV & 4×4' },
            { k: 'Hatchback', l: 'Hatchback' },
            { k: 'Luxury', l: 'Luxury' },
            { k: 'Van', l: 'Van & HiAce' },
          ].map((c) => {
            const active = searchState.vehicleCategory === c.k;
            return (
              <button
                key={c.k}
                type="button"
                aria-pressed={active}
                onClick={() => setSearchState((p) => ({ ...p, vehicleCategory: c.k }))}
                className={`min-h-[40px] px-4 rounded-[14px] border text-[13.5px] font-semibold whitespace-nowrap transition cursor-pointer ${
                  active
                    ? 'bg-[var(--g)] border-[var(--g)] text-white font-bold'
                    : 'bg-[var(--card)] border-[var(--line)] text-[var(--ink)] hover:border-[var(--a)]'
                }`}
              >
                {c.l}
              </button>
            );
          })}

          <span className="w-px h-6 bg-[var(--line)] shrink-0 mx-1" />

          {(['ALL', 'Automatic', 'Manual'] as const).map((tr) => {
            const active = transmissionFilter === tr;
            return (
              <button
                key={tr}
                type="button"
                aria-pressed={active}
                onClick={() => setTransmissionFilter(tr)}
                className={`min-h-[40px] px-3.5 rounded-[14px] border text-[13px] font-semibold whitespace-nowrap transition cursor-pointer ${
                  active
                    ? 'bg-[var(--mint)] border-[var(--a)] text-[var(--gd)] font-bold'
                    : 'bg-[var(--card)] border-[var(--line)] text-[var(--ink)] hover:border-[var(--a)]'
                }`}
              >
                {tr === 'ALL' ? t('Both', 'Dono') : tr}
              </button>
            );
          })}
        </div>

        {/* Grid / Loading / Error / Empty */}
        {loadingDbCars ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="rido-skeleton h-[272px]" />
            ))}
          </div>
        ) : carsLoadError ? (
          <div role="alert" className="rido-card p-8 text-center space-y-3">
            <h3 className="font-heading font-bold text-lg text-[var(--ink)]">
              {t('Could not load vehicles right now', 'Abhi gaariyan load nahi ho sakein')}
            </h3>
            <p className="text-sm text-[var(--mut)]">
              {t('Please check your connection and try again.', 'Internet check kar ke dobara koshish karein.')}
            </p>
            <button
              type="button"
              onClick={loadCars}
              className="min-h-[46px] px-5 rounded-2xl bg-[var(--g)] text-white font-heading font-bold text-sm inline-flex items-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>{t('Try again', 'Dobara koshish karein')}</span>
            </button>
          </div>
        ) : filteredCars.length === 0 ? (
          <div className="rido-card p-10 text-center space-y-3">
            <Car className="w-11 h-11 text-[var(--a)] mx-auto" />
            <h3 className="font-heading font-bold text-lg text-[var(--ink)]">
              {t('No cars matched your filters', 'Is filter mein koi gaari nahi mili')}
            </h3>
            <p className="text-sm text-[var(--mut)] max-w-md mx-auto">
              {t('Try viewing all cities across Pakistan or clearing filters.', 'Poora Pakistan dekhein ya filters saaf karein.')}
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchState((p) => ({
                  ...p,
                  city: 'ALL',
                  vehicleCategory: 'ALL',
                  driverMode: 'ALL',
                  keyword: '',
                  pickupDate: '',
                  returnDate: '',
                }));
                setTransmissionFilter('ALL');
              }}
              className="min-h-[46px] px-5 rounded-2xl bg-[var(--g)] text-white font-heading font-bold text-sm inline-flex items-center gap-2 cursor-pointer"
            >
              <span>{t('Show all Pakistan cars', 'Sab gaariyan dikhayein')}</span>
            </button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {filteredCars.slice(0, visibleCount).map((car, idx) => (
                <RidoCarCard
                  key={car.id}
                  car={car}
                  href={`/listing/${car.id}${dateSuffix}`}
                  priority={idx < 4}
                  isSaved={savedCarIds.includes(car.id)}
                  phoneRevealed={Boolean(revealedPhones[car.id])}
                  onToggleSave={() => toggleSaveCar(car)}
                  onCall={() => handleCall(car)}
                  onWhatsApp={() => handleWhatsApp(car)}
                />
              ))}
            </div>
            {filteredCars.length > visibleCount && (
              <div className="pt-4 flex justify-center">
                <button
                  type="button"
                  onClick={() => setVisibleCount((prev) => prev + 24)}
                  className="min-h-[46px] px-6 rounded-2xl bg-[var(--card)] border border-[var(--line)] hover:border-[var(--a)] text-[var(--ink)] font-heading font-bold text-sm cursor-pointer transition"
                >
                  {t('Show more cars', 'Mazeed gaariyan dekhein')} ({filteredCars.length - visibleCount})
                </button>
              </div>
            )}
          </>
        )}
      </main>

      <AppFooter />
      <MobileNavBar />
    </div>
  );
}

export default function CarsDirectoryPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[var(--bg)]" />}>
      <CarsDirectoryContent />
    </Suspense>
  );
}
