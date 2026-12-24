'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  CreditCard,
  Receipt,
  Download,
  Eye,
  CheckCircle2,
  Clock,
  AlertCircle,
  Calendar,
  Sparkles,
  ArrowUpRight,
  ShieldCheck,
  RefreshCw,
  Search,
  Printer,
  X,
  Copy,
  Check,
  Building,
  FileText,
  DollarSign,
  Upload,
  Image as ImageIcon,
  CheckCircle,
  XCircle,
  FileCheck,
  ExternalLink,
  ChevronRight,
  RotateCcw,
} from 'lucide-react';
import {
  SubscriptionPaymentRecord,
  getAllSubscriptionPayments,
  getActiveUser,
  RegisteredUser,
  syncSubscriptionExpiries,
  UserRole,
} from '@/data/userAuth';
import { SubscriptionPricingSection } from './SubscriptionPricingSection';
import {
  TID_PENDING_MARKER,
  formatTransactionRefDisplay,
  isPendingTransactionRef,
} from '@/lib/paymentSlipOcr';
import { useBrandName } from '@/hooks/useSiteBranding';
import { getRoleTheme, RoleThemeTone } from '@/lib/roleTheme';

interface BillingHistoryManagerProps {
  role: 'LISTER' | 'DRIVER' | 'CITY_TO_CITY' | 'PICK_AND_DROP' | 'SHIFTING' | 'PROVIDER';
  roleTitle?: string;
  businessName?: string;
  initialPlanName?: string;
  onOpenUpgrade?: () => void;
}

