'use client';

import React, { useState } from 'react';
import {
  Calendar,
  ExternalLink,
  EyeOff,
  Lock,
  Mail,
  MapPin,
  MessageCircle,
  MessageSquare,
  Paperclip,
  Phone,
  Send,
  ShieldCheck,
  User,
  X,
} from 'lucide-react';

interface TicketMsg {
  id: string;
  sender_role: string;
  sender_name: string;
  message: string;
  is_internal_note?: boolean;
  created_at: string;
}

export interface StaffTicketMeta {
  id: string;
  ticket_ref?: string;
  user_id?: string | null;
  user_name?: string | null;
  user_business_name?: string | null;
  user_phone?: string | null;
  user_email?: string | null;
  user_city?: string | null;
  user_kyc_status?: string | null;
  user_registered_at?: string | null;
  user_role?: string | null;
  user_provider_subtype?: string | null;
  reporter_name?: string | null;
  reporter_phone?: string | null;
  reporter_email?: string | null;
  status?: string | null;
  customer_status?: string | null;
  close_reason?: string | null;
  closed_by_name?: string | null;
  closed_at?: string | null;
  resolution_notes?: string | null;
}

function normalizeDialPhone(raw?: string | null): string {
  if (!raw) return '';
  return String(raw).replace(/[^\d+]/g, '');
}

function normalizeWhatsAppPhone(raw?: string | null): string {
  const digits = String(raw || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('03') && digits.length === 11) {
    return `92${digits.slice(1)}`;
  }
  if (digits.startsWith('92')) return digits;
  return digits;
}

