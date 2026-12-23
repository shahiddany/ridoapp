'use client';

import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  Sparkles,
  CheckCircle2,
  PlusCircle,
  Edit3,
  Pause,
  Play,
  Trash2,
  Rocket,
  CreditCard,
  Clock,
  Car,
  AlertCircle,
  Copy,
  Check,
  Crown,
  Eye,
  Search,
} from 'lucide-react';
import { BlueVerifiedBadge } from '@/components/BlueVerifiedBadge';
import { ListingInspectionApprovalModal } from '@/components/ListingInspectionApprovalModal';
import { VehiclePhotoGalleryUploader } from '@/components/VehiclePhotoGalleryUploader';

export type ConciergeTabMode = 'package' | 'featured' | 'listings';

export interface ConciergePermissions {
  isSuperAdmin: boolean;
  canAssignPackage: boolean;
  canGrantFeatured: boolean;
  canManageListings: boolean;
  canDeleteListings: boolean;
}

interface ConciergePartnerManagerModalProps {
  partnerId: string | null;
  initialTab?: ConciergeTabMode;
  permissions: ConciergePermissions;
  onClose: () => void;
  onSuccess?: (message: string) => void;
}

const PAKISTAN_MAJOR_CITIES = [
  'Lahore',
  'Karachi',
  'Islamabad',
  'Rawalpindi',
  'Faisalabad',
  'Multan',
  'Peshawar',
  'Gujranwala',
  'Sialkot',
  'Hyderabad',
  'Quetta',
  'Abbottabad',
  'Murree',
  'Bahawalpur',
  'Sargodha',
];

const CATEGORY_LABELS: Record<string, string> = {
  CAR_RENTAL: 'Rent-a-Car Fleet',
  DRIVER: 'Captain / Chauffeur',
  CITY_TO_CITY: 'City-to-City Operator',
  PICK_AND_DROP: 'Pick & Drop Shuttle',
  SHIFTING: 'Movers & Cargo',
};

