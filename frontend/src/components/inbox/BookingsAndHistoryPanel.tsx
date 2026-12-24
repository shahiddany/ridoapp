'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { CalendarDays, Loader2, MessagesSquare } from 'lucide-react';
import { RegisteredUser } from '@/data/userAuth';
import { ChatConversation, openBookingChat } from '@/data/chatEngine';

interface BookingRow {
  id: string;
  booking_reference: string;
  booking_status: string;
  customer_id: string | null;
  lister_id: string | null;
  customer_name: string | null;
  customer_phone: string | null;
  lister_name: string | null;
  lister_business_name: string | null;
  lister_phone: string | null;
  vehicle_title: string | null;
  listing_title?: string | null;
  service_type?: string | null;
  start_date: string;
  end_date: string;
  total_amount_pkr: number | string;
  created_at: string;
}

const ACTIVE_STATUSES = ['PENDING', 'CONFIRMED', 'ACTIVE'];

const STATUS_LABEL: Record<string, string> = {
  PENDING: 'Waiting for confirmation',
  CONFIRMED: 'Confirmed',
  ACTIVE: 'In progress',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
  DECLINED: 'Declined',
  DISPUTED: 'Disputed',
};

function shortDate(value: string): string {
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? String(value).slice(0, 10) : d.toLocaleDateString('en-PK', { day: '2-digit', month: 'short', year: 'numeric' });
}

function counterpart(row: BookingRow, user: RegisteredUser): { id: string | null; name: string; phone: string | null } {
  const isPartner = user.role !== 'CUSTOMER';
  if (isPartner) {
    return { id: row.customer_id, name: row.customer_name || 'Customer', phone: row.customer_phone };
  }
  return {
    id: row.lister_id,
    name: row.lister_business_name || row.lister_name || 'Host',
    phone: row.lister_phone,
  };
}

