'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  ExternalLink,
  MessageSquare,
  Paperclip,
  Phone,
  Plus,
  RefreshCw,
  Send,
  ShieldCheck,
  Upload,
  UserCheck,
  X,
} from 'lucide-react';

import { getRoleTheme, RoleThemeTone } from '@/lib/roleTheme';
import { useBrandName } from '@/hooks/useSiteBranding';

export interface SupportTicketRow {
  id: string;
  ticket_ref: string;
  subject: string;
  category: string;
  booking_ref: string | null;
  description: string;
  attachment_url?: string | null;
  contact_preference?: string | null;
  status: string;
  customer_status: string | null;
  priority: string;
  assigned_agent_name: string | null;
  resolution_notes: string | null;
  close_reason?: string | null;
  closed_at?: string | null;
  closed_by_name?: string | null;
  created_at: string;
  updated_at: string;
}

interface SupportTicketReply {
  id: string;
  sender_role: string;
  sender_name: string;
  message: string;
  created_at: string;
}

const CUSTOMER_CATEGORIES = [
  { value: 'PARTNER_FRAUD', label: 'Fraud / Fake Listing or Scam Report' },
  { value: 'MISCOMMUNICATION', label: 'Missing Info / Misunderstanding Between Parties' },
  { value: 'PROFILE_ACCOUNT_ISSUE', label: 'My Profile, Login or Account Issue' },
  { value: 'HOW_TO_USE_GUIDE', label: 'How to Use an Option / Need Guidance' },
  { value: 'TECHNICAL_BUG', label: 'GoRido App / Website Technical Issue' },
  { value: 'FEEDBACK_SUGGESTION', label: 'Feedback & Suggestion to Improve GoRido' },
];

const PARTNER_CATEGORIES = [
  { value: 'SUBSCRIPTION_BILLING', label: 'GoRido Subscription & Package Payment Issue' },
  { value: 'LISTING_APPROVAL', label: 'Listing Moderation / Approval Help' },
  { value: 'CUSTOMER_FRAUD', label: 'Customer Fraud / Fake Identity Report' },
  { value: 'MISCOMMUNICATION', label: 'Missing Info / Misunderstanding Mediation' },
  { value: 'PROFILE_ACCOUNT_ISSUE', label: 'Partner Profile, Showroom or Verification Issue' },
  { value: 'HOW_TO_USE_GUIDE', label: 'How to Use a Dashboard Feature / Guidance' },
  { value: 'TECHNICAL_BUG', label: 'GoRido Dashboard / Technical Issue' },
  { value: 'FEEDBACK_SUGGESTION', label: 'Feedback & Suggestion to Improve GoRido' },
];

const CATEGORY_DISPLAY_LABELS: Record<string, string> = {
  PARTNER_FRAUD: 'Partner / Listing Fraud Report',
  CUSTOMER_FRAUD: 'Customer Fraud Report',
  MISCOMMUNICATION: 'Missing Info / Mediation',
  PROFILE_ACCOUNT_ISSUE: 'Profile / Account Issue',
  HOW_TO_USE_GUIDE: 'Feature Help / Guidance',
  TECHNICAL_BUG: 'GoRido Technical Issue',
  FEEDBACK_SUGGESTION: 'Feedback & Suggestion',
  SUBSCRIPTION_BILLING: 'GoRido Subscription Payment',
  LISTING_APPROVAL: 'Listing Approval Help',
  ACCOUNT_VERIFICATION: 'Profile Verification',
  GENERAL: 'General GoRido Support',
};

const CONTACT_MODES = [
  { value: 'WHATSAPP', label: 'WhatsApp' },
  { value: 'IN_APP', label: 'In-App Ticket' },
  { value: 'PHONE_CALL', label: 'Phone Call' },
];

