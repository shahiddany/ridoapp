'use client';

import React, { useState, useMemo, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { RangeCalendarModal } from '@/components/search/RangeCalendarModal';
import { useUiPreferences } from '@/app/context/UiPreferencesContext';
import { formatShortHumanDate } from '@/data/uiCopy';
import { AppHeader } from '@/components/AppHeader';
import { AppFooter } from '@/components/AppFooter';
import { MobileNavBar } from '@/components/MobileNavBar';
import {
  getDriverProfileBySlug,
  DriverProfileData,
  slugify,
} from '@/data/storefrontEngine';
import { recordLead, recordClickEvent } from '@/data/activityTracker';
import { getWhatsAppTargetUrl, startOrOpenConversation } from '@/data/chatEngine';
import { getActiveUser, isListingPaused } from '@/data/userAuth';
import {
  setPendingWishlist,
  consumeWishlistToast,
  saveWishlistItem,
  removeWishlistItem,
  isItemInWishlist,
  WishlistItem,
} from '@/data/wishlist';
import { useCountry } from '@/app/context/CountryContext';
import { WhatsAppIcon } from '@/components/WhatsAppIcon';
import { UnifiedMobileStickyBar, UnifiedPhotoGalleryViewer } from '@/components/UnifiedDetailKit';
import { BlueVerifiedBadge } from '@/components/BlueVerifiedBadge';
import {
  DetailPageSkeleton,
  primeInstantEntity,
  readInstantEntity,
} from '@/lib/instantTransitCache';
import {
  ShieldCheck,
  Phone,
  MessageSquare,
  Share2,
  Copy,
  Check,
  CheckCircle2,
  Calendar,
  Clock,
  MapPin,
  Car,
  Award,
  ChevronLeft,
  ChevronDown,
  AlertCircle,
  FileCheck,
  Lock,
  Heart,
  Send,
} from 'lucide-react';

function hydrateInstantDriverSnapshot(slug: string): (Partial<DriverProfileData> & { userId?: string; isVerifiedPartner?: boolean; isFeaturedDb?: boolean; isTopTrusted?: boolean; images?: string[] }) | null {
  if (!slug) return null;
  const snap = readInstantEntity<any>('driver', slug) || readInstantEntity<any>('driver', slugify(slug));
  if (!snap) return null;

  const nm = String(snap.name || snap.full_name || 'Chauffeur');
  const initials =
    snap.initials ||
    nm
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w: string) => w[0]?.toUpperCase() || '')
      .join('') ||
    'DR';
  const images =
    Array.isArray(snap.image_gallery) && snap.image_gallery.length > 0
      ? snap.image_gallery.map(String).filter(Boolean).slice(0, 5)
      : Array.isArray(snap.images) && snap.images.length > 0
      ? snap.images.map(String).filter(Boolean).slice(0, 5)
      : snap.image
      ? [String(snap.image)]
      : [];
  const langs = Array.isArray(snap.languages)
    ? snap.languages
    : Array.isArray(snap.langs)
    ? snap.langs
    : typeof snap.langs === 'string'
    ? snap.langs.split(',').map((s: string) => s.trim()).filter(Boolean)
    : ['Urdu', 'English'];
  const daily12 = Number(snap.daily_12h_rate_pkr || snap.dailyRate12h || snap.city12Num || 3000);
  const outRate = Number(snap.outstation_daily_rate_pkr || snap.outstationDailyRate || snap.outNum || 4000);
  const monthRate = Number(snap.monthly_rate_pkr || snap.monthlySalaryEstimate || snap.monthlyNum || daily12 * 18);
  const expNum = Number(snap.experience_years || snap.yearsExpNum || parseInt(String(snap.exp || '5'), 10) || 5);

  return {
    id: String(snap.id || slug),
    userId: snap.user_id || snap.userId ? String(snap.user_id || snap.userId) : undefined,
    slug: slugify(nm) || slug,
    name: nm,
    initials,
    tint: '#FFF1D6',
    phone: String(snap.driver_phone || snap.phone || ''),
    whatsapp: String(snap.whatsapp || snap.driver_phone || snap.phone || '').replace(/\D/g, ''),
    city: String(snap.city || 'Karachi'),
    avail:
      snap.duty_status === 'OFFLINE' || snap.avail === 'Offline'
        ? 'Offline'
        : snap.duty_status === 'BUSY' || snap.avail === 'Busy'
        ? 'Busy'
        : 'Available',
    exp: `${expNum} years experience`,
    yearsExpNum: expNum,
    langs,
    bio:
      snap.bio ||
      `${nm} is available for direct city and outstation chauffeur bookings in ${snap.city || 'Pakistan'}.`,
    dailyRate12h: daily12,
    outstationDailyRate: outRate,
    monthlySalaryEstimate: monthRate,
    tags: Array.isArray(snap.vehicle_expertise)
      ? snap.vehicle_expertise
      : Array.isArray(snap.tags)
      ? snap.tags
      : ['Sedan', 'SUV'],
    isSubscriptionActive: snap.isSubscriptionActive !== undefined ? Boolean(snap.isSubscriptionActive) : !snap.is_paused,
    subscriptionStatus: snap.is_paused ? 'EXPIRED' : 'ACTIVE',
    isVerifiedPartner: Boolean(snap.is_verified_partner ?? snap.isVerifiedPartner ?? snap.isVerified),
    isFeaturedDb: Boolean(snap.is_featured ?? snap.isFeaturedDb ?? snap.isFeatured),
    isTopTrusted: Boolean(snap.is_top_trusted ?? snap.isTopTrusted),
    images,
  };
}