export function BookingsAndHistoryPanel({
  user,
  conversations,
  onOpened,
}: {
  user: RegisteredUser;
  conversations: ChatConversation[];
  onOpened: (convId: string) => void;
}) {
  const [rows, setRows] = useState<BookingRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [opening, setOpening] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/bookings', { credentials: 'include', cache: 'no-store' })
      .then((r) => r.json().catch(() => null))
      .then((data) => {
        if (cancelled) return;
        if (!data?.success) {
          setError(data?.error || 'Could not load bookings.');
          return;
        }
        setRows(Array.isArray(data.bookings) ? data.bookings : []);
      })
      .catch(() => {
        if (!cancelled) setError('Network error while loading bookings.');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const active = useMemo(() => (rows ?? []).filter((r) => ACTIVE_STATUSES.includes(String(r.booking_status).toUpperCase())), [rows]);
  const past = useMemo(() => (rows ?? []).filter((r) => !ACTIVE_STATUSES.includes(String(r.booking_status).toUpperCase())), [rows]);

  const history = useMemo(() => {
    const byPerson = new Map<string, { name: string; vehicle: string; lastAt: string; booked: boolean; convId: string | null }>();
    for (const row of rows ?? []) {
      const who = counterpart(row, user);
      const key = who.id ?? `ref-${row.booking_reference}`;
      const existing = byPerson.get(key);
      const at = row.created_at;
      if (!existing || at > existing.lastAt) {
        byPerson.set(key, {
          name: who.name,
          vehicle: row.vehicle_title || row.listing_title || 'GoRido Booking',
          lastAt: at,
          booked: true,
          convId: `booking-${row.booking_reference}`,
        });
      }
    }
    for (const conv of conversations) {
      if (conv.bookingRef) continue;
      const partnerId = conv.participantIds.find((id) => id !== user.id);
      if (!partnerId || byPerson.has(partnerId)) continue;
      byPerson.set(partnerId, {
        name: conv.participantNames[partnerId] || 'Contact',
        vehicle: conv.about || 'Enquiry',
        lastAt: new Date(conv.updatedAt || conv.lastMessageTimestamp || 0).toISOString(),
        booked: false,
        convId: conv.id,
      });
    }
    return Array.from(byPerson.values()).sort((a, b) => (a.lastAt < b.lastAt ? 1 : -1));
  }, [rows, conversations, user]);

  const openBooking = (row: BookingRow) => {
    const who = counterpart(row, user);
    if (!who.id) return;
    setOpening(row.id);
    const convId = openBookingChat({
      currentUser: user,
      partnerId: who.id,
      partnerName: who.name,
      partnerRole: user.role === 'CUSTOMER' ? 'LISTER' : 'CUSTOMER',
      partnerPhone: who.phone || '',
      about: row.vehicle_title || row.listing_title || 'Booking',
      bookingRef: row.booking_reference,
    });
    setOpening(null);
    onOpened(convId);
  };

  const renderBooking = (row: BookingRow) => {
    const status = String(row.booking_status).toUpperCase();
    const who = counterpart(row, user);
    return (
      <div key={row.id} className="p-3 rounded-xl border border-slate-200 bg-white space-y-2">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <span className="font-mono text-[10px] font-bold text-slate-600 bg-slate-100 px-1.5 py-0.5 rounded">{row.booking_reference}</span>
            <h4 className="font-bold text-xs text-slate-900 truncate mt-1">{row.vehicle_title || row.listing_title || 'GoRido Booking'}</h4>
            <p className="text-[11px] text-slate-500">
              {shortDate(row.start_date)} to {shortDate(row.end_date)} · {who.name}
            </p>
          </div>
          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 shrink-0">
            {STATUS_LABEL[status] || status}
          </span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-black text-slate-900">PKR {Number(row.total_amount_pkr).toLocaleString()}</span>
          <button
            type="button"
            disabled={!who.id || opening === row.id}
            onClick={() => openBooking(row)}
            className="px-2.5 py-1.5 rounded-lg bg-[#0B6B4F] text-white text-[11px] font-bold flex items-center gap-1 disabled:opacity-40 cursor-pointer"
          >
            <MessagesSquare className="w-3.5 h-3.5" /> Open chat
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="flex-1 overflow-y-auto p-3 space-y-3">
      {error && <p className="text-xs font-semibold text-red-600">{error}</p>}
      {rows === null && !error && (
        <div className="space-y-2.5 py-2">
          {[1, 2, 3].map((idx) => (
            <div key={idx} className="p-3 rounded-xl border border-slate-200/80 bg-white space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div className="space-y-1.5 flex-1">
                  <div className="h-3.5 w-20 rounded bg-slate-200 animate-pulse" />
                  <div className="h-3.5 w-36 rounded bg-slate-200 animate-pulse" />
                  <div className="h-2.5 w-44 rounded bg-slate-100 animate-pulse" />
                </div>
                <div className="h-5 w-20 rounded-full bg-slate-100 animate-pulse shrink-0" />
              </div>
              <div className="flex items-center justify-between pt-1">
                <div className="h-3.5 w-20 rounded bg-slate-200 animate-pulse" />
                <div className="h-7 w-24 rounded-lg bg-emerald-100/70 animate-pulse" />
              </div>
            </div>
          ))}
        </div>
      )}

      {rows !== null && (
        <div className="space-y-4">
          <div className="space-y-2">
            <h5 className="text-[11px] font-bold uppercase text-slate-500 flex items-center gap-1">
              <CalendarDays className="w-3.5 h-3.5" /> Active ({active.length})
            </h5>
            {active.length === 0 ? <p className="text-xs text-slate-500">No active bookings.</p> : active.map(renderBooking)}
          </div>
          <div className="space-y-2">
            <h5 className="text-[11px] font-bold uppercase text-slate-500">Past ({past.length})</h5>
            {past.length === 0 ? <p className="text-xs text-slate-500">No past bookings yet.</p> : past.map(renderBooking)}
          </div>
        </div>
      )}

      {rows !== null && (
        <div className="space-y-2">
          <h5 className="text-[11px] font-bold uppercase text-slate-500">Contact history</h5>
          <p className="text-[11px] text-slate-500">
            Everyone you have booked or enquired with. Open a chat to continue the discussion.
          </p>
          {history.length === 0 && <p className="text-xs text-slate-500">No contact history yet.</p>}
          {history.map((h) => (
            <div key={`${h.name}-${h.lastAt}`} className="p-3 rounded-xl border border-slate-200 bg-white flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-xs text-slate-900 truncate">{h.name}</span>
                  <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${h.booked ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'}`}>
                    {h.booked ? 'Booked' : 'Enquired'}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 truncate">
                  {h.vehicle} · {shortDate(h.lastAt)}
                </p>
              </div>
              {h.convId && (
                <button
                  type="button"
                  onClick={() => onOpened(h.convId as string)}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-[11px] font-bold text-slate-800 shrink-0 cursor-pointer"
                >
                  Open
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
