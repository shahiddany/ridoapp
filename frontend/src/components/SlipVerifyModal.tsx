'use client';

import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  AlertCircle,
  Loader2,
  X,
  Save,
  Sparkles,
  Copy,
  Check,
  Search,
  ShieldCheck,
  ShieldAlert,
} from 'lucide-react';
import { formatPKR } from '@/lib/api';
import { formatTransactionRefDisplay, isPendingTransactionRef } from '@/lib/paymentSlipOcr';
import { readPaymentSlip } from '@/lib/slipOcrBrowser';

interface DuplicateMatchItem {
  matchedTid: string;
  subscriptionId: string;
  status: string;
  planName: string;
  amountPkr: number;
  paymentMode: string;
  partnerName: string;
  partnerPhone: string;
  createdAt: string;
}

interface SlipVerifyModalProps {
  slipUrl?: string | null;
  slipUrls?: string[];
  expectedAmountPkr: number;
  subscriptionId?: string;
  currentReference?: string | null;
  subscriptionStatus?: string;
  partnerName?: string;
  partnerPhone?: string;
  planName?: string;
  paymentMode?: string;
  showAutoApproveToggle?: boolean;
  autoApproveFutureListings?: boolean;
  onToggleAutoApproveFutureListings?: (checked: boolean) => void;
  onReferenceSaved?: (newReference: string, updatedSub?: any) => void;
  onApproveWithTid?: (subscriptionId: string, tidToSave: string) => Promise<void> | void;
  onRejectSubscription?: (subscriptionId: string, rejectReason: string) => Promise<void> | void;
  onClose: () => void;
}

