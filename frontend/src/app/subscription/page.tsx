'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { AppHeader } from '@/components/AppHeader';
import { AppFooter } from '@/components/AppFooter';
import { MobileNavBar } from '@/components/MobileNavBar';
import { PROMO_CODES, validatePromoCode, PromoCode } from '@/data/promoCodes';
import { getActiveUser, setActiveUser, RegisteredUser, UserRole, recordSubscriptionPayment, saveAllRegisteredUsers, getAllRegisteredUsers } from '@/data/userAuth';
import { getPaymentSlipError } from '@/lib/paymentSlip';
import { matchPaymentToPrice } from '@/lib/paymentSlipOcr';
import { readPaymentSlip } from '@/lib/slipOcrBrowser';
import {
  ShieldCheck,
  Check,
  Upload,
  Lock,
  MapPin,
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
  UserCheck,
  HelpCircle,
  FileText,
  Settings,
} from 'lucide-react';

interface PlanDefinition {
  id: string;
  name: string;
  audience: 'fleet' | 'driver' | 'provider';
  quota: number;
  cars: string;
  features: string[];
  was: number;
  now: number;
  popular?: boolean;
  durationDays?: number;
  durationLabel?: string;
  featuredQuota?: number;
  featuredDurationDays?: number;
}

const FLEET_PLANS: PlanDefinition[] = [
  {
    id: 'p-1',
    name: 'Starter Fleet Pass',
    audience: 'fleet',
    quota: 2,
    cars: 'Up to 2 vehicles live',
    features: [
      '2 Active Car Listings',
      'Direct WhatsApp & Call Inquiries',
      'Basic Performance Analytics',
      'Standard City Search Placement',
    ],
    was: 5000,
    now: 3500,
  },
  {
    id: 'p-2',
    name: 'Professional Fleet Hub',
    audience: 'fleet',
    quota: 15,
    cars: 'Up to 15 vehicles live',
    features: [
      '15 Active Car Listings',
      'Priority Search Ranking in City',
      'Verified Fleet Lister Badge',
      'Custom Showroom Page & Direct Calls',
      'Unlimited Direct WhatsApp Leads',
    ],
    was: 16000,
    now: 12000,
    popular: true,
  },
  {
    id: 'p-3',
    name: 'Enterprise Corporate Fleet',
    audience: 'fleet',
    quota: 50,
    cars: 'Up to 50 vehicles live + VIP Boost',
    features: [
      '50 Active Car Listings',
      'Top-of-Search VIP Promotion',
      'Dedicated Account Manager',
      'Intercity & Airport Fleet Promotion',
      'Multi-branch Showroom Locations',
    ],
    was: 42000,
    now: 30000,
  },
];

const DRIVER_PLANS: PlanDefinition[] = [
  {
    id: 'p-drv1',
    name: 'Independent Captain Pass',
    audience: 'driver',
    quota: 1,
    cars: 'Listed as verified captain',
    features: [
      '1 Verified Driver Profile',
      'Direct Passenger WhatsApp & Phone Inquiries',
      'Daily, Weekly & Monthly Hire Rates Display',
      'Direct Customer Cash Handover (0% Commission)',
    ],
    was: 3000,
    now: 2000,
  },
  {
    id: 'p-drv2',
    name: 'VIP Executive Captain Pass',
    audience: 'driver',
    quota: 1,
    cars: 'Top city placement + VIP badge',
    features: [
      'Top-tier Captain Directory Placement',
      'Golden VIP Captain Verified Badge',
      'Airport & Corporate Ride Lead Priority',
      'Direct WhatsApp Call Link with Instant Notification',
      'Background Check & License OCR Display',
    ],
    was: 4500,
    now: 3000,
    popular: true,
  },
];

const PROVIDER_PLANS: PlanDefinition[] = [
  {
    id: 'p-prov1',
    name: 'Cargo & Shifting Mover Pass',
    audience: 'provider',
    quota: 5,
    cars: 'Up to 5 moving trucks & quotes',
    features: [
      'Up to 5 Moving Trucks Listed (Shehzore, Ravi, Mazda)',
      'Receive Shifting Quotation Requests Directly',
      'Base Fare, KM Fare & Helper Addon Setup',
      'Direct WhatsApp Booking Handover',
    ],
    was: 8000,
    now: 5500,
  },
  {
    id: 'p-prov2',
    name: 'Commuter Route Shuttle Pass',
    audience: 'provider',
    quota: 5,
    cars: 'Up to 5 commuter seat routes',
    features: [
      'Up to 5 Daily Pick & Drop Routes Listed',
      'Seat Reservation & Student/Staff Inquiries',
      'Gender-Specific Routing (Girls/Female attendants)',
      'Verified Operator Badge & Live Route Tracking',
    ],
    was: 7000,
    now: 4800,
    popular: true,
  },
  {
    id: 'p-prov3',
    name: 'Enterprise Transport Operator',
    audience: 'provider',
    quota: 25,
    cars: 'Unlimited trucks & commuter routes',
    features: [
      '25 Commercial Fleet & Route Units',
      'Combined Cargo + Commuter Route Management',
      'Driver Team Allocation & Roster Tools',
      'Top Category Placement Across Pakistan',
    ],
    was: 25000,
    now: 18000,
  },
];

