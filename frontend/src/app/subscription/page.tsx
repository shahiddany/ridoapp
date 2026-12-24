'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { AppHeader } from '@/components/AppHeader';
import { AppFooter } from '@/components/AppFooter';
import { MobileNavBar } from '@/components/MobileNavBar';
import { validatePromoCode, PromoCode } from '@/data/promoCodes';
import { PENDING_PROMO_STORAGE_KEY } from '@/data/websiteCmsConfig';
import { BlueVerifiedBadge } from '@/components/BlueVerifiedBadge';
import {
  getActiveUser,
  setActiveUser,
  RegisteredUser,
  recordSubscriptionPayment,
  saveAllRegisteredUsers,
  getAllRegisteredUsers,
} from '@/data/userAuth';
import { getPaymentSlipError } from '@/lib/paymentSlip';
import {
  TID_PENDING_MARKER,
  evaluateMultiSlipPayment,
  formatTransactionRefDisplay,
  isPendingTransactionRef,
} from '@/lib/paymentSlipOcr';
import { readPaymentSlip } from '@/lib/slipOcrBrowser';
import { getRoleTheme, RoleThemeTone, roleToneToDataRole } from '@/lib/roleTheme';
import { useBrandName } from '@/hooks/useSiteBranding';
import { PortalQuickControls } from '@/components/ui/PortalQuickControls';
import {
  ShieldCheck,
  Check,
  Upload,
  Sparkles,
  CreditCard,
  Building2,
  Smartphone,
  AlertCircle,
  Clock,
  ArrowRight,
  Zap,
  CheckCircle2,
  Loader2,
  ArrowLeft,
  Copy,
  Receipt,
  Eye,
  X,
  RefreshCw,
  Plus,
  Trash2,
} from 'lucide-react';

type PartnerServiceCategory =
  | 'CAR_RENTAL'
  | 'DRIVER'
  | 'CITY_TO_CITY'
  | 'PICK_AND_DROP'
  | 'SHIFTING';

interface PlanDefinition {
  id: string;
  name: string;
  category: PartnerServiceCategory;
  quota: number;
  quotaSummary: string;
  features: string[];
  was: number;
  now: number;
  popular?: boolean;
  durationDays?: number;
  durationLabel?: string;
  featuredQuota?: number;
  featuredDurationDays?: number;
  weeklyBoostQuota?: number;
  includesVerifiedBadge?: boolean;
}

interface RoleCheckoutMeta {
  category: PartnerServiceCategory;
  targetRole: 'LISTER' | 'DRIVER' | 'PROVIDER';
  themeTone: RoleThemeTone;
  badgeLabel: string;
  pageTitle: string;
  pageSubtitle: string;
  unitSingular: string;
  unitPlural: string;
  dashboardHref: string;
  billingHref: string;
  selectedBorder: string;
  selectedRing: string;
  selectedSoftBg: string;
}

const ROLE_CHECKOUT_META: Record<PartnerServiceCategory, RoleCheckoutMeta> = {
  CAR_RENTAL: {
    category: 'CAR_RENTAL',
    targetRole: 'LISTER',
    themeTone: 'emerald',
    badgeLabel: 'Rent-a-Car Fleet Partner',
    pageTitle: 'Choose Your Fleet Rental Pass',
    pageSubtitle: 'Publish your rental cars live, unlock your Digital Showroom link, and receive direct customer calls & WhatsApp bookings.',
    unitSingular: 'Rental Car',
    unitPlural: 'Rental Cars',
    dashboardHref: '/lister',
    billingHref: '/lister?tab=subscription',
    selectedBorder: 'border-gr-text',
    selectedRing: 'ring-4 ring-gr-text/15',
    selectedSoftBg: 'bg-gr-soft/50',
  },
  DRIVER: {
    category: 'DRIVER',
    targetRole: 'DRIVER',
    themeTone: 'sky',
    badgeLabel: 'Independent Driver / Captain',
    pageTitle: 'Choose Your Captain Membership Pass',
    pageSubtitle: 'Go online in the driver directory, showcase your daily & outstation rates, and get hired directly by vehicle owners & families.',
    unitSingular: 'Captain Profile',
    unitPlural: 'Captain Profiles',
    dashboardHref: '/driver',
    billingHref: '/driver?tab=subscription',
    selectedBorder: 'border-sky-600',
    selectedRing: 'ring-4 ring-sky-600/15',
    selectedSoftBg: 'bg-sky-50/50',
  },
  CITY_TO_CITY: {
    category: 'CITY_TO_CITY',
    targetRole: 'PROVIDER',
    themeTone: 'teal',
    badgeLabel: 'Intercity Highway Operator',
    pageTitle: 'Choose Your City-to-City Route Pass',
    pageSubtitle: 'Publish motorway & intercity routes (seat sharing or private full car), unlock your Highway Showroom link, and get direct passenger bookings.',
    unitSingular: 'Intercity Route',
    unitPlural: 'Intercity Routes',
    dashboardHref: '/intercity',
    billingHref: '/intercity?tab=billing',
    selectedBorder: 'border-teal-600',
    selectedRing: 'ring-4 ring-teal-600/15',
    selectedSoftBg: 'bg-teal-50/50',
  },
  PICK_AND_DROP: {
    category: 'PICK_AND_DROP',
    targetRole: 'PROVIDER',
    themeTone: 'violet',
    badgeLabel: 'Pick & Drop Shuttle Operator',
    pageTitle: 'Choose Your Daily Pick & Drop Pass',
    pageSubtitle: 'List office, school & university commuter routes with stop-by-stop matching and receive direct monthly seat subscribers.',
    unitSingular: 'Commuter Route',
    unitPlural: 'Commuter Routes',
    dashboardHref: '/provider?mode=pick_and_drop',
    billingHref: '/provider?mode=pick_and_drop&tab=subscription',
    selectedBorder: 'border-violet-600',
    selectedRing: 'ring-4 ring-violet-600/15',
    selectedSoftBg: 'bg-violet-50/50',
  },
  SHIFTING: {
    category: 'SHIFTING',
    targetRole: 'PROVIDER',
    themeTone: 'orange',
    badgeLabel: 'Movers & Goods Shifting Partner',
    pageTitle: 'Choose Your Movers & Cargo Pass',
    pageSubtitle: 'List moving trucks, loaders & labour teams, unlock your Digital Showroom link, and receive direct home & commercial shifting leads.',
    unitSingular: 'Moving Vehicle / Unit',
    unitPlural: 'Moving Vehicles / Units',
    dashboardHref: '/provider?mode=commercial_cargo',
    billingHref: '/provider?mode=commercial_cargo&tab=subscription',
    selectedBorder: 'border-[#C2410C]',
    selectedRing: 'ring-4 ring-[#C2410C]/15',
    selectedSoftBg: 'bg-orange-50/50',
  },
};

function resolveCategoryForUser(u: RegisteredUser | null): PartnerServiceCategory {
  if (!u) return 'CAR_RENTAL';
  if (u.role === 'DRIVER') return 'DRIVER';
  if (u.role === 'PROVIDER') {
    const sub = String(u.providerSubtype || '').toUpperCase();
    if (sub === 'CITY_TO_CITY') return 'CITY_TO_CITY';
    if (sub === 'PICK_AND_DROP') return 'PICK_AND_DROP';
    return 'SHIFTING';
  }
  return 'CAR_RENTAL';
}

