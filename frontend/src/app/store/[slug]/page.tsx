'use client';

import React, { useState, useMemo, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { AppHeader } from '@/components/AppHeader';
import { AppFooter } from '@/components/AppFooter';
import { MobileNavBar } from '@/components/MobileNavBar';
import {
  getStoreDataBySlug,
  StoreData,
  slugify,
} from '@/data/storefrontEngine';
import { recordClickEvent, recordLead } from '@/data/activityTracker';
import { getWhatsAppTargetUrl } from '@/data/chatEngine';
import { useCountry } from '@/app/context/CountryContext';
import { WhatsAppIcon } from '@/components/WhatsAppIcon';
import { BlueVerifiedBadge } from '@/components/BlueVerifiedBadge';
import {
  MapPin,
  Phone,
  MessageSquare,
  Share2,
  Copy,
  Check,
  CheckCircle2,
  Calendar,
  Car,
  Truck,
  Bus,
  ArrowRight,
  ChevronLeft,
  ExternalLink,
  ShieldCheck,
  Star,
  Users,
  AlertTriangle,
  Clock,
  Lock,
} from 'lucide-react';
import { resolveFallbackVehicleWebp } from '@/components/ui/VehicleShowcaseVisual';
import { getActiveUser } from '@/data/userAuth';
import { primeInstantEntities } from '@/lib/instantTransitCache';

export default function StorefrontPage() {
  const params = useParams();
  const router = useRouter();
  const slug = (params?.slug as string) || '';
  const { formatPrice } = useCountry();

  const baseStore: StoreData | null = useMemo(() => {
    return getStoreDataBySlug(slug);
  }, [slug]);

  const [showroomLoading, setShowroomLoading] = useState(true);
  const [liveShowroom, setLiveShowroom] = useState<StoreData | null>(null);

  useEffect(() => {
    let cancelled = false;
    setShowroomLoading(true);
    fetch(`/api/showroom?token=${encodeURIComponent(slug)}`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (cancelled) return;
        const sr = data?.showroom;
        if (data?.success && sr) {
          const primaryService =
            sr.role === 'PROVIDER'
              ? sr.providerSubtype === 'COMMERCIAL_CARGO'
                ? 'HOME_SHIFTING'
                : sr.providerSubtype === 'CITY_TO_CITY'
                ? 'CITY_TO_CITY'
                : 'PICK_AND_DROP'
              : 'RENT_A_CAR';
          const hydratedStore: StoreData = {
            id: sr.id,
            slug: sr.token || slug,
            name: sr.name,
            ownerName: sr.ownerName,
            phone: sr.phone || '',
            whatsapp: sr.whatsapp || '',
            city: sr.city || 'Pakistan',
            address: sr.address,
            about: sr.about,
            logoText: String(sr.name || 'RD').slice(0, 2).toUpperCase(),
            tint: '#0B6B4F',
            bannerImage:
              sr.cars?.[0]?.image ||
              sr.rides?.[0]?.image ||
              sr.shuttles?.[0]?.image ||
              sr.movers?.[0]?.image ||
              sr.driverProfile?.imageGallery?.[0] ||
              '',
            memberSince: sr.memberSince || '2025',
            verifiedBadge: Boolean(sr.verifiedBadge),
            primaryService,
            approvedServices:
              Array.isArray(sr.approvedServices) && sr.approvedServices.length > 0
                ? sr.approvedServices
                : [primaryService],
            listings: {
              cars: Array.isArray(sr.cars) ? sr.cars : [],
              rides: Array.isArray(sr.rides) ? sr.rides : [],
              shuttles: Array.isArray(sr.shuttles) ? sr.shuttles : [],
              movers: Array.isArray(sr.movers) ? sr.movers : [],
            },
            cars: Array.isArray(sr.cars) ? sr.cars : [],
            rides: Array.isArray(sr.rides) ? sr.rides : [],
            shuttles: Array.isArray(sr.shuttles) ? sr.shuttles : [],
            movers: Array.isArray(sr.movers) ? sr.movers : [],
            totalListingsCount: Number(sr.totalListingsCount || 0),
            isSubscriptionActive: Boolean(sr.isSubscriptionActive),
            subscriptionStatus: sr.subscriptionStatus || 'UNSUBSCRIBED',
            secureToken: sr.token || slug,
            secureStoreUrl: `/store/${sr.token || slug}`,
          };
          setLiveShowroom(hydratedStore);
          if (Array.isArray(sr.cars)) primeInstantEntities('car', sr.cars);
          if (Array.isArray(sr.rides)) primeInstantEntities('intercity', sr.rides);
          if (Array.isArray(sr.shuttles)) primeInstantEntities('shuttle', sr.shuttles);
          if (Array.isArray(sr.movers)) primeInstantEntities('mover', sr.movers);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setShowroomLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [slug]);

  const store: StoreData | null = useMemo(() => {
    return liveShowroom || baseStore;
  }, [liveShowroom, baseStore]);

  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedTokenLink, setCopiedTokenLink] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [headerPhoneRevealed, setHeaderPhoneRevealed] = useState(false);
  const [revealedPhones, setRevealedPhones] = useState<Record<string, boolean>>({});

  const trackedViewIdRef = useRef<string | null>(null);
  useEffect(() => {
    if (!store?.id || trackedViewIdRef.current === store.id) return;
    trackedViewIdRef.current = store.id;
    fetch('/api/track-click', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      keepalive: true,
      body: JSON.stringify({
        ctaType: 'VIEW',
        listingId: store.id,
        listingTitle: store.name,
        listerId: store.id,
        listerPhone: store.phone || '',
        listerName: store.name,
        category: 'STOREFRONT',
        city: store.city || 'Pakistan',
      }),
    }).catch(() => {});
  }, [store?.id]);

  const handleRevealAndCall = (targetId: string, phone: string, title?: string, category: string = 'STOREFRONT') => {
    recordLead({
      providerId: store?.id,
      listingId: targetId,
      listingTitle: title || store?.name || 'Listing',
      targetOwnerId: store?.id,
      targetOwnerName: store?.name || 'Host',
      targetOwnerPhone: phone || store?.phone || '',
      listerPhone: phone || store?.phone || '',
      customerName: 'Storefront Visitor',
      customerPhone: 'Direct Phone Dial',
      customerCity: store?.city || 'Pakistan',
      type: 'DIRECT_CALL',
      serviceType: category,
      notes: `Direct call to ${title || store?.name} (${phone})`,
    });

    const isAlreadyRevealed = !!revealedPhones[targetId];
    setRevealedPhones((prev) => ({ ...prev, [targetId]: true }));

    if (isAlreadyRevealed || (typeof window !== 'undefined' && window.innerWidth < 768)) {
      window.location.href = `tel:${phone.replace(/[^0-9+]/g, '')}`;
    }
  };

  if (showroomLoading && !store) {
    return (
      <div className="min-h-screen bg-[var(--bg)] flex flex-col font-sans text-[var(--ink)]">
        <AppHeader />
        <main className="flex-1 w-full pb-24 lg:pb-20">
          <div className="h-32 sm:h-64 rido-skeleton rounded-none" />
          <div className="max-w-6xl mx-auto px-4 sm:px-6 -mt-10 sm:-mt-20 relative z-10 space-y-6">
            <div className="rido-card p-5 sm:p-7 flex flex-col md:flex-row md:items-center justify-between gap-5">
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl rido-skeleton shrink-0" />
                <div className="space-y-2.5">
                  <div className="h-7 w-52 rounded-xl rido-skeleton" />
                  <div className="h-4 w-36 rounded-lg rido-skeleton" />
                </div>
              </div>
              <div className="flex items-center gap-2.5">
                <div className="h-10 w-32 rounded-xl rido-skeleton" />
                <div className="h-10 w-32 rounded-xl rido-skeleton" />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div key={i} className="rido-skeleton h-[272px]" />
              ))}
            </div>
          </div>
        </main>
        <AppFooter />
        <MobileNavBar />
      </div>
    );
  }

  if (!store) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col justify-between font-sans">
        <AppHeader />
        <main className="max-w-2xl mx-auto px-4 py-20 text-center space-y-4">
          <div className="w-16 h-16 rounded-full bg-slate-200 text-slate-600 flex items-center justify-center mx-auto text-2xl font-bold">
            🏪
          </div>
          <h1 className="font-heading font-extrabold text-2xl text-slate-900">
            Storefront Not Found
          </h1>
          <p className="text-sm text-slate-600">
            The store link you followed does not exist or has been updated.
          </p>
          <Link
            href="/"
            className="inline-block px-5 py-2.5 bg-[#0B6B4F] text-white rounded-xl font-bold text-xs"
          >
            Explore Marketplace
          </Link>
        </main>
        <AppFooter />
        <MobileNavBar />
      </div>
    );
  }

  if ((store as any).isPaused || ((store as any).subscriptionStatus && (store as any).subscriptionStatus !== 'ACTIVE')) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col justify-between font-sans">
        <AppHeader />
        <main className="max-w-2xl mx-auto px-4 py-20 text-center space-y-4">
          <div className="w-16 h-16 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center mx-auto text-2xl font-bold">
            ⏸️
          </div>
          <h1 className="font-heading font-extrabold text-2xl text-slate-900">
            Partner Storefront Temporarily Paused
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            This partner’s profile and listings are currently paused. Please contact the GoRido Support Team for assistance or explore other verified partners on GoRido.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link
              href="/help"
              className="px-5 py-2.5 bg-[#0B6B4F] text-white rounded-xl font-bold text-xs"
            >
              Contact GoRido Support Team
            </Link>
            <Link
              href="/"
              className="px-5 py-2.5 bg-slate-200 text-slate-800 rounded-xl font-bold text-xs"
            >
              Explore Marketplace
            </Link>
          </div>
        </main>
        <AppFooter />
        <MobileNavBar />
      </div>
    );
  }

  const canonicalShowroomPath = store.secureStoreUrl || `/store/${store.secureToken || store.slug}`;
  const currentStoreUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${canonicalShowroomPath}`
      : `https://rido.pk${canonicalShowroomPath}`;

  const handleCopyLink = () => {
    try {
      navigator.clipboard.writeText(currentStoreUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    } catch (e) {}
  };

  const handleShareWhatsApp = () => {
    const text = encodeURIComponent(
      `Check out ${store.name} on GoRido! View their complete active fleet & service listings here: ${currentStoreUrl}`
    );
    window.open(`https://wa.me/?text=${text}`, '_blank');
  };

  const handleDirectCall = () => {
    recordLead({
      providerId: store.id,
      listingId: store.id,
      listingTitle: store.name,
      targetOwnerId: store.id,
      targetOwnerName: store.name,
      targetOwnerPhone: store.phone,
      listerPhone: store.phone,
      customerName: 'Storefront Visitor',
      customerPhone: 'Direct Phone Dial',
      customerCity: store.city,
      type: 'DIRECT_CALL',
      serviceType: 'Storefront',
      notes: `Direct call to store ${store.name}`,
    });
    const isAlreadyRevealed = headerPhoneRevealed;
    setHeaderPhoneRevealed(true);
    if (isAlreadyRevealed || (typeof window !== 'undefined' && window.innerWidth < 768)) {
      window.location.href = `tel:${store.phone.replace(/[^0-9+]/g, '')}`;
    }
  };

  const handleDirectWhatsApp = () => {
    recordLead({
      providerId: store.id,
      listingId: store.id,
      listingTitle: store.name,
      targetOwnerId: store.id,
      targetOwnerName: store.name,
      targetOwnerPhone: store.phone,
      listerPhone: store.phone,
      customerName: 'Storefront Visitor',
      customerPhone: 'WhatsApp Inquiry',
      customerCity: store.city,
      type: 'WHATSAPP',
      serviceType: 'Storefront',
      notes: `Direct WhatsApp message from store ${store.name}`,
    });
    const cleanNum = store.whatsapp.replace(/\D/g, '');
    const msg = `Assalam-o-Alaikum ${store.name}! I visited your official Store on GoRido. I want to inquire about your active listings and availability.`;
    const targetUrl = getWhatsAppTargetUrl(cleanNum, msg);
    window.open(targetUrl, '_blank');
  };

  const handleCarItemWhatsApp = (car: any) => {
    if (!store) return;
    recordLead({
      providerId: store.id,
      listingId: car.id,
      listingTitle: car.name,
      targetOwnerId: store.id,
      targetOwnerName: store.name,
      targetOwnerPhone: store.phone,
      listerPhone: store.phone,
      customerCity: store.city,
      type: 'WHATSAPP',
      notes: `Car rental WhatsApp inquiry for ${car.name}`,
    });
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://rido.pk';
    const listingUrl = `${origin}/listing/${car.id}`;
    const dayRate = formatPrice(car.priceNum);
    const weekRate = formatPrice(Math.round(car.priceNum * 6.5));
    const monthRate = formatPrice(Math.round(car.priceNum * 24));
    const msg = `Hi, I would like to rent this car listed by ${store.name} on GoRido: Car: ${car.name} (${car.specs}) Price: ${dayRate}/day or ${weekRate}/week or ${monthRate}/month Listing: ${listingUrl}`;
    const cleanNum = (store.whatsapp || store.phone).replace(/\D/g, '');
    const targetUrl = getWhatsAppTargetUrl(cleanNum, msg);
    window.open(targetUrl, '_blank');
  };

  const handleRideItemWhatsApp = (ride: any) => {
    if (!store) return;
    recordLead({
      providerId: store.id,
      listingId: ride.id,
      listingTitle: `${ride.fromCity} to ${ride.toCity}`,
      targetOwnerId: store.id,
      targetOwnerName: store.name,
      targetOwnerPhone: ride.phone || store.phone,
      listerPhone: ride.phone || store.phone,
      customerCity: ride.fromCity,
      type: 'WHATSAPP',
      notes: `City to city route inquiry`,
    });
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://rido.pk';
    const routeUrl = `${origin}/city-to-city/${ride.id}`;
    const msg = `Hi, I would like to book a ride with ${store.name} on GoRido: Route: ${ride.fromCity} to ${ride.toCity} Vehicle: ${ride.car} Rates: One-Way: ${formatPrice(ride.one)} | Return: ${formatPrice(ride.ret)} Route Details: ${routeUrl}`;
    const cleanNum = (ride.whatsapp || ride.phone || store.phone).replace(/\D/g, '');
    const targetUrl = getWhatsAppTargetUrl(cleanNum, msg);
    window.open(targetUrl, '_blank');
  };

  const handleShuttleItemWhatsApp = (shuttle: any) => {
    if (!store) return;
    recordLead({
      providerId: store.id,
      listingId: shuttle.id,
      listingTitle: `${shuttle.from} to ${shuttle.to}`,
      targetOwnerId: store.id,
      targetOwnerName: store.name,
      targetOwnerPhone: shuttle.phone || store.phone,
      listerPhone: shuttle.phone || store.phone,
      customerCity: store.city,
      type: 'WHATSAPP',
      notes: `Shuttle commuter route inquiry`,
    });
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://rido.pk';
    const shuttleUrl = `${origin}/shuttles/${shuttle.id}`;
    const msg = `Hi, I would like to reserve a monthly seat with ${store.name} on GoRido: Route: ${shuttle.from} to ${shuttle.to} Vehicle: ${shuttle.van} Monthly Fare: ${shuttle.fare} Timing: ${shuttle.timing} Route Details: ${shuttleUrl}`;
    const cleanNum = (shuttle.whatsapp || shuttle.phone || store.phone).replace(/\D/g, '');
    const targetUrl = getWhatsAppTargetUrl(cleanNum, msg);
    window.open(targetUrl, '_blank');
  };

  const handleMoverItemWhatsApp = (mover: any) => {
    if (!store) return;
    recordLead({
      providerId: store.id,
      listingId: mover.id,
      listingTitle: mover.name,
      targetOwnerId: store.id,
      targetOwnerName: store.name,
      targetOwnerPhone: mover.phone || store.phone,
      listerPhone: mover.phone || store.phone,
      customerCity: store.city,
      type: 'WHATSAPP',
      notes: `Mover and cargo logistics inquiry`,
    });
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://rido.pk';
    const moverUrl = `${origin}/movers/${mover.id}`;
    const msg = `Hi, I would like to hire cargo shifting logistics with ${store.name} on GoRido: Category: ${mover.category} Truck: ${mover.trucks} Rates: Base: ${mover.base} | Per KM: ${mover.km} | Helper: ${mover.helper} Details: ${moverUrl}`;
    const cleanNum = (mover.whatsapp || mover.phone || store.phone).replace(/\D/g, '');
    const targetUrl = getWhatsAppTargetUrl(cleanNum, msg);
    window.open(targetUrl, '_blank');
  };

  const cars = store.listings.cars;
  const rides = store.listings.rides;
  const shuttles = store.listings.shuttles;
  const movers = store.listings.movers;

  return (
    <div className="min-h-screen bg-[var(--bg)] flex flex-col justify-between font-sans text-[var(--ink)]">
      <AppHeader />

      {/* Mobile App Navigation Top Bar */}
      <div className="md:hidden sticky top-0 z-40 bg-white border-b border-slate-200 px-3.5 py-2.5 flex items-center justify-between gap-2 shadow-2xs">
        <button
          type="button"
          onClick={() => {
            if (typeof window !== 'undefined' && window.history.length > 1) {
              router.back();
            } else {
              router.push('/');
            }
          }}
          className="w-10 h-10 rounded-2xl flex items-center justify-center bg-slate-100 hover:bg-slate-200 active:scale-95 text-slate-800 transition cursor-pointer shrink-0 shadow-2xs border border-slate-200/80"
          aria-label="Back"
        >
          <ChevronLeft className="w-5 h-5 text-slate-800 stroke-[2.5]" />
        </button>

        <div className="flex-1 min-w-0 text-center px-1">
          <span className="font-heading font-black text-sm text-slate-900 truncate block">
            {store.name}
          </span>
          <span className="text-[10px] text-[#0B6B4F] font-bold block truncate">
            {store.city} · Official Fleet Store
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {store.isSubscriptionActive ? (
            <button
              type="button"
              onClick={handleDirectWhatsApp}
              className="w-10 h-10 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white flex items-center justify-center transition active:scale-95 shadow-2xs"
              aria-label="WhatsApp Store"
            >
              <WhatsAppIcon className="w-4 h-4 text-white" />
            </button>
          ) : (
            <span className="px-2.5 py-1 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-[10px] font-bold">
              Renewal Due
            </span>
          )}
          <button
            type="button"
            onClick={() => setShowShareModal(true)}
            className="w-10 h-10 rounded-2xl border border-slate-200/80 bg-white text-slate-700 flex items-center justify-center hover:bg-slate-50 transition active:scale-95 shadow-2xs"
            aria-label="Share Store"
          >
            <Share2 className="w-4 h-4 text-slate-700" />
          </button>
        </div>
      </div>

      <main className="flex-1 pb-24 lg:pb-20">
        {/* Store Banner */}
        <div className="relative h-32 sm:h-64 bg-slate-900 overflow-hidden">
          {store.bannerImage ? (
            <img
              src={store.bannerImage}
              alt={store.name}
              className="w-full h-full object-cover opacity-60"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-slate-900 via-[#0B6B4F]/40 to-slate-950" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/40 to-transparent" />
        </div>

        {/* Store Profile Card Header */}
        <div className="max-w-6xl mx-auto px-4 sm:px-6 -mt-10 sm:-mt-20 relative z-10">
          <div className="bg-white rounded-3xl p-4 sm:p-7 shadow-xl border border-slate-200/90 flex flex-col md:flex-row md:items-center justify-between gap-5 sm:gap-6">
            <div className="flex items-start sm:items-center gap-4 sm:gap-5">
              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-emerald-800 text-white flex items-center justify-center font-heading font-black text-2xl sm:text-3xl shadow-md shrink-0 border-2 border-white">
                {store.logoText}
              </div>
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="font-heading font-extrabold text-xl sm:text-2xl text-slate-900">
                    {store.name}
                  </h1>
                  <BlueVerifiedBadge verified={Boolean(store.verifiedBadge)} showText />
                  {store.primaryService === 'RENT_A_CAR' && (
                    <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-[11px] font-bold flex items-center gap-1">
                      <Car className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Rent a Car Fleet</span>
                    </span>
                  )}
                  {store.primaryService === 'CITY_TO_CITY' && (
                    <span className="px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-800 border border-blue-200 text-[11px] font-bold flex items-center gap-1">
                      <ArrowRight className="w-3.5 h-3.5 text-blue-600" />
                      <span>City to City Operator</span>
                    </span>
                  )}
                  {store.primaryService === 'PICK_AND_DROP' && (
                    <span className="px-2.5 py-0.5 rounded-full bg-teal-50 text-teal-800 border border-teal-200 text-[11px] font-bold flex items-center gap-1">
                      <Bus className="w-3.5 h-3.5 text-teal-600" />
                      <span>Pick & Drop Provider</span>
                    </span>
                  )}
                  {store.primaryService === 'HOME_SHIFTING' && (
                    <span className="px-2.5 py-0.5 rounded-full bg-purple-50 text-purple-800 border border-purple-200 text-[11px] font-bold flex items-center gap-1">
                      <Truck className="w-3.5 h-3.5 text-purple-600" />
                      <span>Home Shifting Fleet</span>
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                  <span className="flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-[#0B6B4F]" />
                    <span>{store.city}, Pakistan</span>
                  </span>
                  <span>·</span>
                  <span>Member since {store.memberSince}</span>
                </div>
              </div>
            </div>

            {/* Direct Contact Bar & Share */}
            <div className="flex flex-wrap items-center gap-2.5 self-stretch sm:self-auto shrink-0">
              {store.isSubscriptionActive ? (
                <>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDirectCall();
                    }}
                    className="flex-1 sm:flex-initial h-10 px-4 rounded-xl border border-purple-200 bg-purple-50/70 hover:bg-purple-100 text-purple-900 font-bold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer shadow-2xs active:scale-95"
                    title={headerPhoneRevealed ? `Call ${store.name} (${store.phone})` : 'Click to show phone number'}
                  >
                    <Phone className="w-3.5 h-3.5 text-purple-600 shrink-0" />
                    <span className="font-mono text-xs font-bold">
                      {headerPhoneRevealed ? store.phone : 'Show Phone Number'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={handleDirectWhatsApp}
                    className="flex-1 sm:flex-initial h-10 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer shadow-sm"
                  >
                    <MessageSquare className="w-3.5 h-3.5 fill-white/20" />
                    <span>Direct WhatsApp</span>
                  </button>
                </>
              ) : (
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="px-3.5 py-2 rounded-xl bg-amber-50 text-amber-800 border border-amber-200 text-xs font-bold flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-amber-600" />
                    <span>Renewal Pending</span>
                  </span>
                  <Link
                    href={`/login?returnUrl=${encodeURIComponent('/subscription')}`}
                    className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition flex items-center gap-1.5 shadow-sm"
                  >
                    <Lock className="w-3.5 h-3.5 text-amber-400" />
                    <span>Host Sign In</span>
                  </Link>
                </div>
              )}

              <button
                type="button"
                onClick={() => setShowShareModal(true)}
                className="h-10 px-3 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 font-bold text-xs flex items-center justify-center gap-1 transition cursor-pointer"
                title="Share Store Link"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Share</span>
              </button>
            </div>
          </div>

          {/* Store Offline / Subscription Renewal Due Banner for Inactive Stores */}
          {!store.isSubscriptionActive && (
            <div className="mt-6 bg-gradient-to-br from-amber-50 via-white to-amber-50/40 border border-amber-200 rounded-3xl p-6 sm:p-8 shadow-md space-y-6 animate-in fade-in">
              <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-5">
                <div className="flex items-start gap-4">
                  <div className="w-12 h-12 rounded-2xl bg-amber-500/10 border border-amber-400/40 text-amber-600 flex items-center justify-center shrink-0 shadow-xs">
                    <AlertTriangle className="w-6 h-6" />
                  </div>
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="text-base sm:text-lg font-heading font-black text-slate-900">
                        Storefront Temporarily Inactive
                      </h2>
                      <span className="text-[10px] font-extrabold uppercase px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-300">
                        Renewal Due ({store.subscriptionStatus})
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm text-slate-600 leading-relaxed max-w-2xl">
                      This service provider's storefront ({store.name}) is temporarily paused for scheduled subscription renewal. In accordance with GoRido marketplace policies, vehicle inventory and direct WhatsApp contact are temporarily on hold until the partner subscription is renewed.
                    </p>
                  </div>
                </div>

                {/* Customer quick redirect */}
                <Link
                  href={
                    store.primaryService === 'RENT_A_CAR' ? `/cars?city=${encodeURIComponent(store.city)}` :
                    store.primaryService === 'CITY_TO_CITY' ? `/city-to-city?city=${encodeURIComponent(store.city)}` :
                    store.primaryService === 'PICK_AND_DROP' ? `/shuttles?city=${encodeURIComponent(store.city)}` :
                    `/movers?city=${encodeURIComponent(store.city)}`
                  }
                  className="px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 shrink-0 shadow-sm"
                >
                  <span>Browse Active Fleets in {store.city}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              {/* Service Provider / Host Action Notice */}
              <div className="p-4 sm:p-5 bg-white/90 backdrop-blur-xs rounded-2xl border border-amber-200 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 text-amber-600" />
                    <span>Are you the manager or owner of {store.name}?</span>
                  </div>
                  <p className="text-xs text-slate-600 leading-normal">
                    Your partner subscription is currently <strong>{store.subscriptionStatus}</strong>. Sign in to your dashboard to renew your subscription plan and immediately republish your inventory to live customers.
                  </p>
                </div>

                <div className="flex items-center gap-2 flex-wrap shrink-0">
                  <Link
                    href={`/login?returnUrl=${encodeURIComponent('/subscription')}`}
                    className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-sm active:scale-95"
                  >
                    <Lock className="w-3.5 h-3.5" />
                    <span>Sign In to Renew Subscription</span>
                  </Link>

                  <a
                    href={`https://wa.me/923000000001?text=${encodeURIComponent(`Assalam-o-Alaikum GoRido Platform Administration, I need assistance renewing/activating subscription for partner store: ${store.name} (${store.slug})`)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="px-4 py-2.5 border border-slate-300 hover:bg-slate-50 text-slate-700 rounded-xl text-xs font-bold transition flex items-center gap-1.5"
                  >
                    <WhatsAppIcon className="w-3.5 h-3.5" />
                    <span>Contact Admin Support</span>
                  </a>
                </div>
              </div>
            </div>
          )}

          {/* About / Store Description */}
          {store.about && (
            <div className="mt-4 p-4 sm:p-5 bg-white rounded-2xl border border-slate-200 text-xs sm:text-sm text-slate-600 leading-relaxed shadow-2xs">
              <strong className="text-slate-900 block font-bold mb-1">About {store.name}</strong>
              <p>{store.about}</p>
            </div>
          )}

          {/* Strictly Isolated Service Header (One service per provider) */}
          <div className="mt-8 flex items-center justify-between border-b border-slate-200 pb-3">
            <div>
              <h2 className="font-heading font-extrabold text-lg sm:text-xl text-slate-900 flex items-center gap-2">
                {store.primaryService === 'RENT_A_CAR' && <Car className="w-5 h-5 text-emerald-600" />}
                {store.primaryService === 'CITY_TO_CITY' && <ArrowRight className="w-5 h-5 text-blue-600" />}
                {store.primaryService === 'PICK_AND_DROP' && <Bus className="w-5 h-5 text-teal-600" />}
                {store.primaryService === 'HOME_SHIFTING' && <Truck className="w-5 h-5 text-purple-600" />}
                <span>
                  {store.primaryService === 'RENT_A_CAR' && 'Rental Vehicles Fleet'}
                  {store.primaryService === 'CITY_TO_CITY' && 'Intercity Routes'}
                  {store.primaryService === 'PICK_AND_DROP' && 'Commuter Shuttles'}
                  {store.primaryService === 'HOME_SHIFTING' && 'Moving & Cargo Services'}
                </span>
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Direct fleet and service listings managed by {store.name}
              </p>
            </div>
          </div>

          {/* Listings Grid or Offline Notice */}
          {!store.isSubscriptionActive ? (
            <div className="mt-8 text-center py-16 px-4 bg-white rounded-3xl border border-slate-200 shadow-xs space-y-3">
              <div className="w-14 h-14 rounded-2xl bg-amber-50 text-amber-600 border border-amber-200 flex items-center justify-center mx-auto shadow-2xs">
                <Lock className="w-6 h-6" />
              </div>
              <h3 className="font-heading font-extrabold text-lg text-slate-900">
                Fleet Listings Offline
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 max-w-md mx-auto leading-relaxed">
                All inventory from {store.name} is temporarily hidden from public directories until partner subscription renewal is completed.
              </p>
              <div className="pt-2">
                <Link
                  href={`/login?returnUrl=${encodeURIComponent('/subscription')}`}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition shadow-xs"
                >
                  <Lock className="w-3.5 h-3.5 text-amber-400" />
                  <span>Host Sign In to Reactivate</span>
                </Link>
              </div>
            </div>
          ) : cars.length === 0 && rides.length === 0 && shuttles.length === 0 && movers.length === 0 ? (
            <div className="mt-8 text-center py-12 px-4 bg-white rounded-3xl border border-slate-200 shadow-xs space-y-2">
              <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                <Car className="w-6 h-6" />
              </div>
              <h3 className="font-heading font-extrabold text-base text-slate-800">
                No Live Vehicles Published Yet
              </h3>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                This partner has not published any listings yet. Please check back soon or browse other fleets in {store.city}.
              </p>
            </div>
          ) : (
            <div className="mt-6 space-y-10">
            {/* 1. CARS */}
            {cars.length > 0 && (
              <div className="space-y-4">
                <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                  <h3 className="font-heading font-extrabold text-lg text-slate-900 flex items-center gap-2">
                    <Car className="w-4 h-4 text-emerald-600" />
                    <span>Rental Vehicles Fleet ({cars.length})</span>
                  </h3>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {cars.map((car) => (
                    <div
                      key={car.id}
                      className="bg-white rounded-3xl p-3 border border-slate-200/90 hover:shadow-lg transition flex flex-col justify-between group"
                    >
                      <div>
                        <Link
                          href={`/listing/${car.id}`}
                          className="relative block aspect-[4/3] rounded-2xl overflow-hidden bg-slate-100"
                        >
                          {car.image && !String(car.image).includes('images.unsplash.com') ? (
                            <img
                              src={car.image}
                              alt={car.name}
                              className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                            />
                          ) : (
                            <div className="w-full h-full rido-vehicle-stage flex items-center justify-center p-4">
                              <img
                                src={resolveFallbackVehicleWebp(car.name)}
                                alt={car.name}
                                className="w-[86%] h-[86%] object-contain"
                              />
                            </div>
                          )}
                          {Array.isArray((car as any).images) && (car as any).images.length > 1 && (
                            <span className="absolute bottom-2.5 right-2.5 px-2 py-0.5 rounded-full bg-slate-950/80 text-white text-[10px] font-bold backdrop-blur-xs">
                              📷 {(car as any).images.length} Photos
                            </span>
                          )}
                          <div className="absolute top-3 left-3 flex items-center gap-1.5 flex-wrap">
                            <span className="bg-white/95 px-2.5 py-1 rounded-full text-xs font-bold text-slate-900 shadow-xs">
                              {car.city}
                            </span>
                            {(car as any).isTopTrusted && (
                              <span className="bg-slate-950 text-amber-300 border border-amber-400/70 px-2.5 py-1 rounded-full text-[10px] font-black uppercase shadow-xs">
                                👑 #1 Top Trusted
                              </span>
                            )}
                            {(car as any).isFeaturedDb && (
                              <span className="bg-gradient-to-r from-amber-500 to-orange-600 text-white px-2.5 py-1 rounded-full text-[10px] font-black uppercase shadow-xs">
                                ★ Featured
                              </span>
                            )}
                            <BlueVerifiedBadge verified={Boolean(store.verifiedBadge)} showText size={13} style={{ background: '#FFFFFF' }} />
                          </div>
                        </Link>

                        <div className="p-2 space-y-1">
                          <Link href={`/listing/${car.id}`} className="block">
                            <div className="flex justify-between items-baseline gap-2">
                              <h4 className="font-heading font-extrabold text-base text-slate-900 truncate">
                                {car.name}
                              </h4>
                              <span className="text-xs text-slate-500 whitespace-nowrap">
                                <strong className="text-sm font-extrabold text-slate-900">
                                  {formatPrice(car.priceNum)}
                                </strong>{' '}
                                /day
                              </span>
                            </div>
                            <p className="text-xs text-slate-500">{car.specs}</p>
                          </Link>
                        </div>
                      </div>

                      {/* Unified Single-Row Responsive CTA Action Bar */}
                      <div className="flex items-center gap-1.5 sm:gap-2 pt-2.5 px-1 border-t border-slate-100 mt-1" onClick={(e) => e.stopPropagation()}>
                        {/* 1. Phone Call CTA */}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleRevealAndCall(car.id, store.phone, car.name, 'Car Rental');
                          }}
                          className="h-9 px-2.5 sm:px-3 rounded-xl border border-purple-200/90 bg-purple-50/70 hover:bg-purple-100 text-purple-900 text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer shadow-2xs active:scale-95 shrink-0"
                          title={revealedPhones[car.id] ? `Call ${store.phone}` : 'Click to show phone number'}
                        >
                          <Phone className="w-3.5 h-3.5 text-purple-600 fill-purple-600/20 shrink-0" />
                          <span className="font-mono text-xs font-bold whitespace-nowrap">
                            {revealedPhones[car.id] ? store.phone : 'Call'}
                          </span>
                        </button>

                        {/* 2. WhatsApp Direct Inquiry CTA */}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleCarItemWhatsApp(car);
                          }}
                          className="h-9 px-2.5 sm:px-3 rounded-xl border border-emerald-300 bg-emerald-50/80 hover:bg-emerald-100 text-emerald-800 text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer shadow-2xs active:scale-95 shrink-0"
                          title="WhatsApp Host with Vehicle Details"
                          aria-label="Direct WhatsApp"
                        >
                          <WhatsAppIcon className="w-4 h-4 text-[#25D366] shrink-0" />
                          <span className="hidden sm:inline text-xs font-bold text-emerald-800">WhatsApp</span>
                        </button>

                        {/* 3. View Specs Pill */}
                        <Link
                          href={`/listing/${car.id}`}
                          onClick={(e) => e.stopPropagation()}
                          className="flex-1 min-w-0 h-9 px-2 sm:px-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 hover:border-slate-300 text-slate-800 flex items-center justify-between gap-1 transition shadow-2xs group/store cursor-pointer"
                          title={`View ${car.name} Specs & Reserve`}
                        >
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                            <span className="font-heading font-extrabold text-[11px] sm:text-xs text-slate-800 group-hover/store:text-emerald-700 truncate">
                              View Specs
                            </span>
                          </div>
                          <span className="text-[10px] text-slate-400 group-hover/store:text-emerald-600 group-hover/store:translate-x-0.5 transition shrink-0">
                            ➔
                          </span>
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 2. CITY TO CITY */}
            {rides.length > 0 && (
              <div className="space-y-4">
                <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                  <h3 className="font-heading font-extrabold text-lg text-slate-900 flex items-center gap-2">
                    <ArrowRight className="w-4 h-4 text-blue-600" />
                    <span>City to City Intercity Routes ({rides.length})</span>
                  </h3>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {rides.map((ride) => (
                    <div
                      key={ride.id}
                      className="bg-white rounded-3xl p-5 border border-slate-200/90 hover:shadow-lg transition flex flex-col justify-between space-y-4"
                    >
                      <div className="space-y-3">
                        {(ride as any).image && (
                          <Link
                            href={`/city-to-city/${ride.id}`}
                            className="relative block aspect-[16/10] rounded-2xl overflow-hidden bg-slate-100"
                          >
                            <img
                              src={(ride as any).image}
                              alt={`${ride.fromCity} to ${ride.toCity} — ${ride.car}`}
                              className="w-full h-full object-cover hover:scale-105 transition duration-300"
                              loading="lazy"
                            />
                            {Array.isArray((ride as any).images) && (ride as any).images.length > 1 && (
                              <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded-full bg-slate-950/80 text-white text-[10px] font-bold backdrop-blur-xs">
                                📷 {(ride as any).images.length} Photos
                              </span>
                            )}
                          </Link>
                        )}
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold bg-blue-50 text-blue-800">
                          <span>{ride.fromCity} ➔ {ride.toCity}</span>
                        </span>
                        <div>
                          <h4 className="font-heading font-extrabold text-base text-slate-900">
                            {ride.car}
                          </h4>
                          <span className="text-xs text-slate-500">{ride.duration} · {ride.bag}</span>
                        </div>
                        <div className="grid grid-cols-2 gap-2 bg-slate-50 p-2.5 rounded-2xl text-center text-xs">
                          <div>
                            <span className="text-[10px] text-slate-400 block font-bold uppercase">One-Way</span>
                            <span className="font-black text-slate-900">{formatPrice(ride.one)}</span>
                          </div>
                          <div>
                            <span className="text-[10px] text-slate-400 block font-bold uppercase">Return</span>
                            <span className="font-black text-[#0B6B4F]">{formatPrice(ride.ret)}</span>
                          </div>
                        </div>
                      </div>

                      {/* Unified Single-Row Responsive CTA Action Bar */}
                      <div className="flex items-center gap-1.5 sm:gap-2 pt-2.5 px-1 border-t border-slate-100 mt-1" onClick={(e) => e.stopPropagation()}>
                        {/* 1. Phone Call CTA */}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleRevealAndCall(ride.id, ride.phone, `${ride.fromCity} ➔ ${ride.toCity}`, 'CityToCity');
                          }}
                          className="h-9 px-2.5 sm:px-3 rounded-xl border border-purple-200/90 bg-purple-50/70 hover:bg-purple-100 text-purple-900 text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer shadow-2xs active:scale-95 shrink-0"
                          title={revealedPhones[ride.id] ? `Call ${ride.phone}` : 'Click to show phone number'}
                        >
                          <Phone className="w-3.5 h-3.5 text-purple-600 fill-purple-600/20 shrink-0" />
                          <span className="font-mono text-xs font-bold whitespace-nowrap">
                            {revealedPhones[ride.id] ? ride.phone : 'Call'}
                          </span>
                        </button>

                        {/* 2. WhatsApp Direct Inquiry CTA */}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleRideItemWhatsApp(ride);
                          }}
                          className="h-9 px-2.5 sm:px-3 rounded-xl border border-emerald-300 bg-emerald-50/80 hover:bg-emerald-100 text-emerald-800 text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer shadow-2xs active:scale-95 shrink-0"
                          title="WhatsApp Driver with Route Details"
                          aria-label="Direct WhatsApp"
                        >
                          <WhatsAppIcon className="w-4 h-4 text-[#25D366] shrink-0" />
                          <span className="hidden sm:inline text-xs font-bold text-emerald-800">WhatsApp</span>
                        </button>

                        {/* 3. View Route Details Pill */}
                        <Link
                          href={`/city-to-city/${ride.id}`}
                          onClick={(e) => e.stopPropagation()}
                          className="flex-1 min-w-0 h-9 px-2 sm:px-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 hover:border-slate-300 text-slate-800 flex items-center justify-between gap-1 transition shadow-2xs group/store cursor-pointer"
                          title="View Route & Timings"
                        >
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="w-2 h-2 rounded-full bg-blue-500 animate-pulse shrink-0" />
                            <span className="font-heading font-extrabold text-[11px] sm:text-xs text-slate-800 group-hover/store:text-blue-700 truncate">
                              View Route
                            </span>
                          </div>
                          <span className="text-[10px] text-slate-400 group-hover/store:text-blue-600 group-hover/store:translate-x-0.5 transition shrink-0">
                            ➔
                          </span>
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 3. SHUTTLES */}
            {shuttles.length > 0 && (
              <div className="space-y-4">
                <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                  <h3 className="font-heading font-extrabold text-lg text-slate-900 flex items-center gap-2">
                    <Bus className="w-4 h-4 text-teal-600" />
                    <span>Commuter Pick & Drop Routes ({shuttles.length})</span>
                  </h3>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {shuttles.map((shuttle) => (
                    <div
                      key={shuttle.id}
                      className="bg-white rounded-3xl p-5 border border-slate-200/90 hover:shadow-lg transition flex flex-col justify-between space-y-4"
                    >
                      <div className="space-y-3">
                        {(shuttle as any).image && (
                          <Link
                            href={`/shuttles/${shuttle.id}`}
                            className="relative block aspect-[16/10] rounded-2xl overflow-hidden bg-slate-100"
                          >
                            <img
                              src={(shuttle as any).image}
                              alt={`${shuttle.from} to ${shuttle.to} — ${shuttle.van}`}
                              className="w-full h-full object-cover hover:scale-105 transition duration-300"
                              loading="lazy"
                            />
                            {Array.isArray((shuttle as any).images) && (shuttle as any).images.length > 1 && (
                              <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded-full bg-slate-950/80 text-white text-[10px] font-bold backdrop-blur-xs">
                                📷 {(shuttle as any).images.length} Photos
                              </span>
                            )}
                          </Link>
                        )}
                        <div className="flex items-center justify-between gap-2">
                          <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-50 text-amber-800">
                            Monthly Commute
                          </span>
                          <span className="text-xs font-bold text-teal-700">
                            {shuttle.seats} seats available
                          </span>
                        </div>
                        <div>
                          <h4 className="font-heading font-extrabold text-base text-slate-900">
                            {shuttle.from} ➔ {shuttle.to}
                          </h4>
                          <span className="text-xs text-slate-500">{shuttle.van} · {shuttle.days}</span>
                        </div>
                        <div className="bg-slate-50 p-2.5 rounded-2xl flex items-center justify-between text-xs">
                          <span className="text-slate-500">Monthly Seat Rate:</span>
                          <span className="font-heading font-black text-slate-900">{shuttle.fare}</span>
                        </div>
                      </div>

                      {/* Unified Single-Row Responsive CTA Action Bar */}
                      <div className="flex items-center gap-1.5 sm:gap-2 pt-2.5 px-1 border-t border-slate-100 mt-1" onClick={(e) => e.stopPropagation()}>
                        {/* 1. Phone Call CTA */}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleRevealAndCall(shuttle.id, shuttle.phone, `${shuttle.from} ➔ ${shuttle.to}`, 'Shuttle');
                          }}
                          className="h-9 px-2.5 sm:px-3 rounded-xl border border-purple-200/90 bg-purple-50/70 hover:bg-purple-100 text-purple-900 text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer shadow-2xs active:scale-95 shrink-0"
                          title={revealedPhones[shuttle.id] ? `Call ${shuttle.phone}` : 'Click to show phone number'}
                        >
                          <Phone className="w-3.5 h-3.5 text-purple-600 fill-purple-600/20 shrink-0" />
                          <span className="font-mono text-xs font-bold whitespace-nowrap">
                            {revealedPhones[shuttle.id] ? shuttle.phone : 'Call'}
                          </span>
                        </button>

                        {/* 2. WhatsApp Direct Inquiry CTA */}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleShuttleItemWhatsApp(shuttle);
                          }}
                          className="h-9 px-2.5 sm:px-3 rounded-xl border border-emerald-300 bg-emerald-50/80 hover:bg-emerald-100 text-emerald-800 text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer shadow-2xs active:scale-95 shrink-0"
                          title="WhatsApp Operator with Route Details"
                          aria-label="Direct WhatsApp"
                        >
                          <WhatsAppIcon className="w-4 h-4 text-[#25D366] shrink-0" />
                          <span className="hidden sm:inline text-xs font-bold text-emerald-800">WhatsApp</span>
                        </button>

                        {/* 3. View Shuttle Route Details Pill */}
                        <Link
                          href={`/shuttles/${shuttle.id}`}
                          onClick={(e) => e.stopPropagation()}
                          className="flex-1 min-w-0 h-9 px-2 sm:px-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 hover:border-slate-300 text-slate-800 flex items-center justify-between gap-1 transition shadow-2xs group/store cursor-pointer"
                          title="View Route & Schedule"
                        >
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="w-2 h-2 rounded-full bg-teal-500 animate-pulse shrink-0" />
                            <span className="font-heading font-extrabold text-[11px] sm:text-xs text-slate-800 group-hover/store:text-teal-700 truncate">
                              View Route
                            </span>
                          </div>
                          <span className="text-[10px] text-slate-400 group-hover/store:text-teal-600 group-hover/store:translate-x-0.5 transition shrink-0">
                            ➔
                          </span>
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 4. MOVERS */}
            {movers.length > 0 && (
              <div className="space-y-4">
                <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                  <h3 className="font-heading font-extrabold text-lg text-slate-900 flex items-center gap-2">
                    <Truck className="w-4 h-4 text-purple-600" />
                    <span>Home & Office Shifting Logistics ({movers.length})</span>
                  </h3>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {movers.map((mover) => (
                    <div
                      key={mover.id}
                      className="bg-white rounded-3xl p-5 border border-slate-200/90 hover:shadow-lg transition flex flex-col justify-between space-y-4"
                    >
                      <div className="space-y-3">
                        {(mover as any).image && (
                          <Link
                            href={`/movers/${mover.id}`}
                            className="relative block aspect-[16/10] rounded-2xl overflow-hidden bg-slate-100"
                          >
                            <img
                              src={(mover as any).image}
                              alt={`${mover.name} — ${mover.trucks}`}
                              className="w-full h-full object-cover hover:scale-105 transition duration-300"
                              loading="lazy"
                            />
                            {Array.isArray((mover as any).images) && (mover as any).images.length > 1 && (
                              <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded-full bg-slate-950/80 text-white text-[10px] font-bold backdrop-blur-xs">
                                📷 {(mover as any).images.length} Photos
                              </span>
                            )}
                          </Link>
                        )}
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-purple-50 text-purple-800">
                          {mover.category}
                        </span>
                        <div>
                          <h4 className="font-heading font-extrabold text-base text-slate-900">
                            {mover.name}
                          </h4>
                          <span className="text-xs text-slate-500">{mover.trucks}</span>
                        </div>
                        <div className="grid grid-cols-3 gap-1.5 bg-slate-50 p-2.5 rounded-2xl text-center text-xs">
                          <div>
                            <span className="text-[10px] text-slate-400 block font-bold">Base</span>
                            <span className="font-bold text-slate-900">{mover.base}</span>
                          </div>
                          <div>
                            <span className="text-[10px] text-slate-400 block font-bold">Per KM</span>
                            <span className="font-bold text-slate-900">{mover.km}</span>
                          </div>
                          <div>
                            <span className="text-[10px] text-slate-400 block font-bold">Labor</span>
                            <span className="font-bold text-[#0B6B4F]">{mover.helper}</span>
                          </div>
                        </div>
                      </div>

                      {/* Unified Single-Row Responsive CTA Action Bar */}
                      <div className="flex items-center gap-1.5 sm:gap-2 pt-2.5 px-1 border-t border-slate-100 mt-1" onClick={(e) => e.stopPropagation()}>
                        {/* 1. Phone Call CTA */}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleRevealAndCall(mover.id, mover.phone, mover.name, 'Mover');
                          }}
                          className="h-9 px-2.5 sm:px-3 rounded-xl border border-purple-200/90 bg-purple-50/70 hover:bg-purple-100 text-purple-900 text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer shadow-2xs active:scale-95 shrink-0"
                          title={revealedPhones[mover.id] ? `Call ${mover.phone}` : 'Click to show phone number'}
                        >
                          <Phone className="w-3.5 h-3.5 text-purple-600 fill-purple-600/20 shrink-0" />
                          <span className="font-mono text-xs font-bold whitespace-nowrap">
                            {revealedPhones[mover.id] ? mover.phone : 'Call'}
                          </span>
                        </button>

                        {/* 2. WhatsApp Direct Inquiry CTA */}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleMoverItemWhatsApp(mover);
                          }}
                          className="h-9 px-2.5 sm:px-3 rounded-xl border border-emerald-300 bg-emerald-50/80 hover:bg-emerald-100 text-emerald-800 text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer shadow-2xs active:scale-95 shrink-0"
                          title="WhatsApp Logistics Operator"
                          aria-label="Direct WhatsApp"
                        >
                          <WhatsAppIcon className="w-4 h-4 text-[#25D366] shrink-0" />
                          <span className="hidden sm:inline text-xs font-bold text-emerald-800">WhatsApp</span>
                        </button>

                        {/* 3. View Moving Quote Pill */}
                        <Link
                          href={`/movers/${mover.id}`}
                          onClick={(e) => e.stopPropagation()}
                          className="flex-1 min-w-0 h-9 px-2 sm:px-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 hover:border-slate-300 text-slate-800 flex items-center justify-between gap-1 transition shadow-2xs group/store cursor-pointer"
                          title="Get Moving Quote"
                        >
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="w-2 h-2 rounded-full bg-purple-500 animate-pulse shrink-0" />
                            <span className="font-heading font-extrabold text-[11px] sm:text-xs text-slate-800 group-hover/store:text-purple-700 truncate">
                              Get Quote
                            </span>
                          </div>
                          <span className="text-[10px] text-slate-400 group-hover/store:text-purple-600 group-hover/store:translate-x-0.5 transition shrink-0">
                            ➔
                          </span>
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
            </div>
          )}
        </div>
      </main>

      {/* Share Storefront Modal */}
      {showShareModal && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in"
          onClick={() => setShowShareModal(false)}
        >
          <div
            className="w-full max-w-md bg-white rounded-3xl p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h3 className="font-heading font-extrabold text-base text-slate-900">
                Share Storefront Link
              </h3>
              <button
                type="button"
                onClick={() => setShowShareModal(false)}
                className="p-1 rounded-full text-slate-400 hover:text-slate-600"
              >
                ✕
              </button>
            </div>

            <p className="text-xs text-slate-600">
              Share this encrypted public showroom link with clients so they can browse your full active inventory and pricing directly.
            </p>

            <div className="space-y-3">
              <div>
                <label className="text-[11px] font-bold text-slate-700 block mb-1 flex items-center gap-1">
                  <Lock className="w-3 h-3 text-emerald-600" />
                  <span>Encrypted Public Showroom URL</span>
                </label>
                <div className="p-3 bg-emerald-50/50 rounded-2xl border border-emerald-200 flex items-center justify-between gap-2">
                  <span className="font-mono text-xs text-emerald-900 truncate select-all">
                    {currentStoreUrl}
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyLink}
                    className="px-3 py-1.5 bg-[#0B6B4F] hover:bg-[#08513C] text-white rounded-xl text-xs font-bold shrink-0 flex items-center gap-1 cursor-pointer"
                  >
                    {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedLink ? 'Copied!' : 'Copy'}</span>
                  </button>
                </div>
              </div>
            </div>

            <div className="pt-2">
              <button
                type="button"
                onClick={handleShareWhatsApp}
                className="w-full h-11 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-heading font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer transition shadow-sm"
              >
                <MessageSquare className="w-4 h-4 fill-white/20" />
                <span>Share Directly on WhatsApp</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="hidden md:block">
        <AppFooter />
      </div>
      <MobileNavBar />
    </div>
  );
}

