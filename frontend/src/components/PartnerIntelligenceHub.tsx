'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Download,
  ExternalLink,
  Lightbulb,
  MapPin,
  Phone,
  RefreshCw,
  Search,
  Store,
  TrendingUp,
  UserSearch,
  Users,
  Wallet,
} from 'lucide-react';
import { WhatsAppIcon } from '@/components/WhatsAppIcon';
import { BlueVerifiedBadge } from '@/components/BlueVerifiedBadge';
import { PartnerRentalLedgerHub } from '@/components/PartnerRentalLedgerHub';

interface DiagnosticItem {
  severity: 'CRITICAL' | 'WARN' | 'TIP';
  issue: string;
  recommendation: string;
}

interface PartnerIntelRow {
  id: string;
  name: string;
  businessName: string;
  phone: string;
  email: string;
  city: string;
  role: string;
  providerSubtype: string | null;
  createdAt: string;
  showroomToken: string;
  showroomPath: string;
  isShowroomLive: boolean;
  subscription: {
    isActive: boolean;
    status: string;
    planName: string;
    expiresAt: string | null;
    verifiedBadge: boolean;
    featuredQuota: number;
    weeklyBoostQuota: number;
  };
  inventory: {
    total: number;
    live: number;
    pending: number;
    paused: number;
    featured: number;
    missingPhotos: number;
  };
  performance30d: {
    views: number;
    whatsapp: number;
    calls: number;
    chats: number;
    bookingClicks: number;
    onlineBookings: number;
    totalLeads: number;
    conversionPct: number;
  };
  business: {
    totalOnlineBookings: number;
    confirmedBookings: number;
    onlineRevenuePkr: number;
    ledgerEntries: number;
    activeCustodyCount: number;
    monthKhataSalesPkr: number;
    totalKhataSalesPkr: number;
    combinedRevenuePkr: number;
    lastActivityAt: string | null;
  };
  healthStatus: 'THRIVING' | 'ACTIVE_NO_LEADS' | 'NEEDS_SETUP' | 'INACTIVE_SUB';
  diagnostics: DiagnosticItem[];
}

interface IntelSummary {
  totalPartners: number;
  activeSubscribers: number;
  liveShowrooms: number;
  zeroLeadActivePartners: number;
  inactiveSubPartners: number;
  usingSalesKhataCount: number;
  activeVehiclesInCustody: number;
  monthKhataRevenuePkr: number;
  totalCombinedBusinessPkr: number;
}

function roleLabel(role: string, subtype: string | null): string {
  if (role === 'DRIVER') return 'Captain / Driver';
  if (role === 'PROVIDER') {
    if (subtype === 'PICK_AND_DROP') return 'Pick & Drop Shuttle';
    if (subtype === 'CITY_TO_CITY') return 'City-to-City Operator';
    if (subtype === 'COMMERCIAL_CARGO') return 'Home Shifting & Movers';
    return 'Transport Provider';
  }
  return 'Rent-a-Car Fleet';
}

function resolvePartnerServiceCategory(role: string, subtype: string | null): string {
  if (role === 'DRIVER') return 'HIRE_A_DRIVER';
  if (role === 'PROVIDER') {
    if (subtype === 'CITY_TO_CITY') return 'CITY_TO_CITY';
    if (subtype === 'PICK_AND_DROP') return 'PICK_AND_DROP';
    if (subtype === 'COMMERCIAL_CARGO') return 'HOME_SHIFTING';
  }
  return 'RENT_A_CAR';
}

