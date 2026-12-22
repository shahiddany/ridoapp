'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { AppHeader } from '@/components/AppHeader';
import { AppFooter } from '@/components/AppFooter';
import { MobileNavBar } from '@/components/MobileNavBar';
import { getActiveUser, getUserDashboardPath, RegisteredUser } from '@/data/userAuth';
import { useBrandName } from '@/hooks/useSiteBranding';
import {
  AlertCircle,
  Upload,
  User,
  CreditCard,
  ShieldAlert,
  Wrench,
  ArrowRight,
  Paperclip,
  X,
  HelpCircle,
  Lightbulb,
  MessageSquare,
} from 'lucide-react';

interface ReportCategory {
  id: string;
  apiCategory: string;
  label: string;
  sub: string;
  icon: any;
}

export default function ReportProblemPage() {
  const [activeUser, setActiveUser] = useState<RegisteredUser | null>(null);
  const [selectedCat, setSelectedCat] = useState<string>('technical');
  const [subject, setSubject] = useState('');
  const [bookingRef, setBookingRef] = useState('');
  const [reporterName, setReporterName] = useState('');
  const [reporterPhone, setReporterPhone] = useState('');
  const [description, setDescription] = useState('');
  const [attachmentUrl, setAttachmentUrl] = useState('');
  const [uploadingFile, setUploadingFile] = useState(false);
  const [contactPref, setContactPref] = useState<'WHATSAPP' | 'IN_APP' | 'PHONE_CALL'>('WHATSAPP');
  const [submitting, setSubmitting] = useState(false);
  const [ticketRef, setTicketRef] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const sp = new URLSearchParams(window.location.search);
      const rawQueryIssue = (sp.get('issue') || sp.get('category') || '').trim().toLowerCase();
      if (rawQueryIssue) {
        if (
          rawQueryIssue.includes('password') ||
          rawQueryIssue.includes('login') ||
          rawQueryIssue.includes('account') ||
          rawQueryIssue.includes('profile') ||
          rawQueryIssue.includes('kyc')
        ) {
          setSelectedCat('profile');
          if (rawQueryIssue.includes('password')) {
            setSubject((prev) => prev || 'Password Recovery & Account Access Help');
          }
        } else if (rawQueryIssue.includes('sub') || rawQueryIssue.includes('pay') || rawQueryIssue.includes('billing') || rawQueryIssue.includes('promo')) {
          setSelectedCat('subscription');
        } else if (rawQueryIssue.includes('fraud') || rawQueryIssue.includes('scam') || rawQueryIssue.includes('fake')) {
          setSelectedCat('fraud');
        } else if (rawQueryIssue.includes('mediat') || rawQueryIssue.includes('miscommunicat') || rawQueryIssue.includes('dispute')) {
          setSelectedCat('mediation');
        } else if (rawQueryIssue.includes('guid') || rawQueryIssue.includes('how') || rawQueryIssue.includes('help')) {
          setSelectedCat('guidance');
        } else if (rawQueryIssue.includes('feedback') || rawQueryIssue.includes('suggest')) {
          setSelectedCat('feedback');
        } else if (rawQueryIssue.includes('tech') || rawQueryIssue.includes('bug')) {
          setSelectedCat('technical');
        }
      }
      const refParam = sp.get('bookingRef') || sp.get('ref');
      if (refParam) setBookingRef(refParam);
    }

    const u = getActiveUser();
    if (u) {
      setActiveUser(u);
      setReporterName(u.businessName || u.name || '');
      setReporterPhone(u.phone || '');
    } else {
      fetch('/api/auth/me', { credentials: 'include', cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (d?.authenticated && d?.user) {
            setActiveUser(d.user);
            setReporterName(d.user.businessName || d.user.name || '');
            setReporterPhone(d.user.phone || '');
          }
        })
        .catch(() => {});
    }
  }, []);

  const categories: ReportCategory[] = [
    {
      id: 'technical',
      apiCategory: 'TECHNICAL_BUG',
      label: 'Rido app / website bug',
      sub: 'Page error, button issue, or technical glitch',
      icon: Wrench,
    },
    {
      id: 'profile',
      apiCategory: 'PROFILE_ACCOUNT_ISSUE',
      label: 'Profile, login or listing help',
      sub: 'Account settings, verification, or listing approval',
      icon: User,
    },
    {
      id: 'subscription',
      apiCategory: 'SUBSCRIPTION_BILLING',
      label: 'Rido subscription payment',
      sub: 'Package activation, payment slip, or promo code',
      icon: CreditCard,
    },
    {
      id: 'fraud',
      apiCategory: activeUser?.role && activeUser.role !== 'CUSTOMER' ? 'CUSTOMER_FRAUD' : 'PARTNER_FRAUD',
      label: activeUser?.role && activeUser.role !== 'CUSTOMER' ? 'Report customer fraud' : 'Report fraud or fake ad',
      sub: 'Fake identity, scam attempt, or misleading listing',
      icon: ShieldAlert,
    },
    {
      id: 'mediation',
      apiCategory: 'MISCOMMUNICATION',
      label: 'Missing info / misunderstanding',
      sub: 'Clarify missing details between customer & partner',
      icon: MessageSquare,
    },
    {
      id: 'guidance',
      apiCategory: 'HOW_TO_USE_GUIDE',
      label: 'How to use a feature',
      sub: 'Need help understanding any Rido option',
      icon: HelpCircle,
    },
    {
      id: 'feedback',
      apiCategory: 'FEEDBACK_SUGGESTION',
      label: 'Feedback & suggestions',
      sub: 'Share your opinion or idea to improve Rido',
      icon: Lightbulb,
    },
  ];

  const handleUploadProof = async (file: File) => {
    setUploadingFile(true);
    setErrorMsg('');
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('folder', 'safarpk/support');
      const res = await fetch('/api/upload', {
        method: 'POST',
        credentials: 'include',
        body: fd,
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.secureUrl) {
        setAttachmentUrl(String(json.secureUrl));
        return;
      }
      if (res.status === 401 && file.type.startsWith('image/') && file.size <= 1_500_000) {
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ''));
          reader.onerror = () => reject(new Error('read_failed'));
          reader.readAsDataURL(file);
        });
        if (dataUrl.startsWith('data:image/')) {
          setAttachmentUrl(dataUrl);
          return;
        }
      }
      setErrorMsg(json?.error || 'Could not upload screenshot. Please sign in to upload large attachments or submit your ticket directly.');
    } catch {
      setErrorMsg('Network error while uploading screenshot.');
    } finally {
      setUploadingFile(false);
    }
  };

  const handleSubmitTicket = async () => {
    const chosenCat = categories.find((c) => c.id === selectedCat) || categories[0];
    const finalSubject = subject.trim() || `${chosenCat.label} Support Request`;

    if (description.trim().length < 5) {
      setErrorMsg('Please describe what happened (at least a short sentence).');
      return;
    }
    if (!activeUser && (!reporterName.trim() || !reporterPhone.trim())) {
      setErrorMsg('Please enter your name and mobile/WhatsApp number so our team can reach you.');
      return;
    }

    setErrorMsg('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/tickets', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subject: finalSubject,
          category: chosenCat.apiCategory,
          bookingRef: bookingRef.trim() || undefined,
          ...(!activeUser
            ? {
                reporterName: reporterName.trim() || undefined,
                reporterPhone: reporterPhone.trim() || undefined,
              }
            : {}),
          description: description.trim(),
          attachmentUrl: attachmentUrl || undefined,
          contactPreference: contactPref,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success || !data?.ticket) {
        setErrorMsg(data?.error || 'Could not submit ticket. Please try again.');
        return;
      }
      setTicketRef(String(data.ticket.ticket_ref));
    } catch {
      setErrorMsg('Network error while submitting your report. Please check your connection.');
    } finally {
      setSubmitting(false);
    }
  };

  const baseDash = activeUser ? getUserDashboardPath(activeUser) : '/';
  const brandName = useBrandName();
  const supportDeskLink = activeUser
    ? activeUser.role === 'CUSTOMER'
      ? '/customer?tab=complaints'
      : `${baseDash}${baseDash.includes('?') ? '&' : '?'}tab=settings`
    : '/';

  return (
    <div className="min-h-screen bg-[#F7F8FA] font-sans text-[#101828] flex flex-col">
      <AppHeader />

      <main className="flex-1 max-w-[840px] w-full mx-auto px-4 sm:px-8 py-6 md:py-12 pb-28 md:pb-12 flex flex-col gap-5">
        <div className="flex flex-col gap-1">
          <h1 className="font-heading font-extrabold text-xl sm:text-3xl text-[#101828]">
            {brandName} Support, Guidance &amp; Feedback
          </h1>
          <p className="text-xs sm:text-sm text-[#475467]">
            Reach the {brandName} Support Team for platform technical/profile help, subscription payments, fraud reports, feature guidance, or suggestions.
          </p>
        </div>

        <div className="p-3.5 rounded-2xl bg-white border border-[#E4E7EC] text-xs text-[#475467] leading-relaxed">
          <strong className="text-[#101828]">Direct-Dealing Platform Policy:</strong> {brandName} connects customers and service partners directly and does not take responsibility for vehicle damage or cash/fare claims between parties. We assist with{' '}
          <strong className="text-[#101828]">
            {brandName} technical &amp; profile issues, {brandName} subscription payments, fraud reports, clarifying missing information, feature guidance, and your valuable feedback
          </strong>
          .
        </div>

        {ticketRef ? (
          <div className="bg-white border border-[#EEF0F2] rounded-3xl p-6 sm:p-8 flex flex-col gap-4 shadow-sm text-center items-center">
            <div className="w-14 h-14 rounded-full bg-[#E9F3EE] text-[#0B6B4F] flex items-center justify-center font-bold text-2xl">
              ✓
            </div>
            <h2 className="font-heading font-extrabold text-xl sm:text-2xl text-[#101828]">
              Support ticket received by {brandName}
            </h2>
            <p className="text-xs sm:text-sm text-[#475467] max-w-md leading-relaxed">
              The {brandName} Support Team has been notified immediately. You will receive live status updates and resolution remarks in your dashboard &amp; Notification bell.
            </p>
            <div className="p-3 bg-[#F7F8FA] rounded-xl border border-[#EEF0F2] font-mono text-sm font-bold text-[#101828]">
              Ticket Reference: {ticketRef}
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3 mt-2">
              {activeUser && (
                <Link
                  href={supportDeskLink}
                  className="h-10 px-5 rounded-xl bg-[#0B6B4F] text-white font-bold text-xs flex items-center justify-center hover:bg-[#08513C]"
                >
                  Track Ticket in Dashboard
                </Link>
              )}
              <Link
                href="/"
                className="h-10 px-5 rounded-xl bg-white border border-[#D0D5DD] text-[#101828] font-bold text-xs flex items-center justify-center hover:bg-slate-50"
              >
                Return Home
              </Link>
            </div>
          </div>
        ) : (
          <div className="bg-white border border-[#EEF0F2] rounded-3xl p-5 sm:p-7 flex flex-col gap-5 shadow-xs">
            {/* 1. Category selection */}
            <div className="flex flex-col gap-2.5">
              <span className="font-bold text-xs sm:text-sm text-[#101828]">
                1. Choose a topic
              </span>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-2.5">
                {categories.map((c) => {
                  const active = selectedCat === c.id;
                  const Icon = c.icon;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setSelectedCat(c.id)}
                      className={`p-3 rounded-2xl border text-left flex flex-col gap-1 transition cursor-pointer ${
                        active
                          ? 'border-2 border-[#0B6B4F] bg-[#E9F3EE] shadow-2xs'
                          : 'border-[#EEF0F2] bg-white hover:border-slate-300'
                      }`}
                    >
                      <Icon className="w-4 h-4 text-[#0B6B4F]" />
                      <span className="font-bold text-xs text-[#101828]">{c.label}</span>
                      <span className="text-[11px] text-[#667085] leading-tight">{c.sub}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Guest Contact Info (ONLY shown if visitor is NOT signed in — signed-in Customers & Partners have phone/email auto-fetched from DB) */}
            {!activeUser ? (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-xs font-bold text-[#344054] block mb-1">Your Name *</label>
                  <input
                    type="text"
                    value={reporterName}
                    onChange={(e) => setReporterName(e.target.value)}
                    placeholder="Full name"
                    className="w-full h-10 px-3 border border-[#D0D5DD] rounded-xl text-xs text-[#101828] outline-none focus:border-[#0B6B4F]"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-[#344054] block mb-1">Phone / WhatsApp *</label>
                  <input
                    type="tel"
                    value={reporterPhone}
                    onChange={(e) => setReporterPhone(e.target.value)}
                    placeholder="0300 1234567"
                    className="w-full h-10 px-3 border border-[#D0D5DD] rounded-xl text-xs font-mono text-[#101828] outline-none focus:border-[#0B6B4F]"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-[#344054] block mb-1">Booking Ref (Optional)</label>
                  <input
                    type="text"
                    value={bookingRef}
                    onChange={(e) => setBookingRef(e.target.value)}
                    placeholder="e.g. BKG-959430"
                    className="w-full h-10 px-3 border border-[#D0D5DD] rounded-xl text-xs font-mono text-[#101828] outline-none focus:border-[#0B6B4F]"
                  />
                </div>
              </div>
            ) : (
              <div>
                <label className="text-xs font-bold text-[#344054] block mb-1">Booking Ref (Optional)</label>
                <input
                  type="text"
                  value={bookingRef}
                  onChange={(e) => setBookingRef(e.target.value)}
                  placeholder="e.g. BKG-959430"
                  className="w-full h-10 px-3 border border-[#D0D5DD] rounded-xl text-xs font-mono text-[#101828] outline-none focus:border-[#0B6B4F]"
                />
              </div>
            )}

            {/* 2. Subject & Details */}
            <div className="flex flex-col gap-3">
              <div>
                <label className="font-bold text-xs sm:text-sm text-[#101828] block mb-1">
                  2. Short Summary &amp; Full Details
                </label>
                <input
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Short summary (e.g. Subscription payment slip check / How to use feature / App suggestion)"
                  className="w-full h-10 px-3.5 border border-[#D0D5DD] rounded-xl text-xs text-[#101828] outline-none focus:border-[#0B6B4F] mb-2.5"
                />
                <textarea
                  rows={4}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Share clear details, missing info, or your honest feedback so our team can assist or improve Rido..."
                  className="w-full p-3.5 border border-[#D0D5DD] rounded-xl text-xs sm:text-sm text-[#101828] outline-none focus:border-[#0B6B4F] font-sans resize-y"
                />
              </div>
            </div>

            {/* 3. Real Attachment Upload */}
            {attachmentUrl ? (
              <div className="p-3 rounded-xl border border-[#0B6B4F] bg-[#E9F3EE] text-[#08513C] flex items-center justify-between text-xs font-bold">
                <a href={attachmentUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 hover:underline">
                  <Paperclip className="w-4 h-4" />
                  <span>✓ Proof / Screenshot Attached (Click to preview)</span>
                </a>
                <button type="button" onClick={() => setAttachmentUrl('')} className="text-slate-600 hover:text-rose-600 cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <label className="p-3 rounded-xl border border-dashed border-[#D0D5DD] hover:border-[#0B6B4F] bg-white text-[#344054] flex items-center justify-center gap-2 text-xs font-semibold transition cursor-pointer">
                <Upload className="w-4 h-4 text-[#0B6B4F]" />
                <span>{uploadingFile ? 'Attaching evidence image...' : 'Attach evidence image or screenshot (optional)'}</span>
                <input
                  type="file"
                  accept="image/*,.pdf"
                  className="hidden"
                  disabled={uploadingFile}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleUploadProof(f);
                    e.target.value = '';
                  }}
                />
              </label>
            )}

            {/* 4. Contact Preference */}
            <div className="flex flex-col gap-2">
              <span className="font-bold text-xs sm:text-sm text-[#101828]">
                How should our agent contact you?
              </span>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 'WHATSAPP' as const, label: 'WhatsApp' },
                  { id: 'IN_APP' as const, label: 'Ticket Thread' },
                  { id: 'PHONE_CALL' as const, label: 'Phone Call' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setContactPref(opt.id)}
                    className={`p-2.5 rounded-xl border text-center text-xs font-bold transition cursor-pointer ${
                      contactPref === opt.id
                        ? 'border-[#0B6B4F] bg-[#E9F3EE] text-[#08513C]'
                        : 'border-[#E4E7EC] bg-white text-[#475467]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {errorMsg && (
              <div className="p-2.5 rounded-xl bg-red-50 text-red-700 text-xs font-semibold flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            <button
              type="button"
              disabled={submitting || uploadingFile}
              onClick={() => void handleSubmitTicket()}
              className="h-11 rounded-xl bg-[#0B6B4F] text-white font-bold text-sm hover:bg-[#08513C] disabled:opacity-50 transition cursor-pointer shadow-md flex items-center justify-center gap-2"
            >
              <span>{submitting ? 'Submitting Report...' : 'Submit Problem Report'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </main>

      <AppFooter />
      <MobileNavBar />
    </div>
  );
}