export function ConciergePartnerManagerModal({
  partnerId,
  initialTab = 'package',
  permissions,
  onClose,
  onSuccess,
}: ConciergePartnerManagerModalProps) {
  const [activeTab, setActiveTab] = useState<ConciergeTabMode>(initialTab);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [partner, setPartner] = useState<any | null>(null);
  const [activeSub, setActiveSub] = useState<any | null>(null);
  const [availablePlans, setAvailablePlans] = useState<any[]>([]);
  const [listings, setListings] = useState<any[]>([]);

  // --- Tab 1: Package & Extension State ---
  const [pkgSubMode, setPkgSubMode] = useState<'ACTIVATE_PACKAGE' | 'EXTEND_DAYS'>('ACTIVATE_PACKAGE');
  const [selectedPlanId, setSelectedPlanId] = useState('');
  const [pkgName, setPkgName] = useState('');
  const [pkgDurationDays, setPkgDurationDays] = useState(30);
  const [pkgMaxQuota, setPkgMaxQuota] = useState(10);
  const [pkgAmountPkr, setPkgAmountPkr] = useState(3500);
  const [pkgPaymentMode, setPkgPaymentMode] = useState('Company Bank / Raast');
  const [pkgPaymentRef, setPkgPaymentRef] = useState('');
  const [pkgFreeWaiver, setPkgFreeWaiver] = useState(false);
  const [pkgFeaturedQuota, setPkgFeaturedQuota] = useState(0);
  const [pkgFeaturedDays, setPkgFeaturedDays] = useState(30);
  const [extendDaysVal, setExtendDaysVal] = useState(30);
  const [extendReasonVal, setExtendReasonVal] = useState('Complimentary Plan Extension');
  const [tidCopied, setTidCopied] = useState(false);

  // --- Tab 2: Featured Ads & Blue Verified Badge State ---
  const [featSlots, setFeatSlots] = useState(1);
  const [featDurationDays, setFeatDurationDays] = useState(30);
  const [featWeeklyBoosts, setFeatWeeklyBoosts] = useState(3);
  const [featAmountPkr, setFeatAmountPkr] = useState(1500);
  const [featPaymentMode, setFeatPaymentMode] = useState('Company Bank / Raast');
  const [featPaymentRef, setFeatPaymentRef] = useState('');
  const [featComplimentary, setFeatComplimentary] = useState(false);
  const [selectedFeatureListingIds, setSelectedFeatureListingIds] = useState<string[]>([]);

  // --- Tab 3: Partner Listings Create/Edit & Inspection State ---
  const [showListingForm, setShowListingForm] = useState(false);
  const [editingListingId, setEditingListingId] = useState<string | null>(null);
  const [partnerListingSearch, setPartnerListingSearch] = useState('');
  const [partnerCatFilter, setPartnerCatFilter] = useState<string>('ALL');
  const [inspectingPartnerListing, setInspectingPartnerListing] = useState<any | null>(null);
  const [highlightedPartnerListingId, setHighlightedPartnerListingId] = useState<string | null>(null);
  const [lfCategory, setLfCategory] = useState<string>('CAR_RENTAL');
  const [lfTitle, setLfTitle] = useState('');
  const [lfCity, setLfCity] = useState('Lahore');
  const [lfSubType, setLfSubType] = useState('Sedan');
  const [lfRatePkr, setLfRatePkr] = useState(6500);
  const [lfModelYear, setLfModelYear] = useState(2024);
  const [lfTransmission, setLfTransmission] = useState('Automatic');
  const [lfFuelType, setLfFuelType] = useState('Petrol');
  const [lfServiceScope, setLfServiceScope] = useState('BOTH');
  const [lfPickupAddress, setLfPickupAddress] = useState('');
  const [lfImages, setLfImages] = useState<string[]>([]);
  const [lfPhotosUploading, setLfPhotosUploading] = useState(false);
  // Driver extra
  const [lfExpYears, setLfExpYears] = useState(5);
  const [lfOutstationRate, setLfOutstationRate] = useState(4500);
  const [lfMonthlyRate, setLfMonthlyRate] = useState(45000);
  // City-to-City extra
  const [lfOriginCity, setLfOriginCity] = useState('Lahore');
  const [lfDestCity, setLfDestCity] = useState('Islamabad');
  const [lfFullCarFare, setLfFullCarFare] = useState(14000);
  const [lfBookingMode, setLfBookingMode] = useState('BOTH');
  const [lfTotalSeats, setLfTotalSeats] = useState(4);
  const [lfScheduleLabel, setLfScheduleLabel] = useState('Daily Motorway Departures');
  // Pick & Drop extra
  const [lfPickupStops, setLfPickupStops] = useState('DHA, Gulberg');
  const [lfDropoffStops, setLfDropoffStops] = useState('Blue Area / Main Office Hub');
  const [lfMorningTime, setLfMorningTime] = useState('07:45 AM');
  const [lfEveningTime, setLfEveningTime] = useState('05:30 PM');
  // Movers extra
  const [lfPerKmRate, setLfPerKmRate] = useState(120);
  const [lfPerHelperRate, setLfPerHelperRate] = useState(1000);
  const [lfMaxHelpers, setLfMaxHelpers] = useState(6);
  const [lfWantFeatured, setLfWantFeatured] = useState(false);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab, partnerId]);

  const loadConciergeData = async () => {
    if (!partnerId) return;
    setLoading(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/admin/concierge?partnerId=${encodeURIComponent(partnerId)}&t=${Date.now()}`, {
        credentials: 'include',
        cache: 'no-store',
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        setFeedback({ type: 'err', text: data?.error || 'Could not load partner details.' });
        setLoading(false);
        return;
      }
      setPartner(data.partner);
      setActiveSub(data.activeSubscription || null);
      const plansList = Array.isArray(data.availablePlans) ? data.availablePlans : [];
      setAvailablePlans(plansList);
      setListings(Array.isArray(data.listings) ? data.listings : []);

      const cat = data.partner?.partner_category || 'CAR_RENTAL';
      setLfCategory(cat);
      setLfCity(data.partner?.city || 'Lahore');
      setLfOriginCity(data.partner?.city || 'Lahore');

      if (plansList.length > 0) {
        const first = plansList[0];
        setSelectedPlanId(first.id);
        setPkgName(first.plan_name || 'Partner Pass');
        setPkgDurationDays(Number(first.duration_days || 30));
        setPkgMaxQuota(Number(first.max_listings_quota || 10));
        setPkgAmountPkr(Number(first.price_pkr || 0));
        setPkgFeaturedQuota(Number(first.featured_quota || 0));
        setPkgFeaturedDays(Number(first.featured_duration_days || first.duration_days || 30));
      }
    } catch {
      setFeedback({ type: 'err', text: 'Network error while loading partner data.' });
    }
    setLoading(false);
  };

  useEffect(() => {
    if (partnerId) {
      loadConciergeData();
    }
  }, [partnerId]);

  const hasValidBaseSub = useMemo(() => {
    if (!activeSub || activeSub.status !== 'ACTIVE') return false;
    if (!activeSub.expires_at) return true;
    return new Date(activeSub.expires_at).getTime() > Date.now();
  }, [activeSub]);

  const hasActiveVerifiedBadge = useMemo(() => {
    if (!hasValidBaseSub) return false;
    const fq = Number(activeSub?.effective_featured_quota ?? activeSub?.featured_quota ?? 0);
    if (fq <= 0) return false;
    const fExp = activeSub?.featured_entitlement_expires_at;
    if (fExp && new Date(fExp).getTime() <= Date.now()) return false;
    return Boolean(activeSub?.effective_verified_badge ?? activeSub?.includes_verified_badge);
  }, [activeSub, hasValidBaseSub]);

  const cappedFeaturedPreviewDate = useMemo(() => {
    const rawMs = Date.now() + featDurationDays * 86_400_000;
    const subExpMs = activeSub?.expires_at ? new Date(activeSub.expires_at).getTime() : rawMs;
    const cappedMs = hasValidBaseSub ? Math.min(rawMs, subExpMs) : rawMs;
    const wasCapped = hasValidBaseSub && subExpMs < rawMs;
    return {
      dateStr: new Date(cappedMs).toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      }),
      wasCapped,
    };
  }, [featDurationDays, activeSub, hasValidBaseSub]);

  if (!partnerId) return null;

  const handleSelectPlan = (pid: string) => {
    setSelectedPlanId(pid);
    const found = availablePlans.find((p) => String(p.id) === String(pid));
    if (found) {
      setPkgName(found.plan_name || 'Partner Pass');
      setPkgDurationDays(Number(found.duration_days || 30));
      setPkgMaxQuota(Number(found.max_listings_quota || 10));
      setPkgAmountPkr(pkgFreeWaiver ? 0 : Number(found.price_pkr || 0));
      setPkgFeaturedQuota(Number(found.featured_quota || 0));
      setPkgFeaturedDays(Number(found.featured_duration_days || found.duration_days || 30));
    }
  };

  const handleSubmitPackage = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      if (pkgSubMode === 'EXTEND_DAYS') {
        const res = await fetch('/api/admin/users', {
          method: 'PATCH',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: partnerId,
            extendDays: extendDaysVal,
            extendReason: extendReasonVal,
          }),
        });
        const data = await res.json().catch(() => null);
        if (!res.ok || !data?.success) {
          setFeedback({ type: 'err', text: data?.error || 'Could not extend plan.' });
        } else {
          const msg = `✅ Extended ${partner?.business_name || partner?.full_name}'s plan by +${extendDaysVal} days!`;
          setFeedback({ type: 'ok', text: msg });
          await loadConciergeData();
          onSuccess?.(msg);
        }
      } else {
        const res = await fetch('/api/admin/concierge', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'ASSIGN_PACKAGE',
            partnerId,
            planId: selectedPlanId || null,
            planName: pkgName,
            durationDays: pkgDurationDays,
            maxQuota: pkgMaxQuota,
            amountPaidPkr: pkgFreeWaiver ? 0 : pkgAmountPkr,
            paymentMode: pkgPaymentMode,
            paymentReference: pkgPaymentRef,
            isFreeWaiver: pkgFreeWaiver,
            featuredQuota: pkgFeaturedQuota,
            featuredDurationDays: pkgFeaturedDays,
          }),
        });
        const data = await res.json().catch(() => null);
        if (!res.ok || !data?.success) {
          setFeedback({ type: 'err', text: data?.error || 'Failed to activate package.' });
        } else {
          const msg = `✅ Package "${pkgName}" activated in Neon DB for ${partner?.business_name || partner?.full_name}!`;
          setFeedback({ type: 'ok', text: msg });
          setPkgPaymentRef('');
          await loadConciergeData();
          onSuccess?.(msg);
        }
      }
    } catch {
      setFeedback({ type: 'err', text: 'Network error while saving package.' });
    }
    setBusy(false);
  };

  const handleSubmitFeaturedGrant = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/admin/concierge', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'GRANT_FEATURED_VERIFIED',
          partnerId,
          featuredSlots: featSlots,
          featuredDurationDays: featDurationDays,
          weeklyBoostQuota: featWeeklyBoosts,
          amountPaidPkr: featComplimentary ? 0 : featAmountPkr,
          paymentMode: featPaymentMode,
          paymentReference: featPaymentRef,
          isComplimentary: featComplimentary,
          featureListingIds: selectedFeatureListingIds,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        setFeedback({ type: 'err', text: data?.error || 'Could not activate Featured Ads & Verified Badge.' });
      } else {
        const msg = `★ Activated +${featSlots} Featured Ad slot(s) & Blue Verified Star until ${cappedFeaturedPreviewDate.dateStr}!`;
        setFeedback({ type: 'ok', text: msg });
        setFeatPaymentRef('');
        setSelectedFeatureListingIds([]);
        await loadConciergeData();
        onSuccess?.(msg);
      }
    } catch {
      setFeedback({ type: 'err', text: 'Network error while activating Featured Ads.' });
    }
    setBusy(false);
  };

  const openCreateListingForm = () => {
    const cat = partner?.partner_category || 'CAR_RENTAL';
    setEditingListingId(null);
    setLfCategory(cat);
    setLfCity(partner?.city || 'Lahore');
    setLfOriginCity(partner?.city || 'Lahore');
    setLfDestCity(partner?.city === 'Islamabad' ? 'Lahore' : 'Islamabad');
    setLfTitle(
      cat === 'DRIVER'
        ? partner?.full_name || ''
        : cat === 'SHIFTING'
        ? partner?.business_name || partner?.full_name || ''
        : ''
    );
    setLfSubType(
      cat === 'CAR_RENTAL'
        ? 'Sedan'
        : cat === 'CITY_TO_CITY'
        ? 'Honda Civic / Sedan AC'
        : cat === 'PICK_AND_DROP'
        ? 'Toyota Hiace AC'
        : cat === 'SHIFTING'
        ? 'Shehzore (2.5 Ton)'
        : 'AVAILABLE'
    );
    setLfRatePkr(
      cat === 'CAR_RENTAL'
        ? 7500
        : cat === 'DRIVER'
        ? 3000
        : cat === 'CITY_TO_CITY'
        ? 3500
        : cat === 'PICK_AND_DROP'
        ? 14000
        : 5500
    );
    setLfImages([]);
    setLfWantFeatured(false);
    setShowListingForm(true);
  };

  const openEditListingForm = (item: any) => {
    setEditingListingId(item.id);
    const cat = item.service_category || partner?.partner_category || 'CAR_RENTAL';
    setLfCategory(cat);
    setLfTitle(item.title || '');
    setLfCity(item.city || partner?.city || 'Lahore');
    setLfSubType(item.sub_type || 'Sedan');
    setLfRatePkr(Number(item.rate_pkr || 5000));
    setLfModelYear(Number(item.model_year || 2024));
    setLfTransmission(item.transmission || 'Automatic');
    setLfFuelType(item.fuel_type || 'Petrol');
    setLfServiceScope(item.service_scope || 'BOTH');
    setLfPickupAddress(item.pickup_address || '');
    setLfImages(
      Array.isArray(item.image_gallery)
        ? item.image_gallery
            .map(String)
            .filter((u: string) => Boolean(u) && !u.endsWith('.svg'))
            .slice(0, 5)
        : []
    );
    setLfExpYears(Number(item.experience_years || 5));
    setLfOutstationRate(Number(item.outstation_daily_rate_pkr || 4500));
    setLfMonthlyRate(Number(item.monthly_rate_pkr || 45000));
    setLfOriginCity(item.origin_city || item.city || 'Lahore');
    setLfDestCity(item.destination_city || 'Islamabad');
    setLfFullCarFare(Number(item.full_car_fare_pkr || 14000));
    setLfBookingMode(item.booking_mode || 'BOTH');
    setLfTotalSeats(Number(item.total_seats || 4));
    setLfScheduleLabel(item.schedule_label || 'Daily Departures');
    setLfPickupStops(Array.isArray(item.pickup_stops) ? item.pickup_stops.join(', ') : 'DHA, Gulberg');
    setLfDropoffStops(Array.isArray(item.dropoff_stops) ? item.dropoff_stops.join(', ') : 'Main Office Hub');
    setLfMorningTime(item.morning_time_label || '07:45 AM');
    setLfEveningTime(item.evening_time_label || '05:30 PM');
    setLfPerKmRate(Number(item.per_km_rate_pkr || 120));
    setLfPerHelperRate(Number(item.per_helper_rate_pkr || 1000));
    setLfMaxHelpers(Number(item.max_helpers || 6));
    setLfWantFeatured(Boolean(item.is_featured));
    setShowListingForm(true);
  };

  const handleSaveListing = async (e: React.FormEvent) => {
    e.preventDefault();
    if (lfPhotosUploading) {
      setFeedback({ type: 'err', text: 'Please wait for vehicle pictures to finish uploading.' });
      return;
    }
    if (lfImages.length < 1 || lfImages.length > 5) {
      setFeedback({
        type: 'err',
        text: 'Please upload at least 1 vehicle / service picture (up to 5 pictures allowed, max 3MB each).',
      });
      return;
    }
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/admin/concierge', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'SAVE_LISTING',
          partnerId,
          listingId: editingListingId,
          serviceCategory: lfCategory,
          title: lfTitle,
          city: lfCity,
          subType: lfSubType,
          ratePkr: lfRatePkr,
          modelYear: lfModelYear,
          transmission: lfTransmission,
          fuelType: lfFuelType,
          serviceScope: lfServiceScope,
          pickupAddress: lfPickupAddress,
          imageGallery: lfImages.slice(0, 5),
          experienceYears: lfExpYears,
          outstationDailyRatePkr: lfOutstationRate,
          monthlyRatePkr: lfMonthlyRate,
          originCity: lfOriginCity,
          destinationCity: lfDestCity,
          fullCarFarePkr: lfFullCarFare,
          bookingMode: lfBookingMode,
          totalSeats: lfTotalSeats,
          scheduleLabel: lfScheduleLabel,
          pickupStopsText: lfPickupStops,
          dropoffStopsText: lfDropoffStops,
          morningTimeLabel: lfMorningTime,
          eveningTimeLabel: lfEveningTime,
          perKmRatePkr: lfPerKmRate,
          perHelperRatePkr: lfPerHelperRate,
          maxHelpers: lfMaxHelpers,
          isFeatured: lfWantFeatured,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        setFeedback({ type: 'err', text: data?.error || 'Could not save listing.' });
      } else {
        const msg = editingListingId
          ? '✅ Partner listing updated in Neon DB!'
          : '🚀 New listing published on behalf of partner in Neon DB!';
        setFeedback({ type: 'ok', text: msg });
        setShowListingForm(false);
        setEditingListingId(null);
        await loadConciergeData();
        onSuccess?.(msg);
      }
    } catch {
      setFeedback({ type: 'err', text: 'Network error while saving listing.' });
    }
    setBusy(false);
  };

  const handleListingOp = async (item: any, operation: string, reason?: string) => {
    if (operation === 'DELETE' && !confirm(`Permanently delete "${item.title}" from Neon DB?`)) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/admin/concierge', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'LISTING_STATUS',
          partnerId,
          listingId: item.id,
          serviceCategory: item.service_category,
          operation,
          reason,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        setFeedback({ type: 'err', text: data?.error || `Operation ${operation} failed.` });
      } else {
        const msg = `✅ Listing "${item.title}" updated (${operation}).`;
        setFeedback({ type: 'ok', text: msg });
        setInspectingPartnerListing(null);
        await loadConciergeData();
        onSuccess?.(msg);
      }
    } catch {
      setFeedback({ type: 'err', text: 'Network error while updating listing.' });
    }
    setBusy(false);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-hidden"
      onClick={onClose}
    >
      <div
        className="rido-app-sheet bg-white border border-slate-200 w-full sm:max-w-3xl rounded-t-3xl sm:rounded-3xl shadow-2xl max-h-[92dvh] sm:max-h-[90vh] flex flex-col overflow-hidden text-[#101828]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 bg-[#101828] text-white flex items-start justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2 py-0.5 rounded-md bg-[#0B6B4F] text-emerald-100 text-[10px] font-black uppercase tracking-wider">
                Concierge Partner Desk
              </span>
              {partner && (
                <span className="px-2 py-0.5 rounded-md bg-white/10 text-slate-200 text-[10px] font-bold">
                  {CATEGORY_LABELS[partner.partner_category] || partner.role}
                </span>
              )}
              {hasActiveVerifiedBadge && <BlueVerifiedBadge verified size={14} />}
            </div>
            <h3 className="font-extrabold text-base sm:text-lg text-white mt-1 truncate">
              {loading
                ? 'Loading Partner Account...'
                : `${partner?.business_name || partner?.full_name || 'Partner'} (${partner?.phone || 'N/A'})`}
            </h3>
            {partner && (
              <p className="text-xs text-slate-300 mt-0.5">
                Contact: <strong className="text-white">{partner.full_name}</strong> · City:{' '}
                <strong className="text-white">{partner.city || 'Pakistan'}</strong> ·{' '}
                {hasValidBaseSub ? (
                  <span className="text-emerald-300 font-bold">
                    Active Pass ({activeSub?.plan_name}) until{' '}
                    {activeSub?.expires_at
                      ? new Date(activeSub.expires_at).toLocaleDateString('en-GB', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })
                      : 'Active'}
                  </span>
                ) : (
                  <span className="text-amber-300 font-bold">No Active Subscription Pass</span>
                )}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="px-4 sm:px-5 pt-3 pb-2 bg-slate-50 border-b border-slate-200 flex items-center gap-1.5 overflow-x-auto shrink-0">
          {permissions.canAssignPackage && (
            <button
              type="button"
              onClick={() => setActiveTab('package')}
              className={`px-3.5 py-2 rounded-xl text-xs font-extrabold transition flex items-center gap-1.5 shrink-0 cursor-pointer ${
                activeTab === 'package'
                  ? 'bg-[#0B6B4F] text-white shadow-xs'
                  : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
              }`}
            >
              <CreditCard className="w-3.5 h-3.5" />
              <span>1. Package &amp; Extension</span>
            </button>
          )}
          {permissions.canGrantFeatured && (
            <button
              type="button"
              onClick={() => setActiveTab('featured')}
              className={`px-3.5 py-2 rounded-xl text-xs font-extrabold transition flex items-center gap-1.5 shrink-0 cursor-pointer ${
                activeTab === 'featured'
                  ? 'bg-[#0B6B4F] text-white shadow-xs'
                  : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>2. Featured Ads &amp; Blue Verified</span>
            </button>
          )}
          {permissions.canManageListings && (
            <button
              type="button"
              onClick={() => setActiveTab('listings')}
              className={`px-3.5 py-2 rounded-xl text-xs font-extrabold transition flex items-center gap-1.5 shrink-0 cursor-pointer ${
                activeTab === 'listings'
                  ? 'bg-[#0B6B4F] text-white shadow-xs'
                  : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
              }`}
            >
              <Car className="w-3.5 h-3.5" />
              <span>3. Post &amp; Manage Listings ({listings.length})</span>
            </button>
          )}
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto flex-1 space-y-4 text-xs">
          {feedback && (
            <div
              className={`p-3 rounded-xl border font-bold flex items-start gap-2 ${
                feedback.type === 'err'
                  ? 'bg-rose-50 border-rose-200 text-rose-800'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-800'
              }`}
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{feedback.text}</span>
            </div>
          )}

          {loading ? (
            <div className="space-y-3 py-6">
              <div className="h-16 rounded-2xl bg-slate-100 animate-pulse" />
              <div className="h-36 rounded-2xl bg-slate-100 animate-pulse" />
              <div className="h-24 rounded-2xl bg-slate-100 animate-pulse" />
            </div>
          ) : (
            <>
              {/* ========================================================= */}
              {/* TAB 1: PACKAGE ACTIVATION OR QUICK DAYS EXTENSION         */}
              {/* ========================================================= */}
              {activeTab === 'package' && permissions.canAssignPackage && (
                <form suppressHydrationWarning onSubmit={handleSubmitPackage} className="space-y-4">
                  {/* Sub-mode switcher */}
                  <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-slate-100 border border-slate-200">
                    <button
                      type="button"
                      onClick={() => setPkgSubMode('ACTIVATE_PACKAGE')}
                      className={`py-2.5 px-3 rounded-xl font-extrabold text-xs transition cursor-pointer ${
                        pkgSubMode === 'ACTIVATE_PACKAGE'
                          ? 'bg-white text-[#0B6B4F] shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      📦 Select &amp; Activate Package (Direct Payment)
                    </button>
                    <button
                      type="button"
                      onClick={() => setPkgSubMode('EXTEND_DAYS')}
                      className={`py-2.5 px-3 rounded-xl font-extrabold text-xs transition cursor-pointer ${
                        pkgSubMode === 'EXTEND_DAYS'
                          ? 'bg-white text-[#0B6B4F] shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      ⏱️ Quick Extend Free Bonus Days
                    </button>
                  </div>

                  {pkgSubMode === 'EXTEND_DAYS' ? (
                    <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-3">
                      <p className="text-slate-600 leading-relaxed">
                        Add complimentary bonus days onto this partner&apos;s subscription (stacks onto existing expiry date and sends a celebration notification). Note: Each active pass can only receive one free bonus extension.
                      </p>
                      <div className="grid grid-cols-4 gap-2">
                        {[7, 15, 30, 90].map((d) => (
                          <button
                            key={d}
                            type="button"
                            onClick={() => setExtendDaysVal(d)}
                            className={`h-10 rounded-xl font-extrabold border transition cursor-pointer ${
                              extendDaysVal === d
                                ? 'bg-[#0B6B4F] text-white border-[#0B6B4F]'
                                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                            }`}
                          >
                            +{d} Days
                          </button>
                        ))}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <label className="block">
                          <span className="font-bold text-slate-700 block mb-1">Custom Days</span>
                          <input suppressHydrationWarning
                            type="number"
                            min={1}
                            max={1095}
                            value={extendDaysVal}
                            onChange={(e) => setExtendDaysVal(Math.max(1, Number(e.target.value) || 1))}
                            className="w-full h-10 px-3 rounded-xl border border-slate-300 bg-white font-bold"
                          />
                        </label>
                        <label className="block">
                          <span className="font-bold text-slate-700 block mb-1">Reason Shown to Partner</span>
                          <input suppressHydrationWarning
                            type="text"
                            value={extendReasonVal}
                            onChange={(e) => setExtendReasonVal(e.target.value)}
                            className="w-full h-10 px-3 rounded-xl border border-slate-300 bg-white font-semibold"
                          />
                        </label>
                      </div>
                      <div className="flex justify-end pt-2">
                        <button
                          type="submit"
                          disabled={busy}
                          className="h-11 px-6 rounded-xl bg-[#0B6B4F] hover:bg-[#08513C] text-white font-extrabold transition cursor-pointer disabled:opacity-50"
                        >
                          {busy ? 'Extending...' : `Extend +${extendDaysVal} Days Now`}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-3.5">
                      <p className="text-slate-600 leading-relaxed">
                        Use this when a partner transfers money directly to the company bank/wallet and asks you to select their package and activate their account. If they already have an active pass, new days stack onto their current expiry date with zero days lost.
                      </p>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <label className="block sm:col-span-2">
                          <span className="font-bold text-slate-700 block mb-1">
                            Select Category Package ({CATEGORY_LABELS[partner?.partner_category] || partner?.role})
                          </span>
                          <select suppressHydrationWarning
                            value={selectedPlanId}
                            onChange={(e) => handleSelectPlan(e.target.value)}
                            className="w-full h-10 px-3 rounded-xl border border-slate-300 bg-white font-bold"
                          >
                            {availablePlans.map((pl) => (
                              <option key={pl.id} value={pl.id}>
                                {pl.plan_name} — Rs. {Number(pl.price_pkr || 0).toLocaleString()} ·{' '}
                                {pl.duration_days || 30}d · Quota: {pl.max_listings_quota}
                                {Number(pl.featured_quota || 0) > 0 ? ` · ★ ${pl.featured_quota} Featured + Verified` : ''}
                              </option>
                            ))}
                            <option value="">-- Custom Package Parameters --</option>
                          </select>
                        </label>

                        <label className="block">
                          <span className="font-bold text-slate-700 block mb-1">Package Display Title *</span>
                          <input suppressHydrationWarning
                            type="text"
                            required
                            value={pkgName}
                            onChange={(e) => setPkgName(e.target.value)}
                            className="w-full h-10 px-3 rounded-xl border border-slate-300 bg-white font-bold"
                          />
                        </label>

                        <div className="grid grid-cols-2 gap-2">
                          <label className="block">
                            <span className="font-bold text-slate-700 block mb-1">Duration (Days) *</span>
                            <input suppressHydrationWarning
                              type="number"
                              min={1}
                              max={1825}
                              required
                              value={pkgDurationDays}
                              onChange={(e) => setPkgDurationDays(Math.max(1, Number(e.target.value) || 30))}
                              className="w-full h-10 px-3 rounded-xl border border-slate-300 bg-white font-bold"
                            />
                          </label>
                          <label className="block">
                            <span className="font-bold text-slate-700 block mb-1">Listings Quota *</span>
                            <input suppressHydrationWarning
                              type="number"
                              min={1}
                              max={5000}
                              required
                              value={pkgMaxQuota}
                              onChange={(e) => setPkgMaxQuota(Math.max(1, Number(e.target.value) || 1))}
                              className="w-full h-10 px-3 rounded-xl border border-slate-300 bg-white font-bold"
                            />
                          </label>
                        </div>

                        <label className="block">
                          <span className="font-bold text-amber-800 block mb-1">
                            ★ Included Featured Slots (+ Blue Verified)
                          </span>
                          <input suppressHydrationWarning
                            type="number"
                            min={0}
                            max={50}
                            value={pkgFeaturedQuota}
                            onChange={(e) => setPkgFeaturedQuota(Math.max(0, Number(e.target.value) || 0))}
                            className="w-full h-10 px-3 rounded-xl border border-amber-300 bg-amber-50/50 font-bold text-amber-900"
                          />
                        </label>

                        <label className="block">
                          <span className="font-bold text-amber-800 block mb-1">Featured Validity (Days)</span>
                          <input suppressHydrationWarning
                            type="number"
                            min={1}
                            max={365}
                            value={pkgFeaturedDays}
                            onChange={(e) => setPkgFeaturedDays(Math.max(1, Number(e.target.value) || 30))}
                            className="w-full h-10 px-3 rounded-xl border border-slate-300 bg-white font-bold"
                          />
                        </label>
                      </div>

                      {permissions.isSuperAdmin && (
                        <label className="flex items-center gap-2 p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 cursor-pointer">
                          <input suppressHydrationWarning
                            type="checkbox"
                            checked={pkgFreeWaiver}
                            onChange={(e) => {
                              setPkgFreeWaiver(e.target.checked);
                              if (e.target.checked) setPkgAmountPkr(0);
                            }}
                            className="w-4 h-4 accent-[#0B6B4F]"
                          />
                          <span className="font-bold text-emerald-900">
                            🎁 Grant as 100% Free Promotional Waiver (PKR 0 Invoice — Super Admin Exclusive)
                          </span>
                        </label>
                      )}

                      {!pkgFreeWaiver && (
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                          <label className="block">
                            <span className="font-bold text-slate-700 block mb-1">Amount Received (PKR) *</span>
                            <input suppressHydrationWarning
                              type="number"
                              min={0}
                              required
                              value={pkgAmountPkr}
                              onChange={(e) => setPkgAmountPkr(Math.max(0, Number(e.target.value) || 0))}
                              className="w-full h-10 px-3 rounded-xl border border-slate-300 bg-white font-mono font-extrabold text-[#0B6B4F]"
                            />
                          </label>
                          <label className="block">
                            <span className="font-bold text-slate-700 block mb-1">Payment Channel *</span>
                            <select suppressHydrationWarning
                              value={pkgPaymentMode}
                              onChange={(e) => setPkgPaymentMode(e.target.value)}
                              className="w-full h-10 px-3 rounded-xl border border-slate-300 bg-white font-bold"
                            >
                              <option value="Company Bank / Raast">Company Bank / Raast</option>
                              <option value="JazzCash / EasyPaisa">JazzCash / EasyPaisa</option>
                              <option value="NayaPay / SadaPay">NayaPay / SadaPay</option>
                              <option value="Cash Handover (Office)">Cash Handover (Office)</option>
                            </select>
                          </label>
                          <label className="block">
                            <span className="font-bold text-slate-700 block mb-1">
                              Transaction ID / Ref * {pkgAmountPkr > 0 && '(Mandatory)'}
                            </span>
                            <div className="flex items-center gap-1">
                              <input suppressHydrationWarning
                                type="text"
                                required={pkgAmountPkr > 0}
                                value={pkgPaymentRef}
                                onChange={(e) => setPkgPaymentRef(e.target.value.toUpperCase())}
                                placeholder="e.g. RAAST-998120"
                                className="flex-1 min-w-0 h-10 px-3 rounded-xl border border-slate-300 bg-white font-mono font-bold uppercase"
                              />
                              {pkgPaymentRef && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    navigator.clipboard.writeText(pkgPaymentRef);
                                    setTidCopied(true);
                                    setTimeout(() => setTidCopied(false), 1800);
                                  }}
                                  className="h-10 px-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 cursor-pointer"
                                  title="Copy TID"
                                >
                                  {tidCopied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                                </button>
                              )}
                            </div>
                          </label>
                        </div>
                      )}

                      <div className="flex justify-end pt-2">
                        <button
                          type="submit"
                          disabled={busy}
                          className="h-11 px-6 rounded-xl bg-[#0B6B4F] hover:bg-[#08513C] text-white font-extrabold transition cursor-pointer disabled:opacity-50"
                        >
                          {busy ? 'Activating...' : '✓ Record & Activate Subscription Now'}
                        </button>
                      </div>
                    </div>
                  )}
                </form>
              )}

              {/* ========================================================= */}
              {/* TAB 2: GRANT PAID FEATURED ADS & BLUE VERIFIED BADGE      */}
              {/* ========================================================= */}
              {activeTab === 'featured' && permissions.canGrantFeatured && (
                <form suppressHydrationWarning onSubmit={handleSubmitFeaturedGrant} className="space-y-4">
                  {!hasValidBaseSub ? (
                    <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 space-y-2">
                      <p className="font-extrabold text-sm">⚠️ Base Subscription Required First</p>
                      <p className="text-xs leading-relaxed">
                        Featured Ads and the Blue Verified Star run inside an active subscription window (capped automatically to the subscription expiry date). Activate a package on Tab 1 first, then enable Featured Ads here.
                      </p>
                      {permissions.canAssignPackage && (
                        <button
                          type="button"
                          onClick={() => setActiveTab('package')}
                          className="px-4 py-2 rounded-xl bg-amber-700 hover:bg-amber-800 text-white font-bold text-xs cursor-pointer"
                        >
                          Go to Tab 1: Activate Base Package ➔
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200">
                        <div>
                          <h4 className="font-extrabold text-sm text-[#101828] flex items-center gap-2">
                            <span>Activate Featured Ads &amp; Blue Verified Badge</span>
                            <BlueVerifiedBadge verified size={14} />
                          </h4>
                          <p className="text-[11px] text-slate-600 mt-0.5">
                            Current Featured Quota:{' '}
                            <strong>
                              {Number(activeSub?.effective_featured_quota ?? activeSub?.featured_quota ?? 0)} slot(s)
                            </strong>
                            {activeSub?.featured_entitlement_expires_at && (
                              <>
                                {' '}· Valid until{' '}
                                <strong>
                                  {new Date(activeSub.featured_entitlement_expires_at).toLocaleDateString('en-GB', {
                                    day: 'numeric',
                                    month: 'short',
                                    year: 'numeric',
                                  })}
                                </strong>
                              </>
                            )}
                          </p>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                          <span className="font-bold text-slate-700 block mb-1.5">Featured Ad Slots to Add *</span>
                          <div className="grid grid-cols-4 gap-1.5">
                            {[1, 2, 3, 5].map((n) => (
                              <button
                                key={n}
                                type="button"
                                onClick={() => {
                                  setFeatSlots(n);
                                  if (!featComplimentary) {
                                    const perSlot = featDurationDays <= 7 ? 700 : featDurationDays <= 15 ? 1100 : 1500;
                                    setFeatAmountPkr(n * perSlot);
                                  }
                                }}
                                className={`h-9 rounded-xl font-extrabold border transition cursor-pointer ${
                                  featSlots === n
                                    ? 'bg-amber-500 text-white border-amber-600'
                                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                                }`}
                              >
                                +{n}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div>
                          <span className="font-bold text-slate-700 block mb-1.5">Featured Duration *</span>
                          <div className="grid grid-cols-3 gap-1.5">
                            {[
                              { label: '7d (1w)', d: 7, rate: 700 },
                              { label: '15 Days', d: 15, rate: 1100 },
                              { label: '30d (1m)', d: 30, rate: 1500 },
                            ].map((t) => (
                              <button
                                key={t.d}
                                type="button"
                                onClick={() => {
                                  setFeatDurationDays(t.d);
                                  if (!featComplimentary) setFeatAmountPkr(featSlots * t.rate);
                                }}
                                className={`h-9 rounded-xl font-extrabold border transition cursor-pointer ${
                                  featDurationDays === t.d
                                    ? 'bg-[#0B6B4F] text-white border-[#0B6B4F]'
                                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                                }`}
                              >
                                {t.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        <label className="block">
                          <span className="font-bold text-slate-700 block mb-1.5">Weekly Boosts Allowed</span>
                          <input suppressHydrationWarning
                            type="number"
                            min={0}
                            max={30}
                            value={featWeeklyBoosts}
                            onChange={(e) => setFeatWeeklyBoosts(Math.max(0, Number(e.target.value) || 0))}
                            className="w-full h-9 px-3 rounded-xl border border-slate-300 bg-white font-bold"
                          />
                        </label>
                      </div>

                      {/* Capped Expiry Preview */}
                      <div className="p-3 rounded-xl bg-sky-50 border border-sky-200 text-sky-900 flex items-center justify-between flex-wrap gap-2">
                        <span>
                          <strong>Effective Featured &amp; Blue Verified Expiry:</strong>{' '}
                          {cappedFeaturedPreviewDate.dateStr}
                          {cappedFeaturedPreviewDate.wasCapped && (
                            <span className="ml-1.5 text-[11px] text-amber-800 font-bold">
                              (Capped to partner&apos;s base subscription end date)
                            </span>
                          )}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-sky-100 text-sky-800 font-bold text-[10px]">
                          Auto-removes badge on expiry
                        </span>
                      </div>

                      {permissions.isSuperAdmin && (
                        <label className="flex items-center gap-2 p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 cursor-pointer">
                          <input suppressHydrationWarning
                            type="checkbox"
                            checked={featComplimentary}
                            onChange={(e) => {
                              setFeatComplimentary(e.target.checked);
                              if (e.target.checked) setFeatAmountPkr(0);
                            }}
                            className="w-4 h-4 accent-[#0B6B4F]"
                          />
                          <span className="font-bold text-emerald-900">
                            🎁 Complimentary Featured &amp; Verified Grant (PKR 0 — Super Admin Exclusive)
                          </span>
                        </label>
                      )}

                      {!featComplimentary && (
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <label className="block">
                            <span className="font-bold text-slate-700 block mb-1">Amount Paid (PKR) *</span>
                            <input suppressHydrationWarning
                              type="number"
                              min={0}
                              required
                              value={featAmountPkr}
                              onChange={(e) => setFeatAmountPkr(Math.max(0, Number(e.target.value) || 0))}
                              className="w-full h-10 px-3 rounded-xl border border-slate-300 bg-white font-mono font-extrabold text-[#0B6B4F]"
                            />
                          </label>
                          <label className="block">
                            <span className="font-bold text-slate-700 block mb-1">Payment Channel *</span>
                            <select suppressHydrationWarning
                              value={featPaymentMode}
                              onChange={(e) => setFeatPaymentMode(e.target.value)}
                              className="w-full h-10 px-3 rounded-xl border border-slate-300 bg-white font-bold"
                            >
                              <option value="Company Bank / Raast">Company Bank / Raast</option>
                              <option value="JazzCash / EasyPaisa">JazzCash / EasyPaisa</option>
                              <option value="NayaPay / SadaPay">NayaPay / SadaPay</option>
                              <option value="Cash Handover (Office)">Cash Handover (Office)</option>
                            </select>
                          </label>
                          <label className="block">
                            <span className="font-bold text-slate-700 block mb-1">Transaction ID / Ref *</span>
                            <input suppressHydrationWarning
                              type="text"
                              required={featAmountPkr > 0}
                              value={featPaymentRef}
                              onChange={(e) => setFeatPaymentRef(e.target.value.toUpperCase())}
                              placeholder="e.g. RAAST-771209"
                              className="w-full h-10 px-3 rounded-xl border border-slate-300 bg-white font-mono font-bold uppercase"
                            />
                          </label>
                        </div>
                      )}

                      {/* Immediately pick listings to mark Featured */}
                      {listings.length > 0 && (
                        <div className="space-y-2 pt-1">
                          <span className="font-bold text-slate-700 block">
                            Optional: Select Partner Listings to Feature Immediately (up toslots allowed):
                          </span>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-40 overflow-y-auto pr-1">
                            {listings.map((item) => {
                              const checked = selectedFeatureListingIds.includes(item.id) || Boolean(item.is_featured);
                              return (
                                <label
                                  key={item.id}
                                  className={`p-2.5 rounded-xl border flex items-center gap-2.5 cursor-pointer ${
                                    checked
                                      ? 'bg-amber-50 border-amber-300 text-amber-950'
                                      : 'bg-white border-slate-200 text-slate-700'
                                  }`}
                                >
                                  <input suppressHydrationWarning
                                    type="checkbox"
                                    checked={selectedFeatureListingIds.includes(item.id)}
                                    onChange={(e) => {
                                      setSelectedFeatureListingIds((prev) =>
                                        e.target.checked
                                          ? [...prev, item.id]
                                          : prev.filter((id) => id !== item.id)
                                      );
                                    }}
                                    className="w-4 h-4 accent-amber-500"
                                  />
                                  <div className="min-w-0 flex-1">
                                    <span className="font-bold block truncate">{item.title}</span>
                                    <span className="text-[10px] text-slate-500">
                                      {item.city} · PKR {Number(item.rate_pkr || 0).toLocaleString()}/{item.rate_unit}
                                      {item.is_featured ? ' · ★ Already Featured' : ''}
                                    </span>
                                  </div>
                                </label>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      <div className="flex justify-end pt-2">
                        <button
                          type="submit"
                          disabled={busy}
                          className="h-11 px-6 rounded-xl bg-[#0B6B4F] hover:bg-[#08513C] text-white font-extrabold transition cursor-pointer disabled:opacity-50"
                        >
                          {busy ? 'Activating...' : '★ Activate Featured Ads & Blue Verified Badge'}
                        </button>
                      </div>
                    </div>
                  )}
                </form>
              )}

              {/* ========================================================= */}
              {/* TAB 3: POST & MANAGE LISTINGS ON BEHALF OF PARTNER        */}
              {/* ========================================================= */}
              {activeTab === 'listings' && permissions.canManageListings && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h4 className="font-extrabold text-sm text-[#101828]">
                        Partner Inventory ({listings.length} Listing{listings.length === 1 ? '' : 's'})
                      </h4>
                      <p className="text-[11px] text-slate-500">
                        Publish new listings or edit, pause, feature, and boost ads directly on behalf of this partner.
                      </p>
                    </div>
                    {!showListingForm && (
                      <button
                        type="button"
                        onClick={openCreateListingForm}
                        className="h-10 px-4 rounded-xl bg-[#0B6B4F] hover:bg-[#08513C] text-white font-extrabold text-xs flex items-center gap-1.5 cursor-pointer shadow-xs"
                      >
                        <PlusCircle className="w-4 h-4" />
                        <span>+ Post New Listing for Partner</span>
                      </button>
                    )}
                  </div>

                  {/* Create / Edit Category-Aware Form */}
                  {showListingForm && (
                    <form suppressHydrationWarning
                      onSubmit={handleSaveListing}
                      className="p-4 rounded-2xl border-2 border-[#0B6B4F]/30 bg-emerald-50/30 space-y-3.5"
                    >
                      <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                        <h5 className="font-extrabold text-sm text-[#101828]">
                          {editingListingId ? '✏️ Edit Partner Listing' : '➕ Publish New Listing on Behalf of Partner'}
                        </h5>
                        <button
                          type="button"
                          onClick={() => {
                            setShowListingForm(false);
                            setEditingListingId(null);
                          }}
                          className="text-xs font-bold text-slate-500 hover:text-slate-800 cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <label className="block">
                          <span className="font-bold text-slate-700 block mb-1">Service Category</span>
                          <select suppressHydrationWarning
                            value={lfCategory}
                            disabled={Boolean(editingListingId)}
                            onChange={(e) => setLfCategory(e.target.value)}
                            className="w-full h-10 px-3 rounded-xl border border-slate-300 bg-white font-bold disabled:opacity-60"
                          >
                            <option value="CAR_RENTAL">🚗 Rent-a-Car Vehicle</option>
                            <option value="DRIVER">👨‍✈️ Captain / Chauffeur Profile</option>
                            <option value="CITY_TO_CITY">🛣️ City-to-City Route</option>
                            <option value="PICK_AND_DROP">🚌 Pick &amp; Drop Shuttle Route</option>
                            <option value="SHIFTING">📦 Movers &amp; Cargo Truck</option>
                          </select>
                        </label>

                        <label className="block">
                          <span className="font-bold text-slate-700 block mb-1">Base City *</span>
                          <select suppressHydrationWarning
                            value={lfCity}
                            onChange={(e) => setLfCity(e.target.value)}
                            className="w-full h-10 px-3 rounded-xl border border-slate-300 bg-white font-bold"
                          >
                            {PAKISTAN_MAJOR_CITIES.map((c) => (
                              <option key={c} value={c}>
                                {c}
                              </option>
                            ))}
                          </select>
                        </label>

                        {lfCategory === 'CAR_RENTAL' && (
                          <>
                            <label className="block sm:col-span-2">
                              <span className="font-bold text-slate-700 block mb-1">Vehicle Title (Brand &amp; Model) *</span>
                              <input suppressHydrationWarning
                                type="text"
                                required
                                value={lfTitle}
                                onChange={(e) => setLfTitle(e.target.value)}
                                placeholder="e.g. Toyota Corolla Altis Grande 1.8"
                                className="w-full h-10 px-3 rounded-xl border border-slate-300 bg-white font-bold"
                              />
                            </label>
                            <label className="block">
                              <span className="font-bold text-slate-700 block mb-1">Vehicle Type</span>
                              <select suppressHydrationWarning
                                value={lfSubType}
                                onChange={(e) => setLfSubType(e.target.value)}
                                className="w-full h-10 px-3 rounded-xl border border-slate-300 bg-white font-bold"
                              >
                                <option value="Economy">Economy / Hatchback</option>
                                <option value="Sedan">Sedan</option>
                                <option value="SUV">SUV / 4x4</option>
                                <option value="Luxury">Luxury / Protocol</option>
                                <option value="Van">Hiace / Coaster Van</option>
                              </select>
                            </label>
                            <label className="block">
                              <span className="font-bold text-slate-700 block mb-1">Daily Rate (PKR) *</span>
                              <input suppressHydrationWarning
                                type="number"
                                min={500}
                                required
                                value={lfRatePkr}
                                onChange={(e) => setLfRatePkr(Number(e.target.value) || 0)}
                                className="w-full h-10 px-3 rounded-xl border border-slate-300 bg-white font-mono font-bold"
                              />
                            </label>
                            <label className="block">
                              <span className="font-bold text-slate-700 block mb-1">Model Year</span>
                              <input suppressHydrationWarning
                                type="number"
                                min={1995}
                                max={2030}
                                value={lfModelYear}
                                onChange={(e) => setLfModelYear(Number(e.target.value) || 2024)}
                                className="w-full h-10 px-3 rounded-xl border border-slate-300 bg-white font-bold"
                              />
                            </label>
                            <label className="block">
                              <span className="font-bold text-slate-700 block mb-1">Driver Option</span>
                              <select suppressHydrationWarning
                                value={lfServiceScope}
                                onChange={(e) => setLfServiceScope(e.target.value)}
                                className="w-full h-10 px-3 rounded-xl border border-slate-300 bg-white font-bold"
                              >
                                <option value="BOTH">With Driver &amp; Self-Drive Both</option>
                                <option value="WITH_DRIVER">With Driver Only</option>
                                <option value="WITHOUT_DRIVER">Self-Drive Only</option>
                              </select>
                            </label>
                            <label className="block">
                              <span className="font-bold text-slate-700 block mb-1">Transmission</span>
                              <select suppressHydrationWarning
                                value={lfTransmission}
                                onChange={(e) => setLfTransmission(e.target.value)}
                                className="w-full h-10 px-3 rounded-xl border border-slate-300 bg-white font-bold"
                              >
                                <option value="Automatic">Automatic</option>
                                <option value="Manual">Manual</option>
                              </select>
                            </label>
                          </>
                        )}

                        {lfCategory === 'DRIVER' && (
                          <>
                            <label className="block">
                              <span className="font-bold text-slate-700 block mb-1">Captain Full Name *</span>
                              <input suppressHydrationWarning
                                type="text"
                                required
                                value={lfTitle}
                                onChange={(e) => setLfTitle(e.target.value)}
                                placeholder="e.g. Muhammad Tariq"
                                className="w-full h-10 px-3 rounded-xl border border-slate-300 bg-white font-bold"
                              />
                            </label>
                            <label className="block">
                              <span className="font-bold text-slate-700 block mb-1">Daily 12-Hour Rate (PKR) *</span>
                              <input suppressHydrationWarning
                                type="number"
                                min={500}
                                required
                                value={lfRatePkr}
                                onChange={(e) => setLfRatePkr(Number(e.target.value) || 0)}
                                className="w-full h-10 px-3 rounded-xl border border-slate-300 bg-white font-mono font-bold"
                              />
                            </label>
                            <label className="block">
                              <span className="font-bold text-slate-700 block mb-1">Outstation Daily Rate (PKR)</span>
                              <input suppressHydrationWarning
                                type="number"
                                min={500}
                                value={lfOutstationRate}
                                onChange={(e) => setLfOutstationRate(Number(e.target.value) || 0)}
                                className="w-full h-10 px-3 rounded-xl border border-slate-300 bg-white font-mono font-bold"
                              />
                            </label>
                            <label className="block">
                              <span className="font-bold text-slate-700 block mb-1">Monthly Salary Rate (PKR)</span>
                              <input suppressHydrationWarning
                                type="number"
                                min={5000}
                                value={lfMonthlyRate}
                                onChange={(e) => setLfMonthlyRate(Number(e.target.value) || 0)}
                                className="w-full h-10 px-3 rounded-xl border border-slate-300 bg-white font-mono font-bold"
                              />
                            </label>
                            <label className="block">
                              <span className="font-bold text-slate-700 block mb-1">Driving Experience (Years)</span>
                              <input suppressHydrationWarning
                                type="number"
                                min={1}
                                max={50}
                                value={lfExpYears}
                                onChange={(e) => setLfExpYears(Number(e.target.value) || 5)}
                                className="w-full h-10 px-3 rounded-xl border border-slate-300 bg-white font-bold"
                              />
                            </label>
                          </>
                        )}

                        {lfCategory === 'CITY_TO_CITY' && (
                          <>
                            <label className="block">
                              <span className="font-bold text-slate-700 block mb-1">Origin City *</span>
                              <select suppressHydrationWarning
                                value={lfOriginCity}
                                onChange={(e) => setLfOriginCity(e.target.value)}
                                className="w-full h-10 px-3 rounded-xl border border-slate-300 bg-white font-bold"
                              >
                                {PAKISTAN_MAJOR_CITIES.map((c) => (
                                  <option key={c} value={c}>
                                    {c}
                                  </option>
                                ))}
                              </select>
                            </label>
                            <label className="block">
                              <span className="font-bold text-slate-700 block mb-1">Destination City *</span>
                              <select suppressHydrationWarning
                                value={lfDestCity}
                                onChange={(e) => setLfDestCity(e.target.value)}
                                className="w-full h-10 px-3 rounded-xl border border-slate-300 bg-white font-bold"
                              >
                                {PAKISTAN_MAJOR_CITIES.map((c) => (
                                  <option key={c} value={c}>
                                    {c}
                                  </option>
                                ))}
                              </select>
                            </label>
                            <label className="block">
                              <span className="font-bold text-slate-700 block mb-1">Vehicle Model *</span>
                              <input suppressHydrationWarning
                                type="text"
                                required
                                value={lfSubType}
                                onChange={(e) => setLfSubType(e.target.value)}
                                placeholder="e.g. Honda Civic RS / Corolla Grande"
                                className="w-full h-10 px-3 rounded-xl border border-slate-300 bg-white font-bold"
                              />
                            </label>
                            <label className="block">
                              <span className="font-bold text-slate-700 block mb-1">Booking Mode</span>
                              <select suppressHydrationWarning
                                value={lfBookingMode}
                                onChange={(e) => setLfBookingMode(e.target.value)}
                                className="w-full h-10 px-3 rounded-xl border border-slate-300 bg-white font-bold"
                              >
                                <option value="BOTH">Seat Sharing &amp; Private Full Car</option>
                                <option value="SEATS">Seat Sharing Only</option>
                                <option value="FULL_CAR">Private Full Car Only</option>
                              </select>
                            </label>
                            <label className="block">
                              <span className="font-bold text-slate-700 block mb-1">Per-Seat Fare (PKR) *</span>
                              <input suppressHydrationWarning
                                type="number"
                                min={200}
                                required
                                value={lfRatePkr}
                                onChange={(e) => setLfRatePkr(Number(e.target.value) || 0)}
                                className="w-full h-10 px-3 rounded-xl border border-slate-300 bg-white font-mono font-bold"
                              />
                            </label>
                            <label className="block">
                              <span className="font-bold text-slate-700 block mb-1">Full Private Car Fare (PKR)</span>
                              <input suppressHydrationWarning
                                type="number"
                                min={0}
                                value={lfFullCarFare}
                                onChange={(e) => setLfFullCarFare(Number(e.target.value) || 0)}
                                className="w-full h-10 px-3 rounded-xl border border-slate-300 bg-white font-mono font-bold"
                              />
                            </label>
                          </>
                        )}

                        {lfCategory === 'PICK_AND_DROP' && (
                          <>
                            <label className="block sm:col-span-2">
                              <span className="font-bold text-slate-700 block mb-1">Shuttle Route Title *</span>
                              <input suppressHydrationWarning
                                type="text"
                                required
                                value={lfTitle}
                                onChange={(e) => setLfTitle(e.target.value)}
                                placeholder="e.g. Bahria Town → Gulberg & Main Boulevard Office Shuttle"
                                className="w-full h-10 px-3 rounded-xl border border-slate-300 bg-white font-bold"
                              />
                            </label>
                            <label className="block">
                              <span className="font-bold text-slate-700 block mb-1">Van / Coaster Model</span>
                              <input suppressHydrationWarning
                                type="text"
                                value={lfSubType}
                                onChange={(e) => setLfSubType(e.target.value)}
                                placeholder="e.g. Toyota Hiace High-Roof AC"
                                className="w-full h-10 px-3 rounded-xl border border-slate-300 bg-white font-bold"
                              />
                            </label>
                            <label className="block">
                              <span className="font-bold text-slate-700 block mb-1">Monthly Pass Fare (PKR) *</span>
                              <input suppressHydrationWarning
                                type="number"
                                min={1000}
                                required
                                value={lfRatePkr}
                                onChange={(e) => setLfRatePkr(Number(e.target.value) || 0)}
                                className="w-full h-10 px-3 rounded-xl border border-slate-300 bg-white font-mono font-bold"
                              />
                            </label>
                            <label className="block">
                              <span className="font-bold text-slate-700 block mb-1">Pickup Areas (Comma separated)</span>
                              <input suppressHydrationWarning
                                type="text"
                                value={lfPickupStops}
                                onChange={(e) => setLfPickupStops(e.target.value)}
                                className="w-full h-10 px-3 rounded-xl border border-slate-300 bg-white font-semibold"
                              />
                            </label>
                            <label className="block">
                              <span className="font-bold text-slate-700 block mb-1">Dropoff Areas (Comma separated)</span>
                              <input suppressHydrationWarning
                                type="text"
                                value={lfDropoffStops}
                                onChange={(e) => setLfDropoffStops(e.target.value)}
                                className="w-full h-10 px-3 rounded-xl border border-slate-300 bg-white font-semibold"
                              />
                            </label>
                          </>
                        )}

                        {lfCategory === 'SHIFTING' && (
                          <>
                            <label className="block">
                              <span className="font-bold text-slate-700 block mb-1">Mover / Service Title *</span>
                              <input suppressHydrationWarning
                                type="text"
                                required
                                value={lfTitle}
                                onChange={(e) => setLfTitle(e.target.value)}
                                placeholder="e.g. FastPack Home & Office Movers"
                                className="w-full h-10 px-3 rounded-xl border border-slate-300 bg-white font-bold"
                              />
                            </label>
                            <label className="block">
                              <span className="font-bold text-slate-700 block mb-1">Vehicle / Truck Tier</span>
                              <select suppressHydrationWarning
                                value={lfSubType}
                                onChange={(e) => setLfSubType(e.target.value)}
                                className="w-full h-10 px-3 rounded-xl border border-slate-300 bg-white font-bold"
                              >
                                <option value="Suzuki Ravi / Bolan Carry">Suzuki Ravi / Mini Carry</option>
                                <option value="Shehzore (2.5 Ton)">Hyundai Shehzore (2.5 Ton)</option>
                                <option value="Mazda T3500 Open / Box">Mazda T3500 Box Truck</option>
                                <option value="20ft / 40ft Goods Container">20ft / 40ft Goods Container</option>
                              </select>
                            </label>
                            <label className="block">
                              <span className="font-bold text-slate-700 block mb-1">Base Trip Rate (PKR) *</span>
                              <input suppressHydrationWarning
                                type="number"
                                min={500}
                                required
                                value={lfRatePkr}
                                onChange={(e) => setLfRatePkr(Number(e.target.value) || 0)}
                                className="w-full h-10 px-3 rounded-xl border border-slate-300 bg-white font-mono font-bold"
                              />
                            </label>
                            <label className="block">
                              <span className="font-bold text-slate-700 block mb-1">Per-KM Rate (PKR)</span>
                              <input suppressHydrationWarning
                                type="number"
                                min={0}
                                value={lfPerKmRate}
                                onChange={(e) => setLfPerKmRate(Number(e.target.value) || 0)}
                                className="w-full h-10 px-3 rounded-xl border border-slate-300 bg-white font-mono font-bold"
                              />
                            </label>
                            <label className="block">
                              <span className="font-bold text-slate-700 block mb-1">Per-Loader Helper Rate (PKR)</span>
                              <input suppressHydrationWarning
                                type="number"
                                min={0}
                                value={lfPerHelperRate}
                                onChange={(e) => setLfPerHelperRate(Number(e.target.value) || 0)}
                                className="w-full h-10 px-3 rounded-xl border border-slate-300 bg-white font-mono font-bold"
                              />
                            </label>
                            <label className="block">
                              <span className="font-bold text-slate-700 block mb-1">Max Labour Helpers Available</span>
                              <input suppressHydrationWarning
                                type="number"
                                min={0}
                                max={30}
                                value={lfMaxHelpers}
                                onChange={(e) => setLfMaxHelpers(Number(e.target.value) || 0)}
                                className="w-full h-10 px-3 rounded-xl border border-slate-300 bg-white font-bold"
                              />
                            </label>
                          </>
                        )}
                      </div>

                      {/* Mandatory 1–5 Vehicle / Service Pictures Across All 5 Categories */}
                      <VehiclePhotoGalleryUploader
                        images={lfImages}
                        onChange={setLfImages}
                        themeTone={
                          lfCategory === 'CITY_TO_CITY'
                            ? 'teal'
                            : lfCategory === 'DRIVER'
                              ? 'sky'
                              : lfCategory === 'PICK_AND_DROP'
                                ? 'violet'
                                : lfCategory === 'SHIFTING'
                                  ? 'orange'
                                  : 'emerald'
                        }
                        label="Vehicle / Service Pictures (1 to 5 Mandatory) *"
                        helperText="Upload 1 to 5 clear pictures (max 3MB each). Supports all photo formats, iPhone HEIC/HEIF & PDF (auto-displayed as image)."
                        onUploadingChange={setLfPhotosUploading}
                        compact
                      />

                      {Number(activeSub?.effective_featured_quota ?? activeSub?.featured_quota ?? 0) > 0 && (
                        <label className="flex items-center gap-2 p-2.5 rounded-xl bg-amber-50 border border-amber-200 cursor-pointer">
                          <input suppressHydrationWarning
                            type="checkbox"
                            checked={lfWantFeatured}
                            onChange={(e) => setLfWantFeatured(e.target.checked)}
                            className="w-4 h-4 accent-amber-500"
                          />
                          <span className="font-bold text-amber-900">
                            ★ Mark this listing as Featured Spotlight right away (uses partner&apos;s active Featured quota)
                          </span>
                        </label>
                      )}

                      <div className="flex justify-end gap-2 pt-2">
                        <button
                          type="button"
                          onClick={() => {
                            setShowListingForm(false);
                            setEditingListingId(null);
                          }}
                          className="h-10 px-4 rounded-xl border border-slate-300 bg-white text-slate-700 font-bold cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          disabled={busy || lfPhotosUploading}
                          className="h-10 px-5 rounded-xl bg-[#0B6B4F] hover:bg-[#08513C] text-white font-extrabold cursor-pointer disabled:opacity-50"
                        >
                          {lfPhotosUploading
                            ? 'Uploading Photos...'
                            : busy
                              ? 'Saving...'
                              : editingListingId
                                ? 'Save Changes'
                                : 'Publish Listing to Neon DB'}
                        </button>
                      </div>
                    </form>
                  )}

                  {/* Filter & Search Partner's Listings (Category-Wise + Search Bar + #1 Top Trusted Pinning) */}
                  {listings.length > 0 && (
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 p-3 rounded-2xl bg-slate-50 border border-slate-200">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setPartnerCatFilter('ALL')}
                          className={`px-2.5 py-1 rounded-lg font-bold text-[11px] cursor-pointer ${
                            partnerCatFilter === 'ALL'
                              ? 'bg-[#0B6B4F] text-white'
                              : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          All ({listings.length})
                        </button>
                        {Array.from(new Set(listings.map((l) => String(l.service_category)))).map((cat) => (
                          <button
                            key={cat}
                            type="button"
                            onClick={() => setPartnerCatFilter(cat)}
                            className={`px-2.5 py-1 rounded-lg font-bold text-[11px] cursor-pointer ${
                              partnerCatFilter === cat
                                ? 'bg-[#0B6B4F] text-white'
                                : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                            }`}
                          >
                            {CATEGORY_LABELS[cat] || cat} (
                            {listings.filter((l) => l.service_category === cat).length})
                          </button>
                        ))}
                      </div>
                      <div className="relative min-w-[200px]">
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
                        <input suppressHydrationWarning
                          type="search"
                          value={partnerListingSearch}
                          onChange={(e) => setPartnerListingSearch(e.target.value)}
                          placeholder="Search partner's listings..."
                          className="w-full h-8 pl-8 pr-2.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold outline-none focus:border-[#0B6B4F]"
                        />
                      </div>
                    </div>
                  )}

                  {/* Existing Partner Listings */}
                  {listings.length === 0 ? (
                    <div className="p-8 rounded-2xl border border-dashed border-slate-300 bg-slate-50 text-center text-slate-500">
                      No listings published on this partner&apos;s account yet. Click{' '}
                      <strong>+ Post New Listing for Partner</strong> above to add one for them.
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {listings
                        .filter((item) => {
                          if (partnerCatFilter !== 'ALL' && item.service_category !== partnerCatFilter) return false;
                          if (!partnerListingSearch.trim()) return true;
                          const q = partnerListingSearch.trim().toLowerCase();
                          return (
                            String(item.title || '').toLowerCase().includes(q) ||
                            String(item.city || '').toLowerCase().includes(q)
                          );
                        })
                        .map((item) => {
                          const isLive = !item.is_paused && item.moderation_status === 'APPROVED';
                          const isRowHighlighted = highlightedPartnerListingId === String(item.id);
                          const enrichedItem = {
                            ...item,
                            partner_id: partnerId,
                            partner_name: partner?.business_name || partner?.full_name || 'Partner',
                            partner_contact_name: partner?.full_name,
                            partner_phone: partner?.phone,
                            partner_email: partner?.email,
                            subscription_status: activeSub?.status || 'UNSUBSCRIBED',
                            subscription_plan_name: activeSub?.plan_name,
                            subscription_expires_at: activeSub?.expires_at,
                            subscription_amount_pkr: activeSub?.amount_paid_pkr,
                            subscription_payment_mode: activeSub?.payment_mode,
                            partner_featured_quota: activeSub?.effective_featured_quota ?? activeSub?.featured_quota ?? 0,
                            partner_verified_badge: activeSub?.effective_verified_badge ?? activeSub?.includes_verified_badge ?? false,
                          };
                          return (
                            <div
                              key={item.id}
                              className={`p-3.5 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs transition ${
                                isRowHighlighted
                                  ? 'border-2 border-[#0B6B4F] ring-4 ring-emerald-100 bg-emerald-50/40'
                                  : 'border-slate-200 bg-white'
                              }`}
                            >
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  {isRowHighlighted && (
                                    <span className="px-2 py-0.5 rounded bg-[#0B6B4F] text-white text-[10px] font-black uppercase">
                                      ● Inspected
                                    </span>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setHighlightedPartnerListingId(String(item.id));
                                      setInspectingPartnerListing(enrichedItem);
                                    }}
                                    className="font-extrabold text-sm text-[#101828] hover:text-[#0B6B4F] text-left cursor-pointer"
                                  >
                                    {item.title}
                                  </button>
                                  <span
                                    className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                                      isLive
                                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                        : 'bg-amber-50 text-amber-800 border border-amber-200'
                                    }`}
                                  >
                                    {isLive ? 'LIVE' : item.is_paused ? 'PAUSED' : item.moderation_status}
                                  </span>
                                  {item.is_top_trusted && (
                                    <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-100 text-amber-950 border border-amber-400">
                                      👑 #1 TOP TRUSTED ({CATEGORY_LABELS[item.service_category] || item.service_category})
                                    </span>
                                  )}
                                  {item.is_featured && (
                                    <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-50 text-amber-900 border border-amber-300">
                                      ★ FEATURED
                                    </span>
                                  )}
                                </div>
                                <p className="text-[11px] text-slate-600 mt-0.5">
                                  {CATEGORY_LABELS[item.service_category] || item.service_category} · {item.city} ·{' '}
                                  <strong className="text-[#0B6B4F] font-mono">
                                    PKR {Number(item.rate_pkr || 0).toLocaleString()}/{item.rate_unit}
                                  </strong>
                                  {item.featured_expires_at && item.is_featured && (
                                    <span className="text-amber-700 ml-1.5">
                                      · Featured until {new Date(item.featured_expires_at).toLocaleDateString('en-GB')}
                                    </span>
                                  )}
                                </p>
                              </div>

                              <div className="flex items-center gap-1.5 flex-wrap shrink-0">
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => {
                                    setHighlightedPartnerListingId(String(item.id));
                                    setInspectingPartnerListing(enrichedItem);
                                  }}
                                  className={`px-2.5 py-1.5 rounded-lg font-extrabold text-[11px] flex items-center gap-1 cursor-pointer ${
                                    item.moderation_status !== 'APPROVED'
                                      ? 'bg-[#0B6B4F] hover:bg-[#08513C] text-white'
                                      : 'bg-slate-900 hover:bg-slate-800 text-white'
                                  }`}
                                >
                                  <Eye className="w-3 h-3" />
                                  <span>{item.moderation_status !== 'APPROVED' ? 'Inspect & Approve' : 'Inspect'}</span>
                                </button>

                                {permissions.isSuperAdmin && isLive && (
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => {
                                      setHighlightedPartnerListingId(String(item.id));
                                      handleListingOp(
                                        item,
                                        item.is_top_trusted ? 'UNPIN_TOP_TRUSTED' : 'PIN_TOP_TRUSTED'
                                      );
                                    }}
                                    className={`px-2.5 py-1.5 rounded-lg font-extrabold text-[11px] flex items-center gap-1 cursor-pointer border ${
                                      item.is_top_trusted
                                        ? 'bg-amber-100 border-amber-400 text-amber-950 hover:bg-amber-200'
                                        : 'bg-white border-indigo-200 text-indigo-900 hover:bg-indigo-50'
                                    }`}
                                    title="Pin this listing at Rank #1 Top Trusted in its category"
                                  >
                                    <Crown className="w-3 h-3 text-amber-600" />
                                    <span>{item.is_top_trusted ? 'Unpin #1' : 'Pin #1 in Category'}</span>
                                  </button>
                                )}

                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => {
                                    setHighlightedPartnerListingId(String(item.id));
                                    openEditListingForm(item);
                                  }}
                                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 font-bold text-[11px] flex items-center gap-1 cursor-pointer"
                                >
                                  <Edit3 className="w-3 h-3" />
                                  <span>Edit</span>
                                </button>
                                {permissions.canGrantFeatured && isLive && (
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => {
                                      setHighlightedPartnerListingId(String(item.id));
                                      handleListingOp(item, item.is_featured ? 'UNFEATURE' : 'FEATURE');
                                    }}
                                    className={`px-2.5 py-1.5 rounded-lg font-bold text-[11px] cursor-pointer border ${
                                      item.is_featured
                                        ? 'bg-amber-100 border-amber-300 text-amber-900 hover:bg-amber-200'
                                        : 'bg-white border-amber-300 text-amber-800 hover:bg-amber-50'
                                    }`}
                                  >
                                    {item.is_featured ? '★ Unfeature' : '★ Feature'}
                                  </button>
                                )}
                                {item.is_featured && permissions.canGrantFeatured && isLive && (
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => handleListingOp(item, 'BOOST')}
                                    className="px-2.5 py-1.5 rounded-lg bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-900 font-bold text-[11px] flex items-center gap-1 cursor-pointer"
                                    title="Boost to top of Featured feed"
                                  >
                                    <Rocket className="w-3 h-3" />
                                    <span>Boost</span>
                                  </button>
                                )}
                                {item.moderation_status === 'APPROVED' && (
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => handleListingOp(item, item.is_paused ? 'RESUME' : 'PAUSE')}
                                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 font-bold text-[11px] flex items-center gap-1 cursor-pointer"
                                  >
                                    {item.is_paused ? <Play className="w-3 h-3 text-emerald-600" /> : <Pause className="w-3 h-3 text-amber-600" />}
                                    <span>{item.is_paused ? 'Resume' : 'Pause'}</span>
                                  </button>
                                )}
                                {permissions.canDeleteListings && (
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => handleListingOp(item, 'DELETE')}
                                    className="px-2 py-1.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-[11px] cursor-pointer"
                                    title="Delete listing"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Listing Inspection & Approval Popup Modal inside Partner Profile */}
      {inspectingPartnerListing && (
        <ListingInspectionApprovalModal
          listing={inspectingPartnerListing}
          isSuperAdmin={permissions.isSuperAdmin}
          canManageListings={permissions.canManageListings}
          canGrantFeatured={permissions.canGrantFeatured}
          busy={busy}
          onClose={() => setInspectingPartnerListing(null)}
          onRunOperation={(it, op, reason) => handleListingOp(it, op, reason)}
        />
      )}
    </div>
  );
}

