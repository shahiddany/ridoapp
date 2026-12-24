'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  Calendar,
  Clock,
  MapPin,
  Phone,
  MessageCircle,
  UserCheck,
  RefreshCw,
  CheckCircle2,
  Sparkles,
  Car,
  Plane,
  Users,
  FileText,
} from 'lucide-react';

export interface ConciergeEventRequestRow {
  id: string;
  request_type: 'WEDDING' | 'AIRPORT_PICKUP' | 'FAMILY_TRIP' | 'CUSTOM';
  service_category: string;
  customer_user_id: string | null;
  customer_name: string;
  customer_phone: string;
  city: string;
  event_date: string | null;
  event_time: string | null;
  return_date: string | null;
  vehicle_preference: string | null;
  request_details: string;
  status: 'NEW' | 'ASSIGNED' | 'IN_PROGRESS' | 'FULFILLED' | 'CLOSED';
  assigned_agent_id: string | null;
  assigned_agent_name: string | null;
  admin_notes: string | null;
  agent_notes: string | null;
  created_at: string;
  updated_at: string;
}

interface StaffAgentOption {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  city: string | null;
}

const TYPE_META: Record<
  ConciergeEventRequestRow['request_type'],
  { label: string; chipBg: string; icon: React.ComponentType<{ className?: string }> }
> = {
  WEDDING: {
    label: 'Wedding Booking',
    chipBg: 'bg-amber-100 text-amber-950 border-amber-300',
    icon: Sparkles,
  },
  AIRPORT_PICKUP: {
    label: 'Airport Pickup / Drop',
    chipBg: 'bg-sky-100 text-sky-950 border-sky-300',
    icon: Plane,
  },
  FAMILY_TRIP: {
    label: 'Family Event / Group Trip',
    chipBg: 'bg-emerald-100 text-emerald-950 border-emerald-300',
    icon: Users,
  },
  CUSTOM: {
    label: 'Custom Vehicle Request',
    chipBg: 'bg-slate-100 text-slate-900 border-slate-300',
    icon: Car,
  },
};

const STATUS_BADGE: Record<ConciergeEventRequestRow['status'], string> = {
  NEW: 'bg-rose-100 text-rose-900 border-rose-300',
  ASSIGNED: 'bg-amber-100 text-amber-950 border-amber-300',
  IN_PROGRESS: 'bg-blue-100 text-blue-900 border-blue-300',
  FULFILLED: 'bg-emerald-100 text-emerald-900 border-emerald-300',
  CLOSED: 'bg-slate-100 text-slate-700 border-slate-300',
};

function toWhatsAppDigits(phone: string): string {
  const digits = String(phone || '').replace(/\D/g, '');
  if (digits.startsWith('03') && digits.length === 11) {
    return `92${digits.slice(1)}`;
  }
  if (digits.startsWith('3') && digits.length === 10) {
    return `92${digits}`;
  }
  return digits;
}

