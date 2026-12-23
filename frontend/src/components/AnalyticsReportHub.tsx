'use client';

import React, { useState, useEffect, useMemo } from 'react';
import {
  BarChart2,
  TrendingUp,
  Download,
  Phone,
  MessageCircle,
  Eye,
  Calendar,
  CheckCircle2,
  Search,
  ArrowUpRight,
  Lock,
  Globe,
  MessagesSquare,
} from 'lucide-react';
import {
  getAllLeads,
  MarketplaceLead,
  getGlobalListerInquiryStats,
  getAllIpInquiries,
  IpInquiryRecord,
} from '@/data/activityTracker';
import {
  ListingActionMetrics,
  getListingMetricsForRole,
  downloadAnalyticsCSV,
  claimLeadByStaff,
} from '@/data/analyticsEngine';
import { getRoleTheme, RoleThemeTone } from '@/lib/roleTheme';

interface AnalyticsReportHubProps {
  role: 'SUPER_ADMIN' | 'AGENT' | 'LISTER' | 'DRIVER' | 'PROVIDER';
  themeTone?: RoleThemeTone;
  serviceSubtype?: 'CITY_TO_CITY' | 'PICK_AND_DROP' | 'COMMERCIAL_CARGO';
  viewerName?: string;
  viewerPhone?: string;
  agentStaffId?: string;
  accentColor?: string;
  allowExport?: boolean;
  allowClaim?: boolean;
}

function resolveToneFromProps(
  role: AnalyticsReportHubProps['role'],
  themeTone?: RoleThemeTone,
  serviceSubtype?: AnalyticsReportHubProps['serviceSubtype'],
  accentColor?: string
): RoleThemeTone {
  if (themeTone) return themeTone;
  if (role === 'DRIVER') return 'sky';
  if (role === 'PROVIDER') {
    if (serviceSubtype === 'CITY_TO_CITY') return 'teal';
    if (serviceSubtype === 'PICK_AND_DROP') return 'violet';
    if (serviceSubtype === 'COMMERCIAL_CARGO') return 'orange';
    const hex = String(accentColor || '').toUpperCase();
    if (hex.includes('0D9488') || hex.includes('14B8A6')) return 'teal';
    if (hex.includes('7C3AED') || hex.includes('6D28D9')) return 'violet';
    if (hex.includes('C2410C') || hex.includes('9A3412') || hex.includes('D97706')) return 'orange';
  }
  return 'emerald';
}

function getRoleAnalyticsLabels(
  role: AnalyticsReportHubProps['role'],
  subtype?: AnalyticsReportHubProps['serviceSubtype']
) {
  if (role === 'SUPER_ADMIN') {
    return {
      title: 'Platform Traffic & Lead Analytics',
      subtitle: 'Real-time marketplace views, WhatsApp/call handoffs, chats, and conversion metrics.',
      itemSingular: 'listing',
      itemPlural: 'listings',
      emptyHint: 'Marketplace listing views and customer inquiry clicks appear here automatically.',
    };
  }
  if (role === 'AGENT') {
    return {
      title: 'Operations & Lead Analytics',
      subtitle: 'Track live listing views, customer contact clicks, and inquiry conversions.',
      itemSingular: 'listing',
      itemPlural: 'listings',
      emptyHint: 'Assigned marketplace listing metrics and customer clicks appear here.',
    };
  }
  if (role === 'DRIVER') {
    return {
      title: 'Captain Profile & Hire Analytics',
      subtitle: 'See how many clients viewed your profile and tapped WhatsApp, Call, or Hire.',
      itemSingular: 'captain profile',
      itemPlural: 'captain listings',
      emptyHint:
        'Share your Public Captain Link or go Online to start receiving profile views and direct hire calls.',
    };
  }
  if (role === 'PROVIDER') {
    if (subtype === 'CITY_TO_CITY') {
      return {
        title: 'Route Views & Passenger Leads',
        subtitle: 'Track views, seat inquiries, WhatsApp taps, and calls across your intercity routes.',
        itemSingular: 'route',
        itemPlural: 'intercity routes',
        emptyHint:
          'Publish an active city-to-city route or share your Showroom Link to track passenger views and seat inquiries.',
      };
    }
    if (subtype === 'PICK_AND_DROP') {
      return {
        title: 'Shuttle Route & Commuter Leads',
        subtitle: 'Track views, monthly pass inquiries, WhatsApp messages, and commuter calls.',
        itemSingular: 'shuttle route',
        itemPlural: 'shuttle routes',
        emptyHint:
          'Publish your commuter routes or share your Showroom Link to track rider views and pass inquiries.',
      };
    }
    if (subtype === 'COMMERCIAL_CARGO') {
      return {
        title: 'Moving Services & Quote Leads',
        subtitle: 'Monitor client views, quote requests, WhatsApp messages, and direct phone calls.',
        itemSingular: 'moving service',
        itemPlural: 'moving listings',
        emptyHint:
          'Publish your moving packages or share your Showroom Link to track client views and shifting inquiries.',
      };
    }
  }
  return {
    title: 'Showroom & Vehicle Lead Analytics',
    subtitle: 'Track unique vehicle views, WhatsApp taps, direct calls, chats, and booking requests.',
    itemSingular: 'vehicle',
    itemPlural: 'vehicles',
    emptyHint:
      'Publish an active vehicle or share your Digital Showroom Link to start tracking views and customer inquiries.',
  };
}

