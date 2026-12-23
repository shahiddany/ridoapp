'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { MessageCircle, MessagesSquare, ChevronDown, ChevronUp, Loader2 } from 'lucide-react';
import { formatPKR } from '@/lib/api';
import { getActiveUser } from '@/data/userAuth';
import { getWhatsAppTargetUrl, openBookingChat } from '@/data/chatEngine';

export interface ListerBookingRow {
  id: string;
  booking_reference: string;
  booking_status: string;
  service_type: string;
  customer_id: string | null;
  customer_name: string | null;
  customer_phone: string | null;
  vehicle_title: string | null;
  listing_title?: string | null;
  vehicle_city: string | null;
  start_date: string;
  end_date: string;
  days: number;
  total_amount_pkr: number | string;
  pickup_location: string | null;
  dropoff_location: string | null;
  special_requests: string | null;
  payment_status: string | null;
  created_at: string;
}

type FilterKey = 'ALL' | 'PENDING' | 'CONFIRMED' | 'ACTIVE' | 'COMPLETED' | 'CLOSED';

const FILTERS: { key: FilterKey; label: string; statuses: string[] }[] = [
  { key: 'PENDING', label: 'Pending', statuses: ['PENDING'] },
  { key: 'CONFIRMED', label: 'Confirmed', statuses: ['CONFIRMED'] },
  { key: 'ACTIVE', label: 'In progress', statuses: ['ACTIVE'] },
  { key: 'COMPLETED', label: 'Completed', statuses: ['COMPLETED'] },
  { key: 'CLOSED', label: 'Cancelled / Declined', statuses: ['CANCELLED', 'DECLINED', 'DISPUTED'] },
  { key: 'ALL', label: 'All', statuses: [] },
];

const STATUS_STYLE: Record<string, string> = {
  PENDING: 'bg-amber-100 text-amber-800',
  CONFIRMED: 'bg-emerald-100 text-emerald-800',
  ACTIVE: 'bg-blue-100 text-blue-800',
  COMPLETED: 'bg-slate-200 text-slate-700',
  CANCELLED: 'bg-red-100 text-red-700',
  DECLINED: 'bg-red-100 text-red-700',
  DISPUTED: 'bg-red-100 text-red-700',
};

const STATUS_LABEL: Record<string, string> = {
  PENDING: 'Pending',
  CONFIRMED: 'Confirmed',
  ACTIVE: 'In progress',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
  DECLINED: 'Declined',
  DISPUTED: 'Disputed',
};

function formatDate(value: string | null | undefined): string {
  if (!value) return '-';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleDateString('en-PK', { day: '2-digit', month: 'short', year: 'numeric' });
}

function formatServiceType(value: string | null | undefined): string {
  return String(value || 'CAR_RENTAL').replaceAll('_', ' ').toLowerCase().replace(/^\w/, (c) => c.toUpperCase());
}

function buildBookingSummary(b: ListerBookingRow): string {
  const lines = [
    `Booking ${b.booking_reference}`,
    `Vehicle: ${b.vehicle_title || b.listing_title || '-'}`,
    `Dates: ${formatDate(b.start_date)} to ${formatDate(b.end_date)} (${b.days} day${b.days === 1 ? '' : 's'})`,
    `Service: ${formatServiceType(b.service_type)}`,
    `Total: PKR ${formatPKR(Number(b.total_amount_pkr))}`,
  ];
  if (b.pickup_location) lines.push(`Pickup: ${b.pickup_location}`);
  return lines.join('\n');
}

interface ListerBookingRequestsProps {
  limit?: number;
  showFilters?: boolean;
  onChanged?: () => void;
}