function formatTicketStatus(t: SupportTicketRow) {
  const raw = (t.customer_status || t.status || 'OPEN').toUpperCase();
  if (raw === 'RESOLVED' || raw === 'CLOSED') {
    return {
      label: raw === 'CLOSED' ? 'Closed' : 'Solved',
      pill: 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200',
      dot: 'bg-emerald-500',
      solved: true,
    };
  }
  if (raw === 'INVESTIGATING' || raw === 'IN_PROGRESS') {
    return {
      label: 'In Review',
      pill: 'bg-sky-50 text-sky-800 ring-1 ring-sky-200',
      dot: 'bg-sky-500 animate-pulse',
      solved: false,
    };
  }
  if (raw === 'CONTACTED_CUSTOMER') {
    return {
      label: 'Agent Replied',
      pill: 'bg-indigo-50 text-indigo-800 ring-1 ring-indigo-200',
      dot: 'bg-indigo-500',
      solved: false,
    };
  }
  if (raw === 'AWAITING_PARTNER') {
    return {
      label: 'Checking Partner',
      pill: 'bg-amber-50 text-amber-800 ring-1 ring-amber-200',
      dot: 'bg-amber-500 animate-pulse',
      solved: false,
    };
  }
  if (raw === 'ESCALATED') {
    return {
      label: 'Priority Review',
      pill: 'bg-rose-50 text-rose-800 ring-1 ring-rose-200',
      dot: 'bg-rose-500 animate-pulse',
      solved: false,
    };
  }
  return {
    label: 'Open',
    pill: 'bg-amber-50 text-amber-800 ring-1 ring-amber-200',
    dot: 'bg-amber-500',
    solved: false,
  };
}

