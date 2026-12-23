'use client';

import React, { useState, useMemo } from 'react';

type PulsePeriod = 'TODAY' | 'WEEK' | 'MONTH' | 'YEAR' | 'ALL_TIME' | 'CUSTOM';

interface AdminRevenuePulseProps {
  subscriptions: any[];
  users: any[];
  bookings: any[];
  leads: any[];
  upsellLeads?: any[];
}

function calcDeltaPct(current: number, previous: number): number {
  if (previous <= 0) return current > 0 ? 100 : 0;
  return Math.round(((current - previous) / previous) * 100);
}

function Sparkline({ points, positive }: { points: number[]; positive: boolean }) {
  const safe = points.length >= 2 ? points : [0, ...points, 0];
  const max = Math.max(...safe, 1);
  const min = Math.min(...safe, 0);
  const span = Math.max(max - min, 1);
  const width = 76;
  const height = 24;
  const coords = safe
    .map((val, idx) => {
      const x = (idx / (safe.length - 1)) * width;
      const y = height - ((val - min) / span) * (height - 4) - 2;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="shrink-0 overflow-visible">
      <polyline
        fill="none"
        stroke={positive ? '#10B981' : '#EF4444'}
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={coords}
        className="transition-all duration-700"
      />
    </svg>
  );
}

export function AdminRevenuePulse({
  subscriptions,
  users,
  bookings,
  leads,
  upsellLeads = [],
}: AdminRevenuePulseProps) {
  const [period, setPeriod] = useState<PulsePeriod>('MONTH');
  const [customFrom, setCustomFrom] = useState<string>('');
  const [customTo, setCustomTo] = useState<string>('');

  React.useEffect(() => {
    const d = new Date();
    const today = d.toISOString().slice(0, 10);
    const first = new Date(d.getFullYear(), d.getMonth(), 1).toISOString().slice(0, 10);
    setCustomFrom(first);
    setCustomTo(today);
  }, []);

  const computed = useMemo(() => {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const startOfYesterday = new Date(startOfToday);
    startOfYesterday.setDate(startOfYesterday.getDate() - 1);

    const startOfThisWeek = new Date(startOfToday);
    startOfThisWeek.setDate(startOfThisWeek.getDate() - 6);
    const startOfPrevWeek = new Date(startOfThisWeek);
    startOfPrevWeek.setDate(startOfPrevWeek.getDate() - 7);

    const startOfThisMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const startOfPrevMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);

    const startOfThisYear = new Date(now.getFullYear(), 0, 1);
    const startOfPrevYear = new Date(now.getFullYear() - 1, 0, 1);

    let curStart = startOfThisMonth;
    let prevStart = startOfPrevMonth;
    let prevEnd = startOfThisMonth;
    let curLabel = 'This Month';
    let prevLabel = 'Previous Month';

    if (period === 'TODAY') {
      curStart = startOfToday;
      prevStart = startOfYesterday;
      prevEnd = startOfToday;
      curLabel = 'Today';
      prevLabel = 'Yesterday';
    } else if (period === 'WEEK') {
      curStart = startOfThisWeek;
      prevStart = startOfPrevWeek;
      prevEnd = startOfThisWeek;
      curLabel = 'This Week (7d)';
      prevLabel = 'Previous Week';
    } else if (period === 'YEAR') {
      curStart = startOfThisYear;
      prevStart = startOfPrevYear;
      prevEnd = startOfThisYear;
      curLabel = 'This Year';
      prevLabel = 'Previous Year';
    } else if (period === 'ALL_TIME') {
      curStart = new Date(2020, 0, 1);
      prevStart = new Date(2019, 0, 1);
      prevEnd = new Date(2020, 0, 1);
      curLabel = 'All Time';
      prevLabel = 'Baseline';
    } else if (period === 'CUSTOM') {
      curStart = customFrom ? new Date(`${customFrom}T00:00:00`) : startOfThisMonth;
      const customEnd = customTo ? new Date(`${customTo}T23:59:59`) : now;
      const spanMs = Math.max(86400000, customEnd.getTime() - curStart.getTime());
      prevStart = new Date(curStart.getTime() - spanMs);
      prevEnd = curStart;
      curLabel = `${customFrom || '...'} → ${customTo || '...'}`;
      prevLabel = 'Previous Range';
    }

    const activeUserIds =
      users && users.length > 0
        ? new Set(users.filter((u: any) => !u.deleted_at).map((u: any) => String(u.id)))
        : null;

    // Count all approved/paid subscription records across renewals (ACTIVE, EXPIRED, PAUSED with paid > 0),
    // excluding REJECTED / PENDING_APPROVAL and soft-deleted users so renewals never wipe historical revenue!
    const paidApprovedSubs = subscriptions.filter((s) => {
      const st = String(s.status || '').toUpperCase();
      if (!['ACTIVE', 'EXPIRED', 'PAUSED'].includes(st)) return false;
      if (s.user_deleted_at || s.deleted_at) return false;
      if (activeUserIds && s.user_id && !activeUserIds.has(String(s.user_id))) return false;
      const paidAmt = Number(s.amount_paid_pkr ?? s.amountPaid ?? 0);
      return paidAmt > 0;
    });

    const activeSubsOnly = subscriptions.filter(
      (s) => String(s.status || '').toUpperCase() === 'ACTIVE' && !s.user_deleted_at && !s.deleted_at
    );

    const inRange = (dtStr: string | undefined | null, start: Date, end?: Date) => {
      if (!dtStr) return false;
      const d = new Date(dtStr);
      if (Number.isNaN(d.getTime())) return false;
      if (end) return d >= start && d < end;
      if (period === 'CUSTOM' && customTo) {
        const endDt = new Date(`${customTo}T23:59:59`);
        return d >= start && d <= endDt;
      }
      return d >= start;
    };

    const curSubs = paidApprovedSubs.filter((s) => inRange(s.created_at || s.updated_at, curStart));
    const prevSubs = paidApprovedSubs.filter((s) => inRange(s.created_at || s.updated_at, prevStart, prevEnd));

    const sumSubAmt = (arr: any[]) =>
      arr.reduce((acc, s) => acc + Number(s.amount_paid_pkr ?? s.amountPaid ?? 0), 0);

    const curRevenue = sumSubAmt(curSubs);
    const prevRevenue = sumSubAmt(prevSubs);
    const allTimeRevenue = sumSubAmt(paidApprovedSubs);

    const curActivity =
      bookings.filter((b) => inRange(b.created_at, curStart)).length +
      leads.filter((l) => inRange(l.created_at || l.timestamp, curStart)).length;
    const prevActivity =
      bookings.filter((b) => inRange(b.created_at, prevStart, prevEnd)).length +
      leads.filter((l) => inRange(l.created_at || l.timestamp, prevStart, prevEnd)).length;

    const totalPartners = users.filter((u) => ['LISTER', 'DRIVER', 'PROVIDER'].includes(u.role)).length;
    const paidPartners = users.filter(
      (u) => ['LISTER', 'DRIVER', 'PROVIDER'].includes(u.role) && u.subscription_status === 'ACTIVE'
    ).length;
    const conversionRate = totalPartners > 0 ? Math.round((paidPartners / totalPartners) * 1000) / 10 : 0;

    // Build 7-bucket series for sparkline & progress bars
    const buckets: { label: string; revenue: number; subs: number }[] = [];
    if (period === 'TODAY' || period === 'WEEK') {
      for (let i = 6; i >= 0; i--) {
        const d0 = new Date(startOfToday);
        d0.setDate(d0.getDate() - i);
        const d1 = new Date(d0);
        d1.setDate(d1.getDate() + 1);
        const daySubs = paidApprovedSubs.filter((s) => inRange(s.created_at || s.updated_at, d0, d1));
        buckets.push({
          label: d0.toLocaleDateString('en-US', { weekday: 'short' }),
          revenue: sumSubAmt(daySubs),
          subs: daySubs.length,
        });
      }
    } else if (period === 'MONTH') {
      for (let i = 5; i >= 0; i--) {
        const m0 = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const m1 = new Date(now.getFullYear(), now.getMonth() - i + 1, 1);
        const mSubs = paidApprovedSubs.filter((s) => inRange(s.created_at || s.updated_at, m0, m1));
        buckets.push({
          label: m0.toLocaleDateString('en-US', { month: 'short' }),
          revenue: sumSubAmt(mSubs),
          subs: mSubs.length,
        });
      }
    } else {
      for (let i = 3; i >= 0; i--) {
        const y0 = new Date(now.getFullYear() - i, 0, 1);
        const y1 = new Date(now.getFullYear() - i + 1, 0, 1);
        const ySubs = paidApprovedSubs.filter((s) => inRange(s.created_at || s.updated_at, y0, y1));
        buckets.push({
          label: String(now.getFullYear() - i),
          revenue: sumSubAmt(ySubs),
          subs: ySubs.length,
        });
      }
    }

    const maxBucketRev = Math.max(...buckets.map((b) => b.revenue), 1);

    return {
      curLabel,
      prevLabel,
      curRevenue,
      prevRevenue,
      allTimeRevenue,
      activeSubCount: activeSubsOnly.length,
      revDelta: calcDeltaPct(curRevenue, prevRevenue),
      curSubCount: curSubs.length,
      prevSubCount: prevSubs.length,
      subDelta: calcDeltaPct(curSubs.length, prevSubs.length),
      curActivity,
      prevActivity,
      actDelta: calcDeltaPct(curActivity, prevActivity),
      conversionRate,
      paidPartners,
      totalPartners,
      buckets,
      maxBucketRev,
      convertedByAgents: upsellLeads.filter((u) => u.upsell_status === 'CONVERTED' && u.converted_by_agent_name).length,
    };
  }, [subscriptions, users, bookings, leads, upsellLeads, period, customFrom, customTo]);

  const maxCompareRev = Math.max(computed.curRevenue, computed.prevRevenue, 1);

  return (
    <section className="rounded-3xl bg-white border border-slate-200 p-4 sm:p-5 shadow-xs space-y-4">
      {/* Top Bar: Title + Period Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <h2 className="font-extrabold text-sm sm:text-base text-slate-900">
              Live Sales &amp; Subscription Pulse
            </h2>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
              All-Time: PKR {computed.allTimeRevenue.toLocaleString()}
            </span>
          </div>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Authentic paid subscriber revenue ({computed.curLabel} vs {computed.prevLabel}) · Updates live from Neon DB
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 bg-slate-100 p-1 rounded-xl">
          {(
            [
              { id: 'TODAY', label: 'Today vs Yesterday' },
              { id: 'WEEK', label: 'This Week' },
              { id: 'MONTH', label: 'This Month' },
              { id: 'YEAR', label: 'This Year' },
              { id: 'ALL_TIME', label: 'All Time' },
              { id: 'CUSTOM', label: 'Custom' },
            ] as { id: PulsePeriod; label: string }[]
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setPeriod(tab.id)}
              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                period === tab.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {period === 'CUSTOM' && (
        <div className="flex flex-wrap items-center gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs">
          <span className="font-bold text-slate-600">Date Range:</span>
          <input suppressHydrationWarning
            type="date"
            value={customFrom}
            onChange={(e) => setCustomFrom(e.target.value)}
            className="px-2.5 py-1 rounded-lg border border-slate-300 bg-white text-slate-900 font-semibold"
          />
          <span className="text-slate-400">to</span>
          <input suppressHydrationWarning
            type="date"
            value={customTo}
            onChange={(e) => setCustomTo(e.target.value)}
            className="px-2.5 py-1 rounded-lg border border-slate-300 bg-white text-slate-900 font-semibold"
          />
        </div>
      )}

      {/* Shopify-style 4 Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {/* 1. Gross Subscription Sales */}
        <div className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/60 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <span className="text-[11px] font-semibold text-slate-500 block">Subscription Sales</span>
            <strong className="text-lg font-black text-slate-900 block truncate">
              PKR {computed.curRevenue.toLocaleString()}
            </strong>
            <span
              className={`text-[11px] font-extrabold ${
                computed.revDelta >= 0 ? 'text-emerald-600' : 'text-rose-600'
              }`}
            >
              {computed.revDelta >= 0 ? `▲ +${computed.revDelta}%` : `▼ ${computed.revDelta}%`} vs {computed.prevLabel}
            </span>
          </div>
          <Sparkline
            points={computed.buckets.map((b) => b.revenue)}
            positive={computed.revDelta >= 0}
          />
        </div>

        {/* 2. Active Subscriptions Count */}
        <div className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/60 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <span className="text-[11px] font-semibold text-slate-500 block">Active Subscriptions</span>
            <strong className="text-lg font-black text-slate-900 block">
              {computed.activeSubCount}
            </strong>
            <span
              className={`text-[11px] font-extrabold ${
                computed.subDelta >= 0 ? 'text-emerald-600' : 'text-rose-600'
              }`}
            >
              {computed.curSubCount} paid in period ({computed.subDelta >= 0 ? `+${computed.subDelta}%` : `${computed.subDelta}%`})
            </span>
          </div>
          <Sparkline
            points={computed.buckets.map((b) => b.subs)}
            positive={computed.subDelta >= 0}
          />
        </div>

        {/* 3. Bookings & Leads */}
        <div className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/60 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <span className="text-[11px] font-semibold text-slate-500 block">Bookings &amp; Leads</span>
            <strong className="text-lg font-black text-slate-900 block">
              {computed.curActivity}
            </strong>
            <span
              className={`text-[11px] font-extrabold ${
                computed.actDelta >= 0 ? 'text-emerald-600' : 'text-rose-600'
              }`}
            >
              {computed.actDelta >= 0 ? `▲ +${computed.actDelta}%` : `▼ ${computed.actDelta}%`} vs {computed.prevLabel}
            </span>
          </div>
          <Sparkline
            points={[computed.prevActivity, computed.curActivity]}
            positive={computed.actDelta >= 0}
          />
        </div>

        {/* 4. Partner Conversion Rate */}
        <div className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/60 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <span className="text-[11px] font-semibold text-slate-500 block">Partner Conversion Rate</span>
            <strong className="text-lg font-black text-slate-900 block">
              {computed.conversionRate}%
            </strong>
            <span className="text-[11px] font-semibold text-slate-500">
              {computed.paidPartners}/{computed.totalPartners} partners active
            </span>
          </div>
          <Sparkline
            points={[Math.max(0, computed.conversionRate - 5), computed.conversionRate]}
            positive={computed.conversionRate > 0}
          />
        </div>
      </div>

      {/* Animated Progress Comparison + Trend Bars */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-1">
        {/* Current vs Previous Progress Bars */}
        <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
          <div className="flex items-center justify-between text-[11px] font-bold text-slate-700">
            <span>Period Comparison ({computed.curLabel} vs {computed.prevLabel})</span>
            <span className={computed.revDelta >= 0 ? 'text-emerald-700' : 'text-rose-600'}>
              {computed.revDelta >= 0 ? 'Growing' : 'Down'}
            </span>
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-bold text-slate-700">{computed.curLabel}</span>
              <span className="font-black text-emerald-700">PKR {computed.curRevenue.toLocaleString()}</span>
            </div>
            <div className="h-2.5 rounded-full bg-slate-200 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-700 ${
                  computed.curRevenue >= computed.prevRevenue ? 'bg-emerald-500' : 'bg-rose-500'
                }`}
                style={{ width: `${Math.max(4, Math.round((computed.curRevenue / maxCompareRev) * 100))}%` }}
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-semibold text-slate-500">{computed.prevLabel}</span>
              <span className="font-bold text-slate-600">PKR {computed.prevRevenue.toLocaleString()}</span>
            </div>
            <div className="h-2.5 rounded-full bg-slate-200 overflow-hidden">
              <div
                className="h-full rounded-full bg-slate-400 transition-all duration-700"
                style={{ width: `${Math.max(4, Math.round((computed.prevRevenue / maxCompareRev) * 100))}%` }}
              />
            </div>
          </div>
        </div>

        {/* Animated Timeline Bars */}
        <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col justify-between">
          <div className="flex items-center justify-between text-[11px] font-bold text-slate-700 mb-2">
            <span>{period === 'TODAY' || period === 'WEEK' ? 'Daily Trend (Last 7 Days)' : period === 'MONTH' ? 'Monthly Trend (6 Months)' : 'Yearly Trend'}</span>
            <span className="text-slate-500 font-semibold">Live Neon DB</span>
          </div>
          <div className="flex items-end gap-2 h-20 pt-2">
            {computed.buckets.map((b) => {
              const pct = b.revenue > 0 ? Math.max(12, Math.round((b.revenue / computed.maxBucketRev) * 100)) : 6;
              return (
                <div key={b.label} className="flex-1 flex flex-col items-center gap-1 h-full justify-end group">
                  <div className="w-full flex-1 flex items-end">
                    <div
                      title={`${b.label}: PKR ${b.revenue.toLocaleString()} (${b.subs} subs)`}
                      className={`w-full rounded-t-lg transition-all duration-700 ${
                        b.revenue > 0 ? 'bg-emerald-500 group-hover:bg-emerald-600' : 'bg-slate-200'
                      }`}
                      style={{ height: `${pct}%` }}
                    />
                  </div>
                  <span className="text-[10px] font-bold text-slate-500">{b.label}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}

