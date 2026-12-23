'use client';

import React, { useEffect, useState } from 'react';
import {
  X,
  CheckCircle2,
  XCircle,
  Pause,
  Play,
  Crown,
  Sparkles,
  UserCheck,
  CreditCard,
  MapPin,
  Phone,
  Mail,
  ExternalLink,
  AlertTriangle,
  Edit3,
} from 'lucide-react';
import { BlueVerifiedBadge } from '@/components/BlueVerifiedBadge';
import { ConciergeTabMode } from '@/components/ConciergePartnerManagerModal';

const CATEGORY_META: Record<
  string,
  { label: string; icon: string; badgeClass: string }
> = {
  CAR_RENTAL: {
    label: 'Rent-a-Car Fleet',
    icon: '🚗',
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  },
  DRIVER: {
    label: 'Driver / Captain',
    icon: '👨‍✈️',
    badgeClass: 'bg-sky-50 text-sky-800 border-sky-200',
  },
  CITY_TO_CITY: {
    label: 'City-to-City Route',
    icon: '🛣️',
    badgeClass: 'bg-teal-50 text-teal-800 border-teal-200',
  },
  PICK_AND_DROP: {
    label: 'Pick & Drop Shuttle',
    icon: '🚌',
    badgeClass: 'bg-violet-50 text-violet-800 border-violet-200',
  },
  SHIFTING: {
    label: 'Movers & Cargo',
    icon: '📦',
    badgeClass: 'bg-orange-50 text-orange-800 border-orange-200',
  },
};

export interface ListingInspectionApprovalModalProps {
  listing: any | null;
  isSuperAdmin: boolean;
  canManageListings: boolean;
  canGrantFeatured: boolean;
  busy?: boolean;
  onClose: () => void;
  onRunOperation: (
    listing: any,
    operation:
      | 'APPROVE'
      | 'REJECT'
      | 'PAUSE'
      | 'RESUME'
      | 'FEATURE'
      | 'UNFEATURE'
      | 'PIN_TOP_TRUSTED'
      | 'UNPIN_TOP_TRUSTED',
    reason?: string
  ) => Promise<void> | void;
  onOpenPartnerConcierge?: (partnerId: string, tab: ConciergeTabMode) => void;
}