export default function SubscriptionPage() {
  const brandName = useBrandName();
  const [activeUser, setActiveUserState] = useState<RegisteredUser | null>(null);
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState<PartnerServiceCategory>('CAR_RENTAL');
  const [selectedPlanId, setSelectedPlanId] = useState<string>('');

  // Live DB Plans & Payment Methods from Super Admin Settings
  const [dbPlans, setDbPlans] = useState<any[]>([]);
  const [isLoadingPlans, setIsLoadingPlans] = useState(true);
  const [livePaymentMethods, setLivePaymentMethods] = useState<any>(null);
  const [selectedChannelKey, setSelectedChannelKey] = useState<string>('wallet');
  const [copiedField, setCopiedField] = useState<string | null>(null);

  // Featured Ads Add-On & Standalone Mode (?mode=featured for already-active subscribers)
  const [purchaseMode, setPurchaseMode] = useState<'SUBSCRIPTION' | 'FEATURED_ADDON'>('SUBSCRIPTION');
  const [requestedFeaturedMode, setRequestedFeaturedMode] = useState<boolean>(false);
  const [featuredAddonCount, setFeaturedAddonCount] = useState<number>(0);
  const [selectedFeaturedTierId, setSelectedFeaturedTierId] = useState<string>('30d');
  const [featuredAddonPolicy, setFeaturedAddonPolicy] = useState<{
    enabled: boolean;
    pricePerSlotPkr: number;
    defaultWeeklyBoosts: number;
    includesVerifiedBadge: boolean;
    tiers?: Array<{
      id: string;
      label: string;
      durationDays: number;
      pricePerSlotPkr: number;
      weeklyBoosts: number;
      isActive?: boolean;
    }>;
  }>({
    enabled: true,
    pricePerSlotPkr: 1500,
    defaultWeeklyBoosts: 3,
    includesVerifiedBadge: true,
    tiers: [
      { id: '7d', label: '1 Week (7 Days)', durationDays: 7, pricePerSlotPkr: 700, weeklyBoosts: 2, isActive: true },
      { id: '15d', label: '15 Days', durationDays: 15, pricePerSlotPkr: 1100, weeklyBoosts: 3, isActive: true },
      { id: '30d', label: '1 Month (30 Days)', durationDays: 30, pricePerSlotPkr: 1500, weeklyBoosts: 3, isActive: true },
    ],
  });

  // Payment Proof (Clean Screenshot Upload + Smart Non-Blocking AI Vision OCR controlled by Super Admin Master Switch)
  const [transactionRef, setTransactionRef] = useState('');
  const [userEditedTidManually, setUserEditedTidManually] = useState(false);
  const [ocrMasterConfig, setOcrMasterConfig] = useState<{
    enabled: boolean;
    autoVerifyAmountOnCheckout: boolean;
  }>({
    enabled: true,
    autoVerifyAmountOnCheckout: true,
  });
  const [uploadedSlips, setUploadedSlips] = useState<
    Array<{
      id: string;
      url: string;
      fileName: string;
      scanning?: boolean;
      detectedAmountPkr?: number | null;
      detectedReference?: string | null;
      ocrEngine?: string | null;
    }>
  >([]);
  const [slipModalUrl, setSlipModalUrl] = useState<string | null>(null);
  const [isUploadingSlip, setIsUploadingSlip] = useState(false);

  const hydrateSlipsFromUrls = (urlsInput?: string[] | null, primaryUrl?: string | null) => {
    const rawList = Array.isArray(urlsInput) && urlsInput.length > 0
      ? urlsInput
      : primaryUrl
      ? [primaryUrl]
      : [];
    const unique = Array.from(new Set(rawList.filter(Boolean)));
    const items = unique.map((url, idx) => ({
      id: `existing-slip-${idx}-${Date.now()}`,
      url,
      fileName: unique.length > 1 ? `payment-receipt-${idx + 1}.png` : 'payment-receipt.png',
      scanning: false,
      detectedAmountPkr: null,
      detectedReference: null,
      ocrEngine: null,
    }));
    setUploadedSlips(items);
  };

  // Promo Code
  const [promoCodeInput, setPromoCodeInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState<PromoCode | null>(null);
  const [suggestedPromoCode, setSuggestedPromoCode] = useState<string>('');
  const [suggestedPromoExpiresAt, setSuggestedPromoExpiresAt] = useState<string>('');
  const [promoMessage, setPromoMessage] = useState('');
  const [promoError, setPromoError] = useState(false);

  // Submission & Live Subscriptions State
  const [isSuccess, setIsSuccess] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successType, setSuccessType] = useState<'trial' | 'paid' | 'pending'>('trial');
  const [submittedSubRecord, setSubmittedSubRecord] = useState<any | null>(null);
  const [validationError, setValidationError] = useState('');
  const [dbSubscriptions, setDbSubscriptions] = useState<any[]>([]);
  const [isLoadingSubs, setIsLoadingSubs] = useState(true);
  const [freeTrialPolicy, setFreeTrialPolicy] = useState<any>({
    enabled: false,
    mode: 'DISABLED',
    afterDays: 3,
    allowedUserIds: [],
  });
  const [freeTrialUsed, setFreeTrialUsed] = useState(false);
  const [editingSubId, setEditingSubId] = useState<string | null>(null);
  const [subBusyId, setSubBusyId] = useState<string | null>(null);

  const scrollToConfirmationCard = () => {
    if (typeof window === 'undefined') return;
    requestAnimationFrame(() => {
      setTimeout(() => {
        const el = document.getElementById('payment-confirmation-section');
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }, 60);
    });
  };

  const roleMeta = ROLE_CHECKOUT_META[selectedCategory] || ROLE_CHECKOUT_META.CAR_RENTAL;
  const theme = getRoleTheme(roleMeta.themeTone);

  const formatPKR = (v: number) => `Rs. ${Math.max(0, Math.round(v)).toLocaleString('en-US')}`;

  const copyValue = (text: string, key: string) => {
    if (!text || typeof navigator === 'undefined' || !navigator.clipboard) return;
    navigator.clipboard.writeText(text);
    setCopiedField(key);
    setTimeout(() => setCopiedField(null), 1800);
  };

  const loadMySubscriptions = (autoShowPendingScreen = false, silent = false) => {
    if (!silent) setIsLoadingSubs(true);
    fetch(`/api/subscriptions?t=${Date.now()}`, { credentials: 'include', cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.success && Array.isArray(data.subscriptions)) {
          setDbSubscriptions(data.subscriptions);
          if (data.freeTrialPolicy) setFreeTrialPolicy(data.freeTrialPolicy);
          if (data.featuredAddonPolicy) {
            setFeaturedAddonPolicy((prev) => ({ ...prev, ...data.featuredAddonPolicy }));
            if (data.featuredAddonPolicy.enabled === false) setFeaturedAddonCount(0);
          }
          if (typeof data.freeTrialUsed === 'boolean') setFreeTrialUsed(data.freeTrialUsed);

          // Live DB Sync: keep local auth snapshot & confirmation card in sync if verification team approves or rejects!
          const liveActive = data.subscriptions.find(
            (s: any) =>
              String(s.purchase_type || 'SUBSCRIPTION') !== 'FEATURED_ADDON' &&
              s.status === 'ACTIVE' &&
              (!s.expires_at || new Date(s.expires_at) > new Date())
          );
          const livePending = data.subscriptions.find((s: any) => s.status === 'PENDING_APPROVAL');
          if (liveActive) {
            setSubmittedSubRecord(liveActive);
            setSuccessType((prev) => (prev === 'pending' ? 'paid' : prev));
            const currU = getActiveUser();
            if (currU && currU.subscription?.status !== 'ACTIVE') {
              currU.subscription = {
                ...(currU.subscription || {}),
                status: 'ACTIVE',
                planId: liveActive.plan_id || currU.subscription?.planId || '',
                planName: liveActive.catalog_plan_name || liveActive.plan_name || currU.subscription?.planName || 'Active Pass',
                targetRole: roleMeta.targetRole,
                wasPrice: Number(liveActive.price_pkr || liveActive.amount_paid_pkr || 0),
                nowPrice: Number(liveActive.amount_paid_pkr || 0),
                amountPaid: Number(liveActive.amount_paid_pkr || 0),
                currency: 'PKR',
                symbol: 'Rs',
                paymentRef: liveActive.payment_reference || '',
                requestedAt: liveActive.created_at || new Date().toISOString(),
                approvedAt: liveActive.updated_at || new Date().toISOString(),
                quota: Number(liveActive.max_listings_quota ?? liveActive.max_quota ?? 1),
                usedQuota: Number(liveActive.current_used_quota ?? 0),
                renewsOn: liveActive.expires_at
                  ? new Date(liveActive.expires_at).toLocaleDateString('en-GB', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                    })
                  : 'Active',
              };
              setActiveUser(currU);
              setActiveUserState({ ...currU });
              window.dispatchEvent(new Event('safarpk_auth_state_changed'));
            }
          } else if (livePending) {
            setSubmittedSubRecord(livePending);
          }

          if (typeof window !== 'undefined') {
            const sp = new URLSearchParams(window.location.search);
            const editParam = sp.get('editId');
            if (editParam && autoShowPendingScreen) {
              const target = data.subscriptions.find(
                (s: any) => s.id === editParam && (s.status === 'PENDING_APPROVAL' || s.status === 'REJECTED')
              );
              if (target) {
                setEditingSubId(target.id);
                setIsSuccess(false);
                if (target.plan_id) setSelectedPlanId(String(target.plan_id));
                if (target.payment_reference && !isPendingTransactionRef(target.payment_reference)) {
                  setTransactionRef(target.payment_reference);
                } else {
                  setTransactionRef('');
                }
                if (target.payment_slip_urls?.length || target.payment_slip_url) {
                  hydrateSlipsFromUrls(target.payment_slip_urls, target.payment_slip_url);
                }
                return;
              }
            }
            if (
              autoShowPendingScreen &&
              !liveActive &&
              sp.get('upgrade') !== 'true' &&
              livePending
            ) {
              setSubmittedSubRecord(livePending);
              setSuccessType('pending');
              setIsSuccess(true);
            }
          }
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!silent) setIsLoadingSubs(false);
      });
  };

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const sp = new URLSearchParams(window.location.search);
      if (sp.get('mode') === 'featured') {
        setRequestedFeaturedMode(true);
      }
    }

    const applyUser = (u: RegisteredUser | null) => {
      if (!u) return;
      setActiveUserState(u);
      setSelectedCategory(resolveCategoryForUser(u));
    };

    const cached = getActiveUser();
    if (cached) applyUser(cached);

    loadMySubscriptions(true);

    fetch(`/api/auth/me?t=${Date.now()}`, { cache: 'no-store', credentials: 'include' })
      .then((r) => (r.ok ? r.json() : null))
      .then((me) => {
        if (me?.authenticated && me?.user) {
          setActiveUser(me.user);
          applyUser(me.user);
          const defCode = me.user.defaultPromoCode;
          const defExp = me.user.defaultPromoExpiresAt;
          if (defCode && (!defExp || new Date(defExp) > new Date())) {
            const upper = String(defCode).toUpperCase();
            setSuggestedPromoCode(upper);
            setSuggestedPromoExpiresAt(defExp ? String(defExp).slice(0, 10) : '');
            setPromoCodeInput(upper);
          }
        } else if (!cached) {
          setActiveUserState(null);
        }
      })
      .catch(() => {})
      .finally(() => setIsCheckingAuth(false));

    fetch(`/api/admin/plans?t=${Date.now()}`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.success && Array.isArray(data.plans)) {
          setDbPlans(data.plans.filter((pl: any) => pl.is_active !== false));
        }
      })
      .catch(() => {})
      .finally(() => setIsLoadingPlans(false));

    fetch(`/api/settings?t=${Date.now()}`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.settings?.paymentMethods) {
          setLivePaymentMethods(data.settings.paymentMethods);
        }
        if (data?.settings?.featuredAddonPolicy) {
          setFeaturedAddonPolicy((prev) => ({ ...prev, ...data.settings.featuredAddonPolicy }));
          if (data.settings.featuredAddonPolicy.enabled === false) setFeaturedAddonCount(0);
        }
        if (data?.settings?.ocrVisionStatus) {
          setOcrMasterConfig({
            enabled: data.settings.ocrVisionStatus.enabled !== false,
            autoVerifyAmountOnCheckout: data.settings.ocrVisionStatus.autoVerifyAmountOnCheckout !== false,
          });
        }
      })
      .catch(() => {});
  }, []);

  // Auto-poll Neon DB every 6s while a subscription is pending verification so approval reflects LIVE without manual refresh!
  useEffect(() => {
    const hasPendingInDb = dbSubscriptions.some((s: any) => s.status === 'PENDING_APPROVAL');
    if (!isSuccess && !hasPendingInDb) return;
    const interval = setInterval(() => {
      loadMySubscriptions(false, true);
    }, 6000);
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSuccess, dbSubscriptions]);

  const activeDbSubscription = useMemo(
    () =>
      dbSubscriptions.find(
        (s: any) =>
          String(s.purchase_type || 'SUBSCRIPTION') !== 'FEATURED_ADDON' &&
          s.status === 'ACTIVE' &&
          (!s.expires_at || new Date(s.expires_at).getTime() > Date.now())
      ) || null,
    [dbSubscriptions]
  );

  // Auto-switch into Standalone Featured Ads mode when ?mode=featured and partner already has an active pass
  useEffect(() => {
    if (requestedFeaturedMode && activeDbSubscription && featuredAddonPolicy.enabled) {
      setPurchaseMode('FEATURED_ADDON');
      setFeaturedAddonCount((prev) => (prev > 0 ? prev : 1));
    } else if (!activeDbSubscription && purchaseMode === 'FEATURED_ADDON') {
      setPurchaseMode('SUBSCRIPTION');
    }
  }, [requestedFeaturedMode, activeDbSubscription, featuredAddonPolicy.enabled, purchaseMode]);

  const activeFeaturedTiers = useMemo(() => {
    const rawTiers = Array.isArray(featuredAddonPolicy.tiers) ? featuredAddonPolicy.tiers : [];
    const enabledTiers = rawTiers.filter((t) => t && t.isActive !== false && Number(t.durationDays) > 0);
    if (enabledTiers.length > 0) return enabledTiers;
    return [
      { id: '7d', label: '1 Week (7 Days)', durationDays: 7, pricePerSlotPkr: 700, weeklyBoosts: 2, isActive: true },
      { id: '15d', label: '15 Days', durationDays: 15, pricePerSlotPkr: 1100, weeklyBoosts: featuredAddonPolicy.defaultWeeklyBoosts || 3, isActive: true },
      { id: '30d', label: '1 Month (30 Days)', durationDays: 30, pricePerSlotPkr: featuredAddonPolicy.pricePerSlotPkr || 1500, weeklyBoosts: featuredAddonPolicy.defaultWeeklyBoosts || 3, isActive: true },
    ];
  }, [featuredAddonPolicy]);

  useEffect(() => {
    if (activeFeaturedTiers.length > 0 && !activeFeaturedTiers.some((t) => t.id === selectedFeaturedTierId)) {
      setSelectedFeaturedTierId(activeFeaturedTiers[0].id);
    }
  }, [activeFeaturedTiers, selectedFeaturedTierId]);

  const selectedFeaturedTier = useMemo(
    () =>
      activeFeaturedTiers.find((t) => t.id === selectedFeaturedTierId) ||
      activeFeaturedTiers[activeFeaturedTiers.length - 1],
    [activeFeaturedTiers, selectedFeaturedTierId]
  );

  const hasExistingOrPastSub = useMemo(
    () =>
      dbSubscriptions.some(
        (s: any) =>
          String(s.purchase_type || 'SUBSCRIPTION') !== 'FEATURED_ADDON' &&
          ['ACTIVE', 'EXPIRED', 'PAUSED'].includes(String(s.status || '').toUpperCase())
      ),
    [dbSubscriptions]
  );

  const activePlans: PlanDefinition[] = useMemo(() => {
    const nowTime = Date.now();
    const filtered = dbPlans.filter((pl) => {
      if (pl.is_active === false) return false;
      if (pl.package_expires_at && new Date(pl.package_expires_at).getTime() <= nowTime) return false;
      const pkgAudience = String(pl.audience || 'ALL').toUpperCase();
      if (pkgAudience === 'NEW_USERS' && hasExistingOrPastSub) return false;
      if (pkgAudience === 'EXISTING_SUBSCRIBERS' && !hasExistingOrPastSub) return false;
      if (String(pl.target_role || '').toUpperCase() !== roleMeta.targetRole) return false;

      if (roleMeta.targetRole === 'PROVIDER') {
        const svc = String(pl.service_category || '').toUpperCase();
        if (selectedCategory === 'CITY_TO_CITY') return svc === 'CITY_TO_CITY';
        if (selectedCategory === 'PICK_AND_DROP') return svc === 'PICK_AND_DROP';
        if (selectedCategory === 'SHIFTING') return svc === 'SHIFTING' || svc === 'COMMERCIAL_CARGO';
      }
      return true;
    });

    return filtered.map((pl, idx) => {
      const quota = Math.max(1, Number(pl.max_listings_quota || 1));
      const nowVal = Math.max(0, Number(pl.price_pkr || 0));
      const rawWas = Number(pl.was_price_pkr || 0);
      const wasVal = rawWas > nowVal ? rawWas : nowVal;
      const dDays =
        Number(pl.duration_days) > 0
          ? Number(pl.duration_days)
          : String(pl.billing_cycle || '').toUpperCase() === 'ANNUAL'
          ? 365
          : 30;
      const dLabel = pl.duration_label
        ? String(pl.duration_label)
        : dDays >= 30 && dDays % 30 === 0
        ? `${dDays / 30} Month${dDays / 30 > 1 ? 's' : ''}`
        : `${dDays} Day${dDays > 1 ? 's' : ''}`;

      const unitWord = quota === 1 ? roleMeta.unitSingular : roleMeta.unitPlural;
      const isMiddleRecommended =
        filtered.length >= 3
          ? idx === 1
          : filtered.length === 2
          ? idx === 1
          : Boolean(Number(pl.featured_quota || 0) > 0);

      return {
        id: String(pl.id),
        name: String(pl.plan_name || 'Partner Pass'),
        category: selectedCategory,
        quota,
        quotaSummary: `Up to ${quota} Live ${unitWord}`,
        durationDays: dDays,
        durationLabel: dLabel,
        featuredQuota: Number(pl.featured_quota ?? 0),
        featuredDurationDays: Number(pl.featured_duration_days ?? 30),
        weeklyBoostQuota: Number(pl.weekly_boost_quota ?? 0),
        includesVerifiedBadge: Boolean(pl.includes_verified_badge),
        features:
          Array.isArray(pl.features) && pl.features.length > 0
            ? pl.features.map(String)
            : [`Up to ${quota} Live ${unitWord}`, 'Public Digital Showroom Link', 'Direct WhatsApp & Call Inquiries'],
        was: wasVal,
        now: nowVal,
        popular: isMiddleRecommended,
      };
    });
  }, [dbPlans, hasExistingOrPastSub, roleMeta, selectedCategory]);

  // Keep selectedPlanId pointing to a valid plan in activePlans (defaulting to the Recommended plan or ?planId / ?minQuota)
  useEffect(() => {
    if (activePlans.length === 0) return;
    if (selectedPlanId && activePlans.some((p) => p.id === selectedPlanId)) return;

    if (typeof window !== 'undefined') {
      const sp = new URLSearchParams(window.location.search);
      const qPlanId = sp.get('planId');
      if (qPlanId && activePlans.some((p) => p.id === qPlanId)) {
        setSelectedPlanId(qPlanId);
        return;
      }
      if (sp.get('upgrade') === 'true') {
        const minQ = Number(sp.get('minQuota') || 3);
        const matchUpgrade = activePlans.find((p) => p.quota >= minQ);
        if (matchUpgrade) {
          setSelectedPlanId(matchUpgrade.id);
          return;
        }
      }
    }

    const recommended = activePlans.find((p) => p.popular && p.now > 0) || activePlans.find((p) => p.popular) || activePlans[0];
    setSelectedPlanId(recommended.id);
  }, [activePlans, selectedPlanId]);

  const currentPlan: PlanDefinition = useMemo(
    () =>
      activePlans.find((p) => p.id === selectedPlanId) ||
      activePlans[0] || {
        id: '',
        name: 'Partner Pass',
        category: selectedCategory,
        quota: 1,
        quotaSummary: `1 Live ${roleMeta.unitSingular}`,
        features: ['Direct WhatsApp & Call Leads', 'Public Digital Showroom Link'],
        was: 0,
        now: 0,
        durationDays: 30,
        durationLabel: '1 Month',
      },
    [activePlans, selectedPlanId, selectedCategory, roleMeta.unitSingular]
  );

  // Exact Capped Featured Validity Preview: min(selectedFeaturedTier.durationDays, remainingSubscriptionDays)
  const featuredCappedPreview = useMemo(() => {
    const tierDays = Math.max(1, Number(selectedFeaturedTier?.durationDays || 30));
    if (purchaseMode === 'FEATURED_ADDON' && activeDbSubscription?.expires_at) {
      const subEndMs = new Date(activeDbSubscription.expires_at).getTime();
      const remDays = Math.max(1, Math.ceil((subEndMs - Date.now()) / 86_400_000));
      const effectiveDays = Math.min(tierDays, remDays);
      const cappedDateMs = Math.min(Date.now() + tierDays * 86_400_000, subEndMs);
      return {
        tierDays,
        remDays,
        effectiveDays,
        isCappedBySub: tierDays > remDays,
        subEndFormatted: new Date(subEndMs).toLocaleDateString('en-GB', {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        }),
        featuredEndFormatted: new Date(cappedDateMs).toLocaleDateString('en-GB', {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        }),
      };
    }
    const planDays = Math.max(1, Number(currentPlan?.durationDays || 30));
    const effectiveDays = Math.min(tierDays, planDays);
    return {
      tierDays,
      remDays: planDays,
      effectiveDays,
      isCappedBySub: tierDays > planDays,
      subEndFormatted: null,
      featuredEndFormatted: new Date(Date.now() + effectiveDays * 86_400_000).toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      }),
    };
  }, [selectedFeaturedTier, purchaseMode, activeDbSubscription, currentPlan]);

  // Payment Channels dynamically built from Neon DB system_settings.payment_methods
  const paymentChannels = useMemo(() => {
    const pm = livePaymentMethods || {};
    const list: Array<{
      key: string;
      label: string;
      subLabel: string;
      modeNameForDb: string;
      icon: 'wallet' | 'bank' | 'custom';
      providerTitle: string;
      accountTitle: string;
      primaryNumber: string;
      primaryLabel: string;
      secondaryNumber?: string;
      secondaryLabel?: string;
      instructions?: string;
    }> = [];

    const epNum = String(pm.easypaisaNumber || '').trim();
    const jcNum = String(pm.jazzcashNumber || '').trim();
    if (epNum || jcNum || !livePaymentMethods) {
      list.push({
        key: 'wallet',
        label: 'JazzCash / EasyPaisa',
        subLabel: 'Instant Mobile Wallet',
        modeNameForDb: 'JazzCash / EasyPaisa Direct',
        icon: 'wallet',
        providerTitle: epNum && jcNum ? 'EasyPaisa & JazzCash' : epNum ? 'EasyPaisa' : 'JazzCash',
        accountTitle: pm.easypaisaTitle || pm.jazzcashTitle || `${brandName} Subscriptions`,
        primaryNumber: epNum || jcNum || 'Contact Support',
        primaryLabel: epNum ? 'EasyPaisa Mobile #' : 'JazzCash Mobile #',
        secondaryNumber: epNum && jcNum && jcNum !== epNum ? jcNum : undefined,
        secondaryLabel: epNum && jcNum && jcNum !== epNum ? 'JazzCash Mobile #' : undefined,
      });
    }

    const bankIban = String(pm.iban || '').trim();
    const bankAcc = String(pm.accountNumber || '').trim();
    const raast = String(pm.raastId || '').trim();
    if (bankIban || bankAcc || raast || !livePaymentMethods) {
      list.push({
        key: 'bank',
        label: pm.bankName ? `${pm.bankName} / Raast` : 'Bank Transfer / Raast',
        subLabel: 'IBFT / Raast Free Transfer',
        modeNameForDb: `Raast / ${pm.bankName || 'Bank'} Transfer`,
        icon: 'bank',
        providerTitle: pm.bankName || 'Bank Transfer / Raast',
        accountTitle: pm.bankTitle || `${brandName} Mobility Technologies (Pvt) Ltd`,
        primaryNumber: bankIban || bankAcc || raast || 'Contact Support',
        primaryLabel: bankIban ? 'IBAN Number' : bankAcc ? 'Account Number' : 'Raast ID',
        secondaryNumber: raast ? raast : bankIban && bankAcc ? bankAcc : undefined,
        secondaryLabel: raast ? 'Raast ID' : bankIban && bankAcc ? 'Account Number' : undefined,
      });
    }

    const customs = Array.isArray(pm.customMethods)
      ? pm.customMethods.filter(
          (m: any) => m && m.isActive !== false && String(m.label || '').trim() && String(m.accountNumber || '').trim()
        )
      : [];
    for (const cm of customs) {
      list.push({
        key: `custom:${cm.id}`,
        label: String(cm.label),
        subLabel: 'Direct Transfer',
        modeNameForDb: String(cm.label),
        icon: 'custom',
        providerTitle: String(cm.label),
        accountTitle: String(cm.accountTitle || pm.bankTitle || `${brandName} Subscriptions`),
        primaryNumber: String(cm.accountNumber),
        primaryLabel: 'Account / Wallet #',
        instructions: cm.instructions ? String(cm.instructions) : undefined,
      });
    }

    return list;
  }, [livePaymentMethods, brandName]);

  useEffect(() => {
    if (paymentChannels.length > 0 && !paymentChannels.some((c) => c.key === selectedChannelKey)) {
      setSelectedChannelKey(paymentChannels[0].key);
    }
  }, [paymentChannels, selectedChannelKey]);

  const selectedChannel = paymentChannels.find((c) => c.key === selectedChannelKey) || paymentChannels[0];

  // Pricing & Savings Math
  const isStandaloneFeatured = purchaseMode === 'FEATURED_ADDON' && Boolean(activeDbSubscription);
  const wasPrice = isStandaloneFeatured ? 0 : currentPlan.was;
  const nowPrice = isStandaloneFeatured ? 0 : currentPlan.now;
  let promoDiscount = 0;
  let extraDurationText = '';

  if (appliedPromo && !isStandaloneFeatured) {
    if (appliedPromo.discountType === 'PERCENTAGE') {
      promoDiscount = Math.round((nowPrice * (appliedPromo.discountValue || 0)) / 100);
    } else if (appliedPromo.discountType === 'FIXED_AMOUNT') {
      promoDiscount = Math.min(nowPrice, appliedPromo.discountValue || 0);
    }
    if (appliedPromo.extraDurationDays) {
      extraDurationText = `+${appliedPromo.extraDurationDays} Days Extra Validity`;
    } else if (appliedPromo.extraDurationMonths) {
      extraDurationText = `+${appliedPromo.extraDurationMonths} Month Extra Validity`;
    }
  }

  const addonUnitPrice = featuredAddonPolicy.enabled
    ? Math.max(0, Number(selectedFeaturedTier?.pricePerSlotPkr ?? featuredAddonPolicy.pricePerSlotPkr ?? 1500))
    : 0;
  const effectiveAddonCount = featuredAddonPolicy.enabled
    ? isStandaloneFeatured
      ? Math.max(1, featuredAddonCount || 1)
      : featuredAddonCount
    : 0;
  const featuredAddonTotal = effectiveAddonCount * addonUnitPrice;
  const finalTotal = isStandaloneFeatured
    ? featuredAddonTotal
    : Math.max(0, nowPrice - promoDiscount) + featuredAddonTotal;
  const isZeroDueCheckout = !isStandaloneFeatured && finalTotal <= 0 && Boolean(currentPlan.id);
  const packageDiscount = Math.max(0, wasPrice - nowPrice);
  const totalSaved = Math.max(0, packageDiscount + promoDiscount);

  const isTrialEligible = (() => {
    if (!freeTrialPolicy?.enabled || freeTrialUsed || !activeUser) return false;
    const mode = freeTrialPolicy.mode || 'ALL_PARTNERS';
    if (mode === 'ALL_PARTNERS') return true;
    if (mode === 'SPECIFIC_PARTNERS') {
      const ids: string[] = Array.isArray(freeTrialPolicy.allowedUserIds) ? freeTrialPolicy.allowedUserIds : [];
      return ids.includes(activeUser.id);
    }
    if (mode === 'AFTER_DAYS_UNSUBSCRIBED') {
      if (dbSubscriptions.some((s: any) => s.status === 'ACTIVE')) return false;
      const regAt = activeUser.registeredAt ? new Date(activeUser.registeredAt).getTime() : Date.now();
      const daysSince = (Date.now() - regAt) / (1000 * 60 * 60 * 24);
      return daysSince >= Number(freeTrialPolicy.afterDays || 3);
    }
    return false;
  })();

  const handleApplyPromo = async (codeToApply?: string, options?: { silentIfMismatch?: boolean }) => {
    const raw = (codeToApply || promoCodeInput).trim().toUpperCase();
    if (!raw) return;

    try {
      const apiRes = await fetch('/api/admin/promos/validate', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: raw,
          planId: currentPlan?.id,
          planName: currentPlan?.name,
          amountPkr: nowPrice,
          targetRole: roleMeta.targetRole,
          serviceCategory: selectedCategory,
        }),
      });
      const apiData = await apiRes.json().catch(() => null);
      if (apiRes.ok && apiData?.valid && apiData?.promo) {
        const dbP = apiData.promo;
        setPromoCodeInput(dbP.code);
        setAppliedPromo({
          id: raw,
          code: dbP.code,
          discountType: dbP.discountType === 'PERCENT' ? 'PERCENTAGE' : 'FIXED_AMOUNT',
          discountValue: Number(dbP.discountValue || 0),
          extraDurationDays: Number(dbP.extraDurationDays || 0) || undefined,
          allowedPlanIds: Array.isArray(dbP.allowedPlanIds) ? dbP.allowedPlanIds : [],
          targetCountries: ['GLOBAL'],
          targetRoles: ['ALL'],
          isActive: true,
          currentUses: 0,
        } as PromoCode & { allowedPlanIds?: string[] });
        setPromoError(false);
        setPromoMessage(
          dbP.extraDurationDays
            ? `✓ ${dbP.code} applied to ${currentPlan?.name || 'selected package'} — Save Rs. ${Number(dbP.discountAmount || 0).toLocaleString()} + ${dbP.extraDurationDays} bonus days`
            : `✓ ${dbP.code} applied to ${currentPlan?.name || 'selected package'} — Save Rs. ${Number(dbP.discountAmount || 0).toLocaleString()}`
        );
        return;
      }
      setAppliedPromo(null);
      if (!options?.silentIfMismatch) {
        setPromoError(true);
        setPromoMessage(apiData?.error || 'Invalid or ineligible promo code for this selected package.');
      } else {
        setPromoError(false);
        setPromoMessage('');
      }
    } catch {
      setAppliedPromo(null);
      if (!options?.silentIfMismatch) {
        setPromoError(true);
        setPromoMessage('Could not verify promo code right now. Please check your connection and try again.');
      }
    }
  };

  // Smart Announcement-Bar Copied Coupon Auto-Apply & Strict Package Eligibility Re-check
  useEffect(() => {
    if (isStandaloneFeatured || !currentPlan?.id) return;

    let pendingCode = '';
    if (typeof window !== 'undefined') {
      try {
        const rawPending = localStorage.getItem(PENDING_PROMO_STORAGE_KEY);
        if (rawPending) {
          const parsed = JSON.parse(rawPending);
          // Pending copied coupon remains active for 24 hours
          if (parsed?.code && Date.now() - Number(parsed.copiedAt || 0) < 24 * 3600 * 1000) {
            pendingCode = String(parsed.code).trim().toUpperCase();
          }
        }
      } catch {}
    }

    const candidateCode = appliedPromo?.code || pendingCode;
    if (!candidateCode) return;

    // Re-validate against the currently selected package:
    // - Auto-applies if eligible for currentPlan.id!
    // - Detaches silently without applying if restricted to a different package!
    void handleApplyPromo(candidateCode, { silentIfMismatch: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentPlan?.id, selectedCategory, isStandaloneFeatured]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onCopiedFromBanner = (e: Event) => {
      const code = String((e as CustomEvent)?.detail?.code || '').trim().toUpperCase();
      if (code && currentPlan?.id && !isStandaloneFeatured) {
        void handleApplyPromo(code, { silentIfMismatch: true });
      }
    };
    window.addEventListener('gorido_pending_promo_copied', onCopiedFromBanner);
    return () => window.removeEventListener('gorido_pending_promo_copied', onCopiedFromBanner);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentPlan?.id, selectedCategory, isStandaloneFeatured]);

  const handleDeletePendingSub = async (id: string) => {
    setSubBusyId(id);
    setValidationError('');
    try {
      const res = await fetch(`/api/subscriptions?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        setValidationError(data?.error || 'Could not delete pending subscription request.');
      } else {
        setDbSubscriptions((prev) => prev.filter((s) => s.id !== id));
        if (editingSubId === id) setEditingSubId(null);
        const remainingPending = dbSubscriptions.filter((s: any) => s.id !== id && s.status === 'PENDING_APPROVAL');
        if (remainingPending.length === 0 && successType === 'pending') {
          setIsSuccess(false);
          setSubmittedSubRecord(null);
        }
      }
    } catch {
      setValidationError('Network error while deleting subscription request.');
    }
    setSubBusyId(null);
  };

  const handleActivateTrial = async (planToActivate?: PlanDefinition) => {
    const p = planToActivate || currentPlan;
    const u = activeUser || getActiveUser();
    if (!u) {
      window.location.href = '/login?redirect=/subscription';
      return;
    }

    setValidationError('');
    setIsSubmitting(true);
    try {
      const apiRes = await fetch('/api/subscriptions', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          planId: p.id,
          planName: `${p.name} (7-Day Free Trial)`,
          planPricePkr: 0,
          planQuota: p.quota,
          isFreeTrial: true,
        }),
      });
      const apiData = await apiRes.json().catch(() => null);
      if (!apiRes.ok || !apiData?.success) {
        setValidationError(apiData?.error || 'Could not activate 7-Day Free Trial.');
        setIsSubmitting(false);
        return;
      }
      setFreeTrialUsed(true);
      loadMySubscriptions();
    } catch {
      setValidationError('Network error while activating 7-Day Free Trial.');
      setIsSubmitting(false);
      return;
    }

    const renewsDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    const renewsDateStr = renewsDate.toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });

    u.subscription = {
      status: 'ACTIVE',
      planId: p.id,
      planName: `${p.name} (7-Day Free Trial)`,
      targetRole: roleMeta.targetRole,
      wasPrice: p.was,
      nowPrice: 0,
      amountPaid: 0,
      currency: 'PKR',
      symbol: 'Rs',
      promoCodeApplied: '7_DAYS_TRIAL',
      paymentRef: 'TRIAL-ACTIVATION-FREE',
      requestedAt: new Date().toISOString(),
      approvedAt: new Date().toISOString(),
      quota: p.quota,
      usedQuota: u.subscription?.usedQuota || 0,
      renewsOn: `${renewsDateStr} (Trial)`,
    };

    setActiveUser(u);
    setActiveUserState({ ...u });
    window.dispatchEvent(new Event('safarpk_auth_state_changed'));
    setIsSubmitting(false);
    setSuccessType('trial');
    setIsSuccess(true);
    scrollToConfirmationCard();
  };

  const handleSubmitPayment = async () => {
    const u = activeUser || getActiveUser();
    if (!u) {
      window.location.href = '/login?redirect=/subscription';
      return;
    }

    if (!isStandaloneFeatured && !currentPlan?.id) {
      setValidationError('Please select a subscription package first.');
      return;
    }
    if (isStandaloneFeatured && effectiveAddonCount <= 0) {
      setValidationError('Please select at least 1 Featured Ad slot.');
      return;
    }

    if (isUploadingSlip) {
      setValidationError('Please wait for the payment slip upload to finish.');
      return;
    }

    if (!isZeroDueCheckout && uploadedSlips.length === 0 && !transactionRef.trim()) {
      setValidationError('Please upload your payment receipt screenshot or enter the Transaction Reference ID.');
      return;
    }

    setValidationError('');
    setIsSubmitting(true);

    const allSlipUrls = uploadedSlips.map((s) => s.url);
    const primarySlipUrl = allSlipUrls[0] || undefined;

    const refToSave = isZeroDueCheckout
      ? transactionRef.trim().toUpperCase() || `FREE-${Date.now().toString().slice(-6)}`
      : transactionRef.trim().toUpperCase() || TID_PENDING_MARKER;
    const isEditing = Boolean(editingSubId);
    const modeLabel = isZeroDueCheckout
      ? appliedPromo
        ? '100% Promo Waiver'
        : 'Starter Free Pass'
      : selectedChannel?.modeNameForDb || 'Manual Bank / Wallet Transfer';

    let confirmedSubscription: {
      status: string;
      id: string;
      plan_id?: string;
      plan_name?: string;
      amount_paid_pkr?: number | string;
      max_quota?: number;
      expires_at?: string | null;
      payment_reference?: string;
    };

    try {
      const apiRes = await fetch('/api/subscriptions', {
        method: isEditing ? 'PUT' : 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          isEditing
            ? {
                id: editingSubId,
                paymentMode: modeLabel,
                paymentReference: refToSave,
                paymentSlipUrl: primarySlipUrl,
                paymentSlipUrls: allSlipUrls,
              }
            : {
                planId: isStandaloneFeatured
                  ? activeDbSubscription?.plan_id || currentPlan.id
                  : currentPlan.id,
                planName: isStandaloneFeatured
                  ? `Featured Ads & Verified Badge (+${effectiveAddonCount} ${effectiveAddonCount === 1 ? 'Slot' : 'Slots'} · ${selectedFeaturedTier?.label || `${featuredCappedPreview.tierDays} Days`})`
                  : currentPlan.name,
                planPricePkr: finalTotal,
                planQuota: isStandaloneFeatured
                  ? Number(activeDbSubscription?.max_quota || currentPlan.quota || 1)
                  : currentPlan.quota,
                purchaseType: isStandaloneFeatured ? 'FEATURED_ADDON' : 'SUBSCRIPTION',
                featuredAddonCount: effectiveAddonCount,
                featuredTierId: selectedFeaturedTier?.id,
                featuredDurationDays: selectedFeaturedTier?.durationDays || 30,
                promoCode: isStandaloneFeatured ? undefined : appliedPromo?.code || undefined,
                paymentMode: modeLabel,
                paymentReference: refToSave,
                paymentSlipUrl: isZeroDueCheckout ? undefined : primarySlipUrl,
                paymentSlipUrls: isZeroDueCheckout ? [] : allSlipUrls,
              }
        ),
      });
      const apiData = await apiRes.json().catch(() => null);
      if (!apiRes.ok || !apiData?.success) {
        setValidationError(
          apiData?.error || `Could not submit subscription (${apiRes.status}). Please check your details and retry.`
        );
        setIsSubmitting(false);
        return;
      }
      if (!apiData.subscription || !['ACTIVE', 'PENDING_APPROVAL'].includes(apiData.subscription.status)) {
        setValidationError(
          'The server returned an unexpected subscription status. Please refresh and check your subscription before retrying.'
        );
        setIsSubmitting(false);
        return;
      }
      confirmedSubscription = apiData.subscription;
      setEditingSubId(null);
      setDbSubscriptions((prev) => {
        const filtered = prev.filter((s: any) => s.id !== apiData.subscription.id);
        return [apiData.subscription, ...filtered];
      });
      loadMySubscriptions(false);
    } catch (err: any) {
      setValidationError(err?.message || 'Network error while submitting subscription. Please try again.');
      setIsSubmitting(false);
      return;
    }

    const isActive = confirmedSubscription.status === 'ACTIVE';
    try {
      if (!isEditing) {
        recordSubscriptionPayment({
          userId: u.id,
          userName: u.name,
          businessName: u.businessName,
          phone: u.phone || '',
          role: roleMeta.targetRole,
          planId: confirmedSubscription.plan_id || currentPlan.id,
          planName: confirmedSubscription.plan_name || currentPlan.name,
          amountPaid: Number(confirmedSubscription.amount_paid_pkr ?? finalTotal),
          currency: 'PKR',
          symbol: 'Rs',
          paymentMode: modeLabel,
          paymentRef: confirmedSubscription.payment_reference || refToSave,
          status: isActive ? 'CONFIRMED' : 'PENDING',
          recordedBy: 'Partner Self-Checkout',
          slipUrl: primarySlipUrl,
          notes: isActive
            ? 'Subscription activated immediately.'
            : `Payment proof submitted via ${modeLabel}. Awaiting verification.`,
        });
      }

      if (isActive || u.subscription?.status !== 'ACTIVE') {
        u.subscription = {
          status: isActive ? 'ACTIVE' : 'PENDING_APPROVAL',
          planId: confirmedSubscription.plan_id || currentPlan.id,
          planName: confirmedSubscription.plan_name || currentPlan.name,
          targetRole: roleMeta.targetRole,
          wasPrice,
          nowPrice: Number(confirmedSubscription.amount_paid_pkr ?? finalTotal),
          amountPaid: Number(confirmedSubscription.amount_paid_pkr ?? finalTotal),
          currency: 'PKR',
          symbol: 'Rs',
          promoCodeApplied: appliedPromo?.code,
          paymentRef: confirmedSubscription.payment_reference || refToSave,
          requestedAt: new Date().toISOString(),
          approvedAt: isActive ? new Date().toISOString() : undefined,
          quota: Number(confirmedSubscription.max_quota ?? currentPlan.quota),
          usedQuota: u.subscription?.usedQuota || 0,
          renewsOn: confirmedSubscription.expires_at
            ? new Date(confirmedSubscription.expires_at).toLocaleDateString('en-GB', {
                day: 'numeric',
                month: 'short',
                year: 'numeric',
              })
            : `Pending ${brandName} Verification`,
        };
      }

      const all = getAllRegisteredUsers();
      saveAllRegisteredUsers(all.map((user) => (user.id === u.id ? u : user)));
      setActiveUser(u);
      setActiveUserState({ ...u });
      window.dispatchEvent(new Event('safarpk_auth_state_changed'));
      window.dispatchEvent(new Event('safarpk_ledger_updated'));
    } catch {}

    setSubmittedSubRecord(confirmedSubscription);
    setIsSubmitting(false);
    setSuccessType(isActive ? 'paid' : 'pending');
    setIsSuccess(true);
    scrollToConfirmationCard();
  };

  return (
    <div
      data-role={roleToneToDataRole(roleMeta.themeTone)}
      className="min-h-screen bg-[var(--bg)] font-sans text-[var(--ink)] flex flex-col pb-28 lg:pb-0"
    >
      <AppHeader />

      <main className="flex-1 max-w-[1180px] w-full mx-auto px-3.5 sm:px-6 lg:px-8 py-5 sm:py-8 flex flex-col gap-6">
        {/* Top Compact Navigation Bar */}
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <Link
            href={roleMeta.dashboardHref}
            className={`inline-flex items-center gap-1.5 text-xs font-extrabold ${theme.btnText} hover:underline`}
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Dashboard</span>
          </Link>

          <div className="flex items-center gap-2">
            <PortalQuickControls compact />
            {activeUser && activeUser.role !== 'CUSTOMER' && (
              <Link
                href={roleMeta.billingHref}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--card)] border border-[var(--line)] text-xs font-bold text-[var(--ink-2)] hover:border-[var(--a)] shadow-2xs"
              >
                <Receipt className="w-3.5 h-3.5 text-[var(--muted)]" />
                <span>Invoices &amp; Billing</span>
              </Link>
            )}
          </div>
        </div>

        {/* Role-Themed Futuristic Hero Header */}
        <section
          className={`${theme.heroBgClass} bg-gradient-to-br ${theme.heroGradient} text-white rounded-3xl p-5 sm:p-7 shadow-lg border border-white/10 relative overflow-hidden`}
        >
          <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
            <div className="space-y-2 max-w-2xl">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-3 py-1 rounded-full bg-white/15 border border-white/20 text-[11px] font-extrabold tracking-wide uppercase">
                  {roleMeta.badgeLabel}
                </span>
                {activeUser && (
                  <span className="text-xs text-slate-200 font-semibold">
                    {activeUser.businessName || activeUser.name}
                  </span>
                )}
                {activeDbSubscription && (
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-400 text-slate-950 text-[10px] font-black uppercase">
                    ● Active Until{' '}
                    {activeDbSubscription.expires_at
                      ? new Date(activeDbSubscription.expires_at).toLocaleDateString('en-GB', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })
                      : 'Verified'}
                  </span>
                )}
              </div>

              <h1 className="font-heading font-black text-xl sm:text-3xl tracking-tight text-white">
                {roleMeta.pageTitle}
              </h1>
              <p className="text-xs sm:text-sm text-slate-200/95 leading-relaxed">
                {roleMeta.pageSubtitle}
              </p>
            </div>

            {/* 2-Step Visual Progress Pill (Reflects Completed State When Submitted!) */}
            <div className="flex items-center gap-2 bg-black/25 border border-white/15 rounded-2xl p-2.5 shrink-0 self-start lg:self-center">
              <div
                className={`flex items-center gap-2 px-2.5 py-1.5 rounded-xl text-xs font-extrabold ${
                  isSuccess ? 'bg-white/15 text-emerald-200' : 'bg-white text-slate-950'
                }`}
              >
                <span
                  className={`w-5 h-5 rounded-full text-[10px] font-black flex items-center justify-center ${
                    isSuccess ? 'bg-emerald-400 text-slate-950' : 'bg-slate-900 text-white'
                  }`}
                >
                  {isSuccess ? '✓' : '1'}
                </span>
                <span>Select Pass</span>
              </div>
              <ArrowRight className="w-3.5 h-3.5 text-white/60 shrink-0" />
              <div
                className={`flex items-center gap-2 px-2.5 py-1.5 rounded-xl text-xs font-extrabold ${
                  isSuccess ? 'bg-white text-slate-950 shadow-xs' : 'bg-white/10 text-white font-bold'
                }`}
              >
                <span
                  className={`w-5 h-5 rounded-full text-[10px] font-black flex items-center justify-center ${
                    isSuccess
                      ? successType === 'pending'
                        ? 'bg-amber-500 text-white'
                        : 'bg-emerald-600 text-white'
                      : 'bg-white/20 text-white'
                  }`}
                >
                  {isSuccess ? (successType === 'pending' ? '⏳' : '✓') : '2'}
                </span>
                <span>
                  {isSuccess
                    ? successType === 'pending'
                      ? 'In Verification'
                      : 'Pass Active'
                    : isZeroDueCheckout
                    ? 'Instant Activate'
                    : 'Pay & Upload Slip'}
                </span>
              </div>
            </div>
          </div>

          {/* High-Conversion Value & FOMO Guarantee Strip */}
          <div className="mt-4 pt-3.5 border-t border-white/15 grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px] font-bold text-white/95">
            <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white/10 border border-white/10">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
              <span>Verified Fleet Storefront &amp; Instant Customer Leads</span>
            </div>
            <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white/10 border border-white/10">
              <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span>Direct WhatsApp, Call &amp; Showroom Leads</span>
            </div>
            <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white/10 border border-white/10">
              <ShieldCheck className="w-3.5 h-3.5 text-sky-300 shrink-0" />
              <span>Early Renewal Stacks Extra Days (Zero Lost)</span>
            </div>
          </div>

          {/* Guest Category Switcher (ONLY shown when visitor is not logged into a specific partner account) */}
          {!isCheckingAuth && (!activeUser || activeUser.role === 'CUSTOMER') && (
            <div className="mt-5 pt-4 border-t border-white/15 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {(
                [
                  { id: 'CAR_RENTAL', label: 'Rent-a-Car' },
                  { id: 'DRIVER', label: 'Driver / Captain' },
                  { id: 'CITY_TO_CITY', label: 'City-to-City' },
                  { id: 'PICK_AND_DROP', label: 'Pick & Drop' },
                  { id: 'SHIFTING', label: 'Movers & Cargo' },
                ] as Array<{ id: PartnerServiceCategory; label: string }>
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setSelectedCategory(tab.id);
                    setSelectedPlanId('');
                  }}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold whitespace-nowrap transition cursor-pointer ${
                    selectedCategory === tab.id
                      ? 'bg-white text-slate-950 shadow-sm'
                      : 'bg-white/10 text-white/85 hover:bg-white/20'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Customer Free-Forever Notice */}
        {activeUser?.role === 'CUSTOMER' && (
          <div className="p-4 sm:p-5 rounded-2xl bg-sky-50 border border-sky-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <Sparkles className="w-5 h-5 text-sky-600 shrink-0 mt-0.5" />
              <div>
                <h3 className="font-extrabold text-sm text-sky-950">Customer Accounts Are 100% Free</h3>
                <p className="text-xs text-sky-900 mt-0.5">
                  You never need a subscription to book cars, hire drivers, join shuttles, or request shifting quotes. Passes below are only for service partners.
                </p>
              </div>
            </div>
            <Link
              href="/register"
              className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-bold text-xs shrink-0"
            >
              Register Partner Account
            </Link>
          </div>
        )}

        {/* Active Subscription Stacking + Standalone Featured Mode Switcher */}
        {activeDbSubscription && !isSuccess && (
          <div className="p-4 sm:p-5 rounded-3xl bg-white border-2 border-emerald-200 shadow-2xs space-y-3.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <ShieldCheck className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
                <div className="text-xs text-slate-800">
                  <strong className="text-sm text-slate-900">
                    Active Pass: {activeDbSubscription.catalog_plan_name || activeDbSubscription.plan_name}
                  </strong>
                  <p className="text-slate-600 mt-0.5">
                    {isStandaloneFeatured
                      ? 'Standalone Mode: Buy ONLY Featured Ads & the Blue Verified Badge for your active pass. Your current listings & profile stay live.'
                      : 'Early Renewal Mode: Renewing or upgrading never hides your live listings — extra days stack onto your current expiry date.'}
                  </p>
                </div>
              </div>
              <Link
                href={roleMeta.dashboardHref}
                className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-extrabold shrink-0 self-start sm:self-center"
              >
                Open My Dashboard →
              </Link>
            </div>

            {featuredAddonPolicy.enabled && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setPurchaseMode('SUBSCRIPTION');
                  }}
                  className={`p-3 rounded-2xl border text-left transition cursor-pointer flex items-center justify-between gap-2 ${
                    !isStandaloneFeatured
                      ? `${roleMeta.selectedSoftBg} border-2 ${roleMeta.selectedBorder} shadow-2xs`
                      : 'bg-slate-50 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <div>
                    <span className="text-xs font-extrabold text-slate-900 block">
                      📦 Renew or Upgrade Subscription Pass
                    </span>
                    <span className="text-[11px] text-slate-500 block">
                      Extend pass validity or increase total listing quota
                    </span>
                  </div>
                  {!isStandaloneFeatured && <Check className={`w-4 h-4 ${theme.btnText} shrink-0`} />}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setPurchaseMode('FEATURED_ADDON');
                    setFeaturedAddonCount((prev) => (prev > 0 ? prev : 1));
                  }}
                  className={`p-3 rounded-2xl border text-left transition cursor-pointer flex items-center justify-between gap-2 ${
                    isStandaloneFeatured
                      ? 'bg-amber-50 border-2 border-amber-500 ring-4 ring-amber-500/15 shadow-2xs'
                      : 'bg-slate-50 border-slate-200 hover:bg-amber-50/50'
                  }`}
                >
                  <div>
                    <span className="text-xs font-extrabold text-slate-900 flex items-center gap-1.5">
                      <span>★ Buy Featured Ads &amp; Verified Badge Only</span>
                    </span>
                    <span className="text-[11px] text-slate-600 block">
                      Get Blue Verified Star + Top-of-Search for 1 Week, 15 Days, or 1 Month
                    </span>
                  </div>
                  {isStandaloneFeatured && <Check className="w-4 h-4 text-amber-700 shrink-0" />}
                </button>
              </div>
            )}
          </div>
        )}

        {/* SUCCESS / PENDING CONFIRMATION SCREEN (Focused directly on submit + Live DB Details) */}
        {isSuccess && (() => {
          const liveSub =
            (submittedSubRecord?.id &&
              dbSubscriptions.find((s: any) => String(s.id) === String(submittedSubRecord.id))) ||
            submittedSubRecord ||
            dbSubscriptions.find((s: any) => s.status === 'PENDING_APPROVAL') ||
            activeDbSubscription;
          const livePlanTitle =
            liveSub?.catalog_plan_name || liveSub?.plan_name || currentPlan.name || 'Subscription Pass';
          const liveAmount = Number(liveSub?.amount_paid_pkr ?? liveSub?.price_pkr ?? finalTotal ?? 0);
          const liveMode = liveSub?.payment_mode || selectedChannel?.modeNameForDb || 'Bank / Wallet Transfer';
          const liveRef = liveSub?.payment_reference;
          const liveSlip =
            (Array.isArray(liveSub?.payment_slip_urls) && liveSub.payment_slip_urls[0]) ||
            liveSub?.payment_slip_url ||
            null;
          const isRejectedNow = liveSub?.status === 'REJECTED';

          return (
            <div
              id="payment-confirmation-section"
              className={`scroll-mt-20 p-5 sm:p-8 rounded-3xl bg-white border-2 shadow-xl flex flex-col items-center text-center gap-4 ${
                isRejectedNow
                  ? 'border-rose-400'
                  : successType === 'pending'
                  ? 'border-amber-400'
                  : roleMeta.selectedBorder
              }`}
            >
              <div
                className={`w-14 h-14 sm:w-16 sm:h-16 rounded-2xl flex items-center justify-center ${
                  isRejectedNow
                    ? 'bg-rose-100 text-rose-700'
                    : successType === 'pending'
                    ? 'bg-amber-100 text-amber-700'
                    : `${theme.softBg} ${theme.btnText}`
                }`}
              >
                {isRejectedNow ? (
                  <AlertCircle className="w-8 h-8 sm:w-9 sm:h-9" />
                ) : successType === 'pending' ? (
                  <Clock className="w-8 h-8 sm:w-9 sm:h-9 animate-pulse" />
                ) : (
                  <CheckCircle2 className="w-8 h-8 sm:w-9 sm:h-9" />
                )}
              </div>

              <div className="space-y-1.5 max-w-lg">
                <span
                  className={`text-[11px] font-black uppercase tracking-widest ${
                    isRejectedNow
                      ? 'text-rose-700'
                      : successType === 'pending'
                      ? 'text-amber-700'
                      : theme.btnText
                  }`}
                >
                  {isRejectedNow
                    ? 'PAYMENT NEEDS REVISION'
                    : successType === 'trial'
                    ? '7-DAY FREE TRIAL ACTIVE'
                    : successType === 'pending'
                    ? 'PAYMENT RECEIVED FOR VERIFICATION'
                    : 'SUBSCRIPTION PASS ACTIVATED'}
                </span>
                <h2 className="text-xl sm:text-2xl font-black text-slate-900">
                  {isRejectedNow
                    ? 'Please Update Your Payment Receipt'
                    : successType === 'pending'
                    ? 'Your Receipt Is Being Verified'
                    : `${livePlanTitle} Is Now Live!`}
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                  {isRejectedNow
                    ? liveSub?.rejection_reason ||
                      `Your submitted payment receipt could not be verified by ${brandName}. Tap Update Receipt below to resubmit.`
                    : successType === 'pending'
                    ? `The ${brandName} verification team is confirming your transfer. This page updates automatically the moment your pass is approved — and your quota, Digital Showroom link, and approved listings unlock immediately.`
                    : `Your account is active with quota for ${currentPlan.quotaSummary.toLowerCase()}. You can publish listings and share your Digital Showroom link right away.`}
                </p>
              </div>

              {/* Dynamic Live DB Receipt Summary Strip */}
              {liveSub && (
                <div className="w-full max-w-lg p-3.5 rounded-2xl bg-slate-50 border border-slate-200/90 text-left space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="font-extrabold text-slate-900">{livePlanTitle}</span>
                    <span className="font-heading font-black text-slate-950 text-sm">
                      {formatPKR(liveAmount)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 flex-wrap text-[11px] text-slate-600">
                    <span>Channel: <strong className="text-slate-800">{liveMode}</strong></span>
                    <span className="flex items-center gap-1">
                      <span>Ref:</span>
                      {isPendingTransactionRef(liveRef) ? (
                        <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300 text-[10px] font-extrabold">
                          Verifying from Screenshot
                        </span>
                      ) : (
                        <strong className="font-mono text-slate-900">{liveRef}</strong>
                      )}
                    </span>
                  </div>
                  {successType === 'pending' && !isRejectedNow && (
                    <div className="pt-1.5 border-t border-slate-200/80 flex items-center justify-between gap-2 flex-wrap">
                      <span className="text-[11px] text-emerald-700 font-bold inline-flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
                        <span>Live Status Sync Active</span>
                      </span>
                      <div className="flex items-center gap-1.5">
                        {liveSlip && (
                          <button
                            type="button"
                            onClick={() => setSlipModalUrl(liveSlip)}
                            className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 text-[11px] font-bold cursor-pointer inline-flex items-center gap-1"
                          >
                            <Eye className="w-3 h-3" />
                            <span>View Slip</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setIsSuccess(false);
                            setEditingSubId(liveSub.id);
                            if (liveSub.plan_id) setSelectedPlanId(String(liveSub.plan_id));
                            setTransactionRef(
                              liveRef && !isPendingTransactionRef(liveRef) ? String(liveRef) : ''
                            );
                            if (liveSub.payment_slip_urls?.length || liveSub.payment_slip_url) {
                              hydrateSlipsFromUrls(liveSub.payment_slip_urls, liveSub.payment_slip_url);
                            }
                            setTimeout(() => {
                              document.getElementById('step-2-payment')?.scrollIntoView({ behavior: 'smooth' });
                            }, 60);
                          }}
                          className="px-2.5 py-1 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-950 text-[11px] font-bold cursor-pointer"
                        >
                          ✏️ Edit Slip / TID
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div className="flex flex-col sm:flex-row gap-2.5 mt-1 w-full sm:w-auto">
                {isRejectedNow && liveSub ? (
                  <button
                    type="button"
                    onClick={() => {
                      setIsSuccess(false);
                      setEditingSubId(liveSub.id);
                      if (liveSub.plan_id) setSelectedPlanId(String(liveSub.plan_id));
                      setTimeout(() => {
                        document.getElementById('step-2-payment')?.scrollIntoView({ behavior: 'smooth' });
                      }, 60);
                    }}
                    className={`h-11 px-6 rounded-xl ${theme.btnBg} text-white font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-sm cursor-pointer`}
                  >
                    <span>Update Payment Receipt Now</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                ) : (
                  <Link
                    href={roleMeta.dashboardHref}
                    className={`h-11 px-6 rounded-xl ${theme.btnBg} text-white font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-sm`}
                  >
                    <span>Go to My Dashboard</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                )}
                <button
                  type="button"
                  onClick={() => setIsSuccess(false)}
                  className="h-11 px-5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs sm:text-sm cursor-pointer"
                >
                  {successType === 'pending' ? 'Browse Packages or Add Another' : 'View All Packages'}
                </button>
              </div>
            </div>
          );
        })()}

        {!isSuccess && (
          <>
            {/* Existing Pending Request Banner (Editable before review) */}
            {dbSubscriptions.some((s: any) => s.status === 'PENDING_APPROVAL') && (
              <div className="p-4 sm:p-5 rounded-2xl bg-amber-50 border-2 border-amber-300 space-y-3 shadow-2xs">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-extrabold text-amber-950">
                      ⏳ Pending Payment Verification
                    </h3>
                    <p className="text-xs text-amber-900 mt-0.5">
                      Need to update your payment screenshot or Transaction ID? Tap <strong>Edit</strong> below before approval.
                    </p>
                  </div>
                  {editingSubId && (
                    <button
                      type="button"
                      onClick={() => setEditingSubId(null)}
                      className="px-3 py-1.5 rounded-xl bg-white border border-amber-300 text-xs font-bold text-amber-900 cursor-pointer self-start"
                    >
                      Cancel Edit Mode
                    </button>
                  )}
                </div>
                <div className="space-y-2">
                  {dbSubscriptions
                    .filter((s: any) => s.status === 'PENDING_APPROVAL')
                    .map((s: any) => (
                      <div
                        key={s.id}
                        className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-white border ${
                          editingSubId === s.id ? `${roleMeta.selectedBorder} ${roleMeta.selectedRing}` : 'border-amber-200'
                        }`}
                      >
                        <div className="min-w-0 space-y-1">
                          <p className="text-xs font-extrabold text-slate-900">
                            {s.catalog_plan_name || s.plan_name || 'Partner Pass'} ·{' '}
                            {formatPKR(Number(s.amount_paid_pkr || s.price_pkr || 0))}
                          </p>
                          <p className="text-[11px] text-slate-600 flex flex-wrap items-center gap-1.5">
                            <span>Ref:</span>
                            {isPendingTransactionRef(s.payment_reference) ? (
                              <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300 text-[10px] font-extrabold">
                                ⏳ Transaction ID Pending
                              </span>
                            ) : (
                              <span className="font-mono font-bold text-slate-900">{s.payment_reference}</span>
                            )}
                            <span>· {s.payment_mode || 'Manual Transfer'}</span>
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {s.payment_slip_url && (
                            <button
                              type="button"
                              onClick={() => setSlipModalUrl(s.payment_slip_url)}
                              className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer inline-flex items-center gap-1"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>Slip</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setEditingSubId(s.id);
                              if (s.plan_id) setSelectedPlanId(String(s.plan_id));
                              setTransactionRef(
                                s.payment_reference && !isPendingTransactionRef(s.payment_reference)
                                  ? s.payment_reference
                                  : ''
                              );
                              if (s.payment_slip_urls?.length || s.payment_slip_url) {
                                hydrateSlipsFromUrls(s.payment_slip_urls, s.payment_slip_url);
                              }
                              document.getElementById('step-2-payment')?.scrollIntoView({ behavior: 'smooth' });
                            }}
                            className="px-3 py-1.5 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-950 text-xs font-bold cursor-pointer"
                          >
                            ✏️ Edit
                          </button>
                          <button
                            type="button"
                            disabled={subBusyId === s.id}
                            onClick={() => handleDeletePendingSub(s.id)}
                            className="px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold cursor-pointer disabled:opacity-50"
                          >
                            🗑 Delete
                          </button>
                        </div>
                      </div>
                    ))}
                </div>
              </div>
            )}

            {/* ================================================================= */}
            {/* STEP 1: SELECT YOUR SUBSCRIPTION PACKAGE (OR STANDALONE FEATURED) */}
            {/* ================================================================= */}
            {isStandaloneFeatured ? (
              <section className="bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 text-white rounded-3xl p-5 sm:p-7 border border-amber-400/30 shadow-lg space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black uppercase tracking-wider">
                        STEP 1 · STANDALONE FEATURED UPGRADE
                      </span>
                      <BlueVerifiedBadge verified={true} showText size={14} />
                    </div>
                    <h2 className="font-heading font-black text-lg sm:text-2xl text-white">
                      Unlock Featured Ads &amp; Blue Verified Partner Badge
                    </h2>
                    <p className="text-xs text-slate-300">
                      How it works: Paying for Featured Ads unlocks the <strong className="text-white">Blue Verified Badge</strong> on your profile &amp; all public ads, pins your selected ads to the <strong className="text-amber-300">Top of Home &amp; Category Search</strong>, and gives you weekly boosts.
                    </p>
                  </div>
                </div>

                {/* Duration Tier Cards */}
                <div className="space-y-2">
                  <span className="text-xs font-extrabold text-amber-200 block">
                    1. Choose Featured Ads Duration
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {activeFeaturedTiers.map((tier) => {
                      const active = selectedFeaturedTier?.id === tier.id;
                      const rem = featuredCappedPreview.remDays;
                      const cappedDays = Math.min(tier.durationDays, rem);
                      return (
                        <button
                          key={tier.id}
                          type="button"
                          onClick={() => setSelectedFeaturedTierId(tier.id)}
                          className={`p-4 rounded-2xl border text-left transition cursor-pointer flex flex-col justify-between gap-2 ${
                            active
                              ? 'bg-amber-400 text-slate-950 border-amber-300 shadow-md'
                              : 'bg-white/5 text-white border-white/15 hover:bg-white/10'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-heading font-extrabold text-sm">{tier.label}</span>
                            {active && <Check className="w-4 h-4 stroke-[3]" />}
                          </div>
                          <div>
                            <strong className="text-xl font-heading font-black">
                              {formatPKR(tier.pricePerSlotPkr)}
                            </strong>
                            <span className={`text-[11px] font-bold ml-1 ${active ? 'text-slate-800' : 'text-slate-300'}`}>
                              / ad slot
                            </span>
                          </div>
                          <div className={`text-[11px] font-bold ${active ? 'text-slate-900' : 'text-slate-300'}`}>
                            ✓ Blue Verified Badge · 🚀 {tier.weeklyBoosts}x/wk Boost
                            {tier.durationDays > rem ? (
                              <span className="block mt-0.5 text-[10px] opacity-90">
                                Active for {cappedDays} remaining pass days
                              </span>
                            ) : null}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Slot Count Selector */}
                <div className="space-y-2">
                  <span className="text-xs font-extrabold text-amber-200 block">
                    2. How Many Ads Do You Want to Feature Simultaneously?
                  </span>
                  <div className="grid grid-cols-4 gap-2 max-w-md">
                    {[1, 2, 3, 5].map((cnt) => (
                      <button
                        key={cnt}
                        type="button"
                        onClick={() => setFeaturedAddonCount(cnt)}
                        className={`h-11 rounded-xl text-xs font-black border transition cursor-pointer ${
                          effectiveAddonCount === cnt
                            ? 'bg-amber-400 text-slate-950 border-amber-300 shadow-sm'
                            : 'bg-white/10 text-white border-white/15 hover:bg-white/20'
                        }`}
                      >
                        {cnt} {cnt === 1 ? 'Ad Slot' : 'Ad Slots'}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Exact Subscription-Capped Validity Notice */}
                <div className="p-3.5 rounded-2xl bg-white/10 border border-amber-300/30 text-xs text-amber-100 space-y-1">
                  <strong className="text-white block">
                    ⏱ Exact Validity Rule (Aligned With Your Active Subscription):
                  </strong>
                  <p className="leading-relaxed">
                    Your current subscription expires on <strong>{featuredCappedPreview.subEndFormatted}</strong> ({featuredCappedPreview.remDays}{' '}
                    {featuredCappedPreview.remDays === 1 ? 'day' : 'days'} remaining). With <strong>{selectedFeaturedTier?.label}</strong>, your Featured Ads &amp; Blue Verified Badge will stay active for{' '}
                    <strong className="text-amber-300">{featuredCappedPreview.effectiveDays} days (until {featuredCappedPreview.featuredEndFormatted})</strong>, after which Featured placement and the Verified badge automatically end.
                  </p>
                </div>
              </section>
            ) : (
            <section className="space-y-3.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2.5">
                  <span
                    className={`w-7 h-7 rounded-xl ${theme.btnBg} text-white font-black text-xs flex items-center justify-center shadow-xs`}
                  >
                    1
                  </span>
                  <div>
                    <h2 className="font-heading font-extrabold text-base sm:text-lg text-slate-900">
                      Select Your Package
                    </h2>
                    <p className="text-xs text-slate-500">
                      Tap a package card below — your selected pass is highlighted with a checkmark.
                    </p>
                  </div>
                </div>
                {!isLoadingPlans && activePlans.length > 0 && (
                  <span className={`px-3 py-1 rounded-full text-[11px] font-extrabold ${theme.badgePill}`}>
                    Selected: {currentPlan.name}
                  </span>
                )}
              </div>

              {isLoadingPlans || isCheckingAuth ? (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4" aria-busy="true">
                  {[0, 1, 2].map((sk) => (
                    <div
                      key={sk}
                      className="p-6 rounded-3xl bg-white border border-slate-200 space-y-4 animate-pulse"
                    >
                      <div className="h-5 w-36 bg-slate-200 rounded-lg" />
                      <div className="h-9 w-32 bg-slate-200 rounded-lg" />
                      <div className="h-4 w-44 bg-slate-100 rounded" />
                      <div className="pt-3 border-t border-slate-100 space-y-2.5">
                        <div className="h-3 w-full bg-slate-100 rounded" />
                        <div className="h-3 w-5/6 bg-slate-100 rounded" />
                        <div className="h-3 w-4/6 bg-slate-100 rounded" />
                      </div>
                      <div className="h-10 w-full bg-slate-200 rounded-xl" />
                    </div>
                  ))}
                </div>
              ) : activePlans.length === 0 ? (
                <div className="p-8 rounded-3xl bg-white border border-slate-200 text-center space-y-2">
                  <p className="text-sm font-extrabold text-slate-800">
                    No active packages configured for this category yet.
                  </p>
                  <p className="text-xs text-slate-500">
                    Please check back shortly or contact {brandName} Support from your dashboard.
                  </p>
                </div>
              ) : (
                <div
                  role="radiogroup"
                  aria-label="Subscription plan"
                  className={`grid grid-cols-1 gap-4 items-stretch ${
                    activePlans.length === 1
                      ? 'md:grid-cols-1 max-w-xl'
                      : activePlans.length === 2
                      ? 'md:grid-cols-2'
                      : 'md:grid-cols-3'
                  }`}
                >
                  {activePlans.map((p) => {
                    const isSelected = currentPlan.id === p.id;
                    const savings = Math.max(0, p.was - p.now);
                    const savePct = p.was > 0 && savings > 0 ? Math.round((savings / p.was) * 100) : 0;

                    return (
                      <div
                        key={p.id}
                        role="radio"
                        aria-checked={isSelected}
                        tabIndex={0}
                        onClick={() => setSelectedPlanId(p.id)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setSelectedPlanId(p.id);
                          }
                        }}
                        className={`rounded-3xl p-5 sm:p-6 text-left flex flex-col justify-between gap-5 transition-all cursor-pointer relative ${
                          isSelected
                            ? `bg-white border-2 ${roleMeta.selectedBorder} ${roleMeta.selectedRing} shadow-xl`
                            : 'bg-white border border-slate-200/90 hover:border-slate-300 shadow-2xs hover:shadow-md'
                        }`}
                      >
                        {/* Top Floating Recommended / Selected Ribbon */}
                        <div className="flex flex-col gap-3.5">
                          <div className="flex items-start justify-between gap-2">
                            <div className="space-y-1">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                {p.popular ? (
                                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black uppercase tracking-wider shadow-2xs">
                                    ★ Most Popular · Best Value
                                  </span>
                                ) : p.now === 0 ? (
                                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-900 text-[10px] font-black uppercase tracking-wider">
                                    Free Starter
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10px] font-bold uppercase tracking-wider">
                                    {p.durationLabel || '1 Month'} Pass
                                  </span>
                                )}
                                {savePct > 0 && (
                                  <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-rose-500 text-white text-[10px] font-black uppercase tracking-wider">
                                    SAVE {savePct}%
                                  </span>
                                )}
                              </div>
                              <h3 className="font-heading font-extrabold text-base sm:text-lg text-slate-900 leading-snug">
                                {p.name}
                              </h3>
                              {p.popular && (
                                <p className="text-[11px] font-semibold text-amber-800">
                                  🔥 Top choice for active operators — higher quota &amp; direct showroom leads
                                </p>
                              )}
                            </div>

                            <span
                              className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 transition ${
                                isSelected
                                  ? `${theme.btnBg} text-white shadow-xs`
                                  : 'border-2 border-slate-300 bg-white'
                              }`}
                            >
                              {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                            </span>
                          </div>

                          {/* Price Block */}
                          <div className={`p-3.5 rounded-2xl border ${isSelected ? `${roleMeta.selectedSoftBg} ${theme.softBorder}` : 'bg-slate-50/80 border-slate-100'}`}>
                            <div className="flex items-baseline gap-2 flex-wrap">
                              {savings > 0 && (
                                <span className="text-xs text-slate-400 line-through font-semibold">
                                  {formatPKR(p.was)}
                                </span>
                              )}
                              <span className="font-heading font-black text-2xl sm:text-3xl text-slate-950 tracking-tight">
                                {p.now === 0 ? 'Free' : formatPKR(p.now)}
                              </span>
                              <span className="text-xs text-slate-500 font-bold">
                                / {p.durationLabel || '1 Month'}
                              </span>
                            </div>
                            {savings > 0 ? (
                              <span className={`text-[11px] font-extrabold ${theme.btnText} mt-0.5 block`}>
                                You save {formatPKR(savings)} on this pass
                              </span>
                            ) : (
                              <span className="text-[11px] font-semibold text-slate-500 mt-0.5 block">
                                Full quota validity for {p.durationLabel || '30 Days'}
                              </span>
                            )}
                          </div>

                          {/* Quota & Included Perk Chips */}
                          <div className="space-y-2">
                            <div className="text-xs font-extrabold text-slate-900 flex items-center justify-between">
                              <span>{p.quotaSummary}</span>
                              <span className="text-[11px] font-bold text-slate-500">
                                {p.durationDays || 30} Days
                              </span>
                            </div>
                            {(Boolean(p.includesVerifiedBadge) ||
                              Number(p.featuredQuota || 0) > 0 ||
                              Number(p.weeklyBoostQuota || 0) > 0) && (
                              <div className="flex flex-wrap items-center gap-1.5">
                                {Boolean(p.includesVerifiedBadge) && (
                                  <BlueVerifiedBadge verified={true} showText size={13} />
                                )}
                                {Number(p.featuredQuota || 0) > 0 && (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-900 text-[10px] font-extrabold">
                                    ★ {p.featuredQuota} Featured ({p.featuredDurationDays || 30}d)
                                  </span>
                                )}
                                {Number(p.weeklyBoostQuota || 0) > 0 && (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-sky-50 border border-sky-200 text-sky-900 text-[10px] font-extrabold">
                                    🚀 {p.weeklyBoostQuota}x/wk Boost
                                  </span>
                                )}
                              </div>
                            )}
                          </div>

                          {/* Crisp Feature Bullets */}
                          <ul className="flex flex-col gap-2 pt-2 border-t border-slate-100 text-xs text-slate-600">
                            {p.features.map((feat, fIdx) => (
                              <li key={fIdx} className="flex items-start gap-2">
                                <Check className={`w-3.5 h-3.5 ${theme.btnText} shrink-0 mt-0.5`} />
                                <span className="leading-snug">{feat}</span>
                              </li>
                            ))}
                          </ul>
                        </div>

                        {/* Clear Selection Footer Button (Auto-guides mobile user smoothly to Step 2) */}
                        <div className="pt-2 space-y-2">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedPlanId(p.id);
                              if (typeof window !== 'undefined' && window.innerWidth < 1024) {
                                document.getElementById('step-2-payment')?.scrollIntoView({ behavior: 'smooth' });
                              }
                            }}
                            className={`w-full h-11 rounded-xl font-extrabold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer ${
                              isSelected
                                ? `${theme.btnBg} text-white shadow-sm`
                                : 'bg-slate-100 text-slate-800 hover:bg-slate-200'
                            }`}
                          >
                            {isSelected ? (
                              <>
                                <Check className="w-4 h-4 stroke-[2.5]" />
                                <span className="hidden lg:inline">Selected Pass</span>
                                <span className="lg:hidden">Selected · Continue to Step 2 ↓</span>
                              </>
                            ) : (
                              <span>Choose This Pass →</span>
                            )}
                          </button>

                          {isTrialEligible && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedPlanId(p.id);
                                handleActivateTrial(p);
                              }}
                              className={`w-full h-9 px-3 rounded-xl ${theme.softBg} ${theme.btnText} border ${theme.softBorder} font-extrabold text-[11px] flex items-center justify-center gap-1.5 transition cursor-pointer`}
                            >
                              <Zap className="w-3.5 h-3.5" />
                              <span>Start 7-Day Free Trial</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
            )}

            {/* ================================================================= */}
            {/* STEP 2: PAYMENT & ORDER SUMMARY (2-COL DESKTOP, CLEAN APP MOBILE) */}
            {/* ================================================================= */}
            <div id="step-2-payment" className="grid grid-cols-1 lg:grid-cols-[1fr_390px] gap-6 items-start">
              {/* Left Column: Add-On + Payment Method + Slip Upload */}
              <section className="bg-white border border-slate-200/90 rounded-3xl p-5 sm:p-7 flex flex-col gap-5 shadow-2xs">
                <div className="flex items-center gap-2.5">
                  <span
                    className={`w-7 h-7 rounded-xl ${theme.btnBg} text-white font-black text-xs flex items-center justify-center shadow-xs shrink-0`}
                  >
                    2
                  </span>
                  <div>
                    <h2 className="font-heading font-extrabold text-base sm:text-lg text-slate-900">
                      {isZeroDueCheckout ? 'Instant Free Activation' : 'Send Payment & Attach Receipt'}
                    </h2>
                    <p className="text-xs text-slate-500">
                      {isZeroDueCheckout
                        ? 'Your total due today is Rs. 0 — no bank transfer or receipt upload is needed.'
                        : `Transfer the exact total to any official ${brandName} account below and attach your screenshot.`}
                    </p>
                  </div>
                </div>

                {/* Optional Featured Spotlight Add-On (Shown during Subscription Checkout) */}
                {featuredAddonPolicy.enabled && !isStandaloneFeatured && (
                  <div className="p-4 rounded-2xl bg-amber-50/60 border border-amber-200/90 space-y-3">
                    <div className="flex items-start justify-between gap-2 flex-wrap">
                      <div>
                        <span className="text-xs font-extrabold text-amber-950 flex items-center gap-1.5 flex-wrap">
                          <Sparkles className="w-4 h-4 text-amber-600 shrink-0" />
                          <span>Add Featured Ads &amp; Blue Verified Badge (Optional Paid Upgrade)</span>
                          <BlueVerifiedBadge verified={true} showText size={13} />
                        </span>
                        <p className="text-[11px] text-amber-900/85 mt-0.5">
                          Standard passes do not include the Verified badge. Add Featured Ads below to unlock the{' '}
                          <strong>Blue Verified Badge</strong> on your profile &amp; every ad + Top-of-Search spotlight +{' '}
                          {selectedFeaturedTier?.weeklyBoosts || featuredAddonPolicy.defaultWeeklyBoosts}x weekly boosts.
                        </p>
                      </div>
                      {effectiveAddonCount > 0 && (
                        <span className="px-2.5 py-0.5 rounded-full bg-amber-200 text-amber-950 text-[11px] font-black">
                          +{effectiveAddonCount} Featured · {selectedFeaturedTier?.label} (+{formatPKR(featuredAddonTotal)})
                        </span>
                      )}
                    </div>

                    {/* Duration Tier Pills */}
                    <div className="space-y-1.5">
                      <span className="text-[11px] font-extrabold text-amber-950 block">
                        Featured Duration:
                      </span>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                        {activeFeaturedTiers.map((tier) => {
                          const isTierSelected = selectedFeaturedTier?.id === tier.id;
                          return (
                            <button
                              key={tier.id}
                              type="button"
                              onClick={() => {
                                setSelectedFeaturedTierId(tier.id);
                                if (featuredAddonCount === 0) setFeaturedAddonCount(1);
                              }}
                              className={`px-3 py-2 rounded-xl text-left border transition cursor-pointer flex items-center justify-between gap-2 ${
                                isTierSelected && effectiveAddonCount > 0
                                  ? 'bg-amber-600 text-white border-amber-600 shadow-2xs'
                                  : 'bg-white text-amber-950 border-amber-200 hover:bg-amber-100/70'
                              }`}
                            >
                              <span className="text-[11px] font-extrabold">{tier.label}</span>
                              <span className="text-[11px] font-black">{formatPKR(tier.pricePerSlotPkr)}/slot</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Slot Count Pills */}
                    <div className="space-y-1.5">
                      <span className="text-[11px] font-extrabold text-amber-950 block">
                        Number of Featured Ad Slots:
                      </span>
                      <div className="grid grid-cols-5 gap-1.5">
                        {[0, 1, 2, 3, 5].map((cnt) => (
                          <button
                            key={cnt}
                            type="button"
                            onClick={() => setFeaturedAddonCount(cnt)}
                            className={`h-9 rounded-xl text-xs font-extrabold border transition cursor-pointer ${
                              effectiveAddonCount === cnt
                                ? 'bg-amber-600 text-white border-amber-600 shadow-xs'
                                : 'bg-white text-amber-950 border-amber-200 hover:bg-amber-100'
                            }`}
                          >
                            {cnt === 0 ? 'None' : `+${cnt}`}
                          </button>
                        ))}
                      </div>
                    </div>

                    {effectiveAddonCount > 0 && (
                      <p className="text-[11px] text-amber-900 font-semibold bg-white/80 border border-amber-200 rounded-xl px-3 py-2">
                        ✓ Featured Ads &amp; Blue Verified Badge active for{' '}
                        <strong>{featuredCappedPreview.effectiveDays} days</strong> (capped automatically to your pass expiry; removed once the Featured duration ends).
                      </p>
                    )}
                  </div>
                )}

                {isZeroDueCheckout ? (
                  <div className="p-5 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-start gap-3">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                    <div className="text-xs text-emerald-950 space-y-1">
                      <strong className="block text-sm">No Payment Needed (Rs. 0 Due)</strong>
                      <p className="text-emerald-800">
                        Click <strong>Activate Free Pass Now</strong> in the summary card to unlock your package immediately.
                      </p>
                    </div>
                  </div>
                ) : (
                  <>
                    {/* Mobile-First Promo Code Box BEFORE Transfer Account (so user applies discount BEFORE sending money!) */}
                    <div className="lg:hidden p-3.5 rounded-2xl bg-slate-50 border border-slate-200/90 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-extrabold text-slate-800">
                          Have a Promo / Discount Code?
                        </span>
                        <span className="text-[10px] font-semibold text-slate-500">
                          Apply before sending payment
                        </span>
                      </div>
                      <div className="flex gap-2">
                        <input suppressHydrationWarning
                          type="text"
                          value={promoCodeInput}
                          onChange={(e) => setPromoCodeInput(e.target.value.toUpperCase())}
                          placeholder="ENTER PROMO CODE"
                          className="flex-1 h-10 px-3 bg-white border border-slate-200 rounded-xl font-mono uppercase font-bold text-xs text-slate-900 outline-none focus:border-slate-900"
                        />
                        {appliedPromo ? (
                          <button
                            type="button"
                            onClick={() => {
                              setAppliedPromo(null);
                              setPromoCodeInput('');
                              setPromoMessage('');
                              setPromoError(false);
                            }}
                            className="h-10 px-3 rounded-xl bg-rose-50 text-rose-700 border border-rose-200 font-bold text-xs hover:bg-rose-100 cursor-pointer"
                          >
                            Remove
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleApplyPromo()}
                            className="h-10 px-4 rounded-xl bg-slate-900 text-white font-bold text-xs hover:bg-slate-800 cursor-pointer"
                          >
                            Apply
                          </button>
                        )}
                      </div>
                      {suggestedPromoCode && !appliedPromo && (
                        <div className="p-2 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-between gap-2 text-xs">
                          <span className="text-amber-950 font-semibold">
                            🎁 Offer: <strong className="font-mono">{suggestedPromoCode}</strong>
                            {suggestedPromoExpiresAt ? ` (till ${suggestedPromoExpiresAt})` : ''}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setPromoCodeInput(suggestedPromoCode);
                              handleApplyPromo(suggestedPromoCode);
                            }}
                            className={`px-2.5 py-1 rounded-lg ${theme.btnBg} text-white font-bold text-[11px] cursor-pointer`}
                          >
                            Tap to Apply
                          </button>
                        </div>
                      )}
                      {promoMessage && (
                        <div
                          className={`p-2 rounded-xl text-xs font-bold ${
                            promoError
                              ? 'bg-rose-50 text-rose-700 border border-rose-200'
                              : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                          }`}
                        >
                          {promoMessage}
                        </div>
                      )}
                    </div>

                    {/* Clean Payment Channel Tabs (Only real configured channels — no dead disabled buttons) */}
                    <div className="space-y-2">
                      <span className="text-xs font-bold text-slate-700 block">Choose Transfer Account</span>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        {paymentChannels.map((ch) => {
                          const active = selectedChannel?.key === ch.key;
                          return (
                            <button
                              key={ch.key}
                              type="button"
                              onClick={() => setSelectedChannelKey(ch.key)}
                              className={`p-3 rounded-2xl border text-left transition cursor-pointer flex items-center gap-2.5 ${
                                active
                                  ? `${roleMeta.selectedSoftBg} border-2 ${roleMeta.selectedBorder} shadow-2xs`
                                  : 'bg-white border-slate-200 hover:border-slate-300'
                              }`}
                            >
                              <div
                                className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                                  active ? `${theme.btnBg} text-white` : 'bg-slate-100 text-slate-600'
                                }`}
                              >
                                {ch.icon === 'bank' ? (
                                  <Building2 className="w-4 h-4" />
                                ) : ch.icon === 'wallet' ? (
                                  <Smartphone className="w-4 h-4" />
                                ) : (
                                  <CreditCard className="w-4 h-4" />
                                )}
                              </div>
                              <div className="min-w-0">
                                <span className="text-xs font-extrabold text-slate-900 block truncate">
                                  {ch.label}
                                </span>
                                <span className="text-[10px] text-slate-500 block truncate">{ch.subLabel}</span>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Selected Receiving Account Card with 1-Tap Copy (Crisp No-Wrap Mobile Amount Pill) */}
                    {selectedChannel && (
                      <div className="p-4 rounded-2xl bg-slate-900 text-white space-y-3 shadow-sm">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 border-b border-white/10 pb-3">
                          <div className="min-w-0">
                            <span className="text-[10px] uppercase tracking-wider text-slate-400 font-bold block">
                              Send Exact Amount To ({selectedChannel.providerTitle})
                            </span>
                            <strong className="text-sm text-white block truncate">
                              {selectedChannel.accountTitle}
                            </strong>
                          </div>
                          <div className="flex items-center justify-between sm:justify-end gap-2 px-3 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-400/30 shrink-0">
                            <span className="text-[10px] uppercase tracking-wider text-emerald-200 font-extrabold whitespace-nowrap">
                              Exact Amount:
                            </span>
                            <strong className="text-base font-mono font-black text-emerald-300 whitespace-nowrap">
                              {formatPKR(finalTotal)}
                            </strong>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                          <div className="p-2.5 rounded-xl bg-white/5 border border-white/10 flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <span className="text-[10px] text-slate-400 block">{selectedChannel.primaryLabel}</span>
                              <strong className="font-mono text-xs sm:text-sm text-white break-all">
                                {selectedChannel.primaryNumber}
                              </strong>
                            </div>
                            <button
                              type="button"
                              onClick={() => copyValue(selectedChannel.primaryNumber, 'primary')}
                              className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-[11px] font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer"
                            >
                              {copiedField === 'primary' ? (
                                <>
                                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                                  <span>Copied</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3.5 h-3.5" />
                                  <span>Copy</span>
                                </>
                              )}
                            </button>
                          </div>

                          {selectedChannel.secondaryNumber && (
                            <div className="p-2.5 rounded-xl bg-white/5 border border-white/10 flex items-center justify-between gap-2">
                              <div className="min-w-0">
                                <span className="text-[10px] text-slate-400 block">
                                  {selectedChannel.secondaryLabel}
                                </span>
                                <strong className="font-mono text-xs sm:text-sm text-white break-all">
                                  {selectedChannel.secondaryNumber}
                                </strong>
                              </div>
                              <button
                                type="button"
                                onClick={() => copyValue(selectedChannel.secondaryNumber!, 'secondary')}
                                className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-[11px] font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer"
                              >
                                {copiedField === 'secondary' ? (
                                  <>
                                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                                    <span>Copied</span>
                                  </>
                                ) : (
                                  <>
                                    <Copy className="w-3.5 h-3.5" />
                                    <span>Copy</span>
                                  </>
                                )}
                              </button>
                            </div>
                          )}
                        </div>

                        {selectedChannel.instructions && (
                          <p className="text-[11px] text-slate-300 pt-1 border-t border-white/10">
                            {selectedChannel.instructions}
                          </p>
                        )}
                      </div>
                    )}

                    {/* Smart Payment Receipt Upload + Non-Blocking AI Vision OCR (Respects Super Admin Master Switch) */}
                    {(() => {
                      const isOcrActive = ocrMasterConfig.enabled;
                      const isAmountCheckActive = isOcrActive && ocrMasterConfig.autoVerifyAmountOnCheckout;
                      const isAnySlipScanning = isOcrActive && uploadedSlips.some((s) => s.scanning);

                      // Only trust AI Vision engines for amount shortfall calculations so noisy non-AI Tesseract never misreads dates/watermarks
                      const isVisionEngine = (eng?: string | null) =>
                        eng === 'GROQ_VISION' || eng === 'XAI_GROK_VISION' || eng === 'GEMINI_VISION';

                      const multiSlipEval = isAmountCheckActive
                        ? evaluateMultiSlipPayment(
                            uploadedSlips.map((s) => ({
                              amountPkr: isVisionEngine(s.ocrEngine) ? (s.detectedAmountPkr ?? null) : null,
                              reference: s.detectedReference ?? null,
                            })),
                            finalTotal
                          )
                        : null;

                      const syncAutoTidFromSlips = (
                        nextSlips: Array<{ detectedReference?: string | null }>
                      ) => {
                        const refs = Array.from(
                          new Set(
                            nextSlips
                              .map((s) => (s.detectedReference ? String(s.detectedReference).trim().toUpperCase() : ''))
                              .filter((r) => r && !isPendingTransactionRef(r))
                          )
                        );
                        if (refs.length > 0) {
                          setTransactionRef((prev) => {
                            if (userEditedTidManually && prev.trim().length > 0) return prev;
                            return refs.join(' + ');
                          });
                        }
                      };

                      const handleReceiptFileUpload = async (
                        file: File,
                        replaceSlipId?: string
                      ) => {
                        setValidationError('');
                        const fileError = getPaymentSlipError(file);
                        if (fileError) {
                          setValidationError(fileError);
                          return;
                        }

                        const slipId =
                          replaceSlipId ||
                          `slip-${Date.now()}-${typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function' ? crypto.randomUUID().slice(0, 8) : uploadedSlips.length + 1}`;

                        // Launch non-blocking AI Vision OCR in parallel with Cloudinary/S3 file upload if Super Admin enabled OCR
                        const ocrPromise = isOcrActive
                          ? readPaymentSlip(file, { skipBrowserFallback: true }).catch(() => null)
                          : Promise.resolve(null);

                        setIsUploadingSlip(true);
                        try {
                          const fd = new FormData();
                          fd.append('file', file);
                          fd.append('folder', 'safarpk/documents');
                          fd.append('documentType', 'PAYMENT_SLIP');
                          const upRes = await fetch('/api/upload', {
                            method: 'POST',
                            credentials: 'include',
                            body: fd,
                          });
                          const upData = await upRes.json().catch(() => null);
                          if (!upRes.ok || !upData?.success || !upData.secureUrl) {
                            setValidationError(upData?.error || 'Payment slip upload failed. Please try again.');
                            return;
                          }

                          const newEntry = {
                            id: slipId,
                            url: upData.secureUrl as string,
                            fileName: file.name,
                            scanning: isOcrActive,
                            detectedAmountPkr: null as number | null,
                            detectedReference: null as string | null,
                            ocrEngine: null as string | null,
                          };

                          setUploadedSlips((prev) =>
                            replaceSlipId
                              ? prev.map((s) => (s.id === replaceSlipId ? newEntry : s))
                              : [...prev, newEntry]
                          );

                          // Resolve background OCR without blocking upload state or Submit CTA!
                          if (isOcrActive) {
                            void ocrPromise.then((ocrRes) => {
                              if (ocrRes?.ocrDisabled) {
                                setOcrMasterConfig((prev) => ({ ...prev, enabled: false }));
                              }
                              setUploadedSlips((prev) => {
                                const updated = prev.map((s) =>
                                  s.id === slipId
                                    ? {
                                        ...s,
                                        scanning: false,
                                        detectedAmountPkr: ocrRes && !ocrRes.ocrDisabled ? ocrRes.amountPkr : null,
                                        detectedReference: ocrRes && !ocrRes.ocrDisabled ? ocrRes.reference : null,
                                        ocrEngine: ocrRes?.engine || null,
                                      }
                                    : s
                                );
                                syncAutoTidFromSlips(updated);
                                return updated;
                              });
                            });
                          }
                        } catch {
                          setValidationError('Network error while uploading the payment slip. Please try again.');
                        } finally {
                          setIsUploadingSlip(false);
                        }
                      };

                      const handleRemoveSlip = (idToRemove: string) => {
                        setUploadedSlips((prev) => {
                          const remaining = prev.filter((s) => s.id !== idToRemove);
                          if (!userEditedTidManually) {
                            const refs = Array.from(
                              new Set(
                                remaining
                                  .map((s) =>
                                    s.detectedReference ? String(s.detectedReference).trim().toUpperCase() : ''
                                  )
                                  .filter(Boolean)
                              )
                            );
                            setTransactionRef(refs.join(' + '));
                          }
                          return remaining;
                        });
                      };

                      return (
                        <>
                          <div className="space-y-2.5">
                            <div className="flex items-center justify-between text-xs font-bold text-slate-800 gap-2 flex-wrap">
                              <span className="inline-flex items-center gap-1.5">
                                <span>
                                  Attach Payment Receipt Screenshot{uploadedSlips.length > 1 ? `s (${uploadedSlips.length})` : ''}
                                </span>
                                {isOcrActive && (
                                  <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-extrabold inline-flex items-center gap-1">
                                    <Sparkles className="w-2.5 h-2.5 text-emerald-600" />
                                    <span>Smart Receipt Read</span>
                                  </span>
                                )}
                              </span>
                              <span className="text-[10px] font-normal text-slate-400">JPG, PNG, WebP · Max 5MB</span>
                            </div>

                            <input suppressHydrationWarning
                              type="file"
                              id="sub-slip-upload"
                              accept="image/jpeg,image/png,image/webp"
                              disabled={isUploadingSlip}
                              onChange={async (e) => {
                                const file = e.target.files?.[0];
                                if (!file) return;
                                e.target.value = '';
                                await handleReceiptFileUpload(file);
                              }}
                              className="hidden"
                            />

                            {uploadedSlips.length > 0 ? (
                              <div className="space-y-2">
                                {uploadedSlips.map((slip, idx) => (
                                  <div
                                    key={slip.id}
                                    className="p-3 bg-emerald-50/80 border border-emerald-300 rounded-2xl flex items-center justify-between gap-3"
                                  >
                                    <div className="flex items-center gap-3 min-w-0">
                                      <img
                                        src={slip.url}
                                        alt={`Receipt ${idx + 1}`}
                                        onClick={() => setSlipModalUrl(slip.url)}
                                        className="w-11 h-11 object-cover rounded-xl border border-emerald-300 shrink-0 cursor-pointer"
                                      />
                                      <div className="min-w-0">
                                        <div className="flex items-center gap-1.5 flex-wrap">
                                          <span className="px-1.5 py-0.5 rounded bg-emerald-700 text-white text-[10px] font-extrabold">
                                            Slip #{idx + 1}
                                          </span>
                                          <span className="text-xs font-extrabold text-emerald-950 truncate max-w-[170px] sm:max-w-[240px]">
                                            {slip.fileName}
                                          </span>
                                          {isOcrActive && slip.scanning && (
                                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white border border-emerald-200 text-[10px] font-bold text-emerald-800">
                                              <Loader2 className="w-2.5 h-2.5 animate-spin" />
                                              <span>Reading TID...</span>
                                            </span>
                                          )}
                                          {isOcrActive && !slip.scanning && isVisionEngine(slip.ocrEngine) && slip.detectedAmountPkr && (
                                            <span className="px-2 py-0.5 rounded-full bg-white border border-emerald-300 text-[10px] font-extrabold text-emerald-900">
                                              {formatPKR(slip.detectedAmountPkr)}
                                            </span>
                                          )}
                                        </div>
                                        <span className="text-[11px] text-emerald-800 font-semibold block mt-0.5 truncate">
                                          {isOcrActive && !slip.scanning && slip.detectedReference
                                            ? `✓ TID Read: ${slip.detectedReference}`
                                            : 'Receipt attached ✓ (Tap image to zoom)'}
                                        </span>
                                      </div>
                                    </div>

                                    <div className="flex items-center gap-1.5 shrink-0">
                                      <input suppressHydrationWarning
                                        type="file"
                                        id={`replace-slip-${slip.id}`}
                                        accept="image/jpeg,image/png,image/webp"
                                        disabled={isUploadingSlip}
                                        onChange={async (e) => {
                                          const file = e.target.files?.[0];
                                          if (!file) return;
                                          e.target.value = '';
                                          await handleReceiptFileUpload(file, slip.id);
                                        }}
                                        className="hidden"
                                      />
                                      <label
                                        htmlFor={`replace-slip-${slip.id}`}
                                        className="px-2.5 py-1.5 text-xs font-bold bg-white text-slate-700 border border-slate-200 rounded-xl hover:bg-slate-50 transition cursor-pointer"
                                      >
                                        Change
                                      </label>
                                      <button
                                        type="button"
                                        onClick={() => handleRemoveSlip(slip.id)}
                                        title="Remove this slip"
                                        className="p-1.5 rounded-xl bg-white border border-rose-200 text-rose-600 hover:bg-rose-50 cursor-pointer"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  </div>
                                ))}

                                {/* Smart Non-Blocking Multi-Slip Balance Check (Only shown when AI Vision read a partial transfer < finalTotal; OVER shows nothing extra!) */}
                                {!isAnySlipScanning &&
                                  multiSlipEval &&
                                  multiSlipEval.readableSlipCount > 0 &&
                                  multiSlipEval.status === 'SHORT' &&
                                  multiSlipEval.shortByPkr > 0 && (
                                    <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-300 space-y-2 text-xs">
                                      <div className="flex items-start gap-2">
                                        <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                                        <div className="text-amber-950">
                                          <strong className="font-extrabold block">
                                            {formatPKR(multiSlipEval.shortByPkr)} remaining to reach {formatPKR(finalTotal)}
                                          </strong>
                                          <span className="text-[11px] text-amber-900">
                                            Receipt shows <strong>{formatPKR(multiSlipEval.totalDetectedPkr)}</strong>. If you sent the balance in a second transfer, attach the 2nd screenshot below (or submit now if you already paid in full).
                                          </span>
                                        </div>
                                      </div>
                                      {uploadedSlips.length < 4 && (
                                        <label
                                          htmlFor="sub-slip-upload"
                                          className="w-full py-2 px-3 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-extrabold text-xs flex items-center justify-center gap-1.5 cursor-pointer transition shadow-2xs"
                                        >
                                          <Plus className="w-3.5 h-3.5" />
                                          <span>Upload 2nd Screenshot for Remaining {formatPKR(multiSlipEval.shortByPkr)}</span>
                                        </label>
                                      )}
                                    </div>
                                  )}

                                {!isAnySlipScanning &&
                                  multiSlipEval &&
                                  multiSlipEval.readableSlipCount > 1 &&
                                  multiSlipEval.status === 'MATCHED' && (
                                    <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-300 text-xs font-extrabold text-emerald-900 flex items-center gap-2">
                                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                                      <span>
                                        ✓ Combined receipts total {formatPKR(multiSlipEval.totalDetectedPkr)} — Full amount confirmed!
                                      </span>
                                    </div>
                                  )}

                                {uploadedSlips.length < 4 &&
                                  !(multiSlipEval && multiSlipEval.readableSlipCount > 0 && multiSlipEval.status === 'SHORT') && (
                                    <label
                                      htmlFor="sub-slip-upload"
                                      className="w-full py-2 px-3 rounded-xl border border-dashed border-slate-300 hover:border-slate-400 bg-slate-50 text-slate-700 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer transition"
                                    >
                                      {isUploadingSlip ? (
                                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                      ) : (
                                        <Plus className="w-3.5 h-3.5" />
                                      )}
                                      <span>
                                        {isUploadingSlip ? 'Uploading receipt...' : 'Add another receipt screenshot (if paid in parts)'}
                                      </span>
                                    </label>
                                  )}
                              </div>
                            ) : (
                              <label
                                htmlFor="sub-slip-upload"
                                className={`p-4 border-2 border-dashed border-slate-300 hover:${roleMeta.selectedBorder} bg-slate-50/70 rounded-2xl flex items-center justify-center gap-2.5 cursor-pointer transition text-center`}
                              >
                                {isUploadingSlip ? (
                                  <Loader2 className={`w-4 h-4 animate-spin ${theme.btnText}`} />
                                ) : (
                                  <Upload className={`w-4 h-4 ${theme.btnText}`} />
                                )}
                                <span className="text-xs font-extrabold text-slate-900">
                                  {isUploadingSlip
                                    ? 'Uploading receipt screenshot...'
                                    : isOcrActive
                                    ? 'Tap to upload receipt screenshot (Auto-fills Transaction ID)'
                                    : 'Tap to upload bank / wallet receipt screenshot'}
                                </span>
                              </label>
                            )}
                          </div>

                          {/* Auto-Filled or Optional Manual Transaction Reference ID */}
                          <label className="flex flex-col gap-1.5 text-xs font-bold text-slate-800">
                            <div className="flex items-center justify-between gap-2 flex-wrap">
                              <span>
                                Transaction ID / Reference #{' '}
                                <span className="text-slate-400 font-normal">
                                  {uploadedSlips.length > 0 ? '(Auto-filled or optional)' : '(Required if no screenshot)'}
                                </span>
                              </span>
                              {isAnySlipScanning && (
                                <span className="text-[11px] font-bold text-emerald-700 inline-flex items-center gap-1">
                                  <Loader2 className="w-3 h-3 animate-spin" />
                                  <span>Auto-reading from receipt...</span>
                                </span>
                              )}
                            </div>
                            <input suppressHydrationWarning
                              type="text"
                              value={transactionRef}
                              onChange={(e) => {
                                setTransactionRef(e.target.value);
                                setUserEditedTidManually(e.target.value.trim().length > 0);
                              }}
                              placeholder={
                                uploadedSlips.length > 0
                                  ? `Auto-filled from slip or enter manually (optional — ${brandName} team verifies)`
                                  : 'e.g. AMEZNPKKA..., 042189231102, RAAST-882910'
                              }
                              className={`h-11 px-3.5 border border-slate-200 rounded-xl font-mono text-xs text-slate-900 outline-none ${theme.ringFocus}`}
                            />
                          </label>
                        </>
                      );
                    })()}
                  </>
                )}
              </section>

              {/* Right Column: Sticky Order Summary & Checkout Card */}
              <aside className="bg-white border border-slate-200/90 rounded-3xl p-5 sm:p-6 flex flex-col gap-4 shadow-sm lg:sticky lg:top-24">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div>
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 block">
                      Checkout Summary
                    </span>
                    <h3 className="font-heading font-extrabold text-base text-slate-900">
                      {isStandaloneFeatured
                        ? `Featured Ads + Verified Badge`
                        : currentPlan.name}
                    </h3>
                  </div>
                  <span className={`px-2.5 py-1 rounded-xl text-[11px] font-extrabold ${isStandaloneFeatured ? 'bg-amber-100 text-amber-950 border border-amber-300' : theme.badgePill}`}>
                    {isStandaloneFeatured
                      ? `${featuredCappedPreview.effectiveDays} Days`
                      : currentPlan.durationLabel || '1 Month'}
                  </span>
                </div>

                {/* Promo Code Box */}
                <div className="space-y-2">
                  <div className="flex gap-2">
                    <input suppressHydrationWarning
                      type="text"
                      value={promoCodeInput}
                      onChange={(e) => setPromoCodeInput(e.target.value.toUpperCase())}
                      placeholder="Promo code (optional)"
                      className="flex-1 h-10 px-3 border border-slate-200 rounded-xl font-mono uppercase font-bold text-xs text-slate-900 outline-none focus:border-slate-900"
                    />
                    {appliedPromo ? (
                      <button
                        type="button"
                        onClick={() => {
                          setAppliedPromo(null);
                          setPromoCodeInput('');
                          setPromoMessage('');
                          setPromoError(false);
                        }}
                        className="h-10 px-3 rounded-xl bg-rose-50 text-rose-700 border border-rose-200 font-bold text-xs hover:bg-rose-100 cursor-pointer"
                      >
                        Remove
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleApplyPromo()}
                        className="h-10 px-4 rounded-xl bg-slate-900 text-white font-bold text-xs hover:bg-slate-800 cursor-pointer"
                      >
                        Apply
                      </button>
                    )}
                  </div>

                  {suggestedPromoCode && !appliedPromo && (
                    <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-between gap-2 text-xs">
                      <span className="text-amber-950 font-semibold">
                        🎁 Offer: <strong className="font-mono">{suggestedPromoCode}</strong>
                        {suggestedPromoExpiresAt ? ` (till ${suggestedPromoExpiresAt})` : ''}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setPromoCodeInput(suggestedPromoCode);
                          handleApplyPromo(suggestedPromoCode);
                        }}
                        className={`px-2.5 py-1 rounded-lg ${theme.btnBg} text-white font-bold text-[11px] cursor-pointer`}
                      >
                        Apply
                      </button>
                    </div>
                  )}

                  {promoMessage && (
                    <div
                      className={`p-2.5 rounded-xl text-xs font-bold ${
                        promoError
                          ? 'bg-rose-50 text-rose-700 border border-rose-200'
                          : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                      }`}
                    >
                      {promoMessage}
                    </div>
                  )}
                </div>

                {/* Line-Item Cost Breakdown */}
                <div className="flex flex-col gap-2.5 pt-3 border-t border-slate-100 text-xs text-slate-600">
                  {!isStandaloneFeatured && (
                    <div className="flex justify-between gap-2">
                      <span>
                        {currentPlan.name} ({currentPlan.quotaSummary})
                      </span>
                      <span className="font-bold text-slate-900 shrink-0">{formatPKR(wasPrice)}</span>
                    </div>
                  )}

                  {!isStandaloneFeatured && packageDiscount > 0 && (
                    <div className="flex justify-between text-emerald-700 font-semibold">
                      <span>Pass Savings</span>
                      <span>− {formatPKR(packageDiscount)}</span>
                    </div>
                  )}

                  {effectiveAddonCount > 0 && (
                    <div className="flex justify-between text-amber-800 font-bold gap-2">
                      <span>
                        Featured Ads + Verified Badge (+{effectiveAddonCount}{' '}
                        {effectiveAddonCount === 1 ? 'Slot' : 'Slots'} · {selectedFeaturedTier?.label || `${featuredCappedPreview.effectiveDays}d`})
                      </span>
                      <span className="shrink-0">{isStandaloneFeatured ? formatPKR(featuredAddonTotal) : `+ ${formatPKR(featuredAddonTotal)}`}</span>
                    </div>
                  )}

                  {appliedPromo && promoDiscount > 0 && (
                    <div className="flex justify-between text-emerald-700 font-bold">
                      <span>Promo ({appliedPromo.code})</span>
                      <span>− {formatPKR(promoDiscount)}</span>
                    </div>
                  )}

                  {extraDurationText && (
                    <div className="flex justify-between text-amber-800 font-bold">
                      <span>Bonus Validity</span>
                      <span>{extraDurationText}</span>
                    </div>
                  )}

                  <div className="flex justify-between items-baseline pt-3 border-t border-slate-200">
                    <span className="font-heading font-extrabold text-slate-900 text-sm">
                      Total Payable Today
                    </span>
                    <span className="font-heading font-black text-slate-950 text-2xl">
                      {formatPKR(finalTotal)}
                    </span>
                  </div>

                  {totalSaved > 0 && (
                    <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-extrabold text-center">
                      🎉 You Save {formatPKR(totalSaved)} Today
                    </div>
                  )}
                </div>

                {/* Inline Error Near Submit Button */}
                {validationError && (
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{validationError}</span>
                  </div>
                )}

                {/* Primary Submit CTA */}
                <div className="flex flex-col gap-2 pt-1">
                  <button
                    type="button"
                    disabled={isSubmitting || isUploadingSlip}
                    onClick={handleSubmitPayment}
                    className={`w-full h-12 px-5 rounded-2xl ${theme.btnBg} text-white font-heading font-black text-sm flex items-center justify-center gap-2 transition cursor-pointer shadow-md active:scale-[0.99] disabled:opacity-60`}
                  >
                    <span>
                      {isSubmitting
                        ? 'Processing...'
                        : editingSubId
                        ? 'Save Updated Payment Proof'
                        : isZeroDueCheckout
                        ? 'Activate Free Pass Now'
                        : 'Submit Payment for Activation'}
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </button>

                  {isTrialEligible && !isZeroDueCheckout && (
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => handleActivateTrial()}
                      className={`w-full h-10 px-4 rounded-xl bg-white border ${roleMeta.selectedBorder} ${theme.btnText} font-extrabold text-xs flex items-center justify-center gap-1.5 hover:bg-slate-50 transition cursor-pointer disabled:opacity-60`}
                    >
                      <Zap className="w-3.5 h-3.5" />
                      <span>Or Start 7-Day Free Trial</span>
                    </button>
                  )}
                </div>

                <p className="text-[11px] text-slate-500 text-center leading-relaxed">
                  {isZeroDueCheckout
                    ? 'Activates immediately on your partner account.'
                    : `Verified by ${brandName} Billing · Unlocks quota & Digital Showroom link automatically upon approval.`}
                </p>
              </aside>
            </div>
          </>
        )}

        {/* ================================================================= */}
        {/* LIVE SUBSCRIPTION & PAYMENT REQUESTS LEDGER (ONLY WHEN LOGGED IN) */}
        {/* ================================================================= */}
        {activeUser && activeUser.role !== 'CUSTOMER' && (
          <section className="bg-white rounded-3xl border border-slate-200/90 p-5 sm:p-6 shadow-2xs space-y-4">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100 flex-wrap">
              <div>
                <h3 className="font-heading font-extrabold text-base text-slate-900">
                  Your Subscription History
                </h3>
                <p className="text-xs text-slate-500">
                  Live status from {brandName}. Pending requests remain editable until reviewed.
                </p>
              </div>
              <button
                type="button"
                onClick={() => loadMySubscriptions(false)}
                className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isLoadingSubs ? 'animate-spin' : ''}`} />
                <span>Refresh</span>
              </button>
            </div>

            {isLoadingSubs && dbSubscriptions.length === 0 ? (
              <div className="space-y-2.5">
                {[0, 1].map((i) => (
                  <div key={i} className="h-16 rounded-2xl bg-slate-100 animate-pulse" />
                ))}
              </div>
            ) : dbSubscriptions.length === 0 ? (
              <div className="p-6 text-center rounded-2xl bg-slate-50 border border-dashed border-slate-200 text-xs text-slate-500">
                No subscription payments submitted on this account yet. Select a pass above to get started.
              </div>
            ) : (
              <div className="space-y-2.5">
                {dbSubscriptions.map((s: any) => {
                  const isPending = s.status === 'PENDING_APPROVAL';
                  const isApproved = s.status === 'ACTIVE';
                  const isRejected = s.status === 'REJECTED';
                  const isExpired = s.status === 'EXPIRED' || s.status === 'PAUSED';
                  const slipList: string[] =
                    Array.isArray(s.payment_slip_urls) && s.payment_slip_urls.length > 0
                      ? s.payment_slip_urls.filter(Boolean)
                      : s.payment_slip_url
                      ? [s.payment_slip_url]
                      : [];
                  return (
                    <div
                      key={s.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-2xl border border-slate-200 bg-slate-50/60"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs sm:text-sm font-extrabold text-slate-900">
                            {s.catalog_plan_name || s.plan_name || 'Partner Pass'}
                          </span>
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold border ${
                              isPending
                                ? 'bg-amber-100 text-amber-800 border-amber-300'
                                : isApproved
                                ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                                : isExpired
                                ? 'bg-slate-200 text-slate-700 border-slate-300'
                                : 'bg-rose-100 text-rose-800 border-rose-300'
                            }`}
                          >
                            {isPending
                              ? 'Pending Verification'
                              : isApproved
                              ? 'Active'
                              : isExpired
                              ? s.status
                              : 'Rejected'}
                          </span>
                          {s.created_at && (
                            <span className="text-[10px] text-slate-400 font-semibold">
                              {new Date(s.created_at).toLocaleDateString('en-GB', {
                                day: 'numeric',
                                month: 'short',
                                year: 'numeric',
                              })}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-600 flex flex-wrap items-center gap-1.5">
                          <span>Ref:</span>
                          {isPendingTransactionRef(s.payment_reference) ? (
                            <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300 text-[10px] font-extrabold">
                              ⏳ Verifying from Slip
                            </span>
                          ) : (
                            <span className="font-mono font-bold text-slate-800">{s.payment_reference}</span>
                          )}
                          <span>· {s.payment_mode || 'Bank Transfer'}</span>
                          <span>
                            · <strong className="text-slate-900">{formatPKR(Number(s.amount_paid_pkr || s.price_pkr || 0))}</strong>
                          </span>
                          {s.expires_at && isApproved && (
                            <span className="text-emerald-700 font-semibold">
                              · Valid till{' '}
                              {new Date(s.expires_at).toLocaleDateString('en-GB', {
                                day: 'numeric',
                                month: 'short',
                                year: 'numeric',
                              })}
                            </span>
                          )}
                        </p>
                        {isRejected && s.rejection_reason && (
                          <p className="text-xs text-rose-700 font-semibold">Reason: {s.rejection_reason}</p>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 flex-wrap shrink-0">
                        {slipList.map((uUrl, uIdx) => (
                          <button
                            key={uUrl}
                            type="button"
                            onClick={() => setSlipModalUrl(uUrl)}
                            className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 text-xs font-bold cursor-pointer inline-flex items-center gap-1"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>{slipList.length > 1 ? `Slip #${uIdx + 1}` : 'Slip'}</span>
                          </button>
                        ))}
                        {isPending || isRejected ? (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setIsSuccess(false);
                                setEditingSubId(s.id);
                                if (s.plan_id) setSelectedPlanId(String(s.plan_id));
                                setTransactionRef(
                                  s.payment_reference && !isPendingTransactionRef(s.payment_reference)
                                    ? s.payment_reference
                                    : ''
                                );
                                if (s.payment_slip_urls?.length || s.payment_slip_url) {
                                  hydrateSlipsFromUrls(s.payment_slip_urls, s.payment_slip_url);
                                }
                                setTimeout(() => {
                                  document.getElementById('step-2-payment')?.scrollIntoView({ behavior: 'smooth' });
                                }, 60);
                              }}
                              className="px-3 py-1.5 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-950 text-xs font-bold cursor-pointer"
                            >
                              ✏️ {isRejected ? 'Resubmit' : 'Edit'}
                            </button>
                            {isPending && (
                              <button
                                type="button"
                                disabled={subBusyId === s.id}
                                onClick={() => handleDeletePendingSub(s.id)}
                                className="px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold cursor-pointer disabled:opacity-50"
                              >
                                🗑 Delete
                              </button>
                            )}
                          </>
                        ) : null}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}
      </main>

      {/* Mobile App Sticky Checkout Dock (Visible on <lg screens when selecting/paying) */}
      {!isSuccess && activePlans.length > 0 && (
        <div className="lg:hidden fixed bottom-16 inset-x-0 z-30 px-3 pb-2 pointer-events-none">
          <div className="pointer-events-auto bg-slate-950/95 backdrop-blur-md text-white rounded-2xl p-3 shadow-2xl border border-white/15 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <span className="text-[10px] text-slate-300 font-bold block truncate">{currentPlan.name}</span>
              <div className="flex items-baseline gap-1.5">
                <strong className="text-base font-heading font-black text-white">
                  {formatPKR(finalTotal)}
                </strong>
                <span className="text-[10px] text-slate-400">/ {currentPlan.durationLabel || '1 Month'}</span>
              </div>
            </div>
            <button
              type="button"
              disabled={isSubmitting || isUploadingSlip}
              onClick={() => {
                if (!isZeroDueCheckout && uploadedSlips.length === 0 && !transactionRef.trim()) {
                  document.getElementById('step-2-payment')?.scrollIntoView({ behavior: 'smooth' });
                  return;
                }
                handleSubmitPayment();
              }}
              className={`h-10 px-4 rounded-xl ${theme.btnBg} text-white font-extrabold text-xs flex items-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-60`}
            >
              <span>
                {isSubmitting
                  ? 'Submitting...'
                  : !isZeroDueCheckout && uploadedSlips.length === 0 && !transactionRef.trim()
                  ? 'Attach Slip →'
                  : isZeroDueCheckout
                  ? 'Activate Free'
                  : 'Submit Payment'}
              </span>
            </button>
          </div>
        </div>
      )}

      {/* Slip Zoom Preview Bottom-Sheet / Modal */}
      {slipModalUrl && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setSlipModalUrl(null)}
        >
          <div
            className="rido-app-sheet bg-slate-900 border border-slate-700 rounded-t-3xl sm:rounded-3xl sm:max-w-lg w-full p-4 space-y-3 text-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1.5 rounded-full bg-slate-700 mx-auto sm:hidden" />
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <span className="text-xs font-bold">Uploaded Payment Receipt</span>
              <button
                type="button"
                onClick={() => setSlipModalUrl(null)}
                className="p-1 text-slate-400 hover:text-white rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="max-h-[70vh] overflow-auto flex items-center justify-center bg-black/50 rounded-2xl p-2">
              <img src={slipModalUrl} alt="Payment receipt" className="max-h-[65vh] w-auto object-contain rounded-xl" />
            </div>
          </div>
        </div>
      )}

      <AppFooter />
      <MobileNavBar />
    </div>
  );
}