export function SupportTicketsHub({
  audience = 'CUSTOMER',
  themeTone = 'emerald',
  bookingRefs = [],
  onTicketsChanged,
}: {
  audience?: 'CUSTOMER' | 'PARTNER';
  themeTone?: RoleThemeTone;
  bookingRefs?: { ref: string; title: string }[];
  onTicketsChanged?: (tickets: SupportTicketRow[]) => void;
}) {
  const theme = getRoleTheme(themeTone);
  const brandName = useBrandName();
  const categories = audience === 'PARTNER' ? PARTNER_CATEGORIES : CUSTOMER_CATEGORIES;
  const [tickets, setTickets] = useState<SupportTicketRow[]>([]);
  const [initialLoading, setInitialLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [loadErr, setLoadErr] = useState<string | null>(null);
  const [showComposer, setShowComposer] = useState<boolean>(false);

  // Store callback in a ref so parent inline lambdas NEVER trigger infinite re-fetch/flicker loops!
  const onTicketsChangedRef = useRef(onTicketsChanged);
  useEffect(() => {
    onTicketsChangedRef.current = onTicketsChanged;
  }, [onTicketsChanged]);

  const hasLoadedOnceRef = useRef(false);

  const [subject, setSubject] = useState('');
  const [category, setCategory] = useState(categories[0].value);
  const [bookingRef, setBookingRef] = useState('');
  const [contactPreference, setContactPreference] = useState('WHATSAPP');
  const [priority, setPriority] = useState<'MEDIUM' | 'HIGH' | 'URGENT'>('MEDIUM');
  const [description, setDescription] = useState('');
  const [attachmentUrl, setAttachmentUrl] = useState<string>('');
  const [uploadingAttachment, setUploadingAttachment] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);

  const [expandedTicketId, setExpandedTicketId] = useState<string | null>(null);
  const [repliesByTicket, setRepliesByTicket] = useState<Record<string, SupportTicketReply[]>>({});
  const [loadingRepliesId, setLoadingRepliesId] = useState<string | null>(null);
  const [replyInputByTicket, setReplyInputByTicket] = useState<Record<string, string>>({});
  const [sendingReply, setSendingReply] = useState(false);

  const loadTickets = useCallback(async (opts?: { silent?: boolean }) => {
    const isFirstLoad = !hasLoadedOnceRef.current;
    if (isFirstLoad && !opts?.silent) {
      setInitialLoading(true);
    } else if (!opts?.silent) {
      setRefreshing(true);
    }

    try {
      const res = await fetch(`/api/tickets?t=${Date.now()}`, {
        cache: 'no-store',
        credentials: 'include',
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success && Array.isArray(data.tickets)) {
        setTickets(data.tickets);
        setLoadErr(null);
        onTicketsChangedRef.current?.(data.tickets);
      } else if (res.status === 401) {
        setLoadErr('Please sign in to view and manage your support tickets.');
      } else {
        setLoadErr(data?.error || 'Could not load support tickets right now.');
      }
    } catch {
      if (isFirstLoad) {
        setLoadErr('Network connection error while loading support tickets.');
      }
    } finally {
      hasLoadedOnceRef.current = true;
      setInitialLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadTickets();
  }, [loadTickets]);

  // Silent background sync every 25s when tab is visible so live agent replies/resolutions appear without flicker
  useEffect(() => {
    const timer = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        void loadTickets({ silent: true });
      }
    }, 25_000);
    return () => clearInterval(timer);
  }, [loadTickets]);

  const loadThreadMessages = async (ticketId: string) => {
    setLoadingRepliesId(ticketId);
    try {
      const res = await fetch(`/api/tickets?ticketId=${encodeURIComponent(ticketId)}&t=${Date.now()}`, {
        cache: 'no-store',
        credentials: 'include',
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success && Array.isArray(data.messages)) {
        setRepliesByTicket((prev) => ({ ...prev, [ticketId]: data.messages }));
      }
    } catch {
    } finally {
      setLoadingRepliesId(null);
    }
  };

  const handleToggleThread = (ticketId: string) => {
    if (expandedTicketId === ticketId) {
      setExpandedTicketId(null);
      return;
    }
    setExpandedTicketId(ticketId);
    void loadThreadMessages(ticketId);
  };

  const handleAttachmentUpload = async (file: File) => {
    setUploadingAttachment(true);
    setFeedback(null);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('folder', 'rido/support');
      const res = await fetch('/api/upload', {
        method: 'POST',
        credentials: 'include',
        body: fd,
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.secureUrl) {
        setFeedback({ tone: 'err', text: json?.error || 'Could not upload screenshot/file.' });
        return;
      }
      setAttachmentUrl(String(json.secureUrl));
    } catch {
      setFeedback({ tone: 'err', text: 'Network error while uploading attachment.' });
    } finally {
      setUploadingAttachment(false);
    }
  };

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (subject.trim().length < 3 || description.trim().length < 5) {
      setFeedback({ tone: 'err', text: 'Please enter a clear subject and brief details of your issue.' });
      return;
    }
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/tickets', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subject: subject.trim(),
          category,
          bookingRef: bookingRef.trim() || undefined,
          description: description.trim(),
          contactPreference,
          priority,
          attachmentUrl: attachmentUrl || undefined,
        }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success && data.ticket) {
        setSubject('');
        setBookingRef('');
        setDescription('');
        setAttachmentUrl('');
        setPriority('MEDIUM');
        setShowComposer(false);
        setTickets((prev) => {
          const next = [data.ticket as SupportTicketRow, ...prev];
          onTicketsChangedRef.current?.(next);
          return next;
        });
        setFeedback({
          tone: 'ok',
          text: `Ticket ${data.ticket.ticket_ref} submitted! The ${brandName} Support Team has been notified and live remarks will appear here and in your Notification bell.`,
        });
        void loadTickets({ silent: true });
      } else {
        setFeedback({ tone: 'err', text: data?.error || 'Could not submit support ticket. Please try again.' });
      }
    } catch {
      setFeedback({ tone: 'err', text: 'Network error while submitting support ticket.' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendReply = async (ticketId: string) => {
    const draft = (replyInputByTicket[ticketId] || '').trim();
    if (!draft) return;
    setSendingReply(true);
    try {
      const res = await fetch('/api/tickets', {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: ticketId, message: draft }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success) {
        setReplyInputByTicket((prev) => ({ ...prev, [ticketId]: '' }));
        await loadThreadMessages(ticketId);
        void loadTickets({ silent: true });
      } else {
        setFeedback({ tone: 'err', text: data?.error || 'Could not send reply.' });
      }
    } catch {
      setFeedback({ tone: 'err', text: 'Network error while sending reply.' });
    }
    setSendingReply(false);
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 shadow-2xs space-y-4">
      {/* Header Row */}
      <div className="flex items-start sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-heading font-extrabold text-base text-slate-900">
            {brandName} Support, Guidance &amp; Feedback
          </h3>
          <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
            {audience === 'PARTNER'
              ? `Get help with ${brandName} subscription payments, profile/listings, dashboard features, fraud reports, missing info mediation, or share ideas to improve ${brandName}.`
              : `Report fraud, clarify missing info with a partner, fix ${brandName} account/technical issues, ask how any feature works, or share feedback.`}
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            disabled={initialLoading || refreshing}
            onClick={() => void loadTickets()}
            aria-label="Refresh tickets"
            className="w-9 h-9 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-600 flex items-center justify-center transition cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
          </button>
          <button
            type="button"
            onClick={() => {
              setShowComposer((v) => !v);
              setFeedback(null);
            }}
            className={`h-9 px-3.5 rounded-xl text-xs font-extrabold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shadow-2xs ${
              showComposer
                ? 'bg-slate-100 text-slate-700 border border-slate-200'
                : `${theme.btnBg} text-white`
            }`}
          >
            {showComposer ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5 stroke-[2.5]" />}
            <span>{showComposer ? 'Close' : 'New Ticket'}</span>
          </button>
        </div>
      </div>

      {/* Status Notice */}
      {feedback && (
        <div
          className={`p-3 rounded-xl text-xs font-semibold flex items-start gap-2 ${
            feedback.tone === 'ok'
              ? 'bg-emerald-50 text-emerald-900 ring-1 ring-emerald-200'
              : 'bg-rose-50 text-rose-900 ring-1 ring-rose-200'
          }`}
        >
          {feedback.tone === 'ok' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {loadErr && (
        <div className="p-3 rounded-xl bg-amber-50 text-amber-900 ring-1 ring-amber-200 text-xs font-semibold flex items-center justify-between gap-2">
          <span>{loadErr}</span>
          <button
            type="button"
            onClick={() => void loadTickets()}
            className="px-2.5 py-1 rounded-lg bg-white text-amber-900 font-bold border border-amber-200 cursor-pointer shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      {/* Clean Mobile-First Composer Form — auto-open when user has 0 tickets after initial load */}
      {(showComposer || (!initialLoading && !loadErr && tickets.length === 0)) && (
        <form suppressHydrationWarning
          onSubmit={handleCreateTicket}
          className="p-3.5 sm:p-4 rounded-2xl bg-slate-50/90 border border-slate-200/80 space-y-3"
        >
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="text-xs font-heading font-extrabold text-slate-900">
              {category === 'FEEDBACK_SUGGESTION'
                ? 'Share Your Feedback or Idea'
                : category === 'HOW_TO_USE_GUIDE'
                ? 'Ask How an Option Works'
                : 'Open a Support Request'}
            </span>
            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${theme.badgePill}`}>
              Direct to {brandName} Support Team
            </span>
          </div>

          <div className="p-2.5 rounded-xl bg-white border border-slate-200/90 text-[11px] text-slate-600 leading-relaxed">
            <strong className="text-slate-800">Direct-Dealing Platform Policy:</strong> {brandName} connects customers and partners directly and does not handle vehicle damage or cash/payment claims between parties. Use this desk for{' '}
            <strong className="text-slate-800">
              {brandName} technical/profile help, {brandName} subscription payments, fraud reports, clarifying missing info, feature guidance, or app suggestions
            </strong>
            .
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="text-[11px] font-bold text-slate-600 block mb-1">Topic / Category</label>
              <select suppressHydrationWarning
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className={`w-full h-10 px-3 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-900 outline-none ${theme.ringFocus}`}
              >
                {categories.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-[11px] font-bold text-slate-600 block mb-1">
                Reference ID <span className="text-slate-400 font-normal">(Optional)</span>
              </label>
              {bookingRefs.length > 0 ? (
                <select suppressHydrationWarning
                  value={bookingRef}
                  onChange={(e) => setBookingRef(e.target.value)}
                  className={`w-full h-10 px-3 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-900 outline-none ${theme.ringFocus}`}
                >
                  <option value="">General / Not linked to a booking</option>
                  {bookingRefs.map((b) => (
                    <option key={b.ref} value={b.ref}>
                      {b.ref} — {b.title}
                    </option>
                  ))}
                </select>
              ) : (
                <input suppressHydrationWarning
                  type="text"
                  value={bookingRef}
                  onChange={(e) => setBookingRef(e.target.value)}
                  placeholder="e.g. BKG-959430"
                  className={`w-full h-10 px-3 rounded-xl bg-white border border-slate-200 text-xs font-mono text-slate-900 outline-none ${theme.ringFocus}`}
                />
              )}
            </div>
          </div>

          <div>
            <label className="text-[11px] font-bold text-slate-600 block mb-1">Short Subject *</label>
            <input suppressHydrationWarning
              type="text"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder={
                category === 'FEEDBACK_SUGGESTION'
                  ? 'e.g. Idea to make route search or showroom sharing even easier'
                  : category === 'HOW_TO_USE_GUIDE'
                  ? 'e.g. How do I use Weekly Boost or share my showroom link?'
                  : audience === 'PARTNER'
                  ? `e.g. Need help verifying my ${brandName} subscription payment slip`
                  : 'e.g. Need help updating my profile or reporting a fake listing'
              }
              className={`w-full h-10 px-3 rounded-xl bg-white border border-slate-200 text-xs text-slate-900 outline-none ${theme.ringFocus}`}
            />
          </div>

          <div>
            <label className="text-[11px] font-bold text-slate-600 block mb-1">Issue Details *</label>
            <textarea suppressHydrationWarning
              rows={3}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={
                category === 'FEEDBACK_SUGGESTION'
                  ? 'Share your honest opinion or feature idea — we appreciate your feedback and review every suggestion...'
                  : category === 'HOW_TO_USE_GUIDE'
                  ? 'Tell us which option or screen seems confusing so our team can guide you step by step...'
                  : `Share clear details so the ${brandName} Support Team can assist you...`
              }
              className={`w-full p-3 rounded-xl bg-white border border-slate-200 text-xs text-slate-900 outline-none ${theme.ringFocus} resize-none`}
            />
          </div>

          {/* Priority, Preferred Follow-up Channel & Screenshot Upload */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-end">
            <div>
              <label className="text-[11px] font-bold text-slate-600 block mb-1">Urgency</label>
              <select suppressHydrationWarning
                value={priority}
                onChange={(e) => setPriority(e.target.value as any)}
                className={`w-full h-9 px-2.5 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-800 outline-none ${theme.ringFocus}`}
              >
                <option value="MEDIUM">Normal</option>
                <option value="HIGH">High Priority</option>
                <option value="URGENT">Urgent / Active Trip</option>
              </select>
            </div>

            <div>
              <label className="text-[11px] font-bold text-slate-600 block mb-1">Preferred Follow-Up</label>
              <select suppressHydrationWarning
                value={contactPreference}
                onChange={(e) => setContactPreference(e.target.value)}
                className={`w-full h-9 px-2.5 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-800 outline-none ${theme.ringFocus}`}
              >
                {CONTACT_MODES.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              {attachmentUrl ? (
                <div className={`h-9 px-3 rounded-xl ${theme.uploadedSlot} border flex items-center justify-between text-xs`}>
                  <a
                    href={attachmentUrl}
                    target="_blank"
                    rel="noreferrer"
                    className={`font-bold ${theme.btnText} truncate inline-flex items-center gap-1`}
                  >
                    <Paperclip className="w-3.5 h-3.5 shrink-0" />
                    <span>Proof Attached</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => setAttachmentUrl('')}
                    className="text-slate-500 hover:text-rose-600 ml-2 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <label className={`h-9 px-3 rounded-xl bg-white border border-dashed border-slate-300 ${theme.hoverBorder} text-xs font-bold text-slate-700 flex items-center justify-center gap-1.5 cursor-pointer transition`}>
                  <Upload className={`w-3.5 h-3.5 ${theme.btnText}`} />
                  <span>{uploadingAttachment ? 'Uploading...' : 'Attach Proof / Photo'}</span>
                  <input suppressHydrationWarning
                    type="file"
                    accept="image/*,.pdf"
                    className="hidden"
                    disabled={uploadingAttachment}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleAttachmentUpload(f);
                      e.target.value = '';
                    }}
                  />
                </label>
              )}
            </div>
          </div>

          <div className="pt-1 flex items-center justify-between gap-2 flex-wrap">
            <span className="text-[11px] text-slate-500 flex items-center gap-1">
              <Phone className={`w-3 h-3 ${theme.btnText}`} />
              <span>Updates appear in Notifications &amp; Ticket Thread</span>
            </span>
            <button
              type="submit"
              disabled={submitting || uploadingAttachment}
              className={`w-full sm:w-auto h-10 px-5 rounded-xl ${theme.btnBg} disabled:opacity-50 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 transition cursor-pointer shadow-xs`}
            >
              <Send className="w-3.5 h-3.5" />
              <span>{submitting ? 'Submitting Ticket...' : 'Submit Support Ticket'}</span>
            </button>
          </div>
        </form>
      )}

      {/* Existing Tickets Stream */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-heading font-extrabold text-slate-800">
            Your Tickets {!initialLoading ? `(${tickets.length})` : ''}
          </span>
          <span className="text-[11px] text-slate-400 flex items-center gap-1">
            <ShieldCheck className={`w-3.5 h-3.5 ${theme.btnText}`} />
            <span>Live Database Sync</span>
          </span>
        </div>

        {initialLoading ? (
          <div className="space-y-2.5">
            {[1, 2].map((idx) => (
              <div
                key={idx}
                className="p-3.5 rounded-2xl border border-slate-200/80 bg-slate-50/60 space-y-2 animate-pulse"
              >
                <div className="flex items-center justify-between">
                  <div className="h-3.5 w-40 bg-slate-200 rounded" />
                  <div className="h-5 w-20 bg-slate-200 rounded-full" />
                </div>
                <div className="h-3 w-full bg-slate-100 rounded" />
                <div className="h-3 w-2/3 bg-slate-100 rounded" />
              </div>
            ))}
          </div>
        ) : tickets.length === 0 ? (
          <div className="p-4 rounded-xl bg-slate-50/70 border border-slate-200/70 text-center text-xs text-slate-500">
            No open or past support tickets on your account yet. Use the form above anytime you need help.
          </div>
        ) : (
          <div className="space-y-2.5">
            {tickets.map((t) => {
              const st = formatTicketStatus(t);
              const isOpen = expandedTicketId === t.id;
              const replies = repliesByTicket[t.id] || [];
              const replyDraft = replyInputByTicket[t.id] || '';

              return (
                <div
                  key={t.id}
                  className="rounded-2xl border border-slate-200/90 bg-white overflow-hidden transition shadow-2xs"
                >
                  <div className="p-3.5 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-mono text-[10px] font-extrabold px-2 py-0.5 rounded-md bg-slate-100 text-slate-700">
                            {t.ticket_ref}
                          </span>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-slate-100 text-slate-600">
                            {CATEGORY_DISPLAY_LABELS[String(t.category || 'GENERAL').toUpperCase()] ||
                              String(t.category || 'GENERAL').replace(/_/g, ' ')}
                          </span>
                          {t.booking_ref && (
                            <span className={`font-mono text-[10px] font-bold px-2 py-0.5 rounded-md ${theme.badgePill}`}>
                              Ref: {t.booking_ref}
                            </span>
                          )}
                          <span className="text-[10px] text-slate-400 flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {t.created_at
                              ? new Date(t.created_at).toLocaleDateString('en-GB', {
                                  day: '2-digit',
                                  month: 'short',
                                  year: 'numeric',
                                })
                              : 'Recent'}
                          </span>
                        </div>
                        <h4 className="font-heading font-extrabold text-xs sm:text-sm text-slate-900 mt-1">
                          {t.subject}
                        </h4>
                      </div>

                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-extrabold whitespace-nowrap shrink-0 ${st.pill}`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${st.dot}`} />
                        <span>{st.label}</span>
                      </span>
                    </div>

                    <p className="text-xs text-slate-600 leading-relaxed">{t.description}</p>

                    <div className="flex flex-wrap items-center gap-2">
                      {t.assigned_agent_name && (
                        <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-sky-800 bg-sky-50 px-2.5 py-1 rounded-lg">
                          <UserCheck className="w-3.5 h-3.5 text-sky-600" />
                          <span>Assigned Officer: {t.assigned_agent_name}</span>
                        </div>
                      )}

                      {t.attachment_url && (
                        <a
                          href={t.attachment_url}
                          target="_blank"
                          rel="noreferrer"
                          className={`inline-flex items-center gap-1 text-[11px] font-bold ${theme.badgePill} px-2.5 py-1 rounded-lg transition`}
                        >
                          <Paperclip className="w-3 h-3" />
                          <span>View Attached Proof</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>

                    {t.close_reason && (
                      <div className="p-2.5 rounded-xl bg-slate-100 border border-slate-200 text-xs text-slate-800 space-y-0.5">
                        <span className="text-[10px] font-extrabold uppercase tracking-wide text-slate-600 block">
                          Ticket Close Reason {t.closed_by_name ? `(${t.closed_by_name})` : ''}
                        </span>
                        <p className="font-medium leading-relaxed">{t.close_reason}</p>
                      </div>
                    )}

                    {t.resolution_notes && t.resolution_notes !== t.close_reason && (
                      <div className="p-2.5 rounded-xl bg-emerald-50/90 border border-emerald-200 text-xs text-emerald-950 space-y-0.5">
                        <span className="text-[10px] font-extrabold uppercase tracking-wide text-[#0B6B4F] block">
                          Support Resolution &amp; Official Remarks
                        </span>
                        <p className="font-medium leading-relaxed">{t.resolution_notes}</p>
                      </div>
                    )}

                    <div className="pt-1 flex items-center justify-between">
                      <button
                        type="button"
                        onClick={() => handleToggleThread(t.id)}
                        className={`text-[11px] font-bold ${theme.btnText} hover:underline inline-flex items-center gap-1 cursor-pointer`}
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>{isOpen ? 'Hide Conversation Thread' : 'Open Conversation / Reply'}</span>
                      </button>
                    </div>
                  </div>

                  {isOpen && (
                    <div className="bg-slate-50 border-t border-slate-200/80 p-3 space-y-2.5">
                      {loadingRepliesId === t.id && replies.length === 0 ? (
                        <div className="space-y-1.5 animate-pulse">
                          <div className="h-10 bg-slate-200/70 rounded-xl" />
                        </div>
                      ) : replies.length > 0 ? (
                        <div className="space-y-1.5 max-h-56 overflow-y-auto">
                          {replies.map((m) => {
                            const isStaffMsg =
                              m.sender_role === 'SUPER_ADMIN' || m.sender_role === 'AGENT';
                            return (
                              <div
                                key={m.id}
                                className={`p-2.5 rounded-xl text-xs ${
                                  isStaffMsg
                                    ? `${theme.softBg} border ${theme.softBorder} text-slate-900`
                                    : 'bg-white border border-slate-200 text-slate-800'
                                }`}
                              >
                                <div className="flex items-center justify-between text-[10px] font-bold mb-0.5">
                                  <span>
                                    {isStaffMsg
                                      ? `${brandName} Support${m.sender_name ? ` (${m.sender_name})` : ''}`
                                      : m.sender_name || 'You'}
                                  </span>
                                  <span className="text-slate-400 font-normal">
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
                      ) : (
                        <p className="text-[11px] text-slate-500">
                          No replies yet. Add a note below if you want to share more details with our team.
                        </p>
                      )}

                      {!st.solved && (
                        <div className="flex items-center gap-2">
                          <input suppressHydrationWarning
                            type="text"
                            value={replyDraft}
                            onChange={(e) =>
                              setReplyInputByTicket((prev) => ({ ...prev, [t.id]: e.target.value }))
                            }
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                void handleSendReply(t.id);
                              }
                            }}
                            placeholder={`Write a message to ${brandName} Support...`}
                            className="flex-1 h-9 px-3 rounded-xl bg-white border border-slate-200 text-xs text-slate-900 outline-none ${theme.ringFocus}"
                          />
                          <button
                            type="button"
                            disabled={sendingReply || !replyDraft.trim()}
                            onClick={() => void handleSendReply(t.id)}
                            className={`h-9 px-3.5 rounded-xl ${theme.btnBg} text-white text-xs font-bold disabled:opacity-40 cursor-pointer shrink-0`}
                          >
                            Send
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
