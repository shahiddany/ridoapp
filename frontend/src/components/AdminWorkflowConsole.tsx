'use client';

import React, { useState, useEffect } from 'react';
import {
  Users,
  CreditCard,
  Car,
  AlertTriangle,
  Check,
  X,
  RefreshCw,
  ShieldCheck,
  Clock,
  FileText,
} from 'lucide-react';
import { formatPKR } from '@/lib/api';

type ConsoleTab = 'partners' | 'customers' | 'sub_queue' | 'listing_queue' | 'payment_due';
type PartnerFilter = 'ALL' | 'NEW' | 'PENDING_SUB' | 'ACTIVE_SUB' | 'PAYMENT_DUE' | 'SUSPENDED';

export function AdminWorkflowConsole() {
  const [tab, setTab] = useState<ConsoleTab>('sub_queue');
  const [partnerFilter, setPartnerFilter] = useState<PartnerFilter>('ALL');
  const [users, setUsers] = useState<any[]>([]);
  const [subscriptions, setSubscriptions] = useState<any[]>([]);
  const [listings, setListings] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);

  const flash = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 4000);
  };

  const loadData = async () => {
    setLoading(true);
    try {
      const [uRes, sRes, lRes] = await Promise.all([
        fetch('/api/admin/users', { cache: 'no-store', credentials: 'include' }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
        fetch('/api/subscriptions', { cache: 'no-store', credentials: 'include' }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
        fetch('/api/listings?includePaused=true', { cache: 'no-store', credentials: 'include' }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
      ]);
      if (uRes?.success && Array.isArray(uRes.users)) setUsers(uRes.users);
      if (sRes?.success && Array.isArray(sRes.subscriptions)) setSubscriptions(sRes.subscriptions);
      if (lRes?.success && Array.isArray(lRes.listings)) setListings(lRes.listings);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const customers = users.filter((u) => u.role === 'CUSTOMER');
  const partners = users.filter((u) => ['LISTER', 'DRIVER', 'PROVIDER'].includes(u.role));

  const filteredPartners = partners.filter((p) => {
    const sub = String(p.subscription_status || 'UNSUBSCRIBED').toUpperCase();
    if (partnerFilter === 'NEW') {
      const ageDays = (Date.now() - new Date(p.created_at).getTime()) / 86400000;
      return ageDays <= 7;
    }
    if (partnerFilter === 'PENDING_SUB') return sub === 'PENDING_APPROVAL';
    if (partnerFilter === 'ACTIVE_SUB') return sub === 'ACTIVE';
    if (partnerFilter === 'PAYMENT_DUE') return !['ACTIVE', 'PENDING_APPROVAL'].includes(sub);
    if (partnerFilter === 'SUSPENDED') return p.is_blocked || p.is_deactivated || sub === 'REJECTED';
    return true;
  });

  const pendingSubs = subscriptions.filter((s) => s.status === 'PENDING_APPROVAL');
  const pendingListings = listings.filter((l) =>
    ['PENDING_APPROVAL', 'SUSPICIOUS', 'CHANGES_REQUESTED'].includes(l.moderation_status || '')
  );
  const paymentDueListings = listings.filter(
    (l) => l.moderation_status === 'PENDING_PAYMENT' || (l.subscription_status && l.subscription_status !== 'ACTIVE')
  );

  const handleSubAction = async (subId: string, action: 'APPROVE' | 'REJECT') => {
    const res = await fetch('/api/subscriptions', {
      method: 'PATCH',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: subId,
        action,
        rejectionReason: action === 'REJECT' ? 'Payment proof could not be verified' : undefined,
      }),
    });
    if (res.ok) {
      flash(action === 'APPROVE' ? '✅ Subscription approved! Previously approved listings reactivated.' : '⚠️ Subscription payment rejected.');
      loadData();
    } else {
      flash('Failed to update subscription.');
    }
  };

  const handleListingAction = async (
    listingId: string,
    moderationStatus: 'APPROVED' | 'REJECTED' | 'CHANGES_REQUESTED'
  ) => {
    const res = await fetch(`/api/listings/${encodeURIComponent(listingId)}`, {
      method: 'PATCH',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ moderationStatus }),
    });
    if (res.ok) {
      flash(`✅ Listing updated to ${moderationStatus}.`);
      loadData();
    } else {
      flash('Failed to update listing.');
    }
  };

  const handlePartnerApprovalMode = async (userId: string, listingApprovalMode: 'GLOBAL' | 'MANUAL' | 'AUTO') => {
    const res = await fetch('/api/admin/users', {
      method: 'PATCH',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: userId, listingApprovalMode }),
    });
    if (res.ok) {
      flash(`✅ Partner approval mode set to ${listingApprovalMode}.`);
      loadData();
    }
  };

  return (
    <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-5 space-y-4 shadow-xl text-xs">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800">
        <div>
          <h3 className="font-heading font-extrabold text-base text-white flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span>Live Neon DB Workflow Queues &amp; User Separation</span>
          </h3>
          <p className="text-[11px] text-slate-400 mt-0.5">
            Separate Customers vs Partners, Subscription Approvals, Listing Moderation, and Payment Due queues.
          </p>
        </div>
        <button
          type="button"
          onClick={loadData}
          className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh DB</span>
        </button>
      </div>

      {notice && (
        <div className="p-3 rounded-xl bg-emerald-950/80 border border-emerald-700 text-emerald-200 font-bold">
          {notice}
        </div>
      )}

      {/* Queue Tabs */}
      <div className="flex flex-wrap gap-1.5">
        {[
          { id: 'sub_queue', label: `Subscription Approvals (${pendingSubs.length})`, icon: CreditCard },
          { id: 'listing_queue', label: `Listing Approvals (${pendingListings.length})`, icon: Car },
          { id: 'payment_due', label: `Payment Due Listings (${paymentDueListings.length})`, icon: AlertTriangle },
          { id: 'partners', label: `Partners (${partners.length})`, icon: Users },
          { id: 'customers', label: `Customers (${customers.length})`, icon: Users },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as ConsoleTab)}
              className={`px-3 py-2 rounded-xl font-bold flex items-center gap-1.5 transition cursor-pointer ${
                tab === t.id ? 'bg-[#0B6B4F] text-white' : 'bg-slate-950 text-slate-400 border border-slate-800 hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* 1. SUBSCRIPTION APPROVALS QUEUE */}
      {tab === 'sub_queue' && (
        <div className="space-y-2.5">
          {pendingSubs.length === 0 ? (
            <div className="p-6 text-center bg-slate-950/60 rounded-2xl border border-slate-800 text-slate-400">
              No pending subscription payment requests.
            </div>
          ) : (
            pendingSubs.map((s) => (
              <div key={s.id} className="p-4 rounded-2xl bg-slate-950 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-extrabold text-sm text-white">{s.full_name || 'Partner'}</span>
                    <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 font-bold text-[10px]">{s.role}</span>
                    <span className="px-2 py-0.5 rounded bg-amber-950 text-amber-300 border border-amber-800 font-bold text-[10px]">
                      PAYMENT PENDING
                    </span>
                  </div>
                  <p className="text-slate-300">
                    Plan: <strong>{s.catalog_plan_name || s.plan_name}</strong> · Payable: <strong className="text-emerald-400">PKR {formatPKR(Number(s.price_pkr || s.amount_paid_pkr || 0))}</strong> · Method: <strong>{s.payment_method || 'Bank/Wallet'}</strong> · Ref: <strong className="font-mono">{s.transaction_ref || 'N/A'}</strong>
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleSubAction(s.id, 'APPROVE')}
                    className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Approve</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSubAction(s.id, 'REJECT')}
                    className="px-3.5 py-2 rounded-xl bg-rose-950 hover:bg-rose-900 text-rose-300 border border-rose-800 font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>Reject</span>
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* 2. LISTING APPROVALS QUEUE */}
      {tab === 'listing_queue' && (
        <div className="space-y-2.5">
          {pendingListings.length === 0 ? (
            <div className="p-6 text-center bg-slate-950/60 rounded-2xl border border-slate-800 text-slate-400">
              No listings awaiting moderation.
            </div>
          ) : (
            pendingListings.map((l) => (
              <div key={l.id} className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-2">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-extrabold text-sm text-white">{l.title}</span>
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${l.is_suspicious ? 'bg-rose-950 text-rose-300 border border-rose-700' : 'bg-amber-950 text-amber-300 border border-amber-800'}`}>
                        {l.is_suspicious ? '⚠️ SUSPICIOUS' : l.moderation_status}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 text-[10px] font-bold">
                        Sub: {l.subscription_status || 'UNSUBSCRIBED'}
                      </span>
                    </div>
                    <p className="text-slate-400 mt-1">
                      Partner: <strong className="text-slate-200">{l.business_name || l.owner_name}</strong> · Category: <strong>{l.category}</strong> · City: <strong>{l.city}</strong> · PKR {formatPKR(Number(l.daily_rate_pkr || 0))}/day
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 flex-wrap shrink-0">
                    <button
                      type="button"
                      onClick={() => handleListingAction(l.id, 'APPROVED')}
                      className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer"
                    >
                      Approve &amp; Publish
                    </button>
                    <button
                      type="button"
                      onClick={() => handleListingAction(l.id, 'CHANGES_REQUESTED')}
                      className="px-3 py-1.5 rounded-xl bg-amber-950 hover:bg-amber-900 text-amber-300 border border-amber-800 font-bold cursor-pointer"
                    >
                      Request Changes
                    </button>
                    <button
                      type="button"
                      onClick={() => handleListingAction(l.id, 'REJECTED')}
                      className="px-3 py-1.5 rounded-xl bg-rose-950 hover:bg-rose-900 text-rose-300 border border-rose-800 font-bold cursor-pointer"
                    >
                      Reject
                    </button>
                  </div>
                </div>
                {l.is_suspicious && (
                  <div className="p-2.5 rounded-xl bg-rose-950/60 border border-rose-800 text-rose-200 text-[11px]">
                    <strong>⚠️ Content Safety Warning:</strong> {l.moderation_note}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* 3. PAYMENT DUE / UNSUBSCRIBED LISTINGS */}
      {tab === 'payment_due' && (
        <div className="space-y-2.5">
          {paymentDueListings.length === 0 ? (
            <div className="p-6 text-center bg-slate-950/60 rounded-2xl border border-slate-800 text-slate-400">
              No payment-due listings.
            </div>
          ) : (
            paymentDueListings.map((l) => (
              <div key={l.id} className="p-4 rounded-2xl bg-slate-950 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-sm text-white">{l.title}</span>
                    <span className="px-2 py-0.5 rounded bg-rose-950 text-rose-300 border border-rose-800 text-[10px] font-bold">
                      Subscription Required / Payment Due
                    </span>
                  </div>
                  <p className="text-slate-400 mt-1">
                    Partner: <strong>{l.business_name || l.owner_name}</strong> · City: <strong>{l.city}</strong> · Hidden from public marketplace until subscription is approved.
                  </p>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* 4. PARTNERS DIRECTORY WITH FILTERS & INDIVIDUAL APPROVAL MODE */}
      {tab === 'partners' && (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-1.5">
            {[
              { id: 'ALL', label: 'All Partners' },
              { id: 'NEW', label: 'New Registrations' },
              { id: 'PENDING_SUB', label: 'Pending Subscription' },
              { id: 'ACTIVE_SUB', label: 'Active Subscribers' },
              { id: 'PAYMENT_DUE', label: 'Payment Due' },
              { id: 'SUSPENDED', label: 'Suspended / Rejected' },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setPartnerFilter(f.id as PartnerFilter)}
                className={`px-2.5 py-1 rounded-lg font-bold cursor-pointer ${
                  partnerFilter === f.id ? 'bg-slate-200 text-slate-900' : 'bg-slate-950 text-slate-400 border border-slate-800'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="space-y-2">
            {filteredPartners.map((p) => (
              <div key={p.id} className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-sm text-white">{p.full_name}</span>
                    <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 text-[10px] font-bold">{p.role}</span>
                    <span className="px-2 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-800 text-[10px] font-bold">
                      Sub: {p.subscription_status || 'Not Subscribed'}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-sky-950 text-sky-300 border border-sky-800 text-[10px] font-bold">
                      {p.listing_count ?? 0} Listings
                    </span>
                  </div>
                  <p className="text-slate-400 mt-0.5">
                    Phone: <strong>{p.phone}</strong> · City: <strong>{p.city}</strong> · Registered: {String(p.created_at).slice(0, 10)}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-[10px] text-slate-400 font-bold">Ad Approval:</span>
                  <select suppressHydrationWarning
                    value={p.listing_approval_mode || 'GLOBAL'}
                    onChange={(e) => handlePartnerApprovalMode(p.id, e.target.value as any)}
                    className="h-8 px-2 rounded-lg bg-slate-900 border border-slate-700 text-white font-bold cursor-pointer"
                  >
                    <option value="GLOBAL">Global Default</option>
                    <option value="MANUAL">Manual Required</option>
                    <option value="AUTO">Auto-Approve</option>
                  </select>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 5. CUSTOMERS DIRECTORY (FREE) */}
      {tab === 'customers' && (
        <div className="space-y-2">
          {customers.map((c) => (
            <div key={c.id} className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-sm text-white">{c.full_name}</span>
                  <span className="px-2 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-800 text-[10px] font-bold">
                    Free Customer
                  </span>
                </div>
                <p className="text-slate-400 mt-0.5">
                  Phone: <strong>{c.phone}</strong> · City: <strong>{c.city}</strong> · Registered: {String(c.created_at).slice(0, 10)}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

