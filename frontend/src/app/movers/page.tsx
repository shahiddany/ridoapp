'use client';

import React, { Suspense, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { AppHeader } from '@/components/AppHeader';
import { AppFooter } from '@/components/AppFooter';
import { MobileNavBar } from '@/components/MobileNavBar';
import { MoverItem } from '@/data/marketplaceData';
import { isListingPaused, getActiveUser } from '@/data/userAuth';
import { recordLead } from '@/data/activityTracker';
import { getWhatsAppTargetUrl } from '@/data/chatEngine';
import {
  saveWishlistItem,
  removeWishlistItem,
  getSavedWishlistItems,
  setPendingWishlist,
  WishlistItem,
} from '@/data/wishlist';
import {
  Phone,
  Truck,
  ArrowRight,
  Check,
  Eye,
  Heart,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { WhatsAppIcon } from '@/components/WhatsAppIcon';
import { BlueVerifiedBadge } from '@/components/BlueVerifiedBadge';
import { useUiPreferences } from '@/app/context/UiPreferencesContext';
import { useCountry } from '@/app/context/CountryContext';
import { RidoUnifiedSearchCard } from '@/components/search/RidoUnifiedSearchCard';
import { UnifiedSearchState } from '@/components/search/NaturalSearchParser';
import { resolveFallbackVehicleWebp } from '@/components/ui/VehicleShowcaseVisual';
import { primeInstantEntities, primeInstantEntity } from '@/lib/instantTransitCache';

function MoversPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { t } = useUiPreferences();
  const { formatPrice, detectedCity, country } = useCountry();
  const explicitCityParam = searchParams?.get('city');

  const [searchState, setSearchState] = useState<UnifiedSearchState>({
    service: 'MOVERS',
    city: searchParams?.get('city') || 'ALL',
    pickupDate: searchParams?.get('from') || '',
    returnDate: '',
    driverMode: 'ALL',
    vehicleCategory: 'ALL',
    keyword: searchParams?.get('search') || '',
    fromCity: '',
    toCity: '',
    bookingMode: 'SEAT',
    seats: 1,
    shuttlePurpose: 'ALL',
    pickupArea: '',
    dropArea: '',
    truckSize: searchParams?.get('size') || 'ALL',
    distanceKm: 15,
    helpers: 2,
  });

  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [revealedPhones, setRevealedPhones] = useState<Record<string, boolean>>({});
  const [selectedMoverId, setSelectedMoverId] = useState<string>('');
  const [movers, setMovers] = useState<MoverItem[]>([]);
  const [loadingMovers, setLoadingMovers] = useState<boolean>(true);
  const [savedMoverIds, setSavedMoverIds] = useState<string[]>([]);

  useEffect(() => {
    if (explicitCityParam || !detectedCity || movers.length === 0) return;
    const pkCities = country?.cities || [];
    const matched = pkCities.find(
      (c) => !c.toLowerCase().startsWith('all ') && c.toLowerCase() === detectedCity.toLowerCase()
    );
    if (
      matched &&
      movers.some((m) => !isListingPaused(m.id, m.phone) && m.city?.toLowerCase() === matched.toLowerCase())
    ) {
      setSearchState((prev) => (prev.city === 'ALL' ? { ...prev, city: matched } : prev));
    }
  }, [detectedCity, explicitCityParam, country?.cities, movers]);

  useEffect(() => {
    const syncSaved = () => {
      const items = getSavedWishlistItems();
      setSavedMoverIds(
        items.filter((it) => it.category === 'mover' || it.id.startsWith('m-')).map((it) => it.id)
      );
    };
    syncSaved();
    window.addEventListener('safarpk_saved_updated', syncSaved);
    window.addEventListener('safarpk_favorites_updated', syncSaved);
    window.addEventListener('safarpk_auth_state_changed', syncSaved);

    fetch(`/api/movers?t=${Date.now()}`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.success && Array.isArray(data.movers)) {
          const mapped: MoverItem[] = data.movers.map((m: any) => {
            const base = Number(m.base_rate_pkr || 4500);
            const km = Number(m.per_km_rate_pkr || 120);
            const helper = Number(m.per_helper_rate_pkr || 1000);
            return {
              id: m.id,
              providerId: m.provider_id ? String(m.provider_id) : undefined,
              serviceScope: m.service_scope || m.category || 'Home Shifting',
              vehicleSizeTier: m.vehicle_size_tier || m.truck_type || 'Shehzore (2.5 Ton)',
              maxHelpers: Number(m.max_helpers ?? 6),
              name: m.company_name || 'Moving Fleet',
              category: m.category || 'Home Shifting',
              city: m.city || 'Karachi',
              trucks: m.trucks || m.truck_type || 'Hyundai Shehzore',
              base: `Rs ${base.toLocaleString()}`,
              baseNum: base,
              km: `Rs ${km}/km`,
              helper: `Rs ${helper.toLocaleString()}/helper`,
              tags: Array.isArray(m.features) ? m.features : ['Trained loaders'],
              phone: m.phone || m.owner_phone || '+92 300 4412987',
              whatsapp: (m.phone || m.owner_phone || '923004412987').replace(/\D/g, ''),
              rating: Number(m.rating || 4.8),
              tint: '#FCE9DF',
              image:
                Array.isArray(m.image_gallery) && m.image_gallery[0]
                  ? String(m.image_gallery[0])
                  : '',
              images: Array.isArray(m.image_gallery)
                ? m.image_gallery.map(String).filter(Boolean).slice(0, 5)
                : [],
              isFeaturedDb: Boolean(m.is_featured),
              isTopTrusted: Boolean(m.is_top_trusted),
              isVerified: Boolean(m.is_verified_partner),
            } as any;
          });
          primeInstantEntities('mover', data.movers);
          primeInstantEntities('mover', mapped);
          setMovers(mapped);
          if (mapped[0]?.id) setSelectedMoverId(mapped[0].id);
        }
      })
      .catch(() => {})
      .finally(() => setLoadingMovers(false));

    return () => {
      window.removeEventListener('safarpk_saved_updated', syncSaved);
      window.removeEventListener('safarpk_favorites_updated', syncSaved);
      window.removeEventListener('safarpk_auth_state_changed', syncSaved);
    };
  }, []);

  const filteredMovers = useMemo(() => {
    return movers
      .filter((m) => {
        if (isListingPaused(m.id, m.phone)) return false;
        if (searchState.city && searchState.city !== 'ALL') {
          if (m.city.toLowerCase() !== searchState.city.toLowerCase()) return false;
        }
        if (searchState.truckSize && searchState.truckSize !== 'ALL') {
          const f = searchState.truckSize.toLowerCase();
          const hay = `${m.category} ${(m as any).serviceScope || ''} ${(m as any).vehicleSizeTier || ''} ${m.trucks}`.toLowerCase();
          if (!hay.includes(f.split(' ')[0])) return false;
        }
        if (searchState.keyword.trim()) {
          const q = searchState.keyword.toLowerCase();
          const hay = `${m.name} ${m.trucks} ${m.city} ${m.category} ${m.tags.join(' ')}`.toLowerCase();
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
  }, [movers, searchState.city, searchState.truckSize, searchState.keyword]);

  const activeMover: MoverItem | null =
    filteredMovers.find((m) => m.id === selectedMoverId) ||
    filteredMovers[0] ||
    movers.find((m) => m.id === selectedMoverId) ||
    movers[0] ||
    null;

  const estimatedKm = searchState.distanceKm;
  const helpersCount = searchState.helpers;
  const kmRateNum = activeMover ? parseInt((activeMover.km || '120').replace(/\D/g, ''), 10) || 120 : 120;
  const helperRateNum = activeMover ? parseInt((activeMover.helper || '1000').replace(/\D/g, ''), 10) || 1000 : 1000;
  const estimatedCost = activeMover
    ? (activeMover.baseNum || 0) + estimatedKm * kmRateNum + helpersCount * helperRateNum
    : 4500 + estimatedKm * 120 + helpersCount * 1000;

  const handleToggleSaveMover = (e: React.MouseEvent, m: MoverItem) => {
    e.stopPropagation();
    const activeUser = getActiveUser();
    const moverItem: WishlistItem = {
      id: m.id,
      category: 'mover',
      name: m.name,
      title: `${m.name} (${m.category})`,
      sub: `${m.trucks} · ${m.city}`,
      specs: `${m.base} base · ${m.km} · ${m.helper}`,
      city: m.city,
      rate: `${m.base} base`,
      price: `${m.base} base`,
      href: `/movers/${m.id}`,
    };

    if (!activeUser) {
      setPendingWishlist(moverItem, '/movers');
      router.push(`/login?pending_wishlist=1&redirect=${encodeURIComponent('/movers')}`);
      return;
    }

    if (savedMoverIds.includes(m.id)) {
      removeWishlistItem(m.id);
      setSavedMoverIds((prev) => prev.filter((id) => id !== m.id));
    } else {
      saveWishlistItem(moverItem);
      setSavedMoverIds((prev) => [...prev, m.id]);
    }
  };

  const handleWhatsApp = (mover: MoverItem) => {
    setSelectedMoverId(mover.id);
    recordLead({
      providerId: (mover as any).providerId,
      listingId: mover.id,
      listingTitle: `Home Shifting: ${mover.name}`,
      listerPhone: mover.phone,
      targetRole: 'HOME_SHIFTING',
      targetOwnerName: mover.name,
      customerCity: mover.city,
      type: 'WHATSAPP_CLICK',
    });

    const mKm = parseInt((mover.km || '120').replace(/\D/g, ''), 10) || 120;
    const mHp = parseInt((mover.helper || '1000').replace(/\D/g, ''), 10) || 1000;
    const mTotal = (mover.baseNum || 4500) + estimatedKm * mKm + helpersCount * mHp;

    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://ridoapp.vercel.app';
    const rawMsg = `Assalam-o-Alaikum ${mover.name}, I found your moving fleet on GoRido (${origin}/movers/${mover.id}):\n• Truck: ${mover.trucks}\n• Distance: ~${estimatedKm} km\n• Helpers: ${helpersCount}\n• Estimated Total: ${formatPrice(mTotal)}`;
    window.open(getWhatsAppTargetUrl(mover.whatsapp || mover.phone, rawMsg), '_blank');
  };

  const handleCall = (mover: MoverItem) => {
    setSelectedMoverId(mover.id);
    const already = Boolean(revealedPhones[mover.id]);
    setRevealedPhones((prev) => ({ ...prev, [mover.id]: true }));
    recordLead({
      providerId: (mover as any).providerId,
      listingId: mover.id,
      listingTitle: `Home Shifting: ${mover.name}`,
      listerPhone: mover.phone,
      targetRole: 'HOME_SHIFTING',
      targetOwnerName: mover.name,
      customerCity: mover.city,
      type: 'CALL_CLICK',
    });
    if (already || (typeof window !== 'undefined' && window.innerWidth < 768)) {
      window.location.href = `tel:${mover.phone.replace(/[^0-9+]/g, '')}`;
    }
  };

  const handleSendMove = async (mover?: MoverItem | null) => {
    const target = mover || activeMover;
    if (!target) return;
    const user = getActiveUser();
    if (!user) {
      router.push(`/login?redirect=${encodeURIComponent('/movers')}`);
      return;
    }
    setSelectedMoverId(target.id);

    const mKm = parseInt((target.km || '120').replace(/\D/g, ''), 10) || 120;
    const mHp = parseInt((target.helper || '1000').replace(/\D/g, ''), 10) || 1000;
    const targetTotal = (target.baseNum || 4500) + estimatedKm * mKm + helpersCount * mHp;

    let ref = `SF-${Math.floor(10000 + Math.random() * 90000)}`;
    const moveDay = searchState.pickupDate || new Date().toISOString().slice(0, 10);
    try {
      await fetch('/api/movers', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'quote',
          providerId: (target as any).providerId,
          city: target.city,
          serviceType: (target as any).serviceScope || target.category,
          pickupAddress: `${target.city} Pickup`,
          dropoffAddress: `${target.city} Destination (~${estimatedKm} km)`,
          estimatedDistanceKm: estimatedKm,
          truckType: (target as any).vehicleSizeTier || target.trucks,
          helpersCount,
          quotedPricePkr: targetTotal,
          customerPhone: user.phone,
        }),
      }).catch(() => {});

      const res = await fetch('/api/bookings', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          listerId: (target as any).providerId,
          listingId: target.id,
          listingTitle: `${target.name} (${target.trucks})`,
          serviceType: 'HOME_SHIFTING',
          startDate: moveDay,
          endDate: moveDay,
          pickupLocation: target.city,
          dropoffLocation: `${target.city} (~${estimatedKm} km)`,
          totalAmountPkr: targetTotal,
          specialRequests: `${target.category} · ~${estimatedKm} km · ${helpersCount} helper(s)`,
        }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.booking?.booking_reference) {
        ref = String(data.booking.booking_reference);
      }
    } catch {}

    recordLead({
      providerId: (target as any).providerId,
      listingId: target.id,
      listingTitle: `Move Request to ${target.name}`,
      listerPhone: target.phone,
      targetRole: 'HOME_SHIFTING',
      targetOwnerName: target.name,
      customerCity: target.city,
      type: 'BOOKING_REQUEST',
    });

    window.location.href = `/request-sent?type=movers&ref=${ref}&name=${encodeURIComponent(
      target.name
    )}&rate=${encodeURIComponent(formatPrice(targetTotal))}&route=${encodeURIComponent(
      `${target.city} (~${estimatedKm} km, ${helpersCount} helpers)`
    )}`;
  };

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--ink)] flex flex-col pb-24 md:pb-0">
      <AppHeader />

      {/* Search & Distance/Helpers Bar */}
      <div className="bg-[var(--card)] border-b border-[var(--line)]">
        <div className="max-w-[1240px] mx-auto px-4 sm:px-6 py-3">
          <div className="md:hidden">
            <button
              type="button"
              onClick={() => setMobileSearchOpen((v) => !v)}
              className="w-full min-h-[50px] px-3.5 py-2 rounded-2xl bg-[var(--bg)] border border-[var(--line)] flex items-center justify-between gap-2 text-left cursor-pointer"
            >
              <span className="text-sm font-semibold text-[var(--ink)] truncate">
                {searchState.city === 'ALL' ? t('All of Pakistan', 'Poora Pakistan') : searchState.city} ·{' '}
                {estimatedKm} km · {helpersCount} {t('helpers', 'mazdoor')}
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
                  liveCount={loadingMovers ? null : filteredMovers.length}
                  loadingCount={loadingMovers}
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
              liveCount={loadingMovers ? null : filteredMovers.length}
              loadingCount={loadingMovers}
              showServiceTabs={false}
              floating={false}
            />
          </div>
        </div>
      </div>

      <main className="flex-1 max-w-[1240px] w-full mx-auto px-4 sm:px-6 py-6 md:py-8 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_360px] gap-6 items-start">
        {/* Left: Mover Fleet Cards */}
        <div className="space-y-4">
          <div>
            <h1 className="font-heading font-extrabold text-2xl md:text-3xl text-[var(--ink)]">
              {t('Home shifting & movers', 'Ghar aur daftar shifting')}
            </h1>
            <p className="text-sm text-[var(--mut)] mt-0.5">
              {t(
                'Trucks and helpers priced clearly by start fare, km and helpers.',
                'Shuru ka kiraya, km aur mazdoor ke hisaab se saaf qeemat.'
              )}
            </p>
          </div>

          {loadingMovers ? (
            <div className="space-y-3.5">
              {[0, 1, 2].map((k) => (
                <div key={k} className="rido-skeleton h-[180px]" />
              ))}
            </div>
          ) : filteredMovers.length === 0 ? (
            <div className="rido-card p-10 text-center space-y-3">
              <Truck className="w-10 h-10 text-[var(--a)] mx-auto" />
              <h3 className="font-heading font-bold text-lg text-[var(--ink)]">
                {t('No movers match this filter yet', 'Is filter mein abhi koi mover nahi')}
              </h3>
              <button
                type="button"
                onClick={() =>
                  setSearchState((p) => ({ ...p, city: 'ALL', truckSize: 'ALL', keyword: '' }))
                }
                className="min-h-[46px] px-5 rounded-2xl bg-[var(--g)] text-white font-heading font-bold text-sm cursor-pointer"
              >
                {t('Show all movers', 'Sab movers dikhayein')}
              </button>
            </div>
          ) : (
            <div className="space-y-3.5">
              {filteredMovers.map((m) => {
                const isSelected = activeMover?.id === m.id;
                const isTopTrusted = Boolean((m as any).isTopTrusted);
                const isFeatured = Boolean((m as any).isFeaturedDb);
                const isVerified = Boolean((m as any).isVerified);
                const mKm = parseInt((m.km || '120').replace(/\D/g, ''), 10) || 120;
                const mHp = parseInt((m.helper || '1000').replace(/\D/g, ''), 10) || 1000;
                const mEst = (m.baseNum || 4500) + estimatedKm * mKm + helpersCount * mHp;
                const hasImg = Array.isArray((m as any).images) && (m as any).images.length > 0;

                return (
                  <div
                    key={m.id}
                    onClick={() => setSelectedMoverId(m.id)}
                    className={`rido-card p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-[120px_1fr_auto] gap-4 items-center transition cursor-pointer ${
                      isSelected
                        ? 'border-2 border-[var(--a)] bg-[var(--mint)]/35'
                        : isTopTrusted
                        ? 'ring-2 ring-[#FFB020]'
                        : 'hover:border-[var(--a)]'
                    }`}
                  >
                    {/* Truck Visual */}
                    <div className="h-32 sm:h-28 rounded-2xl rido-vehicle-stage overflow-hidden flex items-center justify-center">
                      {hasImg ? (
                        <img
                          src={(m as any).images[0]}
                          alt={m.trucks}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <img
                          src={resolveFallbackVehicleWebp(m.trucks || 'truck', 'yellow')}
                          alt={m.trucks}
                          className="w-24 h-20 object-contain"
                        />
                      )}
                    </div>

                    {/* Info */}
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 flex-wrap min-w-0">
                          {isTopTrusted && (
                            <span className="px-2 py-0.5 rounded-lg bg-[#0F1B2D] text-[#FFB020] text-[10px] font-extrabold">
                              👑 #1 Trusted
                            </span>
                          )}
                          {isFeatured && !isTopTrusted && (
                            <span className="px-2 py-0.5 rounded-lg bg-[#FFB020] text-[#1A1A1A] text-[10px] font-extrabold">
                              ★ Featured
                            </span>
                          )}
                          <Link
                            href={`/movers/${m.id}`}
                            prefetch={true}
                            onClick={(e) => {
                              e.stopPropagation();
                              primeInstantEntity('mover', m.id, m);
                            }}
                            className="font-heading font-bold text-lg text-[var(--ink)] hover:text-[var(--a)] truncate"
                          >
                            {m.name}
                          </Link>
                          <BlueVerifiedBadge verified={isVerified} />
                          <span className="px-2 py-0.5 rounded-lg bg-[var(--seg)] text-[var(--mut)] text-xs font-semibold">
                            {m.city}
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={(e) => handleToggleSaveMover(e, m)}
                          aria-label="Save mover"
                          className="w-9 h-9 rounded-full bg-[var(--bg)] border border-[var(--line)] flex items-center justify-center shrink-0 cursor-pointer"
                        >
                          <Heart
                            className={`w-4 h-4 ${
                              savedMoverIds.includes(m.id)
                                ? 'fill-[#C62F3B] text-[#C62F3B]'
                                : 'text-[var(--mut)]'
                            }`}
                          />
                        </button>
                      </div>

                      <p className="text-sm text-[var(--mut)]">{m.trucks}</p>

                      <div className="flex items-baseline gap-2 flex-wrap pt-0.5">
                        <strong className="font-heading font-extrabold text-xl text-[var(--ink)]">
                          {formatPrice(mEst)}
                        </strong>
                        <span className="text-xs text-[var(--mut)]">
                          ({m.base} start + {estimatedKm} km + {helpersCount} {t('helpers', 'mazdoor')})
                        </span>
                      </div>
                    </div>

                    {/* Actions */}
                    <div
                      className="flex flex-col gap-2 sm:w-56 shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void handleSendMove(m)}
                          className="flex-1 min-h-[42px] px-3 rounded-xl bg-[var(--g)] text-white font-heading font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <span>{t('Book Move', 'Book karein')}</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                        <Link
                          href={`/movers/${m.id}`}
                          prefetch={true}
                          onClick={() => primeInstantEntity('mover', m.id, m)}
                          className="min-h-[42px] px-3 rounded-xl border border-[var(--line)] bg-[var(--bg)] text-[var(--ink)] font-bold text-xs flex items-center justify-center gap-1"
                        >
                          <Eye className="w-3.5 h-3.5 text-[var(--mut)]" />
                          <span>{t('Details', 'Tafseel')}</span>
                        </Link>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => handleCall(m)}
                          className="min-h-[40px] px-2 rounded-xl bg-[var(--mint)] text-[var(--gd)] font-heading font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Phone className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">{revealedPhones[m.id] ? m.phone : t('Call', 'Call')}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleWhatsApp(m)}
                          className="min-h-[40px] px-2 rounded-xl bg-[#25D366]/15 border border-[#25D366]/40 text-[var(--ink)] font-heading font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <WhatsAppIcon className="w-4 h-4 text-[#25D366] shrink-0" />
                          <span>WhatsApp</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Sticky Live Moving Estimator Card (Fixed: never says "Send Move Request to No"!) */}
        <aside className="lg:sticky lg:top-24 rido-card p-5 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-[var(--line)]">
            <span className="font-heading font-bold text-sm text-[var(--ink)]">
              {t('Instant Move Estimate', 'Shifting ka andazan kiraya')}
            </span>
            {activeMover && (
              <span className="px-2.5 py-0.5 rounded-lg bg-[var(--mint)] text-[var(--gd)] text-xs font-bold truncate max-w-[140px]">
                {activeMover.name}
              </span>
            )}
          </div>

          {/* Distance Slider */}
          <div className="space-y-1">
            <div className="flex justify-between text-xs font-semibold text-[var(--ink)]">
              <span>{t('Distance', 'Faasla')}</span>
              <strong className="text-[var(--a)] font-extrabold">{estimatedKm} km</strong>
            </div>
            <input suppressHydrationWarning
              type="range"
              min="5"
              max="100"
              step="5"
              value={estimatedKm}
              onChange={(e) =>
                setSearchState((p) => ({ ...p, distanceKm: parseInt(e.target.value, 10) }))
              }
              className="w-full accent-[var(--a)] cursor-pointer"
            />
          </div>

          {/* Helpers Quick Pills */}
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs font-semibold text-[var(--ink)]">
              <span>{t('Helpers / Loaders', 'Mazdoor')}</span>
              <strong className="text-[var(--a)] font-extrabold">
                {helpersCount === 0 ? t('Truck only', 'Sirf truck') : `${helpersCount}`}
              </strong>
            </div>
            <div className="grid grid-cols-5 gap-1.5">
              {[0, 1, 2, 4, 6].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setSearchState((p) => ({ ...p, helpers: n }))}
                  className={`min-h-[40px] rounded-xl text-xs font-bold border cursor-pointer ${
                    helpersCount === n
                      ? 'bg-[var(--g)] border-[var(--g)] text-white'
                      : 'bg-[var(--bg)] border-[var(--line)] text-[var(--ink)]'
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>

          {/* Estimated Total */}
          <div className="p-4 rounded-2xl bg-[var(--mint)] text-center space-y-1">
            <span className="text-xs font-semibold text-[var(--mut)] block">
              {t('Estimated total (pay in hand)', 'Andazan kul kiraya (haath mein dein)')}
            </span>
            <strong className="block font-heading font-extrabold text-3xl text-[var(--ink)]">
              {formatPrice(estimatedCost)}
            </strong>
          </div>

          {/* Primary Action Button — Safe when 0 movers or loading! */}
          <button
            type="button"
            disabled={!activeMover || loadingMovers}
            onClick={() => void handleSendMove(activeMover)}
            className="w-full min-h-[50px] px-4 rounded-2xl bg-[var(--g)] disabled:opacity-45 text-white font-heading font-bold text-sm flex items-center justify-center gap-2 cursor-pointer transition"
          >
            <span>
              {loadingMovers
                ? t('Loading movers...', 'Movers load ho rahe hain...')
                : activeMover
                ? `${t('Send Move Request to', 'Request bhejein:')} ${activeMover.name}`
                : t('Select a mover above', 'Upar se mover chunein')}
            </span>
            {activeMover && <ArrowRight className="w-4 h-4 shrink-0" />}
          </button>

          {activeMover && (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleCall(activeMover)}
                className="min-h-[44px] rounded-xl bg-[var(--bg)] border border-[var(--line)] font-heading font-bold text-xs text-[var(--ink)] flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Phone className="w-3.5 h-3.5 text-[var(--a)]" />
                <span className="truncate">
                  {revealedPhones[activeMover.id] ? activeMover.phone : t('Call', 'Call')}
                </span>
              </button>
              <button
                type="button"
                onClick={() => handleWhatsApp(activeMover)}
                className="min-h-[44px] rounded-xl bg-[#25D366]/15 border border-[#25D366]/40 font-heading font-bold text-xs text-[var(--ink)] flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <WhatsAppIcon className="w-4 h-4 text-[#25D366]" />
                <span>WhatsApp</span>
              </button>
            </div>
          )}
        </aside>
      </main>

      <AppFooter />
      <MobileNavBar />
    </div>
  );
}

export default function MoversPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[var(--bg)]" />}>
      <MoversPageContent />
    </Suspense>
  );
}
