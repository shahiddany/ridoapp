'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { CalendarRange, Loader2, Wallet } from 'lucide-react';
import { formatPKR } from '@/lib/api';

interface Row {
  booking_status: string;
  start_date: string;
  total_amount_pkr: number | string;
}

function firstOfMonth(): string {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), 1).toISOString().slice(0, 10);
}

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

export function ConfirmedBookingTotal() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [from, setFrom] = useState(firstOfMonth());
  const [to, setTo] = useState(today());
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/bookings', { credentials: 'include', cache: 'no-store' })
      .then((r) => r.json().catch(() => null))
      .then((data) => {
        if (!data?.success) {
          setError(data?.error || 'Could not load bookings.');
          return;
        }
        setRows(Array.isArray(data.bookings) ? data.bookings : []);
      })
      .catch(() => setError('Network error while loading bookings.'));
  }, []);

  const summary = useMemo(() => {
    const confirmed = (rows ?? []).filter((r) => {
      const day = String(r.start_date).slice(0, 10);
      return String(r.booking_status).toUpperCase() === 'CONFIRMED' && day >= from && day <= to;
    });
    return {
      count: confirmed.length,
      total: confirmed.reduce((sum, r) => sum + Number(r.total_amount_pkr || 0), 0),
    };
  }, [rows, from, to]);

  return (
    <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-semibold text-slate-500">Confirmed booking amount</span>
        <span className="w-8 h-8 rounded-xl flex items-center justify-center bg-violet-100 text-violet-700">
          <Wallet className="w-4 h-4" />
        </span>
      </div>
      {error && <p className="text-xs text-red-600 font-semibold">{error}</p>}
      {rows === null && !error ? (
        <div className="flex items-center gap-2 text-xs text-slate-500">
          <Loader2 className="w-4 h-4 animate-spin" /> Loading
        </div>
      ) : (
        <>
          <span className="text-2xl font-black text-slate-900 block">PKR {formatPKR(summary.total)}</span>
          <span className="text-[11px] text-slate-500 block">{summary.count} confirmed booking{summary.count === 1 ? '' : 's'} in range</span>
        </>
      )}
      <div className="grid grid-cols-2 gap-2 pt-1">
        <label className="flex flex-col gap-1 text-[10px] font-semibold text-slate-500">
          <span className="flex items-center gap-1">
            <CalendarRange className="w-3 h-3" /> From
          </span>
          <input suppressHydrationWarning
            type="date"
            value={from}
            max={to}
            onChange={(e) => setFrom(e.target.value)}
            className="h-8 px-2 border border-slate-300 rounded-lg text-xs text-slate-900"
          />
        </label>
        <label className="flex flex-col gap-1 text-[10px] font-semibold text-slate-500">
          <span>To</span>
          <input suppressHydrationWarning
            type="date"
            value={to}
            min={from}
            onChange={(e) => setTo(e.target.value)}
            className="h-8 px-2 border border-slate-300 rounded-lg text-xs text-slate-900"
          />
        </label>
      </div>
    </div>
  );
}