export function ListerBookingRequests({ limit, showFilters = true, onChanged }: ListerBookingRequestsProps) {
  const router = useRouter();
  const [rows, setRows] = useState<ListerBookingRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<FilterKey>('ALL');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/bookings', { credentials: 'include', cache: 'no-store' });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        setError(data?.error || 'Could not load booking requests.');
        return;
      }
      setError(null);
      setRows(Array.isArray(data.bookings) ? data.bookings : []);
    } catch {
      setError('Network error while loading booking requests.');
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const visible = useMemo(() => {
    if (!rows) return [];
    const selected = FILTERS.find((f) => f.key === filter);
    const filtered = !selected || selected.statuses.length === 0
      ? rows
      : rows.filter((r) => selected.statuses.includes(String(r.booking_status).toUpperCase()));
    return limit ? filtered.slice(0, limit) : filtered;
  }, [rows, filter, limit]);

  const counts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const f of FILTERS) {
      map[f.key] = rows
        ? f.statuses.length === 0
          ? rows.length
          : rows.filter((r) => f.statuses.includes(String(r.booking_status).toUpperCase())).length
        : 0;
    }
    return map;
  }, [rows]);

  const changeStatus = async (row: ListerBookingRow, nextStatus: string) => {
    if (nextStatus === 'DECLINED' && !window.confirm(`Decline booking ${row.booking_reference}?`)) return;
    setBusyId(row.id);
    setActionError(null);
    try {
      const res = await fetch('/api/bookings', {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: row.id, bookingStatus: nextStatus }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        setActionError(data?.error || 'Could not update booking status.');
        return;
      }
      await load();
      onChanged?.();
    } catch {
      setActionError('Network error while updating booking.');
    } finally {
      setBusyId(null);
    }
  };

  const openChat = (row: ListerBookingRow) => {
    const user = getActiveUser();
    if (!user || !row.customer_id) return;
    const convId = openBookingChat({
      currentUser: user,
      partnerId: row.customer_id,
      partnerName: row.customer_name || 'Customer',
      partnerRole: 'CUSTOMER',
      partnerPhone: row.customer_phone || '',
      about: row.vehicle_title || row.listing_title || 'Booking',
      bookingRef: row.booking_reference,
    });
    router.push(`/inbox?conv=${encodeURIComponent(convId)}`);
  };

  const whatsappUrl = (row: ListerBookingRow) => {
    const text = `Assalam-o-Alaikum ${row.customer_name || ''}, regarding your booking:\n${buildBookingSummary(row)}`;
    return getWhatsAppTargetUrl(row.customer_phone || '', text);
  };

  if (error) {
    return <p className="text-xs text-red-600 font-semibold">{error}</p>;
  }
  if (rows === null) {
    return (
      <div className="flex items-center gap-2 text-xs text-slate-500 py-6">
        <Loader2 className="w-4 h-4 animate-spin" /> Loading booking requests...
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {showFilters && (
        <div className="flex flex-wrap gap-1.5">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => setFilter(f.key)}
              className={`px-3 py-1.5 rounded-full text-[11px] font-bold border transition cursor-pointer ${
                filter === f.key
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-600 border-slate-200 hover:border-slate-400'
              }`}
            >
              {f.label} <span className="opacity-70">({counts[f.key]})</span>
            </button>
          ))}
        </div>
      )}

      {actionError && <p className="text-xs text-red-600 font-semibold">{actionError}</p>}

      {visible.length === 0 ? (
        <div className="py-8 text-center text-xs text-slate-500 bg-slate-50 rounded-2xl border border-dashed border-slate-200">
          No booking requests in this view yet. New requests from customers appear here instantly.
        </div>
      ) : (
        <div className="space-y-3">
          {visible.map((r) => {
            const status = String(r.booking_status).toUpperCase();
            const expanded = expandedId === r.id;
            const busy = busyId === r.id;
            return (
              <div key={r.id} className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[11px] font-bold text-slate-700 bg-slate-100 px-2 py-0.5 rounded">
                        {r.booking_reference}
                      </span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${STATUS_STYLE[status] || 'bg-slate-100 text-slate-700'}`}>
                        {STATUS_LABEL[status] || status}
                      </span>
                    </div>
                    <h4 className="font-bold text-sm text-slate-900 mt-1 truncate">{r.vehicle_title || r.listing_title || 'Vehicle'}</h4>
                    <p className="text-[11px] text-slate-500">
                      {formatDate(r.start_date)} to {formatDate(r.end_date)} · {r.days} day{r.days === 1 ? '' : 's'} ·{' '}
                      {formatServiceType(r.service_type)}
                    </p>
                  </div>
                  <div className="sm:text-right shrink-0">
                    <span className="text-sm font-black text-slate-900">PKR {formatPKR(Number(r.total_amount_pkr))}</span>
                    <span className="text-[10px] text-slate-500 block">{r.payment_status === 'PAY_ON_PICKUP' ? 'Pay on pickup' : r.payment_status || ''}</span>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs bg-slate-50 rounded-xl p-3">
                  <div>
                    <span className="text-slate-500 text-[10px] block">Customer</span>
                    <span className="font-bold text-slate-800">{r.customer_name || 'Guest'}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 text-[10px] block">Phone</span>
                    <span className="font-mono font-bold text-slate-800">{r.customer_phone || '-'}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 text-[10px] block">Pickup</span>
                    <span className="font-bold text-slate-800 truncate block">{r.pickup_location || '-'}</span>
                  </div>
                </div>

                {expanded && (
                  <div className="text-xs text-slate-700 space-y-1.5 bg-slate-50 rounded-xl p-3">
                    <p><span className="text-slate-500">Drop-off:</span> {r.dropoff_location || 'Same as pickup'}</p>
                    <p><span className="text-slate-500">Special requests:</span> {r.special_requests || 'None'}</p>
                    <p><span className="text-slate-500">City:</span> {r.vehicle_city || '-'}</p>
                    <p><span className="text-slate-500">Requested on:</span> {formatDate(r.created_at)}</p>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {status === 'PENDING' && (
                    <>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => changeStatus(r, 'CONFIRMED')}
                        className="px-3 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-lg text-xs font-bold cursor-pointer"
                      >
                        Confirm
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => changeStatus(r, 'DECLINED')}
                        className="px-3 py-2 bg-white hover:bg-red-50 disabled:opacity-50 text-red-600 border border-red-200 rounded-lg text-xs font-bold cursor-pointer"
                      >
                        Decline
                      </button>
                    </>
                  )}
                  {status === 'CONFIRMED' && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => changeStatus(r, 'ACTIVE')}
                      className="px-3 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-lg text-xs font-bold cursor-pointer"
                    >
                      Mark handed over
                    </button>
                  )}
                  {status === 'ACTIVE' && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => changeStatus(r, 'COMPLETED')}
                      className="px-3 py-2 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white rounded-lg text-xs font-bold cursor-pointer"
                    >
                      Mark completed
                    </button>
                  )}
                  <a
                    href={whatsappUrl(r)}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3 py-2 bg-white hover:bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-lg text-xs font-bold flex items-center gap-1.5"
                  >
                    <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
                  </a>
                  <button
                    type="button"
                    disabled={!r.customer_id}
                    onClick={() => openChat(r)}
                    className="px-3 py-2 bg-white hover:bg-slate-50 disabled:opacity-40 text-slate-800 border border-slate-200 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <MessagesSquare className="w-3.5 h-3.5" /> Open chat
                  </button>
                  <button
                    type="button"
                    onClick={() => setExpandedId(expanded ? null : r.id)}
                    className="ml-auto px-2 py-2 text-xs font-bold text-slate-500 hover:text-slate-800 flex items-center gap-1 cursor-pointer"
                  >
                    {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                    {expanded ? 'Less' : 'Details'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