export function ConciergeEventRequestsDesk({
  mode,
  onNewCountChange,
}: {
  mode: 'SUPER_ADMIN' | 'AGENT';
  onNewCountChange?: (count: number) => void;
}) {
  const [requests, setRequests] = useState<ConciergeEventRequestRow[]>([]);
  const [agents, setAgents] = useState<StaffAgentOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [typeFilter, setTypeFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/concierge-requests?t=${Date.now()}`, {
        cache: 'no-store',
        credentials: 'include',
      });
      const data = await res.json().catch(() => null);
      if (data?.success && Array.isArray(data.requests)) {
        setRequests(data.requests);
        if (Array.isArray(data.agents)) {
          setAgents(data.agents);
        }
        if (onNewCountChange) {
          onNewCountChange(Number(data.newCount || 0));
        }
      }
    } catch {
    } finally {
      setLoading(false);
    }
  }, [onNewCountChange]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const updateRow = async (
    id: string,
    patch: {
      assignedAgentId?: string | null;
      status?: ConciergeEventRequestRow['status'];
      adminNotes?: string;
      agentNotes?: string;
    }
  ) => {
    setSavingId(id);
    try {
      const res = await fetch('/api/concierge-requests', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ id, ...patch }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success && data.request) {
        setRequests((prev) => {
          const next = prev.map((r) => (r.id === id ? data.request : r));
          if (onNewCountChange) {
            const cnt = next.filter((r) =>
              mode === 'SUPER_ADMIN' ? r.status === 'NEW' : r.status === 'ASSIGNED'
            ).length;
            onNewCountChange(cnt);
          }
          return next;
        });
        setFeedback('Saved successfully.');
        setTimeout(() => setFeedback(null), 2600);
      } else {
        setFeedback(data?.error || 'Could not update request.');
        setTimeout(() => setFeedback(null), 3500);
      }
    } catch {
      setFeedback('Network error while updating request.');
      setTimeout(() => setFeedback(null), 3500);
    } finally {
      setSavingId(null);
    }
  };

  const visibleRequests = requests.filter((r) => {
    if (typeFilter !== 'ALL' && r.request_type !== typeFilter) return false;
    if (statusFilter !== 'ALL' && r.status !== statusFilter) return false;
    return true;
  });

  const counts = {
    total: requests.length,
    wedding: requests.filter((r) => r.request_type === 'WEDDING').length,
    airport: requests.filter((r) => r.request_type === 'AIRPORT_PICKUP').length,
    family: requests.filter((r) => r.request_type === 'FAMILY_TRIP').length,
    custom: requests.filter((r) => r.request_type === 'CUSTOM').length,
    pending: requests.filter((r) => r.status === 'NEW' || r.status === 'ASSIGNED').length,
  };

  return (
    <div className="space-y-5">
      {/* Header Summary Banner */}
      <div className="rounded-[24px] bg-[#14213D] text-white p-5 sm:p-6 shadow-md border border-[#26324B]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-heading font-bold bg-[#FFB020] text-[#14213D]">
              <Sparkles className="w-3.5 h-3.5" />
              {mode === 'SUPER_ADMIN'
                ? 'Super Admin Event & Custom Concierge Desk'
                : 'Assigned Event & Custom Vehicle Desk'}
            </span>
            <h2 className="font-heading font-bold text-xl sm:text-2xl mt-2">
              {mode === 'SUPER_ADMIN'
                ? 'Wedding, Airport, Family Event & Custom Vehicle Bookings'
                : 'Customer Event Bookings Assigned to You'}
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 mt-1">
              {mode === 'SUPER_ADMIN'
                ? 'Direct bookings placed from the Home page with required Date & Time. Manage directly or assign to an Agent to contact the customer and arrange the vehicle.'
                : 'Call or WhatsApp the customer, confirm their event Date & Time, arrange the matching vehicle, and update status below.'}
            </p>
          </div>
          <button
            type="button"
            onClick={loadData}
            disabled={loading}
            className="h-11 px-4 rounded-2xl bg-white/10 hover:bg-white/20 text-white text-xs font-heading font-bold inline-flex items-center gap-2 self-start sm:self-center cursor-pointer transition"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>

        {/* Quick Counters */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 mt-5">
          {[
            { k: 'ALL', label: 'All Requests', n: counts.total },
            { k: 'WEDDING', label: 'Wedding', n: counts.wedding },
            { k: 'AIRPORT_PICKUP', label: 'Airport Pickup', n: counts.airport },
            { k: 'FAMILY_TRIP', label: 'Family Event', n: counts.family },
            { k: 'CUSTOM', label: 'Custom Ask', n: counts.custom },
          ].map((item) => (
            <button
              key={item.k}
              type="button"
              onClick={() => setTypeFilter(item.k)}
              className={`rounded-2xl p-3 text-left transition cursor-pointer border ${
                typeFilter === item.k
                  ? 'bg-[#FFB020] text-[#14213D] border-[#FFB020]'
                  : 'bg-white/8 text-white border-white/10 hover:bg-white/14'
              }`}
            >
              <div className="text-[11px] font-medium opacity-85">{item.label}</div>
              <div className="text-xl font-heading font-extrabold mt-0.5">{item.n}</div>
            </button>
          ))}
        </div>
      </div>

      {/* Status Filter Pills */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {(['ALL', 'NEW', 'ASSIGNED', 'IN_PROGRESS', 'FULFILLED', 'CLOSED'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`h-9 px-3.5 rounded-full text-xs font-heading font-bold transition cursor-pointer border ${
                statusFilter === st
                  ? 'bg-[#14213D] text-white border-[#14213D]'
                  : 'bg-[var(--card)] text-[var(--ink)] border-[var(--line)] hover:border-[#14213D]'
              }`}
            >
              {st === 'ALL' ? 'All Statuses' : st.replace('_', ' ')}
            </button>
          ))}
        </div>
        {feedback && (
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-100 text-emerald-900 text-xs font-bold">
            <CheckCircle2 className="w-3.5 h-3.5" />
            {feedback}
          </span>
        )}
      </div>

      {/* Request Cards */}
      {loading && requests.length === 0 ? (
        <div className="rounded-[24px] border border-[var(--line)] bg-[var(--card)] p-8 text-center text-sm text-[var(--mut)]">
          Loading event &amp; custom booking requests...
        </div>
      ) : visibleRequests.length === 0 ? (
        <div className="rounded-[24px] border border-[var(--line)] bg-[var(--card)] p-10 text-center space-y-2">
          <div className="font-heading font-bold text-lg text-[var(--ink)]">
            No matching requests right now
          </div>
          <p className="text-sm text-[var(--mut)] max-w-md mx-auto">
            {mode === 'SUPER_ADMIN'
              ? 'When a customer books a Wedding car, Airport pickup, Family event vehicle, or submits a custom request on the Home page, it appears here immediately.'
              : 'When Super Admin assigns a Wedding, Airport, Family event, or custom vehicle request to you, it will show up here with full date, time, and customer phone details.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {visibleRequests.map((reqRow) => {
            const meta = TYPE_META[reqRow.request_type] || TYPE_META.CUSTOM;
            const TypeIcon = meta.icon;
            const waDigits = toWhatsAppDigits(reqRow.customer_phone);
            const waMsg = encodeURIComponent(
              `Assalam o Alaikum ${reqRow.customer_name}, this is GoRido Concierge Desk regarding your ${meta.label} request in ${reqRow.city}${
                reqRow.event_date ? ` for ${reqRow.event_date}` : ''
              }${reqRow.event_time ? ` at ${reqRow.event_time}` : ''}.`
            );
            const noteKey = `${reqRow.id}:${mode}`;
            const currentNoteVal =
              noteDrafts[noteKey] !== undefined
                ? noteDrafts[noteKey]
                : (mode === 'SUPER_ADMIN' ? reqRow.admin_notes : reqRow.agent_notes) || '';

            return (
              <div
                key={reqRow.id}
                className="rounded-[24px] border border-[var(--line)] bg-[var(--card)] p-5 shadow-2xs space-y-4"
              >
                {/* Top Row: Badges + Created timestamp */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-heading font-bold border ${meta.chipBg}`}
                    >
                      <TypeIcon className="w-3.5 h-3.5" />
                      {meta.label}
                    </span>
                    <span
                      className={`inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-heading font-extrabold border ${
                        STATUS_BADGE[reqRow.status] || STATUS_BADGE.NEW
                      }`}
                    >
                      {reqRow.status.replace('_', ' ')}
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--mut)]">
                      <MapPin className="w-3.5 h-3.5 text-[#FFB020]" />
                      {reqRow.city}
                    </span>
                  </div>
                  <span className="text-xs text-[var(--mut)]">
                    Placed {new Date(reqRow.created_at).toLocaleString('en-PK', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>

                {/* Middle Grid: Customer + Date/Time + Request Details */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                  {/* Customer Info & Direct Call / WhatsApp */}
                  <div className="rounded-2xl bg-[var(--bg)] p-3.5 border border-[var(--line)] space-y-2.5">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--mut)]">
                      Customer Contact
                    </div>
                    <div className="font-heading font-bold text-base text-[var(--ink)]">
                      {reqRow.customer_name}
                    </div>
                    <div className="font-mono text-sm font-semibold text-[var(--ink)]">
                      {reqRow.customer_phone}
                    </div>
                    <div className="flex items-center gap-2 pt-1">
                      <a
                        href={`tel:${reqRow.customer_phone}`}
                        className="flex-1 h-10 rounded-xl bg-[#14213D] hover:bg-[#1E315C] text-white text-xs font-heading font-bold inline-flex items-center justify-center gap-1.5"
                      >
                        <Phone className="w-3.5 h-3.5 text-[#FFB020]" />
                        <span>Call</span>
                      </a>
                      {waDigits && (
                        <a
                          href={`https://wa.me/${waDigits}?text=${waMsg}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex-1 h-10 rounded-xl bg-[#25D366] hover:bg-[#1EBE5B] text-[#05291A] text-xs font-heading font-bold inline-flex items-center justify-center gap-1.5"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>WhatsApp</span>
                        </a>
                      )}
                    </div>
                  </div>

                  {/* Required Date & Time + Vehicle Preference */}
                  <div className="rounded-2xl bg-[var(--bg)] p-3.5 border border-[var(--line)] space-y-2">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--mut)]">
                      Required Date, Time &amp; Vehicle
                    </div>
                    <div className="flex items-center gap-2 text-sm font-heading font-bold text-[var(--ink)]">
                      <Calendar className="w-4 h-4 text-[#FFB020] shrink-0" />
                      <span>
                        {reqRow.event_date || 'Flexible Date'}
                        {reqRow.return_date ? ` → ${reqRow.return_date}` : ''}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-sm font-semibold text-[var(--ink)]">
                      <Clock className="w-4 h-4 text-[#FFB020] shrink-0" />
                      <span>{reqRow.event_time || 'Time to be confirmed on call'}</span>
                    </div>
                    {reqRow.vehicle_preference && (
                      <div className="flex items-center gap-2 text-xs font-semibold text-[var(--mut)] pt-0.5">
                        <Car className="w-3.5 h-3.5 shrink-0" />
                        <span>Preferred: {reqRow.vehicle_preference}</span>
                      </div>
                    )}
                  </div>

                  {/* Customer Notes + Assignment Controls */}
                  <div className="rounded-2xl bg-[var(--bg)] p-3.5 border border-[var(--line)] space-y-2.5">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--mut)]">
                      Customer Requirement
                    </div>
                    <p className="text-sm text-[var(--ink)] leading-snug">
                      {reqRow.request_details}
                    </p>
                    {reqRow.assigned_agent_name && (
                      <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#FFF1D6] text-[#14213D] text-xs font-heading font-bold">
                        <UserCheck className="w-3.5 h-3.5" />
                        <span>Assigned: {reqRow.assigned_agent_name}</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Bottom Action Strip: Agent Assignment + Status + Follow-up Notes */}
                <div className="pt-2 border-t border-[var(--line)] grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                  {mode === 'SUPER_ADMIN' && (
                    <div className="md:col-span-4">
                      <label className="block text-[11px] font-bold text-[var(--mut)] mb-1">
                        Assign to Agent
                      </label>
                      <select
                        value={reqRow.assigned_agent_id || ''}
                        disabled={savingId === reqRow.id}
                        onChange={(e) =>
                          updateRow(reqRow.id, {
                            assignedAgentId: e.target.value || null,
                          })
                        }
                        className="w-full h-10 px-3 rounded-xl border border-[var(--line)] bg-[var(--bg)] text-xs font-semibold text-[var(--ink)]"
                      >
                        <option value="">— Manage Directly (Unassigned) —</option>
                        {agents.map((ag) => (
                          <option key={ag.id} value={ag.id}>
                            {ag.full_name || ag.email}
                            {ag.city ? ` (${ag.city})` : ''}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div className={mode === 'SUPER_ADMIN' ? 'md:col-span-3' : 'md:col-span-4'}>
                    <label className="block text-[11px] font-bold text-[var(--mut)] mb-1">
                      Booking Status
                    </label>
                    <select
                      value={reqRow.status}
                      disabled={savingId === reqRow.id}
                      onChange={(e) =>
                        updateRow(reqRow.id, {
                          status: e.target.value as ConciergeEventRequestRow['status'],
                        })
                      }
                      className="w-full h-10 px-3 rounded-xl border border-[var(--line)] bg-[var(--bg)] text-xs font-semibold text-[var(--ink)]"
                    >
                      <option value="NEW">NEW</option>
                      <option value="ASSIGNED">ASSIGNED</option>
                      <option value="IN_PROGRESS">IN PROGRESS</option>
                      <option value="FULFILLED">FULFILLED (Vehicle Arranged)</option>
                      <option value="CLOSED">CLOSED</option>
                    </select>
                  </div>

                  <div className={mode === 'SUPER_ADMIN' ? 'md:col-span-5' : 'md:col-span-8'}>
                    <label className="block text-[11px] font-bold text-[var(--mut)] mb-1">
                      <FileText className="w-3 h-3 inline mr-1" />
                      {mode === 'SUPER_ADMIN'
                        ? 'Instructions for Agent / Internal Note'
                        : 'Agent Call & Vehicle Arrangement Note'}
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={currentNoteVal}
                        onChange={(e) =>
                          setNoteDrafts((prev) => ({ ...prev, [noteKey]: e.target.value }))
                        }
                        placeholder={
                          mode === 'SUPER_ADMIN'
                            ? 'Add instructions or vehicle partner note...'
                            : 'Write outcome after speaking with customer...'
                        }
                        className="flex-1 h-10 px-3 rounded-xl border border-[var(--line)] bg-[var(--bg)] text-xs text-[var(--ink)]"
                      />
                      <button
                        type="button"
                        disabled={savingId === reqRow.id}
                        onClick={() =>
                          updateRow(
                            reqRow.id,
                            mode === 'SUPER_ADMIN'
                              ? { adminNotes: currentNoteVal }
                              : { agentNotes: currentNoteVal }
                          )
                        }
                        className="h-10 px-4 rounded-xl bg-[#14213D] hover:bg-[#1E315C] text-white text-xs font-heading font-bold cursor-pointer shrink-0"
                      >
                        {savingId === reqRow.id ? 'Saving...' : 'Save'}
                      </button>
                    </div>
                    {mode === 'AGENT' && reqRow.admin_notes && (
                      <p className="text-[11px] text-amber-700 font-semibold mt-1">
                        Super Admin Note: {reqRow.admin_notes}
                      </p>
                    )}
                    {mode === 'SUPER_ADMIN' && reqRow.agent_notes && (
                      <p className="text-[11px] text-emerald-700 font-semibold mt-1">
                        Agent Update: {reqRow.agent_notes}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