export default function PublicDriverProfilePage() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { t, lang } = useUiPreferences();
  const slug = (params?.slug as string) || (params?.id as string) || '';
  const { country, formatPrice } = useCountry();
  const isPakistan = !country || country.code === 'PK';

  const baseDriver: DriverProfileData | null = useMemo(() => {
    return getDriverProfileBySlug(slug);
  }, [slug]);

  const [liveDriverOverride, setLiveDriverOverride] = useState<Partial<DriverProfileData> & { userId?: string; isVerifiedPartner?: boolean; isFeaturedDb?: boolean; isTopTrusted?: boolean; images?: string[] } | null>(null);
  const [driverLoading, setDriverLoading] = useState<boolean>(() => !getDriverProfileBySlug(slug));

  React.useLayoutEffect(() => {
    const snap = hydrateInstantDriverSnapshot(slug);
    if (snap) {
      setLiveDriverOverride(snap);
      setDriverLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    let cancelled = false;
    const snap = hydrateInstantDriverSnapshot(slug);
    if (snap) {
      setLiveDriverOverride(snap);
      setDriverLoading(false);
    } else if (!baseDriver) {
      setDriverLoading(true);
    }

    Promise.all([
      fetch(`/api/showroom?token=${encodeURIComponent(slug)}`, { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
      fetch('/api/drivers', { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
    ])
      .then(([srData, data]) => {
        if (cancelled) return;
        const sr = srData?.showroom;
        if (srData?.success && sr && sr.role === 'DRIVER') {
          const nm = String(sr.name || sr.ownerName || 'Chauffeur');
          const initials =
            nm
              .split(/\s+/)
              .filter(Boolean)
              .slice(0, 2)
              .map((w: string) => w[0]?.toUpperCase() || '')
              .join('') || 'DR';
          const dp = sr.driverProfile;
          const hydratedFromShowroom = {
            id: String(dp?.id || sr.id),
            userId: sr.id ? String(sr.id) : undefined,
            slug: String(sr.token || slug),
            secureToken: String(sr.token || slug),
            name: nm,
            initials,
            tint: '#FFF1D6',
            phone: String(sr.phone || ''),
            whatsapp: String(sr.whatsapp || ''),
            city: String(sr.city || 'Pakistan'),
            avail:
              dp?.dutyStatus === 'OFFLINE'
                ? 'Offline'
                : dp?.dutyStatus === 'BUSY'
                ? 'Busy'
                : 'Available',
            exp: `${dp?.experienceYears || 5} years experience`,
            yearsExpNum: Number(dp?.experienceYears || 5),
            langs: Array.isArray(dp?.languages) ? dp.languages : ['Urdu', 'English'],
            bio:
              dp?.bio ||
              sr.about ||
              `${nm} is available for direct city and outstation chauffeur bookings in ${sr.city || 'Pakistan'}.`,
            dailyRate12h: Number(dp?.daily12hRate || 3000),
            outstationDailyRate: Number(dp?.outstationDailyRate || 4000),
            monthlySalaryEstimate: Number(dp?.monthlyRate || 45000),
            licenceCategories: Array.isArray(dp?.licenseCategories)
              ? dp.licenseCategories
              : ['Car / Sedan', 'LTV'],
            tags: Array.isArray(dp?.vehicleExpertise) ? dp.vehicleExpertise : ['Sedan', 'SUV'],
            isSubscriptionActive: Boolean(sr.isSubscriptionActive),
            subscriptionStatus: sr.subscriptionStatus || 'UNSUBSCRIBED',
            isVerifiedPartner: Boolean(sr.verifiedBadge),
            isFeaturedDb: Boolean(dp?.isFeatured),
            isTopTrusted: Boolean(dp?.isTopTrusted),
            images: Array.isArray(dp?.imageGallery) ? dp.imageGallery.map(String).filter(Boolean).slice(0, 5) : [],
          };
          setLiveDriverOverride(hydratedFromShowroom as any);
          primeInstantEntity('driver', slug, hydratedFromShowroom);
          primeInstantEntity('driver', slugify(nm), hydratedFromShowroom);
          return;
        }

        if (!data?.success || !Array.isArray(data.drivers)) return;
        const norm = slugify(slug);
        const found = data.drivers.find(
          (d: any) =>
            String(d.id) === slug ||
            String(d.user_id) === slug ||
            slugify(String(d.name || d.full_name || '')) === norm
        );
        if (found) {
          const nm = String(found.name || found.full_name || 'Chauffeur');
          const initials =
            nm
              .split(/\s+/)
              .filter(Boolean)
              .slice(0, 2)
              .map((w: string) => w[0]?.toUpperCase() || '')
              .join('') || 'DR';
          const hydratedFromList = {
            id: String(found.id),
            userId: found.user_id ? String(found.user_id) : undefined,
            slug: slugify(nm),
            name: nm,
            initials,
            tint: '#FFF1D6',
            phone: String(found.driver_phone || ''),
            whatsapp: String(found.driver_phone || '').replace(/\D/g, ''),
            city: String(found.city || 'Karachi'),
            avail: found.duty_status === 'OFFLINE' ? 'Offline' : found.duty_status === 'BUSY' ? 'Busy' : 'Available',
            exp: `${found.experience_years || 5} years experience`,
            yearsExpNum: Number(found.experience_years || 5),
            langs: Array.isArray(found.languages) ? found.languages : ['Urdu', 'English'],
            bio: found.bio || `${nm} is available for direct city and outstation chauffeur bookings in ${found.city || 'Pakistan'}.`,
            dailyRate12h: Number(found.daily_12h_rate_pkr || 3000),
            outstationDailyRate: Number(found.outstation_daily_rate_pkr || 4000),
            monthlySalaryEstimate: Number(found.monthly_rate_pkr || 45000),
            tags: Array.isArray(found.vehicle_expertise) ? found.vehicle_expertise : ['Sedan', 'SUV'],
            isSubscriptionActive: !found.is_paused,
            subscriptionStatus: found.is_paused ? 'EXPIRED' : 'ACTIVE',
            isVerifiedPartner: Boolean(found.is_verified_partner),
            isFeaturedDb: Boolean(found.is_featured),
            isTopTrusted: Boolean(found.is_top_trusted),
            images: Array.isArray(found.image_gallery) ? found.image_gallery.map(String).filter(Boolean).slice(0, 5) : [],
          };
          setLiveDriverOverride(hydratedFromList as any);
          primeInstantEntity('driver', String(found.id), hydratedFromList);
          primeInstantEntity('driver', slugify(nm), hydratedFromList);
        }
      })
      .finally(() => {
        if (!cancelled) setDriverLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [slug]);

  const driver: (DriverProfileData & { isVerifiedPartner?: boolean; isFeaturedDb?: boolean; isTopTrusted?: boolean }) | null = useMemo(() => {
    if (liveDriverOverride && baseDriver) return { ...baseDriver, ...liveDriverOverride };
    if (liveDriverOverride) {
      return {
        licenceCategories: ['Car / Sedan', 'LTV'],
        licenceNumberMasked: 'PK-DL-*****',
        vehicleTypesCanDrive: ['Automatic Sedans', 'SUVs & 4x4'],
        servicesOffered: ['12-Hour City Duty', 'Outstation Touring', 'Monthly Dedicated'],
        workPreference: 'Direct Chauffeur Hire',
        driverOnlyService: true,
        policeVerified: false,
        joinedDate: 'Active Partner',
        secureToken: slug,
        ...(liveDriverOverride as any),
      };
    }
    return baseDriver;
  }, [baseDriver, liveDriverOverride, slug]);

  const [copiedLink, setCopiedLink] = useState(false);
  const [selectedDuty, setSelectedDuty] = useState<'city' | 'outstation' | 'monthly'>('city');
  const [startDate, setStartDate] = useState('');
  const [calendarOpen, setCalendarOpen] = useState(false);

  useEffect(() => {
    const today = new Date().toISOString().slice(0, 10);
    setStartDate(searchParams?.get('from') || today);
  }, [searchParams]);
  const [bookingSuccess, setBookingSuccess] = useState(false);
  const [phoneRevealed, setPhoneRevealed] = useState(false);
  const [licenceOpen, setLicenceOpen] = useState(false);
  const [fleetOpen, setFleetOpen] = useState(false);
  const [servicesOpen, setServicesOpen] = useState(false);
  const [isSaved, setIsSaved] = useState(false);

  const trackedViewIdRef = useRef<string | null>(null);
  useEffect(() => {
    if (!driver?.id || trackedViewIdRef.current === driver.id) return;
    trackedViewIdRef.current = driver.id;
    fetch('/api/track-click', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      keepalive: true,
      body: JSON.stringify({
        ctaType: 'VIEW',
        listingId: driver.id,
        listingTitle: driver.name,
        listerId: (driver as any).userId || '',
        listerPhone: driver.phone || '',
        listerName: driver.name,
        category: 'DRIVER_PROFILE',
        city: driver.city || 'Pakistan',
      }),
    }).catch(() => {});
  }, [driver?.id]);

  useEffect(() => {
    if (!driver) return;
    const syncSaved = () => {
      setIsSaved(isItemInWishlist(driver.id));
    };
    syncSaved();
    consumeWishlistToast();
    window.addEventListener('safarpk_saved_updated', syncSaved);
    window.addEventListener('safarpk_favorites_updated', syncSaved);
    window.addEventListener('safarpk_auth_state_changed', syncSaved);
    return () => {
      window.removeEventListener('safarpk_saved_updated', syncSaved);
      window.removeEventListener('safarpk_favorites_updated', syncSaved);
      window.removeEventListener('safarpk_auth_state_changed', syncSaved);
    };
  }, [driver]);

  const handleToggleSaveDriver = () => {
    if (!driver) return;
    const user = getActiveUser();
    const driverItem: WishlistItem = {
      id: driver.id,
      category: 'driver',
      title: `${driver.name} (Professional Captain)`,
      name: `${driver.name} (Professional Captain)`,
      specs: `${driver.exp} · ${driver.city}`,
      sub: `${driver.exp} · ${driver.city}`,
      city: driver.city,
      rate: formatPrice(driver.dailyRate12h) + ' / 12h',
      price: formatPrice(driver.dailyRate12h) + ' / 12h',
      image: Array.isArray((driver as any).images) && (driver as any).images[0] ? (driver as any).images[0] : undefined,
      href: `/driver/${driver.slug}`,
    };
    if (!user) {
      const currentUrl = typeof window !== 'undefined' ? (window.location.pathname + window.location.search) : `/driver/${driver.slug}`;
      setPendingWishlist(driverItem, currentUrl);
      window.location.href = `/login?returnUrl=${encodeURIComponent(currentUrl)}&pendingWishlist=1`;
      return;
    }

    if (isSaved) {
      removeWishlistItem(driver.id);
      setIsSaved(false);
    } else {
      saveWishlistItem(driverItem);
      setIsSaved(true);
    }
  };

  const scrollToBooking = () => {
    if (typeof window !== 'undefined') {
      const el = document.getElementById('driver-booking-section');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }
  };

  if (driverLoading && !driver) {
    return <DetailPageSkeleton withHeader={true} />;
  }

  if (!driver) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col justify-between font-sans">
        <AppHeader />
        <main className="max-w-xl mx-auto px-4 py-20 text-center space-y-4">
          <div className="w-16 h-16 rounded-full bg-slate-200 text-slate-600 flex items-center justify-center mx-auto text-2xl font-bold">
            👤
          </div>
          <h1 className="font-heading font-extrabold text-2xl text-slate-900">
            Driver Profile Not Found
          </h1>
          <p className="text-sm text-slate-600">
            The driver link you visited may have changed or the profile is private.
          </p>
          <Link
            href="/drivers"
            className="inline-block px-5 py-2.5 bg-gr-fill text-white rounded-xl font-bold text-xs"
          >
            Browse Available Drivers
          </Link>
        </main>
        <AppFooter />
        <MobileNavBar />
      </div>
    );
  }

  const isSubActive = driver.isSubscriptionActive && !isListingPaused(driver.id, driver.name);

  const currentProfileUrl =
    typeof window !== 'undefined'
      ? window.location.href
      : `https://rido.pk/driver/${driver.slug}`;

  const handleCopyShare = () => {
    try {
      navigator.clipboard.writeText(currentProfileUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {}
  };
  const handleCopyLink = handleCopyShare;

  const handleShareWhatsApp = () => {
    const text = encodeURIComponent(
      `Check out ${driver.name}'s ${isPakistan ? 'verified driver profile' : 'professional captain profile'} on GoRido! View rates, licence categories, and hire directly: ${currentProfileUrl}`
    );
    window.open(`https://wa.me/?text=${text}`, '_blank');
  };

  const handleCall = () => {
    setPhoneRevealed(true);
    const partnerUuid = (driver as any).userId;
    recordLead({
      providerId: partnerUuid,
      listingId: driver.id,
      listingTitle: driver.name,
      targetOwnerId: partnerUuid,
      targetOwnerName: driver.name,
      targetOwnerPhone: driver.phone,
      listerPhone: driver.phone,
      customerName: 'Direct Captain Caller',
      customerPhone: 'Phone Dial',
      customerCity: driver.city,
      type: 'DIRECT_CALL',
      serviceType: 'Hire a Driver',
      notes: `Direct call to captain ${driver.name}`,
    });
    if (phoneRevealed) {
      window.location.href = `tel:${(driver?.phone || '').replace(/[^0-9+]/g, '')}`;
    }
  };

  const currentRateDisplay =
    selectedDuty === 'city'
      ? formatPrice(driver.dailyRate12h) + ' (12h)'
      : selectedDuty === 'outstation'
      ? formatPrice(driver.outstationDailyRate) + ' /day'
      : formatPrice(driver.monthlySalaryEstimate) + ' /mo';

  const handleWhatsApp = () => {
    const partnerUuid = (driver as any).userId;
    recordLead({
      providerId: partnerUuid,
      listingId: driver.id,
      listingTitle: driver.name,
      targetOwnerId: partnerUuid,
      targetOwnerName: driver.name,
      targetOwnerPhone: driver.phone,
      listerPhone: driver.phone,
      customerName: 'Captain WhatsApp Inquirer',
      customerPhone: 'WhatsApp Chat',
      customerCity: driver.city,
      type: 'WHATSAPP',
      serviceType: 'Hire a Driver',
      notes: `WhatsApp hire request for driver ${driver.name} (${selectedDuty} duty)`,
    });

    const dutyLabel =
      selectedDuty === 'city'
        ? 'Daily City Duty (12 Hours)'
        : selectedDuty === 'outstation'
        ? 'Outstation Tour'
        : isPakistan
        ? 'Monthly Dedicated Driver / Captain'
        : 'Monthly Dedicated Captain';

    const text = `Assalam-o-Alaikum ${driver.name},\n\nI want to hire you as a ${isPakistan ? 'verified driver' : 'professional captain'} via GoRido:\n• Duty Type: ${dutyLabel}\n• Starting Date: ${startDate}\n• Estimated Rate: ${currentRateDisplay}\n\nPlease let me know if you are available and confirm your rate.`;
    const waUrl = getWhatsAppTargetUrl(driver?.whatsapp || driver?.phone || '', text);
    window.open(waUrl, '_blank');
  };

  const handleDirectChat = () => {
    if (!driver) return;
    const user = getActiveUser();
    if (!user) {
      const currentPath = typeof window !== 'undefined' ? window.location.pathname : `/driver/${slug}`;
      router.push(`/login?redirect=${encodeURIComponent(currentPath)}`);
      return;
    }

    // Self-view or self-drive-only lister/driver -> /inbox; eligible chauffeur-service partners & customers open direct chat!
    if (
      (user.role === 'LISTER' || user.role === 'DRIVER' || user.role === 'PROVIDER') &&
      (user.id === (driver as any).userId || user.id === driver.id)
    ) {
      router.push('/inbox');
      return;
    }

    // Logged-in Customer or Partner: directly open in-app chat with this driver
    recordClickEvent({
      clickType: 'CHAT_CLICK',
      targetId: driver.id,
      targetTitle: driver.name,
      targetCategory: 'DRIVER_PROFILE',
      targetOwnerId: (driver as any).userId,
      targetOwnerName: driver.name,
      targetOwnerPhone: driver.phone,
      city: driver.city,
    });

    const dutyLabel =
      selectedDuty === 'city'
        ? 'Daily City Duty (12 Hours)'
        : selectedDuty === 'outstation'
        ? 'Outstation Tour'
        : isPakistan
        ? 'Monthly Dedicated Driver / Captain'
        : 'Monthly Dedicated Captain';

    const convId = startOrOpenConversation({
      currentUser: user,
      partnerId: (driver as any).userId || driver.id,
      partnerName: driver.name,
      partnerRole: 'DRIVER',
      partnerPhone: driver.phone || driver.whatsapp || '+92 300 1234567',
      about: `Hire Captain ${driver.name} (${driver.city})`,
      bookingMetadata: {
        category: 'driver',
        customerName: user.name,
        customerPhone: user.phone,
        customerCity: user.city || driver.city,
        providerName: driver.name,
        providerManager: driver.name,
        providerPhone: driver.phone || driver.whatsapp || '+92 300 1234567',
        itemName: `${driver.name} (${dutyLabel})`,
        pickupDate: startDate,
        totalEstimate: currentRateDisplay,
        serviceMode: 'Professional Driver Duty',
        bookingRef: `DRV-${Math.floor(10000 + Math.random() * 90000)}`,
      },
      initialGreeting: `Assalam-o-Alaikum ${driver.name}! I am interested in hiring you as a ${isPakistan ? 'driver' : 'captain'} for ${dutyLabel} starting on ${startDate}. Estimated rate: ${currentRateDisplay}. Are you available?`,
    });

    router.push(`/inbox?conv=${convId}`);
  };

  const handleBookingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!driver) return;
    const user = getActiveUser();
    if (!user) {
      const currentPath = typeof window !== 'undefined' ? window.location.pathname : `/driver/${slug}`;
      router.push(`/login?redirect=${encodeURIComponent(currentPath)}`);
      return;
    }

    const rateAmount =
      selectedDuty === 'city'
        ? Number(driver.dailyRate12h || 2800)
        : selectedDuty === 'outstation'
        ? Number(driver.outstationDailyRate || 3800)
        : Number(driver.monthlySalaryEstimate || 45000);
    const startDt = startDate || new Date().toISOString().slice(0, 10);
    const endDtObj = new Date(startDt);
    if (selectedDuty === 'monthly') endDtObj.setDate(endDtObj.getDate() + 29);
    const endDt = endDtObj.toISOString().slice(0, 10);

    try {
      const res = await fetch('/api/bookings', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          driverId: (driver as any).userId,
          listerId: (driver as any).userId,
          listingId: driver.id,
          listingTitle: `Captain: ${driver.name}`,
          serviceType: 'HIRE_A_DRIVER',
          startDate: startDt,
          endDate: endDt,
          pickupLocation: user.city || driver.city,
          dropoffLocation: driver.city,
          totalAmountPkr: rateAmount,
          dutyType: selectedDuty === 'city' ? 'LOCAL_FULL_DAY' : selectedDuty === 'outstation' ? 'OUTSTATION_TOUR' : 'MONTHLY_DEDICATED',
          vehicleProvided: user.role === 'LISTER' || user.role === 'PROVIDER' ? `${user.businessName || user.name} Fleet Vehicle` : 'Customer Vehicle',
          specialRequests: `Hiring request for ${driver.name} starting ${startDt} (${selectedDuty} duty)${user.role === 'LISTER' || user.role === 'PROVIDER' ? ` — Requested by Partner: ${user.businessName || user.name} (${user.role})` : ''}`,
          metadata: {
            hiredByPartner: user.role === 'LISTER' || user.role === 'PROVIDER',
            partnerRole: user.role,
            partnerBusinessName: user.businessName || user.name,
            hireReason: `${selectedDuty} duty starting ${startDt}`,
          },
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => null);
        alert(err?.error || 'Could not submit driver hire request.');
        return;
      }
    } catch {
      alert('Network error while submitting driver hire request.');
      return;
    }

    recordLead({
      providerId: (driver as any).userId,
      listingId: driver.id,
      listingTitle: `Captain: ${driver.name}`,
      targetOwnerId: (driver as any).userId,
      targetOwnerName: driver.name,
      targetOwnerPhone: driver.phone,
      listerPhone: driver.phone,
      customerName: user.businessName || user.name || 'Captain Inquiry Lead',
      customerPhone: user.phone || 'Online Request',
      customerCity: driver.city,
      type: 'CHAUFFEUR_HIRE',
      serviceType: 'Hire a Driver',
      notes: `Hiring request for ${driver.name} starting ${startDt} (${selectedDuty})`,
    });
    setBookingSuccess(true);
  };

  return (
    <div className="min-h-screen bg-[var(--bg)] font-sans text-[var(--ink)] flex flex-col justify-between">
      <AppHeader />

      <main className="flex-1 max-w-[1240px] w-full mx-auto px-4 sm:px-8 py-4 sm:py-6 md:py-10 flex flex-col gap-4 sm:gap-6 pb-24 lg:pb-16">
        {/* Paused Profile Notice */}
        {isListingPaused(driver.id, driver.phone) && (
          <div className="p-4 bg-amber-50 border-2 border-amber-300 rounded-2xl flex items-center gap-3 text-amber-900 text-xs font-semibold shadow-xs">
            <span className="text-xl">⏸️</span>
            <div>
              <span className="font-bold block text-sm">Captain Profile Currently Paused / Inactive</span>
              This captain profile is currently paused from public marketplace reservations.
            </div>
          </div>
        )}
        {/* Mobile Quick Back Bar (Native Mobile App Top Bar) */}
        <div className="flex items-center justify-between gap-2 md:hidden pb-1">
          <button
            type="button"
            onClick={() => {
              if (typeof window !== 'undefined' && window.history.length > 1) {
                router.back();
              } else {
                router.push('/drivers');
              }
            }}
            className="w-10 h-10 rounded-2xl flex items-center justify-center bg-slate-100 hover:bg-slate-200 active:scale-95 text-slate-800 transition cursor-pointer shrink-0 shadow-2xs border border-slate-200/80"
            aria-label="Back to drivers or home"
          >
            <ChevronLeft className="w-5 h-5 text-slate-800 stroke-[2.5]" />
          </button>

          <div className="flex-1 min-w-0 text-center px-1">
            <span className="font-heading font-black text-sm text-[#101828] truncate block">
              {driver?.name || 'Driver Profile'}
            </span>
            <span className="text-[10px] text-emerald-700 font-bold block truncate">
              {driver?.city} · Professional Captain
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleCopyShare}
              className="w-10 h-10 rounded-2xl border border-slate-200/80 bg-white text-slate-700 flex items-center justify-center hover:bg-slate-50 transition active:scale-95 shadow-2xs"
              aria-label="Share driver"
            >
              {copiedLink ? <Check className="w-4 h-4 text-emerald-600 stroke-[2.5]" /> : <Share2 className="w-4 h-4 text-slate-700" />}
            </button>

            <button
              type="button"
              onClick={handleToggleSaveDriver}
              className={`w-10 h-10 rounded-2xl border flex items-center justify-center transition active:scale-95 shadow-2xs ${
                isSaved
                  ? 'border-rose-200 bg-rose-50 text-rose-700'
                  : 'border-slate-200/80 bg-white text-slate-700 hover:bg-slate-50'
              }`}
              aria-label={isSaved ? 'Remove from wishlist' : 'Save to wishlist'}
            >
              <Heart className={`w-4 h-4 ${isSaved ? 'text-rose-600 fill-rose-600' : 'text-slate-700'}`} />
            </button>
          </div>
        </div>

        {/* Navigation Breadcrumb */}
        <div className="hidden md:flex items-center justify-between flex-wrap gap-2 text-sm text-[#667085]">
          <nav aria-label="Breadcrumb" className="flex items-center gap-2">
            <Link href="/" className="hover:text-[#101828]">
              Home
            </Link>
            <span>/</span>
            <Link href="/drivers" className="hover:text-[#101828]">
              Hire a Driver
            </Link>
            <span>/</span>
            <span className="text-[#101828] font-semibold">{driver.name}</span>
          </nav>

          {/* Share profile buttons */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopyLink}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50 transition cursor-pointer shadow-2xs"
            >
              {copiedLink ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-slate-500" />
                  <span>Copy Link</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleShareWhatsApp}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-emerald-300 bg-emerald-50 text-emerald-800 text-xs font-bold hover:bg-emerald-100 transition cursor-pointer shadow-2xs"
            >
              <Share2 className="w-3.5 h-3.5 text-emerald-600" />
              <span>Share</span>
            </button>

            <button
              type="button"
              onClick={handleToggleSaveDriver}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition cursor-pointer shadow-2xs ${
                isSaved
                  ? 'border-rose-200 bg-rose-50 text-rose-700'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
              aria-label={isSaved ? 'Remove from wishlist' : 'Save to wishlist'}
            >
              <Heart className={`w-3.5 h-3.5 ${isSaved ? 'text-rose-600 fill-rose-600' : 'text-slate-500'}`} />
              <span>{isSaved ? 'Saved' : 'Save'}</span>
            </button>
          </div>
        </div>

        {/* Inactive Captain Subscription Alert */}
        {!isSubActive && (
          <div className="p-5 sm:p-6 bg-amber-50 border-2 border-amber-400 rounded-3xl flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-sm animate-in fade-in">
            <div className="space-y-1.5 min-w-0">
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-black bg-amber-200 text-amber-900 uppercase tracking-wider">
                  ⚠️ Profile Offline · Renewal Due
                </span>
                <span className="text-xs text-amber-800 font-bold">Driver Subscription Inactive</span>
              </div>
              <p className="text-xs sm:text-sm text-amber-950 leading-relaxed">
                <strong>For Passengers:</strong> This captain profile is temporarily offline due to subscription renewal. Please browse alternative verified drivers in {driver.city}.
              </p>
              <p className="text-xs text-amber-800">
                <strong>For Driver / Captain:</strong> Sign in to your dashboard to renew your subscription and reactivate your public profile.
              </p>
            </div>
            <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
              <Link
                href="/login?returnUrl=/subscription"
                className="h-10 px-4 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-black text-xs transition flex items-center justify-center gap-1.5 shadow-sm"
              >
                Driver Sign In to Renew
              </Link>
              <a
                href={`https://wa.me/923001234567?text=${encodeURIComponent(`Assalam-o-Alaikum Admin, I am driver ${driver.name} (${driver.id}) and need help with subscription renewal.`)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="h-10 px-3.5 rounded-xl border border-amber-400 bg-white hover:bg-amber-100 text-amber-900 font-bold text-xs transition flex items-center justify-center gap-1.5 shadow-2xs"
              >
                <WhatsAppIcon className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                <span>Admin Support</span>
              </a>
              <Link
                href="/drivers"
                className="h-10 px-3.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 font-bold text-xs transition flex items-center justify-center gap-1.5 shadow-2xs"
              >
                Browse Drivers
              </Link>
            </div>
          </div>
        )}

        {/* Uploaded Captain & Duty Vehicle Photo Gallery (1 to 5 Photos) */}
        <UnifiedPhotoGalleryViewer
          images={(driver as any).images}
          title={`${driver.name} — Captain & Duty Vehicle`}
        />

        {/* Driver Profile Header Card */}
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/90 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="flex items-center gap-5">
            <div
              className="relative w-20 h-20 sm:w-24 sm:h-24 rounded-full flex items-center justify-center font-heading font-black text-2xl sm:text-3xl text-slate-900 shrink-0 shadow-inner"
              style={{ backgroundColor: driver.tint }}
            >
              {driver.initials}
              <span
                className={`absolute right-1 bottom-1 w-5 h-5 rounded-full border-2 border-white ${
                  driver.avail === 'Available'
                    ? 'bg-emerald-500'
                    : driver.avail === 'Busy'
                    ? 'bg-amber-500'
                    : 'bg-slate-400'
                }`}
                title={driver.avail}
              />
            </div>

            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="font-heading font-black text-lg sm:text-2xl md:text-3xl text-slate-900 tracking-tight leading-tight">
                  {driver.name}
                </h1>
                {driver.isTopTrusted && (
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-black uppercase bg-slate-950 text-amber-300 border border-amber-400/70">
                    👑 #1 Top Trusted
                  </span>
                )}
                {driver.isFeaturedDb && (
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-black uppercase bg-gradient-to-r from-amber-500 to-orange-600 text-white">
                    ★ Featured
                  </span>
                )}
                <BlueVerifiedBadge verified={Boolean(driver.isVerifiedPartner)} showText />
              </div>

              <p className="text-sm text-slate-600 flex items-center gap-2 flex-wrap">
                <span className="font-semibold text-slate-900">{driver.exp}</span>
                <span>·</span>
                <span className="flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-slate-400" />
                  {driver.city}
                </span>
                <span>·</span>
                <span
                  className={`font-bold ${
                    driver.avail === 'Available' ? 'text-emerald-700' : 'text-amber-700'
                  }`}
                >
                  ● {driver.avail}
                </span>
              </p>

              <p className="text-xs text-slate-500 pt-0.5">
                Speaks: <span className="font-medium text-slate-700">{(driver.langs || []).join(', ')}</span> · {driver.joinedDate}
              </p>
            </div>
          </div>

          {/* Quick Direct Actions on Header */}
          <div className="flex items-center gap-2 w-full md:w-auto">
            {!isSubActive ? (
              <span className="px-4 py-2 rounded-xl bg-amber-100 text-amber-900 text-xs font-bold border border-amber-300">
                ⚠️ Renewal Pending · Direct Contact Offline
              </span>
            ) : (
              <>
            {/* Priority 1: Book & Chat in App */}
            <button
              type="button"
              onClick={handleDirectChat}
              className="flex-1 md:flex-initial h-11 px-5 rounded-xl bg-gr-fill hover:bg-gr-fill-hover text-white text-xs font-extrabold flex items-center justify-center gap-1.5 transition shadow-sm active:scale-[0.99] cursor-pointer"
            >
              <MessageSquare className="w-4 h-4 text-emerald-200 shrink-0" />
              <span>Book &amp; Chat</span>
            </button>

            {/* Secondary: WhatsApp & Call */}
            <button
              type="button"
              onClick={handleWhatsApp}
              className="flex-1 md:flex-initial h-11 px-4 rounded-xl bg-[#25D366]/15 hover:bg-[#25D366]/25 border border-[#25D366]/40 text-[#075E54] text-xs font-bold flex items-center justify-center gap-1.5 transition active:scale-[0.99] cursor-pointer"
            >
              <WhatsAppIcon className="w-4 h-4 text-[#25D366] shrink-0" />
              <span>WhatsApp</span>
            </button>

            <button
              type="button"
              onClick={handleCall}
              className="flex-1 md:flex-initial h-11 px-4 rounded-xl border border-purple-200 bg-purple-50 hover:bg-purple-100 text-purple-900 text-xs font-bold flex items-center justify-center gap-1.5 transition shadow-2xs cursor-pointer active:scale-95"
              title={phoneRevealed ? `Call: ${driver.phone}` : 'Click to show phone number'}
            >
              <Phone className="w-3.5 h-3.5 text-purple-600" />
              <span>
                {phoneRevealed ? (
                  <>Call: <strong className="font-mono">{driver.phone}</strong></>
                ) : (
                  'Show Number'
                )}
              </span>
            </button>
              </>
            )}
          </div>
        </div>

        {/* Quick Mobile Action Bar: Hire Driver & In-App Chat */}
        <div className="lg:hidden flex items-center gap-2 p-3 rounded-2xl bg-blue-50/80 border border-blue-200 shadow-2xs">
          <button
            type="button"
            onClick={scrollToBooking}
            className="flex-1 h-11 px-4 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-heading font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-sm transition active:scale-[0.99] cursor-pointer"
          >
            <Calendar className="w-4 h-4 text-blue-200 shrink-0" />
            <span>Hire Driver</span>
          </button>
          <button
            type="button"
            onClick={handleDirectChat}
            className="h-11 px-4 bg-white hover:bg-slate-50 text-blue-900 border border-blue-300 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 shadow-2xs transition active:scale-[0.99] cursor-pointer shrink-0"
            title="Chat directly on GoRido"
          >
            <MessageSquare className="w-4 h-4 text-blue-600 fill-blue-100 shrink-0" />
            <span>Chat</span>
          </button>
        </div>

        {/* 2-Column Main Content */}
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_380px] gap-8 items-start pt-2">
          {/* Left Column: Driver Credentials, Experience & Vehicles */}
          <div className="space-y-4">
            {/* Bio / Summary */}
            <div className="p-5 sm:p-6 bg-white rounded-2xl sm:rounded-3xl border border-slate-200/90 shadow-sm space-y-3">
              <h2 className="font-heading font-bold text-base sm:text-lg text-slate-900">
                About {driver.name}
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{driver.bio}</p>

              <div className="flex items-center gap-1.5 flex-wrap pt-1">
                {driver.tags.map((t) => (
                  <span
                    key={t}
                    className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-700"
                  >
                    {t}
                  </span>
                ))}
              </div>
            </div>

            {/* Driving Licence & Certification Categories (Mobile Accordion) */}
            <div className="rounded-2xl border border-slate-200 bg-white shadow-2xs overflow-hidden transition">
              <button
                type="button"
                onClick={() => setLicenceOpen((prev) => !prev)}
                className="w-full p-4 sm:p-5 flex items-center justify-between gap-3 text-left hover:bg-slate-50/80 transition cursor-pointer"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="font-heading font-extrabold text-sm sm:text-base text-slate-900 flex items-center gap-2">
                      <FileCheck className="w-4 h-4 text-emerald-600" />
                      <span>Licence & Driving Categories</span>
                    </h2>
                    <span className="text-[10px] font-mono font-bold text-slate-600 bg-slate-100 px-2 py-0.5 rounded">
                      {driver.licenceNumberMasked}
                    </span>
                  </div>
                  {/* Summary preview */}
                  <div className="flex items-center gap-1.5 flex-wrap pt-1.5 text-[11px] text-slate-600 font-medium">
                    {driver.licenceCategories.slice(0, 3).map((c, i) => (
                      <span key={i} className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-slate-200/60">
                        {c}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0 text-slate-400">
                  <span className="text-[11px] font-bold hidden sm:inline text-slate-500">
                    {licenceOpen ? 'Collapse' : 'View all'}
                  </span>
                  <div className={`p-1.5 rounded-lg bg-slate-100 text-slate-600 transition-transform duration-200 ${licenceOpen ? 'rotate-180' : ''}`}>
                    <ChevronDown className="w-4 h-4" />
                  </div>
                </div>
              </button>

              {licenceOpen && (
                <div className="p-4 sm:p-5 pt-0 border-t border-slate-100 space-y-3 animate-in fade-in">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {driver.licenceCategories.map((cat) => (
                      <div
                        key={cat}
                        className="p-3 rounded-xl border border-slate-200/80 bg-slate-50 flex items-center gap-2 text-xs font-bold text-slate-900"
                      >
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span>{cat}</span>
                      </div>
                    ))}
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-100/70 text-[11px] text-slate-600 flex items-center gap-2">
                    <Lock className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                    <span>
                      Original CNIC and licence cards are physically verified upon duty start.
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* Vehicle Types Can Drive (Mobile Accordion) */}
            <div className="rounded-2xl border border-slate-200 bg-white shadow-2xs overflow-hidden transition">
              <button
                type="button"
                onClick={() => setFleetOpen((prev) => !prev)}
                className="w-full p-4 sm:p-5 flex items-center justify-between gap-3 text-left hover:bg-slate-50/80 transition cursor-pointer"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="font-heading font-extrabold text-sm sm:text-base text-slate-900 flex items-center gap-2">
                      <Car className="w-4 h-4 text-blue-600" />
                      <span>Vehicle Fleet Experience</span>
                    </h2>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-blue-50 text-blue-800 border border-blue-200">
                      {driver.vehicleTypesCanDrive.length} Types
                    </span>
                  </div>
                  {/* Summary preview */}
                  <div className="flex items-center gap-1.5 flex-wrap pt-1.5 text-[11px] text-slate-600">
                    {driver.vehicleTypesCanDrive.slice(0, 3).map((v, i) => (
                      <span key={i} className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-slate-200/60 truncate max-w-[130px]">
                        {v}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0 text-slate-400">
                  <span className="text-[11px] font-bold hidden sm:inline text-slate-500">
                    {fleetOpen ? 'Collapse' : 'View all'}
                  </span>
                  <div className={`p-1.5 rounded-lg bg-slate-100 text-slate-600 transition-transform duration-200 ${fleetOpen ? 'rotate-180' : ''}`}>
                    <ChevronDown className="w-4 h-4" />
                  </div>
                </div>
              </button>

              {fleetOpen && (
                <div className="p-4 sm:p-5 pt-0 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs font-medium text-slate-700 animate-in fade-in">
                  {driver.vehicleTypesCanDrive.map((v) => (
                    <div
                      key={v}
                      className="p-2.5 rounded-xl border border-slate-100 bg-slate-50/60 flex items-center gap-2"
                    >
                      <span className="w-2 h-2 rounded-full bg-blue-600" />
                      <span>{v}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Services Offered (Mobile Accordion) */}
            <div className="rounded-2xl border border-slate-200 bg-white shadow-2xs overflow-hidden transition">
              <button
                type="button"
                onClick={() => setServicesOpen((prev) => !prev)}
                className="w-full p-4 sm:p-5 flex items-center justify-between gap-3 text-left hover:bg-slate-50/80 transition cursor-pointer"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="font-heading font-extrabold text-sm sm:text-base text-slate-900 flex items-center gap-2">
                      <Award className="w-4 h-4 text-emerald-600" />
                      <span>Services Offered</span>
                    </h2>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200">
                      Standard Coverage
                    </span>
                  </div>
                  {/* Summary preview */}
                  <div className="flex items-center gap-1.5 flex-wrap pt-1.5 text-[11px] text-slate-600">
                    {driver.servicesOffered.slice(0, 2).map((s, i) => (
                      <span key={i} className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-slate-200/60 truncate max-w-[150px]">
                        ✓ {s}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0 text-slate-400">
                  <span className="text-[11px] font-bold hidden sm:inline text-slate-500">
                    {servicesOpen ? 'Collapse' : 'View all'}
                  </span>
                  <div className={`p-1.5 rounded-lg bg-slate-100 text-slate-600 transition-transform duration-200 ${servicesOpen ? 'rotate-180' : ''}`}>
                    <ChevronDown className="w-4 h-4" />
                  </div>
                </div>
              </button>

              {servicesOpen && (
                <div className="p-4 sm:p-5 pt-0 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs font-semibold text-slate-800 animate-in fade-in">
                  {driver.servicesOffered.map((srv) => (
                    <div
                      key={srv}
                      className="p-3 rounded-xl border border-slate-200 bg-white flex items-center gap-2 shadow-2xs"
                    >
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      <span>{srv}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Rates Matrix & Hire Inquiry */}
          <aside id="driver-booking-section" className="relative lg:sticky lg:top-24 border border-slate-200/90 rounded-3xl p-5 sm:p-6 bg-white shadow-lg space-y-5 scroll-mt-24 mb-4">
            {!isSubActive ? (
              <div className="space-y-4 py-2 text-center">
                <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-950 flex items-start gap-3 text-left">
                  <span className="text-xl">⚠️</span>
                  <div className="text-xs space-y-1">
                    <strong className="block font-heading font-extrabold text-sm text-amber-900">
                      Captain Currently Offline
                    </strong>
                    <p className="text-amber-800 leading-relaxed">
                      Direct booking is temporarily paused because this driver's subscription plan is awaiting renewal.
                    </p>
                  </div>
                </div>

                <div className="space-y-2 pt-1">
                  <Link
                    href="/drivers"
                    className="w-full h-11 rounded-xl bg-gr-fill hover:bg-gr-fill-hover text-white font-heading font-extrabold text-xs flex items-center justify-center gap-2 transition shadow cursor-pointer"
                  >
                    Browse Active Chauffeurs
                  </Link>
                  <Link
                    href="/login?returnUrl=/subscription"
                    className="w-full h-10 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-950 font-bold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
                  >
                    Driver Sign In to Renew
                  </Link>
                </div>
              </div>
            ) : (
              <>
            <h3 className="font-heading font-bold text-base text-slate-900">
              Standard Rates Matrix
            </h3>

            {/* Duty selector tabs */}
            <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-xl">
              <button
                type="button"
                onClick={() => setSelectedDuty('city')}
                className={`h-8 rounded-lg text-[11px] font-bold transition cursor-pointer flex items-center justify-center ${
                  selectedDuty === 'city'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                City 12h
              </button>
              <button
                type="button"
                onClick={() => setSelectedDuty('outstation')}
                className={`h-8 rounded-lg text-[11px] font-bold transition cursor-pointer flex items-center justify-center ${
                  selectedDuty === 'outstation'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Outstation
              </button>
              <button
                type="button"
                onClick={() => setSelectedDuty('monthly')}
                className={`h-8 rounded-lg text-[11px] font-bold transition cursor-pointer flex items-center justify-center ${
                  selectedDuty === 'monthly'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Monthly
              </button>
            </div>

            {/* Rate Display */}
            <div className="p-4 rounded-2xl bg-emerald-50/60 border border-emerald-200/80 text-center space-y-1">
              <span className="text-[10px] font-bold tracking-wider text-emerald-800 uppercase">
                {selectedDuty === 'city'
                  ? 'Daily City Duty (12 Hours)'
                  : selectedDuty === 'outstation'
                  ? 'Outstation Tour (Per Day)'
                  : 'Monthly Full-Time Salary'}
              </span>
              <div className="font-heading font-black text-3xl text-emerald-950">
                {selectedDuty === 'city'
                  ? formatPrice(driver.dailyRate12h)
                  : selectedDuty === 'outstation'
                  ? formatPrice(driver.outstationDailyRate)
                  : formatPrice(driver.monthlySalaryEstimate)}
              </div>
              <p className="text-[11px] text-emerald-700">
                {selectedDuty === 'city'
                  ? 'Local city driving in your car'
                  : selectedDuty === 'outstation'
                  ? 'Excludes food/lodging allowances if overnight'
                  : 'Based on 6 days a week schedule'}
              </p>
            </div>

            {/* Step-wise Priority Booking & Contact Buttons:
                1) Primary: Book & Chat with Driver
                2) Secondary: WhatsApp & Call */}
            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={handleDirectChat}
                className="w-full h-11 rounded-xl bg-gr-fill hover:bg-gr-fill-hover text-white font-heading font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 transition cursor-pointer shadow-sm active:scale-[0.99]"
              >
                <MessageSquare className="w-4 h-4 text-emerald-200 shrink-0" />
                <span>Book &amp; Chat with {isPakistan ? 'Driver' : 'Captain'}</span>
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleWhatsApp}
                  className="h-10 rounded-xl bg-[#25D366]/15 hover:bg-[#25D366]/25 border border-[#25D366]/40 text-[#075E54] font-bold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer active:scale-[0.99]"
                >
                  <WhatsAppIcon className="w-4 h-4 text-[#25D366] shrink-0" />
                  <span>WhatsApp</span>
                </button>

                <button
                  type="button"
                  onClick={handleCall}
                  className="h-10 rounded-xl border border-purple-200 bg-purple-50/70 hover:bg-purple-100 text-purple-900 font-bold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer active:scale-[0.99]"
                  title={phoneRevealed ? `Call driver directly: ${driver.phone}` : 'Click to show phone number'}
                >
                  <Phone className="w-3.5 h-3.5 text-purple-600 shrink-0" />
                  <span className="truncate">{phoneRevealed ? driver.phone : 'Call Driver'}</span>
                </button>
              </div>
            </div>

            {/* Inquiry Form */}
            {bookingSuccess ? (
              <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-center space-y-2">
                <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto" />
                <h4 className="font-heading font-bold text-sm text-emerald-900">
                  Hiring Request Sent!
                </h4>
                <p className="text-xs text-emerald-700">
                  {driver.name} has received your inquiry and will contact you directly.
                </p>
              </div>
            ) : (
              <form suppressHydrationWarning onSubmit={handleBookingSubmit} className="space-y-3 pt-2 border-t border-slate-100">
                <span className="text-xs font-bold text-slate-700 block">
                  Or Send Hire Request
                </span>

                <div className="space-y-1">
                  <span className="text-[11px] font-semibold text-[var(--mut)] block">
                    {t('Duty start date', 'Duty shuru hone ki tareekh')}
                  </span>
                  <button
                    type="button"
                    onClick={() => setCalendarOpen(true)}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-[var(--line)] bg-[var(--bg)] hover:border-[var(--a)] flex items-center justify-between text-xs font-heading font-bold text-[var(--ink)] cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <Calendar className="w-3.5 h-3.5 text-[var(--a)]" />
                      <span>
                        {startDate ? formatShortHumanDate(startDate, lang) : t('Pick date', 'Tareekh')}
                      </span>
                    </span>
                    <span className="text-[var(--a)]">{t('Change', 'Badlein')}</span>
                  </button>
                </div>

                <button
                  type="submit"
                  className="w-full h-11 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs sm:text-sm transition cursor-pointer shadow-md active:scale-[0.99] flex items-center justify-center gap-2"
                >
                  <Send className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Send Inquiry to {(driver?.name || 'Driver').split(' ')[0]}</span>
                </button>
                <p className="text-[11px] text-slate-500 text-center font-medium pt-1">
                  Direct captain booking · No advance deposit required
                </p>
              </form>
            )}
            </>
            )}
          </aside>
        </div>
      </main>

      {/* Mobile App Sticky Action Bar (Direct, Elevated, Never Hidden Behind Menu) */}
      {!isSubActive ? (
        <div className="lg:hidden fixed bottom-0 left-0 right-0 p-3 bg-amber-50/95 backdrop-blur-md border-t-2 border-amber-300 shadow-2xl flex items-center justify-between z-50">
          <div className="min-w-0 pr-2">
            <span className="text-xs font-black text-amber-900 block truncate">Profile Offline</span>
            <span className="text-[10px] text-amber-700 block truncate">Driver renewal pending</span>
          </div>
          <Link
            href="/drivers"
            className="h-10 px-4 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-extrabold text-xs flex items-center gap-1 shadow-md"
          >
            Browse Drivers
          </Link>
        </div>
      ) : (
        <UnifiedMobileStickyBar
          priceText={formatPrice(selectedDuty === 'monthly' ? (driver?.monthlySalaryEstimate || 45000) : selectedDuty === 'outstation' ? (driver?.outstationDailyRate || 3500) : (driver?.dailyRate12h || 2500))}
          unitText={selectedDuty === 'monthly' ? '/mo' : '/day'}
          subText={`${driver?.name} · ${driver?.city}`}
          onCall={handleCall}
          onChat={handleDirectChat}
          onWhatsApp={handleWhatsApp}
          onBook={handleDirectChat}
          bookLabel="Book"
          phoneTitle={phoneRevealed ? (driver?.phone || 'Available') : 'Show Number'}
        />
      )}

      <RangeCalendarModal
        open={calendarOpen}
        onClose={() => setCalendarOpen(false)}
        mode="single"
        startDate={startDate}
        endDate=""
        title={t('Pick duty start date', 'Duty ki tareekh chunein')}
        onApply={(d) => setStartDate(d)}
      />

      <div className="hidden md:block">
        <AppFooter />
      </div>
    </div>
  );
}

