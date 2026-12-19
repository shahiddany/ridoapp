'use client';

import React, { useState, useEffect, useMemo } from 'react';
import {
  MessageCircle,
  Search,
  Eye,
  EyeOff,
  Edit3,
  RefreshCw,
} from 'lucide-react';
import {
  isSubscriptionFollowUpEnabled,
  setSubscriptionFollowUpEnabled,
} from '@/data/subscriptionLeads';

export type UpsellLeadStatus =
  | 'NEW'
  | 'CONTACTED'
  | 'HIGH_MONTHLY_SUBSCRIPTION'
  | 'RANDOM_CHECKS'
  | 'NOT_INTERESTED'
  | 'FAKE_ACCOUNT'
  | 'WILL_PAY_LATER'
  | 'NEED_DISCOUNT_TRIAL'
  | 'CONVERTED';

interface DbUpsellLead {
  id: string;
  full_name: string | null;
  business_name: string | null;
  phone: string | null;
  email: string | null;
  city: string | null;
  role: string;
  provider_subtype: string | null;
  created_at: string;
  listing_count: number;
  latest_listing_title: string | null;
  latest_listing_at: string | null;
  subscription_status: string | null;
  subscription_plan_name: string | null;
  subscription_amount_pkr?: number | null;
  assigned_agent_id: string | null;
  assigned_agent_name: string | null;
  assigned_at: string | null;
  contacted_at: string | null;
  upsell_status: UpsellLeadStatus;
  upsell_notes: string | null;
  follow_up_date: string | null;
  updated_by_name: string | null;
  converted_by_agent_id: string | null;
  converted_by_agent_name: string | null;
  converted_at: string | null;
  converted_amount_pkr: number | null;
  converted_plan_name: string | null;
  payment_mode: string | null;
  transaction_ref: string | null;
  revenue_recorded: boolean;
  upsell_updated_at: string | null;
}

interface StaffAgentOption {
  id: string;
  full_name: string | null;
  username: string | null;
  email: string | null;
  desk: string | null;
  city: string | null;
}

interface PlanOption {
  id: string;
  plan_name: string;
  price_pkr: number;
}

interface SubscriptionFollowUpDeskProps {
  currentRole: 'SUPER_ADMIN' | 'AGENT';
  agentName?: string;
  agentId?: string;
}