export function PartnerIntelligenceHub({ darkTheme = false }: { darkTheme?: boolean }) {
  const [subView, setSubView] = useState<'PARTNERS' | 'GLOBAL_SALES_LOG'>('PARTNERS');
  const [selectedPartnerForLedger, setSelectedPartnerForLedger] = useState<PartnerIntelRow | null>(
    null
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [summary, setSummary] = useState<IntelSummary>({
    totalPartners: 0,
    activeSubscribers: 0,
    liveShowrooms: 0,
    zeroLeadActivePartners: 0,
    inactiveSubPartners: 0,
    usingSalesKhataCount: 0,
    activeVehiclesInCustody: 0,
    monthKhataRevenuePkr: 0,
    totalCombinedBusinessPkr: 0,
  });
  const [partners, setPartners] = useState<PartnerIntelRow[]>([]);

  const [searchQuery, setSearchQuery] = useState('');
  const [healthFilter, setHealthFilter] = useState<
    'ALL' | 'ZERO_LEADS' | 'THRIVING' | 'INACTIVE_SUB' | 'USING_SALES_LOG'
  >('ALL');
  const [roleFilter, setRoleFilter] = useState<'ALL' | 'LISTER' | 'DRIVER' | 'PROVIDER'>('ALL');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/partner-intelligence?t=${Date.now()}`, {
        credentials: 'include',
        cache: 'no-store',
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        setError(json?.error || 'Could not load Partner Intelligence.');
        setLoading(false);
        return;
      }
      setSummary(json.summary);
      setPartners(Array.isArray(json.partners) ? json.partners : []);
      setError(null);
    } catch {
      setError('Network error while loading Partner Intelligence.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filteredPartners = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return partners.filter((p) => {
      if (roleFilter !== 'ALL' && p.role !== roleFilter) return false;
      if (
        healthFilter === 'ZERO_LEADS' &&
        p.healthStatus !== 'ACTIVE_NO_LEADS' &&
        p.healthStatus !== 'NEEDS_SETUP'
      ) {
        return false;
      }
      if (healthFilter === 'THRIVING' && p.healthStatus !== 'THRIVING') return false;
      if (healthFilter === 'INACTIVE_SUB' && p.healthStatus !== 'INACTIVE_SUB') return false;
      if (healthFilter === 'USING_SALES_LOG' && p.business.ledgerEntries === 0) return false;

      if (q) {
        const hay = `${p.businessName} ${p.name} ${p.phone} ${p.email} ${p.city} ${p.showroomToken}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [partners, roleFilter, healthFilter, searchQuery]);

  const handleExportCsv = () => {
    const headers = [
      'Business Name',
      'Owner Name',
      'Role',
      'City',
      'Phone',
      'Showroom Token',
      'Subscription Status',
      'Plan',
      'Live Listings',
      'Pending Listings',
      '30d Views',
      '30d Leads',
      'Online Bookings',
      'Sales Log Entries',
      'Active Records',
      'Monthly Direct Sales (PKR)',
      'Combined Business (PKR)',
      'Health Status',
      'Diagnostics & Guidance',
    ];
    const rows = filteredPartners.map((p) => [
      p.businessName,
      p.name,
      roleLabel(p.role, p.providerSubtype),
      p.city,
      p.phone,
      p.showroomToken,
      p.subscription.status,
      p.subscription.planName,
      String(p.inventory.live),
      String(p.inventory.pending),
      String(p.performance30d.views),
      String(p.performance30d.totalLeads),
      String(p.business.totalOnlineBookings),
      String(p.business.ledgerEntries),
      String(p.business.activeCustodyCount),
      String(p.business.monthKhataSalesPkr),
      String(p.business.combinedRevenuePkr),
      p.healthStatus,
      p.diagnostics.map((d) => `${d.issue} -> ${d.recommendation}`).join(' | '),
    ]);
    const csv = [headers, ...rows]
      .map((row) => row.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rido-partner-intelligence-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const buildGuidanceWhatsAppUrl = (p: PartnerIntelRow) => {
    const cleanPhone = String(p.phone || '').replace(/\D/g, '');
    const waPhone = cleanPhone.startsWith('0') ? `92${cleanPhone.slice(1)}` : cleanPhone;
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://rido.pk';
    const topTips = p.diagnostics
      .slice(0, 2)
      .map((d, idx) => `${idx + 1}. ${d.recommendation}`)
      .join('\n');
    const msg =
      `Hello ${p.name} (${p.businessName})!\n\n` +
      `This is the GoRido Partner Success Desk checking in on your ${p.city} profile.\n` +
      `Your encrypted public showroom link: ${origin}${p.showroomPath}\n\n` +
      (topTips
        ? `Quick tips to boost your bookings & leads this week:\n${topTips}\n\n`
        : `Your showroom is active with ${p.performance30d.totalLeads} recent leads! Remember you can also log direct bookings & customer ID photos in your Sales Log & Customer Finder.\n\n`) +
      `Reply here anytime if you need help from our team.`;
    return `https://wa.me/${waPhone}?text=${encodeURIComponent(msg)}`;
  };

  const cardBg = darkTheme
    ? 'bg-slate-900 border-slate-800 text-slate-100'
    : 'bg-white border-slate-200 text-slate-900';
  const subCardBg = darkTheme
    ? 'bg-slate-950/80 border-slate-800 text-slate-200'
    : 'bg-slate-50 border-slate-200/90 text-slate-800';

  return (
    <div className="space-y-4 font-sans">
      {/* Top Command Header & Mode Switcher */}
      <div className="bg-slate-900 bg-gradient-to-br from-slate-900 via-slate-900 to-emerald-950 text-white rounded-2xl border border-emerald-500/25 shadow-md p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-3.5">
        <div className="min-w-0">
          <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400 block">
            Partner Success, Showroom &amp; Sales Log Oversight
          </span>
          <h2 className="text-lg sm:text-xl font-bold mt-0.5">
            Partner Intelligence, Coaching &amp; Customer Finder
          </h2>
          <p className="text-xs text-slate-300 mt-1 leading-relaxed">
            Monitor partner activity, diagnose 0-lead accounts with 1-tap coaching, and inspect each partner&apos;s Sales Log, uploaded customer documents, and date/time Customer Finder records.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="w-full sm:w-auto flex items-center bg-black/35 p-1 rounded-xl border border-white/10 overflow-x-auto no-scrollbar">
            <button
              type="button"
              onClick={() => {
                setSelectedPartnerForLedger(null);
                setSubView('PARTNERS');
              }}
              className={`flex-1 sm:flex-none shrink-0 px-3 py-1.5 rounded-lg text-xs font-semibold transition flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer ${
                subView === 'PARTNERS'
                  ? 'bg-emerald-600 text-white shadow-xs font-bold'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <TrendingUp className="w-3.5 h-3.5 shrink-0" />
              <span>Partner Profiles</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setSelectedPartnerForLedger(null);
                setSubView('GLOBAL_SALES_LOG');
              }}
              className={`flex-1 sm:flex-none shrink-0 px-3 py-1.5 rounded-lg text-xs font-semibold transition flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer ${
                subView === 'GLOBAL_SALES_LOG'
                  ? 'bg-amber-500 text-slate-950 shadow-xs font-bold'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <UserSearch className="w-3.5 h-3.5 shrink-0" />
              <span>Sales Logs &amp; Finder</span>
            </button>
          </div>

          {subView === 'PARTNERS' && (
            <>
              <button
                type="button"
                onClick={handleExportCsv}
                className="h-9 px-3 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer border border-white/15"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export CSV</span>
              </button>
              <button
                type="button"
                onClick={() => void loadData()}
                className="h-9 px-3 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer border border-white/15"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                <span>Refresh</span>
              </button>
            </>
          )}
        </div>
      </div>

      {subView === 'GLOBAL_SALES_LOG' ? (
        <div className="bg-white text-slate-900 rounded-2xl p-3 sm:p-4 border border-slate-200 shadow-2xs space-y-3">
          {selectedPartnerForLedger && (
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100 flex-wrap">
              <div className="text-xs text-slate-600">
                Viewing records for partner:{' '}
                <strong className="text-slate-900">
                  {selectedPartnerForLedger.businessName}
                </strong>{' '}
                ({roleLabel(selectedPartnerForLedger.role, selectedPartnerForLedger.providerSubtype)})
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedPartnerForLedger(null);
                  setSubView('PARTNERS');
                }}
                className="h-8 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to Partner Profiles</span>
              </button>
            </div>
          )}

          <PartnerRentalLedgerHub
            isStaffView={true}
            serviceCategory={
              selectedPartnerForLedger
                ? resolvePartnerServiceCategory(
                    selectedPartnerForLedger.role,
                    selectedPartnerForLedger.providerSubtype
                  )
                : 'RENT_A_CAR'
            }
            partnerIdFilter={selectedPartnerForLedger?.id}
            partnerDisplayName={selectedPartnerForLedger?.businessName}
          />
        </div>
      ) : (
        <>
          {error && (
            <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold">
              {error}
            </div>
          )}

          {/* KPI Summary Grid */}
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-2.5">
            <button
              type="button"
              onClick={() => setHealthFilter('ALL')}
              className={`p-3.5 rounded-2xl border text-left transition cursor-pointer ${cardBg}`}
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-slate-400">Total Partners</span>
                <Users className="w-4 h-4 text-emerald-500" />
              </div>
              <span className="text-xl font-bold block mt-1">{summary.totalPartners}</span>
              <span className="text-[10px] text-emerald-500 font-semibold block mt-0.5">
                {summary.activeSubscribers} active subscribers
              </span>
            </button>

            <button
              type="button"
              onClick={() => setHealthFilter('THRIVING')}
              className={`p-3.5 rounded-2xl border text-left transition cursor-pointer ${cardBg}`}
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-slate-400">Live Showrooms</span>
                <Store className="w-4 h-4 text-teal-500" />
              </div>
              <span className="text-xl font-bold block mt-1">{summary.liveShowrooms}</span>
              <span className="text-[10px] text-slate-400 font-medium block mt-0.5">
                Encrypted sp-... links active
              </span>
            </button>

            <button
              type="button"
              onClick={() => setHealthFilter('ZERO_LEADS')}
              className={`p-3.5 rounded-2xl border text-left transition cursor-pointer ${
                healthFilter === 'ZERO_LEADS'
                  ? 'bg-amber-500/15 border-amber-500 text-amber-500'
                  : cardBg
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-amber-500">Needs Guidance (0 Leads)</span>
                <Lightbulb className="w-4 h-4 text-amber-500" />
              </div>
              <span className="text-xl font-bold block mt-1">{summary.zeroLeadActivePartners}</span>
              <span className="text-[10px] text-amber-500 font-semibold block mt-0.5">
                Active sub · needs coaching
              </span>
            </button>

            <button
              type="button"
              onClick={() => setHealthFilter('USING_SALES_LOG')}
              className={`p-3.5 rounded-2xl border text-left transition cursor-pointer ${cardBg}`}
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-slate-400">Sales Log &amp; Records</span>
                <BookOpen className="w-4 h-4 text-sky-500" />
              </div>
              <span className="text-xl font-bold block mt-1">
                {summary.activeVehiclesInCustody} Active
              </span>
              <span className="text-[10px] text-sky-500 font-semibold block mt-0.5">
                {summary.usingSalesKhataCount} partners logging sales
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setSelectedPartnerForLedger(null);
                setSubView('GLOBAL_SALES_LOG');
              }}
              className={`p-3.5 rounded-2xl border text-left transition cursor-pointer col-span-2 lg:col-span-1 ${cardBg}`}
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-slate-400">Partner Sales Volume</span>
                <Wallet className="w-4 h-4 text-emerald-500" />
              </div>
              <span className="text-lg sm:text-xl font-bold block mt-1 truncate">
                PKR {Math.round(summary.totalCombinedBusinessPkr).toLocaleString()}
              </span>
              <span className="text-[10px] text-emerald-500 font-semibold block mt-0.5 truncate">
                This month logged: PKR {Math.round(summary.monthKhataRevenuePkr).toLocaleString()}
              </span>
            </button>
          </div>

          {/* Search & Filter Controls */}
          <div className={`p-3.5 rounded-2xl border space-y-3 ${cardBg}`}>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input suppressHydrationWarning
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search partner by business name, owner, phone, city, or sp-... token..."
                  className={`w-full h-9 pl-9 pr-3 rounded-xl border text-xs outline-none ${
                    darkTheme
                      ? 'bg-slate-950 border-slate-800 text-white focus:border-emerald-500'
                      : 'bg-slate-50 border-slate-200 text-slate-900 focus:border-emerald-600'
                  }`}
                />
              </div>

              <select suppressHydrationWarning
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value as any)}
                className={`h-9 px-3 rounded-xl border text-xs font-semibold outline-none cursor-pointer ${
                  darkTheme
                    ? 'bg-slate-950 border-slate-800 text-white'
                    : 'bg-slate-50 border-slate-200 text-slate-800'
                }`}
              >
                <option value="ALL">All Partner Roles</option>
                <option value="LISTER">Rent-a-Car Fleets</option>
                <option value="DRIVER">Independent Captains</option>
                <option value="PROVIDER">Shuttles, Intercity &amp; Movers</option>
              </select>
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
              {[
                { id: 'ALL', label: `All Partners (${partners.length})` },
                {
                  id: 'ZERO_LEADS',
                  label: `Needs Guidance / 0 Leads (${summary.zeroLeadActivePartners})`,
                },
                { id: 'THRIVING', label: 'Receiving Leads' },
                {
                  id: 'USING_SALES_LOG',
                  label: `Using Sales Log (${summary.usingSalesKhataCount})`,
                },
                {
                  id: 'INACTIVE_SUB',
                  label: `Unsubscribed / Expired (${summary.inactiveSubPartners})`,
                },
              ].map((pill) => {
                const active = healthFilter === pill.id;
                return (
                  <button
                    key={pill.id}
                    type="button"
                    onClick={() => setHealthFilter(pill.id as any)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                      active
                        ? 'bg-emerald-600 text-white shadow-2xs'
                        : darkTheme
                        ? 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {pill.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Partner Cards */}
          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((sk) => (
                <div key={sk} className={`p-4 rounded-2xl border animate-pulse space-y-3 ${cardBg}`}>
                  <div className="h-4 w-52 bg-slate-300/30 rounded" />
                  <div className="h-3 w-72 bg-slate-300/20 rounded" />
                  <div className="grid grid-cols-4 gap-2">
                    <div className="h-12 bg-slate-300/20 rounded-xl" />
                    <div className="h-12 bg-slate-300/20 rounded-xl" />
                    <div className="h-12 bg-slate-300/20 rounded-xl" />
                    <div className="h-12 bg-slate-300/20 rounded-xl" />
                  </div>
                </div>
              ))}
            </div>
          ) : filteredPartners.length === 0 ? (
            <div className={`p-8 rounded-2xl border text-center text-xs text-slate-400 ${cardBg}`}>
              No partner accounts match the current filter.
            </div>
          ) : (
            <div className="space-y-3">
              {filteredPartners.map((p) => {
                const isExpanded = expandedId === p.id;
                const badgeCls =
                  p.healthStatus === 'THRIVING'
                    ? 'bg-emerald-500/15 text-emerald-500 border-emerald-500/30'
                    : p.healthStatus === 'ACTIVE_NO_LEADS' || p.healthStatus === 'NEEDS_SETUP'
                    ? 'bg-amber-500/15 text-amber-500 border-amber-500/30'
                    : 'bg-rose-500/15 text-rose-400 border-rose-500/30';
                const badgeText =
                  p.healthStatus === 'THRIVING'
                    ? 'Generating Leads'
                    : p.healthStatus === 'NEEDS_SETUP'
                    ? '0 Live Listings'
                    : p.healthStatus === 'ACTIVE_NO_LEADS'
                    ? '0 Leads · Needs Coaching'
                    : 'Subscription Inactive';

                return (
                  <div key={p.id} className={`p-4 rounded-2xl border shadow-2xs space-y-3 ${cardBg}`}>
                    {/* Top Row */}
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2.5">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="font-bold text-sm sm:text-base truncate">
                            {p.businessName}
                          </h3>
                          <BlueVerifiedBadge
                            verified={p.subscription.verifiedBadge}
                            showText
                            size={13}
                          />
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${badgeCls}`}
                          >
                            {badgeText}
                          </span>
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-sky-500/15 text-sky-500 border border-sky-500/25">
                            {roleLabel(p.role, p.providerSubtype)}
                          </span>
                        </div>
                        <div className="flex items-center gap-2.5 flex-wrap text-[11px] text-slate-400 mt-1">
                          <span>
                            Owner:{' '}
                            <strong className={darkTheme ? 'text-slate-200' : 'text-slate-700'}>
                              {p.name}
                            </strong>
                          </span>
                          <span>·</span>
                          <span className="inline-flex items-center gap-0.5">
                            <MapPin className="w-3 h-3" />
                            {p.city}
                          </span>
                          {p.phone && (
                            <>
                              <span>·</span>
                              <span className="font-mono">{p.phone}</span>
                            </>
                          )}
                          <span>·</span>
                          <span>
                            Plan:{' '}
                            <strong
                              className={
                                p.subscription.isActive ? 'text-emerald-500' : 'text-amber-500'
                              }
                            >
                              {p.subscription.planName} ({p.subscription.status})
                            </strong>
                          </span>
                        </div>
                      </div>

                      {/* Quick Action Buttons */}
                      <div className="flex items-center gap-1.5 flex-wrap shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedPartnerForLedger(p);
                            setSubView('GLOBAL_SALES_LOG');
                          }}
                          className="h-8 px-2.5 rounded-xl bg-sky-600/15 hover:bg-sky-600/25 text-sky-600 border border-sky-500/30 text-[11px] font-semibold inline-flex items-center gap-1 transition cursor-pointer"
                          title="Inspect this partner's Sales Log, uploaded photos & Customer Finder"
                        >
                          <UserSearch className="w-3.5 h-3.5" />
                          <span>Sales Log ({p.business.ledgerEntries})</span>
                        </button>

                        <Link
                          href={p.showroomPath}
                          target="_blank"
                          className="h-8 px-2.5 rounded-xl bg-emerald-600/15 hover:bg-emerald-600/25 text-emerald-600 border border-emerald-500/30 text-[11px] font-semibold inline-flex items-center gap-1 transition"
                          title="Open Partner Encrypted Public Showroom"
                        >
                          <Store className="w-3.5 h-3.5" />
                          <span className="font-mono">{p.showroomToken}</span>
                          <ExternalLink className="w-3 h-3" />
                        </Link>

                        {p.phone && (
                          <a
                            href={buildGuidanceWhatsAppUrl(p)}
                            target="_blank"
                            rel="noreferrer"
                            className="h-8 px-3 rounded-xl bg-[#25D366] hover:bg-[#1EBE5D] text-white text-[11px] font-semibold inline-flex items-center gap-1.5 shadow-2xs transition"
                          >
                            <WhatsAppIcon className="w-3.5 h-3.5" />
                            <span>Guide Partner</span>
                          </a>
                        )}

                        <button
                          type="button"
                          onClick={() => setExpandedId(isExpanded ? null : p.id)}
                          className={`h-8 px-2.5 rounded-xl border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition ${subCardBg}`}
                        >
                          <span>{isExpanded ? 'Less' : 'Details'}</span>
                          {isExpanded ? (
                            <ChevronUp className="w-3.5 h-3.5" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </div>

                    {/* 4 Compact Metrics Strip */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                      <div className={`p-2.5 rounded-xl border ${subCardBg}`}>
                        <span className="text-[10px] text-slate-400 font-medium block">
                          Inventory &amp; Ads
                        </span>
                        <span className="font-bold text-sm block mt-0.5">
                          {p.inventory.live} Live / {p.inventory.total} Total
                        </span>
                        <span className="text-[10px] text-slate-400 block">
                          {p.inventory.pending} pending · {p.inventory.featured} featured
                        </span>
                      </div>

                      <div className={`p-2.5 rounded-xl border ${subCardBg}`}>
                        <span className="text-[10px] text-slate-400 font-medium block">
                          30d Views → Leads
                        </span>
                        <span className="font-bold text-sm block mt-0.5">
                          {p.performance30d.views} Views → {p.performance30d.totalLeads} Leads
                        </span>
                        <span className="text-[10px] text-slate-400 block">
                          WA: {p.performance30d.whatsapp} · Call: {p.performance30d.calls} · Chat:{' '}
                          {p.performance30d.chats}
                        </span>
                      </div>

                      <div className={`p-2.5 rounded-xl border ${subCardBg}`}>
                        <span className="text-[10px] text-slate-400 font-medium block">
                          Online Bookings
                        </span>
                        <span className="font-bold text-sm block mt-0.5">
                          {p.business.totalOnlineBookings} ({p.business.confirmedBookings} Confirmed)
                        </span>
                        <span className="text-[10px] text-emerald-500 font-semibold block">
                          PKR {Math.round(p.business.onlineRevenuePkr).toLocaleString()}
                        </span>
                      </div>

                      <div className={`p-2.5 rounded-xl border ${subCardBg}`}>
                        <span className="text-[10px] text-slate-400 font-medium block">
                          Sales Log &amp; Customer Records
                        </span>
                        <span className="font-bold text-sm block mt-0.5">
                          {p.business.ledgerEntries} Entries ({p.business.activeCustodyCount} Active)
                        </span>
                        <span className="text-[10px] text-sky-500 font-semibold block">
                          Month: PKR {Math.round(p.business.monthKhataSalesPkr).toLocaleString()}
                        </span>
                      </div>
                    </div>

                    {/* Diagnostic Reasons & Actionable Coaching */}
                    {p.diagnostics.length > 0 && (
                      <div
                        className={`p-3 rounded-xl border space-y-1.5 ${
                          darkTheme
                            ? 'bg-amber-950/25 border-amber-800/50'
                            : 'bg-amber-50/70 border-amber-200'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 text-[11px] font-bold text-amber-600">
                          <Lightbulb className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            Automated Diagnostics &amp; Partner Coaching ({p.diagnostics.length})
                          </span>
                        </div>
                        <div className="space-y-1.5">
                          {p.diagnostics
                            .slice(0, isExpanded ? p.diagnostics.length : 2)
                            .map((d, idx) => (
                              <div
                                key={idx}
                                className="text-[11px] leading-snug flex items-start gap-2"
                              >
                                <span
                                  className={`px-1.5 py-0.2 rounded text-[9px] font-bold uppercase shrink-0 mt-0.5 ${
                                    d.severity === 'CRITICAL'
                                      ? 'bg-rose-600 text-white'
                                      : d.severity === 'WARN'
                                      ? 'bg-amber-500 text-slate-950'
                                      : 'bg-sky-600 text-white'
                                  }`}
                                >
                                  {d.severity}
                                </span>
                                <div>
                                  <strong
                                    className={darkTheme ? 'text-amber-200' : 'text-slate-900'}
                                  >
                                    {d.issue}:
                                  </strong>{' '}
                                  <span
                                    className={darkTheme ? 'text-slate-300' : 'text-slate-700'}
                                  >
                                    {d.recommendation}
                                  </span>
                                </div>
                              </div>
                            ))}
                        </div>
                      </div>
                    )}

                    {/* Expanded Deep Audit Breakdown */}
                    {isExpanded && (
                      <div className={`p-3.5 rounded-xl border text-xs space-y-2.5 ${subCardBg}`}>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                          <div>
                            <span className="text-[10px] text-slate-400 block">
                              Encrypted Public Showroom Path
                            </span>
                            <span className="font-mono font-semibold text-emerald-600">
                              {p.showroomPath}
                            </span>
                          </div>
                          <div>
                            <span className="text-[10px] text-slate-400 block">Package Quotas</span>
                            <span className="font-semibold">
                              Featured: {p.subscription.featuredQuota} · Weekly Boosts:{' '}
                              {p.subscription.weeklyBoostQuota}
                            </span>
                          </div>
                          <div>
                            <span className="text-[10px] text-slate-400 block">
                              All-Time Combined Business
                            </span>
                            <span className="font-bold text-emerald-600">
                              PKR {Math.round(p.business.combinedRevenuePkr).toLocaleString()} (Online
                              + Direct Sales Log)
                            </span>
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-500/20">
                          <span className="text-[11px] text-slate-400">
                            Joined:{' '}
                            {p.createdAt
                              ? new Date(p.createdAt).toLocaleDateString('en-GB')
                              : '—'}{' '}
                            · Last Activity:{' '}
                            {p.business.lastActivityAt
                              ? new Date(p.business.lastActivityAt).toLocaleString('en-GB')
                              : '—'}
                          </span>
                          <div className="flex items-center gap-2">
                            {p.phone && (
                              <a
                                href={`tel:${p.phone}`}
                                className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-semibold text-[11px] inline-flex items-center gap-1"
                              >
                                <Phone className="w-3 h-3" />
                                <span>Call Partner</span>
                              </a>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedPartnerForLedger(p);
                                setSubView('GLOBAL_SALES_LOG');
                              }}
                              className="px-3 py-1.5 rounded-lg bg-gr-fill hover:bg-gr-fill-hover text-white font-semibold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                            >
                              <UserSearch className="w-3 h-3" />
                              <span>Open Partner Sales Log &amp; Uploads</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}
