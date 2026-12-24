'use client';

import React, { useState, useEffect, useMemo } from 'react';
import {
  MessageCircle,
  Search,
  Eye,
  EyeOff,
  Edit3,
  RefreshCw,
  Hand,
  Clock,
  ShieldCheck,
  Award,
} from 'lucide-react';
import {
  isSubscriptionFollowUpEnabled,
  setSubscriptionFollowUpEnabled,
} from '@/data/subscriptionLeads';
import { formatTransactionRefDisplay, isPendingTransactionRef } from '@/lib/paymentSlipOcr';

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
  subscription_expires_at?: string | null;
  lead_bucket?: 'EXPIRING_SOON' | 'EXPIRED' | 'NEW_UNSUBSCRIBED' | 'CONVERTED';
  days_until_expiry?: number | null;
  assigned_agent_id: string | null;
  assigned_agent_name: string | null;
  assigned_at: string | null;
  contacted_at: string | null;
  claimed_by_agent?: boolean;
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
  commission_rate_percent?: number;
  commission_amount_pkr?: number;
  account_holder_agent_id?: string | null;
  account_holder_agent_name?: string | null;
  account_holder_until?: string | null;
  holder_until?: string | null;
  upsell_updated_at: string | null;
}

interface StaffAgentOption {
  id: string;
  full_name: string | null;
  username: string | null;
  email: string | null;
  desk: string | null;
  city: string | null;
  commission_rate_percent?: number;
  monthly_target_count?: number;
  monthly_target_pkr?: number;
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
    return { level: 'UNASSIGNED' as const, hours: 0, label: 'Unassigned (Available to Claim)' };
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
  const isSuperAdmin = currentRole === 'SUPER_ADMIN';
  const [leads, setLeads] = useState<DbUpsellLead[]>([]);
  const [agents, setAgents] = useState<StaffAgentOption[]>([]);
  const [plans, setPlans] = useState<PlanOption[]>([]);
  const [paymentModes, setPaymentModes] = useState<string[]>(DEFAULT_PAYMENT_MODES);
  const [viewerId, setViewerId] = useState<string>(agentId || '');
  const [loading, setLoading] = useState(true);
  const [deskEnabled, setDeskEnabled] = useState(true);

