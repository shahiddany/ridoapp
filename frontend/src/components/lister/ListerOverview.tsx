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
} from 'lucide-react';
import { ListerBookingRequests } from '@/components/lister/ListerBookingRequests';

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
  onNavigate: (tab: string) => void;
}

function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone,
  onClick,
}: {
  label: string;
  value: string;
  hint: string;
  icon: React.ElementType;
  tone: string;
  onClick?: () => void;
}) {
  const body = (
    <>
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold text-slate-500 truncate">{label}</span>
        <span className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 ${tone}`}>
          <Icon className="w-3.5 h-3.5" />
        </span>
      </div>
      <span className="text-lg sm:text-2xl font-black text-slate-900 mt-1.5 block truncate">{value}</span>
      <span className="text-[10px] sm:text-[11px] text-slate-500 block mt-0.5 truncate">{hint}</span>
    </>
  );
  const cls = 'p-3.5 bg-white rounded-2xl border border-slate-200/90 shadow-2xs text-left';
  if (!onClick) return <div className={cls}>{body}</div>;
  return (
    <button type="button" onClick={onClick} className={`${cls} hover:border-emerald-300 transition cursor-pointer`}>
      {body}
    </button>
  );
}

const QUICK_ACTIONS = [
  { tab: 'ledger', label: 'Log direct rental & customer ID (Sales Log)', icon: BookOpen },
  { tab: 'add_vehicle', label: 'Add new vehicle to showroom', icon: Plus },
  { tab: 'requests', label: 'Review online booking requests', icon: CalendarCheck },
  { tab: 'analytics', label: 'Full analytics & clicks report', icon: BarChart2 },
  { tab: 'settings', label: 'Account, auto-reply & support', icon: Settings },
];

export function ListerOverview({ businessName, operatingCity, statusMessage, onNavigate }: ListerOverviewProps) {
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
    <div className="space-y-4">
      {/* Sleek Mobile-First & Clean Desktop Fleet Command Banner */}
      <div className="p-4 sm:p-5 bg-slate-900 bg-gradient-to-br from-slate-900 via-slate-900 to-[#0B3B2E] text-white rounded-2xl shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 border border-slate-800">
        <div className="min-w-0">
          <span className="text-[10px] uppercase tracking-wider font-extrabold text-emerald-400 block">
            Fleet Showroom · {operatingCity}
          </span>
          <h2 className="text-lg sm:text-xl font-black mt-0.5 text-white truncate">{businessName}</h2>
          <p className="text-xs sm:text-sm text-white font-medium mt-1.5 leading-relaxed">{statusMessage}</p>
        </div>
        <div className="grid grid-cols-2 sm:flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('ledger')}
            className="h-9 px-3.5 bg-white text-slate-950 hover:bg-emerald-50 rounded-xl text-xs font-extrabold transition shadow-2xs whitespace-nowrap flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <BookOpen className="w-3.5 h-3.5 text-[#0B6B4F]" />
            <span>+ Log Sale</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('add_vehicle')}
            className="h-9 px-3.5 bg-[#0B6B4F] hover:bg-[#08513C] text-white rounded-xl text-xs font-extrabold transition shadow-2xs whitespace-nowrap flex items-center justify-center gap-1 cursor-pointer"
          >
            <span>+ Add Vehicle</span>
          </button>
        </div>
      </div>

      {error && <p className="text-xs text-red-600 font-semibold">{error}</p>}

      {!data && !error && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 animate-pulse">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="p-3.5 bg-white rounded-2xl border border-slate-200 h-24 space-y-2">
              <div className="h-3 w-20 bg-slate-200 rounded" />
              <div className="h-6 w-16 bg-slate-200 rounded" />
              <div className="h-2.5 w-28 bg-slate-100 rounded" />
            </div>
          ))}
        </div>
      )}

      {data && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
            <StatCard
              label="Showroom Fleet"
              value={`${data.listings.live} / ${data.listings.total}`}
              hint={`${data.listings.pending} pending · ${data.listings.paused} paused`}
              icon={Car}
              tone="bg-emerald-100 text-emerald-700"
              onClick={() => onNavigate('fleet')}
            />
            <StatCard
              label="Online Requests"
              value={String(data.bookings.pending)}
              hint={data.bookings.pending > 0 ? 'Awaiting confirmation' : `${data.bookings.confirmed} confirmed`}
              icon={Clock}
              tone="bg-amber-100 text-amber-700"
              onClick={() => onNavigate('requests')}
            />
            <StatCard
              label="Vehicles Out"
              value={String((data.ledger?.activeOut || 0) + data.bookings.active)}
              hint={`${data.ledger?.totalEntries || 0} logged in Sales Log`}
              icon={BookOpen}
              tone="bg-sky-100 text-sky-700"
              onClick={() => onNavigate('ledger')}
            />
            <StatCard
              label="Monthly Business"
              value={`PKR ${combinedMonthlyRevenue.toLocaleString()}`}
              hint="Online + Direct Sales Log"
              icon={Wallet}
              tone="bg-emerald-100 text-[#0B6B4F]"
              onClick={() => onNavigate('ledger')}
            />
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 shadow-2xs space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-heading font-extrabold text-sm text-slate-900">30-Day Traffic &amp; Leads</h3>
                <p className="text-[11px] text-slate-500">Real views &amp; customer contact clicks across your listings</p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('analytics')}
                className="text-xs font-bold text-[#0B6B4F] hover:underline flex items-center gap-1 cursor-pointer"
              >
                Full Report <ArrowRight className="w-3 h-3" />
              </button>
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
              {[
                { label: 'Views', value: data.last30Days.views, icon: Eye },
                { label: 'WhatsApp', value: data.last30Days.whatsappClicks, icon: MessageCircle },
                { label: 'Calls', value: data.last30Days.callClicks, icon: Phone },
                { label: 'Chats', value: data.last30Days.chatClicks, icon: MessagesSquare },
                { label: 'Bookings', value: data.last30Days.bookingClicks, icon: CalendarCheck },
              ].map((m) => (
                <div key={m.label} className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                  <m.icon className="w-3.5 h-3.5 text-slate-400" />
                  <span className="text-base sm:text-xl font-black text-slate-900 block mt-1">{m.value}</span>
                  <span className="text-[10px] sm:text-[11px] text-slate-500 block truncate">{m.label}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
            <div className="xl:col-span-2 bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 shadow-2xs space-y-3">
              <div className="flex items-center justify-between pb-2.5 border-b border-slate-100">
                <div>
                  <h3 className="font-heading font-extrabold text-sm text-slate-900">Recent Customer Requests</h3>
                  <p className="text-[11px] text-slate-500">Confirm or message online bookings directly</p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('requests')}
                  className="text-xs font-bold text-[#0B6B4F] hover:underline cursor-pointer"
                >
                  View all →
                </button>
              </div>
              <ListerBookingRequests limit={5} showFilters={false} onChanged={load} />
            </div>

            <div className="space-y-4">
              <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-2xs space-y-1.5">
                <h3 className="font-heading font-extrabold text-sm text-slate-900 mb-1.5">Quick Actions</h3>
                {QUICK_ACTIONS.map(({ tab, label, icon: Icon }) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => onNavigate(tab)}
                    className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl bg-slate-50 hover:bg-emerald-50 border border-slate-100 hover:border-emerald-200 text-xs font-bold text-slate-800 transition cursor-pointer"
                  >
                    <span className="flex items-center gap-2 truncate">
                      <Icon className="w-3.5 h-3.5 text-[#0B6B4F] shrink-0" />
                      <span className="truncate">{label}</span>
                    </span>
                    <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  </button>
                ))}
              </div>

              <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-2xs space-y-2.5">
                <h3 className="font-heading font-extrabold text-sm text-slate-900">Top Vehicles (30 Days)</h3>
                {data.topListings.length === 0 ? (
                  <p className="text-xs text-slate-500">Add your first vehicle to start tracking views and showroom clicks.</p>
                ) : (
                  data.topListings.map((l) => (
                    <div key={l.id} className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-bold text-slate-800 truncate">{l.title}</span>
                        <span
                          className={`shrink-0 px-1.5 py-0.5 rounded text-[10px] font-bold ${
                            l.isPaused ? 'bg-slate-200 text-slate-600' : l.approvalStatus === 'APPROVED' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'
                          }`}
                        >
                          {l.isPaused ? 'Paused' : l.approvalStatus === 'APPROVED' ? 'Live' : 'Pending'}
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                        <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${(l.views / maxViews) * 100}%` }} />
                      </div>
                      <span className="text-[10px] text-slate-500">
                        {l.views} views · {l.contacts} contacts · {l.bookingClicks} booking clicks
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