export function AnalyticsReportHub({
  role,
  themeTone,
  serviceSubtype,
  viewerName = 'User',
  viewerPhone,
  agentStaffId,
  accentColor,
  allowExport = true,
  allowClaim = false,
}: AnalyticsReportHubProps) {
  const resolvedTone = resolveToneFromProps(role, themeTone, serviceSubtype, accentColor);
  const theme = getRoleTheme(resolvedTone);
  const copy = getRoleAnalyticsLabels(role, serviceSubtype);
  const isStaff = role === 'SUPER_ADMIN' || role === 'AGENT';

  const [dateRange, setDateRange] = useState<
    'TODAY' | '7D' | '30D' | 'MONTH' | 'YEAR' | 'ALL' | 'CUSTOM'
  >('30D');
  const [customStartDate, setCustomStartDate] = useState<string>('');
  const [customEndDate, setCustomEndDate] = useState<string>('');

  useEffect(() => {
    const now = new Date();
    const end = now.toISOString().slice(0, 10);
    const startObj = new Date(now);
    startObj.setDate(startObj.getDate() - 7);
    setCustomStartDate(startObj.toISOString().slice(0, 10));
    setCustomEndDate(end);
  }, []);
  const [dbAnalytics, setDbAnalytics] = useState<any>(null);
  const [loadingDbAnalytics, setLoadingDbAnalytics] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategoryFilter] = useState<string>('ALL');
  const [leads, setLeads] = useState<MarketplaceLead[]>([]);
  const [ipInquiries, setIpInquiries] = useState<IpInquiryRecord[]>([]);
  const [showIpLogModal, setShowIpLogModal] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    setLoadingDbAnalytics(true);
    const params = new URLSearchParams({ range: dateRange });
    if (dateRange === 'CUSTOM') {
      params.set('startDate', customStartDate);
      params.set('endDate', customEndDate);
    }
    if (selectedCategoryFilter !== 'ALL') {
      params.set('category', selectedCategoryFilter);
    }
    if (!isStaff && (viewerPhone || viewerName)) {
      params.set('listerPhone', viewerPhone || viewerName);
    }
    fetch(`/api/analytics?${params.toString()}`, { cache: 'no-store', credentials: 'include' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.success) setDbAnalytics(data);
      })
      .catch(() => { })
      .finally(() => setLoadingDbAnalytics(false));
  }, [
    dateRange,
    customStartDate,
    customEndDate,
    selectedCategoryFilter,
    isStaff,
    viewerPhone,
    viewerName,
  ]);

  useEffect(() => {
    const loadNeonLeads = () => {
      fetch('/api/leads', { cache: 'no-store', credentials: 'include' })
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (data?.success && Array.isArray(data.leads)) {
            const mapped: MarketplaceLead[] = data.leads.map((l: any) => ({
              id: String(l.id),
              status: (l.status || 'NEW') as any,
              createdAt: l.created_at || new Date().toISOString(),
              customerName: l.customer_name || 'Customer',
              customerPhone: l.customer_phone || '',
              customerCity: l.city || '',
              leadType:
                l.action_type === 'CALL'
                  ? 'DIRECT_CALL'
                  : l.action_type === 'BOOKING' || l.action_type === 'QUOTE'
                  ? 'BOOKING_REQUEST'
                  : 'WHATSAPP',
              targetId: String(l.listing_id || ''),
              targetTitle: l.listing_title || 'Marketplace Listing',
              targetRole: (String(l.category || 'LISTER').toUpperCase() as any),
              targetOwnerName: l.provider_name || 'Verified Host',
              targetOwnerPhone: '',
              assignedAgentId: l.assigned_agent_id ? String(l.assigned_agent_id) : undefined,
              assignedAgentName: l.assigned_agent_name || undefined,
              notes: l.notes || '',
            }));
            setLeads(mapped);
            return;
          }
          setLeads(getAllLeads());
        })
        .catch(() => {
          setLeads(getAllLeads());
        });
    };

    loadNeonLeads();
    setIpInquiries(getAllIpInquiries());
    const handleUpdate = () => {
      loadNeonLeads();
      setIpInquiries(getAllIpInquiries());
    };
    window.addEventListener('safarpk_leads_updated', handleUpdate);
    window.addEventListener('safarpk_clicks_updated', handleUpdate);
    window.addEventListener('safarpk_inquiries_updated', handleUpdate);
    return () => {
      window.removeEventListener('safarpk_leads_updated', handleUpdate);
      window.removeEventListener('safarpk_clicks_updated', handleUpdate);
      window.removeEventListener('safarpk_inquiries_updated', handleUpdate);
    };
  }, []);

  const globalInquiryStats = useMemo(
    () => getGlobalListerInquiryStats(),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [leads, ipInquiries]
  );

  const listingMetrics = useMemo(() => {
    const realListings = Array.isArray(dbAnalytics?.listings) ? dbAnalytics.listings : [];
    let list: ListingActionMetrics[] = realListings.map((l: any) => {
      const views = Number(l.views || 0);
      const whatsappClicks = Number(l.whatsappClicks || 0);
      const callClicks = Number(l.callClicks || 0);
      const inAppChatClicks = Number(l.inAppChatClicks || l.inAppChats || 0);
      const bookingRequests = Number(l.bookingRequests || l.bookings || 0);
      const totalInquiriesCount = Number(
        l.totalInquiries ||
        l.totalActions ||
        l.totalEvents ||
        whatsappClicks + callClicks + inAppChatClicks + bookingRequests
      );
      const rawCategory = String(l.category || '').toUpperCase();
      const category: ListingActionMetrics['category'] = rawCategory.includes('DRIVER')
        ? 'DRIVER'
        : rawCategory.includes('SHUTTLE') || rawCategory.includes('PICK')
          ? 'SHUTTLE'
          : rawCategory.includes('MOVER') ||
            rawCategory.includes('SHIFT') ||
            rawCategory.includes('CARGO')
            ? 'MOVER'
            : 'CAR';
      return {
        id: String(l.listingId || l.id || ''),
        name: l.title || l.name || 'Listing',
        city: l.city || '',
        category,
        ownerName: l.ownerName || viewerName,
        ownerPhone: viewerPhone || '',
        regOrRef: l.regOrRef || '',
        impressions: Number(l.impressions || views),
        views,
        whatsappClicks,
        callClicks,
        inAppChatClicks,
        bookingRequests,
        savedCount: Number(l.savedCount || 0),
        totalInquiriesCount,
        uniqueVisitorIpsCount: Number(l.uniqueVisitorIpsCount || l.uniqueIps || 0),
        conversionRate:
          l.conversionRate ||
          (views > 0
            ? `${(
              ((whatsappClicks + callClicks + inAppChatClicks + bookingRequests) / views) *
              100
            ).toFixed(1)}%`
            : '0.0%'),
        delta: '+0%',
        colorAccent: theme.accentHex,
      };
    });

    if (selectedCategoryFilter !== 'ALL') {
      list = list.filter((m) => m.category === selectedCategoryFilter);
    }

    return list;
  }, [viewerName, viewerPhone, selectedCategoryFilter, dbAnalytics, theme.accentHex]);

  const tableFilteredItems = useMemo(() => {
    const rawQ = searchQuery.trim();
    if (!rawQ) return listingMetrics;

    const q = rawQ.toLowerCase();
    const qDigits = rawQ.replace(/\D/g, '');
    const qAlpha = rawQ.replace(/[^a-zA-Z0-9]/g, '').toLowerCase();

    return listingMetrics.filter((item) => {
      if (item.name.toLowerCase().includes(q)) return true;
      if (item.city.toLowerCase().includes(q)) return true;
      if (item.ownerName.toLowerCase().includes(q)) return true;
      if (item.regOrRef && item.regOrRef.toLowerCase().includes(q)) return true;
      if (
        item.regOrRef &&
        qAlpha.length >= 2 &&
        item.regOrRef.replace(/[^a-zA-Z0-9]/g, '').toLowerCase().includes(qAlpha)
      ) {
        return true;
      }
      if (item.ownerPhone) {
        if (item.ownerPhone.toLowerCase().includes(q)) return true;
        const phoneDigits = item.ownerPhone.replace(/\D/g, '');
        if (qDigits.length >= 2 && phoneDigits.includes(qDigits)) return true;
        const normPhone = phoneDigits.replace(/^92|^0/, '');
        const normQDigits = qDigits.replace(/^92|^0/, '');
        if (normQDigits.length >= 2 && normPhone.includes(normQDigits)) return true;
      }
      if (item.category.toLowerCase().includes(q)) return true;
      return false;
    });
  }, [listingMetrics, searchQuery]);

  const activeTotals = useMemo(() => {
    if (dbAnalytics?.totals) {
      const views = Number(dbAnalytics.totals.views || 0);
      const wa = Number(dbAnalytics.totals.whatsappClicks || 0);
      const calls = Number(dbAnalytics.totals.callClicks || 0);
      const chats = Number(dbAnalytics.totals.inAppChats || 0);
      const req = Number(dbAnalytics.totals.bookingRequests || 0);
      const totalActions = wa + calls + chats + req;
      const effectiveViews = Math.max(views, totalActions);
      const avgCr =
        effectiveViews > 0 ? `${((totalActions / effectiveViews) * 100).toFixed(1)}%` : '0.0%';
      const directShare =
        totalActions > 0 ? `${Math.round(((wa + calls) / totalActions) * 100)}%` : '0%';
      return { views, wa, calls, chats, req, totalActions, avgCr, directShare };
    }
    const views = listingMetrics.reduce((s, m) => s + m.views, 0);
    const wa = listingMetrics.reduce((s, m) => s + m.whatsappClicks, 0);
    const calls = listingMetrics.reduce((s, m) => s + m.callClicks, 0);
    const chats = listingMetrics.reduce((s, m) => s + (m.inAppChatClicks || 0), 0);
    const req = listingMetrics.reduce((s, m) => s + m.bookingRequests, 0);
    const totalActions = wa + calls + chats + req;
    const avgCr = views > 0 ? `${((totalActions / views) * 100).toFixed(1)}%` : '0.0%';
    const directShare =
      totalActions > 0 ? `${Math.round(((wa + calls) / totalActions) * 100)}%` : '0%';
    return { views, wa, calls, chats, req, totalActions, avgCr, directShare };
  }, [listingMetrics, dbAnalytics]);

  const uniqueVisitorsTotal = useMemo(() => {
    if (typeof dbAnalytics?.totals?.uniqueVisitors === 'number') {
      return Number(dbAnalytics.totals.uniqueVisitors);
    }
    if (isStaff) return Number(globalInquiryStats?.allTimeUniqueIpsCount ?? 0);
    return listingMetrics.reduce((acc, m) => acc + (m.uniqueVisitorIpsCount || 0), 0);
  }, [isStaff, globalInquiryStats, listingMetrics, dbAnalytics]);

  const handleExportCSV = () => {
    if (!allowExport) return;
    const headers = [
      'Listing ID',
      'Listing / Service Name',
      'Category',
      'City',
      'Owner / Partner',
      'Phone',
      'Impressions',
      'Views',
      'WhatsApp Clicks',
      'Phone Calls',
      'In-App Chat Clicks',
      'Booking Requests',
      'Total Leads',
      'Unique Visitors',
      'Conversion Rate',
    ];
    const rows = listingMetrics.map((m) => [
      m.id,
      m.name,
      m.category,
      m.city,
      m.ownerName,
      m.ownerPhone,
      m.impressions,
      m.views,
      m.whatsappClicks,
      m.callClicks,
      m.inAppChatClicks || 0,
      m.bookingRequests,
      m.totalInquiriesCount ||
      m.whatsappClicks + m.callClicks + (m.inAppChatClicks || 0) + m.bookingRequests,
      m.uniqueVisitorIpsCount || 0,
      m.conversionRate,
    ]);
    downloadAnalyticsCSV(`Rido_${role}_Analytics_Report`, headers, rows);
    setNotice('Analytics report exported to CSV.');
    setTimeout(() => setNotice(null), 3000);
  };

  const handleClaimLead = async (leadId: string) => {
    const staffId = agentStaffId || 'ADMIN-01';
    const staffName = viewerName || 'Authorized Staff';
    if (/^[0-9a-f-]{36}$/i.test(leadId)) {
      try {
        const res = await fetch('/api/leads', {
          method: 'PATCH',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: leadId,
            status: 'CONTACTED',
            assignedAgentName: staffName,
          }),
        });
        if (res.ok) {
          setLeads((prev) =>
            prev.map((l) =>
              l.id === leadId
                ? { ...l, status: 'CONTACTED' as any, assignedAgentId: staffId, assignedAgentName: staffName }
                : l
            )
          );
          setNotice(`Lead claimed in Neon DB by ${staffName}.`);
          setTimeout(() => setNotice(null), 3500);
          return;
        }
      } catch {}
    }
    const updated = claimLeadByStaff(leadId, { id: 'staff-active', name: staffName, staffId });
    if (updated) {
      setNotice(`Lead ${leadId} claimed by ${staffName}.`);
      setTimeout(() => setNotice(null), 3500);
    }
  };

  return (
    <div className="space-y-4 font-sans">
      {notice && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 font-semibold text-xs flex items-center justify-between">
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="text-emerald-700 font-bold px-1 cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      {/* 1. Unified Sleek Analytics Header + Single-Row Swipeable Date Pills */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 shadow-2xs space-y-3.5">
        <div className="flex items-start sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <span
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${theme.iconBox}`}
            >
              <BarChart2 className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="font-heading font-bold text-base sm:text-lg text-slate-900 leading-snug">
                  {copy.title}
                </h2>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold inline-flex items-center gap-1 ${theme.badgePill}`}
                >
                  <span
                    className="w-1.5 h-1.5 rounded-full animate-pulse"
                    style={{ backgroundColor: theme.accentHex }}
                  />
                  <span>Live</span>
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">{copy.subtitle}</p>
            </div>
          </div>

          <div className="shrink-0">
            {allowExport ? (
              <button
                type="button"
                onClick={handleExportCSV}
                disabled={listingMetrics.length === 0}
                className={`h-9 px-3.5 rounded-xl text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-2xs transition cursor-pointer disabled:opacity-45 whitespace-nowrap ${theme.btnBg}`}
              >
                <Download className="w-3.5 h-3.5" />
                <span>CSV</span>
              </button>
            ) : (
              <span
                title="Activate a subscription pass to export CSV reports"
                className="h-8 px-2.5 rounded-xl bg-slate-100 text-slate-500 border border-slate-200 text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap"
              >
                <Lock className="w-3 h-3" />
                <span>Pass Only</span>
              </span>
            )}
          </div>
        </div>

        {/* Single-Row Native App Date Range Selector (Never Wraps into 2 Messy Rows on Mobile) */}
        <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100/90 border border-slate-200/70 overflow-x-auto no-scrollbar">
          {[
            { id: 'TODAY', label: 'Today' },
            { id: '7D', label: '7 Days' },
            { id: '30D', label: '30 Days' },
            { id: 'MONTH', label: 'This Month' },
            { id: 'YEAR', label: '1 Year' },
            { id: 'ALL', label: 'All Time' },
            { id: 'CUSTOM', label: 'Custom' },
          ].map((d) => {
            const active = dateRange === d.id;
            return (
              <button
                key={d.id}
                type="button"
                onClick={() => setDateRange(d.id as any)}
                className={`flex-1 shrink-0 min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold whitespace-nowrap transition cursor-pointer ${active
                  ? `${theme.btnBg} text-white shadow-2xs font-bold`
                  : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
                  }`}
              >
                {d.label}
              </button>
            );
          })}
        </div>

        {dateRange === 'CUSTOM' && (
          <div className="grid grid-cols-2 gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs">
            <div>
              <label className="text-[10px] font-semibold text-slate-500 block mb-0.5">From</label>
              <input suppressHydrationWarning
                type="date"
                value={customStartDate}
                onChange={(e) => setCustomStartDate(e.target.value)}
                className="w-full h-9 px-2.5 rounded-lg bg-white border border-slate-200 font-semibold text-slate-800 outline-none"
              />
            </div>
            <div>
              <label className="text-[10px] font-semibold text-slate-500 block mb-0.5">To</label>
              <input suppressHydrationWarning
                type="date"
                value={customEndDate}
                onChange={(e) => setCustomEndDate(e.target.value)}
                className="w-full h-9 px-2.5 rounded-lg bg-white border border-slate-200 font-semibold text-slate-800 outline-none"
              />
            </div>
          </div>
        )}

        {/* Role-Themed Conversion & Total Leads Hero Strip */}
        <div
          className={`${theme.heroBgClass} bg-gradient-to-br ${theme.heroGradient} text-white rounded-2xl p-4 sm:p-5 border border-slate-800 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3.5`}
        >
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-semibold text-slate-200">
                {isStaff ? 'Verified Platform Leads' : 'Total Customer Leads & Conversion'}
              </span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-white/15 text-white border border-white/25">
                {activeTotals.avgCr} Conversion
              </span>
            </div>
            <div className="flex items-baseline gap-3 flex-wrap">
              <span className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
                {Number(
                  isStaff
                    ? globalInquiryStats?.allTimeTotalInquiries ?? activeTotals.totalActions
                    : activeTotals.totalActions
                ).toLocaleString()}
              </span>
              <span className="text-xs text-slate-300">
                leads · {uniqueVisitorsTotal.toLocaleString()} unique visitors ·{' '}
                {activeTotals.directShare} direct WhatsApp/call
              </span>
            </div>
          </div>

          {isStaff && (
            <button
              type="button"
              onClick={() => setShowIpLogModal(true)}
              className="h-9 px-3.5 rounded-xl bg-white/15 hover:bg-white/25 text-white font-semibold text-xs inline-flex items-center gap-1.5 border border-white/20 transition cursor-pointer self-start sm:self-auto shrink-0"
            >
              <Globe className="w-3.5 h-3.5" />
              <span>Visitor IP Log</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Clean 2x2 / 3x2 Mobile App Metric Grid (No Orphan 5th Card, No Technical Jargon) */}
        {loadingDbAnalytics && !dbAnalytics ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 animate-pulse">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div key={n} className="h-20 rounded-xl bg-slate-100 border border-slate-200/70" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
            {[
              {
                label: 'Views',
                val: activeTotals.views,
                icon: Eye,
                box: 'bg-slate-50 border-slate-200/80 text-slate-900',
                iconCls: 'text-slate-500',
              },
              {
                label: 'WhatsApp',
                val: activeTotals.wa,
                icon: MessageCircle,
                box: 'bg-emerald-50/70 border-emerald-200/80 text-emerald-900',
                iconCls: 'text-emerald-600',
              },
              {
                label: 'Phone Calls',
                val: activeTotals.calls,
                icon: Phone,
                box: 'bg-sky-50/70 border-sky-200/80 text-sky-900',
                iconCls: 'text-sky-600',
              },
              {
                label: 'In-App Chats',
                val: activeTotals.chats,
                icon: MessagesSquare,
                box: 'bg-indigo-50/70 border-indigo-200/80 text-indigo-900',
                iconCls: 'text-indigo-600',
              },
              {
                label: 'Bookings',
                val: activeTotals.req,
                icon: Calendar,
                box: 'bg-amber-50/70 border-amber-200/80 text-amber-900',
                iconCls: 'text-amber-600',
              },
              {
                label: 'Conversion',
                val: activeTotals.avgCr,
                isString: true,
                icon: TrendingUp,
                box: `${theme.softBg} ${theme.softBorder} ${theme.softText}`,
                iconCls: theme.btnText,
              },
            ].map((m) => {
              const Icon = m.icon;
              return (
                <div key={m.label} className={`p-3 rounded-xl border ${m.box}`}>
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[11px] font-medium opacity-80">{m.label}</span>
                    <Icon className={`w-3.5 h-3.5 shrink-0 ${m.iconCls}`} />
                  </div>
                  <span className="text-lg sm:text-xl font-bold block mt-1">
                    {m.isString ? m.val : Number(m.val || 0).toLocaleString()}
                  </span>
                </div>
              );
            })}
          </div>
        )}

        {/* Activity Timeline Strip (Only shown when real time-series points exist) */}
        {Array.isArray(dbAnalytics?.series) && dbAnalytics.series.length > 0 && (
          <div className="pt-2 border-t border-slate-100 space-y-2">
            <span className="text-xs font-semibold text-slate-700 block">
              {dateRange === 'YEAR' || dateRange === 'ALL'
                ? 'Monthly Activity Trend'
                : 'Recent Daily Activity'}
            </span>
            <div className="flex items-stretch gap-2 overflow-x-auto no-scrollbar pb-1">
              {dbAnalytics.series.map((pt: any) => (
                <div
                  key={pt.dateKey}
                  className="shrink-0 min-w-[128px] p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 text-[11px]"
                >
                  <span className="font-bold text-slate-900 block">{pt.label}</span>
                  <span className="text-slate-600 block mt-0.5">
                    {pt.views} views · {pt.chat} chats
                  </span>
                  <span className={`font-semibold block ${theme.btnText}`}>
                    {pt.whatsapp} WhatsApp · {pt.call} calls
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* 2. Per-Listing Performance Breakdown */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 shadow-2xs space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-2.5 border-b border-slate-100">
          <div>
            <h3 className="font-heading font-bold text-sm sm:text-base text-slate-900">
              Performance by {copy.itemSingular.charAt(0).toUpperCase() + copy.itemSingular.slice(1)}
            </h3>
            <p className="text-xs text-slate-500">
              Views, WhatsApp taps, calls, chats, and conversion for each {copy.itemSingular}.
            </p>
          </div>

          {listingMetrics.length > 0 && (
            <div className="relative sm:w-64">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input suppressHydrationWarning
                type="search"
                placeholder={`Search ${copy.itemPlural} or city...`}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className={`w-full h-9 pl-8 pr-3 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 outline-none focus:bg-white ${theme.ringFocus} transition`}
              />
            </div>
          )}
        </div>

        {/* Desktop Table */}
        <div className="hidden lg:block overflow-x-auto no-scrollbar">
          {loadingDbAnalytics && listingMetrics.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400">
              Loading live performance metrics...
            </div>
          ) : tableFilteredItems.length === 0 ? (
            <div className="py-10 px-4 text-center rounded-2xl bg-slate-50/70 border border-dashed border-slate-200 space-y-1.5">
              <p className="font-semibold text-slate-800 text-xs sm:text-sm">
                {searchQuery.trim()
                  ? `No ${copy.itemPlural} matching "${searchQuery}"`
                  : `No ${copy.itemSingular} views or clicks recorded yet`}
              </p>
              <p className="text-slate-500 text-xs max-w-md mx-auto leading-relaxed">
                {searchQuery.trim() ? 'Try clearing your search filter.' : copy.emptyHint}
              </p>
              {searchQuery.trim() && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="mt-1 px-3 py-1.5 bg-white border border-slate-200 text-slate-700 rounded-lg font-semibold text-xs cursor-pointer"
                >
                  Clear Filter
                </button>
              )}
            </div>
          ) : (
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 font-semibold uppercase tracking-wider text-[10px]">
                  <th className="pb-2.5 pr-3">Title &amp; City</th>
                  {isStaff && <th className="pb-2.5 px-2">Category</th>}
                  <th className="pb-2.5 px-2 text-right">Views</th>
                  <th className="pb-2.5 px-2 text-right text-emerald-700">WhatsApp</th>
                  <th className="pb-2.5 px-2 text-right text-sky-700">Calls</th>
                  <th className="pb-2.5 px-2 text-right text-indigo-700">Chats</th>
                  <th className="pb-2.5 px-2 text-right text-amber-700">Bookings</th>
                  <th className="pb-2.5 px-2 text-right text-slate-900">Total Leads</th>
                  <th className="pb-2.5 pl-2 text-right">Conversion</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {tableFilteredItems.map((item) => {
                  const totalLeads =
                    item.totalInquiriesCount ||
                    item.whatsappClicks +
                    item.callClicks +
                    (item.inAppChatClicks || 0) +
                    item.bookingRequests;
                  return (
                    <tr key={item.id} className="hover:bg-slate-50/80 transition">
                      <td className="py-3 pr-3">
                        <div className="flex items-center gap-2">
                          <span
                            style={{ backgroundColor: item.colorAccent }}
                            className="w-2 h-2 rounded-full shrink-0"
                          />
                          <div>
                            <span className="font-bold text-slate-900 block">{item.name}</span>
                            <span className="text-[11px] text-slate-500">
                              {item.city || 'All Cities'}
                              {item.regOrRef ? ` · ${item.regOrRef}` : ''}
                              {isStaff ? ` · ${item.ownerName}` : ''}
                            </span>
                          </div>
                        </div>
                      </td>
                      {isStaff && (
                        <td className="py-3 px-2">
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-slate-100 text-slate-700">
                            {item.category}
                          </span>
                        </td>
                      )}
                      <td className="py-3 px-2 text-right font-semibold text-slate-900">
                        {Number(item.views || 0).toLocaleString()}
                      </td>
                      <td className="py-3 px-2 text-right font-bold text-emerald-700">
                        {item.whatsappClicks}
                      </td>
                      <td className="py-3 px-2 text-right font-bold text-sky-700">
                        {item.callClicks}
                      </td>
                      <td className="py-3 px-2 text-right font-bold text-indigo-700">
                        {item.inAppChatClicks || 0}
                      </td>
                      <td className="py-3 px-2 text-right font-bold text-amber-700">
                        {item.bookingRequests}
                      </td>
                      <td className="py-3 px-2 text-right font-bold text-slate-900">
                        {totalLeads}
                      </td>
                      <td className="py-3 pl-2 text-right">
                        <span className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${theme.badgePill}`}>
                          {item.conversionRate}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        {/* Mobile Native App Cards */}
        <div className="block lg:hidden space-y-2.5">
          {loadingDbAnalytics && listingMetrics.length === 0 ? (
            <div className="space-y-2.5 animate-pulse">
              {[1, 2].map((sk) => (
                <div
                  key={sk}
                  className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200 h-24"
                />
              ))}
            </div>
          ) : tableFilteredItems.length === 0 ? (
            <div className="py-8 px-4 text-center bg-slate-50/70 rounded-2xl border border-dashed border-slate-200 space-y-1.5">
              <p className="font-semibold text-slate-800 text-xs sm:text-sm">
                {searchQuery.trim()
                  ? `No ${copy.itemPlural} matching "${searchQuery}"`
                  : `No ${copy.itemSingular} views or clicks yet`}
              </p>
              <p className="text-xs text-slate-500 leading-relaxed max-w-sm mx-auto">
                {searchQuery.trim() ? 'Try clearing your search filter.' : copy.emptyHint}
              </p>
              {searchQuery.trim() && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="mt-1 px-3 py-1.5 bg-white border border-slate-200 text-slate-700 rounded-lg font-semibold text-xs cursor-pointer"
                >
                  Clear Filter
                </button>
              )}
            </div>
          ) : (
            tableFilteredItems.map((item) => {
              const inAppClicks = item.inAppChatClicks || 0;
              return (
                <div
                  key={item.id}
                  className="p-3.5 bg-slate-50/80 rounded-2xl border border-slate-200/90 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h4 className="font-bold text-xs sm:text-sm text-slate-900 leading-snug">
                        {item.name}
                      </h4>
                      <span className="text-[11px] text-slate-500 block mt-0.5">
                        {item.city || 'All Cities'}
                        {item.regOrRef ? ` · ${item.regOrRef}` : ''}
                      </span>
                    </div>
                    <span
                      className={`text-[11px] font-bold px-2 py-0.5 rounded-lg shrink-0 ${theme.badgePill}`}
                    >
                      {item.conversionRate}
                    </span>
                  </div>

                  <div className="grid grid-cols-5 gap-1 text-center bg-white p-2 rounded-xl border border-slate-200/80">
                    <div>
                      <b className="text-xs font-bold text-slate-900 block">{item.views}</b>
                      <span className="text-[10px] text-slate-500">Views</span>
                    </div>
                    <div>
                      <b className="text-xs font-bold text-emerald-700 block">
                        {item.whatsappClicks}
                      </b>
                      <span className="text-[10px] text-emerald-700">WA</span>
                    </div>
                    <div>
                      <b className="text-xs font-bold text-sky-700 block">{item.callClicks}</b>
                      <span className="text-[10px] text-sky-700">Calls</span>
                    </div>
                    <div>
                      <b className="text-xs font-bold text-indigo-700 block">{inAppClicks}</b>
                      <span className="text-[10px] text-indigo-700">Chat</span>
                    </div>
                    <div>
                      <b className="text-xs font-bold text-amber-700 block">
                        {item.bookingRequests}
                      </b>
                      <span className="text-[10px] text-amber-700">Leads</span>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* 3. Staff-Only Lead Claiming Desk */}
      {allowClaim && (
        <div className="bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 shadow-2xs space-y-3.5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-2.5 border-b border-slate-100">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-heading font-bold text-sm sm:text-base text-slate-900">
                  Customer Inquiries &amp; Claim Desk
                </h3>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${theme.badgePill}`}>
                  {leads.length} Live
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Claim customer inquiries, follow up via WhatsApp or phone, and track conversions.
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                const headers = [
                  'Lead ID',
                  'Type',
                  'Customer Name',
                  'Customer Phone',
                  'City',
                  'Target Listing',
                  'Status',
                  'Assigned Staff',
                  'Created At',
                ];
                const rows = leads.map((l) => [
                  l.id,
                  l.leadType,
                  l.customerName,
                  l.customerPhone,
                  l.customerCity || 'N/A',
                  l.targetTitle,
                  l.status,
                  l.assignedAgentName || 'Unclaimed',
                  l.createdAt,
                ]);
                downloadAnalyticsCSV('Rido_Customer_Leads_Claims', headers, rows);
              }}
              className="h-9 px-3.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer self-start sm:self-auto"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Claims</span>
            </button>
          </div>

          <div className="space-y-2.5">
            {leads.slice(0, 10).map((lead) => (
              <div
                key={lead.id}
                className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-2.5 text-xs"
              >
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-white border border-slate-200 text-slate-700">
                      {lead.leadType}
                    </span>
                    <strong className="text-slate-900 font-bold">{lead.customerName}</strong>
                    <span className="font-mono text-slate-600">{lead.customerPhone}</span>
                    {lead.customerCity && (
                      <span className="text-[11px] text-slate-500">· {lead.customerCity}</span>
                    )}
                  </div>
                  <p className="text-slate-600">
                    Listing: <strong className="text-slate-900">{lead.targetTitle}</strong> ·{' '}
                    {lead.targetOwnerName}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {lead.assignedAgentId ? (
                    <span className="px-2.5 py-1 rounded-xl text-[11px] font-semibold bg-slate-200 text-slate-800 flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                      <span>Claimed: {lead.assignedAgentName}</span>
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleClaimLead(lead.id)}
                      className={`px-3 py-1.5 text-white rounded-xl text-xs font-semibold transition cursor-pointer ${theme.btnBg}`}
                    >
                      Claim
                    </button>
                  )}

                  <a
                    href={`https://wa.me/${lead.customerPhone.replace(/[^0-9]/g, '')}`}
                    target="_blank"
                    rel="noreferrer"
                    className="p-1.5 rounded-xl bg-emerald-100 hover:bg-emerald-200 text-emerald-800 transition"
                    title="Direct WhatsApp"
                  >
                    <MessageCircle className="w-4 h-4" />
                  </a>
                  <a
                    href={`tel:${lead.customerPhone}`}
                    className="p-1.5 rounded-xl bg-sky-100 hover:bg-sky-200 text-sky-800 transition"
                    title="Direct Call"
                  >
                    <Phone className="w-4 h-4" />
                  </a>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Staff Visitor IP Log Modal */}
      {showIpLogModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setShowIpLogModal(false)}
        >
          <div
            className="rido-app-sheet w-full sm:max-w-2xl bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[88dvh] sm:max-h-[82vh]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-900 text-white shrink-0">
              <div className="flex items-center gap-2.5">
                <Globe className="w-4 h-4 text-emerald-400" />
                <div>
                  <h3 className="font-heading font-bold text-sm text-white">
                    Visitor IP Inquiry Log
                  </h3>
                  <p className="text-[11px] text-slate-300">Verified CTA click log</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowIpLogModal(false)}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className={`p-4 overflow-y-auto flex-1 space-y-2.5 divide-y divide-slate-100 rido-scroll-${resolvedTone}`}>
              {ipInquiries.length === 0 ? (
                <div className="py-10 text-center text-slate-500 text-xs">
                  No IP inquiry records captured yet.
                </div>
              ) : (
                ipInquiries.slice(0, 30).map((record) => (
                  <div
                    key={record.id}
                    className="pt-2.5 first:pt-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono font-semibold text-slate-900 bg-slate-100 px-2 py-0.5 rounded text-[11px]">
                          {record.clientIp}
                        </span>
                        <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-50 text-emerald-800">
                          {record.ctaType}
                        </span>
                      </div>
                      <p className="text-slate-800 font-semibold mt-0.5">
                        {record.listingTitle} ({record.city})
                      </p>
                    </div>
                    <span className="text-[11px] text-slate-400 font-mono shrink-0">
                      {new Date(record.timestamp).toLocaleString('en-GB')}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