export function BillingHistoryManager({
  role,
  roleTitle = 'Fleet Lister',
  businessName,
  initialPlanName = 'Partner Subscription Pass',
}: BillingHistoryManagerProps) {
  const accountRole: UserRole =
    role === 'CITY_TO_CITY' || role === 'PICK_AND_DROP' || role === 'SHIFTING' ? 'PROVIDER' : role;
  const pricingRole = role === 'LISTER' ? 'CAR_RENTAL' : role;
  const roleTone: RoleThemeTone =
    role === 'DRIVER'
      ? 'sky'
      : role === 'CITY_TO_CITY'
      ? 'teal'
      : role === 'PICK_AND_DROP'
      ? 'violet'
      : role === 'SHIFTING'
      ? 'orange'
      : 'emerald';
  const theme = getRoleTheme(roleTone);
  const roleScrollClass = theme.scrollClass;
  const primaryBtnClass = `${theme.btnBg} text-white`;
  const [currentUser, setCurrentUser] = useState<RegisteredUser | null>(null);
  const brandName = useBrandName();
  const [payments, setPayments] = useState<SubscriptionPaymentRecord[]>([]);
  const [filterStatus, setFilterStatus] = useState<'ALL' | 'CONFIRMED' | 'PENDING' | 'FAILED'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedInvoice, setSelectedInvoice] = useState<SubscriptionPaymentRecord | null>(null);
  const [selectedSlipModal, setSelectedSlipModal] = useState<string | null>(null);
  const [showRenewModal, setShowRenewModal] = useState(false);
  const [showPlansSection, setShowPlansSection] = useState(false);

  // Renewal form state
  const [paymentChannel, setPaymentChannel] = useState<'RAAST' | 'MEEZAN' | 'JAZZCASH' | 'EASYPAISA' | 'CARD'>('RAAST');
  const [transactionRef, setTransactionRef] = useState('');
  const [slipPreview, setSlipPreview] = useState<string | null>(null);
  const [slipFileName, setSlipFileName] = useState<string | null>(null);
  const [copiedAccount, setCopiedAccount] = useState<string | null>(null);
  const [renewNotice] = useState<string | null>(null);
  const [isSubmitting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Refresh user and ledger
  const refreshData = () => {
    try {
      syncSubscriptionExpiries();
    } catch (e) {}
    const user = getActiveUser();
    setCurrentUser(user);
    const all = getAllSubscriptionPayments();

    // Filter payments strictly for this authenticated user (never leak demo/other users' receipts!)
    if (user) {
      const userPayments = all.filter(
        (p) =>
          p.userId === user.id ||
          (user.phone && p.phone === user.phone)
      );
      setPayments(userPayments);
    } else {
      setPayments([]);
    }
  };

  useEffect(() => {
    refreshData();

    const handleLedgerUpdated = () => refreshData();
    window.addEventListener('safarpk_ledger_updated', handleLedgerUpdated);
    window.addEventListener('safarpk_user_updated', handleLedgerUpdated);
    loadDbSubs();
    window.addEventListener('safarpk_auth_state_changed', handleLedgerUpdated);
    return () => {
      window.removeEventListener('safarpk_ledger_updated', handleLedgerUpdated);
      window.removeEventListener('safarpk_user_updated', handleLedgerUpdated);
      window.removeEventListener('safarpk_auth_state_changed', handleLedgerUpdated);
    };
  }, [role]);

  const [dbSubs, setDbSubs] = useState<any[]>([]);
  const [isLoadingSubs, setIsLoadingSubs] = useState(true);
  const [dbSubBusyId, setDbSubBusyId] = useState<string | null>(null);

  const loadDbSubs = () => {
    setIsLoadingSubs(true);
    fetch('/api/subscriptions', { credentials: 'include', cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.success && Array.isArray(data.subscriptions)) {
          setDbSubs(data.subscriptions);
          // Merge ALL Neon DB subscriptions (ACTIVE, PENDING_APPROVAL, REJECTED, EXPIRED) into Invoices & Payment History
          const u = getActiveUser();
          const settled: SubscriptionPaymentRecord[] = data.subscriptions
            .map((s: any) => ({
              id: String(s.id),
              userId: String(s.user_id || u?.id || ''),
              userName: u?.name || businessName || 'Partner',
              businessName: businessName || u?.businessName || '',
              phone: u?.phone || '',
              role: accountRole,
              planId: String(s.plan_id || ''),
              planName: s.catalog_plan_name || s.plan_name || 'Partner Subscription',
              amountPaid: Number(s.amount_paid_pkr || s.price_pkr || 0),
              currency: 'PKR',
              symbol: 'Rs',
              paymentMode: s.payment_mode || 'Bank Transfer',
              paymentRef: isPendingTransactionRef(s.payment_reference)
                ? TID_PENDING_MARKER
                : String(s.payment_reference).trim(),
              date: s.updated_at || s.created_at || new Date().toISOString(),
              status:
                s.status === 'ACTIVE'
                  ? 'CONFIRMED'
                  : s.status === 'PENDING_APPROVAL'
                  ? 'PENDING'
                  : 'FAILED',
              recordedBy: s.status === 'PENDING_APPROVAL' ? `Pending ${brandName} Review` : `${brandName} Verification`,
              slipUrl: s.payment_slip_url || undefined,
              rejectionReason: s.status === 'REJECTED' ? (s.rejection_reason || `Payment could not be verified by ${brandName}.`) : undefined,
              notes:
                s.status === 'REJECTED'
                  ? (s.rejection_reason || `Payment could not be verified by ${brandName}.`)
                  : s.status === 'PENDING_APPROVAL'
                  ? 'Awaiting verification'
                  : 'Approved & Activated',
            }));
              if (settled.length > 0) {
            setPayments((prev) => {
              const seenIds = new Set(settled.map((x) => x.id));
              const seenRefs = new Set(
                settled
                  .map((x) => x.paymentRef)
                  .filter((r) => Boolean(r) && !isPendingTransactionRef(r))
              );
              const localOnly = prev.filter(
                (p) => !seenIds.has(p.id) && (isPendingTransactionRef(p.paymentRef) || !seenRefs.has(p.paymentRef))
              );
              return [...settled, ...localOnly];
            });
          }
        }
      })
      .catch(() => {})
      .finally(() => setIsLoadingSubs(false));
  };

  const handleDeleteDbSub = async (id: string) => {
    setDbSubBusyId(id);
    try {
      const res = await fetch(`/api/subscriptions?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      if (res.ok) {
        setDbSubs((prev) => prev.filter((s) => s.id !== id));
      }
    } catch {}
    setDbSubBusyId(null);
  };

  // Active plan details (ALWAYS prefer live Neon DB active, non-expired subscription)
  const activeDbSub = dbSubs.find(
    (s: any) => s.status === 'ACTIVE' && (!s.expires_at || new Date(s.expires_at).getTime() > Date.now())
  );
  const pendingDbSub = dbSubs.find((s: any) => s.status === 'PENDING_APPROVAL');
  const rejectedDbSub = !activeDbSub && !pendingDbSub ? dbSubs.find((s: any) => s.status === 'REJECTED') : null;
  const activePlanName =
    activeDbSub?.catalog_plan_name ||
    activeDbSub?.plan_name ||
    pendingDbSub?.catalog_plan_name ||
    pendingDbSub?.plan_name ||
    currentUser?.subscription?.planName ||
    initialPlanName;
  const lastPayment = payments[0] || null;

  // Subscription live status calculation (strictly truthful — never default unsubscribed to Active!)
  const isSubscriptionActive =
    Boolean(activeDbSub) ||
    (!isLoadingSubs &&
      dbSubs.length === 0 &&
      currentUser?.subscription?.status === 'ACTIVE' &&
      lastPayment?.status !== 'PENDING');

  const isPendingVerification =
    !isSubscriptionActive &&
    (Boolean(pendingDbSub) ||
      currentUser?.subscription?.status === 'PENDING_APPROVAL' ||
      lastPayment?.status === 'PENDING');

  const isFailedPayment =
    !isSubscriptionActive &&
    !isPendingVerification &&
    (Boolean(rejectedDbSub) ||
      currentUser?.subscription?.status === ('FAILED' as any) ||
      lastPayment?.status === 'FAILED');

  // Calculate next renewal / expiry date (NEVER invent a fake +28 days expiry when unsubscribed!)
  const nextRenewalDate = useMemo(() => {
    const activeDb = dbSubs.find(
      (s: any) => s.status === 'ACTIVE' && (!s.expires_at || new Date(s.expires_at).getTime() > Date.now())
    );
    const latestDb = activeDb || dbSubs[0];
    if (latestDb?.expires_at) {
      const d = new Date(latestDb.expires_at);
      if (!isNaN(d.getTime())) {
        const formatted = d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
        const isTrialDb = latestDb.promo_code === 'FREE_TRIAL_7D' && !latestDb.has_been_extended;
        return isTrialDb ? `${formatted} (Trial)` : formatted;
      }
    }
    if (currentUser?.subscription?.validUntil) {
      const d = new Date(currentUser.subscription.validUntil);
      if (!isNaN(d.getTime())) {
        return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
      }
    }
    if (currentUser?.subscription?.renewsOn) {
      return currentUser.subscription.renewsOn;
    }
    return 'Not Subscribed';
  }, [currentUser, dbSubs]);

  const isAnnual = useMemo(() => {
    if (currentUser?.subscription?.billingCycle === 'ANNUAL') return true;
    if (currentUser?.subscription?.validUntil) {
      const start = currentUser?.subscription?.startDate ? new Date(currentUser.subscription.startDate).getTime() : Date.now();
      const end = new Date(currentUser.subscription.validUntil).getTime();
      if (!isNaN(start) && !isNaN(end) && end - start > 100 * 24 * 3600 * 1000) return true;
    }
    return false;
  }, [currentUser]);

  const billingLabel = isAnnual ? 'Annual Subscription Payment' : 'Monthly Subscription Payment';
  const cycleLabel = isAnnual ? 'Billed Annually' : 'Billed Monthly';
  const activeDbSubForQuota = dbSubs.find(
    (s: any) => s.status === 'ACTIVE' && (!s.expires_at || new Date(s.expires_at).getTime() > Date.now())
  );
  const quotaCount = isSubscriptionActive
    ? Number(activeDbSubForQuota?.max_listings_quota ?? activeDbSubForQuota?.max_quota ?? currentUser?.subscription?.quota ?? 1)
    : 0;
  const quotaDisplay = `${quotaCount} ${quotaCount === 1 ? 'Listing' : 'Listings'}`;
  const isPausedOrExpired =
    (dbSubs.length > 0 && !activeDbSubForQuota && (dbSubs[0]?.status === 'PAUSED' || dbSubs[0]?.status === 'EXPIRED')) ||
    currentUser?.subscription?.status === 'PAUSED' ||
    currentUser?.subscription?.status === 'EXPIRED';

  // Filtered invoices
  const filteredPayments = useMemo(() => {
    return payments.filter((p) => {
      if (filterStatus === 'CONFIRMED' && p.status !== 'CONFIRMED') return false;
      if (filterStatus === 'PENDING' && p.status !== 'PENDING') return false;
      if (filterStatus === 'FAILED' && p.status !== 'FAILED') return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const displayRef = formatTransactionRefDisplay(p.paymentRef).toLowerCase();
        const matchRef = (p.paymentRef || '').toLowerCase().includes(q) || displayRef.includes(q);
        const matchPlan = (p.planName || '').toLowerCase().includes(q);
        const matchId = (p.id || '').toLowerCase().includes(q);
        if (!matchRef && !matchPlan && !matchId) return false;
      }
      return true;
    });
  }, [payments, filterStatus, searchQuery]);

  const handleCopy = (text: string, label: string) => {
    if (navigator?.clipboard) {
      navigator.clipboard.writeText(text);
      setCopiedAccount(label);
      setTimeout(() => setCopiedAccount(null), 2000);
    }
  };

  const handleSlipFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setSlipFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      const base64 = reader.result as string;
      setSlipPreview(base64);
    };
    reader.readAsDataURL(file);
  };

  // Redirect directly to full-page /subscription instead of cramped modal popup
  const openPaymentModal = () => {
    if (typeof window !== 'undefined') {
      const pending = dbSubs.find((s: any) => s.status === 'PENDING_APPROVAL');
      window.location.href = pending ? `/subscription?editId=${encodeURIComponent(pending.id)}` : '/subscription';
    }
  };

  const handleRenewSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    openPaymentModal();
  };

  return (
    <div className="space-y-6">
      {/* 1. Status Banner: Active, Pending Verification, or Failed */}
      {isPendingVerification ? (
        <div className="bg-slate-900 bg-gradient-to-br from-amber-950 via-slate-900 to-amber-950 text-white rounded-3xl p-5 sm:p-7 shadow-lg border border-amber-600/40 relative overflow-hidden">
          <div className="absolute top-0 right-0 w-80 h-80 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />
          <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-2">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs uppercase tracking-wider font-extrabold text-amber-300 bg-amber-950/80 border border-amber-500/50 px-3 py-1 rounded-full flex items-center gap-1.5 shadow-xs">
                  <Clock className="w-3.5 h-3.5 text-amber-300 animate-spin" />
                  <span>Payment Verification In Progress</span>
                </span>
                <span className="text-xs font-semibold text-slate-300">
                  Ref:{' '}
                  <strong className="font-mono text-amber-200">
                    {formatTransactionRefDisplay(pendingDbSub?.payment_reference ?? lastPayment?.paymentRef)}
                  </strong>
                </span>
              </div>

              <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight">
                {activePlanName}
              </h2>

              <p className="text-xs sm:text-sm text-amber-100/90 max-w-xl leading-relaxed">
                Your payment slip and transaction proof have been submitted to {brandName} Billing. The {brandName} verification team is confirming your deposit. Your listings and quota will unlock immediately upon confirmation.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              {lastPayment?.slipUrl && (
                <button
                  type="button"
                  onClick={() => setSelectedSlipModal(lastPayment.slipUrl!)}
                  className="h-10 px-4 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/20 text-xs font-bold transition flex items-center gap-2 cursor-pointer active:scale-95"
                >
                  <Eye className="w-4 h-4 text-amber-300" />
                  <span>View Uploaded Slip</span>
                </button>
              )}
              <button
                type="button"
                onClick={openPaymentModal}
                className="h-10 px-4 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold transition flex items-center gap-2 shadow-md cursor-pointer active:scale-95"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Update Payment / Slip</span>
              </button>
            </div>
          </div>
        </div>
      ) : isFailedPayment ? (
        <div className="bg-slate-900 bg-gradient-to-br from-rose-950 via-slate-900 to-rose-950 text-white rounded-3xl p-5 sm:p-7 shadow-lg border border-rose-600/40 relative overflow-hidden">
          <div className="absolute top-0 right-0 w-80 h-80 bg-rose-500/10 rounded-full blur-3xl pointer-events-none" />
          <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-2">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs uppercase tracking-wider font-extrabold text-rose-300 bg-rose-950/80 border border-rose-500/50 px-3 py-1 rounded-full flex items-center gap-1.5 shadow-xs">
                  <XCircle className="w-3.5 h-3.5 text-rose-400" />
                  <span>Payment Verification Failed</span>
                </span>
                <span className="text-xs font-semibold text-rose-200">
                  Reason: {lastPayment?.rejectionReason || 'Deposit not credited / Invalid slip'}
                </span>
              </div>

              <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight">
                Subscription Unverified
              </h2>

              <p className="text-xs sm:text-sm text-slate-300 max-w-xl leading-relaxed">
                The previous payment attempt was marked unverified. Please upload a clear bank receipt or send payment via Raast / Meezan / JazzCash to activate your vehicle quota.
              </p>
            </div>

            <button
              type="button"
              onClick={openPaymentModal}
              className="h-10 px-5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold transition flex items-center gap-2 shadow-md cursor-pointer active:scale-95 shrink-0"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Pay Again / Submit Proof</span>
            </button>
          </div>
        </div>
      ) : isLoadingSubs && dbSubs.length === 0 ? (
        <div className="bg-slate-900 rounded-3xl p-6 sm:p-7 border border-slate-700/60 animate-pulse space-y-5">
          <div className="flex items-center justify-between gap-4">
            <div className="space-y-2.5">
              <div className="h-5 w-36 bg-slate-800 rounded-full" />
              <div className="h-7 w-64 bg-slate-800 rounded-xl" />
              <div className="h-3 w-80 bg-slate-800 rounded" />
            </div>
            <div className="h-10 w-36 bg-slate-800 rounded-xl shrink-0" />
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-slate-800">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="h-16 bg-slate-800/80 rounded-2xl" />
            ))}
          </div>
        </div>
      ) : !isSubscriptionActive ? (
        <div className="bg-slate-900 bg-gradient-to-br from-slate-900 via-slate-900 to-amber-950 text-white rounded-2xl sm:rounded-3xl p-5 sm:p-6 shadow-lg border border-amber-500/35 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[11px] uppercase tracking-wider font-extrabold text-amber-300 bg-amber-500/15 border border-amber-400/40 px-2.5 py-0.5 rounded-full inline-flex items-center gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5 text-amber-300" />
                  <span>{isPausedOrExpired ? 'Subscription Expired / Paused' : 'No Active Subscription Pass'}</span>
                </span>
                <span className="text-xs font-semibold text-slate-300">
                  Account: <strong className="text-white">{businessName || currentUser?.name || 'Partner'}</strong>
                </span>
              </div>
              <h2 className="text-lg sm:text-xl font-black text-white">
                Activate Your {roleTitle} Pass
              </h2>
              <p className="text-xs text-slate-300 max-w-xl leading-relaxed">
                Choose a subscription package to publish your listings LIVE on the public marketplace, unlock your Encrypted Public Showroom Link, and start receiving direct customer WhatsApp &amp; booking calls.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={openPaymentModal}
                className={`h-10 px-4 rounded-xl text-xs font-extrabold transition flex items-center gap-1.5 shadow-md cursor-pointer ${primaryBtnClass}`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Choose Package &amp; Activate</span>
              </button>
              <button
                type="button"
                onClick={() => setShowPlansSection(!showPlansSection)}
                className="h-10 px-3.5 rounded-xl bg-white/10 hover:bg-white/15 text-white border border-white/20 text-xs font-bold transition cursor-pointer"
              >
                {showPlansSection ? 'Hide Packages' : 'Compare Packages'}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 pt-3 border-t border-white/10 text-xs">
            <div className="p-2.5 rounded-xl bg-white/5 border border-white/10">
              <span className="text-[10px] text-slate-400 block">Current Status</span>
              <span className="font-black text-amber-300 mt-0.5 block">Pass Required</span>
            </div>
            <div className="p-2.5 rounded-xl bg-white/5 border border-white/10">
              <span className="text-[10px] text-slate-400 block">Live Quota</span>
              <span className="font-black text-white mt-0.5 block">0 Live Listings</span>
            </div>
            <div className="p-2.5 rounded-xl bg-white/5 border border-white/10 col-span-2 sm:col-span-1">
              <span className="text-[10px] text-slate-400 block">Public Showroom</span>
              <span className="font-bold text-slate-300 mt-0.5 block">Unlocks Automatically on Approval</span>
            </div>
          </div>
        </div>
      ) : (
        <div className={`bg-slate-900 bg-gradient-to-br ${theme.heroGradient} text-white rounded-3xl p-5 sm:p-7 shadow-lg border ${theme.navBorder} relative overflow-hidden`}>
          <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-2">
              <div className="flex items-center gap-2 flex-wrap">
                <span className={`text-xs uppercase tracking-wider font-extrabold ${theme.darkAccentText} bg-white/10 border border-white/20 px-2.5 py-0.5 rounded-full flex items-center gap-1.5`}>
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  Active Subscription
                </span>
                <span className="text-xs font-semibold text-slate-400">
                  Billing Account: <strong className="text-white">{businessName || currentUser?.name || 'Verified Partner'}</strong>
                </span>
              </div>

              <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight">
                {activePlanName}
              </h2>

              <p className="text-xs sm:text-sm text-slate-300 max-w-xl leading-relaxed">
                Your listings and search placements are fully active across Pakistan. Invoices, automatic renewal dates, and payment history are tracked here.
              </p>
            </div>

            {/* Quick Action Buttons */}
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={openPaymentModal}
                className={`h-10 px-4 rounded-xl text-xs font-bold transition flex items-center gap-2 shadow-md cursor-pointer active:scale-95 ${primaryBtnClass}`}
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Renew / Pay Plan</span>
              </button>

              <button
                type="button"
                onClick={() => setShowPlansSection(!showPlansSection)}
                className="h-10 px-4 rounded-xl bg-white/10 hover:bg-white/15 text-white border border-white/20 text-xs font-bold transition flex items-center gap-2 cursor-pointer active:scale-95"
              >
                <ArrowUpRight className={`w-3.5 h-3.5 ${theme.darkAccentText}`} />
                <span>{showPlansSection ? 'Hide Plans' : 'Change / Upgrade Plan'}</span>
              </button>
            </div>
          </div>

          {/* 4 Metrics Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6 pt-6 border-t border-slate-700/80">
            <div className="bg-white/5 rounded-2xl p-3 border border-white/10">
              <span className="text-[11px] text-slate-400 block font-medium">{billingLabel}</span>
              {currentUser?.subscription?.isFreePromo || lastPayment?.isFreePromo || (lastPayment && lastPayment.amountPaid === 0) ? (
                <div>
                  <div className="flex items-baseline gap-1.5 mt-0.5">
                    <span className="text-base sm:text-lg font-black text-emerald-400">Rs. 0</span>
                    <span className="text-xs line-through text-slate-400">
                      Rs. {(currentUser?.subscription?.originalAmount || lastPayment?.originalAmount || (role === 'DRIVER' ? 7000 : 12000)).toLocaleString()}
                    </span>
                  </div>
                  <span className="text-[10px] text-emerald-300 font-bold block">100% Promo Discount Applied</span>
                </div>
              ) : (
                <div>
                  <span className={`text-base sm:text-lg font-black ${theme.darkAccentText} block mt-0.5`}>
                    {(() => {
                      const activeDb = dbSubs.find((s: any) => s.status === 'ACTIVE');
                      const isTrialLocal =
                        currentUser?.subscription?.promoCodeApplied === '7_DAYS_TRIAL' ||
                        currentUser?.subscription?.paymentRef === 'TRIAL-ACTIVATION-FREE' ||
                        currentUser?.subscription?.nowPrice === 0;
                      const amt = isTrialLocal && !activeDb
                        ? 0
                        : activeDb !== undefined
                        ? Number(activeDb.amount_paid_pkr ?? activeDb.price_pkr ?? 0)
                        : (lastPayment?.amountPaid ?? currentUser?.subscription?.amountPaid ?? 0);
                      return `Rs. ${amt.toLocaleString()}`;
                    })()}
                  </span>
                  <span className="text-[10px] text-slate-400 block">
                    {(() => {
                      const activeDb = dbSubs.find((s: any) => s.status === 'ACTIVE');
                      const isTrial =
                        activeDb?.promo_code === 'FREE_TRIAL_7D' ||
                        Number(activeDb?.amount_paid_pkr ?? -1) === 0 ||
                        currentUser?.subscription?.promoCodeApplied === '7_DAYS_TRIAL';
                      return isTrial ? 'Free Trial (No Charge)' : cycleLabel;
                    })()}
                  </span>
                </div>
              )}
            </div>

            <div className="bg-white/5 rounded-2xl p-3 border border-white/10">
              <span className="text-[11px] text-slate-400 block font-medium">Expires On</span>
              <span className="text-base sm:text-lg font-black text-amber-300 block mt-0.5">
                {nextRenewalDate}
              </span>
            </div>

            <div className="bg-white/5 rounded-2xl p-3 border border-white/10">
              <span className="text-[11px] text-slate-400 block font-medium">Fleet Quota Status</span>
              <span className="text-base sm:text-lg font-black text-white block mt-0.5">
                {quotaDisplay}
              </span>
              <span className={`text-[10px] ${theme.darkAccentText} font-semibold block`}>Unlimited WhatsApp Clicks</span>
            </div>

            <div className="bg-white/5 rounded-2xl p-3 border border-white/10">
              <span className="text-[11px] text-slate-400 block font-medium">Payment Channel</span>
              <span className="text-base sm:text-lg font-black text-white block mt-0.5 truncate">
                {(() => {
                  const activeDb = dbSubs.find((s: any) => s.status === 'ACTIVE');
                  const isTrial =
                    activeDb?.promo_code === 'FREE_TRIAL_7D' ||
                    Number(activeDb?.amount_paid_pkr ?? -1) === 0 ||
                    currentUser?.subscription?.promoCodeApplied === '7_DAYS_TRIAL' ||
                    currentUser?.subscription?.paymentRef === 'TRIAL-ACTIVATION-FREE';
                  if (isTrial) return 'None (Free Trial)';
                  if (currentUser?.subscription?.isFreePromo) return '100% Promo Waiver';
                  return activeDb?.payment_mode || lastPayment?.paymentMode || 'None';
                })()}
              </span>
              <span className="text-[10px] text-slate-400 block truncate">
                Ref:{' '}
                {(() => {
                  const activeRef =
                    dbSubs.find((s: any) => s.status === 'ACTIVE')?.payment_reference ||
                    currentUser?.subscription?.paymentRef ||
                    lastPayment?.paymentRef;
                  return formatTransactionRefDisplay(activeRef);
                })()}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* 2. Pending Renewal / Paused Status Notice Card */}
      {isPausedOrExpired ? (
        <div className="bg-rose-50 border-2 border-rose-300 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-rose-600 text-white flex items-center justify-center text-lg font-black shrink-0 mt-0.5">
              ⏸️
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-heading font-extrabold text-sm sm:text-base text-rose-950">
                  Subscription Paused / Validity Expired
                </h3>
                <span className="px-2 py-0.5 rounded text-[10px] font-black bg-rose-600 text-white">
                  Listings Paused
                </span>
              </div>
              <p className="text-xs text-rose-800/90 mt-0.5">
                Your listings are currently paused and hidden from customer marketplace searches. Submit your renewal payment or select a subscription pass to immediately reactivate your listings up to your quota limit.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={openPaymentModal}
            className="px-5 py-2.5 bg-rose-700 hover:bg-rose-800 text-white rounded-xl text-xs font-bold transition shadow-xs self-start sm:self-auto shrink-0 cursor-pointer flex items-center gap-2"
          >
            <span>⚡ Renew & Reactivate Listings</span>
          </button>
        </div>
      ) : isSubscriptionActive ? (
        (() => {
          const activeDbRow = dbSubs.find(
            (s: any) => s.status === 'ACTIVE' && (!s.expires_at || new Date(s.expires_at).getTime() > Date.now())
          );
          const rawExpiry = activeDbRow?.expires_at || currentUser?.subscription?.validUntil || null;
          const daysRemaining = rawExpiry
            ? Math.max(0, Math.ceil((new Date(rawExpiry).getTime() - Date.now()) / 86_400_000))
            : null;
          const hasQueuedPendingRenewal = dbSubs.some(
            (s: any) =>
              s.status === 'PENDING_APPROVAL' &&
              String(s.purchase_type || 'SUBSCRIPTION') !== 'FEATURED_ADDON'
          );
          const isExpiringSoon = daysRemaining !== null && daysRemaining <= 5;

          return (
            <div
              className={`rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border ${
                isExpiringSoon
                  ? 'bg-amber-50/90 border-amber-300'
                  : `${theme.softBg} ${theme.softBorder}`
              }`}
            >
              <div className="flex items-start gap-3">
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                    isExpiringSoon ? 'bg-amber-100 border border-amber-300 text-amber-800' : theme.iconBox
                  }`}
                >
                  <Sparkles className="w-4.5 h-4.5" />
                </div>
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3
                      className={`font-heading font-extrabold text-sm sm:text-base ${
                        isExpiringSoon ? 'text-amber-950' : 'text-slate-900'
                      }`}
                    >
                      {hasQueuedPendingRenewal
                        ? `Advance Renewal Submitted · Active Pass Valid Until ${nextRenewalDate}`
                        : isExpiringSoon
                        ? `Pass Expiring in ${daysRemaining} ${daysRemaining === 1 ? 'Day' : 'Days'} (${nextRenewalDate}) — Extend Early to Stay Live`
                        : `Stay 100% Hassle-Free · Pass Active Until ${nextRenewalDate}${
                            daysRemaining !== null ? ` (${daysRemaining} days left)` : ''
                          }`}
                    </h3>
                    {!hasQueuedPendingRenewal && !isExpiringSoon && (
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${theme.badgePill}`}>
                        Zero-Downtime Stacking
                      </span>
                    )}
                  </div>
                  <p
                    className={`text-xs leading-relaxed ${
                      isExpiringSoon ? 'text-amber-900/90' : 'text-slate-600'
                    }`}
                  >
                    {hasQueuedPendingRenewal
                      ? `Your live listings & Digital Showroom remain 100% online with zero interruption while your next package is verified — extra days stack automatically after ${nextRenewalDate}.`
                      : `Want uninterrupted leads & showroom visibility without last-minute rush? Book your next subscription cycle anytime — extra days add right on top of ${nextRenewalDate}, so you never lose a single day.`}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={openPaymentModal}
                className={`px-4 py-2.5 rounded-xl text-xs font-extrabold transition shadow-xs self-start sm:self-auto shrink-0 cursor-pointer inline-flex items-center gap-1.5 ${
                  isExpiringSoon
                    ? 'bg-amber-700 hover:bg-amber-800 text-white'
                    : `${theme.btnBg} text-white`
                }`}
              >
                <span>
                  {hasQueuedPendingRenewal
                    ? 'View Queued Renewal'
                    : isExpiringSoon
                    ? 'Renew Early & Stay Live'
                    : 'Extend Pass Early →'}
                </span>
              </button>
            </div>
          );
        })()
      ) : null}

      {/* PENDING SUBSCRIPTION REQUESTS (EDIT / DELETE ONLY WHILE PENDING) */}
      {dbSubs.some((s: any) => s.status === 'PENDING_APPROVAL') && (
        <div className="bg-amber-50/60 rounded-2xl border border-amber-200 p-4 sm:p-5 space-y-3 shadow-2xs">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-heading font-extrabold text-sm sm:text-base text-amber-950">
              ⏳ Pending Subscription Requests (Editable until Reviewed)
            </h3>
            <a
              href="/subscription"
              className={`px-3 py-1.5 rounded-lg ${primaryBtnClass} text-xs font-bold`}
            >
              + New Subscription
            </a>
          </div>
          <div className="space-y-2">
            {dbSubs
              .filter((s: any) => s.status === 'PENDING_APPROVAL')
              .map((s: any) => (
                <div
                  key={s.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-xl border border-amber-200 bg-white"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-extrabold text-slate-900">
                        {s.catalog_plan_name || s.plan_name || 'Partner Plan'}
                      </span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-300">
                        PENDING_APPROVAL
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 mt-0.5 flex flex-wrap items-center gap-1.5">
                      <span>Ref:</span>
                      {isPendingTransactionRef(s.payment_reference) ? (
                        <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300 text-[10px] font-extrabold">
                          ⏳ Transaction ID Pending
                        </span>
                      ) : (
                        <span className="font-mono font-bold text-slate-900">{s.payment_reference}</span>
                      )}
                      <span>
                        · {s.payment_mode || 'Bank Transfer'} · PKR{' '}
                        {Number(s.amount_paid_pkr || s.price_pkr || 0).toLocaleString()}
                      </span>
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <a
                      href={`/subscription?editId=${encodeURIComponent(s.id)}`}
                      className="px-3 py-1.5 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-950 text-xs font-bold"
                    >
                      ✏️ Edit
                    </a>
                    <button
                      type="button"
                      disabled={dbSubBusyId === s.id}
                      onClick={() => handleDeleteDbSub(s.id)}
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

      {/* 3. Invoices & Billing History Section */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 shadow-2xs space-y-4">
        {/* Section Header & Filters */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div>
            <h3 className="font-heading font-extrabold text-base text-slate-900 flex items-center gap-2">
              <Receipt className={`w-4 h-4 ${theme.btnText}`} />
              <span>Invoices & Payment History</span>
            </h3>
            <p className="text-xs text-slate-500">
              Official tax-compliant receipts and transaction records for your accounting and business tax filings.
            </p>
          </div>

          {/* Search & Filter Pills */}
          <div className="flex items-center gap-2 flex-wrap">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input suppressHydrationWarning
                type="text"
                placeholder="Search by invoice # or ref..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className={`h-8 pl-8 pr-3 text-xs rounded-lg border border-slate-200 bg-slate-50 outline-none ${theme.ringFocus} focus:bg-white w-44 sm:w-48 transition`}
              />
            </div>

            <div className="flex items-center gap-1 p-0.5 rounded-lg bg-slate-100 border border-slate-200 text-xs font-bold flex-wrap">
              <button
                type="button"
                onClick={() => setFilterStatus('ALL')}
                className={`px-2 py-1 rounded-md transition cursor-pointer text-[11px] ${
                  filterStatus === 'ALL' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                All ({payments.length})
              </button>
              <button
                type="button"
                onClick={() => setFilterStatus('CONFIRMED')}
                className={`px-2 py-1 rounded-md transition cursor-pointer text-[11px] ${
                  filterStatus === 'CONFIRMED' ? 'bg-white text-emerald-700 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Paid ({payments.filter((p) => p.status === 'CONFIRMED').length})
              </button>
              <button
                type="button"
                onClick={() => setFilterStatus('PENDING')}
                className={`px-2 py-1 rounded-md transition cursor-pointer text-[11px] ${
                  filterStatus === 'PENDING' ? 'bg-white text-amber-700 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Pending ({payments.filter((p) => p.status === 'PENDING').length})
              </button>
              <button
                type="button"
                onClick={() => setFilterStatus('FAILED')}
                className={`px-2 py-1 rounded-md transition cursor-pointer text-[11px] ${
                  filterStatus === 'FAILED' ? 'bg-white text-rose-700 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Failed ({payments.filter((p) => p.status === 'FAILED').length})
              </button>
            </div>
          </div>
        </div>

        {/* ========================================================================= */}
        {/* MOBILE CARDS VIEW (Clean, uncropped app look - Visible on mobile only)     */}
        {/* ========================================================================= */}
        <div className="block md:hidden space-y-3">
          {filteredPayments.length === 0 ? (
            <div className="py-8 text-center text-slate-400 text-xs bg-slate-50 rounded-2xl border border-dashed border-slate-200">
              No billing records found matching your filters.
            </div>
          ) : (
            filteredPayments.map((p, idx) => {
              const invoiceNum = `INV-${new Date(p.date).getFullYear()}-${(idx + 101).toString().padStart(4, '0')}`;
              const formattedDate = new Date(p.date).toLocaleDateString('en-GB', {
                day: 'numeric',
                month: 'short',
                year: 'numeric',
              });

              return (
                <div
                  key={p.id}
                  className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs space-y-3 hover:border-slate-300 transition"
                >
                  {/* Top Bar: Invoice & Status */}
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-slate-900 bg-slate-100 px-2.5 py-0.5 rounded-md">
                      {invoiceNum}
                    </span>

                    {p.status === 'CONFIRMED' ? (
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300 flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                        <span>Paid</span>
                      </span>
                    ) : p.status === 'PENDING' ? (
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800 border border-amber-300 flex items-center gap-1 animate-pulse">
                        <Clock className="w-3 h-3 text-amber-600" />
                        <span>Pending Verification</span>
                      </span>
                    ) : (
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-100 text-rose-800 border border-rose-300 flex items-center gap-1">
                        <XCircle className="w-3 h-3 text-rose-600" />
                        <span>Failed</span>
                      </span>
                    )}
                  </div>

                  {/* Middle: Plan, Amount & Payment Mode */}
                  <div className="space-y-1">
                    <h4 className="font-bold text-sm text-slate-900 leading-snug">{p.planName}</h4>
                    <div className="flex items-center justify-between text-xs text-slate-500 pt-1">
                      <span>{formattedDate}</span>
                      {p.isFreePromo || p.amountPaid === 0 ? (
                        <div className="text-right">
                          <span className="text-[11px] line-through text-slate-400 mr-1.5">
                            Rs. {(p.originalAmount || 2500).toLocaleString()}
                          </span>
                          <span className="font-heading font-black text-sm text-emerald-700">Rs. 0</span>
                          <span className="block text-[10px] font-bold text-emerald-700">100% Discount Applied</span>
                        </div>
                      ) : (
                        <span className="font-heading font-black text-sm text-slate-900">
                          Rs. {p.amountPaid.toLocaleString()}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-slate-500 pt-0.5 gap-2">
                      <span className="font-medium text-slate-700">{p.paymentMode}</span>
                      {isPendingTransactionRef(p.paymentRef) ? (
                        <span className="px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[10px] font-bold shrink-0">
                          Transaction ID Pending
                        </span>
                      ) : (
                        <span className="font-mono text-[10px] text-slate-500 truncate max-w-[160px]">
                          Ref: {p.paymentRef}
                        </span>
                      )}
                    </div>

                    {p.rejectionReason && (
                      <div className="p-2 bg-rose-50 border border-rose-200 rounded-lg text-[11px] text-rose-800 font-medium mt-1">
                        ⚠️ Reason: {p.rejectionReason}
                      </div>
                    )}
                  </div>

                  {/* Bottom: Action Buttons */}
                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedInvoice(p)}
                        className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
                      >
                        <Receipt className={`w-3.5 h-3.5 ${theme.btnText}`} />
                        <span>View Invoice</span>
                      </button>

                      {p.slipUrl && (
                        <button
                          type="button"
                          onClick={() => setSelectedSlipModal(p.slipUrl!)}
                          className={`px-2.5 py-1.5 ${theme.badgePill} rounded-xl text-xs font-bold transition flex items-center gap-1 cursor-pointer`}
                          title="View Deposit Slip"
                        >
                          <ImageIcon className={`w-3.5 h-3.5 ${theme.btnText}`} />
                          <span>Slip</span>
                        </button>
                      )}
                    </div>

                    {p.status === 'FAILED' && (
                      <button
                        type="button"
                        onClick={openPaymentModal}
                        className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold transition shadow-xs flex items-center gap-1 cursor-pointer active:scale-95"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Pay Again</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* ========================================================================= */}
        {/* DESKTOP TABLE VIEW (Full widths, never truncated - Visible on md+ screens) */}
        {/* ========================================================================= */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[700px]">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-slate-500 font-bold uppercase tracking-wider text-[11px]">
                <th className="py-2.5 px-3 min-w-[120px]">Invoice #</th>
                <th className="py-2.5 px-3 min-w-[100px]">Date</th>
                <th className="py-2.5 px-3 min-w-[180px]">Plan Description</th>
                <th className="py-2.5 px-3 min-w-[150px]">Payment Mode</th>
                <th className="py-2.5 px-3 min-w-[100px]">Amount</th>
                <th className="py-2.5 px-3 min-w-[130px]">Status</th>
                <th className="py-2.5 px-3 text-right min-w-[100px]">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium">
              {filteredPayments.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-400">
                    No billing records found matching your filters.
                  </td>
                </tr>
              ) : (
                filteredPayments.map((p, idx) => {
                  const invoiceNum = `INV-${new Date(p.date).getFullYear()}-${(idx + 101).toString().padStart(4, '0')}`;
                  const formattedDate = new Date(p.date).toLocaleDateString('en-GB', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  });

                  return (
                    <tr
                      key={p.id}
                      className={`transition ${
                        p.status === 'FAILED'
                          ? 'bg-rose-50/70 hover:bg-rose-50'
                          : 'hover:bg-slate-50/80'
                      }`}
                    >
                      <td className="py-3 px-3 font-mono font-bold text-slate-900">
                        {invoiceNum}
                      </td>
                      <td className="py-3 px-3 text-slate-600 whitespace-nowrap">
                        {formattedDate}
                      </td>
                      <td className="py-3 px-3">
                        <span className="font-bold text-slate-900 block">{p.planName}</span>
                        <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                          {isPendingTransactionRef(p.paymentRef) ? (
                            <span className="px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[10px] font-bold">
                              ⏳ Transaction ID Pending
                            </span>
                          ) : (
                            <span className="text-[10px] text-slate-500 font-mono">Ref: {p.paymentRef}</span>
                          )}
                          {p.slipUrl && (
                            <button
                              type="button"
                              onClick={() => setSelectedSlipModal(p.slipUrl!)}
                              className={`text-[10px] ${theme.btnText} hover:underline font-bold flex items-center gap-0.5`}
                            >
                              <ImageIcon className="w-2.5 h-2.5" />
                              <span>Slip Attached</span>
                            </button>
                          )}
                        </div>
                        {p.status === 'FAILED' && p.notes && (
                          <span className="text-[11px] text-rose-700 font-semibold block mt-1">
                            Reason: {p.notes}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-slate-700 whitespace-nowrap font-medium">
                        {p.paymentMode}
                      </td>
                      <td className="py-3 px-3 font-heading font-extrabold text-slate-900 whitespace-nowrap">
                        Rs. {p.amountPaid.toLocaleString()}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        {p.status === 'CONFIRMED' ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 flex items-center gap-1 w-max border border-emerald-300">
                            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                            <span>Paid</span>
                          </span>
                        ) : p.status === 'PENDING' ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 flex items-center gap-1 w-max border border-amber-300 animate-pulse">
                            <Clock className="w-3 h-3 text-amber-600" />
                            <span>Pending Verification</span>
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800 flex items-center gap-1 w-max border border-rose-300">
                            <XCircle className="w-3 h-3 text-rose-600" />
                            <span>Rejected</span>
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
                          {p.status === 'FAILED' ? (
                            <button
                              type="button"
                              onClick={openPaymentModal}
                              className="px-2.5 py-1 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-bold transition flex items-center gap-1 cursor-pointer"
                            >
                              <RotateCcw className="w-3 h-3" />
                              <span>Pay Again</span>
                            </button>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => setSelectedInvoice(p)}
                                className={`p-1.5 text-slate-600 ${theme.hoverSoft} rounded-lg transition cursor-pointer`}
                                title="View Official Invoice"
                              >
                                <Eye className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setSelectedInvoice(p)}
                                className={`p-1.5 text-slate-600 ${theme.hoverSoft} rounded-lg transition cursor-pointer`}
                                title="Print / Download Receipt"
                              >
                                <Download className="w-4 h-4" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 4. Upgrade Plans Collapsible Section */}
      {showPlansSection && (
        <div className={`bg-white rounded-2xl border ${theme.softBorder} p-4 sm:p-6 shadow-sm space-y-4 animate-calm-in`}>
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div>
              <h3 className="font-heading font-extrabold text-base text-slate-900 flex items-center gap-2">
                <Sparkles className={`w-4 h-4 ${theme.btnText}`} />
                <span>Upgrade {roleTitle} Package &amp; Quota</span>
              </h3>
              <p className="text-xs text-slate-500">
                Choose a higher capacity package to publish more listings and boost your visibility.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowPlansSection(false)}
              className="text-xs font-bold text-slate-500 hover:text-slate-800"
            >
              Close
            </button>
          </div>

          <SubscriptionPricingSection
            role={pricingRole}
            roleTitle={roleTitle}
            initialPlanName={activePlanName}
            onPlanSubscribed={() => {
              refreshData();
              setShowPlansSection(false);
            }}
          />
        </div>
      )}

      {/* 5. Printable / Downloadable Official Invoice Modal (Fully responsive, clean print) */}
      {selectedInvoice && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="rido-app-sheet w-full sm:max-w-xl bg-white rounded-t-3xl sm:rounded-3xl border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[92dvh] sm:max-h-[88vh]">
            {/* Modal Actions Header */}
            <div className="p-3.5 sm:p-4 bg-slate-900 text-white flex items-center justify-between print:hidden shrink-0">
              <span className="text-xs font-bold font-mono">Invoice Preview &amp; Download</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className={`px-3 py-1.5 ${primaryBtnClass} rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer shadow-xs active:scale-95`}
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print / PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedInvoice(null)}
                  className="p-1.5 text-slate-400 hover:text-white rounded-lg transition cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Formal Invoice Document Area */}
            <div className={`p-5 sm:p-8 space-y-6 text-[#101828] overflow-y-auto flex-1 ${roleScrollClass}`}>
              {/* Invoice Head */}
              <div className="flex items-start justify-between border-b border-slate-200 pb-5 gap-3">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className={`w-7 h-7 rounded-lg ${theme.solidLogoBox} flex items-center justify-center font-extrabold text-sm`}>
                      R
                    </span>
                    <span className="font-heading font-black text-xl tracking-tight text-[#101828]">
                      GoRido
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 leading-tight">
                    GoRido Technologies (Pvt) Ltd<br />
                    NTN: 8920145-7 · SECP Reg: 0192847<br />
                    Islamabad / Lahore, Pakistan<br />
                    billing@rido.pk · +92 51 8847291
                  </p>
                </div>

                <div className="text-right shrink-0">
                  {selectedInvoice.status === 'CONFIRMED' ? (
                    <span className="px-2.5 py-1 rounded-full text-xs font-black bg-emerald-100 text-emerald-800 uppercase tracking-wider inline-block mb-1 border border-emerald-300">
                      ✓ PAID & CONFIRMED
                    </span>
                  ) : selectedInvoice.status === 'PENDING' ? (
                    <span className="px-2.5 py-1 rounded-full text-xs font-black bg-amber-100 text-amber-800 uppercase tracking-wider inline-block mb-1 border border-amber-300 animate-pulse">
                      ⏳ PENDING VERIFICATION
                    </span>
                  ) : (
                    <span className="px-2.5 py-1 rounded-full text-xs font-black bg-rose-100 text-rose-800 uppercase tracking-wider inline-block mb-1 border border-rose-300">
                      ✕ PAYMENT FAILED
                    </span>
                  )}
                  <h3 className="font-mono font-black text-base sm:text-lg text-slate-900">
                    INV-{new Date(selectedInvoice.date).getFullYear()}-1084
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Date: {new Date(selectedInvoice.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
                  </p>
                </div>
              </div>

              {/* Billed To / Account */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs bg-slate-50 p-4 rounded-xl border border-slate-200/80">
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400 block mb-0.5">Billed To (Partner)</span>
                  <strong className="text-sm text-slate-900 block">{selectedInvoice.businessName || selectedInvoice.userName}</strong>
                  <span className="text-slate-600 block">{selectedInvoice.phone}</span>
                  <span className="text-slate-500 block">Category: {roleTitle}</span>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400 block mb-0.5">Payment Details</span>
                  <span className="text-slate-700 block">Method: <strong className="text-slate-900">{selectedInvoice.paymentMode}</strong></span>
                  <span className="text-slate-700 block font-mono">
                    Ref ID:{' '}
                    {isPendingTransactionRef(selectedInvoice.paymentRef) ? (
                      <span className="font-sans font-bold text-amber-700">Transaction ID Pending</span>
                    ) : (
                      selectedInvoice.paymentRef
                    )}
                  </span>
                  <span className="text-slate-500 block">Processed by: {selectedInvoice.recordedBy}</span>
                  {selectedInvoice.slipUrl && (
                    <button
                      type="button"
                      onClick={() => setSelectedSlipModal(selectedInvoice.slipUrl!)}
                      className="mt-1 text-emerald-700 hover:underline font-bold flex items-center gap-1 text-[11px]"
                    >
                      <ImageIcon className="w-3 h-3" />
                      <span>View Attached Bank Slip</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Line Items */}
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 font-bold uppercase text-[10px]">
                    <th className="py-2 text-left">Item / Subscription Pass</th>
                    <th className="py-2 text-center">Cycle</th>
                    <th className="py-2 text-right">Amount (PKR)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium">
                  <tr>
                    <td className="py-3">
                      <strong className="text-slate-900 block">{selectedInvoice.planName}</strong>
                      <span className="text-[11px] text-slate-500">
                        Marketplace listing quota, dedicated direct WhatsApp booking links & verified partner status
                      </span>
                    </td>
                    <td className="py-3 text-center text-slate-600">30 Days</td>
                    <td className="py-3 text-right font-heading font-black text-slate-900">
                      {selectedInvoice.isFreePromo || selectedInvoice.amountPaid === 0 ? (
                        <div>
                          <span className="line-through text-slate-400 block text-[11px]">
                            Rs. {(selectedInvoice.originalAmount || 2500).toLocaleString()}
                          </span>
                          <span className="text-emerald-700 font-black">Rs. 0</span>
                        </div>
                      ) : (
                        `Rs. ${selectedInvoice.amountPaid.toLocaleString()}`
                      )}
                    </td>
                  </tr>
                </tbody>
                <tfoot>
                  <tr className="border-t border-slate-200">
                    <td colSpan={2} className="py-2.5 text-right font-bold text-slate-600">
                      Package Rate:
                    </td>
                    <td className="py-2.5 text-right font-mono font-bold text-slate-900">
                      Rs. {(selectedInvoice.originalAmount || selectedInvoice.amountPaid || 2500).toLocaleString()}
                    </td>
                  </tr>
                  {(selectedInvoice.isFreePromo || selectedInvoice.amountPaid === 0) && (
                    <tr className="bg-emerald-50/60">
                      <td colSpan={2} className="py-1.5 text-right font-bold text-emerald-800">
                        100% Promotional Discount / Admin Waiver:
                      </td>
                      <td className="py-1.5 text-right font-mono font-bold text-emerald-700">
                        -Rs. {(selectedInvoice.originalAmount || 2500).toLocaleString()}
                      </td>
                    </tr>
                  )}
                  <tr>
                    <td colSpan={2} className="py-1 text-right font-bold text-slate-600">Federal Excise / GST:</td>
                    <td className="py-1 text-right font-mono text-slate-500">Rs. 0 (Inclusive)</td>
                  </tr>
                  <tr className="border-t-2 border-slate-900">
                    <td colSpan={2} className="py-2.5 text-right font-black text-sm text-slate-900">Total Amount Paid:</td>
                    <td className="py-2.5 text-right font-heading font-black text-base text-emerald-700">
                      Rs. {selectedInvoice.amountPaid.toLocaleString()}
                    </td>
                  </tr>
                </tfoot>
              </table>

              {/* Stamp & Footer note */}
              <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-3 text-[11px] text-slate-400">
                <p>This is a computer-generated tax receipt issued by GoRido. No signature required.</p>
                <div className="border border-emerald-500 text-emerald-700 px-3 py-1 rounded font-mono font-bold text-[10px] tracking-wider uppercase">
                  {selectedInvoice.status === 'CONFIRMED' ? 'VERIFIED DEPOSIT' : 'SUBMITTED FOR VERIFICATION'}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 6. Attached Deposit Slip Fullscreen Modal */}
      {selectedSlipModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="rido-app-sheet relative sm:max-w-lg w-full bg-slate-900 rounded-t-3xl sm:rounded-3xl overflow-hidden border border-slate-700 shadow-2xl p-4 space-y-3">
            <div className="w-10 h-1.5 rounded-full bg-slate-700 mx-auto mb-1 sm:hidden" />
            <div className="flex items-center justify-between text-white pb-2 border-b border-slate-800">
              <span className="text-xs font-bold font-mono">Payment Proof Slip / Screenshot</span>
              <button
                type="button"
                onClick={() => setSelectedSlipModal(null)}
                className="p-1 text-slate-400 hover:text-white rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="max-h-[70vh] overflow-auto rido-scroll-dark flex items-center justify-center bg-black/40 rounded-2xl p-2">
              <img
                src={selectedSlipModal}
                alt="Payment slip screenshot"
                className="max-h-[65vh] w-auto object-contain rounded-lg"
              />
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedSlipModal(null)}
                className="px-4 py-1.5 bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold rounded-xl transition"
              >
                Close Preview
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 7. Renewal & Payment Submission Modal (Mandatory Slip Upload & Auto Ref Extraction) */}
      {showRenewModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className={`rido-app-sheet w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-3xl border border-slate-200 shadow-2xl p-5 sm:p-7 space-y-4 max-h-[92dvh] sm:max-h-[88vh] overflow-y-auto ${roleScrollClass}`}>
            <div className="w-10 h-1.5 rounded-full bg-slate-200 mx-auto -mt-2 mb-1 sm:hidden" />
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-heading font-black text-lg text-slate-900 flex items-center gap-2">
                  <CreditCard className={`w-5 h-5 ${theme.btnText}`} />
                  <span>Renew Subscription Pass</span>
                </h3>
                <p className="text-xs text-slate-500">
                  Upload transfer slip or enter transaction ID to submit for {brandName} verification.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowRenewModal(false)}
                className="p-1.5 text-slate-400 hover:text-slate-800 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {renewNotice && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-xl text-xs font-bold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{renewNotice}</span>
              </div>
            )}

            {/* Payment Channel Options */}
            <div className="space-y-2">
              <span className="text-xs font-bold text-slate-700 block">Select Payment Channel:</span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {[
                  { id: 'RAAST', label: 'Raast Pay', tag: 'Instant Transfer' },
                  { id: 'MEEZAN', label: 'Meezan Bank', tag: 'Direct Bank' },
                  { id: 'JAZZCASH', label: 'JazzCash', tag: 'Mobile Wallet' },
                  { id: 'EASYPAISA', label: 'EasyPaisa', tag: 'Mobile Wallet' },
                ].map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setPaymentChannel(item.id as any);
                      setTransactionRef('');
                    }}
                    className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
                      paymentChannel === item.id
                        ? theme.selectedCard
                        : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <span className="text-xs font-black block text-slate-900">{item.label}</span>
                    <span className="text-[10px] text-slate-500 block">{item.tag}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Account Details Box with 1-click Copy */}
            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl space-y-2 text-xs">
              {paymentChannel === 'RAAST' && (
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-[10px] font-bold text-slate-400 block uppercase">Raast ID / IBAN</span>
                    <strong className="text-slate-900 font-mono text-sm">PK45MEZN00129482019482</strong>
                    <span className="text-[10px] text-slate-500 block">Title: GoRido Technologies</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy('PK45MEZN00129482019482', 'raast')}
                    className="p-2 bg-white border border-slate-200 rounded-lg text-slate-600 hover:text-emerald-700 hover:border-emerald-300 transition"
                  >
                    {copiedAccount === 'raast' ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                  </button>
                </div>
              )}

              {paymentChannel === 'MEEZAN' && (
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-[10px] font-bold text-slate-400 block uppercase">Meezan Bank Account</span>
                    <strong className="text-slate-900 font-mono text-sm">0104-0108920194 (F-7 Branch)</strong>
                    <span className="text-[10px] text-slate-500 block">Title: GoRido Technologies (Pvt) Ltd</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy('01040108920194', 'meezan')}
                    className="p-2 bg-white border border-slate-200 rounded-lg text-slate-600 hover:text-emerald-700 hover:border-emerald-300 transition"
                  >
                    {copiedAccount === 'meezan' ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                  </button>
                </div>
              )}

              {paymentChannel === 'JAZZCASH' && (
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-[10px] font-bold text-slate-400 block uppercase">JazzCash Till / Mobile</span>
                    <strong className="text-slate-900 font-mono text-sm">0300-8472910</strong>
                    <span className="text-[10px] text-slate-500 block">Title: GoRido Corporate Merchant</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy('03008472910', 'jazz')}
                    className="p-2 bg-white border border-slate-200 rounded-lg text-slate-600 hover:text-emerald-700 hover:border-emerald-300 transition"
                  >
                    {copiedAccount === 'jazz' ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                  </button>
                </div>
              )}

              {paymentChannel === 'EASYPAISA' && (
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-[10px] font-bold text-slate-400 block uppercase">EasyPaisa Account</span>
                    <strong className="text-slate-900 font-mono text-sm">0345-9821045</strong>
                    <span className="text-[10px] text-slate-500 block">Title: GoRido Corporate</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy('03459821045', 'easy')}
                    className="p-2 bg-white border border-slate-200 rounded-lg text-slate-600 hover:text-emerald-700 hover:border-emerald-300 transition"
                  >
                    {copiedAccount === 'easy' ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                  </button>
                </div>
              )}
            </div>

            {/* Submission Form */}
            <form suppressHydrationWarning onSubmit={handleRenewSubmit} className="space-y-4">
              {/* Mandatory Payment Slip Upload with Auto-Detect */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-800 flex items-center justify-between">
                  <span>Upload Payment Slip / Screenshot <span className="text-rose-500">*</span></span>
                  <span className="text-[10px] font-normal text-slate-400">All Images, iPhone HEIC &amp; PDF (Max 3MB)</span>
                </label>

                <input suppressHydrationWarning
                  type="file"
                  ref={fileInputRef}
                  onChange={handleSlipFileSelect}
                  accept="image/*"
                  className="hidden"
                />

                {slipPreview ? (
                  <div className="p-3 bg-emerald-50/70 border border-emerald-300 rounded-2xl flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={slipPreview}
                        alt="Slip thumbnail"
                        className="w-12 h-12 object-cover rounded-xl border border-emerald-400 shrink-0"
                      />
                      <div className="min-w-0">
                        <span className="text-xs font-bold text-emerald-950 block truncate">
                          {slipFileName || 'payment-slip.jpg'}
                        </span>
                        <span className="text-[10px] text-emerald-700 flex items-center gap-1 font-semibold">
                          <CheckCircle className="w-3 h-3 text-emerald-600" />
                          <span>Slip uploaded</span>
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="px-2.5 py-1 text-xs font-bold bg-white text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 transition"
                      >
                        Change
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSlipPreview(null);
                          setSlipFileName(null);
                        }}
                        className="p-1 text-slate-400 hover:text-rose-600 transition"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <div
                    onClick={() => fileInputRef.current?.click()}
                    className={`p-4 border-2 border-dashed border-slate-300 ${theme.hoverBorder} bg-slate-50 rounded-2xl flex flex-col items-center justify-center cursor-pointer transition text-center group`}
                  >
                    <div className={`w-10 h-10 rounded-full ${theme.iconBox} flex items-center justify-center mb-1.5 transition`}>
                      <Upload className="w-5 h-5" />
                    </div>
                    <span className="text-xs font-bold text-slate-800">
                      Tap to upload bank receipt / payment slip
                    </span>
                    <span className="text-[10px] text-slate-400 mt-0.5">
                      Screenshot of transfer from Meezan, Raast, JazzCash or EasyPaisa
                    </span>
                  </div>
                )}
              </div>

              {/* Transaction ID Input */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-bold text-slate-700">
                    Transaction Reference ID / TID <span className="text-slate-400 font-normal">(Optional if slip uploaded)</span>
                  </label>
                </div>

                <input suppressHydrationWarning
                  type="text"
                  placeholder="e.g. TID-982145 or RAAST-882910"
                  value={transactionRef}
                  onChange={(e) => setTransactionRef(e.target.value)}
                  className={`w-full h-11 px-3 border border-slate-200 rounded-xl text-xs font-mono font-bold bg-white outline-none ${theme.ringFocus} shadow-2xs`}
                />
                <span className="text-[10px] text-slate-400 block mt-1">
                  Enter the transaction reference from your bank or wallet receipt.
                </span>
              </div>

              {/* Notice regarding verification */}
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-[11px] text-amber-800 flex items-start gap-2">
                <Clock className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <span>
                  <strong>{brandName} Verification:</strong> Once submitted, status remains <strong>Pending Verification</strong> until the {brandName} billing team confirms the transfer. Quota activates immediately after approval.
                </span>
              </div>

              <div className="flex items-center justify-between pt-2">
                <span className="text-xs text-slate-500">
                  Fare: <strong className="text-slate-900 font-heading font-extrabold">Rs. 12,000</strong>
                </span>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className={`h-10 px-5 ${primaryBtnClass} rounded-xl text-xs font-bold transition shadow cursor-pointer active:scale-95 disabled:opacity-50`}
                >
                  {isSubmitting ? 'Submitting...' : 'Submit Payment for Verification'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