export function StaffTicketThreadDrawer({
  ticketId,
  attachmentUrl,
  ticket,
  onTicketUpdated,
  dark = false,
}: {
  ticketId: string;
  attachmentUrl?: string | null;
  ticket?: StaffTicketMeta;
  onTicketUpdated?: () => void | Promise<void>;
  dark?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<TicketMsg[]>([]);
  const [replyText, setReplyText] = useState('');
  const [isInternalNote, setIsInternalNote] = useState(false);
  const [sending, setSending] = useState(false);

  // Silent User Profile & Activity Dossier (read-only, zero user notification)
  const [dossierOpen, setDossierOpen] = useState(false);
  const [dossierLoading, setDossierLoading] = useState(false);
  const [dossierData, setDossierData] = useState<any | null>(null);

  // Close Ticket with Mandatory Close Reason
  const [closePanelOpen, setClosePanelOpen] = useState(false);
  const [closeReasonPreset, setCloseReasonPreset] = useState('Issue Resolved & Verified with User');
  const [closeReasonNotes, setCloseReasonNotes] = useState('');
  const [closingBusy, setClosingBusy] = useState(false);
  const [closeErr, setCloseErr] = useState<string | null>(null);

  const registeredPhone = ticket?.user_phone || ticket?.reporter_phone || null;
  const registeredEmail = ticket?.user_email || ticket?.reporter_email || null;
  const registeredName =
    ticket?.user_business_name || ticket?.user_name || ticket?.reporter_name || 'Account Holder';
  const dialHref = normalizeDialPhone(registeredPhone);
  const waDigits = normalizeWhatsAppPhone(registeredPhone);
  const isClosed =
    String(ticket?.status || '').toUpperCase() === 'CLOSED' ||
    String(ticket?.customer_status || '').toUpperCase() === 'CLOSED';

  const loadThread = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/tickets?ticketId=${encodeURIComponent(ticketId)}&t=${Date.now()}`, {
        cache: 'no-store',
        credentials: 'include',
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success && Array.isArray(json.messages)) {
        setMessages(json.messages);
      }
    } catch {
    } finally {
      setLoading(false);
    }
  };

  const loadSilentUserDossier = async () => {
    if (!ticket?.user_id) return;
    setDossierOpen(true);
    setDossierLoading(true);
    try {
      const res = await fetch(
        `/api/tickets?inspectUserId=${encodeURIComponent(ticket.user_id)}&t=${Date.now()}`,
        {
          cache: 'no-store',
          credentials: 'include',
        }
      );
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) {
        setDossierData(json);
      }
    } catch {
    } finally {
      setDossierLoading(false);
    }
  };

  const handleToggle = () => {
    const next = !open;
    setOpen(next);
    if (next) void loadThread();
  };

  const handleSend = async () => {
    if (!replyText.trim()) return;
    setSending(true);
    try {
      const res = await fetch('/api/tickets', {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: ticketId,
          message: replyText.trim(),
          isInternalNote,
        }),
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) {
        setReplyText('');
        await loadThread();
        await onTicketUpdated?.();
      }
    } catch {
    } finally {
      setSending(false);
    }
  };

  const handleConfirmCloseTicket = async () => {
    const finalCloseReason = [closeReasonPreset, closeReasonNotes.trim()]
      .filter(Boolean)
      .join(' — ');
    if (finalCloseReason.length < 3) {
      setCloseErr('Please select or enter a close reason.');
      return;
    }
    setClosingBusy(true);
    setCloseErr(null);
    try {
      const res = await fetch('/api/tickets', {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: ticketId,
          status: 'CLOSED',
          customerStatus: 'CLOSED',
          closeReason: finalCloseReason,
          resolutionNotes: finalCloseReason,
        }),
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) {
        setClosePanelOpen(false);
        setCloseReasonNotes('');
        await onTicketUpdated?.();
      } else {
        setCloseErr(json?.error || 'Failed to close ticket.');
      }
    } catch {
      setCloseErr('Network error while closing ticket.');
    } finally {
      setClosingBusy(false);
    }
  };

  return (
    <div className="space-y-2 pt-1.5">
      {/* Auto-Fetched Registered Contact & Direct Call Strip */}
      {ticket && (registeredPhone || registeredEmail || ticket.user_registered_at) && (
        <div
          className={`p-2.5 rounded-xl border flex flex-wrap items-center justify-between gap-2 text-[11px] ${
            dark
              ? 'bg-slate-900/90 border-slate-800 text-slate-200'
              : 'bg-slate-50 border-slate-200/90 text-slate-700'
          }`}
        >
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 min-w-0">
            <span className="inline-flex items-center gap-1 font-bold">
              <User className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
              <span>{registeredName}</span>
            </span>

            {registeredPhone && (
              <span className="inline-flex items-center gap-1 font-mono font-bold">
                <Phone className="w-3 h-3 text-emerald-500 shrink-0" />
                <span>{registeredPhone}</span>
              </span>
            )}

            {registeredEmail && (
              <span className="inline-flex items-center gap-1 truncate">
                <Mail className="w-3 h-3 text-sky-500 shrink-0" />
                <span className="truncate">{registeredEmail}</span>
              </span>
            )}

            {ticket.user_city && (
              <span className="inline-flex items-center gap-1">
                <MapPin className="w-3 h-3 text-amber-500 shrink-0" />
                <span>{ticket.user_city}</span>
              </span>
            )}

            {ticket.user_registered_at && (
              <span className="inline-flex items-center gap-1 text-[10px] opacity-75">
                <Calendar className="w-3 h-3 shrink-0" />
                <span>
                  Registered:{' '}
                  {new Date(ticket.user_registered_at).toLocaleDateString('en-GB', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                  })}
                </span>
              </span>
            )}
          </div>

          {/* Direct Call & WhatsApp Buttons for Super Admin & Agent */}
          {dialHref && (
            <div className="flex items-center gap-1.5 shrink-0">
              <a
                href={`tel:${dialHref}`}
                className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[11px] inline-flex items-center gap-1 transition shadow-2xs"
              >
                <Phone className="w-3 h-3" />
                <span>Direct Call</span>
              </a>
              {waDigits && (
                <a
                  href={`https://wa.me/${waDigits}?text=${encodeURIComponent(
                    `Assalam-o-Alaikum ${registeredName}, GoRido Support here regarding your ticket ${ticket.ticket_ref || ''}.`
                  )}`}
                  target="_blank"
                  rel="noreferrer"
                  className={`px-2.5 py-1 rounded-lg font-bold text-[11px] inline-flex items-center gap-1 transition border ${
                    dark
                      ? 'bg-emerald-950/70 hover:bg-emerald-900 text-emerald-300 border-emerald-800'
                      : 'bg-emerald-50 hover:bg-emerald-100 text-[#0B6B4F] border-emerald-200'
                  }`}
                >
                  <MessageCircle className="w-3 h-3" />
                  <span>WhatsApp</span>
                </a>
              )}
            </div>
          )}
        </div>
      )}

      {/* Existing Close Reason Banner if Closed */}
      {ticket?.close_reason && (
        <div
          className={`p-2 rounded-xl border text-[11px] ${
            dark
              ? 'bg-slate-900 border-slate-700 text-slate-200'
              : 'bg-slate-100 border-slate-200 text-slate-800'
          }`}
        >
          <span className="font-extrabold uppercase text-[10px] tracking-wide opacity-80 block">
            Closed Reason {ticket.closed_by_name ? `(by ${ticket.closed_by_name})` : ''}
          </span>
          <span>{ticket.close_reason}</span>
        </div>
      )}

      {/* Action Buttons Row */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={handleToggle}
          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer transition border ${
            dark
              ? 'bg-slate-900 hover:bg-slate-800 text-emerald-300 border-slate-700'
              : 'bg-white hover:bg-emerald-50 text-[#0B6B4F] border-slate-200'
          }`}
        >
          <MessageSquare className="w-3.5 h-3.5" />
          <span>{open ? 'Hide Ticket Conversation' : 'Open Conversation & Reply'}</span>
        </button>

        {ticket?.user_id && (
          <button
            type="button"
            onClick={() => {
              if (dossierOpen) {
                setDossierOpen(false);
              } else {
                void loadSilentUserDossier();
              }
            }}
            title="Silently inspect user profile, bookings, leads, and history without sending any alert to the user"
            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer transition border ${
              dark
                ? 'bg-indigo-950/70 hover:bg-indigo-900 text-indigo-200 border-indigo-800'
                : 'bg-indigo-50 hover:bg-indigo-100 text-indigo-900 border-indigo-200'
            }`}
          >
            <EyeOff className="w-3.5 h-3.5" />
            <span>{dossierOpen ? 'Hide Silent Profile' : 'Silent User Details'}</span>
          </button>
        )}

        {!isClosed && (
          <button
            type="button"
            onClick={() => {
              setClosePanelOpen((v) => !v);
              setCloseErr(null);
            }}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer transition border ${
              dark
                ? 'bg-rose-950/60 hover:bg-rose-900 text-rose-200 border-rose-800'
                : 'bg-rose-50 hover:bg-rose-100 text-rose-800 border-rose-200'
            }`}
          >
            <Lock className="w-3 h-3" />
            <span>{closePanelOpen ? 'Cancel Close' : 'Close Ticket (With Reason)'}</span>
          </button>
        )}

        {attachmentUrl && (
          <a
            href={attachmentUrl}
            target="_blank"
            rel="noreferrer"
            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 transition border ${
              dark
                ? 'bg-sky-950/70 hover:bg-sky-900 text-sky-300 border-sky-800'
                : 'bg-sky-50 hover:bg-sky-100 text-sky-800 border-sky-200'
            }`}
          >
            <Paperclip className="w-3 h-3" />
            <span>Attached Proof</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        )}
      </div>

      {/* Close Ticket with Mandatory Reason Drawer */}
      {closePanelOpen && (
        <div
          className={`p-3 rounded-xl border space-y-2.5 text-xs ${
            dark
              ? 'bg-rose-950/30 border-rose-800/80 text-slate-200'
              : 'bg-rose-50/70 border-rose-200 text-slate-800'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="font-extrabold text-xs">Close Ticket — Select &amp; Confirm Close Reason *</span>
            <button
              type="button"
              onClick={() => setClosePanelOpen(false)}
              className="opacity-70 hover:opacity-100 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <select suppressHydrationWarning
              value={closeReasonPreset}
              onChange={(e) => setCloseReasonPreset(e.target.value)}
              className={`h-8 px-2.5 rounded-lg border text-xs font-semibold outline-none ${
                dark
                  ? 'bg-slate-950 border-slate-700 text-white'
                  : 'bg-white border-slate-300 text-slate-900'
              }`}
            >
              <option value="Issue Resolved & Verified with User">Issue Resolved &amp; Verified with User</option>
              <option value="Feature Guidance Provided & Understood">Feature Guidance Provided &amp; Understood</option>
              <option value="Appreciated User Feedback & Logged for Product Team">Appreciated Feedback &amp; Logged for Improvement</option>
              <option value="Missing Info Clarified Between Both Parties">Missing Info Clarified Between Both Parties</option>
              <option value="Fraud Report Reviewed & Account Action Taken">Fraud Report Reviewed &amp; Action Taken</option>
              <option value="GoRido Subscription / Payment Verified & Activated">GoRido Subscription Payment Verified &amp; Activated</option>
              <option value="Direct-Dealing Claim (Outside GoRido Liability Scope)">Direct-Dealing Money/Damage Claim (Outside GoRido Scope)</option>
              <option value="Resolved on Direct Phone Call">Resolved on Direct Phone Call</option>
              <option value="Duplicate Ticket (Already Handled)">Duplicate Ticket (Already Handled)</option>
              <option value="No Response from User After Follow-up">No Response from User After Follow-up</option>
            </select>

            <input suppressHydrationWarning
              type="text"
              value={closeReasonNotes}
              onChange={(e) => setCloseReasonNotes(e.target.value)}
              placeholder="Additional close note / call summary (optional)..."
              className={`h-8 px-2.5 rounded-lg border text-xs outline-none ${
                dark
                  ? 'bg-slate-950 border-slate-700 text-white'
                  : 'bg-white border-slate-300 text-slate-900'
              }`}
            />
          </div>

          {closeErr && <p className="text-[11px] font-bold text-rose-500">{closeErr}</p>}

          <div className="flex justify-end">
            <button
              type="button"
              disabled={closingBusy}
              onClick={() => void handleConfirmCloseTicket()}
              className="h-8 px-3.5 rounded-lg bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
            >
              {closingBusy ? 'Closing Ticket...' : 'Confirm & Close Ticket'}
            </button>
          </div>
        </div>
      )}

      {/* Silent User Account & Activity Dossier (100% Invisible to Customer/Partner) */}
      {dossierOpen && (
        <div
          className={`p-3.5 rounded-xl border space-y-3 text-xs ${
            dark
              ? 'bg-slate-900/95 border-indigo-800/70 text-slate-200'
              : 'bg-indigo-50/40 border-indigo-200 text-slate-800'
          }`}
        >
          <div className="flex items-center justify-between gap-2 border-b border-indigo-500/20 pb-2">
            <div className="flex items-center gap-1.5 flex-wrap">
              <EyeOff className="w-3.5 h-3.5 text-indigo-400" />
              <span className="font-extrabold">Silent User Profile &amp; Activity Dossier</span>
              <span
                className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                  dark ? 'bg-indigo-950 text-indigo-300' : 'bg-indigo-100 text-indigo-800'
                }`}
              >
                Stealth Read-Only · User Not Notified
              </span>
            </div>
            <button
              type="button"
              onClick={() => setDossierOpen(false)}
              className="opacity-70 hover:opacity-100 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {dossierLoading ? (
            <p className="text-[11px] opacity-70">Loading registered profile &amp; Neon DB history...</p>
          ) : !dossierData?.user ? (
            <p className="text-[11px] opacity-70">Could not load user profile details.</p>
          ) : (
            <div className="space-y-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px]">
                <div
                  className={`p-2.5 rounded-lg border ${
                    dark ? 'bg-slate-950 border-slate-800' : 'bg-white border-slate-200'
                  }`}
                >
                  <span className="opacity-60 block text-[10px]">Registered Name &amp; Role</span>
                  <strong className="block">
                    {dossierData.user.business_name || dossierData.user.full_name || 'User'}
                  </strong>
                  <span className="text-[10px] font-bold text-emerald-500">
                    {dossierData.user.role}
                    {dossierData.user.provider_subtype ? ` · ${dossierData.user.provider_subtype}` : ''}
                    {' · KYC: '}
                    {dossierData.user.kyc_status || 'UNVERIFIED'}
                  </span>
                </div>

                <div
                  className={`p-2.5 rounded-lg border ${
                    dark ? 'bg-slate-950 border-slate-800' : 'bg-white border-slate-200'
                  }`}
                >
                  <span className="opacity-60 block text-[10px]">Registered Phone &amp; Email</span>
                  <strong className="font-mono block">{dossierData.user.phone || 'No Phone'}</strong>
                  <span className="block truncate">{dossierData.user.email || 'No Email'}</span>
                </div>

                <div
                  className={`p-2.5 rounded-lg border ${
                    dark ? 'bg-slate-950 border-slate-800' : 'bg-white border-slate-200'
                  }`}
                >
                  <span className="opacity-60 block text-[10px]">City, Joined &amp; Subscription</span>
                  <strong className="block">
                    {dossierData.user.city || 'Pakistan'} ·{' '}
                    {dossierData.user.created_at
                      ? new Date(dossierData.user.created_at).toLocaleDateString('en-GB')
                      : 'N/A'}
                  </strong>
                  <span className="text-[10px] block">
                    Plan: {dossierData.user.subscription_plan_name || 'None'} (
                    {dossierData.user.subscription_status || 'N/A'})
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center text-[11px]">
                <div
                  className={`p-2 rounded-lg border ${
                    dark ? 'bg-slate-950 border-slate-800' : 'bg-white border-slate-200'
                  }`}
                >
                  <span className="text-[10px] opacity-60 block">Bookings</span>
                  <strong className="text-sm">{dossierData.activity?.bookings?.length || 0}</strong>
                </div>
                <div
                  className={`p-2 rounded-lg border ${
                    dark ? 'bg-slate-950 border-slate-800' : 'bg-white border-slate-200'
                  }`}
                >
                  <span className="text-[10px] opacity-60 block">WhatsApp / Call Leads</span>
                  <strong className="text-sm">{dossierData.activity?.leads?.length || 0}</strong>
                </div>
                <div
                  className={`p-2 rounded-lg border ${
                    dark ? 'bg-slate-950 border-slate-800' : 'bg-white border-slate-200'
                  }`}
                >
                  <span className="text-[10px] opacity-60 block">In-App Chats</span>
                  <strong className="text-sm">{dossierData.activity?.chats?.length || 0}</strong>
                </div>
                <div
                  className={`p-2 rounded-lg border ${
                    dark ? 'bg-slate-950 border-slate-800' : 'bg-white border-slate-200'
                  }`}
                >
                  <span className="text-[10px] opacity-60 block">Total Listings</span>
                  <strong className="text-sm">
                    {Number(dossierData.counts?.cars || 0) +
                      Number(dossierData.counts?.intercity || 0) +
                      Number(dossierData.counts?.shuttles || 0) +
                      Number(dossierData.counts?.movers || 0) +
                      Number(dossierData.counts?.drivers || 0)}
                  </strong>
                </div>
              </div>

              {Array.isArray(dossierData.activity?.bookings) &&
                dossierData.activity.bookings.length > 0 && (
                  <div className="space-y-1">
                    <span className="text-[10px] font-bold uppercase opacity-70 block">
                      Recent Bookings
                    </span>
                    <div className={`space-y-1 max-h-28 overflow-y-auto ${dark ? 'rido-scroll-dark' : 'rido-scroll-emerald'}`}>
                      {dossierData.activity.bookings.slice(0, 5).map((b: any) => (
                        <div
                          key={b.id}
                          className={`px-2.5 py-1.5 rounded-lg border flex items-center justify-between text-[11px] ${
                            dark ? 'bg-slate-950 border-slate-800' : 'bg-white border-slate-200'
                          }`}
                        >
                          <span>
                            <strong>{b.booking_reference || 'Booking'}</strong> · {b.service_type} (
                            {b.pickup_location || 'N/A'})
                          </span>
                          <span className="font-mono font-bold text-emerald-500">
                            PKR {Number(b.total_amount_pkr || 0).toLocaleString()} · {b.booking_status}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
            </div>
          )}
        </div>
      )}

      {/* 2-Way Conversation & Optional Private Staff Note Drawer */}
      {open && (
        <div
          className={`p-3 rounded-xl border space-y-2.5 text-xs ${
            dark ? 'bg-slate-900/90 border-slate-800 text-slate-200' : 'bg-white border-slate-200 text-slate-800'
          }`}
        >
          {loading && messages.length === 0 ? (
            <p className="text-[11px] text-slate-400">Loading ticket messages...</p>
          ) : messages.length === 0 ? (
            <p className="text-[11px] text-slate-400">No follow-up messages yet.</p>
          ) : (
            <div className={`space-y-1.5 max-h-52 overflow-y-auto pr-1 ${dark ? 'rido-scroll-dark' : 'rido-scroll-emerald'}`}>
              {messages.map((m) => {
                const isStaff = m.sender_role === 'SUPER_ADMIN' || m.sender_role === 'AGENT';
                const internal = Boolean(m.is_internal_note);
                return (
                  <div
                    key={m.id}
                    className={`p-2 rounded-lg border ${
                      internal
                        ? dark
                          ? 'bg-amber-950/50 border-amber-800/80 text-amber-100'
                          : 'bg-amber-50 border-amber-200 text-amber-950'
                        : isStaff
                        ? dark
                          ? 'bg-emerald-950/50 border-emerald-800/70 text-emerald-100'
                          : 'bg-emerald-50 border-emerald-200 text-emerald-950'
                        : dark
                        ? 'bg-slate-950 border-slate-800 text-slate-200'
                        : 'bg-slate-50 border-slate-200 text-slate-800'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[10px] font-bold mb-0.5 gap-2">
                      <span className="inline-flex items-center gap-1">
                        {internal && <ShieldCheck className="w-3 h-3 text-amber-500" />}
                        <span>
                          {m.sender_name || m.sender_role} ({m.sender_role})
                          {internal ? ' · Private Staff Note (Hidden from User)' : ''}
                        </span>
                      </span>
                      <span className="text-slate-400 font-normal shrink-0">
                        {m.created_at
                          ? new Date(m.created_at).toLocaleString('en-GB', {
                              day: '2-digit',
                              month: 'short',
                              hour: '2-digit',
                              minute: '2-digit',
                            })
                          : ''}
                      </span>
                    </div>
                    <p className="leading-relaxed">{m.message}</p>
                  </div>
                );
              })}
            </div>
          )}

          <div className="space-y-1.5 pt-1">
            <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold cursor-pointer select-none">
              <input suppressHydrationWarning
                type="checkbox"
                checked={isInternalNote}
                onChange={(e) => setIsInternalNote(e.target.checked)}
              />
              <span>Save as Private Staff Note (hidden from Customer / Partner)</span>
            </label>

            <div className="flex items-center gap-2">
              <input suppressHydrationWarning
                type="text"
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    void handleSend();
                  }
                }}
                placeholder={
                  isInternalNote
                    ? 'Write private internal note for Admin/Agent...'
                    : 'Reply directly to user (shows in their ticket & notifications)...'
                }
                className={`flex-1 h-8 px-2.5 rounded-lg border text-xs outline-none ${
                  dark
                    ? 'bg-slate-950 border-slate-700 text-white focus:border-emerald-500'
                    : 'bg-slate-50 border-slate-300 text-slate-900 focus:border-[#0B6B4F]'
                }`}
              />
              <button
                type="button"
                disabled={sending || !replyText.trim()}
                onClick={() => void handleSend()}
                className={`h-8 px-3 rounded-lg disabled:opacity-40 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer shrink-0 ${
                  isInternalNote
                    ? 'bg-amber-600 hover:bg-amber-500'
                    : 'bg-emerald-600 hover:bg-emerald-500'
                }`}
              >
                <Send className="w-3 h-3" />
                <span>{isInternalNote ? 'Save Note' : 'Reply'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
