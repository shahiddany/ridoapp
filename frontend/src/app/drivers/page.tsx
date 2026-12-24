'use client';

import React, { Suspense, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ShieldCheck,
  Phone,
  MessageSquare,
  Calendar,
  UserCheck,
  RotateCcw,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { AppHeader } from '@/components/AppHeader';
import { AppFooter } from '@/components/AppFooter';
import { MobileNavBar } from '@/components/MobileNavBar';
import { WhatsAppIcon } from '@/components/WhatsAppIcon';
import { BlueVerifiedBadge } from '@/components/BlueVerifiedBadge';
import { BottomSheetOrDialog } from '@/components/ui/BottomSheetOrDialog';
import { RidoUnifiedSearchCard } from '@/components/search/RidoUnifiedSearchCard';
import { RangeCalendarModal } from '@/components/search/RangeCalendarModal';
import {
  isListingBookedOnDates,
  UnifiedSearchState,
} from '@/components/search/NaturalSearchParser';
import { useUiPreferences } from '@/app/context/UiPreferencesContext';
import { useCountry } from '@/app/context/CountryContext';
import { formatShortHumanDate } from '@/data/uiCopy';
import { recordLead } from '@/data/activityTracker';
import {
  maskPakistaniCnic,
  maskPakistaniLicense,
  createDriverBooking,
} from '@/data/driverBookings';
import { getActiveUser, isListingPaused } from '@/data/userAuth';
import { startOrOpenConversation, getWhatsAppTargetUrl } from '@/data/chatEngine';
import { slugify } from '@/data/storefrontEngine';
import { primeInstantEntities, primeInstantEntity } from '@/lib/instantTransitCache';

interface DriverItem {
  id: string;
  userId?: string;
  name: string;
  initials: string;
  exp: string;
  city: string;
  avail: 'Available' | 'Busy' | 'Offline';
  langs: string;
  city12Num: number;
  outNum: number;
  monthlyNum: number;
  city12: string;
  out: string;
  monthly: string;
  tags: string[];
  trips: number[];
  phone: string;
  whatsapp: string;
  contacted?: string;
  cnic?: string;
  licenseNumber?: string;
  rating: number;
  isFeatured?: boolean;
  isTopTrusted?: boolean;
  isVerified?: boolean;
  isBookedOnDates?: boolean;
  unavailableDates: string[];
  image?: string;
  images?: string[];
}

function DriversDirectoryContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { t, lang } = useUiPreferences();
  const { country, detectedCity, formatPrice } = useCountry();
  const isPakistan = !country || country.code === 'PK';
  const explicitCityParam = searchParams?.get('city');

  const [searchState, setSearchState] = useState<UnifiedSearchState>({
    service: 'HIRE_DRIVER',
    city: searchParams?.get('city') || 'Karachi',
    pickupDate: searchParams?.get('from') || '',
    returnDate: searchParams?.get('to') || '',
    driverMode: 'WITH_DRIVER',
    vehicleCategory: 'ALL',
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

  const [tripType, setTripType] = useState<number>(0); // 0: City 12h, 1: Outstation, 2: Monthly
  const [availOnly, setAvailOnly] = useState<boolean>(false);
  const [mobileSearchExpanded, setMobileSearchExpanded] = useState<boolean>(false);
  const [revealedPhones, setRevealedPhones] = useState<Record<string, boolean>>({});
  const [drivers, setDrivers] = useState<DriverItem[]>([]);
  const [loadingDrivers, setLoadingDrivers] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<boolean>(false);

  const [requestModalDriver, setRequestModalDriver] = useState<DriverItem | null>(null);
  const [requestNote, setRequestNote] = useState('');
  const [requestDate, setRequestDate] = useState('');
  const [modalCalendarOpen, setModalCalendarOpen] = useState(false);

  useEffect(() => {
    if (explicitCityParam || !detectedCity || drivers.length === 0) return;
    const pkCities = country?.cities || [];
    const matched = pkCities.find(
      (c) => !c.toLowerCase().startsWith('all ') && c.toLowerCase() === detectedCity.toLowerCase()
    );
    if (
      matched &&
      drivers.some((d) => !isListingPaused(d.id, d.phone) && d.city?.toLowerCase() === matched.toLowerCase())
    ) {
      setSearchState((prev) => ({ ...prev, city: matched }));
    }
  }, [detectedCity, explicitCityParam, country?.cities, drivers]);

  useEffect(() => {
    const todayIso = new Date().toISOString().slice(0, 10);
    setRequestDate(searchParams?.get('from') || todayIso);
  }, [searchParams]);

  const loadDrivers = () => {
    setLoadingDrivers(true);
    setLoadError(false);
    fetch(`/api/drivers?t=${Date.now()}`, { cache: 'no-store' })
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then((data) => {
        if (!data?.success || !Array.isArray(data.drivers)) throw new Error('Invalid');
        const mapped: DriverItem[] = data.drivers.map((d: any) => {
          const daily = Number(d.daily_12h_rate_pkr || 3000);
          const out = Number(d.outstation_daily_rate_pkr || 4000);
          const monthly = Number(d.monthly_rate_pkr || daily * 18);
          const name = d.name || d.full_name || 'Chauffeur';
          const initials = name
            .split(' ')
            .map((p: string) => p[0])
            .join('')
            .slice(0, 2)
            .toUpperCase();
          const gallery = Array.isArray(d.image_gallery)
            ? d.image_gallery
                .map(String)
                .filter((u: string) => Boolean(u && !u.includes('images.unsplash.com')))
                .slice(0, 5)
            : [];
          return {
            id: String(d.id),
            userId: d.user_id ? String(d.user_id) : undefined,
            name,
            initials: initials || 'CH',
            exp: `${d.experience_years || 5} yrs`,
            city: String(d.city || 'Karachi'),
            avail:
              d.duty_status === 'BUSY' || d.duty_status === 'ON_TRIP'
                ? 'Busy'
                : d.duty_status === 'OFFLINE'
                ? 'Offline'
                : 'Available',
            langs: Array.isArray(d.languages) && d.languages.length > 0
              ? d.languages.join(', ')
              : 'Urdu, English',
            city12Num: daily,
            outNum: out,
            monthlyNum: monthly,
            city12: `Rs. ${daily.toLocaleString()}`,
            out: `Rs. ${out.toLocaleString()}`,
            monthly: `Rs. ${monthly.toLocaleString()}`,
            tags:
              Array.isArray(d.vehicle_expertise) && d.vehicle_expertise.length > 0
                ? d.vehicle_expertise
                : ['Sedan', 'SUV'],
            isFeatured: Boolean(d.is_featured),
            isTopTrusted: Boolean(d.is_top_trusted),
            isVerified: Boolean(d.is_verified_partner),
            cnic: d.cnic_number || '',
            licenseNumber: d.license_number || '',
            rating: Number(d.rating || 4.8),
            unavailableDates: Array.isArray(d.unavailable_dates) ? d.unavailable_dates : [],
            image: gallery[0] || '',
            images: gallery,
            trips: d.outstation_available === false ? [0, 2] : [0, 1, 2],
            phone: String(d.driver_phone || d.phone || '+92 300 1234567'),
            whatsapp: String(d.driver_phone || d.phone || '923001234567').replace(/\D/g, ''),
          };
        });
        primeInstantEntities('driver', data.drivers);
        for (const drv of mapped) {
          primeInstantEntity('driver', drv.id, drv);
          primeInstantEntity('driver', slugify(drv.name), drv);
        }
        setDrivers(mapped);
      })
      .catch(() => setLoadError(true))
      .finally(() => setLoadingDrivers(false));
  };

  useEffect(() => {
    loadDrivers();
  }, []);

  const tripLabels = [
    t('City · 12h', 'Sheher · 12 ghantay'),
    t('Outstation', 'Sheher se bahar'),
    t('Monthly', 'Mahana'),
  ];

  const availableCities = useMemo(() => {
    return Array.from(new Set(drivers.map((d) => d.city).filter(Boolean)));
  }, [drivers]);

  const filteredDrivers = useMemo(() => {
    return drivers
      .filter((d) => {
        if (isListingPaused(d.id, d.phone)) return false;
        if (!d.trips.includes(tripType)) return false;
        if (availOnly && d.avail !== 'Available') return false;
        if (
          searchState.city &&
          searchState.city !== 'ALL' &&
          searchState.city !== 'All Cities' &&
          d.city.toLowerCase() !== searchState.city.toLowerCase()
        ) {
          return false;
        }
        if (searchState.keyword.trim()) {
          const q = searchState.keyword.toLowerCase().trim();
          const hay = `${d.name} ${d.city} ${d.langs} ${d.tags.join(' ')}`.toLowerCase();
          if (!hay.includes(q)) return false;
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
        if (Boolean(a.isFeatured) !== Boolean(b.isFeatured)) return a.isFeatured ? -1 : 1;
        return 0;
      });
  }, [drivers, tripType, availOnly, searchState]);

  const buildDriverHref = (driver: DriverItem) => {
    const qs = new URLSearchParams();
    if (searchState.pickupDate) qs.set('from', searchState.pickupDate);
    if (searchState.returnDate) qs.set('to', searchState.returnDate);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return `/driver/${slugify(driver.name)}${suffix}`;
  };

  const handleWhatsAppClick = (driver: DriverItem) => {
    recordLead({
      providerId: driver.userId,
      listingId: driver.id,
      listingTitle: `Driver: ${driver.name}`,
      listerPhone: driver.phone,
      targetRole: 'DRIVER_PROFILE',
      targetOwnerName: driver.name,
      customerCity: driver.city,
      type: 'WHATSAPP_CLICK',
    });

    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://rido.pk';
    const profileUrl = `${origin}/driver/${slugify(driver.name)}`;
    const dutyStr = tripLabels[tripType];
    const serviceTitle = isPakistan ? 'Driver & Captain' : 'Professional Captain';
    const msg = `Hi, I would like to hire ${driver.name} listed on GoRido: Service: ${serviceTitle} | Duty: ${dutyStr} | City: ${driver.city} | Rates: City ${driver.city12}/day, Outstation ${driver.out}/day, Monthly ${driver.monthly} | Profile: ${profileUrl}`;
    const cleanNum = (driver.whatsapp || driver.phone).replace(/\D/g, '');
    window.open(getWhatsAppTargetUrl(cleanNum, msg), '_blank');
  };

  const handleCallClick = (driver: DriverItem) => {
    recordLead({
      providerId: driver.userId,
      listingId: driver.id,
      listingTitle: `Captain Hire: ${driver.name}`,
      listerPhone: driver.phone,
      targetRole: 'DRIVER_PROFILE',
      targetOwnerName: driver.name,
      customerCity: driver.city,
      type: 'CALL_CLICK',
    });
    const isAlreadyRevealed = Boolean(revealedPhones[driver.id]);
    setRevealedPhones((prev) => ({ ...prev, [driver.id]: true }));
    if (isAlreadyRevealed || (typeof window !== 'undefined' && window.innerWidth < 768)) {
      window.location.href = `tel:${driver.phone.replace(/[^0-9+]/g, '')}`;
    }
  };

  const handleConfirmRequest = async (driver: DriverItem) => {
    const user = getActiveUser();
    if (!user) {
      router.push(`/login?redirect=${encodeURIComponent('/drivers')}`);
      return;
    }

    const dutyDays = tripType === 0 ? 1 : tripType === 1 ? 2 : 30;
    const rawRateNum =
      tripType === 0 ? driver.city12Num : tripType === 1 ? driver.outNum : driver.monthlyNum;
    const totalFare =
      rawRateNum > 0
        ? tripType === 1
          ? rawRateNum * 2
          : rawRateNum
        : tripType === 0
        ? 2500
        : tripType === 1
        ? 7000
        : 45000;
    const startDt =
      requestDate || searchState.pickupDate || new Date().toISOString().slice(0, 10);
    const endDtObj = new Date(`${startDt}T00:00:00`);
    endDtObj.setDate(endDtObj.getDate() + Math.max(0, dutyDays - 1));
    const endDt = endDtObj.toISOString().slice(0, 10);

    let ref = `RD-${Math.floor(10000 + Math.random() * 90000)}`;
    try {
      const bookingRes = await fetch('/api/bookings', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          driverId: driver.userId,
          listerId: driver.userId,
          listingId: driver.id,
          listingTitle: `Captain: ${driver.name}`,
          serviceType: 'HIRE_A_DRIVER',
          startDate: startDt,
          endDate: endDt,
          pickupLocation: user.city || driver.city,
          dropoffLocation: requestNote.trim() || `${tripLabels[tripType]} in ${driver.city}`,
          totalAmountPkr: totalFare,
          dutyType: tripLabels[tripType],
          vehicleProvided:
            user.role === 'LISTER' || user.role === 'PROVIDER'
              ? `${user.businessName || user.name} Fleet Vehicle`
              : 'Customer Vehicle',
          specialRequests:
            requestNote.trim() || `${tripLabels[tripType]} conveyance in ${driver.city}`,
          metadata: {
            hiredByPartner: user.role === 'LISTER' || user.role === 'PROVIDER',
            partnerRole: user.role,
            partnerBusinessName: user.businessName || user.name,
            hireReason: requestNote.trim() || tripLabels[tripType],
          },
        }),
      });
      const bookingData = await bookingRes.json().catch(() => null);
      if (bookingRes.ok && bookingData?.booking?.booking_reference) {
        ref = String(bookingData.booking.booking_reference);
      }
    } catch {}

    recordLead({
      userId: driver.userId,
      listingId: driver.id,
      listingTitle: `Captain Hire: ${driver.name}`,
      listerPhone: driver.phone,
      type: 'BOOKING_REQUEST',
    });

    setDrivers((prev) =>
      prev.map((d) =>
        d.id === driver.id ? { ...d, contacted: t('✓ Request sent today', '✓ Aaj request bheji') } : d
      )
    );

    createDriverBooking({
      bookingRef: ref,
      customerName: user?.name || 'Customer Guest',
      customerPhone: user?.phone || '+92 300 0000000',
      customerCity: user?.city || driver.city,
      driverId: driver.userId || driver.id,
      driverName: driver.name,
      driverPhone: driver.phone,
      driverCnic: driver.cnic || '****-*******-*',
      driverLicense: driver.licenseNumber || '****',
      dutyType: tripLabels[tripType],
      destination: requestNote.trim() || `${tripLabels[tripType]} conveyance in ${driver.city}`,
      vehicleProvided: 'Customer Vehicle',
      startDate: startDt,
      days: dutyDays,
      totalFare,
    });

    const rateStr = tripType === 0 ? driver.city12 : tripType === 1 ? driver.out : driver.monthly;
    const waText = `Assalam-o-Alaikum ${driver.name},\n\nI want to hire you as a captain via GoRido (Ref: *${ref}*).\n\n• Duty Type: ${tripLabels[tripType]}\n• Date: ${startDt}\n• Rate: ${rateStr}\n• Requester: ${user?.businessName || user?.name || 'Customer'} (${user?.phone || 'Provided at booking'})\n${requestNote ? `• Note: ${requestNote}\n` : ''}\nPlease confirm your availability.`;

    window.open(getWhatsAppTargetUrl(driver.whatsapp || driver.phone, waText), '_blank');

    setRequestModalDriver(null);
    router.push(
      `/request-sent?type=driver&ref=${encodeURIComponent(ref)}&name=${encodeURIComponent(
        driver.name
      )}&rate=${encodeURIComponent(rateStr)}`
    );
  };

  const handleChatInInbox = (driver: DriverItem) => {
    const user = getActiveUser();
    if (!user) {
      router.push(`/login?returnUrl=${encodeURIComponent('/drivers')}`);
      return;
    }

    const ref = `RD-${Math.floor(10000 + Math.random() * 90000)}`;
    const startDt =
      requestDate || searchState.pickupDate || new Date().toISOString().slice(0, 10);

    createDriverBooking({
      bookingRef: ref,
      customerName: user.name,
      customerPhone: user.phone,
      customerCity: user.city || driver.city,
      driverId: driver.userId || driver.id,
      driverName: driver.name,
      driverPhone: driver.phone,
      driverCnic: driver.cnic || '****-*******-*',
      driverLicense: driver.licenseNumber || '****',
      dutyType: tripLabels[tripType],
      destination: requestNote.trim() || `${tripLabels[tripType]} conveyance in ${driver.city}`,
      vehicleProvided: 'Customer Vehicle',
      startDate: startDt,
      days: tripType === 0 ? 1 : tripType === 1 ? 2 : 30,
      totalFare:
        tripType === 0 ? driver.city12Num : tripType === 1 ? driver.outNum : driver.monthlyNum,
    });

    const rateStr = tripType === 0 ? driver.city12 : tripType === 1 ? driver.out : driver.monthly;
    const durationStr =
      tripType === 0 ? '1 Day (12h)' : tripType === 1 ? 'Outstation Trip' : 'Monthly Dedicated';

    const convId = startOrOpenConversation({
      currentUser: user,
      partnerId: driver.userId || driver.id,
      partnerName: driver.name,
      partnerRole: 'DRIVER',
      partnerPhone: driver.phone,
      about: `Captain Hire · ${tripLabels[tripType]} (${driver.name})`,
      bookingRef: ref,
      bookingMetadata: {
        category: 'driver',
        customerName: user.name,
        customerPhone: user.phone,
        customerCity: user.city || driver.city,
        providerName: driver.name,
        providerManager: driver.name,
        providerPhone: driver.phone,
        itemName: `Captain Hire · ${tripLabels[tripType]}`,
        pickupDate: startDt,
        duration: durationStr,
        totalEstimate: rateStr,
        serviceMode: 'Client Vehicle Duty',
        bookingRef: ref,
      },
    });

    setRequestModalDriver(null);
    router.push(`/inbox?conv=${convId}`);
  };

  const compactSummaryLabel = useMemo(() => {
    const cityStr =
      !searchState.city || searchState.city === 'ALL'
        ? t('All of Pakistan', 'Poora Pakistan')
        : searchState.city;
    const datesStr =
      searchState.pickupDate && searchState.returnDate
        ? `${formatShortHumanDate(searchState.pickupDate, lang)} – ${formatShortHumanDate(searchState.returnDate, lang)}`
        : searchState.pickupDate
        ? formatShortHumanDate(searchState.pickupDate, lang)
        : t('Any dates', 'Koi bhi tareekh');
    return `${cityStr} · ${datesStr}`;
  }, [searchState.city, searchState.pickupDate, searchState.returnDate, t, lang]);

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--ink)] flex flex-col">
      <AppHeader />

      <main className="flex-1 max-w-[1280px] w-full mx-auto px-4 sm:px-6 py-5 md:py-8 pb-28 md:pb-14 space-y-5">
        {/* Page Heading */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h1 className="font-heading font-extrabold text-2xl sm:text-3xl tracking-tight text-[var(--ink)]">
              {isPakistan
                ? t('Hire a driver for your car', 'Apni gaari ke liye driver hire karein')
                : t('Hire a professional captain', 'Professional captain hire karein')}
            </h1>
            <p className="text-[13.5px] sm:text-sm text-[var(--mut)] mt-0.5">
              {t(
                'Experienced drivers for city 12-hour duty, outstation highway trips, or monthly driving.',
                'Sheher ki 12 ghantay duty, outstation ride ya mahana driving ke liye tajurbakar drivers.'
              )}
            </p>
          </div>
          <Link
            href="/register?role=DRIVER"
            className="self-start sm:self-auto px-3.5 py-2 rounded-xl bg-[var(--mint)] text-[var(--gd)] font-heading font-bold text-xs hover:opacity-90 transition"
          >
            + {t('Join as a driver', 'Driver ke taur par shamil hon')}
          </Link>
        </div>

        {/* Compact Mobile Summary Bar + Expandable Search */}
        <div className="md:hidden">
          <div className="rido-card p-3 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--mut)] block">
                {t('Driver search', 'Driver talash')}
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
                liveCount={loadingDrivers ? null : filteredDrivers.length}
                loadingCount={loadingDrivers}
                showServiceTabs={false}
                floating={false}
                availableCities={availableCities}
              />
            </div>
          )}
        </div>

        {/* Desktop Unified Search Card (Ready Fields + Natural Typed Search) */}
        <div className="hidden md:block">
          <RidoUnifiedSearchCard
            state={searchState}
            onChange={(patch) => setSearchState((prev) => ({ ...prev, ...patch }))}
            onSubmit={() => {}}
            liveCount={loadingDrivers ? null : filteredDrivers.length}
            loadingCount={loadingDrivers}
            showServiceTabs={false}
            floating={false}
            availableCities={availableCities}
          />
        </div>

        {/* Duty Segmented Control + Available Now Toggle */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div
            role="radiogroup"
            aria-label="Duty type"
            className="rido-seg w-full sm:w-auto grid grid-cols-3 sm:inline-grid"
          >
            {tripLabels.map((label, idx) => {
              const active = tripType === idx;
              return (
                <button
                  key={label}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setTripType(idx)}
                  className={`min-h-[38px] px-3.5 rounded-xl font-heading font-bold text-xs sm:text-[13px] transition cursor-pointer ${
                    active ? 'rido-seg-active' : 'text-[var(--mut)] hover:text-[var(--ink)]'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-pressed={availOnly}
              onClick={() => setAvailOnly((v) => !v)}
              className={`min-h-[38px] px-3.5 rounded-xl border text-xs sm:text-[13px] font-heading font-bold flex items-center gap-2 transition cursor-pointer ${
                availOnly
                  ? 'bg-[var(--mint)] text-[var(--gd)] border-[var(--a)]'
                  : 'bg-[var(--card)] text-[var(--ink)] border-[var(--line)] hover:border-[var(--a)]'
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  availOnly ? 'bg-[var(--a)] animate-pulse' : 'bg-[var(--mut)]/50'
                }`}
              />
              <span>{t('Available now', 'Abhi dastiyab')}</span>
            </button>

            {(searchState.city !== 'ALL' ||
              searchState.keyword ||
              searchState.pickupDate ||
              availOnly) && (
              <button
                type="button"
                onClick={() => {
                  setSearchState((prev) => ({
                    ...prev,
                    city: 'ALL',
                    pickupDate: '',
                    returnDate: '',
                    keyword: '',
                  }));
                  setAvailOnly(false);
                }}
                className="min-h-[38px] px-3 rounded-xl text-xs font-bold text-[var(--bad)] hover:bg-[var(--bad-bg)] flex items-center gap-1 transition cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{t('Reset', 'Saaf karein')}</span>
              </button>
            )}
          </div>
        </div>

        {/* Drivers Grid */}
        {loadingDrivers ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {Array.from({ length: 6 }).map((_, sIdx) => (
              <div key={sIdx} className="rido-card p-4 space-y-3.5">
                <div className="flex items-center gap-3.5">
                  <div className="w-16 h-16 rounded-[20px] rido-skeleton shrink-0" />
                  <div className="flex-1 space-y-2">
                    <div className="h-4 w-2/3 rounded rido-skeleton" />
                    <div className="h-3 w-1/2 rounded rido-skeleton" />
                  </div>
                </div>
                <div className="h-14 rounded-2xl rido-skeleton" />
                <div className="h-10 rounded-xl rido-skeleton" />
              </div>
            ))}
          </div>
        ) : loadError ? (
          <div className="rido-card p-8 text-center space-y-3">
            <UserCheck className="w-10 h-10 text-[var(--mut)] mx-auto" />
            <h3 className="font-heading font-bold text-base text-[var(--ink)]">
              {t('Could not load drivers right now', 'Drivers abhi load nahi ho sake')}
            </h3>
            <button
              type="button"
              onClick={loadDrivers}
              className="px-4 py-2 rounded-xl bg-[var(--g)] text-white font-heading font-bold text-xs cursor-pointer"
            >
              {t('Try again', 'Dobara koshish karein')}
            </button>
          </div>
        ) : filteredDrivers.length === 0 ? (
          <div className="rido-card p-8 text-center space-y-3">
            <UserCheck className="w-10 h-10 text-[var(--mut)] mx-auto" />
            <h3 className="font-heading font-bold text-base text-[var(--ink)]">
              {t('No drivers match these filters', 'Is filter mein koi driver nahi mila')}
            </h3>
            <p className="text-xs text-[var(--mut)] max-w-md mx-auto">
              {t(
                'Try clearing the city or keyword filter to see all registered drivers across Pakistan.',
                'Sheher ya lafz filter hata kar poore Pakistan ke drivers dekhein.'
              )}
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchState((prev) => ({
                  ...prev,
                  city: 'ALL',
                  pickupDate: '',
                  returnDate: '',
                  keyword: '',
                }));
                setAvailOnly(false);
              }}
              className="px-4 py-2 rounded-xl bg-[var(--g)] text-white font-heading font-bold text-xs cursor-pointer"
            >
              {t('Show all drivers', 'Tamam drivers dikhayein')}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredDrivers.map((d) => {
              const isOnline = d.avail === 'Available';
              const activeRateNum =
                tripType === 0 ? d.city12Num : tripType === 1 ? d.outNum : d.monthlyNum;
              const activeRateUnit =
                tripType === 0
                  ? t('12h day', '12 ghantay')
                  : tripType === 1
                  ? t('outstation / day', 'bahar / roz')
                  : t('a month', 'mahana');
              const href = buildDriverHref(d);

              return (
                <article
                  key={d.id}
                  className={`rido-card overflow-hidden flex flex-col justify-between transition hover:border-[var(--a)] ${
                    d.isTopTrusted
                      ? 'ring-2 ring-[#FFB020]'
                      : d.isFeatured
                      ? 'border-[var(--a)]'
                      : ''
                  } ${d.isBookedOnDates ? 'opacity-75' : ''}`}
                >
                  <div>
                    {/* Optional uploaded duty/captain photo banner */}
                    {d.images && d.images.length > 1 && (
                      <Link
                        href={href}
                        className="relative block h-36 rido-vehicle-stage overflow-hidden border-b border-[var(--line)]"
                      >
                        <img
                          src={d.images[0]}
                          alt={`${d.name} — Captain`}
                          loading="lazy"
                          className="w-full h-full object-cover"
                        />
                        <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded-md bg-black/70 text-white text-[10px] font-bold">
                          📷 {d.images.length} {t('Photos', 'Tasaveer')}
                        </span>
                      </Link>
                    )}

                    <div className="p-4 space-y-3">
                      {/* Header: Avatar, Name, Badges */}
                      <Link href={href} className="flex items-start gap-3.5 group">
                        <div className="relative shrink-0">
                          {d.image ? (
                            <img
                              src={d.image}
                              alt={d.name}
                              loading="lazy"
                              className="w-16 h-16 rounded-[20px] object-cover border border-[var(--line)]"
                            />
                          ) : (
                            <span className="w-16 h-16 rounded-[20px] bg-[var(--mint)] text-[var(--a)] font-heading font-extrabold text-xl flex items-center justify-center">
                              {d.initials}
                            </span>
                          )}
                          <span
                            className={`absolute -right-0.5 -bottom-0.5 w-3.5 h-3.5 rounded-full border-2 border-[var(--card)] ${
                              isOnline
                                ? 'bg-[var(--ok)]'
                                : d.avail === 'Busy'
                                ? 'bg-[var(--warn)]'
                                : 'bg-[var(--mut)]'
                            }`}
                            title={d.avail}
                          />
                        </div>

                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {d.isTopTrusted && (
                              <span className="px-2 py-0.5 rounded-md bg-[#0F1B2D] text-[#FFB020] text-[10px] font-extrabold">
                                👑 #1 {t('Top Trusted', 'Top Trusted')}
                              </span>
                            )}
                            {d.isFeatured && !d.isTopTrusted && (
                              <span className="px-2 py-0.5 rounded-md bg-[#FFB020] text-[#1A1A1A] text-[10px] font-extrabold">
                                ★ {t('Featured', 'Featured')}
                              </span>
                            )}
                            {d.isBookedOnDates && (
                              <span className="px-2 py-0.5 rounded-md bg-[#FFF1D6] text-[#5C4100] text-[10px] font-bold">
                                {t('Booked on your dates', 'In tareekhon mein book')}
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-1.5">
                            <h3 className="font-heading font-bold text-[16.5px] text-[var(--ink)] group-hover:text-[var(--a)] transition truncate">
                              {d.name}
                            </h3>
                            <BlueVerifiedBadge verified={Boolean(d.isVerified)} />
                          </div>

                          <p className="text-[13px] text-[var(--mut)] truncate">
                            {d.exp} · {d.city} · ★ {d.rating.toFixed(1)} ·{' '}
                            <span
                              className={
                                isOnline ? 'text-[var(--ok)] font-bold' : 'text-[var(--mut)] font-semibold'
                              }
                            >
                              {isOnline ? t('Online', 'Online') : d.avail}
                            </span>
                          </p>
                        </div>
                      </Link>

                      {/* Expertise Chips + Languages */}
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {d.tags.slice(0, 3).map((tag) => (
                          <span
                            key={tag}
                            className="px-2.5 py-0.5 rounded-lg bg-[var(--mint)] text-[var(--gd)] text-[11px] font-bold"
                          >
                            {tag}
                          </span>
                        ))}
                        <span className="text-xs text-[var(--mut)] truncate">
                          · {d.langs}
                        </span>
                      </div>

                      {/* Masked CNIC & Licence Safety Pill */}
                      <div className="px-3 py-2 rounded-2xl bg-[var(--bg)] border border-[var(--line)] flex items-center justify-between gap-2 text-[11.5px]">
                        <span className="flex items-center gap-1.5 text-[var(--mut)] font-semibold truncate">
                          <ShieldCheck className="w-3.5 h-3.5 text-[var(--a)] shrink-0" />
                          <span>CNIC {maskPakistaniCnic(d.cnic)}</span>
                        </span>
                        <span className="font-mono font-bold text-[var(--ink)] shrink-0">
                          DL {maskPakistaniLicense(d.licenseNumber)}
                        </span>
                      </div>

                      {/* Tariff Row */}
                      <div className="flex items-baseline justify-between gap-2 pt-0.5">
                        <div>
                          <strong className="font-heading font-extrabold text-[18px] text-[var(--ink)]">
                            {formatPrice(activeRateNum)}
                          </strong>{' '}
                          <span className="text-[12.5px] text-[var(--mut)]">{activeRateUnit}</span>
                        </div>
                        <span className="text-xs text-[var(--mut)]">
                          {tripType === 0
                            ? `${t('Outstation', 'Bahar')}: ${formatPrice(d.outNum)}`
                            : `${t('City 12h', 'Sheher')}: ${formatPrice(d.city12Num)}`}
                        </span>
                      </div>

                      {d.contacted && (
                        <span className="inline-block px-2.5 py-1 rounded-lg bg-[var(--mint)] text-[var(--gd)] text-xs font-bold">
                          {d.contacted}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Action Bar: Call | WhatsApp | Hire Captain */}
                  <div className="grid grid-cols-3 border-t border-[var(--line)]">
                    <button
                      type="button"
                      onClick={() => handleCallClick(d)}
                      className="min-h-[46px] px-2 flex items-center justify-center gap-1.5 text-[13px] font-heading font-bold text-[var(--a)] hover:bg-[var(--mint)] transition cursor-pointer"
                      title={revealedPhones[d.id] ? d.phone : 'Call'}
                    >
                      <Phone className="w-4 h-4 shrink-0" />
                      <span className="truncate">
                        {revealedPhones[d.id] ? d.phone : t('Call', 'Call')}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleWhatsAppClick(d)}
                      className="min-h-[46px] px-2 border-l border-[var(--line)] flex items-center justify-center gap-1.5 text-[13px] font-heading font-bold text-[var(--a)] hover:bg-[var(--mint)] transition cursor-pointer"
                    >
                      <WhatsAppIcon className="w-4 h-4 text-[#25D366] shrink-0" />
                      <span className="truncate">{t('WhatsApp', 'WhatsApp')}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        if (searchState.pickupDate) setRequestDate(searchState.pickupDate);
                        setRequestModalDriver(d);
                      }}
                      className="min-h-[46px] px-2 border-l border-[var(--line)] bg-[var(--g)] hover:opacity-95 text-white flex items-center justify-center gap-1 text-[13px] font-heading font-bold transition cursor-pointer"
                    >
                      <span>{t('Hire', 'Hire')}</span>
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
            'GoRido connects you directly with the driver. Check original CNIC and driving licence in person before handing over vehicle keys; fare is paid directly in hand.',
            'GoRido aap ko seedha driver se milata hai. Chaabi dene se pehle asal CNIC aur driving licence zaroor check karein; kiraya seedha haath mein ada hota hai.'
          )}
        </p>
      </main>

      {/* Hire Captain Bottom Sheet / Dialog */}
      <BottomSheetOrDialog
        open={Boolean(requestModalDriver)}
        onClose={() => setRequestModalDriver(null)}
        title={
          requestModalDriver
            ? `${t('Hire', 'Hire')} ${requestModalDriver.name}`
            : t('Hire driver', 'Driver hire karein')
        }
        subtitle={
          requestModalDriver
            ? `${tripLabels[tripType]} · ${requestModalDriver.city}`
            : undefined
        }
      >
        {requestModalDriver && (
          <div className="space-y-4">
            <div className="p-3.5 rounded-2xl bg-[var(--bg)] border border-[var(--line)] flex items-center justify-between">
              <span className="text-xs font-semibold text-[var(--mut)]">
                {t('Estimated direct fare', 'Andazan kiraya')}
              </span>
              <strong className="font-heading font-extrabold text-lg text-[var(--ink)]">
                {formatPrice(
                  tripType === 0
                    ? requestModalDriver.city12Num
                    : tripType === 1
                    ? requestModalDriver.outNum
                    : requestModalDriver.monthlyNum
                )}
              </strong>
            </div>

            <div>
              <span className="block text-xs font-bold text-[var(--mut)] mb-1.5">
                {t('Duty start date', 'Duty shuru hone ki tareekh')}
              </span>
              <button
                type="button"
                onClick={() => setModalCalendarOpen(true)}
                className="w-full min-h-[48px] px-3.5 rounded-2xl bg-[var(--bg)] border border-[var(--line)] hover:border-[var(--a)] flex items-center justify-between text-sm font-heading font-bold text-[var(--ink)] cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-[var(--a)]" />
                  <span>
                    {requestDate
                      ? formatShortHumanDate(requestDate, lang)
                      : t('Pick date', 'Tareekh chunein')}
                  </span>
                </span>
                <span className="text-xs text-[var(--a)]">{t('Change', 'Badlein')}</span>
              </button>
            </div>

            <label className="block">
              <span className="block text-xs font-bold text-[var(--mut)] mb-1.5">
                {t('Pick-up address & duty notes', 'Pick-up pata aur tafseel')}
              </span>
              <textarea suppressHydrationWarning
                rows={2}
                value={requestNote}
                onChange={(e) => setRequestNote(e.target.value)}
                placeholder={t(
                  'e.g. Need driver at 9:00 AM in DHA Phase 6 for Toyota Corolla',
                  'Maslan subah 9 baje DHA Phase 6 mein Corolla ke liye driver chahiye'
                )}
                className="w-full p-3 rounded-2xl bg-[var(--bg)] border border-[var(--line)] focus:border-[var(--a)] text-sm text-[var(--ink)] outline-none resize-none"
              />
            </label>

            <div className="p-3.5 rounded-2xl bg-[var(--mint)]/70 border border-[var(--line)] space-y-1 text-xs">
              <div className="flex items-center gap-1.5 font-heading font-bold text-[var(--gd)]">
                <ShieldCheck className="w-4 h-4 text-[var(--a)] shrink-0" />
                <span>{t('Captain papers on file', 'Driver ke kagजात record par hain')}</span>
              </div>
              <p className="font-mono text-[11px] text-[var(--ink)]">
                CNIC: <strong>{maskPakistaniCnic(requestModalDriver.cnic)}</strong> · DL:{' '}
                <strong>{maskPakistaniLicense(requestModalDriver.licenseNumber)}</strong>
              </p>
              <p className="text-[11px] text-[var(--mut)] leading-relaxed">
                {t(
                  'Full papers unlock inside your Trips portal once the captain accepts your request.',
                  'Driver ke request accept karte hi mukammal CNIC aur licence aap ke Trips tab mein khul jayein ge.'
                )}
              </p>
            </div>

            <div className="flex flex-col gap-2 pt-1">
              <button
                type="button"
                onClick={() => handleConfirmRequest(requestModalDriver)}
                className="min-h-[48px] rounded-2xl bg-[var(--g)] hover:opacity-95 text-white font-heading font-bold text-sm flex items-center justify-center gap-2 transition cursor-pointer"
              >
                <WhatsAppIcon className="w-4 h-4 text-white" />
                <span>{t('Send request & open WhatsApp', 'Request bhejein aur WhatsApp kholein')}</span>
              </button>

              <button
                type="button"
                onClick={() => handleChatInInbox(requestModalDriver)}
                className="min-h-[46px] rounded-2xl border border-[var(--line)] bg-[var(--card)] hover:border-[var(--a)] text-[var(--ink)] font-heading font-bold text-xs flex items-center justify-center gap-2 transition cursor-pointer"
              >
                <MessageSquare className="w-4 h-4 text-[var(--a)]" />
                <span>{t('Chat in GoRido Inbox', 'GoRido Inbox mein baat karein')}</span>
              </button>
            </div>
          </div>
        )}
      </BottomSheetOrDialog>

      <RangeCalendarModal
        open={modalCalendarOpen}
        onClose={() => setModalCalendarOpen(false)}
        mode="single"
        startDate={requestDate}
        endDate=""
        title={t('Pick duty start date', 'Duty ki tareekh chunein')}
        onApply={(start) => setRequestDate(start)}
      />

      <AppFooter />
      <MobileNavBar />
    </div>
  );
}

export default function DriversPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[var(--bg)]" />}>
      <DriversDirectoryContent />
    </Suspense>
  );
}