export function SlipVerifyModal({
  slipUrl,
  slipUrls,
  expectedAmountPkr,
  subscriptionId,
  currentReference,
  subscriptionStatus,
  partnerName,
  partnerPhone,
  planName,
  paymentMode,
  showAutoApproveToggle = false,
  autoApproveFutureListings = false,
  onToggleAutoApproveFutureListings,
  onReferenceSaved,
  onApproveWithTid,
  onRejectSubscription,
  onClose,
}: SlipVerifyModalProps) {
  const allUrls = React.useMemo(() => {
    const raw = Array.isArray(slipUrls) && slipUrls.length > 0 ? slipUrls : slipUrl ? [slipUrl] : [];
    return Array.from(new Set(raw.filter(Boolean))) as string[];
  }, [slipUrl, slipUrls]);

  const initialCleanRef =
    currentReference && !isPendingTransactionRef(currentReference) ? String(currentReference).trim().toUpperCase() : '';

  const [activeIndex, setActiveIndex] = useState(0);
  const [tidInput, setTidInput] = useState<string>(initialCleanRef);
  const [fetchedReferences, setFetchedReferences] = useState<string[]>([]);
  const [isFetchingNumber, setIsFetchingNumber] = useState(false);
  const [fetchHint, setFetchHint] = useState<string | null>(null);

  const [dbCheckState, setDbCheckState] = useState<{
    status: 'idle' | 'checking' | 'unique' | 'duplicate' | 'error';
    checkedTid: string;
    matches: DuplicateMatchItem[];
    errorMsg?: string;
  }>({ status: 'idle', checkedTid: '', matches: [] });

  const [paymentConfirmedInBank, setPaymentConfirmedInBank] = useState(false);
  const [copiedTid, setCopiedTid] = useState(false);
  const [savingTid, setSavingTid] = useState(false);
  const [approvingNow, setApprovingNow] = useState(false);
  const [rejectingNow, setRejectingNow] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);

  const runDbDuplicateCheck = async (rawTid: string) => {
    const clean = rawTid.trim().toUpperCase();
    if (!clean || isPendingTransactionRef(clean) || clean.length < 4) {
      setDbCheckState({
        status: 'error',
        checkedTid: clean,
        matches: [],
        errorMsg: 'Enter at least 4 characters of the Transaction ID before checking the database.',
      });
      return;
    }

    setDbCheckState({ status: 'checking', checkedTid: clean, matches: [] });
    try {
      const qs = new URLSearchParams({ checkTid: clean });
      if (subscriptionId) qs.set('excludeSubId', subscriptionId);
      const res = await fetch(`/api/subscriptions?${qs.toString()}`, {
        cache: 'no-store',
        credentials: 'include',
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        setDbCheckState({
          status: 'error',
          checkedTid: clean,
          matches: [],
          errorMsg: data?.error || 'Could not check Transaction ID in database.',
        });
        return;
      }
      if (data.isDuplicate && Array.isArray(data.matches) && data.matches.length > 0) {
        setDbCheckState({
          status: 'duplicate',
          checkedTid: clean,
          matches: data.matches,
        });
      } else {
        setDbCheckState({
          status: 'unique',
          checkedTid: clean,
          matches: [],
        });
      }
    } catch {
      setDbCheckState({
        status: 'error',
        checkedTid: clean,
        matches: [],
        errorMsg: 'Network error while checking database for duplicate Transaction ID.',
      });
    }
  };

  useEffect(() => {
    const existing =
      currentReference && !isPendingTransactionRef(currentReference)
        ? String(currentReference).trim().toUpperCase()
        : '';
    setTidInput(existing);
    setActiveIndex(0);
    setFetchedReferences([]);
    setFetchHint(null);
    setPaymentConfirmedInBank(false);
    setRejectReason('');
    setFeedback(null);
    if (existing.length >= 4) {
      void runDbDuplicateCheck(existing);
    } else {
      setDbCheckState({ status: 'idle', checkedTid: '', matches: [] });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentReference, subscriptionId, slipUrl]);

  // If staff edits TID after checking, require re-check so a newly typed TID is never approved unchecked!
  const cleanTid = tidInput.trim().toUpperCase();
  const isDbCheckedAndUnique =
    cleanTid.length >= 4 &&
    dbCheckState.status === 'unique' &&
    dbCheckState.checkedTid === cleanTid;
  const isDuplicateBlocked =
    cleanTid.length >= 4 &&
    dbCheckState.status === 'duplicate' &&
    dbCheckState.checkedTid === cleanTid;

  const isFreeCheckout = Number(expectedAmountPkr || 0) <= 0;
  const canApproveNow =
    isFreeCheckout || (cleanTid.length >= 4 && isDbCheckedAndUnique && paymentConfirmedInBank);

  const handleFetchTidFromSlip = async () => {
    if (allUrls.length === 0) return;
    setIsFetchingNumber(true);
    setFetchHint(null);
    setFeedback(null);
    try {
      const results = await Promise.all(
        allUrls.map((u) =>
          readPaymentSlip(u, { staffOverride: true, skipBrowserFallback: false })
            .then((r) => (r.reference ? r.reference.trim().toUpperCase() : ''))
            .catch(() => '')
        )
      );
      const uniqueRefs = Array.from(new Set(results.filter(Boolean)));
      setFetchedReferences(uniqueRefs);
      if (uniqueRefs.length > 0) {
        const joined = uniqueRefs.join(' + ');
        setTidInput(joined);
        setFetchHint(`Fetched Transaction ID: ${joined}`);
        await runDbDuplicateCheck(joined);
      } else {
        setFetchHint('Could not read number clearly from screenshot — please type the Transaction ID visually from the slip above.');
      }
    } catch {
      setFetchHint('Could not scan image — please type the Transaction ID visually from the slip above.');
    } finally {
      setIsFetchingNumber(false);
    }
  };

  const handleCopyTid = async () => {
    if (!cleanTid) return;
    try {
      await navigator.clipboard.writeText(cleanTid);
      setCopiedTid(true);
      setTimeout(() => setCopiedTid(false), 2000);
    } catch {}
  };

  const handleSaveTidOnly = async () => {
    if (!subscriptionId) return;
    if (cleanTid.length < 4) {
      setFeedback({ type: 'err', msg: 'Please enter a valid Transaction ID (minimum 4 characters).' });
      return;
    }
    setSavingTid(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/subscriptions', {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: subscriptionId,
          action: 'UPDATE_TID',
          paymentReference: cleanTid,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        setFeedback({ type: 'err', msg: data?.error || 'Failed to save Transaction ID.' });
      } else {
        setFeedback({ type: 'ok', msg: `Saved Transaction ID "${cleanTid}" to database.` });
        onReferenceSaved?.(cleanTid, data.subscription);
        await runDbDuplicateCheck(cleanTid);
      }
    } catch {
      setFeedback({ type: 'err', msg: 'Network error while saving Transaction ID.' });
    } finally {
      setSavingTid(false);
    }
  };

  const isCurrentlyPendingTid = isPendingTransactionRef(currentReference);
  const currentShownUrl = allUrls[activeIndex] || null;
  const isPendingApprovalStatus =
    subscriptionStatus === 'PENDING_APPROVAL' || subscriptionStatus === 'PENDING' || !subscriptionStatus;

  return (
    <div
      className="fixed inset-0 z-[10002] bg-slate-950/80 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="rido-app-sheet relative sm:max-w-xl w-full bg-white rounded-t-3xl sm:rounded-3xl border border-[#E4E7EC] shadow-2xl p-5 space-y-3.5 max-h-[92dvh] overflow-y-auto rido-scroll-emerald text-[#101828]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1.5 rounded-full bg-slate-200 mx-auto -mt-2 mb-1 sm:hidden" />

        {/* Header */}
        <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-[#F0F2F4]">
          <div>
            <span className="text-sm font-extrabold block text-[#101828]">
              Payment Verification &amp; Duplicate Fraud Check
            </span>
            <span className="text-[11px] text-[#667085] block">
              {partnerName ? `${partnerName}${partnerPhone ? ` (${partnerPhone})` : ''} · ` : ''}
              Customer Entered Ref:{' '}
              <strong className={isCurrentlyPendingTid ? 'text-amber-700' : 'font-mono text-[#101828]'}>
                {isCurrentlyPendingTid ? 'Not Entered by Partner (TID Pending)' : formatTransactionRefDisplay(currentReference)}
              </strong>
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-[#667085] hover:text-[#101828] rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Package & Expected Amount Summary */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
          <div className="p-2.5 rounded-xl border border-[#EEF0F2] bg-slate-50/80">
            <span className="block text-[10px] text-[#667085]">Expected Amount</span>
            <span className="font-extrabold text-[#0B6B4F] font-mono text-sm">
              PKR {formatPKR(expectedAmountPkr)}
            </span>
          </div>
          <div className="p-2.5 rounded-xl border border-[#EEF0F2] bg-slate-50/80">
            <span className="block text-[10px] text-[#667085]">Package</span>
            <span className="font-bold text-[#101828] truncate block">{planName || 'Subscription Pass'}</span>
          </div>
          <div className="p-2.5 rounded-xl border border-[#EEF0F2] bg-slate-50/80 col-span-2 sm:col-span-1">
            <span className="block text-[10px] text-[#667085]">Transfer Channel</span>
            <span className="font-bold text-[#101828] truncate block">{paymentMode || 'Bank / Wallet Transfer'}</span>
          </div>
        </div>

        {/* Multi-Slip Switcher + Slip Preview */}
        {allUrls.length > 0 ? (
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-1.5 flex-wrap">
                {allUrls.length > 1 ? (
                  allUrls.map((u, idx) => (
                    <button
                      key={u}
                      type="button"
                      onClick={() => setActiveIndex(idx)}
                      className={`px-2.5 py-1 rounded-xl text-[11px] font-extrabold border transition cursor-pointer ${
                        idx === activeIndex
                          ? 'bg-[#0B6B4F] text-white border-[#0B6B4F]'
                          : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200'
                      }`}
                    >
                      Slip #{idx + 1}
                    </button>
                  ))
                ) : (
                  <span className="text-xs font-bold text-slate-700">Uploaded Payment Receipt</span>
                )}
              </div>

              {/* Staff-Only Fetch Transaction ID From Slip Tool */}
              <button
                type="button"
                disabled={isFetchingNumber}
                onClick={handleFetchTidFromSlip}
                className="px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-900 border border-indigo-200 text-[11px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {isFetchingNumber ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Fetching Number from Slip...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
                    <span>Fetch Transaction ID from Slip</span>
                  </>
                )}
              </button>
            </div>

            {currentShownUrl && (
              <div className="flex items-center justify-center bg-slate-950 rounded-2xl p-2 max-h-[40vh] overflow-auto">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={currentShownUrl}
                  alt="Payment slip"
                  loading="lazy"
                  className="max-h-[37vh] w-auto object-contain rounded-lg"
                />
              </div>
            )}

            {fetchHint && (
              <div className="p-2.5 rounded-xl bg-indigo-50/80 border border-indigo-200 text-[11px] font-semibold text-indigo-950 flex items-center justify-between gap-2 flex-wrap">
                <span>{fetchHint}</span>
                {fetchedReferences.length > 0 && cleanTid !== fetchedReferences.join(' + ') && (
                  <button
                    type="button"
                    onClick={() => {
                      const val = fetchedReferences.join(' + ');
                      setTidInput(val);
                      void runDbDuplicateCheck(val);
                    }}
                    className="px-2 py-0.5 rounded-lg bg-white border border-indigo-300 text-indigo-900 font-bold cursor-pointer"
                  >
                    Use Fetched TID
                  </button>
                )}
              </div>
            )}
          </div>
        ) : (
          <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-900 font-semibold">
            No receipt screenshot attached — partner submitted Transaction ID directly. Copy &amp; verify it in your receiving bank/wallet statement and check the database below.
          </div>
        )}

        {/* Mandatory Transaction ID + Copy + Check Database Duplicate */}
        {subscriptionId && (
          <div className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50 space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <label className="text-xs font-extrabold text-[#101828]">
                1. Mandatory Bank / Wallet Transaction ID <span className="text-rose-600">*</span>
              </label>
              {isCurrentlyPendingTid && (
                <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300 text-[10px] font-extrabold">
                  Partner Left Blank — Staff Entry Required
                </span>
              )}
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <input suppressHydrationWarning
                type="text"
                value={tidInput}
                onChange={(e) => {
                  setTidInput(e.target.value);
                  setPaymentConfirmedInBank(false);
                }}
                placeholder="Enter or fetch Transaction ID / Raast Ref #"
                className="flex-1 h-10 px-3 rounded-xl border border-slate-300 bg-white text-xs font-mono font-bold text-[#101828] uppercase outline-none focus:border-[#0B6B4F]"
              />
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  disabled={!cleanTid}
                  onClick={handleCopyTid}
                  title="Copy Transaction ID to verify in your bank/wallet app"
                  className="h-10 px-3 rounded-xl bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
                >
                  {copiedTid ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy TID</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  disabled={!cleanTid || dbCheckState.status === 'checking'}
                  onClick={() => void runDbDuplicateCheck(tidInput)}
                  className="h-10 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
                >
                  {dbCheckState.status === 'checking' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Search className="w-3.5 h-3.5" />
                  )}
                  <span>Check DB</span>
                </button>

                <button
                  type="button"
                  disabled={savingTid || !cleanTid || isDuplicateBlocked}
                  onClick={handleSaveTidOnly}
                  title="Save Transaction ID without approving yet"
                  className="h-10 px-3 rounded-xl bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{savingTid ? '...' : 'Save'}</span>
                </button>
              </div>
            </div>

            {/* Database Duplicate Check Result Banner */}
            {dbCheckState.status === 'unique' && dbCheckState.checkedTid === cleanTid && (
              <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-300 text-xs text-emerald-950 flex items-start gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <strong className="block font-extrabold">
                    ✓ Unique Transaction ID Verified in Database
                  </strong>
                  <span className="text-[11px] text-emerald-800">
                    No previous subscription or payment record exists with <code className="font-mono font-bold">{cleanTid}</code>.
                  </span>
                </div>
              </div>
            )}

            {dbCheckState.status === 'duplicate' && dbCheckState.checkedTid === cleanTid && (
              <div className="p-3 rounded-xl bg-rose-50 border-2 border-rose-400 text-xs text-rose-950 space-y-1.5">
                <div className="flex items-start gap-2">
                  <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <div>
                    <strong className="block font-extrabold text-rose-900">
                      🚨 DUPLICATE / FRAUD ALERT — Transaction ID Already Used!
                    </strong>
                    <span className="text-[11px] text-rose-800">
                      This Transaction ID is already recorded in the database. Approval is locked to prevent double-use fraud:
                    </span>
                  </div>
                </div>
                <div className="space-y-1 pl-6">
                  {dbCheckState.matches.map((m) => (
                    <div
                      key={m.subscriptionId}
                      className="p-2 rounded-lg bg-white border border-rose-200 text-[11px] text-slate-800"
                    >
                      <strong>{m.partnerName}</strong> ({m.partnerPhone}) · {m.planName} · PKR{' '}
                      {formatPKR(m.amountPkr)} · <span className="font-bold">{m.status}</span> ·{' '}
                      {new Date(m.createdAt).toLocaleDateString('en-GB', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {dbCheckState.status === 'error' && dbCheckState.errorMsg && (
              <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-300 text-xs font-bold text-amber-900 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                <span>{dbCheckState.errorMsg}</span>
              </div>
            )}

            {cleanTid.length >= 4 && dbCheckState.checkedTid !== cleanTid && dbCheckState.status !== 'checking' && (
              <div className="p-2 rounded-xl bg-amber-50 border border-amber-200 text-[11px] font-semibold text-amber-900">
                Click <strong>Check DB</strong> to verify that <code className="font-mono font-bold">{cleanTid}</code> has never been used before.
              </div>
            )}

            {/* Step 2: Mandatory Staff Bank Receipt Confirmation Gate before enabling Approve */}
            {isPendingApprovalStatus && onApproveWithTid && (
              <div className="pt-2 border-t border-slate-200 space-y-2.5">
                <label
                  className={`flex items-start gap-2.5 p-2.5 rounded-xl border text-xs cursor-pointer transition ${
                    !isDbCheckedAndUnique && !isFreeCheckout
                      ? 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
                      : paymentConfirmedInBank
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-950 font-bold'
                      : 'bg-white border-slate-300 text-slate-800 font-semibold'
                  }`}
                >
                  <input suppressHydrationWarning
                    type="checkbox"
                    disabled={!isDbCheckedAndUnique && !isFreeCheckout}
                    checked={paymentConfirmedInBank}
                    onChange={(e) => setPaymentConfirmedInBank(e.target.checked)}
                    className="mt-0.5 rounded border-slate-400 accent-[#0B6B4F]"
                  />
                  <span>
                    2. I have checked Transaction ID{' '}
                    <strong className="font-mono">{cleanTid || '—'}</strong> in our receiving account &amp; confirmed{' '}
                    <strong>PKR {formatPKR(expectedAmountPkr)}</strong> is received.
                  </span>
                </label>

                {showAutoApproveToggle && onToggleAutoApproveFutureListings && (
                  <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer px-1">
                    <input suppressHydrationWarning
                      type="checkbox"
                      checked={autoApproveFutureListings}
                      onChange={(e) => onToggleAutoApproveFutureListings(e.target.checked)}
                      className="rounded border-slate-400 accent-[#0B6B4F]"
                    />
                    <span>Also auto-approve future listings for this verified partner</span>
                  </label>
                )}

                <button
                  type="button"
                  disabled={!canApproveNow || approvingNow || isDuplicateBlocked}
                  onClick={async () => {
                    if (!canApproveNow) return;
                    setApprovingNow(true);
                    setFeedback(null);
                    try {
                      await onApproveWithTid(subscriptionId, cleanTid);
                      onClose();
                    } catch (err: any) {
                      setFeedback({ type: 'err', msg: err?.message || 'Could not approve subscription.' });
                    } finally {
                      setApprovingNow(false);
                    }
                  }}
                  className="w-full h-11 rounded-xl bg-[#0B6B4F] hover:bg-[#08513C] text-white text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed shadow-xs transition"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>
                    {approvingNow
                      ? 'Approving & Activating...'
                      : !cleanTid && !isFreeCheckout
                      ? '🔒 Enter Transaction ID to Unlock Approval'
                      : !isDbCheckedAndUnique && !isFreeCheckout
                      ? '🔒 Click "Check DB" First to Unlock Approval'
                      : !paymentConfirmedInBank && !isFreeCheckout
                      ? '🔒 Tick Payment Verified Checkbox Above to Approve'
                      : `✓ Payment Verified — Save TID (${cleanTid}) & Approve`}
                  </span>
                </button>

                {onRejectSubscription && (
                  <div className="pt-2 border-t border-slate-200 flex flex-col sm:flex-row gap-2">
                    <input suppressHydrationWarning
                      type="text"
                      value={rejectReason}
                      onChange={(e) => setRejectReason(e.target.value)}
                      placeholder="Rejection reason (e.g. Fake / duplicate TID or payment not received)"
                      className="flex-1 h-9 px-3 rounded-xl border border-slate-300 bg-white text-xs text-slate-800 outline-none focus:border-rose-500"
                    />
                    <button
                      type="button"
                      disabled={rejectingNow}
                      onClick={async () => {
                        setRejectingNow(true);
                        try {
                          await onRejectSubscription(
                            subscriptionId,
                            rejectReason.trim() ||
                              (isDuplicateBlocked
                                ? `Duplicate Transaction ID (${cleanTid}) already used on another account.`
                                : 'Payment could not be verified in receiving account.')
                          );
                          onClose();
                        } finally {
                          setRejectingNow(false);
                        }
                      }}
                      className="h-9 px-3.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-extrabold cursor-pointer disabled:opacity-50 shrink-0"
                    >
                      {rejectingNow ? 'Rejecting...' : '✕ Reject Payment'}
                    </button>
                  </div>
                )}
              </div>
            )}

            {feedback && (
              <p
                className={`text-[11px] font-bold ${
                  feedback.type === 'ok' ? 'text-emerald-700' : 'text-rose-700'
                }`}
              >
                {feedback.type === 'ok' ? '✓ ' : '⚠️ '}
                {feedback.msg}
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