const STATUS_OPTIONS: { value: UpsellLeadStatus; label: string; color: string }[] = [
  { value: 'NEW', label: '🆕 Uncontacted / New', color: 'bg-sky-50 text-sky-800 border-sky-200' },
  { value: 'CONTACTED', label: '📞 Contacted (Call Done)', color: 'bg-indigo-50 text-indigo-800 border-indigo-200' },
  { value: 'HIGH_MONTHLY_SUBSCRIPTION', label: '💸 High Monthly Subscription', color: 'bg-amber-50 text-amber-800 border-amber-200' },
  { value: 'RANDOM_CHECKS', label: '🔍 Random Checks / Testing', color: 'bg-slate-100 text-slate-700 border-slate-300' },
  { value: 'NOT_INTERESTED', label: '🚫 Not Interested', color: 'bg-rose-50 text-rose-800 border-rose-200' },
  { value: 'FAKE_ACCOUNT', label: '⚠️ Fake / Invalid Account', color: 'bg-rose-100 text-rose-900 border-rose-300' },
  { value: 'WILL_PAY_LATER', label: '⏳ Will Pay Later', color: 'bg-purple-50 text-purple-800 border-purple-200' },
  { value: 'NEED_DISCOUNT_TRIAL', label: '🎁 Wants Discount / Trial', color: 'bg-teal-50 text-teal-800 border-teal-200' },
  { value: 'CONVERTED', label: '✅ Converted / Paid', color: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
];

const DEFAULT_PAYMENT_MODES = [
  'Raast / Meezan Bank Transfer',
  'JazzCash Mobile Account',
  'EasyPaisa Mobile Account',
  'Bank IBAN Transfer',
  'Cash (Office Desk)',
];

function getStatusMeta(status: string) {
  return STATUS_OPTIONS.find((s) => s.value === status) || STATUS_OPTIONS[0];
}

function getSlaState(lead: DbUpsellLead) {
  if (!lead.assigned_at) {
    return { level: 'UNASSIGNED' as const, hours: 0, label: 'Unassigned' };
  }
  const isContacted = Boolean(lead.contacted_at) || lead.upsell_status !== 'NEW';
  if (isContacted) {
    return { level: 'CONTACTED' as const, hours: 0, label: 'Contacted' };
  }
  const hours = Math.max(0, (Date.now() - new Date(lead.assigned_at).getTime()) / 3600000);
  const days = Math.floor(hours / 24);
  const remH = Math.floor(hours % 24);
  const elapsed = days > 0 ? `${days}d ${remH}h pending` : `${Math.floor(hours)}h pending`;
  if (hours >= 48) {
    return { level: 'RED' as const, hours, label: `🔴 48h+ Overdue (${elapsed})` };
  }
  if (hours >= 24) {
    return { level: 'YELLOW' as const, hours, label: `🟡 24h+ Warning (${elapsed})` };
  }
  return { level: 'OK' as const, hours, label: `🟢 Assigned (${elapsed})` };
}

export function SubscriptionFollowUpDesk({
  currentRole,
  agentName = 'Support Agent',
  agentId,
}: SubscriptionFollowUpDeskProps) {
  const [leads, setLeads] = useState<DbUpsellLead[]>([]);
  const [agents, setAgents] = useState<StaffAgentOption[]>([]);
  const [plans, setPlans] = useState<PlanOption[]>([]);
  const [paymentModes, setPaymentModes] = useState<string[]>(DEFAULT_PAYMENT_MODES);
  const [viewerId, setViewerId] = useState<string>(agentId || '');
  const [loading, setLoading] = useState(true);
  const [deskEnabled, setDeskEnabled] = useState(true);

  const [deskViewTab, setDeskViewTab] = useState<'UNSUBSCRIBED' | 'CONVERTED' | 'COMMISSIONS'>('UNSUBSCRIBED');
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<'ALL' | 'LISTER' | 'DRIVER' | 'PROVIDER'>('ALL');
  const [listingFilter, setListingFilter] = useState<'ALL' | 'POSTED_LISTING' | 'NO_LISTING'>('ALL');
  const [statusFilter, setStatusFilter] = useState<UpsellLeadStatus | 'ALL'>('ALL');
  const [agentFilter, setAgentFilter] = useState<string>('ALL');

  const [selectedLead, setSelectedLead] = useState<DbUpsellLead | null>(null);
  const [selectedStatus, setSelectedStatus] = useState<UpsellLeadStatus>('CONTACTED');
  const [selectedPlanId, setSelectedPlanId] = useState<string>('');
  const [selectedPaymentMode, setSelectedPaymentMode] = useState<string>(DEFAULT_PAYMENT_MODES[0]);
  const [txRef, setTxRef] = useState<string>('');
  const [noteText, setNoteText] = useState('');
  const [followUpDate, setFollowUpDate] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [revealedPhones, setRevealedPhones] = useState<Record<string, boolean>>({});

  const loadUpsellLeads = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/upsell-leads?t=${Date.now()}`, {
        cache: 'no-store',
        credentials: 'include',
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success) {
        setLeads(Array.isArray(data.leads) ? data.leads : []);
        setAgents(Array.isArray(data.agents) ? data.agents : []);
        const pList = Array.isArray(data.plans) ? data.plans : [];
        setPlans(pList);
        if (pList.length > 0 && !selectedPlanId) setSelectedPlanId(pList[0].id);

        if (data.paymentMethodsConfig && typeof data.paymentMethodsConfig === 'object') {
          const cfg = data.paymentMethodsConfig;
          const dynamicModes: string[] = [];
          if (cfg.bankName) dynamicModes.push(`${cfg.bankName} / Raast Transfer`);
          if (cfg.jazzCashTitle || cfg.jazzCashNumber) dynamicModes.push('JazzCash Mobile Account');
          if (cfg.easyPaisaTitle || cfg.easyPaisaNumber) dynamicModes.push('EasyPaisa Mobile Account');
          if (Array.isArray(cfg.methods)) {
            cfg.methods.forEach((m: any) => {
              if (m?.label || m?.name) dynamicModes.push(String(m.label || m.name));
            });
          }
          if (dynamicModes.length > 0) {
            const merged = Array.from(new Set([...dynamicModes, ...DEFAULT_PAYMENT_MODES]));
            setPaymentModes(merged);
            setSelectedPaymentMode(merged[0]);
          }
        }
        if (data.viewerId) setViewerId(String(data.viewerId));
      }
    } catch {}
    setLoading(false);
  };

  useEffect(() => {
    setDeskEnabled(isSubscriptionFollowUpEnabled());
    loadUpsellLeads();
    const onToggle = () => setDeskEnabled(isSubscriptionFollowUpEnabled());
    window.addEventListener('safarpk_subscription_followup_toggle', onToggle);
    return () => window.removeEventListener('safarpk_subscription_followup_toggle', onToggle);
  }, []);

  const scopedLeads = useMemo(() => {
    if (currentRole === 'AGENT' && viewerId) {
      return leads.filter(
        (l) =>
          l.assigned_agent_id === viewerId ||
          l.assigned_agent_name === agentName ||
          l.converted_by_agent_id === viewerId ||
          l.converted_by_agent_name === agentName
      );
    }
    return leads;
  }, [leads, currentRole, viewerId, agentName]);

  const unsubscribedLeads = useMemo(
    () => scopedLeads.filter((l) => l.upsell_status !== 'CONVERTED'),
    [scopedLeads]
  );

  const convertedLeads = useMemo(
    () => scopedLeads.filter((l) => l.upsell_status === 'CONVERTED'),
    [scopedLeads]
  );

  const filteredLeads = useMemo(() => {
    const base = deskViewTab === 'CONVERTED' ? convertedLeads : unsubscribedLeads;
    const q = searchQuery.toLowerCase().trim();
    return base.filter((l) => {
      if (roleFilter !== 'ALL' && l.role !== roleFilter) return false;
      if (deskViewTab === 'UNSUBSCRIBED') {
        if (listingFilter === 'POSTED_LISTING' && l.listing_count <= 0) return false;
        if (listingFilter === 'NO_LISTING' && l.listing_count > 0) return false;
        if (statusFilter !== 'ALL' && l.upsell_status !== statusFilter) return false;
      }
      if (agentFilter === 'UNASSIGNED' && l.assigned_agent_id) return false;
      if (
        agentFilter !== 'ALL' &&
        agentFilter !== 'UNASSIGNED' &&
        l.assigned_agent_id !== agentFilter &&
        l.converted_by_agent_id !== agentFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        (l.full_name || '').toLowerCase().includes(q) ||
        (l.business_name || '').toLowerCase().includes(q) ||
        (l.phone || '').includes(q) ||
        (l.city || '').toLowerCase().includes(q) ||
        (l.latest_listing_title || '').toLowerCase().includes(q) ||
        (l.converted_by_agent_name || '').toLowerCase().includes(q)
      );
    });
  }, [deskViewTab, convertedLeads, unsubscribedLeads, searchQuery, roleFilter, listingFilter, statusFilter, agentFilter]);

  const stats = useMemo(() => {
    let postedListing = 0;
    let pendingCall = 0;
    let contacted = 0;
    let yellow24 = 0;
    let red48 = 0;
    let convertedRevenue = 0;
    for (const l of unsubscribedLeads) {
      if (l.listing_count > 0) postedListing++;
      if (l.upsell_status === 'NEW') pendingCall++;
      else contacted++;
      const sla = getSlaState(l);
      if (sla.level === 'YELLOW') yellow24++;
      if (sla.level === 'RED') red48++;
    }
    for (const c of convertedLeads) {
      convertedRevenue += Number(c.converted_amount_pkr || c.subscription_amount_pkr || 0);
    }
    return {
      total: unsubscribedLeads.length,
      convertedCount: convertedLeads.length,
      convertedRevenue,
      postedListing,
      pendingCall,
      contacted,
      yellow24,
      red48,
    };
  }, [unsubscribedLeads, convertedLeads]);

  const agentTargets = useMemo(() => {
    const map = new Map<
      string,
      {
        id: string;
        name: string;
        assigned: number;
        contacted: number;
        pending: number;
        yellow: number;
        red: number;
        convertedCount: number;
        convertedRevenue: number;
        thisMonthConvertedCount: number;
        thisMonthRevenue: number;
      }
    >();
    for (const ag of agents) {
      map.set(ag.id, {
        id: ag.id,
        name: ag.full_name || ag.username || ag.email || 'Agent',
        assigned: 0,
        contacted: 0,
        pending: 0,
        yellow: 0,
        red: 0,
        convertedCount: 0,
        convertedRevenue: 0,
        thisMonthConvertedCount: 0,
        thisMonthRevenue: 0,
      });
    }
    const now = new Date();
    const curMonth = now.getMonth();
    const curYear = now.getFullYear();

    for (const l of leads) {
      if (l.assigned_agent_id) {
        const existing = map.get(l.assigned_agent_id) || {
          id: l.assigned_agent_id,
          name: l.assigned_agent_name || 'Agent',
          assigned: 0,
          contacted: 0,
          pending: 0,
          yellow: 0,
          red: 0,
          convertedCount: 0,
          convertedRevenue: 0,
          thisMonthConvertedCount: 0,
          thisMonthRevenue: 0,
        };
        existing.assigned++;
        const sla = getSlaState(l);
        if (sla.level === 'CONTACTED') existing.contacted++;
        else existing.pending++;
        if (sla.level === 'YELLOW') existing.yellow++;
        if (sla.level === 'RED') existing.red++;
        map.set(l.assigned_agent_id, existing);
      }

      if (l.upsell_status === 'CONVERTED' && l.converted_by_agent_id) {
        const convAgent = map.get(l.converted_by_agent_id) || {
          id: l.converted_by_agent_id,
          name: l.converted_by_agent_name || 'Staff',
          assigned: 0,
          contacted: 0,
          pending: 0,
          yellow: 0,
          red: 0,
          convertedCount: 0,
          convertedRevenue: 0,
          thisMonthConvertedCount: 0,
          thisMonthRevenue: 0,
        };
        const amt = Number(l.converted_amount_pkr || l.subscription_amount_pkr || 0);
        convAgent.convertedCount++;
        convAgent.convertedRevenue += amt;
        if (l.converted_at) {
          const dt = new Date(l.converted_at);
          if (dt.getMonth() === curMonth && dt.getFullYear() === curYear) {
            convAgent.thisMonthConvertedCount++;
            convAgent.thisMonthRevenue += amt;
          }
        }
        map.set(l.converted_by_agent_id, convAgent);
      }
    }
    return Array.from(map.values());
  }, [agents, leads]);

  const handleAssignAgent = async (userId: string, nextAgentId: string) => {
    const ag = agents.find((a) => a.id === nextAgentId);
    const nextAgentName = ag ? (ag.full_name || ag.username || ag.email || 'Agent') : '';
    try {
      const res = await fetch('/api/admin/upsell-leads', {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId,
          assignedAgentId: nextAgentId || null,
          assignedAgentName: nextAgentId ? nextAgentName : null,
        }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success) {
        setLeads((prev) =>
          prev.map((l) =>
            l.id === userId
              ? {
                  ...l,
                  assigned_agent_id: data.record.assigned_agent_id,
                  assigned_agent_name: data.record.assigned_agent_name,
                  assigned_at: data.record.assigned_at,
                }
              : l
          )
        );
        setSaveNotice(nextAgentId ? `✅ Assigned to ${nextAgentName}` : '✅ Agent unassigned');
        setTimeout(() => setSaveNotice(null), 3000);
      }
    } catch {}
  };

  const handleSaveOutcome = async () => {
    if (!selectedLead) return;
    setSaving(true);
    const chosenPlan = plans.find((p) => p.id === selectedPlanId) || plans[0];
    try {
      const res = await fetch('/api/admin/upsell-leads', {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: selectedLead.id,
          status: selectedStatus,
          notes: noteText,
          followUpDate: followUpDate || null,
          ...(selectedStatus === 'CONVERTED'
            ? {
                paymentMode: selectedPaymentMode,
                transactionRef: txRef.trim() || undefined,
                planId: chosenPlan?.id,
                planName: chosenPlan?.plan_name || 'Partner Subscription',
                amountPkr: chosenPlan?.price_pkr ?? 0,
              }
            : {}),
        }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success) {
        await loadUpsellLeads();
        setSaveNotice(
          selectedStatus === 'CONVERTED'
            ? data.revenueAddedNow
              ? `✅ Marked Converted & added PKR ${Number(data.record.converted_amount_pkr || 0).toLocaleString()} to Revenue!`
              : '✅ Marked Converted (payment was already in Revenue — no duplicate added).'
            : `✅ Saved call outcome for ${selectedLead.business_name || selectedLead.full_name || 'Partner'}`
        );
        setSelectedLead(null);
        setTimeout(() => setSaveNotice(null), 4000);
      }
    } catch {}
    setSaving(false);
  };

  if (currentRole === 'AGENT' && !deskEnabled) {
    return (
      <div className="bg-white rounded-3xl border border-slate-200 p-8 text-center space-y-3 shadow-xs">
        <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-500 flex items-center justify-center mx-auto text-xl">
          🔒
        </div>
        <h3 className="font-heading font-extrabold text-lg text-slate-900">
          Subscription Follow-Up Desk is Paused by Super Admin
        </h3>
        <p className="text-xs text-slate-500 max-w-md mx-auto">
          The Super Admin has temporarily hidden the unsubscribed partner follow-up queue from agent portals.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="p-5 rounded-3xl bg-slate-900 text-white border border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-lg">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-amber-500 text-slate-950 uppercase tracking-wider">
              Partner Upsell &amp; Conversion Desk
            </span>
            <span className="text-xs text-slate-400">
              {currentRole === 'SUPER_ADMIN'
                ? 'Assign unsubscribed partners, track 24h/48h SLA & verify agent conversions'
                : `Assigned to ${agentName} · Call partners, mark issues & track your conversions`}
            </span>
          </div>
          <h2 className="font-heading font-extrabold text-xl">
            Unsubscribed Follow-Ups ({stats.total}) · Converted ({stats.convertedCount})
          </h2>
          <p className="text-xs text-slate-300">
            Authentic Converted Subscription Revenue:{' '}
            <strong className="text-emerald-400">PKR {stats.convertedRevenue.toLocaleString()}</strong>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={loading}
            onClick={loadUpsellLeads}
            className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white border border-slate-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh DB</span>
          </button>
          {currentRole === 'SUPER_ADMIN' && (
            <button
              type="button"
              onClick={() => {
                const next = !deskEnabled;
                setDeskEnabled(next);
                setSubscriptionFollowUpEnabled(next);
              }}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                deskEnabled
                  ? 'bg-emerald-600/20 text-emerald-300 border-emerald-500/40'
                  : 'bg-rose-600/20 text-rose-300 border-rose-500/40'
              }`}
            >
              {deskEnabled ? '👁️ Visible to Agents' : '🔒 Hidden from Agents'}
            </button>
          )}
        </div>
      </div>

      {saveNotice && (
        <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold">
          {saveNotice}
        </div>
      )}

      {/* View Switcher Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setDeskViewTab('UNSUBSCRIBED')}
          className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer transition ${
            deskViewTab === 'UNSUBSCRIBED'
              ? 'bg-slate-900 text-white shadow-xs'
              : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          🔥 Unsubscribed &amp; Pending Calls ({stats.total})
        </button>
        <button
          type="button"
          onClick={() => setDeskViewTab('CONVERTED')}
          className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer transition ${
            deskViewTab === 'CONVERTED'
              ? 'bg-emerald-700 text-white shadow-xs'
              : 'bg-white text-emerald-800 border border-emerald-200 hover:bg-emerald-50'
          }`}
        >
          ✅ Converted / Paid Leads ({stats.convertedCount})
        </button>
        <button
          type="button"
          onClick={() => setDeskViewTab('COMMISSIONS')}
          className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer transition ${
            deskViewTab === 'COMMISSIONS'
              ? 'bg-indigo-700 text-white shadow-xs'
              : 'bg-white text-indigo-800 border border-indigo-200 hover:bg-indigo-50'
          }`}
        >
          💼 Agent Monthly Targets &amp; Commission Record
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="p-3.5 rounded-2xl bg-white border border-slate-200 shadow-2xs">
          <span className="text-[11px] font-bold text-slate-500 block">Pending Unsubscribed</span>
          <strong className="text-xl font-black text-slate-900">{stats.total}</strong>
        </div>
        <div className="p-3.5 rounded-2xl bg-sky-50 border border-sky-200 shadow-2xs">
          <span className="text-[11px] font-bold text-sky-700 block">Posted Listing &amp; Left</span>
          <strong className="text-xl font-black text-sky-900">{stats.postedListing}</strong>
        </div>
        <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 shadow-2xs">
          <span className="text-[11px] font-bold text-emerald-700 block">Converted / Paid</span>
          <strong className="text-xl font-black text-emerald-900">{stats.convertedCount}</strong>
        </div>
        <div className="p-3.5 rounded-2xl bg-emerald-900 text-white border border-emerald-800 shadow-2xs">
          <span className="text-[11px] font-bold text-emerald-300 block">Converted Revenue</span>
          <strong className="text-lg font-black">PKR {stats.convertedRevenue.toLocaleString()}</strong>
        </div>
        <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-300 shadow-2xs">
          <span className="text-[11px] font-bold text-amber-800 block">🟡 24h+ Warning</span>
          <strong className="text-xl font-black text-amber-900">{stats.yellow24}</strong>
        </div>
        <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-300 shadow-2xs">
          <span className="text-[11px] font-bold text-rose-800 block">🔴 48h+ Overdue</span>
          <strong className="text-xl font-black text-rose-900">{stats.red48}</strong>
        </div>
      </div>

      {/* Agent Commission & Monthly Targets Table */}
      {deskViewTab === 'COMMISSIONS' && (
        <div className="p-5 rounded-3xl bg-white border border-slate-200 space-y-4 shadow-xs">
          <div>
            <h3 className="font-extrabold text-base text-slate-900">
              Agent Monthly Conversions, Target SLA &amp; Commission Record
            </h3>
            <p className="text-xs text-slate-500">
              Verified Neon DB record of each agent&apos;s assigned leads, pending SLA, and converted subscriber revenue for monthly commission payout.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 uppercase text-[10px]">
                  <th className="py-2 pr-3">Agent</th>
                  <th className="py-2 px-3">Assigned</th>
                  <th className="py-2 px-3">Pending</th>
                  <th className="py-2 px-3">24h+ / 48h+</th>
                  <th className="py-2 px-3">This Month Converted</th>
                  <th className="py-2 px-3">This Month Sales</th>
                  <th className="py-2 pl-3">All-Time Converted Sales</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {agentTargets.map((ag) => (
                  <tr key={ag.id} className="hover:bg-slate-50">
                    <td className="py-3 pr-3 font-extrabold text-slate-900">{ag.name}</td>
                    <td className="py-3 px-3 font-bold">{ag.assigned}</td>
                    <td className="py-3 px-3">{ag.pending}</td>
                    <td className="py-3 px-3">
                      <span className="text-amber-600 font-bold">🟡 {ag.yellow}</span> ·{' '}
                      <span className="text-rose-600 font-bold">🔴 {ag.red}</span>
                    </td>
                    <td className="py-3 px-3 font-extrabold text-emerald-700">{ag.thisMonthConvertedCount} partners</td>
                    <td className="py-3 px-3 font-black text-emerald-800">PKR {ag.thisMonthRevenue.toLocaleString()}</td>
                    <td className="py-3 pl-3 font-bold text-slate-700">
                      {ag.convertedCount} (PKR {ag.convertedRevenue.toLocaleString()})
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Super Admin Agent Targets Quick Filter */}
      {deskViewTab !== 'COMMISSIONS' && currentRole === 'SUPER_ADMIN' && agentTargets.length > 0 && (
        <div className="p-4 rounded-2xl bg-white border border-slate-200 space-y-3 shadow-2xs">
          <div className="flex items-center justify-between">
            <h3 className="font-extrabold text-xs text-slate-900 uppercase tracking-wider">
              Agent Assigned Targets &amp; SLA Status (Click to filter)
            </h3>
            <button
              type="button"
              onClick={() => setAgentFilter('ALL')}
              className="text-[11px] font-bold text-emerald-700 hover:underline cursor-pointer"
            >
              Show All Leads
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setAgentFilter('UNASSIGNED')}
              className={`px-3 py-2 rounded-xl border text-xs font-bold cursor-pointer transition ${
                agentFilter === 'UNASSIGNED'
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              Unassigned ({unsubscribedLeads.filter((l) => !l.assigned_agent_id).length})
            </button>
            {agentTargets.map((ag) => (
              <button
                key={ag.id}
                type="button"
                onClick={() => setAgentFilter(ag.id)}
                className={`px-3 py-2 rounded-xl border text-xs text-left cursor-pointer transition ${
                  agentFilter === ag.id
                    ? 'bg-emerald-900 text-white border-emerald-900'
                    : 'bg-slate-50 text-slate-800 border-slate-200 hover:bg-slate-100'
                }`}
              >
                <div className="font-extrabold">{ag.name}</div>
                <div className="text-[10px] opacity-90 flex items-center gap-2 mt-0.5">
                  <span>Assigned: {ag.assigned}</span>
                  <span>· Converted: {ag.convertedCount}</span>
                  <span>· Pending: {ag.pending}</span>
                  {ag.yellow > 0 && <span className="text-amber-600 font-bold">· 🟡 {ag.yellow}</span>}
                  {ag.red > 0 && <span className="text-rose-600 font-bold">· 🔴 {ag.red}</span>}
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Search & Filters */}
      {deskViewTab !== 'COMMISSIONS' && (
        <div className="p-4 rounded-2xl bg-white border border-slate-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 shadow-2xs">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search partner, phone, city, agent..."
              className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900"
            />
          </div>
          {deskViewTab === 'UNSUBSCRIBED' && (
            <select
              value={listingFilter}
              onChange={(e) => setListingFilter(e.target.value as any)}
              className="p-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800"
            >
              <option value="ALL">All Unsubscribed Partners</option>
              <option value="POSTED_LISTING">Posted Listing &amp; Left (Hot Upsell)</option>
              <option value="NO_LISTING">Registered Only (0 Listings)</option>
            </select>
          )}
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value as any)}
            className="p-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800"
          >
            <option value="ALL">All Partner Roles</option>
            <option value="LISTER">Car Rental Listers</option>
            <option value="DRIVER">Drivers</option>
            <option value="PROVIDER">Pick &amp; Drop / City / Movers</option>
          </select>
          {deskViewTab === 'UNSUBSCRIBED' && (
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as any)}
              className="p-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800"
            >
              <option value="ALL">All Call Outcomes / Statuses</option>
              {STATUS_OPTIONS.filter((o) => o.value !== 'CONVERTED').map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          )}
        </div>
      )}

      {/* Leads List */}
      {deskViewTab !== 'COMMISSIONS' && (
        loading ? (
          <div className="p-10 text-center bg-white rounded-3xl border border-slate-200 text-xs text-slate-500">
            Loading partners from Neon DB...
          </div>
        ) : filteredLeads.length === 0 ? (
          <div className="p-10 text-center bg-white rounded-3xl border border-slate-200 text-xs text-slate-500">
            No matching leads in this view.
          </div>
        ) : (
          <div className="space-y-3">
            {filteredLeads.map((lead) => {
              const sla = getSlaState(lead);
              const statusMeta = getStatusMeta(lead.upsell_status);
              const isPhoneShown = Boolean(revealedPhones[lead.id]);
              const rawPhone = lead.phone || '';
              const maskedPhone = rawPhone.length > 6 ? `${rawPhone.slice(0, 4)}****${rawPhone.slice(-3)}` : rawPhone || 'N/A';
              const cardBorder =
                lead.upsell_status === 'CONVERTED'
                  ? 'border-2 border-emerald-400 bg-emerald-50/30'
                  : sla.level === 'RED'
                    ? 'border-2 border-rose-500 bg-rose-50/40'
                    : sla.level === 'YELLOW'
                      ? 'border-2 border-amber-400 bg-amber-50/40'
                      : 'border border-slate-200 bg-white';

              return (
                <div key={lead.id} className={`p-4 rounded-2xl shadow-2xs space-y-3 ${cardBorder}`}>
                  <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-extrabold text-sm text-slate-900">
                          {lead.business_name || lead.full_name || 'Partner'}
                        </span>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700 border border-slate-200">
                          {lead.role}{lead.provider_subtype ? ` (${lead.provider_subtype})` : ''}
                        </span>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${statusMeta.color}`}>
                          {statusMeta.label}
                        </span>
                        {lead.upsell_status === 'CONVERTED' && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-700 text-white">
                            💰 PKR {Number(lead.converted_amount_pkr || lead.subscription_amount_pkr || 0).toLocaleString()} ·{' '}
                            {lead.converted_plan_name || lead.subscription_plan_name || 'Paid'}
                          </span>
                        )}
                        {lead.converted_by_agent_name && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-100 text-indigo-800 border border-indigo-200">
                            👤 Converted by: {lead.converted_by_agent_name}
                            {lead.converted_at ? ` (${new Date(lead.converted_at).toLocaleDateString()})` : ''}
                          </span>
                        )}
                        {lead.listing_count > 0 && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-100 text-sky-800 border border-sky-200">
                            🚗 {lead.listing_count} Listing{lead.listing_count > 1 ? 's' : ''} ({lead.latest_listing_title || 'Vehicle'})
                          </span>
                        )}
                        {lead.upsell_status !== 'CONVERTED' && sla.level === 'RED' && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-rose-600 text-white animate-pulse">
                            {sla.label}
                          </span>
                        )}
                        {lead.upsell_status !== 'CONVERTED' && sla.level === 'YELLOW' && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-500 text-slate-950">
                            {sla.label}
                          </span>
                        )}
                      </div>

                      <p className="text-xs text-slate-600 flex flex-wrap items-center gap-2">
                        <span>Contact: <strong>{lead.full_name || 'Partner'}</strong></span>
                        <span>· City: <strong>{lead.city || 'Pakistan'}</strong></span>
                        <span>· Phone: <strong className="font-mono">{isPhoneShown ? rawPhone : maskedPhone}</strong></span>
                        {rawPhone && (
                          <button
                            type="button"
                            onClick={() => setRevealedPhones((prev) => ({ ...prev, [lead.id]: !prev[lead.id] }))}
                            className="text-[10px] text-sky-700 hover:underline font-bold cursor-pointer inline-flex items-center gap-0.5"
                          >
                            {isPhoneShown ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                            <span>{isPhoneShown ? 'Hide' : 'Show'}</span>
                          </button>
                        )}
                      </p>

                      <p className="text-[11px] text-slate-500 flex flex-wrap items-center gap-3">
                        <span>Registered: {new Date(lead.created_at).toLocaleDateString()}</span>
                        {lead.assigned_at && (
                          <span>
                            Assigned to <strong>{lead.assigned_agent_name || 'Agent'}</strong> on{' '}
                            {new Date(lead.assigned_at).toLocaleString()}
                          </span>
                        )}
                        {lead.payment_mode && (
                          <span className="text-emerald-800 font-semibold">
                            Method: {lead.payment_mode}{lead.transaction_ref ? ` · TID: ${lead.transaction_ref}` : ''}
                          </span>
                        )}
                      </p>

                      {lead.upsell_notes && (
                        <p className="text-xs text-slate-700 bg-slate-100/80 px-2.5 py-1.5 rounded-xl border border-slate-200">
                          <strong>Note ({lead.updated_by_name || 'Staff'}):</strong> {lead.upsell_notes}
                          {lead.follow_up_date ? ` · Follow-up: ${lead.follow_up_date}` : ''}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {currentRole === 'SUPER_ADMIN' && lead.upsell_status !== 'CONVERTED' && (
                        <select
                          value={lead.assigned_agent_id || ''}
                          onChange={(e) => handleAssignAgent(lead.id, e.target.value)}
                          className="px-2.5 py-1.5 rounded-xl bg-slate-50 border border-slate-300 text-xs font-bold text-slate-800"
                        >
                          <option value="">-- Assign Agent --</option>
                          {agents.map((ag) => (
                            <option key={ag.id} value={ag.id}>
                              {ag.full_name || ag.username || ag.email}
                            </option>
                          ))}
                        </select>
                      )}

                      {rawPhone && (
                        <a
                          href={`https://wa.me/${rawPhone.replace(/[^0-9]/g, '')}?text=${encodeURIComponent(
                            `Assalam-o-Alaikum ${lead.full_name || 'Partner'}! This is ${agentName} from Rido. We noticed you registered${lead.listing_count > 0 ? ` and posted "${lead.latest_listing_title}"` : ''} — let us help you activate your partner subscription!`
                          )}`}
                          target="_blank"
                          rel="noreferrer"
                          className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>WhatsApp</span>
                        </a>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          setSelectedLead(lead);
                          setSelectedStatus(lead.upsell_status === 'NEW' ? 'CONTACTED' : lead.upsell_status);
                          setNoteText(lead.upsell_notes || '');
                          setFollowUpDate(lead.follow_up_date || '');
                          setTxRef(lead.transaction_ref || '');
                          if (lead.payment_mode) setSelectedPaymentMode(lead.payment_mode);
                        }}
                        className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Update Call Status</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )
      )}

      {/* Call Outcome & Conversion Modal */}
      {selectedLead && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4 my-6">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="font-extrabold text-base text-slate-900">
                  Update Call Status: {selectedLead.business_name || selectedLead.full_name}
                </h3>
                <p className="text-xs text-slate-500">
                  Mark what happened after calling this partner so Super Admin sees live progress.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedLead(null)}
                className="text-slate-400 hover:text-slate-700 font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1.5">Call Outcome / Issue *</label>
              <select
                value={selectedStatus}
                onChange={(e) => setSelectedStatus(e.target.value as UpsellLeadStatus)}
                className="w-full p-2.5 rounded-xl border border-slate-300 bg-slate-50 text-xs font-bold text-slate-900"
              >
                {STATUS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            {selectedStatus === 'CONVERTED' && (
              <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-3">
                <p className="text-[11px] font-bold text-emerald-900">
                  💰 Conversion &amp; Payment Details
                  {selectedLead.revenue_recorded || selectedLead.subscription_status === 'ACTIVE'
                    ? ' (Already active in Revenue — amount will NOT be double-added)'
                    : ' (Will record in Neon DB Revenue under your name)'}
                </p>
                {plans.length > 0 && (
                  <div>
                    <label className="text-[11px] font-bold text-slate-700 block mb-1">Subscription Package</label>
                    <select
                      value={selectedPlanId}
                      onChange={(e) => setSelectedPlanId(e.target.value)}
                      className="w-full p-2 rounded-xl border border-emerald-300 bg-white text-xs font-bold text-slate-900"
                    >
                      {plans.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.plan_name} — PKR {Number(p.price_pkr || 0).toLocaleString()}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                <div>
                  <label className="text-[11px] font-bold text-slate-700 block mb-1">Payment Mode *</label>
                  <select
                    value={selectedPaymentMode}
                    onChange={(e) => setSelectedPaymentMode(e.target.value)}
                    className="w-full p-2 rounded-xl border border-emerald-300 bg-white text-xs font-bold text-slate-900"
                  >
                    {paymentModes.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-700 block mb-1">
                    Transaction Ref / TID (Optional)
                  </label>
                  <input
                    type="text"
                    value={txRef}
                    onChange={(e) => setTxRef(e.target.value)}
                    placeholder="e.g. RAAST-998120 or JC-44512"
                    className="w-full p-2 rounded-xl border border-emerald-300 bg-white text-xs text-slate-900"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1.5">Next Follow-Up Date (Optional)</label>
              <input
                type="date"
                value={followUpDate}
                onChange={(e) => setFollowUpDate(e.target.value)}
                className="w-full p-2.5 rounded-xl border border-slate-300 bg-slate-50 text-xs text-slate-900"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1.5">Call Notes / Partner Feedback</label>
              <textarea
                rows={3}
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                placeholder="e.g. Partner said monthly fee is high, requested 7-day trial or discount..."
                className="w-full p-2.5 rounded-xl border border-slate-300 bg-slate-50 text-xs text-slate-900"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setSelectedLead(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={handleSaveOutcome}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
              >
                {saving ? 'Saving...' : '✓ Save Status to Neon DB'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
