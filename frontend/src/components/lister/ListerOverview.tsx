'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Car,
  Clock,
  Eye,
  MessageCircle,
  Phone,
  MessagesSquare,
  CalendarCheck,
  Plus,
  BarChart2,
  Settings,
  ArrowRight,
  BookOpen,
  Wallet,
  ShieldCheck,
  Receipt,
} from 'lucide-react';
import { ListerBookingRequests } from '@/components/lister/ListerBookingRequests';
import { V4Group, V4Row, V4KpiTriple, V4WeeklyBars } from '@/components/v4/RidoPrimitives';

interface DashboardData {
  profile: { name: string | null; businessName: string | null; city: string | null; phone: string | null };
  listings: { total: number; live: number; paused: number; pending: number };
  ledger?: {
    totalEntries: number;
    activeOut: number;
    monthSalesPkr: number;
    allTimeSalesPkr: number;
  };
  last30Days: {
    views: number;
    whatsappClicks: number;
    callClicks: number;
    chatClicks: number;
    bookingClicks: number;
    contacts: number;
  };
  bookings: {
    total: number;
    pending: number;
    confirmed: number;
    active: number;
    completed: number;
    cancelled: number;
    revenueCollected: number;
  };
  topListings: {
    id: string;
    title: string;
    city: string | null;
    dailyRate: number;
    isPaused: boolean;
    approvalStatus: string;
    views: number;
    contacts: number;
    bookingClicks: number;
  }[];
}

interface ListerOverviewProps {
  businessName: string;
  operatingCity: string;
  statusMessage: string;
  planName?: string | null;
  planDaysLeftText?: string | null;
  onNavigate: (tab: string) => void;
}