  const [deskViewTab, setDeskViewTab] = useState<'UNSUBSCRIBED' | 'EXPIRING' | 'CONVERTED' | 'COMMISSIONS'>('UNSUBSCRIBED');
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
  const [claimingId, setClaimingId] = useState<string | null>(null);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [revealedPhones, setRevealedPhones] = useState<Record<string, boolean>>({});
  const [editingCommRate, setEditingCommRate] = useState<Record<string, string>>({});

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
        const agList = Array.isArray(data.agents) ? data.agents : [];
        setAgents(agList);
        const rateMap: Record<string, string> = {};
        agList.forEach((a: StaffAgentOption) => {
          rateMap[a.id] = String(a.commission_rate_percent ?? 10);
        });
        setEditingCommRate(rateMap);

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
    fetch(`/api/settings?t=${Date.now()}`, { cache: 'no-store', credentials: 'include' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (typeof data?.settings?.subscriptionFollowupEnabled === 'boolean') {
          const dbEnabled = Boolean(data.settings.subscriptionFollowupEnabled);
          setDeskEnabled(dbEnabled);
          setSubscriptionFollowUpEnabled(dbEnabled);
        }
      })
      .catch(() => {});
    loadUpsellLeads();
    const onToggle = () => setDeskEnabled(isSubscriptionFollowUpEnabled());
    window.addEventListener('safarpk_subscription_followup_toggle', onToggle);
    return () => window.removeEventListener('safarpk_subscription_followup_toggle', onToggle);
  }, []);

  // Prevent Agents from ever opening COMMISSIONS tab
  useEffect(() => {
    if (!isSuperAdmin && deskViewTab === 'COMMISSIONS') {
      setDeskViewTab('UNSUBSCRIBED');
    }
  }, [isSuperAdmin, deskViewTab]);

  const scopedLeads = useMemo(() => {
    if (!isSuperAdmin && viewerId) {
      return leads.filter(
        (l) =>
          (!l.assigned_agent_id && l.upsell_status !== 'CONVERTED') ||
          l.assigned_agent_id === viewerId ||
          l.assigned_agent_name === agentName ||
          l.converted_by_agent_id === viewerId ||
          l.converted_by_agent_name === agentName ||
          l.account_holder_agent_id === viewerId
      );
    }
    return leads;
  }, [leads, isSuperAdmin, viewerId, agentName]);

  const expiringLeads = useMemo(
    () =>
      scopedLeads.filter(
        (l) => l.lead_bucket === 'EXPIRING_SOON' || l.lead_bucket === 'EXPIRED'
      ),
    [scopedLeads]
  );

  const unsubscribedLeads = useMemo(
    () =>
      scopedLeads.filter(
        (l) =>
          l.upsell_status !== 'CONVERTED' &&
          l.lead_bucket !== 'EXPIRING_SOON'
      ),
    [scopedLeads]
  );

  const convertedLeads = useMemo(
    () => scopedLeads.filter((l) => l.upsell_status === 'CONVERTED' && l.lead_bucket !== 'EXPIRING_SOON'),
    [scopedLeads]
  );

  const filteredLeads = useMemo(() => {
    const base =
      deskViewTab === 'CONVERTED'
        ? convertedLeads
        : deskViewTab === 'EXPIRING'
        ? expiringLeads
        : unsubscribedLeads;
    const q = searchQuery.toLowerCase().trim();
    return base.filter((l) => {
      if (roleFilter !== 'ALL' && l.role !== roleFilter) return false;
      if (deskViewTab !== 'CONVERTED') {
        if (listingFilter === 'POSTED_LISTING' && l.listing_count <= 0) return false;
        if (listingFilter === 'NO_LISTING' && l.listing_count > 0) return false;
        if (statusFilter !== 'ALL' && l.upsell_status !== statusFilter) return false;
      }
      if (agentFilter === 'UNASSIGNED' && l.assigned_agent_id) return false;
      if (agentFilter === 'MINE' && l.assigned_agent_id !== viewerId && l.converted_by_agent_id !== viewerId) return false;
      if (
        agentFilter !== 'ALL' &&
        agentFilter !== 'UNASSIGNED' &&
        agentFilter !== 'MINE' &&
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
        (l.converted_by_agent_name || '').toLowerCase().includes(q) ||
        (l.account_holder_agent_name || '').toLowerCase().includes(q)
      );
    });
  }, [deskViewTab, convertedLeads, expiringLeads, unsubscribedLeads, searchQuery, roleFilter, listingFilter, statusFilter, agentFilter, viewerId]);

  const stats = useMemo(() => {
    let postedListing = 0;
    let pendingCall = 0;
    let contacted = 0;
    let yellow24 = 0;
    let red48 = 0;
    let convertedRevenue = 0;
    let unassignedCount = 0;
    const activePool = scopedLeads.filter((l) => l.upsell_status !== 'CONVERTED' || l.lead_bucket === 'EXPIRING_SOON');
    for (const l of activePool) {
      if (l.listing_count > 0) postedListing++;
      if (!l.assigned_agent_id) unassignedCount++;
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
      expiringCount: expiringLeads.length,
      expiringSoonActive: expiringLeads.filter((l) => l.lead_bucket === 'EXPIRING_SOON').length,
      unassignedCount,
      convertedCount: convertedLeads.length,
      convertedRevenue,
      postedListing,
      pendingCall,
      contacted,
      yellow24,
      red48,
    };
  }, [scopedLeads, unsubscribedLeads, expiringLeads, convertedLeads]);

  const agentTargets = useMemo(() => {
    if (!isSuperAdmin) return [];
    const map = new Map<
      string,
      {
        id: string;
        name: string;
        commissionRate: number;
        assigned: number;
        contacted: number;
        pending: number;
        yellow: number;
        red: number;
        convertedCount: number;
        convertedRevenue: number;
        totalCommissionPkr: number;
        thisMonthConvertedCount: number;
        thisMonthRevenue: number;
        thisMonthCommissionPkr: number;
        activeAccountHoldings: number;
      }
    >();
    for (const ag of agents) {
      map.set(ag.id, {
        id: ag.id,
        name: ag.full_name || ag.username || ag.email || 'Agent',
        commissionRate: Number(ag.commission_rate_percent ?? 10),
        assigned: 0,
        contacted: 0,
        pending: 0,
        yellow: 0,
        red: 0,
        convertedCount: 0,
        convertedRevenue: 0,
        totalCommissionPkr: 0,
        thisMonthConvertedCount: 0,
        thisMonthRevenue: 0,
        thisMonthCommissionPkr: 0,
        activeAccountHoldings: 0,
      });
    }
    const now = new Date();
    const curMonth = now.getMonth();
    const curYear = now.getFullYear();

    for (const l of leads) {
      if (l.account_holder_agent_id && (!l.account_holder_until || new Date(l.account_holder_until) > now)) {
        const holder = map.get(l.account_holder_agent_id);
        if (holder) holder.activeAccountHoldings++;
      }

      if (l.assigned_agent_id) {
        const existing = map.get(l.assigned_agent_id) || {
          id: l.assigned_agent_id,
          name: l.assigned_agent_name || 'Agent',
          commissionRate: 10,
          assigned: 0,
          contacted: 0,
          pending: 0,
          yellow: 0,
          red: 0,
          convertedCount: 0,
          convertedRevenue: 0,
          totalCommissionPkr: 0,
          thisMonthConvertedCount: 0,
          thisMonthRevenue: 0,
          thisMonthCommissionPkr: 0,
          activeAccountHoldings: 0,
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
          commissionRate: 10,
          assigned: 0,
          contacted: 0,
          pending: 0,
          yellow: 0,
          red: 0,
          convertedCount: 0,
          convertedRevenue: 0,
          totalCommissionPkr: 0,
          thisMonthConvertedCount: 0,
          thisMonthRevenue: 0,
          thisMonthCommissionPkr: 0,
          activeAccountHoldings: 0,
        };
        const amt = Number(l.converted_amount_pkr || l.subscription_amount_pkr || 0);
        const commAmt =
          l.commission_amount_pkr !== undefined && Number(l.commission_amount_pkr) > 0
            ? Number(l.commission_amount_pkr)
            : Math.round((amt * convAgent.commissionRate) / 100);
        convAgent.convertedCount++;
        convAgent.convertedRevenue += amt;
        convAgent.totalCommissionPkr += commAmt;
        if (l.converted_at) {
          const dt = new Date(l.converted_at);
          if (dt.getMonth() === curMonth && dt.getFullYear() === curYear) {
            convAgent.thisMonthConvertedCount++;
            convAgent.thisMonthRevenue += amt;
            convAgent.thisMonthCommissionPkr += commAmt;
          }
        }
        map.set(l.converted_by_agent_id, convAgent);
      }
    }
    return Array.from(map.values());
  }, [isSuperAdmin, agents, leads]);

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
        setSaveNotice(
          nextAgentId
            ? `✅ Assigned to ${nextAgentName} & instant notification sent to Agent!`
            : '✅ Agent unassigned'
        );
        setTimeout(() => setSaveNotice(null), 3500);
      }
    } catch {}
  };

  const handleClaimLead = async (userId: string, partnerName: string) => {
    setClaimingId(userId);
    try {
      const res = await fetch('/api/admin/upsell-leads', {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'CLAIM_LEAD',
          userId,
        }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success) {
        await loadUpsellLeads();
        setSaveNotice(`✅ You claimed "${partnerName}"! Contact & convert them to hold this account until next renewal.`);
      } else {
        setSaveNotice(`⚠️ ${data?.error || 'Unable to claim lead.'}`);
      }
      setTimeout(() => setSaveNotice(null), 4000);
    } catch {}
    setClaimingId(null);
  };

  const handleSaveCommissionRate = async (targetAgentId: string) => {
    const rate = Number(editingCommRate[targetAgentId] ?? 10);
    try {
      const res = await fetch('/api/admin/upsell-leads', {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'UPDATE_AGENT_COMMISSION',
          agentId: targetAgentId,
          commissionRatePercent: rate,
        }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success) {
        await loadUpsellLeads();
        setSaveNotice(`✅ Updated commission rate to ${rate}% in Neon DB.`);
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
              ? `✅ Converted & added PKR ${Number(data.record.converted_amount_pkr || 0).toLocaleString()}! Account Holder badge assigned until next renewal.`
              : '✅ Marked Converted & Account Holder badge assigned until next renewal (payment already in Revenue).'
            : `✅ Saved call outcome for ${selectedLead.business_name || selectedLead.full_name || 'Partner'}`
        );
        setSelectedLead(null);
        setTimeout(() => setSaveNotice(null), 4000);
      }
    } catch {}
    setSaving(false);
  };

  if (!isSuperAdmin && !deskEnabled) {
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
              Partner Subscriptions, Expiring Renewals &amp; Lead Conversion Desk
            </span>
            <span className="text-xs text-slate-400">
              {isSuperAdmin
                ? 'Monitor new unsubscribed & expiring partners, assign agents with instant alerts, and audit commissions'
                : `${agentName} · Claim unassigned leads, follow up on expiring renewals & hold converted accounts`}
            </span>
          </div>
          <h2 className="font-heading font-extrabold text-xl">
            New Unsubscribed ({stats.total}) · Expiring / Expired ({stats.expiringCount}) · Converted ({stats.convertedCount})
          </h2>
          <p className="text-xs text-slate-300">
            {isSuperAdmin ? 'Total Converted Subscription Revenue: ' : 'Your Converted Sales Revenue: '}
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
          {isSuperAdmin && (
            <button
              type="button"
              onClick={async () => {
                const next = !deskEnabled;
                setDeskEnabled(next);
                setSubscriptionFollowUpEnabled(next);
                try {
                  const res = await fetch('/api/settings', {
                    method: 'POST',
                    credentials: 'include',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ subscriptionFollowupEnabled: next }),
                  });
                  if (res.ok) {
                    setSaveNotice(
                      next
                        ? '✅ Subscription Follow-Up Desk is now VISIBLE to Agents (saved in Neon DB).'
                        : '🔒 Subscription Follow-Up Desk is now HIDDEN from Agents (saved in Neon DB).'
                    );
                    setTimeout(() => setSaveNotice(null), 3500);
                  }
                } catch {}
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

      {/* View Switcher Tabs (COMMISSIONS strictly Super Admin ONLY) */}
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
          🔥 New Registered &amp; Unsubscribed ({stats.total})
        </button>
        <button
          type="button"
          onClick={() => setDeskViewTab('EXPIRING')}
          className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer transition ${
            deskViewTab === 'EXPIRING'
              ? 'bg-amber-600 text-white shadow-xs'
              : 'bg-white text-amber-900 border border-amber-300 hover:bg-amber-50'
          }`}
        >
          ⏰ Expiring Soon &amp; Renewal Due ({stats.expiringCount})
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
          ✅ Converted / Active Holders ({stats.convertedCount})
        </button>
        {isSuperAdmin && (
          <button
            type="button"
            onClick={() => setDeskViewTab('COMMISSIONS')}
            className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer transition ${
              deskViewTab === 'COMMISSIONS'
                ? 'bg-indigo-700 text-white shadow-xs'
                : 'bg-white text-indigo-800 border border-indigo-200 hover:bg-indigo-50'
            }`}
          >
            💼 Super Admin Only: Agent Commissions &amp; Account Holdings
          </button>
        )}
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="p-3.5 rounded-2xl bg-white border border-slate-200 shadow-2xs">
          <span className="text-[11px] font-bold text-slate-500 block">New Unsubscribed</span>
          <strong className="text-xl font-black text-slate-900">{stats.total}</strong>
        </div>
        <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-300 shadow-2xs">
          <span className="text-[11px] font-bold text-amber-800 block">⏰ Expiring in ≤7 Days</span>
          <strong className="text-xl font-black text-amber-950">{stats.expiringSoonActive}</strong>
        </div>
        <div className="p-3.5 rounded-2xl bg-sky-50 border border-sky-200 shadow-2xs">
          <span className="text-[11px] font-bold text-sky-700 block">Open to Claim</span>
          <strong className="text-xl font-black text-sky-900">{stats.unassignedCount}</strong>
        </div>
        <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 shadow-2xs">
          <span className="text-[11px] font-bold text-emerald-700 block">Converted / Paid</span>
          <strong className="text-xl font-black text-emerald-900">{stats.convertedCount}</strong>
        </div>
        <div className="p-3.5 rounded-2xl bg-emerald-900 text-white border border-emerald-800 shadow-2xs">
          <span className="text-[11px] font-bold text-emerald-300 block">Converted Sales</span>
          <strong className="text-lg font-black">PKR {stats.convertedRevenue.toLocaleString()}</strong>
        </div>
        <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-300 shadow-2xs">
          <span className="text-[11px] font-bold text-rose-800 block">🔴 48h+ SLA Overdue</span>
          <strong className="text-xl font-black text-rose-900">{stats.red48}</strong>
        </div>
      </div>

      {/* Super Admin ONLY: Agent Commission & Monthly Targets Table */}
      {isSuperAdmin && deskViewTab === 'COMMISSIONS' && (
        <div className="p-5 rounded-3xl bg-white border border-slate-200 space-y-4 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-800 border border-indigo-200 text-[10px] font-black uppercase mb-1">
                <ShieldCheck className="w-3 h-3" /> Private to Super Admin Only (Hidden from Agents)
              </div>
              <h3 className="font-extrabold text-base text-slate-900">
                Agent Sales, Commission Payouts &amp; Active Account Holdings
              </h3>
              <p className="text-xs text-slate-500">
                Live Neon DB audit of converted sales, configurable commission %, monthly commission payable, and partners held until their next renewal charge.
              </p>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 uppercase text-[10px]">
                  <th className="py-2 pr-3">Agent</th>
                  <th className="py-2 px-3">Active Held Accounts</th>
                  <th className="py-2 px-3">Assigned / Pending</th>
                  <th className="py-2 px-3">This Month Sales</th>
                  <th className="py-2 px-3">Commission %</th>
                  <th className="py-2 px-3">This Month Commission</th>
                  <th className="py-2 pl-3">All-Time Commission</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {agentTargets.map((ag) => (
                  <tr key={ag.id} className="hover:bg-slate-50">
                    <td className="py-3 pr-3 font-extrabold text-slate-900">{ag.name}</td>
                    <td className="py-3 px-3">
                      <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-900 font-extrabold text-[11px]">
                        🏅 {ag.activeAccountHoldings} active
                      </span>
                    </td>
                    <td className="py-3 px-3 font-semibold">
                      {ag.assigned} assigned · {ag.pending} pending
                      {(ag.yellow > 0 || ag.red > 0) && (
                        <span className="ml-1.5 text-[10px]">
                          {ag.yellow > 0 && <span className="text-amber-600 font-bold">🟡{ag.yellow} </span>}
                          {ag.red > 0 && <span className="text-rose-600 font-bold">🔴{ag.red}</span>}
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3 font-black text-emerald-800">
                      {ag.thisMonthConvertedCount} sales · PKR {ag.thisMonthRevenue.toLocaleString()}
                    </td>
                    <td className="py-3 px-3">
                      <div className="inline-flex items-center gap-1">
                        <input suppressHydrationWarning
                          type="number"
                          min={0}
                          max={100}
                          value={editingCommRate[ag.id] ?? String(ag.commissionRate)}
                          onChange={(e) =>
                            setEditingCommRate((prev) => ({ ...prev, [ag.id]: e.target.value }))
                          }
                          className="w-14 px-2 py-1 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-900"
                        />
                        <span className="font-bold text-slate-500">%</span>
                        <button
                          type="button"
                          onClick={() => handleSaveCommissionRate(ag.id)}
                          className="px-2 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[10px] font-bold cursor-pointer"
                        >
                          Save
                        </button>
                      </div>
                    </td>
                    <td className="py-3 px-3 font-black text-indigo-800">
                      PKR {ag.thisMonthCommissionPkr.toLocaleString()}
                    </td>
                    <td className="py-3 pl-3 font-bold text-slate-700">
                      PKR {ag.totalCommissionPkr.toLocaleString()} ({ag.convertedCount} sales)
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Quick Ownership Filter Bar */}
      {deskViewTab !== 'COMMISSIONS' && (
        <div className="p-4 rounded-2xl bg-white border border-slate-200 space-y-3 shadow-2xs">
          <div className="flex items-center justify-between">
            <h3 className="font-extrabold text-xs text-slate-900 uppercase tracking-wider">
              {isSuperAdmin ? 'Filter by Assigned Agent / Pool' : 'Filter Your Leads vs Open Unassigned Pool'}
            </h3>
            <button
              type="button"
              onClick={() => setAgentFilter('ALL')}
              className="text-[11px] font-bold text-emerald-700 hover:underline cursor-pointer"
            >
              Show All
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
              ✋ Unassigned / Open to Claim ({stats.unassignedCount})
            </button>
            {!isSuperAdmin && (
              <button
                type="button"
                onClick={() => setAgentFilter('MINE')}
                className={`px-3 py-2 rounded-xl border text-xs font-bold cursor-pointer transition ${
                  agentFilter === 'MINE'
                    ? 'bg-emerald-800 text-white border-emerald-800'
                    : 'bg-emerald-50 text-emerald-900 border-emerald-200 hover:bg-emerald-100'
                }`}
              >
                👤 My Claimed &amp; Assigned Leads
              </button>
            )}
            {isSuperAdmin &&
              agentTargets.map((ag) => (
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
                    <span>· Held: {ag.activeAccountHoldings}</span>
                    <span>· Pending: {ag.pending}</span>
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
            <input suppressHydrationWarning
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search partner, phone, city, agent..."
              className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900"
            />
          </div>
          {deskViewTab !== 'CONVERTED' && (
            <select suppressHydrationWarning
              value={listingFilter}
              onChange={(e) => setListingFilter(e.target.value as any)}
              className="p-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800"
            >
              <option value="ALL">All Partner Activity</option>
              <option value="POSTED_LISTING">Posted Listing &amp; Left (Hot Upsell)</option>
              <option value="NO_LISTING">Registered Only (0 Listings)</option>
            </select>
          )}
          <select suppressHydrationWarning
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value as any)}
            className="p-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800"
          >
            <option value="ALL">All Partner Roles</option>
            <option value="LISTER">Car Rental Listers</option>
            <option value="DRIVER">Drivers</option>
            <option value="PROVIDER">Pick &amp; Drop / City / Movers</option>
          </select>
          {deskViewTab !== 'CONVERTED' && (
            <select suppressHydrationWarning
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
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="p-5 rounded-2xl bg-white border border-slate-200 animate-pulse space-y-2">
                <div className="h-4 w-48 bg-slate-200 rounded" />
                <div className="h-3 w-72 bg-slate-100 rounded" />
              </div>
            ))}
          </div>
        ) : filteredLeads.length === 0 ? (
          <div className="p-10 text-center bg-white rounded-3xl border border-slate-200 text-xs text-slate-500">
            No matching partner leads in this view.
          </div>
        ) : (
          <div className="space-y-3">
            {filteredLeads.map((lead) => {
              const sla = getSlaState(lead);
              const statusMeta = getStatusMeta(lead.upsell_status);
              const isPhoneShown = Boolean(revealedPhones[lead.id]);
              const rawPhone = lead.phone || '';
              const maskedPhone = rawPhone.length > 6 ? `${rawPhone.slice(0, 4)}****${rawPhone.slice(-3)}` : rawPhone || 'N/A';
              const holderName = lead.account_holder_agent_name || lead.converted_by_agent_name;
              const holderUntilRaw = lead.holder_until || lead.account_holder_until || lead.subscription_expires_at;
              const isHolderActive = Boolean(
                holderName && (!holderUntilRaw || new Date(holderUntilRaw).getTime() > Date.now())
              );

              const cardBorder =
                lead.lead_bucket === 'EXPIRING_SOON'
                  ? 'border-2 border-amber-400 bg-amber-50/40'
                  : lead.upsell_status === 'CONVERTED'
                  ? 'border-2 border-emerald-400 bg-emerald-50/30'
                  : sla.level === 'RED'
                  ? 'border-2 border-rose-500 bg-rose-50/40'
                  : sla.level === 'YELLOW'
                  ? 'border-2 border-amber-400 bg-amber-50/40'
                  : 'border border-slate-200 bg-white';

              return (
                <div key={lead.id} className={`p-4 rounded-2xl shadow-2xs space-y-3 ${cardBorder}`}>
                  <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3">
                    <div className="space-y-1.5 min-w-0">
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

                        {lead.lead_bucket === 'EXPIRING_SOON' && (
                          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-amber-600 text-white inline-flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            Expiring in {Math.max(0, Number(lead.days_until_expiry ?? 0))} day(s)
                            {lead.subscription_expires_at
                              ? ` (${new Date(lead.subscription_expires_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })})`
                              : ''}
                          </span>
                        )}

                        {lead.lead_bucket === 'EXPIRED' && (
                          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-rose-700 text-white">
                            ⚠️ Subscription Expired
                            {lead.subscription_expires_at
                              ? ` (${new Date(lead.subscription_expires_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })})`
                              : ''}
                          </span>
                        )}

                        {lead.upsell_status === 'CONVERTED' && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-700 text-white">
                            💰 PKR {Number(lead.converted_amount_pkr || lead.subscription_amount_pkr || 0).toLocaleString()} ·{' '}
                            {lead.converted_plan_name || lead.subscription_plan_name || 'Paid'}
                          </span>
                        )}

                        {isHolderActive && (
                          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-indigo-700 text-white inline-flex items-center gap-1">
                            <Award className="w-3 h-3" />
                            Account Holder: {holderName}
                            {holderUntilRaw
                              ? ` (until ${new Date(holderUntilRaw).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })})`
                              : ''}
                          </span>
                        )}

                        {isSuperAdmin && lead.upsell_status === 'CONVERTED' && Number(lead.commission_amount_pkr || 0) > 0 && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-purple-100 text-purple-900 border border-purple-300">
                            🔒 Comm ({lead.commission_rate_percent || 10}%): PKR {Number(lead.commission_amount_pkr).toLocaleString()}
                          </span>
                        )}

                        {lead.listing_count > 0 && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-100 text-sky-800 border border-sky-200">
                            🚗 {lead.listing_count} Listing{lead.listing_count > 1 ? 's' : ''} ({lead.latest_listing_title || 'Active'})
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
                        {lead.assigned_agent_name ? (
                          <span>
                            {lead.claimed_by_agent ? '✋ Claimed by ' : 'Assigned to '}
                            <strong className="text-slate-800">{lead.assigned_agent_name}</strong>
                            {lead.assigned_at ? ` on ${new Date(lead.assigned_at).toLocaleDateString()}` : ''}
                          </span>
                        ) : (
                          <span className="text-amber-700 font-bold">Unassigned — open for Agent takeover</span>
                        )}
                        {lead.payment_mode && (
                          <span className="text-emerald-800 font-semibold">
                            Method: {lead.payment_mode} · TID:{' '}
                            <strong className={isPendingTransactionRef(lead.transaction_ref) ? 'text-amber-700' : 'font-mono'}>
                              {formatTransactionRefDisplay(lead.transaction_ref)}
                            </strong>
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
                      {isSuperAdmin && (lead.upsell_status !== 'CONVERTED' || lead.lead_bucket === 'EXPIRING_SOON') && (
                        <select suppressHydrationWarning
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

                      {!isSuperAdmin && !lead.assigned_agent_id && lead.upsell_status !== 'CONVERTED' && (
                        <button
                          type="button"
                          disabled={claimingId === lead.id}
                          onClick={() => handleClaimLead(lead.id, lead.business_name || lead.full_name || 'Partner')}
                          className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                        >
                          <Hand className="w-3.5 h-3.5" />
                          <span>{claimingId === lead.id ? 'Claiming...' : 'Take Over / Claim Lead'}</span>
                        </button>
                      )}

                      {rawPhone && (
                        <a
                          href={`https://wa.me/${rawPhone.replace(/[^0-9]/g, '')}?text=${encodeURIComponent(
                            lead.lead_bucket === 'EXPIRING_SOON'
                              ? `Assalam-o-Alaikum ${lead.full_name || 'Partner'}! This is ${agentName} from GoRido. Your partner subscription is expiring soon — let us help you renew smoothly so your listings stay active!`
                              : `Assalam-o-Alaikum ${lead.full_name || 'Partner'}! This is ${agentName} from GoRido. We noticed you registered${lead.listing_count > 0 ? ` and posted "${lead.latest_listing_title}"` : ''} — let us help you activate your partner subscription!`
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
                          setTxRef(
                            lead.transaction_ref && !isPendingTransactionRef(lead.transaction_ref)
                              ? lead.transaction_ref
                              : ''
                          );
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
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="rido-app-sheet bg-white rounded-t-3xl sm:rounded-3xl sm:max-w-md w-full p-6 shadow-2xl space-y-4 max-h-[90dvh] overflow-y-auto rido-scroll-emerald">
            <div className="w-10 h-1.5 rounded-full bg-slate-200 mx-auto -mt-2 mb-1 sm:hidden" />
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="font-extrabold text-base text-slate-900">
                  Update Call Status: {selectedLead.business_name || selectedLead.full_name}
                </h3>
                <p className="text-xs text-slate-500">
                  Mark call progress or conversion. Converted accounts assign your Account Holder badge until next renewal.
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
              <select suppressHydrationWarning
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
                    : ' (Will record in Neon DB Revenue & assign Account Holder badge)'}
                </p>
                {plans.length > 0 && (
                  <div>
                    <label className="text-[11px] font-bold text-slate-700 block mb-1">Subscription Package</label>
                    <select suppressHydrationWarning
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
                  <select suppressHydrationWarning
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
                  <input suppressHydrationWarning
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
              <input suppressHydrationWarning
                type="date"
                value={followUpDate}
                onChange={(e) => setFollowUpDate(e.target.value)}
                className="w-full p-2.5 rounded-xl border border-slate-300 bg-slate-50 text-xs text-slate-900"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1.5">Call Notes / Partner Feedback</label>
              <textarea suppressHydrationWarning
                rows={3}
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                placeholder="e.g. Partner requested renewal assistance or 7-day extension..."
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