export default function SubscriptionPage() {
  const [activeUser, setActiveUserState] = useState<RegisteredUser | null>(null);
  const [audience, setAudience] = useState<'fleet' | 'driver' | 'provider'>('fleet');
  const [selectedPlanIdx, setSelectedPlanIdx] = useState<number>(0);

  // Live DB Plans & Payment Methods from Super Admin Settings
  const [dbPlans, setDbPlans] = useState<any[]>([]);
  const [livePaymentMethods, setLivePaymentMethods] = useState<any>(null);
  const [selectedCustomMethodId, setSelectedCustomMethodId] = useState<string>('');
  const [featuredAddonCount, setFeaturedAddonCount] = useState<number>(0);

  // Payment
  const [paymentMethod, setPaymentMethod] = useState<'manual' | 'raast' | 'card' | 'custom'>('manual');
  const [transactionRef, setTransactionRef] = useState('');
  const [slipPreview, setSlipPreview] = useState<string | null>(null);
  const [slipOcr, setSlipOcr] = useState<{ status: 'reading' | 'done' | 'failed'; amountPkr: number | null; reference: string | null } | null>(null);
  const [slipFileName, setSlipFileName] = useState<string | null>(null);
  const [isUploadingSlip, setIsUploadingSlip] = useState(false);

  // Promo Code
  const [promoCodeInput, setPromoCodeInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState<PromoCode | null>(null);
  const [suggestedPromoCode, setSuggestedPromoCode] = useState<string>('');
  const [suggestedPromoExpiresAt, setSuggestedPromoExpiresAt] = useState<string>('');
  const [promoMessage, setPromoMessage] = useState('');
  const [promoError, setPromoError] = useState(false);

  // Form submission / Activation state
  const [isSuccess, setIsSuccess] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successType, setSuccessType] = useState<'trial' | 'paid' | 'pending'>('trial');
  const [validationError, setValidationError] = useState('');
  const [dbSubscriptions, setDbSubscriptions] = useState<any[]>([]);
  const [freeTrialPolicy, setFreeTrialPolicy] = useState<any>({ enabled: false, mode: 'DISABLED', afterDays: 3, allowedUserIds: [] });
  const [freeTrialUsed, setFreeTrialUsed] = useState(false);
  const [editingSubId, setEditingSubId] = useState<string | null>(null);
  const [subBusyId, setSubBusyId] = useState<string | null>(null);

  const loadMySubscriptions = (autoShowPendingScreen = false) => {
    fetch('/api/subscriptions', { credentials: 'include', cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.success && Array.isArray(data.subscriptions)) {
          setDbSubscriptions(data.subscriptions);
          if (data.freeTrialPolicy) setFreeTrialPolicy(data.freeTrialPolicy);
          if (typeof data.freeTrialUsed === 'boolean') setFreeTrialUsed(data.freeTrialUsed);
          if (typeof window !== 'undefined') {
            const editParam = new URLSearchParams(window.location.search).get('editId');
            if (editParam) {
              const target = data.subscriptions.find(
                (s: any) => s.id === editParam && (s.status === 'PENDING_APPROVAL' || s.status === 'REJECTED')
              );
              if (target) {
                setEditingSubId(target.id);
                setIsSuccess(false);
                if (target.payment_reference) setTransactionRef(target.payment_reference);
                return;
              }
            }
            if (autoShowPendingScreen && data.subscriptions.some((s: any) => s.status === 'PENDING_APPROVAL')) {
              setSuccessType('pending');
              setIsSuccess(true);
            }
          }
        }
      })
      .catch(() => { });
  };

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
      }
    } catch {
      setValidationError('Network error while deleting subscription request.');
    }
    setSubBusyId(null);
  };

  useEffect(() => {
    const u = getActiveUser();
    setActiveUserState(u);
    loadMySubscriptions(true);

    if (u) {
      if (u.role === 'DRIVER') {
        setAudience('driver');
        setSelectedPlanIdx(1); // VIP Executive
      } else if (u.role === 'PROVIDER') {
        setAudience('provider');
        setSelectedPlanIdx(1); // Route Shuttle or Cargo
      } else if (u.role === 'LISTER') {
        setAudience('fleet');
        setSelectedPlanIdx(1); // Professional
      }
    }

    // Auto-select upgrade plan when navigated with ?upgrade=true&minQuota=...
    if (typeof window !== 'undefined') {
      const sp = new URLSearchParams(window.location.search);
      if (sp.get('upgrade') === 'true') {
        const minQ = Number(sp.get('minQuota') || 3);
        const targetList = u?.role === 'DRIVER' ? DRIVER_PLANS : u?.role === 'PROVIDER' ? PROVIDER_PLANS : FLEET_PLANS;
        const foundIdx = targetList.findIndex((pl) => pl.quota >= minQ);
        if (foundIdx >= 0) {
          setSelectedPlanIdx(foundIdx);
        } else {
          setSelectedPlanIdx(Math.max(0, targetList.length - 1));
        }
      }
    }

    // Fetch live DB subscription plans & receiving payment methods from Super Admin settings
    fetch(`/api/admin/plans?t=${Date.now()}`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.success && Array.isArray(data.plans)) {
          setDbPlans(data.plans.filter((pl: any) => pl.is_active !== false));
        }
      })
      .catch(() => { });

    fetch(`/api/settings?t=${Date.now()}`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        const pm = data?.settings?.paymentMethods;
        if (pm) {
          setLivePaymentMethods(pm);
        }
      })
      .catch(() => { });

    // Fetch live default promo assigned to this partner profile
    fetch(`/api/auth/me?t=${Date.now()}`, { cache: 'no-store', credentials: 'include' })
      .then((r) => (r.ok ? r.json() : null))
      .then((me) => {
        const defCode = me?.user?.defaultPromoCode;
        const defExp = me?.user?.defaultPromoExpiresAt;
        if (defCode && (!defExp || new Date(defExp) > new Date())) {
          setSuggestedPromoCode(String(defCode).toUpperCase());
          setSuggestedPromoExpiresAt(defExp ? String(defExp).slice(0, 10) : '');
          setPromoCodeInput(String(defCode).toUpperCase());
          const targetAud = me?.user?.role === 'DRIVER' ? 'driver' : 'fleet';
          const res = validatePromoCode(String(defCode).toUpperCase(), 'PK', targetAud);
          if (res.valid && res.promo) {
            setAppliedPromo(res.promo);
            setPromoError(false);
            setPromoMessage(`🎁 Default partner promo ${String(defCode).toUpperCase()} auto-applied!`);
          }
        }
      })
      .catch(() => { });
  }, []);

  const getPlansForAudience = (): PlanDefinition[] => {
    const targetRole = audience === 'driver' ? 'DRIVER' : audience === 'provider' ? 'PROVIDER' : 'LISTER';
    const userSubtype = String(activeUser?.providerSubtype || '').toUpperCase();
    const nowTime = Date.now();

    const hasExistingOrPastSub =
      dbSubscriptions.some((s: any) => ['ACTIVE', 'EXPIRED', 'PAUSED'].includes(String(s.status || '').toUpperCase())) ||
      activeUser?.subscription?.status === 'ACTIVE';

    const activeDbPlans = dbPlans.filter((pl) => {
      if (pl.is_active === false) return false;
      if (pl.package_expires_at && new Date(pl.package_expires_at).getTime() <= nowTime) return false;
      const pkgAudience = String(pl.audience || 'ALL').toUpperCase();
      if (pkgAudience === 'NEW_USERS' && hasExistingOrPastSub) return false;
      if (pkgAudience === 'EXISTING_SUBSCRIBERS' && !hasExistingOrPastSub) return false;
      return true;
    });

    let matching = activeDbPlans.filter((pl) => String(pl.target_role || '').toUpperCase() === targetRole);

    if (audience === 'provider' && userSubtype) {
      const exactSubtypeMatches = matching.filter((pl) => {
        const svc = String(pl.service_category || '').toUpperCase();
        if (svc) {
          if (userSubtype === 'COMMERCIAL_CARGO') return svc === 'COMMERCIAL_CARGO' || svc === 'SHIFTING';
          if (userSubtype === 'CITY_TO_CITY') return svc === 'CITY_TO_CITY';
          if (userSubtype === 'PICK_AND_DROP') return svc === 'PICK_AND_DROP';
        }
        const nm = String(pl.plan_name || '').toLowerCase();
        if (userSubtype === 'COMMERCIAL_CARGO') return nm.includes('shift') || nm.includes('cargo') || nm.includes('mover');
        if (userSubtype === 'CITY_TO_CITY') return nm.includes('city');
        if (userSubtype === 'PICK_AND_DROP') return nm.includes('pick') || nm.includes('shuttle') || nm.includes('drop');
        return false;
      });
      if (exactSubtypeMatches.length > 0) {
        matching = exactSubtypeMatches;
      }
    }

    if (matching.length > 0) {
      return matching.map((pl, idx) => {
        const quota = Number(pl.max_listings_quota || 1);
        const wasVal = Number(pl.was_price_pkr || pl.price_pkr || 0);
        const nowVal = Number(pl.price_pkr || 0);
        const dDays = Number(pl.duration_days) > 0
          ? Number(pl.duration_days)
          : String(pl.billing_cycle || '').toUpperCase() === 'ANNUAL'
            ? 365
            : 30;
        const dLabel = pl.duration_label
          ? String(pl.duration_label)
          : dDays >= 30 && dDays % 30 === 0
            ? `${dDays / 30} Month${dDays / 30 > 1 ? 's' : ''}`
            : `${dDays} Day${dDays > 1 ? 's' : ''}`;
        return {
          id: String(pl.id || pl.plan_slug || `db-${idx}`),
          name: String(pl.plan_name || 'Subscription Plan'),
          audience,
          quota,
          durationDays: dDays,
          durationLabel: dLabel,
          featuredQuota: Number(pl.featured_quota ?? 0),
          featuredDurationDays: Number(pl.featured_duration_days ?? 30),
          cars:
            audience === 'driver'
              ? `${quota} Driver Profile Listing${quota > 1 ? 's' : ''}`
              : audience === 'provider'
                ? `Up to ${quota} Service Routes / Quotes`
                : `Up to ${quota} vehicle${quota > 1 ? 's' : ''} live`,
          features: Array.isArray(pl.features) && pl.features.length > 0
            ? pl.features.map(String)
            : [pl.description || `${quota} Active Listings`, 'Direct WhatsApp & Call Inquiries'],
          was: wasVal,
          now: nowVal,
          popular: idx === 1 || String(pl.plan_slug || '').includes('pro') || String(pl.plan_slug || '').includes('vip'),
        };
      });
    }
    if (audience === 'driver') return DRIVER_PLANS;
    if (audience === 'provider') return PROVIDER_PLANS;
    return FLEET_PLANS;
  };

  const activePlans = getPlansForAudience();
  const currentPlan = activePlans[selectedPlanIdx] || activePlans[0];

  const formatPKR = (v: number) => `Rs. ${v.toLocaleString('en-US')}`;

  // Calculate pricing & savings
  const wasPrice = currentPlan.was;
  let nowPrice = currentPlan.now;
  let promoDiscount = 0;
  let extraDurationText = '';

  if (appliedPromo) {
    if (appliedPromo.discountType === 'PERCENTAGE') {
      promoDiscount = Math.round((nowPrice * (appliedPromo.discountValue || 0)) / 100);
    } else if (appliedPromo.discountType === 'FIXED_AMOUNT') {
      promoDiscount = appliedPromo.discountValue || 0;
    }

    if (appliedPromo.extraDurationDays) {
      extraDurationText = `+ ${appliedPromo.extraDurationDays} Days Free`;
    } else if (appliedPromo.extraDurationMonths) {
      extraDurationText = `+ ${appliedPromo.extraDurationMonths} Month Free`;
    }
  }

  const featuredAddonTotal = featuredAddonCount * 1500;
  const finalTotal = Math.max(0, nowPrice - promoDiscount) + featuredAddonTotal;
  const totalSaved = wasPrice - Math.max(0, nowPrice - promoDiscount);

  const handleApplyPromo = (codeToApply?: string) => {
    const raw = (codeToApply || promoCodeInput).trim().toUpperCase();
    if (!raw) return;

    const res = validatePromoCode(raw, 'PK', audience === 'provider' ? 'fleet' : audience);
    if (res.valid && res.promo) {
      setAppliedPromo(res.promo);
      setPromoError(false);
      setPromoMessage(
        res.promo.extraDurationDays
          ? `✓ Code ${raw} applied! ${res.promo.discountValue}% off + ${res.promo.extraDurationDays} days free`
          : `✓ Code ${raw} applied! ${res.promo.discountValue}% discount active`
      );
    } else {
      setAppliedPromo(null);
      setPromoError(true);
      setPromoMessage(res.error || 'Invalid or expired promo code for your plan');
    }
  };

  // 1-Click Instant 7-Day Free Trial Activation (Only when enabled & eligible per Super Admin)
  const handleActivateTrial = async (planToActivate?: PlanDefinition) => {
    const p = planToActivate || currentPlan;
    const u = getActiveUser();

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
    setIsSubmitting(false);

    const expiryDate = new Date();
    expiryDate.setDate(expiryDate.getDate() + 7);
    const renewsDateStr = expiryDate.toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });

    u.subscription = {
      status: 'ACTIVE',
      planId: p.id,
      planName: `${p.name} (7-Day Free Trial)`,
      targetRole: audience === 'driver' ? 'DRIVER' : audience === 'provider' ? 'PROVIDER' : 'LISTER',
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

    setSuccessType('trial');
    setIsSuccess(true);
  };

  // Full Subscription Activation with Payment Submission
  const handleSubmitPayment = async () => {
    const u = getActiveUser();
    if (!u) {
      window.location.href = '/login?redirect=/subscription';
      return;
    }

    if (isUploadingSlip) {
      setValidationError('Please wait for the payment slip upload to finish.');
      return;
    }

    if (paymentMethod === 'card') {
      setValidationError('Online card payments are not available yet. Please use a manual payment method.');
      return;
    }

    if (!slipPreview && !transactionRef.trim()) {
      setValidationError('Please upload payment slip screenshot (required) or enter transaction reference ID');
      return;
    }

    setValidationError('');
    setIsSubmitting(true);

    const refToSave =
      transactionRef.trim().toUpperCase() ||
      `SUBMISSION-${Date.now()}`;
    const isEditing = Boolean(editingSubId);

    const modeLabel =
      paymentMethod === 'raast'
        ? 'Raast / Meezan Bank Transfer'
        : paymentMethod === 'manual'
          ? 'JazzCash / Easypaisa Direct'
          : (livePaymentMethods?.customMethods || []).find((m: any) => String(m.id) === selectedCustomMethodId)?.label || 'Manual Payment';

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
              paymentSlipUrl: slipPreview || undefined,
            }
            : {
              planId: currentPlan.id,
              planName: currentPlan.name,
              planPricePkr: finalTotal,
              planQuota: currentPlan.quota,
              featuredAddonCount,
              promoCode: appliedPromo?.code || undefined,
              paymentMode: modeLabel,
              paymentReference: refToSave,
              paymentSlipUrl: slipPreview || undefined,
            }
        ),
      });
      const apiData = await apiRes.json().catch(() => null);
      if (!apiRes.ok || !apiData?.success) {
        setValidationError(apiData?.error || `Could not submit subscription (${apiRes.status}). Please sign in again and retry.`);
        setIsSubmitting(false);
        return;
      }
      if (!apiData.subscription || !['ACTIVE', 'PENDING_APPROVAL'].includes(apiData.subscription.status)) {
        setValidationError('The server returned an unexpected subscription status. Please refresh and check your subscription before retrying.');
        setIsSubmitting(false);
        return;
      }
      confirmedSubscription = apiData.subscription;
      setEditingSubId(null);
      if (apiData.subscription) {
        setDbSubscriptions((prev) => {
          const filtered = prev.filter((s: any) => s.id !== apiData.subscription.id);
          return [apiData.subscription, ...filtered];
        });
      }
      loadMySubscriptions(false);
    } catch (err: any) {
      setValidationError(err?.message || 'Network error while submitting subscription. Please try again.');
      setIsSubmitting(false);
      return;
    }

    const isActive = confirmedSubscription.status === 'ACTIVE';
    try {
      // Record into financial ledger (non-blocking if localStorage quota is full)
      if (!isEditing) recordSubscriptionPayment({
        userId: u.id,
        userName: u.name,
        businessName: u.businessName,
        phone: u.phone || '',
        role: audience === 'driver' ? 'DRIVER' : audience === 'provider' ? 'PROVIDER' : 'LISTER',
        planId: confirmedSubscription.plan_id || currentPlan.id,
        planName: confirmedSubscription.plan_name || currentPlan.name,
        amountPaid: Number(confirmedSubscription.amount_paid_pkr ?? finalTotal),
        currency: 'PKR',
        symbol: 'Rs',
        paymentMode: modeLabel,
        paymentRef: refToSave,
        status: isActive ? 'CONFIRMED' : 'PENDING',
        recordedBy: 'Vendor Self-Subscription',
        slipUrl: slipPreview || undefined,
        notes: isActive
          ? 'Subscription activated by the server.'
          : `Payment proof submitted via ${modeLabel}. Awaiting Super Admin or Agent verification.`,
      });

      // Update user account
      if (isActive || u.subscription?.status !== 'ACTIVE') u.subscription = {
        status: isActive ? 'ACTIVE' : 'PENDING_APPROVAL',
        planId: confirmedSubscription.plan_id || currentPlan.id,
        planName: confirmedSubscription.plan_name || currentPlan.name,
        targetRole: audience === 'driver' ? 'DRIVER' : audience === 'provider' ? 'PROVIDER' : 'LISTER',
        wasPrice: wasPrice,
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
          ? new Date(confirmedSubscription.expires_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
          : 'Pending Admin Approval',
      };

      const all = getAllRegisteredUsers();
      saveAllRegisteredUsers(all.map((user) => (user.id === u.id ? u : user)));
      setActiveUser(u);
      setActiveUserState({ ...u });
      window.dispatchEvent(new Event('safarpk_auth_state_changed'));
      window.dispatchEvent(new Event('safarpk_ledger_updated'));
    } catch (error) {
      console.error('Subscription was saved but the local display cache could not be updated:', error);
    }

    setIsSubmitting(false);
    setSuccessType(isActive ? 'paid' : 'pending');
    setIsSuccess(true);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const getDashboardHref = () => {
    if (activeUser?.role === 'DRIVER') return '/driver';
    if (activeUser?.role === 'PROVIDER') return '/provider';
    return '/lister';
  };

  const getRoleDisplayName = () => {
    if (activeUser?.role === 'DRIVER') return 'Captain / Driver';
    if (activeUser?.role === 'PROVIDER') return 'Logistics & Shuttles Provider';
    if (activeUser?.role === 'LISTER') return 'Car Rental Fleet Lister';
    return 'Partner Member';
  };

  return (
    <div className="min-h-screen bg-[#F7F8FA] font-sans text-[#101828] flex flex-col">
      <AppHeader />

      <main className="flex-1 max-w-[1140px] w-full mx-auto px-4 sm:px-8 py-8 md:py-12 flex flex-col gap-8">
        {/* Navigation Breadcrumb */}
        <div className="flex items-center justify-between">
          <Link
            href={getDashboardHref()}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0B6B4F] hover:underline"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Dashboard</span>
          </Link>

          <Link
            href="/settings"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-[#E4E7EC] text-xs font-bold text-[#344054] hover:bg-slate-50 shadow-2xs"
          >
            <Settings className="w-3.5 h-3.5 text-[#0B6B4F]" />
            <span>Manage Profile & Identity Docs</span>
          </Link>
        </div>

        {/* ACTIVE SUBSCRIPTION LIVE STATUS (If already active) */}
        {activeUser?.subscription && activeUser.subscription.status === 'ACTIVE' && (
          <div className="p-6 rounded-3xl bg-gradient-to-r from-emerald-900 via-[#0B6B4F] to-emerald-800 text-white shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-2xl bg-white/10 backdrop-blur-md flex items-center justify-center shrink-0 border border-white/20">
                <CheckCircle2 className="w-6 h-6 text-emerald-300" />
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-400 text-emerald-950 text-[10px] font-black uppercase tracking-wider">
                    ACTIVE SUBSCRIPTION
                  </span>
                  <span className="text-xs text-emerald-200">
                    Auto-renews: {activeUser.subscription.renewsOn || 'Active'}
                  </span>
                </div>
                <h2 className="text-xl sm:text-2xl font-black">
                  {activeUser.subscription.planName}
                </h2>
                <p className="text-xs text-emerald-100 max-w-xl">
                  Your account is fully authorized. You can publish up to{' '}
                  <strong className="text-white underline">{activeUser.subscription.quota} listings</strong> live on the Rido marketplace.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <Link
                href={getDashboardHref()}
                className="px-5 py-3 rounded-xl bg-white text-[#0B6B4F] font-black text-xs hover:bg-emerald-50 transition shadow-md flex items-center gap-2"
              >
                <span>Go to My Dashboard</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        )}

        {/* CUSTOMER NOTICE (If logged-in user is a customer) */}
        {activeUser?.role === 'CUSTOMER' && (
          <div className="p-6 rounded-3xl bg-blue-50 border border-blue-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <Sparkles className="w-6 h-6 text-blue-600 shrink-0 mt-0.5" />
              <div>
                <h3 className="font-bold text-sm text-blue-950">
                  Customer Accounts are 100% Free Forever!
                </h3>
                <p className="text-xs text-blue-800 mt-0.5 leading-relaxed">
                  As a customer or commuter, you do not need to purchase any subscription. You can freely browse cars, contact drivers, book pick & drop routes, and request moving quotations.
                </p>
              </div>
            </div>
            <Link
              href="/register"
              className="px-4 py-2 rounded-xl bg-blue-600 text-white font-bold text-xs hover:bg-blue-700 transition shrink-0"
            >
              Become a Lister / Driver
            </Link>
          </div>
        )}

        {/* HEADER SECTION (Individualized per user role) */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div>
              <div className="flex items-center gap-2 mb-1">
                {activeUser ? (
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-[#E9F3EE] text-[#0B6B4F] border border-[#0B6B4F]/20">
                    {getRoleDisplayName()} · {activeUser.name}
                  </span>
                ) : (
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-slate-100 text-slate-700">
                    Rido Partner Membership
                  </span>
                )}
              </div>

              <h1 className="font-heading font-extrabold text-2xl sm:text-3xl text-[#101828]">
                {audience === 'driver'
                  ? 'Captain Membership & Verification Plans'
                  : audience === 'provider'
                    ? 'Cargo Movers & Commuter Shuttle Passes'
                    : 'Car Rental Fleet Lister Subscription Plans'}
              </h1>
            </div>

            {/* ONLY DISPLAY ROLE SELECTOR FOR GUEST USERS (When not logged in) */}
            {!activeUser && (
              <div className="flex items-center gap-1.5 p-1 bg-white border border-[#E4E7EC] rounded-xl text-xs font-bold shadow-2xs">
                <button
                  type="button"
                  onClick={() => {
                    setAudience('fleet');
                    setSelectedPlanIdx(0);
                  }}
                  className={`px-3 py-1.5 rounded-lg transition cursor-pointer ${audience === 'fleet' ? 'bg-[#0B6B4F] text-white' : 'text-[#475467]'
                    }`}
                >
                  Fleet Lister
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAudience('driver');
                    setSelectedPlanIdx(0);
                  }}
                  className={`px-3 py-1.5 rounded-lg transition cursor-pointer ${audience === 'driver' ? 'bg-[#0B6B4F] text-white' : 'text-[#475467]'
                    }`}
                >
                  Driver / Captain
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAudience('provider');
                    setSelectedPlanIdx(0);
                  }}
                  className={`px-3 py-1.5 rounded-lg transition cursor-pointer ${audience === 'provider' ? 'bg-[#0B6B4F] text-white' : 'text-[#475467]'
                    }`}
                >
                  Cargo & Routes
                </button>
              </div>
            )}
          </div>

          <p className="text-sm text-[#475467]">
            Monthly subscription pass · 0% commission on bookings · Direct customer contact & WhatsApp leads
          </p>
        </div>

        {/* SUCCESS CONFIRMATION MODAL/SCREEN */}
        {isSuccess && (
          <div className={`p-8 rounded-3xl bg-white border-2 shadow-2xl flex flex-col items-center text-center gap-4 animate-in fade-in duration-300 ${successType === 'pending' ? 'border-amber-500' : 'border-[#0B6B4F]'
            }`}>
            <div className={`w-16 h-16 rounded-full flex items-center justify-center ${successType === 'pending' ? 'bg-amber-100 text-amber-700' : 'bg-[#E9F3EE] text-[#0B6B4F]'
              }`}>
              {successType === 'pending' ? (
                <Clock className="w-10 h-10 animate-spin" />
              ) : (
                <CheckCircle2 className="w-10 h-10" />
              )}
            </div>

            <div className="space-y-1">
              <span className={`text-xs font-extrabold uppercase tracking-widest ${successType === 'pending' ? 'text-amber-700' : 'text-[#0B6B4F]'
                }`}>
                {successType === 'trial'
                  ? '🎉 FREE TRIAL ACTIVATED'
                  : successType === 'pending'
                    ? '⏳ PAYMENT SUBMITTED FOR VERIFICATION'
                    : '✓ SUBSCRIPTION ACTIVATED'}
              </span>
              <h2 className="text-2xl font-black text-[#101828]">
                {successType === 'pending'
                  ? 'Payment Submitted — Under Review'
                  : `Welcome to ${currentPlan.name}!`}
              </h2>
              <p className="text-xs sm:text-sm text-[#475467] max-w-md mx-auto leading-relaxed">
                {successType === 'pending'
                  ? 'Thank you! Rido will review your payment shortly. As soon as your payment verification is complete, your account and subscription will be activated automatically, and your listings can go live.'
                  : `Your subscription is now active. You can immediately publish up to ${currentPlan.quota} vehicles/routes and start receiving customer inquiries directly.`}
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 mt-4 w-full sm:w-auto">
              <Link
                href={getDashboardHref()}
                className="h-12 px-6 rounded-xl bg-[#0B6B4F] text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 hover:bg-[#08513C] transition shadow-md"
              >
                <span>← Back to Dashboard</span>
              </Link>

              <button
                type="button"
                onClick={() => setIsSuccess(false)}
                className="h-12 px-6 rounded-xl bg-slate-100 text-slate-700 font-bold text-xs sm:text-sm hover:bg-slate-200 transition cursor-pointer"
              >
                Submit Another / Edit Request
              </button>
            </div>
          </div>
        )}

        {!isSuccess && (
          <>
            {/* EXISTING PENDING SUBSCRIPTIONS BANNER (EDIT / DELETE BEFORE APPROVAL) */}
            {dbSubscriptions.some((s: any) => s.status === 'PENDING_APPROVAL') && (
              <div className="p-4 sm:p-5 rounded-2xl bg-amber-50 border-2 border-amber-300 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-extrabold text-amber-950">
                      ⏳ You already have a pending subscription request
                    </h3>
                    <p className="text-xs text-amber-900 mt-0.5">
                      If you made a mistake in your previous request, please <strong>Edit</strong> it below or{' '}
                      <strong>Delete</strong> it before submitting a new one — or you can submit another request below.
                    </p>
                  </div>
                  {editingSubId && (
                    <button
                      type="button"
                      onClick={() => setEditingSubId(null)}
                      className="px-3 py-1.5 rounded-lg bg-white border border-amber-300 text-xs font-bold text-amber-900 cursor-pointer self-start"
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
                        className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-xl bg-white border ${editingSubId === s.id ? 'border-[#0B6B4F] ring-2 ring-[#0B6B4F]/20' : 'border-amber-200'
                          }`}
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-extrabold text-slate-900">
                            {s.catalog_plan_name || s.plan_name || 'Partner Plan'} · PKR{' '}
                            {Number(s.amount_paid_pkr || s.price_pkr || 0).toLocaleString()}
                          </p>
                          <p className="text-[11px] text-slate-600">
                            Ref: <span className="font-mono font-bold">{s.payment_reference || 'N/A'}</span> ·{' '}
                            {s.payment_mode || 'Bank Transfer'} · Status: <span className="font-bold text-amber-700">Pending Approval</span>
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingSubId(s.id);
                              if (s.payment_reference) setTransactionRef(s.payment_reference);
                              window.scrollTo({ top: document.body.scrollHeight * 0.45, behavior: 'smooth' });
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

            {/* PLAN CARDS GRID */}
            <div
              role="radiogroup"
              aria-label="Subscription plan"
              className="grid grid-cols-1 md:grid-cols-3 gap-5"
            >
              {activePlans.map((p, idx) => {
                const isSelected = selectedPlanIdx === idx;
                const savings = p.was - p.now;

                return (
                  <div
                    key={p.id}
                    onClick={() => setSelectedPlanIdx(idx)}
                    className={`p-6 rounded-[24px] bg-white text-left flex flex-col justify-between gap-5 transition cursor-pointer relative ${isSelected
                        ? 'border-3 border-[#0B6B4F] shadow-xl ring-4 ring-[#0B6B4F]/10'
                        : 'border border-[#E4E7EC] hover:border-slate-300 shadow-xs'
                      }`}
                  >
                    <div className="flex flex-col gap-3">
                      <div className="flex items-center justify-between w-full">
                        <span className="font-heading font-extrabold text-base text-[#101828]">
                          {p.name}
                        </span>
                        <span
                          className={`w-5 h-5 rounded-full border flex items-center justify-center ${isSelected
                              ? 'border-6 border-[#0B6B4F] bg-white'
                              : 'border-2 border-slate-300'
                            }`}
                        />
                      </div>

                      {p.popular && (
                        <span className="self-start px-2.5 py-0.5 rounded-full bg-[#F5B547] text-[#101828] text-[10px] font-extrabold tracking-wider">
                          ★ MOST POPULAR IN PAKISTAN
                        </span>
                      )}

                      <div className="flex flex-col">
                        <div className="flex items-baseline gap-2">
                          <span className="text-sm text-[#98A2B3] line-through font-semibold">
                            {formatPKR(p.was)}
                          </span>
                          <span className="font-heading font-black text-2xl sm:text-3xl text-[#101828]">
                            {formatPKR(p.now)}
                          </span>
                          <span className="text-xs text-[#667085] font-semibold">/{p.durationLabel || 'month'}</span>
                        </div>
                        <span className="text-xs font-bold text-[#0B6B4F] mt-0.5">
                          Save {formatPKR(savings)} every month
                        </span>
                      </div>

                      <p className="text-xs font-bold text-[#344054] pt-2 border-t border-[#F0F2F4]">
                        {p.cars}
                      </p>
                      {Number(p.featuredQuota || 0) > 0 && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-extrabold">
                          ★ Includes {p.featuredQuota} Featured Ad{Number(p.featuredQuota) > 1 ? 's' : ''} ({p.featuredDurationDays || 30}d)
                        </span>
                      )}

                      <ul className="flex flex-col gap-2 pt-1 text-xs text-[#475467]">
                        {p.features.map((feat, fIdx) => (
                          <li key={fIdx} className="flex items-start gap-2">
                            <Check className="w-3.5 h-3.5 text-[#0B6B4F] shrink-0 mt-0.5" />
                            <span>{feat}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    {/* 1-Click Instant Trial Button per Plan (Only when enabled & eligible per Super Admin) */}
                    {isTrialEligible && (
                      <div className="flex flex-col gap-2 pt-3 border-t border-[#F0F2F4]">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedPlanIdx(idx);
                            handleActivateTrial(p);
                          }}
                          className="w-full py-2.5 px-3 rounded-xl bg-[#E9F3EE] hover:bg-[#d5eade] text-[#0B6B4F] font-black text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
                        >
                          <Zap className="w-3.5 h-3.5 fill-[#0B6B4F]" />
                          <span>Start 7-Day Free Trial</span>
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* NOTICE: ACCOUNT & DOCUMENT MANAGEMENT LINK */}
            <div className="p-4 rounded-2xl bg-white border border-[#E4E7EC] flex flex-col sm:flex-row items-center justify-between gap-3 shadow-2xs">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-slate-100 flex items-center justify-center shrink-0 text-[#0B6B4F]">
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-xs font-bold text-[#101828]">
                    Need to upload CNIC, Driving License, Trade License or Showroom Address?
                  </p>
                  <p className="text-[11px] text-[#667085]">
                    Manage all identity documents, showroom map location, and profile pictures directly in your Account Settings.
                  </p>
                </div>
              </div>
              <Link
                href="/settings"
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#101828] text-xs font-bold transition shrink-0"
              >
                Go to Account Settings ➔
              </Link>
            </div>

            {/* PAYMENT & PROMO CODE SECTION */}
            <div className="grid grid-cols-1 lg:grid-cols-[1fr_380px] gap-8 items-start">
              {/* Left: Payment Method Details */}
              <section className="bg-white border border-[#EEF0F2] rounded-3xl p-6 sm:p-8 flex flex-col gap-6 shadow-xs">
                <div>
                  <h2 className="font-heading font-bold text-xl text-[#101828]">
                    Select Payment Method
                  </h2>
                  <p className="text-xs text-[#667085] mt-0.5">
                    Instant activation via Mobile Wallet, Raast, Direct Bank Transfer or Card.
                  </p>
                </div>

                {/* Featured Ads Add-On Selector */}
                <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200 space-y-2.5">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div>
                      <span className="text-xs font-extrabold text-amber-950 flex items-center gap-1.5">
                        <Sparkles className="w-4 h-4 text-amber-600" />
                        Add Featured Top-Spot Ads (Optional Add-On)
                      </span>
                      <p className="text-[11px] text-amber-800 mt-0.5">
                        Feature your best listings on the Home &amp; Search top spotlight with Verified badge (PKR 1,500 / featured slot).
                      </p>
                    </div>
                    {featuredAddonCount > 0 && (
                      <span className="px-2.5 py-0.5 rounded-full bg-amber-200 text-amber-950 text-[11px] font-black">
                        +{featuredAddonCount} Featured (+PKR {featuredAddonTotal.toLocaleString()})
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-5 gap-1.5">
                    {[0, 1, 2, 3, 5].map((cnt) => (
                      <button
                        key={cnt}
                        type="button"
                        onClick={() => setFeaturedAddonCount(cnt)}
                        className={`h-9 rounded-xl text-xs font-extrabold border transition cursor-pointer ${featuredAddonCount === cnt
                            ? 'bg-amber-600 text-white border-amber-600 shadow-xs'
                            : 'bg-white text-amber-900 border-amber-200 hover:bg-amber-100'
                          }`}
                      >
                        {cnt === 0 ? 'None' : `+${cnt} Ad${cnt > 1 ? 's' : ''}`}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('manual')}
                    className={`flex-1 min-w-[130px] p-3 rounded-xl border text-center text-xs font-bold transition cursor-pointer ${paymentMethod === 'manual'
                        ? 'border-[#0B6B4F] bg-[#E9F3EE] text-[#08513C]'
                        : 'border-[#E4E7EC] bg-white text-[#344054]'
                      }`}
                  >
                    JazzCash / Easypaisa
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('raast')}
                    className={`flex-1 min-w-[130px] p-3 rounded-xl border text-center text-xs font-bold transition cursor-pointer ${paymentMethod === 'raast'
                        ? 'border-[#0B6B4F] bg-[#E9F3EE] text-[#08513C]'
                        : 'border-[#E4E7EC] bg-white text-[#344054]'
                      }`}
                  >
                    Bank Transfer / Raast
                  </button>
                  {(Array.isArray(livePaymentMethods?.customMethods) ? livePaymentMethods.customMethods.filter((m: any) => m.isActive !== false) : []).map((cm: any) => (
                    <button
                      key={cm.id}
                      type="button"
                      onClick={() => {
                        setPaymentMethod('custom');
                        setSelectedCustomMethodId(String(cm.id));
                      }}
                      className={`flex-1 min-w-[130px] p-3 rounded-xl border text-center text-xs font-bold transition cursor-pointer ${paymentMethod === 'custom' && selectedCustomMethodId === String(cm.id)
                          ? 'border-[#0B6B4F] bg-[#E9F3EE] text-[#08513C]'
                          : 'border-[#E4E7EC] bg-white text-[#344054]'
                        }`}
                    >
                      {cm.label || 'Custom Wallet'}
                    </button>
                  ))}
                  <button
                    type="button"
                    disabled
                    className="flex-1 min-w-[130px] p-3 rounded-xl border border-[#E4E7EC] bg-slate-100 text-slate-500 text-center text-xs font-bold cursor-not-allowed"
                  >
                    Online Card / Gateways (Coming Soon)
                  </button>
                </div>

                {paymentMethod === 'card' ? (
                  <div className="p-4 rounded-2xl bg-[#F7F8FA] border border-[#EEF0F2] text-xs text-[#344054] leading-relaxed flex flex-col gap-3">
                    <div className="flex items-center gap-3">
                      <CreditCard className="w-5 h-5 text-[#0B6B4F] shrink-0" />
                      <span>
                        {livePaymentMethods?.onlineGateways?.onlineCards?.enabled
                          ? `Online Card processing via ${livePaymentMethods.onlineGateways.onlineCards.providerName || 'Card Gateway'} is active.`
                          : 'Online Card / Direct Gateway checkout (Visa / Mastercard, EasyPaisa Direct, JazzCash Direct).'}
                      </span>
                    </div>
                    {/* Featured Ads Add-On Selector */}
                    <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200 space-y-2.5">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div>
                          <span className="text-xs font-extrabold text-amber-950 flex items-center gap-1.5">
                            <Sparkles className="w-4 h-4 text-amber-600" />
                            Add Featured Top-Spot Ads (Optional Add-On)
                          </span>
                          <p className="text-[11px] text-amber-800 mt-0.5">
                            Feature your best listings on the Home &amp; Search top spotlight with Verified badge (PKR 1,500 / featured slot).
                          </p>
                        </div>
                        {featuredAddonCount > 0 && (
                          <span className="px-2.5 py-0.5 rounded-full bg-amber-200 text-amber-950 text-[11px] font-black">
                            +{featuredAddonCount} Featured (+PKR {featuredAddonTotal.toLocaleString()})
                          </span>
                        )}
                      </div>
                      <div className="grid grid-cols-5 gap-1.5">
                        {[0, 1, 2, 3, 5].map((cnt) => (
                          <button
                            key={cnt}
                            type="button"
                            onClick={() => setFeaturedAddonCount(cnt)}
                            className={`h-9 rounded-xl text-xs font-extrabold border transition cursor-pointer ${featuredAddonCount === cnt
                                ? 'bg-amber-600 text-white border-amber-600 shadow-xs'
                                : 'bg-white text-amber-900 border-amber-200 hover:bg-amber-100'
                              }`}
                          >
                            {cnt === 0 ? 'None' : `+${cnt} Ad${cnt > 1 ? 's' : ''}`}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold border ${livePaymentMethods?.onlineGateways?.onlineCards?.enabled ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-slate-100 text-slate-500 border-slate-200'}`}>
                        {livePaymentMethods?.onlineGateways?.onlineCards?.providerName || 'Visa / Mastercard'}: {livePaymentMethods?.onlineGateways?.onlineCards?.enabled ? 'Live' : 'Pending Gateway Activation'}
                      </span>
                      {livePaymentMethods?.onlineGateways?.easypaisaDirect?.enabled && (
                        <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          EasyPaisa Direct API: Live
                        </span>
                      )}
                      {livePaymentMethods?.onlineGateways?.jazzcashDirect?.enabled && (
                        <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          JazzCash Merchant API: Live
                        </span>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col gap-4">
                    {(() => {
                      const activeCustom =
                        paymentMethod === 'custom'
                          ? (livePaymentMethods?.customMethods || []).find((m: any) => String(m.id) === selectedCustomMethodId)
                          : null;
                      const walletBankLabel =
                        paymentMethod === 'custom' && activeCustom
                          ? activeCustom.label
                          : paymentMethod === 'manual'
                            ? 'EasyPaisa / JazzCash'
                            : livePaymentMethods?.bankName || 'Bank Transfer / Raast';
                      const accountIban =
                        paymentMethod === 'custom' && activeCustom
                          ? activeCustom.accountNumber
                          : paymentMethod === 'manual'
                            ? [livePaymentMethods?.easypaisaNumber, livePaymentMethods?.jazzcashNumber].filter(Boolean).join(' | ') || 'Not configured. Contact support before paying.'
                            : livePaymentMethods?.iban || livePaymentMethods?.accountNumber || 'Not configured. Contact support before paying.';
                      const accountTitle =
                        paymentMethod === 'custom' && activeCustom
                          ? activeCustom.accountTitle || 'Not configured'
                          : paymentMethod === 'manual'
                            ? livePaymentMethods?.easypaisaTitle || livePaymentMethods?.jazzcashTitle || 'Not configured'
                            : livePaymentMethods?.bankTitle || 'Not configured';

                      return (
                        <div className="p-4 rounded-2xl bg-[#F7F8FA] border border-[#EEF0F2] grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                          <div>
                            <span className="text-[#667085] block font-semibold">Bank / Wallet:</span>
                            <strong className="text-sm font-mono text-[#101828]">{walletBankLabel}</strong>
                          </div>
                          <div>
                            <span className="text-[#667085] block font-semibold">Account / IBAN:</span>
                            <strong className="text-sm font-mono text-[#101828] break-all">{accountIban}</strong>
                          </div>
                          <div>
                            <span className="text-[#667085] block font-semibold">Account Title:</span>
                            <strong className="text-sm text-[#101828]">{accountTitle}</strong>
                          </div>
                          <div>
                            <span className="text-[#667085] block font-semibold">Amount to Send:</span>
                            <strong className="text-sm font-mono text-[#0B6B4F]">
                              {formatPKR(finalTotal)}
                            </strong>
                          </div>
                          {paymentMethod === 'raast' && livePaymentMethods?.raastId && (
                            <div className="sm:col-span-2 pt-2 border-t border-[#E4E7EC]">
                              <span className="text-[#667085] font-semibold mr-2">Raast ID:</span>
                              <strong className="text-sm font-mono text-[#0B6B4F]">{livePaymentMethods.raastId}</strong>
                            </div>
                          )}
                          {paymentMethod === 'custom' && activeCustom?.instructions && (
                            <div className="sm:col-span-2 pt-2 border-t border-[#E4E7EC] text-[#475467]">
                              {activeCustom.instructions}
                            </div>
                          )}
                        </div>
                      );
                    })()}

                    {/* Payment Slip Upload (Mandatory) */}
                    <div className="flex flex-col gap-1.5 text-xs font-semibold text-[#344054]">
                      <span className="flex items-center justify-between">
                        <span>Upload Bank / Wallet Payment Slip (or enter a reference below)</span>
                        <span className="text-[10px] font-normal text-slate-400">JPG, PNG, WebP (Max 5MB)</span>
                      </span>

                      <input
                        type="file"
                        id="sub-slip-upload"
                        accept="image/jpeg,image/png,image/webp"
                        disabled={isUploadingSlip}
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          e.target.value = '';
                          setSlipPreview(null);
                          setSlipFileName(null);
                          setValidationError('');
                          setSlipOcr(null);
                          const fileError = getPaymentSlipError(file);
                          if (fileError) {
                            setValidationError(fileError);
                            return;
                          }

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
                            setSlipPreview(upData.secureUrl);
                            setSlipFileName(file.name);
                            setSlipOcr({ status: 'reading', amountPkr: null, reference: null });
                            readPaymentSlip(file)
                              .then((ocr) => {
                                setSlipOcr({ status: 'done', amountPkr: ocr.amountPkr ?? null, reference: ocr.reference ?? null });
                                if (ocr.reference && ocr.referenceConfidence === 'HIGH') {
                                  setTransactionRef((prev) => prev || ocr.reference || '');
                                }
                              })
                              .catch(() => setSlipOcr({ status: 'failed', amountPkr: null, reference: null }));
                          } catch {
                            setValidationError('Network error while uploading the payment slip. Please try again.');
                          } finally {
                            setIsUploadingSlip(false);
                          }
                        }}
                        className="hidden"
                      />

                      {slipPreview ? (
                        <div className="p-3 bg-emerald-50 border border-emerald-300 rounded-xl flex items-center justify-between gap-3">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <img
                              src={slipPreview}
                              alt="Slip"
                              className="w-10 h-10 object-cover rounded-lg border border-emerald-300 shrink-0"
                            />
                            <div className="min-w-0">
                              <span className="text-xs font-bold text-emerald-950 block truncate">
                                {slipFileName || 'payment-slip.jpg'}
                              </span>
                              <span className="text-[10px] text-emerald-700">Slip attached ✓</span>
                            </div>
                          </div>
                          <label
                            htmlFor="sub-slip-upload"
                            className="px-2.5 py-1 text-[11px] font-bold bg-white text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 transition cursor-pointer"
                          >
                            Change
                          </label>
                        </div>
                      ) : (
                        <label
                          htmlFor="sub-slip-upload"
                          className="p-3.5 border-2 border-dashed border-[#D0D5DD] hover:border-[#0B6B4F] bg-[#F7F8FA] hover:bg-emerald-50/20 rounded-xl flex items-center justify-center gap-2 cursor-pointer transition text-center"
                        >
                          <Upload className="w-4 h-4 text-[#0B6B4F]" />
                          <span className="text-xs font-bold text-[#101828]">
                            {isUploadingSlip ? 'Uploading payment slip...' : 'Tap to upload payment screenshot / transfer slip'}
                          </span>
                        </label>
                      )}
                    </div>

                    {slipOcr && (
                      <div className="flex flex-col gap-2">
                        {slipOcr.status === 'reading' && (
                          <div className="p-3 rounded-xl border border-[#D0D5DD] bg-[#F9FAFB] text-xs text-[#475467] flex items-center gap-2">
                            <Loader2 className="w-4 h-4 animate-spin" /> Reading your slip...
                          </div>
                        )}
                        {slipOcr.status === 'failed' && (
                          <div className="p-3 rounded-xl border border-amber-200 bg-amber-50 text-xs text-amber-900">
                            Slip could not be read automatically. Enter the transaction reference below; the admin will verify the amount.
                          </div>
                        )}
                        {slipOcr.status === 'done' && (() => {
                          const match = matchPaymentToPrice(slipOcr.amountPkr, finalTotal);
                          if (match.status === 'MATCHED') {
                            return (
                              <div className="p-3 rounded-xl border border-emerald-300 bg-emerald-50 text-xs font-semibold text-emerald-900 flex items-center gap-2">
                                <CheckCircle2 className="w-4 h-4 text-emerald-600" /> Amount matched: PKR {formatPKR(finalTotal)}
                              </div>
                            );
                          }
                          if (match.status === 'OVER') {
                            return (
                              <div className="p-3 rounded-xl border border-emerald-300 bg-emerald-50 text-xs font-semibold text-emerald-900 flex items-center gap-2">
                                <CheckCircle2 className="w-4 h-4 text-emerald-600" /> Payment received
                              </div>
                            );
                          }
                          if (match.status === 'SHORT') {
                            return (
                              <div className="p-3 rounded-xl border border-red-300 bg-red-50 text-xs font-semibold text-red-800 flex items-center gap-2">
                                <AlertCircle className="w-4 h-4 text-red-600" /> Your slip is PKR {formatPKR(match.shortByPkr)} less than the package total. Please pay the remaining amount or upload another slip.
                              </div>
                            );
                          }
                          return (
                            <div className="p-3 rounded-xl border border-amber-200 bg-amber-50 text-xs text-amber-900">
                              Amount could not be detected on the slip. The admin will verify it manually.
                            </div>
                          );
                        })()}
                        {slipOcr.status === 'done' && slipOcr.reference && (
                          <span className="text-[10px] text-[#667085]">Reference detected from slip: <span className="font-mono">{slipOcr.reference}</span></span>
                        )}
                      </div>
                    )}

                    <label className="flex flex-col gap-1 text-xs font-semibold text-[#344054]">
                      <div className="flex items-center justify-between">
                        <span>Transaction Reference ID <span className="text-slate-400 font-normal">(Optional if slip uploaded)</span></span>
                      </div>
                      <input
                        type="text"
                        value={transactionRef}
                        onChange={(e) => setTransactionRef(e.target.value)}
                        placeholder="e.g. TRX-982144 or RAAST-882910"
                        className="h-11 px-3 border border-[#E4E7EC] rounded-xl font-mono text-xs text-[#101828] outline-none focus:border-[#0B6B4F]"
                      />
                      <span className="text-[10px] text-[#667085]">
                        Enter the SMS / Receipt transaction code provided by your bank or wallet.
                      </span>
                    </label>

                    {/* Verification Notice */}
                    <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-[11px] text-amber-900 flex items-start gap-2">
                      <Clock className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                      <span>
                        <strong>Admin Verification:</strong> Manual payments are verified by Super Admin or City Agent before listing quota goes live. Status will show <em>Pending Verification</em> in your billing history.
                      </span>
                    </div>
                  </div>
                )}
              </section>

              {/* Right: Order Summary & Checkout Card */}
              <aside className="bg-white border border-[#EEF0F2] rounded-3xl p-6 flex flex-col gap-5 shadow-xs relative lg:sticky lg:top-24">
                <h3 className="font-heading font-bold text-lg text-[#101828]">
                  Order Summary
                </h3>

                {/* Promo Code Input */}
                <div className="flex flex-col gap-2">
                  <label className="text-xs font-semibold text-[#344054]">
                    Promo / Voucher Code
                  </label>

                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={promoCodeInput}
                      onChange={(e) => setPromoCodeInput(e.target.value)}
                      placeholder="e.g. LAUNCHPK"
                      className="flex-1 h-11 px-3 border border-[#D0D5DD] rounded-xl font-mono uppercase font-bold text-xs text-[#101828] outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => handleApplyPromo()}
                      className="h-11 px-4 rounded-xl bg-[#101828] text-white font-bold text-xs hover:bg-slate-800 transition cursor-pointer"
                    >
                      Apply
                    </button>
                    {appliedPromo && (
                      <button
                        type="button"
                        onClick={() => {
                          setAppliedPromo(null);
                          setPromoCodeInput('');
                          setPromoMessage('');
                          setPromoError(false);
                        }}
                        className="h-11 px-3 rounded-xl bg-rose-50 text-rose-700 border border-rose-200 font-bold text-xs hover:bg-rose-100 transition cursor-pointer"
                      >
                        Remove
                      </button>
                    )}
                  </div>

                  {suggestedPromoCode && (
                    <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-between gap-2 text-xs">
                      <div className="text-amber-950">
                        <span className="font-bold">🎁 Suggested Promo:</span>{' '}
                        <span className="font-mono font-black">{suggestedPromoCode}</span>
                        {suggestedPromoExpiresAt && (
                          <span className="text-[10px] text-amber-800 ml-1">(Valid till {suggestedPromoExpiresAt})</span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setPromoCodeInput(suggestedPromoCode);
                          handleApplyPromo(suggestedPromoCode);
                        }}
                        className="px-2.5 py-1 rounded-lg bg-[#0B6B4F] text-white font-bold text-[11px] hover:bg-[#08513C] cursor-pointer shrink-0"
                      >
                        Apply Promo
                      </button>
                    </div>
                  )}

                  {promoMessage && (
                    <div
                      className={`p-2 rounded-lg text-xs font-semibold ${promoError ? 'bg-red-50 text-red-700' : 'bg-[#E9F3EE] text-[#08513C]'
                        }`}
                    >
                      {promoMessage}
                    </div>
                  )}
                </div>

                {/* Order Cost Breakdown */}
                <div className="flex flex-col gap-2 pt-3 border-t border-[#EEF0F2] text-xs text-[#344054]">
                  <div className="flex justify-between">
                    <span>{currentPlan.name} ({currentPlan.durationLabel || '1 Month'})</span>
                    <span className="font-bold">{formatPKR(wasPrice)}</span>
                  </div>

                  <div className="flex justify-between text-[#8A4B00]">
                    <span>Package Discount</span>
                    <span>− {formatPKR(wasPrice - nowPrice)}</span>
                  </div>

                  {featuredAddonCount > 0 && (
                    <div className="flex justify-between text-[#8A4B00] font-bold">
                      <span>Featured Top-Spot Add-On (+{featuredAddonCount} {featuredAddonCount === 1 ? 'Ad' : 'Ads'})</span>
                      <span>+ {formatPKR(featuredAddonTotal)}</span>
                    </div>
                  )}

                  {appliedPromo && promoDiscount > 0 && (
                    <div className="flex justify-between text-[#0B6B4F] font-bold">
                      <span>Promo {appliedPromo.code} Discount</span>
                      <span>− {formatPKR(promoDiscount)}</span>
                    </div>
                  )}

                  {extraDurationText && (
                    <div className="flex justify-between text-[#8A4B00] font-bold">
                      <span>Extra Free Validity</span>
                      <span>{extraDurationText}</span>
                    </div>
                  )}

                  <div className="flex justify-between items-baseline pt-3 border-t border-[#EEF0F2] text-sm">
                    <span className="font-heading font-extrabold text-[#101828] text-base">
                      Total Due Today
                    </span>
                    <span className="font-heading font-extrabold text-[#101828] text-xl">
                      {formatPKR(finalTotal)}
                    </span>
                  </div>

                  <div className="p-2 rounded-xl bg-[#FFF4E0] text-[#8A4B00] text-xs font-bold text-center">
                    🎉 Total Savings: {formatPKR(totalSaved)}
                  </div>
                </div>

                {validationError && (
                  <div className="p-2.5 rounded-lg bg-red-50 text-red-700 text-xs font-semibold flex items-center gap-1.5">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{validationError}</span>
                  </div>
                )}

                {/* ACTION BUTTONS */}
                <div className="flex flex-col gap-2.5 pt-2">
                  <button
                    type="button"
                    disabled={isSubmitting || isUploadingSlip}
                    onClick={handleSubmitPayment}
                    className="w-full h-12 px-6 rounded-xl bg-[#0B6B4F] text-white font-heading font-black text-sm flex items-center justify-center gap-2 hover:bg-[#08513C] transition cursor-pointer shadow-md active:scale-[0.99] disabled:opacity-60"
                  >
                    <span>{isSubmitting ? 'Submitting Payment...' : editingSubId ? 'Update Pending Request' : 'Submit for Verification'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>

                  {isTrialEligible && (
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => handleActivateTrial()}
                      className="w-full h-11 px-4 rounded-xl bg-white border border-[#0B6B4F] text-[#0B6B4F] font-black text-xs flex items-center justify-center gap-1.5 hover:bg-[#E9F3EE] transition cursor-pointer disabled:opacity-60"
                    >
                      <Zap className="w-3.5 h-3.5 fill-[#0B6B4F]" />
                      <span>Or Start 7-Day Free Trial</span>
                    </button>
                  )}
                </div>
              </aside>
            </div>
          </>
        )}

        {/* PAYMENT HISTORY & SUBSCRIPTION STATUS (ALWAYS VISIBLE FROM NEON DB) */}
        <section className="bg-white rounded-[24px] border border-[#E4E7EC] p-5 sm:p-6 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#EEF0F2]">
            <div>
              <h3 className="font-heading font-extrabold text-base sm:text-lg text-[#101828]">
                Payment History & Subscription Status
              </h3>
              <p className="text-xs text-[#667085]">
                Track your submitted subscription requests. Pending requests can be edited or deleted until reviewed.
              </p>
            </div>
            <button
              type="button"
              onClick={() => loadMySubscriptions()}
              className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer self-start sm:self-auto"
            >
              ↻ Refresh Status
            </button>
          </div>

          {dbSubscriptions.length === 0 ? (
            <div className="p-6 text-center rounded-xl bg-slate-50 border border-dashed border-slate-200 text-xs text-slate-500">
              No payment requests submitted yet.
            </div>
          ) : (
            <div className="space-y-2.5">
              {dbSubscriptions.map((s: any) => {
                const isPending = s.status === 'PENDING_APPROVAL';
                const isApproved = s.status === 'ACTIVE';
                const isRejected = s.status === 'REJECTED';
                return (
                  <div
                    key={s.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl border border-slate-200 bg-slate-50/70"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-extrabold text-slate-900">
                          {s.catalog_plan_name || s.plan_name || 'Partner Subscription'}
                        </span>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${isPending
                              ? 'bg-amber-100 text-amber-800 border-amber-300'
                              : isApproved
                                ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                                : 'bg-rose-100 text-rose-800 border-rose-300'
                            }`}
                        >
                          {isPending ? 'Pending Verification' : isApproved ? 'Approved & Active' : 'Rejected'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600">
                        Ref: <span className="font-mono font-bold text-slate-800">{s.payment_reference || 'N/A'}</span> ·{' '}
                        {s.payment_mode || 'Bank Transfer'} ·{' '}
                        <span className="font-bold text-slate-900">
                          PKR {Number(s.amount_paid_pkr || s.price_pkr || 0).toLocaleString()}
                        </span>
                        {s.created_at ? ` · ${new Date(s.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}` : ''}
                      </p>
                      {isRejected && s.rejection_reason && (
                        <p className="text-xs text-rose-700 font-semibold">
                          Reason: {s.rejection_reason}
                        </p>
                      )}
                    </div>
                    {isPending ? (
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setIsSuccess(false);
                            setEditingSubId(s.id);
                            if (s.payment_reference) setTransactionRef(s.payment_reference);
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
                    ) : (
                      <span className="text-xs font-semibold text-slate-400 shrink-0">
                        {isApproved ? 'Approved (Locked)' : 'Rejected (Locked)'}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </main>

      <AppFooter />
      <MobileNavBar />
    </div>
  );
}