export function ListerOverview({
  businessName,
  operatingCity,
  statusMessage,
  planName,
  planDaysLeftText,
  onNavigate,
}: ListerOverviewProps) {
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/lister/dashboard', { credentials: 'include', cache: 'no-store' });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        setError(json?.error || 'Could not load your dashboard.');
        return;
      }
      setError(null);
      setData(json as DashboardData);
    } catch {
      setError('Network error while loading your dashboard.');
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const maxViews = Math.max(1, ...(data?.topListings.map((l) => l.views) || [1]));
  const combinedMonthlyRevenue =
    Number(data?.bookings.revenueCollected || 0) + Number(data?.ledger?.monthSalesPkr || 0);

  return (
    <div className="space-y-5">
      {/* High-contrast v4 Showroom Command Card (visible cleanly on Desktop & as crisp top status card) */}
      <div className="p-5 sm:p-6 rounded-[26px] bg-gradient-to-br from-[#064532] via-[#0B6B4F] to-[#08553E] text-white shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-4 border border-white/15">
        <div className="min-w-0">
          <span className="text-[11px] uppercase tracking-wider font-extrabold text-[#FFC93C] block">
            Showroom · {operatingCity}
          </span>
          <h2 className="font-heading text-xl sm:text-2xl font-extrabold mt-0.5 text-white truncate">
            {businessName}
          </h2>
          <p className="text-xs sm:text-sm text-white font-medium mt-1.5 leading-relaxed">{statusMessage}</p>
        </div>
        <div className="grid grid-cols-2 sm:flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('ledger')}
            className="keep-white-pill h-11 px-4 bg-white text-[#0b1512] hover:bg-emerald-50 rounded-[15px] text-xs font-heading font-extrabold transition shadow-xs whitespace-nowrap flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <BookOpen className="w-4 h-4 text-[#0B6B4F]" />
            <span>+ Log a trip</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('add_vehicle')}
            className="h-11 px-4 bg-white/16 hover:bg-white/24 border border-white/25 text-white rounded-[15px] text-xs font-heading font-extrabold transition whitespace-nowrap flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Post a car</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-[18px] bg-rose-500/10 border border-rose-500/30 text-xs text-rose-600 font-semibold">
          {error}
        </div>
      )}

      {!data && !error && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 animate-pulse">
          <div className="p-6 rounded-[26px] bg-[var(--card)] border border-[var(--line)] h-56" />
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-2.5">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-24 rounded-[22px] bg-[var(--card)] border border-[var(--line)]" />
              ))}
            </div>
            <div className="h-28 rounded-[24px] bg-[var(--card)] border border-[var(--line)]" />
          </div>
        </div>
      )}

      {data && (
        <>
          {/* v4 D30 / 50-owner-home 2-Column Decision + KPI/Weekly Bars Layout */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
            {/* LEFT 7 COLS: Live Customer Requests Queue (Decision Cards) */}
            <div className="xl:col-span-7 rounded-[28px] bg-[var(--card)] border border-[var(--line)] p-5 sm:p-6 shadow-xs space-y-4">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-[var(--line)]">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-heading font-extrabold text-[17px] text-[var(--ink)]">
                      Customer requests
                    </h3>
                    {data.bookings.pending > 0 && (
                      <span className="px-2.5 py-0.5 rounded-lg bg-[#FFC93C] text-[#1A1A1A] text-xs font-extrabold">
                        {data.bookings.pending} waiting
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[var(--mut)] mt-0.5">
                    Accept or decline direct bookings — papers unlock on confirmation
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('requests')}
                  className="text-xs font-heading font-bold text-[var(--a)] hover:underline cursor-pointer shrink-0"
                >
                  All requests →
                </button>
              </div>
              <ListerBookingRequests limit={4} showFilters={false} onChanged={load} />
            </div>

            {/* RIGHT 5 COLS: v4 KPI Triple + Weekly Bars + Clean .v4-grp Status Rows */}
            <div className="xl:col-span-5 space-y-4">
              <V4KpiTriple
                items={[
                  { value: data.last30Days.views.toLocaleString(), label: 'views (30d)' },
                  { value: data.last30Days.whatsappClicks.toLocaleString(), label: 'WhatsApp' },
                  { value: data.last30Days.callClicks.toLocaleString(), label: 'calls' },
                ]}
              />

              {/* Compact 4-tile Business Snapshot */}
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => onNavigate('fleet')}
                  className="p-4 rounded-[22px] bg-[var(--card)] border border-[var(--line)] hover:border-[var(--a)] transition text-left cursor-pointer"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[var(--mut)]">Live cars</span>
                    <Car className="w-4 h-4 text-[var(--a)]" />
                  </div>
                  <b className="block font-heading font-extrabold text-[22px] text-[var(--ink)] mt-1">
                    {data.listings.live} / {data.listings.total}
                  </b>
                  <span className="text-[11px] text-[var(--mut)]">
                    {data.listings.pending} in review · {data.listings.paused} paused
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('ledger')}
                  className="p-4 rounded-[22px] bg-[var(--card)] border border-[var(--line)] hover:border-[var(--a)] transition text-left cursor-pointer"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[var(--mut)]">This month</span>
                    <Wallet className="w-4 h-4 text-[var(--a)]" />
                  </div>
                  <b className="block font-heading font-extrabold text-[20px] text-[var(--ink)] mt-1 truncate">
                    Rs {combinedMonthlyRevenue.toLocaleString()}
                  </b>
                  <span className="text-[11px] text-[var(--mut)]">
                    {(data.ledger?.activeOut || 0) + data.bookings.active} out now · {data.ledger?.totalEntries || 0} logged
                  </span>
                </button>
              </div>

              <V4WeeklyBars
                title="Views & clicks breakdown"
                values={[
                  Math.max(1, data.last30Days.views),
                  Math.max(1, data.last30Days.whatsappClicks * 3),
                  Math.max(1, data.last30Days.callClicks * 4),
                  Math.max(1, data.last30Days.chatClicks * 4),
                  Math.max(1, data.last30Days.bookingClicks * 5),
                  Math.max(1, data.bookings.confirmed * 6),
                  Math.max(1, (data.ledger?.totalEntries || 0) * 5),
                ]}
                labels={['Views', 'WA', 'Calls', 'Chat', 'Book', 'Conf', 'Log']}
              />

              {/* v4 Grouped Action Rows (matches 50-owner-home.jpg & D30-owner-home.jpg) */}
              <V4Group>
                <V4Row
                  icon={<Receipt className="w-4 h-4" />}
                  title="Plan & invoices"
                  subtitle={planName || 'Subscription pass & quota'}
                  rightText={planDaysLeftText || 'Manage'}
                  showChevron
                  onClick={() => onNavigate('subscription')}
                />
                <V4Row
                  icon={<ShieldCheck className="w-4 h-4" />}
                  title="Showroom & map"
                  subtitle="Business location, CNIC & NTN papers"
                  showChevron
                  onClick={() => onNavigate('profile')}
                />
                <V4Row
                  icon={<MessagesSquare className="w-4 h-4" />}
                  title="Auto reply & support"
                  subtitle="Instant chat greeting & help tickets"
                  showChevron
                  onClick={() => onNavigate('settings')}
                />
                <V4Row
                  icon={<BarChart2 className="w-4 h-4" />}
                  title="Views and clicks"
                  subtitle={`${data.last30Days.contacts} total leads in 30 days`}
                  showChevron
                  onClick={() => onNavigate('analytics')}
                />
              </V4Group>
            </div>
          </div>

          {/* Top Vehicles Performance Strip */}
          {data.topListings.length > 0 && (
            <div className="rounded-[26px] bg-[var(--card)] border border-[var(--line)] p-5 shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-heading font-extrabold text-[15px] text-[var(--ink)]">
                  Top vehicles (last 30 days)
                </h3>
                <button
                  type="button"
                  onClick={() => onNavigate('fleet')}
                  className="text-xs font-heading font-bold text-[var(--a)] hover:underline flex items-center gap-1 cursor-pointer"
                >
                  Manage cars <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {data.topListings.slice(0, 6).map((l) => (
                  <div
                    key={l.id}
                    className="p-3.5 rounded-[18px] bg-[var(--bg-2)] border border-[var(--line)] space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-heading font-bold text-[var(--ink)] truncate">{l.title}</span>
                      <span
                        className={`shrink-0 px-2 py-0.5 rounded-lg text-[10px] font-bold ${
                          l.isPaused
                            ? 'bg-slate-500/15 text-[var(--mut)]'
                            : l.approvalStatus === 'APPROVED'
                            ? 'bg-[var(--mint)] text-[var(--a)]'
                            : 'bg-amber-500/15 text-amber-700'
                        }`}
                      >
                        {l.isPaused ? 'Paused' : l.approvalStatus === 'APPROVED' ? 'Live' : 'In review'}
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-[var(--line)] overflow-hidden">
                      <div
                        className="h-full bg-[var(--a)] rounded-full"
                        style={{ width: `${Math.max(8, (l.views / maxViews) * 100)}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-[var(--mut)]">
                      <span>{l.views} views · {l.contacts} clicks</span>
                      <span className="font-semibold text-[var(--ink-2)]">{l.bookingClicks} bookings</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