export function ListingInspectionApprovalModal({
  listing,
  isSuperAdmin,
  canManageListings,
  canGrantFeatured,
  busy = false,
  onClose,
  onRunOperation,
  onOpenPartnerConcierge,
}: ListingInspectionApprovalModalProps) {
  const [rejectMode, setRejectMode] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [livePartnerSub, setLivePartnerSub] = useState<{
    status: string;
    planName: string | null;
    expiresAt: string | null;
    amountPaidPkr: number | string | null;
    paymentMode: string | null;
    isVerifiedPartner: boolean;
    partnerName?: string | null;
    partnerContact?: string | null;
    partnerPhone?: string | null;
    partnerEmail?: string | null;
  } | null>(null);
  const [subSyncing, setSubSyncing] = useState(false);

  const resolvedPartnerId = listing
    ? String(listing.partner_id || listing.owner_id || listing.user_id || listing.provider_id || '').trim()
    : '';
  const hasPreloadedSubTruth = Boolean(
    listing &&
    listing.subscription_status !== undefined &&
    listing.subscription_status !== null
  );

  useEffect(() => {
    setRejectMode(false);
    setRejectReason('');
    setActiveImageIdx(0);
    setLivePartnerSub(null);

    if (!resolvedPartnerId || !/^[0-9a-f-]{36}$/i.test(resolvedPartnerId)) {
      setSubSyncing(false);
      return;
    }

    let cancelled = false;
    setSubSyncing(!hasPreloadedSubTruth);

    fetch(`/api/admin/concierge?partnerId=${encodeURIComponent(resolvedPartnerId)}&t=${Date.now()}`, {
      cache: 'no-store',
      credentials: 'include',
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (cancelled || !data?.success) return;
        const sub = data.activeSubscription;
        const p = data.partner || {};
        if (!sub) {
          setLivePartnerSub({
            status: 'UNSUBSCRIBED',
            planName: null,
            expiresAt: null,
            amountPaidPkr: null,
            paymentMode: null,
            isVerifiedPartner: false,
            partnerName: p.business_name || p.full_name || null,
            partnerContact: p.full_name || null,
            partnerPhone: p.phone || null,
            partnerEmail: p.email || null,
          });
          return;
        }
        const rawStatus = String(sub.effective_status || sub.status || 'UNSUBSCRIBED').toUpperCase();
        const expMs = sub.expires_at ? new Date(sub.expires_at).getTime() : null;
        const effectiveStatus =
          rawStatus === 'ACTIVE' && expMs !== null && expMs <= Date.now()
            ? 'EXPIRED'
            : rawStatus;
        setLivePartnerSub({
          status: effectiveStatus,
          planName: sub.effective_plan_name || sub.plan_name || null,
          expiresAt: sub.expires_at || null,
          amountPaidPkr: sub.amount_paid_pkr ?? null,
          paymentMode: sub.payment_mode || null,
          isVerifiedPartner: Boolean(sub.effective_verified_badge && effectiveStatus === 'ACTIVE'),
          partnerName: p.business_name || p.full_name || null,
          partnerContact: p.full_name || null,
          partnerPhone: p.phone || null,
          partnerEmail: p.email || null,
        });
      })
      .catch(() => { })
      .finally(() => {
        if (!cancelled) setSubSyncing(false);
      });

    return () => {
      cancelled = true;
    };
  }, [listing?.id, resolvedPartnerId, hasPreloadedSubTruth]);

  if (!listing) return null;

  const serviceCat =
    listing.service_category ||
    (listing._serviceEndpoint === 'drivers'
      ? 'DRIVER'
      : listing._serviceEndpoint === 'intercity'
        ? 'CITY_TO_CITY'
        : listing._serviceEndpoint === 'shuttles'
          ? 'PICK_AND_DROP'
          : listing._serviceEndpoint === 'movers'
            ? 'SHIFTING'
            : 'CAR_RENTAL');

  const catMeta = CATEGORY_META[serviceCat] || CATEGORY_META.CAR_RENTAL;
  const modStatus = String(
    listing.moderation_status || listing.approval_status || 'PENDING_APPROVAL'
  ).toUpperCase();
  const isLive = !listing.is_paused && modStatus === 'APPROVED';

  const rawSubStatus = String(
    livePartnerSub ? livePartnerSub.status : listing.subscription_status || 'UNSUBSCRIBED'
  ).toUpperCase();
  const effectiveExpRaw = livePartnerSub
    ? livePartnerSub.expiresAt
    : listing.subscription_expires_at;
  const subExpDate = effectiveExpRaw ? new Date(effectiveExpRaw) : null;
  const subStatus =
    rawSubStatus === 'ACTIVE' && subExpDate && subExpDate.getTime() <= Date.now()
      ? 'EXPIRED'
      : rawSubStatus;
  const hasActiveNonExpiredSub =
    !subSyncing &&
    subStatus === 'ACTIVE' &&
    (!subExpDate || subExpDate.getTime() > Date.now());

  const effectivePlanName = livePartnerSub
    ? livePartnerSub.planName
    : listing.subscription_plan_name;
  const effectiveAmountPkr = livePartnerSub
    ? livePartnerSub.amountPaidPkr
    : listing.subscription_amount_pkr;
  const effectivePaymentMode = livePartnerSub
    ? livePartnerSub.paymentMode
    : listing.subscription_payment_mode;

  const partnerName =
    livePartnerSub?.partnerName ||
    listing.partner_name ||
    listing.business_name ||
    listing.owner_name ||
    'Partner';
  const partnerContact =
    livePartnerSub?.partnerContact ||
    listing.partner_contact_name ||
    listing.owner_name ||
    partnerName;
  const partnerPhone =
    livePartnerSub?.partnerPhone ||
    listing.partner_phone ||
    listing.owner_phone ||
    listing.phone ||
    '';
  const partnerEmail = livePartnerSub?.partnerEmail || listing.partner_email || '';
  const partnerId = resolvedPartnerId;
  const isVerifiedPartner =
    hasActiveNonExpiredSub &&
    (livePartnerSub
      ? livePartnerSub.isVerifiedPartner
      : Boolean(listing.is_verified_partner) ||
      (Number(listing.partner_featured_quota || 0) > 0 &&
        Boolean(listing.partner_verified_badge)));

  const images: string[] = Array.isArray(listing.image_gallery)
    ? listing.image_gallery.filter(Boolean)
    : [];

  const ratePkr = Number(
    listing.rate_pkr ??
    listing.daily_rate_pkr ??
    listing.daily_12h_rate_pkr ??
    listing.per_seat_fare_pkr ??
    listing.monthly_fare_pkr ??
    listing.base_rate_pkr ??
    0
  );
  const rateUnit =
    listing.rate_unit ||
    (serviceCat === 'DRIVER'
      ? '12h day'
      : serviceCat === 'CITY_TO_CITY'
        ? 'seat'
        : serviceCat === 'PICK_AND_DROP'
          ? 'month'
          : serviceCat === 'SHIFTING'
            ? 'base trip'
            : 'day');

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-[#101828]/75 backdrop-blur-xs p-0 sm:p-4 overflow-hidden"
      onClick={onClose}
    >
      <div
        className="rido-app-sheet bg-white border border-slate-200 w-full sm:max-w-3xl rounded-t-3xl sm:rounded-3xl shadow-2xl max-h-[92dvh] sm:max-h-[90vh] flex flex-col overflow-hidden text-[#101828]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header */}
        <div className="bg-[#101828] text-white px-5 py-4 flex items-start justify-between gap-3 shrink-0">
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2.5 py-0.5 rounded-md bg-[#0B6B4F] text-white text-[10px] font-black uppercase tracking-wider">
                Listing Verification &amp; Inspection
              </span>
              <span className="px-2 py-0.5 rounded-md bg-white/15 text-white text-[11px] font-bold">
                {catMeta.icon} {catMeta.label}
              </span>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[10px] font-black ${isLive
                  ? 'bg-emerald-400 text-slate-950'
                  : modStatus === 'REJECTED'
                    ? 'bg-rose-500 text-white'
                    : 'bg-amber-400 text-slate-950'
                  }`}
              >
                {isLive ? 'LIVE ON MARKETPLACE' : listing.is_paused && modStatus === 'APPROVED' ? 'PAUSED' : modStatus}
              </span>
              {listing.is_top_trusted && (
                <span className="px-2 py-0.5 rounded-full bg-amber-300 text-slate-950 text-[10px] font-black">
                  👑 #1 TOP TRUSTED
                </span>
              )}
            </div>
            <h3 className="font-extrabold text-base sm:text-lg text-white truncate">
              {listing.title || 'Marketplace Listing'}
            </h3>
            <p className="text-xs text-slate-300 font-mono">
              Listing ID: {String(listing.id).slice(0, 12)} · City: {listing.city || 'Pakistan'} · Rate: PKR{' '}
              {ratePkr.toLocaleString()}/{rateUnit}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer shrink-0"
            title="Close inspection (row stays highlighted in list)"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 text-xs">
          {/* 1. PARTNER IDENTITY & SUBSCRIPTION HEALTH CARD (MANDATORY BEFORE APPROVING) */}
          <div
            className={`p-4 rounded-2xl border-2 space-y-3 ${subSyncing
              ? 'bg-slate-50 border-slate-200'
              : hasActiveNonExpiredSub
                ? 'bg-emerald-50/70 border-emerald-300'
                : 'bg-rose-50/80 border-rose-300'
              }`}
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 border-b border-slate-200/80">
              <div className="space-y-0.5">
                <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 block">
                  1. Listing Owner &amp; Subscription Eligibility
                </span>
                <div className="flex items-center gap-2 flex-wrap">
                  <UserCheck className="w-4 h-4 text-[#0B6B4F]" />
                  <strong className="text-sm font-extrabold text-[#101828]">{partnerName}</strong>
                  {isVerifiedPartner && <BlueVerifiedBadge verified size={14} />}
                  {partnerContact !== partnerName && (
                    <span className="text-slate-600 font-semibold">({partnerContact})</span>
                  )}
                </div>
              </div>

              {onOpenPartnerConcierge && partnerId && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenPartnerConcierge(String(partnerId), hasActiveNonExpiredSub ? 'listings' : 'package');
                  }}
                  className="px-3 py-1.5 rounded-xl bg-[#101828] hover:bg-slate-800 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer self-start sm:self-center"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>
                    {hasActiveNonExpiredSub
                      ? 'Open Partner Profile & All Ads'
                      : 'Activate Partner Package First'}
                  </span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="p-2.5 rounded-xl bg-white border border-slate-200">
                <span className="text-[10px] font-bold text-slate-500 uppercase block">Contact Details</span>
                <div className="font-bold text-[#101828] mt-0.5 flex items-center gap-1">
                  <Phone className="w-3 h-3 text-[#0B6B4F]" />
                  <span className="font-mono">{partnerPhone || 'N/A'}</span>
                </div>
                {partnerEmail && (
                  <div className="text-[11px] text-slate-600 flex items-center gap-1 truncate mt-0.5">
                    <Mail className="w-3 h-3 text-slate-400" />
                    <span className="truncate">{partnerEmail}</span>
                  </div>
                )}
              </div>

              <div className="p-2.5 rounded-xl bg-white border border-slate-200">
                <span className="text-[10px] font-bold text-slate-500 uppercase block">Subscription Status</span>
                {subSyncing ? (
                  <div className="mt-1 space-y-1.5 animate-pulse">
                    <div className="h-4 w-28 bg-slate-200 rounded-full" />
                    <div className="h-3 w-36 bg-slate-100 rounded" />
                  </div>
                ) : (
                  <>
                    <div className="mt-0.5 flex items-center gap-1.5 flex-wrap">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-black ${hasActiveNonExpiredSub
                          ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                          : 'bg-rose-100 text-rose-800 border border-rose-300'
                          }`}
                      >
                        {hasActiveNonExpiredSub ? '✓ ACTIVE & PAID' : `✕ ${subStatus}`}
                      </span>
                      <strong className="text-[#101828] truncate">
                        {effectivePlanName || (hasActiveNonExpiredSub ? 'Active Plan' : 'No Active Plan')}
                      </strong>
                    </div>
                    <span className="text-[11px] text-slate-600 block mt-0.5">
                      {subExpDate
                        ? `Expires: ${subExpDate.toLocaleDateString('en-GB', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}`
                        : 'No expiry recorded'}
                    </span>
                  </>
                )}
              </div>

              <div className="p-2.5 rounded-xl bg-white border border-slate-200">
                <span className="text-[10px] font-bold text-slate-500 uppercase block">Billing &amp; Auto-Pause Rule</span>
                <div className="font-bold text-[#101828] mt-0.5 flex items-center gap-1">
                  <CreditCard className="w-3 h-3 text-slate-600" />
                  <span>
                    {effectiveAmountPkr !== undefined && effectiveAmountPkr !== null
                      ? `PKR ${Number(effectiveAmountPkr).toLocaleString()} (${effectivePaymentMode || 'Verified'})`
                      : 'Protected by Auto-Pause'}
                  </span>
                </div>
                <span className="text-[10px] text-slate-500 block mt-0.5">
                  Auto-pauses automatically when subscription ends.
                </span>
              </div>
            </div>

            {!subSyncing && !hasActiveNonExpiredSub && (
              <div className="p-3 rounded-xl bg-rose-100 border border-rose-300 text-rose-950 font-bold flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-700 shrink-0 mt-0.5" />
                <span>
                  Approval Blocked: Partner&apos;s subscription is currently <strong>{subStatus}</strong>. Activate or extend their subscription package first — unsubscribed listings cannot go live on the marketplace.
                </span>
              </div>
            )}
          </div>

          {/* 2. PHOTOS & MEDIA GALLERY */}
          {images.length > 0 && (
            <div className="space-y-2">
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 block">
                2. Uploaded Listing Photos ({images.length})
              </span>
              <div className="rounded-2xl border border-slate-200 bg-slate-100 overflow-hidden max-h-72 flex items-center justify-center">
                <img
                  src={images[activeImageIdx] || images[0]}
                  alt={listing.title || 'Listing preview'}
                  className="w-full max-h-72 object-contain"
                />
              </div>
              {images.length > 1 && (
                <div className="flex items-center gap-2 overflow-x-auto pb-1">
                  {images.map((url, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setActiveImageIdx(idx)}
                      className={`w-20 h-14 rounded-xl overflow-hidden border-2 shrink-0 cursor-pointer ${idx === activeImageIdx ? 'border-[#0B6B4F] ring-2 ring-emerald-200' : 'border-slate-200 opacity-75'
                        }`}
                    >
                      <img src={url} alt={`Thumb ${idx + 1}`} className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 3. COMPLETE CATEGORY-SPECIFIC LISTING SPECIFICATIONS */}
          <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50 space-y-3">
            <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 block">
              3. Complete Listing Specifications ({catMeta.label})
            </span>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div className="p-2.5 rounded-xl bg-white border border-slate-200">
                <span className="text-[10px] text-slate-500 font-bold block">Listing Title</span>
                <strong className="text-[#101828]">{listing.title}</strong>
              </div>
              <div className="p-2.5 rounded-xl bg-white border border-slate-200">
                <span className="text-[10px] text-slate-500 font-bold block">City / Base</span>
                <strong className="text-[#101828] inline-flex items-center gap-1">
                  <MapPin className="w-3 h-3 text-[#0B6B4F]" />
                  {listing.city || 'Pakistan'}
                </strong>
              </div>
              <div className="p-2.5 rounded-xl bg-white border border-slate-200">
                <span className="text-[10px] text-slate-500 font-bold block">Primary Rate</span>
                <strong className="text-[#0B6B4F] font-mono text-sm">
                  PKR {ratePkr.toLocaleString()} / {rateUnit}
                </strong>
              </div>

              {serviceCat === 'CAR_RENTAL' && (
                <>
                  <div className="p-2.5 rounded-xl bg-white border border-slate-200">
                    <span className="text-[10px] text-slate-500 font-bold block">Brand / Model / Year</span>
                    <strong className="text-[#101828]">
                      {listing.brand || '—'} {listing.model || ''} ({listing.model_year || '—'})
                    </strong>
                  </div>
                  <div className="p-2.5 rounded-xl bg-white border border-slate-200">
                    <span className="text-[10px] text-slate-500 font-bold block">Transmission &amp; Fuel</span>
                    <strong className="text-[#101828]">
                      {listing.transmission || 'Automatic'} · {listing.fuel_type || 'Petrol'}
                    </strong>
                  </div>
                  <div className="p-2.5 rounded-xl bg-white border border-slate-200">
                    <span className="text-[10px] text-slate-500 font-bold block">Driver Mode &amp; Reg #</span>
                    <strong className="text-[#101828]">
                      {listing.service_scope || (listing.with_driver ? 'WITH_DRIVER' : 'SELF_DRIVE')}{' '}
                      {listing.registration_number ? `· ${listing.registration_number}` : ''}
                    </strong>
                  </div>
                  <div className="p-2.5 rounded-xl bg-white border border-slate-200">
                    <span className="text-[10px] text-slate-500 font-bold block">Weekly / Monthly Rate</span>
                    <strong className="text-[#101828] font-mono">
                      PKR {Number(listing.weekly_rate_pkr || 0).toLocaleString()} / PKR{' '}
                      {Number(listing.monthly_rate_pkr || 0).toLocaleString()}
                    </strong>
                  </div>
                  <div className="p-2.5 rounded-xl bg-white border border-slate-200 col-span-2">
                    <span className="text-[10px] text-slate-500 font-bold block">Pickup Location</span>
                    <strong className="text-[#101828]">{listing.pickup_address || listing.city || '—'}</strong>
                  </div>
                </>
              )}

              {serviceCat === 'DRIVER' && (
                <>
                  <div className="p-2.5 rounded-xl bg-white border border-slate-200">
                    <span className="text-[10px] text-slate-500 font-bold block">Driving Experience</span>
                    <strong className="text-[#101828]">{listing.experience_years ?? 5} Years</strong>
                  </div>
                  <div className="p-2.5 rounded-xl bg-white border border-slate-200">
                    <span className="text-[10px] text-slate-500 font-bold block">License Category</span>
                    <strong className="text-[#101828]">{listing.license_category || 'LTV / Motorcar'}</strong>
                  </div>
                  <div className="p-2.5 rounded-xl bg-white border border-slate-200">
                    <span className="text-[10px] text-slate-500 font-bold block">Hourly / Monthly Rate</span>
                    <strong className="text-[#101828] font-mono">
                      PKR {Number(listing.hourly_rate_pkr || 0).toLocaleString()}/hr · PKR{' '}
                      {Number(listing.monthly_rate_pkr || 0).toLocaleString()}/mo
                    </strong>
                  </div>
                </>
              )}

              {serviceCat === 'CITY_TO_CITY' && (
                <>
                  <div className="p-2.5 rounded-xl bg-white border border-slate-200">
                    <span className="text-[10px] text-slate-500 font-bold block">Route (Origin → Destination)</span>
                    <strong className="text-[#101828]">
                      {listing.origin_city || listing.city} → {listing.destination_city || '—'}
                    </strong>
                  </div>
                  <div className="p-2.5 rounded-xl bg-white border border-slate-200">
                    <span className="text-[10px] text-slate-500 font-bold block">Full Car Private Fare</span>
                    <strong className="text-[#101828] font-mono">
                      PKR {Number(listing.full_car_fare_pkr || 0).toLocaleString()}
                    </strong>
                  </div>
                  <div className="p-2.5 rounded-xl bg-white border border-slate-200">
                    <span className="text-[10px] text-slate-500 font-bold block">Vehicle &amp; Seats</span>
                    <strong className="text-[#101828]">
                      {listing.sub_type || listing.vehicle_type || 'Sedan'} · {listing.available_seats ?? listing.total_seats ?? 4} Seats
                    </strong>
                  </div>
                  <div className="p-2.5 rounded-xl bg-white border border-slate-200 col-span-2 sm:col-span-3">
                    <span className="text-[10px] text-slate-500 font-bold block">Pickup / Drop Points &amp; Schedule</span>
                    <strong className="text-[#101828]">
                      {listing.pickup_point || 'City Center'} → {listing.drop_point || 'Destination'} ({listing.schedule_label || 'Daily'})
                    </strong>
                  </div>
                </>
              )}

              {serviceCat === 'PICK_AND_DROP' && (
                <>
                  <div className="p-2.5 rounded-xl bg-white border border-slate-200">
                    <span className="text-[10px] text-slate-500 font-bold block">Vehicle &amp; Seats</span>
                    <strong className="text-[#101828]">
                      {listing.sub_type || 'Hiace / Coaster'} · {listing.available_seats ?? listing.total_seats ?? 12} Seats
                    </strong>
                  </div>
                  <div className="p-2.5 rounded-xl bg-white border border-slate-200">
                    <span className="text-[10px] text-slate-500 font-bold block">Timings</span>
                    <strong className="text-[#101828]">
                      {listing.morning_time_label || 'Morning'} / {listing.evening_time_label || 'Evening'}
                    </strong>
                  </div>
                  <div className="p-2.5 rounded-xl bg-white border border-slate-200">
                    <span className="text-[10px] text-slate-500 font-bold block">Daily Fare</span>
                    <strong className="text-[#101828] font-mono">
                      PKR {Number(listing.daily_fare_pkr || 0).toLocaleString()}
                    </strong>
                  </div>
                  <div className="p-2.5 rounded-xl bg-white border border-slate-200 col-span-2 sm:col-span-3">
                    <span className="text-[10px] text-slate-500 font-bold block">Pickup &amp; Dropoff Stops</span>
                    <strong className="text-[#101828]">
                      Pickup:{' '}
                      {Array.isArray(listing.pickup_stops)
                        ? listing.pickup_stops.join(', ')
                        : listing.pickup_stops || '—'}{' '}
                      | Drop:{' '}
                      {Array.isArray(listing.dropoff_stops)
                        ? listing.dropoff_stops.join(', ')
                        : listing.dropoff_stops || '—'}
                    </strong>
                  </div>
                </>
              )}

              {serviceCat === 'SHIFTING' && (
                <>
                  <div className="p-2.5 rounded-xl bg-white border border-slate-200">
                    <span className="text-[10px] text-slate-500 font-bold block">Vehicle Size Tier</span>
                    <strong className="text-[#101828]">{listing.sub_type || 'Shehzore / Mazda'}</strong>
                  </div>
                  <div className="p-2.5 rounded-xl bg-white border border-slate-200">
                    <span className="text-[10px] text-slate-500 font-bold block">Per KM Rate</span>
                    <strong className="text-[#101828] font-mono">
                      PKR {Number(listing.per_km_rate_pkr || 0).toLocaleString()}/km
                    </strong>
                  </div>
                  <div className="p-2.5 rounded-xl bg-white border border-slate-200">
                    <span className="text-[10px] text-slate-500 font-bold block">Labour Helpers</span>
                    <strong className="text-[#101828]">
                      Up to {listing.max_helpers ?? 4} helpers (PKR {Number(listing.per_helper_rate_pkr || 0).toLocaleString()}/helper)
                    </strong>
                  </div>
                </>
              )}
            </div>

            {(listing.description || listing.bio) && (
              <div className="p-3 rounded-xl bg-white border border-slate-200">
                <span className="text-[10px] text-slate-500 font-bold uppercase block mb-1">
                  Partner Description / Notes
                </span>
                <p className="text-slate-700 leading-relaxed whitespace-pre-wrap">
                  {listing.description || listing.bio}
                </p>
              </div>
            )}

            {listing.youtube_url && (
              <a
                href={listing.youtube_url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-sky-700 hover:underline font-bold"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Watch Attached YouTube Walkthrough Video</span>
              </a>
            )}

            {(listing.moderation_note || listing.pause_reason) && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-950">
                <strong className="block text-[11px]">Previous Moderation / Pause Note:</strong>
                <span>{listing.moderation_note || listing.pause_reason}</span>
              </div>
            )}
          </div>

          {/* Optional Reject Reason Box */}
          {rejectMode && (
            <div className="p-4 rounded-2xl border-2 border-rose-300 bg-rose-50 space-y-2.5">
              <label className="font-extrabold text-rose-950 block">
                Enter Rejection / Changes Needed Reason (Sent to Partner Notification):
              </label>
              <textarea suppressHydrationWarning
                rows={2}
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="e.g. Please upload clear vehicle photos and remove phone number from title."
                className="w-full p-2.5 rounded-xl border border-rose-300 bg-white text-[#101828] font-medium outline-none focus:border-rose-600"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setRejectMode(false)}
                  className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-slate-700 font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    onRunOperation(
                      listing,
                      'REJECT',
                      rejectReason.trim() || 'Listing requires changes before publishing.'
                    )
                  }
                  className="px-4 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-extrabold cursor-pointer disabled:opacity-50"
                >
                  {busy ? 'Rejecting...' : 'Confirm Reject & Notify Partner'}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Sticky Action Footer */}
        <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 flex-wrap">
            {isSuperAdmin && isLive && (
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  onRunOperation(
                    listing,
                    listing.is_top_trusted ? 'UNPIN_TOP_TRUSTED' : 'PIN_TOP_TRUSTED'
                  )
                }
                className={`h-9 px-3.5 rounded-xl font-extrabold text-xs flex items-center gap-1.5 cursor-pointer border transition ${listing.is_top_trusted
                  ? 'bg-amber-100 border-amber-400 text-amber-950 hover:bg-amber-200'
                  : 'bg-white border-indigo-300 text-indigo-900 hover:bg-indigo-50'
                  }`}
              >
                <Crown className="w-3.5 h-3.5 text-amber-600" />
                <span>
                  {listing.is_top_trusted
                    ? 'Unpin #1 Top Trusted'
                    : `Pin #1 Top Trusted in ${catMeta.label}`}
                </span>
              </button>
            )}

            {canGrantFeatured && isLive && (
              <button
                type="button"
                disabled={busy}
                onClick={() => onRunOperation(listing, listing.is_featured ? 'UNFEATURE' : 'FEATURE')}
                className="h-9 px-3 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-950 font-bold text-xs flex items-center gap-1 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                <span>{listing.is_featured ? 'Remove Featured' : 'Mark Featured'}</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 flex-wrap ml-auto">
            {canManageListings && !rejectMode && (
              <button
                type="button"
                disabled={busy}
                onClick={() => setRejectMode(true)}
                className="h-10 px-3.5 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-800 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
              >
                <XCircle className="w-4 h-4" />
                <span>Reject</span>
              </button>
            )}

            {canManageListings && modStatus === 'APPROVED' && (
              <button
                type="button"
                disabled={busy || (listing.is_paused && !hasActiveNonExpiredSub)}
                onClick={() => onRunOperation(listing, listing.is_paused ? 'RESUME' : 'PAUSE')}
                className="h-10 px-3.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 font-bold text-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
              >
                {listing.is_paused ? (
                  <>
                    <Play className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Resume Live</span>
                  </>
                ) : (
                  <>
                    <Pause className="w-3.5 h-3.5 text-amber-600" />
                    <span>Pause Listing</span>
                  </>
                )}
              </button>
            )}

            {canManageListings && modStatus !== 'APPROVED' && (
              <button
                type="button"
                disabled={busy || subSyncing || !hasActiveNonExpiredSub}
                onClick={() => onRunOperation(listing, 'APPROVE')}
                title={
                  subSyncing
                    ? 'Verifying live subscription status...'
                    : hasActiveNonExpiredSub
                      ? 'Verified details — approve and publish live'
                      : 'Partner subscription is inactive — activate package first'
                }
                className="h-10 px-5 rounded-xl bg-[#0B6B4F] hover:bg-[#08513C] text-white font-extrabold text-xs flex items-center gap-1.5 shadow-sm cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>
                  {busy
                    ? 'Approving...'
                    : subSyncing
                      ? 'Verifying Subscription...'
                      : hasActiveNonExpiredSub
                        ? '✓ Verified — Approve & Publish Live'
                        : '🔒 Activate Partner Plan First'}
                </span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

