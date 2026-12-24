'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { AppHeader } from '@/components/AppHeader';
import { AppFooter } from '@/components/AppFooter';
import { MobileNavBar } from '@/components/MobileNavBar';
import { SupportTicketsHub } from '@/components/SupportTicketsHub';
import { getRoleTheme, resolveRoleThemeFromUser, roleToneToDataRole } from '@/lib/roleTheme';
import { useUiPreferences } from '@/app/context/UiPreferencesContext';
import { PortalQuickControls } from '@/components/ui/PortalQuickControls';
import { V4Group, V4Row, V4Switch } from '@/components/v4/RidoPrimitives';
import { Loader2, Camera, CheckCircle2, AlertCircle, LogOut, Moon, Sun, Languages, User, MapPin, FileText, CreditCard, ShieldCheck, HelpCircle, Globe, ArrowRight } from 'lucide-react';

type Role = 'CUSTOMER' | 'LISTER' | 'PROVIDER' | 'DRIVER' | 'AGENT' | 'SUPER_ADMIN';
type SectionId = 'profile' | 'location' | 'documents' | 'subscription' | 'preferences' | 'contact' | 'security' | 'support';

interface Me {
  id: string;
  phone: string;
  name: string;
  role: Role;
  providerSubtype?: string;
}

interface Profile {
  full_name: string | null;
  business_name: string | null;
  phone: string | null;
  email: string | null;
  city: string | null;
  avatar_url: string | null;
  bio: string | null;
  showroom_address: string | null;
  gps_location: string | null;
  currency: string | null;
  language: string | null;
  cnic_number?: string | null;
  cnic_locked?: boolean | null;
  license_number?: string | null;
  license_locked?: boolean | null;
}

interface DocRule {
  document_type: string;
  is_mandatory: boolean;
  is_hidden: boolean;
}

interface UserDoc {
  id: string;
  document_type: string;
  verification_status: string;
  rejection_reason: string | null;
}

interface Sub {
  id: string;
  plan_name: string | null;
  status: string;
  expires_at: string | null;
  amount_paid_pkr: number | string | null;
}

const ROLE_LABEL: Record<Role, string> = {
  CUSTOMER: 'Customer',
  LISTER: 'Fleet partner',
  PROVIDER: 'Service partner',
  DRIVER: 'Captain / driver',
  AGENT: 'Staff agent',
  SUPER_ADMIN: 'Super admin',
};

function resolveDashboardForMe(u: Me): string {
  if (u.role === 'PROVIDER') {
    const sub = String(u.providerSubtype || '').toUpperCase();
    if (sub === 'CITY_TO_CITY') return '/intercity';
    if (sub === 'COMMERCIAL_CARGO') return '/provider?mode=commercial_cargo';
    return '/provider?mode=pick_and_drop';
  }
  if (u.role === 'LISTER') return '/lister';
  if (u.role === 'DRIVER') return '/driver';
  if (u.role === 'AGENT') return '/agent';
  if (u.role === 'SUPER_ADMIN') return '/admin';
  return '/customer';
}

const CURRENCIES = ['PKR', 'USD', 'AED', 'GBP'];
const LANGUAGES = [
  { value: 'en', label: 'English' },
  { value: 'ur', label: 'Urdu' },
];

const DOC_LABEL: Record<string, string> = {
  CNIC: 'CNIC',
  CAR_OWNER_CARD: 'Vehicle smart card',
  DRIVING_LICENSE: 'Driving licence',
  FBR_NTN: 'Business NTN',
};

// Rule codes from the database that the upload API stores under a different name.
const UPLOAD_TYPE: Record<string, string> = {
  CAR_OWNER_CARD: 'SMART_CARD',
  DRIVING_LICENSE: 'LICENSE',
  FBR_NTN: 'NTN',
};

const uploadTypeFor = (ruleType: string) => UPLOAD_TYPE[ruleType] ?? ruleType;

function sectionsFor(role: Role): SectionId[] {
  if (role === 'CUSTOMER') return ['profile', 'documents', 'support', 'security', 'preferences'];
  if (role === 'AGENT' || role === 'SUPER_ADMIN') return ['profile', 'security', 'preferences'];
  return ['profile', 'location', 'documents', 'subscription', 'support', 'security', 'preferences'];
}

const SECTION_LABEL: Record<SectionId, string> = {
  profile: 'Profile',
  location: 'Location',
  documents: 'Documents',
  subscription: 'Subscription',
  preferences: 'Preferences',
  contact: 'Contact',
  security: 'Security',
  support: 'Help & Support',
};

const inputCls =
  'w-full h-11 px-3.5 rounded-xl border border-[var(--line)] bg-[var(--card)] text-[16px] sm:text-sm text-[var(--ink)] outline-none focus:border-[var(--a)] focus:ring-2 focus:ring-[var(--a)]/15';
const labelCls = 'block text-xs font-semibold text-[var(--muted)] mb-1.5';
const cardCls = 'bg-[var(--card)] rounded-2xl border border-[var(--line)] p-4 sm:p-6 space-y-5 shadow-2xs';

function Notice({ tone, text }: { tone: 'ok' | 'error'; text: string }) {
  return (
    <div
      className={`flex items-start gap-2 text-sm rounded-xl px-3.5 py-2.5 ${
        tone === 'ok' ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-700'
      }`}
    >
      {tone === 'ok' ? <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" /> : <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />}
      <span>{text}</span>
    </div>
  );
}

export default function SettingsPage() {
  const { isDark, setTheme, toggleTheme, lang, setLang, toggleLang, t } = useUiPreferences();
  const [me, setMe] = useState<Me | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [docRules, setDocRules] = useState<DocRule[]>([]);
  const [docs, setDocs] = useState<UserDoc[]>([]);
  const [subs, setSubs] = useState<Sub[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [active, setActive] = useState<SectionId>('profile');
  const [notice, setNotice] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    fullName: '',
    businessName: '',
    city: '',
    bio: '',
    showroomAddress: '',
    gpsLocation: '',
    currency: 'PKR',
    language: 'en',
    cnicNumber: '',
    licenseNumber: '',
  });
  const [pw, setPw] = useState({ current: '', next: '', confirm: '' });

  const sections = useMemo(() => (me ? sectionsFor(me.role) : []), [me]);
  const isPartner = me?.role === 'LISTER' || me?.role === 'PROVIDER' || me?.role === 'DRIVER';
  const userTone = useMemo(() => resolveRoleThemeFromUser(me), [me]);
  const theme = useMemo(() => getRoleTheme(userTone), [userTone]);
  const dataRoleAttr = useMemo(() => roleToneToDataRole(userTone), [userTone]);
  const roleInputCls = `w-full h-11 px-3.5 rounded-xl border border-[var(--line)] bg-[var(--card)] text-[16px] sm:text-sm text-[var(--ink)] outline-none ${theme.ringFocus}`;

  const loadAll = useCallback(async () => {
    try {
      const meRes = await fetch('/api/auth/me', { credentials: 'include', cache: 'no-store' });
      const meData = await meRes.json().catch(() => null);
      if (!meRes.ok || !meData?.user) {
        setLoadError('Please sign in to manage your settings.');
        return;
      }
      const u = meData.user as Me;
      setMe(u);
      const [profRes, rulesRes, docsRes, subsRes] = await Promise.all([
        fetch('/api/profile', { credentials: 'include', cache: 'no-store' }).then((r) => r.json().catch(() => null)),
        fetch(`/api/doc-rules?role=${u.role}&countryCode=PK`, { cache: 'no-store' }).then((r) => r.json().catch(() => null)),
        fetch('/api/documents', { credentials: 'include', cache: 'no-store' }).then((r) => r.json().catch(() => null)),
        fetch('/api/subscriptions', { credentials: 'include', cache: 'no-store' }).then((r) => r.json().catch(() => null)),
      ]);
      const p: Profile | null = profRes?.profile ?? null;
      setProfile(p);
      if (p) {
        setForm({
          fullName: p.full_name ?? '',
          businessName: p.business_name ?? '',
          city: p.city ?? '',
          bio: p.bio ?? '',
          showroomAddress: p.showroom_address ?? '',
          gpsLocation: p.gps_location ?? '',
          currency: p.currency ?? 'PKR',
          language: p.language ?? 'en',
          cnicNumber: p.cnic_number ?? '',
          licenseNumber: p.license_number ?? '',
        });
      }
      // Rules repeat per provider subtype, so collapse them to one row per document type.
      const uniqueRules = new Map<string, DocRule>();
      for (const r of (rulesRes?.rules ?? []) as DocRule[]) {
        if (r.is_hidden) continue;
        const prev = uniqueRules.get(r.document_type);
        uniqueRules.set(r.document_type, { ...r, is_mandatory: r.is_mandatory || Boolean(prev?.is_mandatory) });
      }
      setDocRules(Array.from(uniqueRules.values()));
      setDocs(Array.isArray(docsRes?.documents) ? docsRes.documents : []);
      setSubs(Array.isArray(subsRes?.subscriptions) ? subsRes.subscriptions : []);
      setActive(sectionsFor(u.role)[0]);
    } catch {
      setLoadError('Could not load your settings. Please try again.');
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const flash = (tone: 'ok' | 'error', text: string) => {
    setNotice({ tone, text });
    setTimeout(() => setNotice(null), 4000);
  };

  const saveProfile = async (payload: Record<string, unknown>, successText: string) => {
    setSaving(true);
    try {
      const res = await fetch('/api/profile', {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        flash('error', data?.error || 'Could not save. Please try again.');
        return false;
      }
      setProfile(data.profile ?? profile);
      flash('ok', successText);
      return true;
    } catch {
      flash('error', 'Network error. Please try again.');
      return false;
    } finally {
      setSaving(false);
    }
  };

  const uploadAvatar = async (file: File) => {
    const fd = new FormData();
    fd.append('file', file);
    fd.append('folder', 'safarpk/profiles');
    setSaving(true);
    try {
      const up = await fetch('/api/upload', { method: 'POST', credentials: 'include', body: fd });
      const upData = await up.json().catch(() => null);
      if (!up.ok || !upData?.secureUrl) {
        flash('error', upData?.error || 'Photo upload failed.');
        return;
      }
      await saveProfile({ avatarUrl: upData.secureUrl }, 'Profile photo updated.');
    } finally {
      setSaving(false);
    }
  };

  const uploadDocument = async (documentType: string, file: File) => {
    setSaving(true);
    try {
      // The upload route stores the document row itself when the folder is safarpk/documents.
      const fd = new FormData();
      fd.append('file', file);
      fd.append('folder', 'safarpk/documents');
      fd.append('documentType', uploadTypeFor(documentType));
      const up = await fetch('/api/upload', { method: 'POST', credentials: 'include', body: fd });
      const upData = await up.json().catch(() => null);
      if (!up.ok || !upData?.success) {
        flash('error', upData?.error || 'Document upload failed.');
        return;
      }
      flash('ok', `${DOC_LABEL[documentType] ?? documentType} submitted for review.`);
      await loadAll();
    } finally {
      setSaving(false);
    }
  };

  const changePassword = async () => {
    if (pw.next.length < 8 || !/[A-Za-z]/.test(pw.next) || !/\d/.test(pw.next)) {
      flash('error', 'New password needs 8+ characters with a letter and a number.');
      return;
    }
    if (pw.next !== pw.confirm) {
      flash('error', 'New password and confirmation do not match.');
      return;
    }
    const ok = await saveProfile({ currentPassword: pw.current, newPassword: pw.next }, 'Password changed.');
    if (ok) setPw({ current: '', next: '', confirm: '' });
  };

  const logout = async () => {
    await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' }).catch(() => {});
    window.location.href = '/login';
  };

  const docStatus = (ruleType: string) => {
    const rows = docs.filter((d) => d.document_type === uploadTypeFor(ruleType));
    if (rows.length === 0) return { label: 'Not submitted', tone: 'idle' as const, reason: null as string | null };
    const latest = rows[0];
    if (latest.verification_status === 'VERIFIED') {
      return { label: 'Verified', tone: 'ok' as const, reason: null };
    }
    if (latest.verification_status === 'REJECTED') {
      return { label: 'Rejected', tone: 'error' as const, reason: latest.rejection_reason };
    }
    return { label: 'Under review', tone: 'pending' as const, reason: null };
  };

  const statusPill: Record<'ok' | 'error' | 'pending' | 'idle', string> = {
    ok: 'bg-emerald-50 text-emerald-700',
    error: 'bg-red-50 text-red-700',
    pending: 'bg-amber-50 text-amber-800',
    idle: 'bg-slate-100 text-slate-600',
  };

  const renderSection = () => {
    if (!me || !profile) return null;
    switch (active) {
      case 'profile':
        return (
          <section className={cardCls}>
            <div className="flex items-center gap-4">
              <div className={`relative w-20 h-20 rounded-full ${theme.iconBox} overflow-hidden flex items-center justify-center font-heading font-bold text-xl shrink-0`}>
                {profile.avatar_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={profile.avatar_url} alt="Profile" className="w-full h-full object-cover" loading="lazy" />
                ) : (
                  (form.fullName || me.name || '?').slice(0, 2).toUpperCase()
                )}
              </div>
              <label className="inline-flex items-center gap-2 h-10 px-4 rounded-xl border border-slate-300 text-sm font-medium text-slate-800 cursor-pointer hover:bg-slate-50">
                <Camera className="w-4 h-4" />
                Change photo
                <input suppressHydrationWarning
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  disabled={saving}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = '';
                    if (f) uploadAvatar(f);
                  }}
                />
              </label>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className={labelCls}>Full name</label>
                <input suppressHydrationWarning className={roleInputCls} value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} />
              </div>
              {isPartner && (
                <div>
                  <label className={labelCls}>Business name</label>
                  <input suppressHydrationWarning className={roleInputCls} value={form.businessName} onChange={(e) => setForm({ ...form, businessName: e.target.value })} />
                </div>
              )}
              <div>
                <label className={labelCls}>City</label>
                <input suppressHydrationWarning className={roleInputCls} value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
              </div>
              <div>
                <label className={labelCls}>Login phone</label>
                <p className="h-11 px-3.5 flex items-center rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-700">
                  {profile.phone ?? me.phone}
                </p>
              </div>
              <div>
                <label className={labelCls}>National ID / CNIC Number</label>
                <input suppressHydrationWarning
                  className={roleInputCls}
                  placeholder="35202-1234567-1"
                  disabled={Boolean(profile.cnic_locked)}
                  value={form.cnicNumber}
                  onChange={(e) => setForm({ ...form, cnicNumber: e.target.value })}
                />
              </div>
              <div>
                <label className={labelCls}>Driving Licence Number</label>
                <input suppressHydrationWarning
                  className={roleInputCls}
                  placeholder="e.g. LHR-2024-88219"
                  disabled={Boolean(profile.license_locked)}
                  value={form.licenseNumber}
                  onChange={(e) => setForm({ ...form, licenseNumber: e.target.value })}
                />
              </div>
              <div className="sm:col-span-2">
                <label className={labelCls}>About you</label>
                <textarea suppressHydrationWarning
                  rows={3}
                  className={`w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-[16px] sm:text-sm text-slate-900 outline-none ${theme.ringFocus}`}
                  value={form.bio}
                  onChange={(e) => setForm({ ...form, bio: e.target.value })}
                />
              </div>
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                disabled={saving}
                onClick={() =>
                  saveProfile(
                    {
                      fullName: form.fullName,
                      businessName: form.businessName,
                      city: form.city,
                      bio: form.bio,
                      cnicNumber: form.cnicNumber.trim(),
                      licenseNumber: form.licenseNumber.trim(),
                    },
                    'Profile saved.'
                  )
                }
                className={`h-11 px-5 rounded-xl ${theme.btnBg} text-white text-sm font-semibold disabled:opacity-50`}
              >
                Save profile
              </button>
            </div>
          </section>
        );

      case 'location':
        return (
          <section className={cardCls}>
            <div>
              <label className={labelCls}>Showroom or pickup address</label>
              <input suppressHydrationWarning className={roleInputCls} value={form.showroomAddress} onChange={(e) => setForm({ ...form, showroomAddress: e.target.value })} />
            </div>
            <div>
              <label className={labelCls}>Map link or GPS coordinates</label>
              <input suppressHydrationWarning className={roleInputCls} placeholder="https://maps.google.com/..." value={form.gpsLocation} onChange={(e) => setForm({ ...form, gpsLocation: e.target.value })} />
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                disabled={saving}
                onClick={() =>
                  saveProfile({ showroomAddress: form.showroomAddress, gpsLocation: form.gpsLocation }, 'Location saved.')
                }
                className={`h-11 px-5 rounded-xl ${theme.btnBg} text-white text-sm font-semibold disabled:opacity-50`}
              >
                Save location
              </button>
            </div>
          </section>
        );

      case 'documents':
        return (
          <section className={cardCls}>
            <div className="grid gap-4 sm:grid-cols-2 pb-4 border-b border-slate-100">
              <div>
                <label className={labelCls}>National ID / CNIC Number</label>
                <input suppressHydrationWarning
                  className={roleInputCls}
                  placeholder="35202-1234567-1"
                  disabled={Boolean(profile.cnic_locked)}
                  value={form.cnicNumber}
                  onChange={(e) => setForm({ ...form, cnicNumber: e.target.value })}
                />
              </div>
              <div>
                <label className={labelCls}>Driving Licence Number</label>
                <input suppressHydrationWarning
                  className={roleInputCls}
                  placeholder="e.g. LHR-2024-88219"
                  disabled={Boolean(profile.license_locked)}
                  value={form.licenseNumber}
                  onChange={(e) => setForm({ ...form, licenseNumber: e.target.value })}
                />
              </div>
              <div className="sm:col-span-2 flex justify-end">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() =>
                    saveProfile(
                      {
                        cnicNumber: form.cnicNumber.trim(),
                        licenseNumber: form.licenseNumber.trim(),
                      },
                      'Identity & Licence numbers saved to Neon DB.'
                    )
                  }
                  className={`h-10 px-4 rounded-xl ${theme.btnBg} text-white text-xs sm:text-sm font-semibold disabled:opacity-50`}
                >
                  Save CNIC &amp; Licence Numbers
                </button>
              </div>
            </div>
            {docRules.length === 0 ? (
              <p className="text-sm text-slate-500">No documents are required for your account right now.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {docRules.map((rule) => {
                  const st = docStatus(rule.document_type);
                  return (
                    <li key={rule.document_type} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900">
                          {DOC_LABEL[rule.document_type] ?? rule.document_type}
                          {rule.is_mandatory && <span className="text-red-500"> *</span>}
                        </p>
                        {st.reason && <p className="text-xs text-red-600 mt-0.5">{st.reason}</p>}
                      </div>
                      <div className="flex items-center gap-2">
                        <span className={`text-xs font-medium px-2.5 py-1 rounded-full ${statusPill[st.tone]}`}>{st.label}</span>
                        {st.tone !== 'ok' && (
                          <label className="h-9 px-3 rounded-lg border border-slate-300 text-xs font-medium text-slate-800 inline-flex items-center cursor-pointer hover:bg-slate-50">
                            {st.tone === 'pending' ? 'Replace' : 'Upload'}
                            <input suppressHydrationWarning
                              type="file"
                              accept="image/jpeg,image/png,image/webp,application/pdf"
                              className="hidden"
                              disabled={saving}
                              onChange={(e) => {
                                const f = e.target.files?.[0];
                                e.target.value = '';
                                if (f) uploadDocument(rule.document_type, f);
                              }}
                            />
                          </label>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        );

      case 'subscription':
        return (
          <section className={cardCls}>
            {subs.length === 0 ? (
              <p className="text-sm text-slate-500">You do not have a subscription yet. Choose a plan to publish your listings.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {subs.slice(0, 5).map((s) => (
                  <li key={s.id} className="py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">{s.plan_name ?? 'Plan'}</p>
                      <p className="text-xs text-slate-500">
                        {s.expires_at ? `Valid until ${new Date(s.expires_at).toLocaleDateString('en-PK', { day: '2-digit', month: 'short', year: 'numeric' })}` : 'Pending activation'}
                      </p>
                    </div>
                    <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-slate-100 text-slate-700">{s.status}</span>
                  </li>
                ))}
              </ul>
            )}
            <Link href="/subscription" className={`inline-flex h-11 items-center justify-center px-5 rounded-xl ${theme.btnBg} text-white text-sm font-semibold`}>
              Manage subscription
            </Link>
          </section>
        );

      case 'preferences':
        return (
          <section className={cardCls}>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="p-3.5 rounded-2xl border border-[var(--line)] bg-[var(--card-2)] flex items-center justify-between gap-3">
                <div>
                  <span className="text-xs font-extrabold text-[var(--ink)] flex items-center gap-1.5">
                    {isDark ? <Moon className="w-4 h-4 text-amber-400" /> : <Sun className="w-4 h-4 text-[var(--a)]" />}
                    Appearance Theme
                  </span>
                  <span className="text-[11px] text-[var(--muted)] block mt-0.5">
                    Switch instantly between Light and Dark mode (auto-updates GoRido brand logo).
                  </span>
                </div>
                <div className="rido-seg shrink-0">
                  <button
                    type="button"
                    data-active={!isDark}
                    onClick={() => setTheme('light')}
                    className="cursor-pointer"
                  >
                    Light
                  </button>
                  <button
                    type="button"
                    data-active={isDark}
                    onClick={() => setTheme('dark')}
                    className="cursor-pointer"
                  >
                    Dark
                  </button>
                </div>
              </div>

              <div className="p-3.5 rounded-2xl border border-[var(--line)] bg-[var(--card-2)] flex items-center justify-between gap-3">
                <div>
                  <span className="text-xs font-extrabold text-[var(--ink)] flex items-center gap-1.5">
                    <Languages className="w-4 h-4 text-[var(--a)]" />
                    Interface Language
                  </span>
                  <span className="text-[11px] text-[var(--muted)] block mt-0.5">
                    Instant English &amp; Roman Urdu navigation labels.
                  </span>
                </div>
                <div className="rido-seg shrink-0">
                  <button
                    type="button"
                    data-active={lang === 'en'}
                    onClick={() => {
                      setLang('en');
                      setForm((prev) => ({ ...prev, language: 'en' }));
                    }}
                    className="cursor-pointer"
                  >
                    English
                  </button>
                  <button
                    type="button"
                    data-active={lang === 'ur'}
                    onClick={() => {
                      setLang('ur');
                      setForm((prev) => ({ ...prev, language: 'ur' }));
                    }}
                    className="cursor-pointer"
                  >
                    Roman Urdu
                  </button>
                </div>
              </div>

              <div>
                <label className={labelCls}>Currency</label>
                <select suppressHydrationWarning className={roleInputCls} value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value })}>
                  {CURRENCIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelCls}>Default Saved Language</label>
                <select suppressHydrationWarning
                  className={roleInputCls}
                  value={form.language}
                  onChange={(e) => {
                    const v = e.target.value === 'ur' ? 'ur' : 'en';
                    setForm({ ...form, language: v });
                    setLang(v);
                  }}
                >
                  {LANGUAGES.map((l) => (
                    <option key={l.value} value={l.value}>{l.label}</option>
                  ))}
                </select>
              </div>
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                disabled={saving}
                onClick={() => saveProfile({ currency: form.currency, language: form.language }, 'Preferences saved.')}
                className={`h-11 px-5 rounded-xl ${theme.btnBg} text-white text-sm font-semibold disabled:opacity-50 cursor-pointer`}
              >
                Save preferences
              </button>
            </div>
          </section>
        );

      case 'contact':
        return (
          <section className={cardCls}>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className={labelCls}>Login phone</label>
                <p className="h-11 px-3.5 flex items-center rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-700">{profile.phone ?? me.phone}</p>
              </div>
              <div>
                <label className={labelCls}>Email</label>
                <p className="h-11 px-3.5 flex items-center rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-700">{profile.email ?? 'Not added'}</p>
              </div>
            </div>
            <p className="text-xs text-slate-500">
              Customers and partners reach you on WhatsApp and in-app chat. To change your login phone, contact support.
            </p>
          </section>
        );

      case 'support':
        return (
          <SupportTicketsHub audience={isPartner ? 'PARTNER' : 'CUSTOMER'} themeTone={userTone} />
        );

      case 'security':
        return (
          <section className={cardCls}>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className={labelCls}>Current password</label>
                <input suppressHydrationWarning type="password" autoComplete="current-password" className={roleInputCls} value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} />
              </div>
              <div>
                <label className={labelCls}>New password</label>
                <input suppressHydrationWarning type="password" autoComplete="new-password" className={roleInputCls} value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} />
              </div>
              <div>
                <label className={labelCls}>Confirm new password</label>
                <input suppressHydrationWarning type="password" autoComplete="new-password" className={roleInputCls} value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} />
              </div>
            </div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <button type="button" onClick={logout} className="inline-flex items-center gap-2 text-sm font-medium text-red-600">
                <LogOut className="w-4 h-4" /> Sign out
              </button>
              <button
                type="button"
                disabled={saving || !pw.current || !pw.next}
                onClick={changePassword}
                className={`h-11 px-5 rounded-xl ${theme.btnBg} text-white text-sm font-semibold disabled:opacity-50`}
              >
                Update password
              </button>
            </div>
          </section>
        );
    }
  };

  return (
    <div data-role={dataRoleAttr} className="min-h-screen bg-[var(--bg)] text-[var(--ink)] flex flex-col">
      <AppHeader />

      <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 py-5 sm:py-8 pb-28 md:pb-10">
        {loadError && (
          <div className="bg-[var(--card)] rounded-2xl border border-[var(--line)] p-8 text-center space-y-3">
            <p className="text-sm text-[var(--ink-2)]">{loadError}</p>
            <Link href="/login?returnUrl=/settings" className="inline-flex h-11 items-center px-5 rounded-xl bg-[var(--a)] text-white text-sm font-semibold">
              Sign in
            </Link>
          </div>
        )}

        {!loadError && (!me || !profile) && (
          <div className="space-y-5 animate-pulse py-4">
            <div className="flex items-center justify-between">
              <div className="space-y-2">
                <div className="h-6 w-48 bg-slate-200 rounded-lg" />
                <div className="h-4 w-32 bg-slate-100 rounded-lg" />
              </div>
              <div className="h-9 w-24 bg-slate-200 rounded-xl" />
            </div>
            <div className="flex gap-2">
              {[0, 1, 2, 3, 4].map((idx) => (
                <div key={idx} className="h-9 w-24 bg-slate-200 rounded-full" />
              ))}
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
              <div className="h-20 w-20 rounded-full bg-slate-200" />
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="h-11 bg-slate-100 rounded-xl" />
                <div className="h-11 bg-slate-100 rounded-xl" />
                <div className="h-11 bg-slate-100 rounded-xl" />
                <div className="h-24 sm:col-span-2 bg-slate-100 rounded-xl" />
              </div>
            </div>
          </div>
        )}

        {me && profile && (
          <>
            {/* Mobile v4 Role-Colored .me Profile Banner (matches 31-profile.jpg & 61-owner-account.jpg) */}
            <div className="md:hidden -mx-4 -mt-5 mb-5 v4-wk-hero pb-6! px-5!">
              <div className="flex items-center gap-3.5">
                <div className="keep-white-pill w-[60px] h-[60px] rounded-[20px] bg-white text-[#0b1512] font-heading font-extrabold text-xl flex items-center justify-center overflow-hidden shrink-0">
                  {profile.avatar_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={profile.avatar_url} alt="Profile" className="w-full h-full object-cover" />
                  ) : (
                    (profile.full_name || me.name || 'R').slice(0, 2).toUpperCase()
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <h1 className="font-heading font-extrabold text-[22px] text-white truncate">
                    {profile.full_name || me.name}
                  </h1>
                  <p className="text-xs text-white/85 truncate">
                    {ROLE_LABEL[me.role]}
                    {profile.city ? `, ${profile.city}` : ''}
                  </p>
                </div>
                <Link
                  href={resolveDashboardForMe(me)}
                  className="px-3 py-1.5 rounded-xl bg-white/16 text-white text-xs font-bold shrink-0"
                >
                  {me.role === 'CUSTOMER' ? t('Trips', 'Rides') : t('Portal', 'Portal')}
                </Link>
              </div>
            </div>

            {/* Desktop v4 Heading */}
            <div className="hidden md:flex items-center justify-between gap-3 mb-6">
              <div className="min-w-0">
                <h1 className="font-heading font-extrabold text-[34px] text-[var(--ink)] truncate leading-tight">
                  {profile.full_name || me.name}
                </h1>
                <p className="text-sm text-[var(--mut)] truncate">
                  {ROLE_LABEL[me.role]}
                  {profile.city ? `, ${profile.city}` : ''}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <PortalQuickControls compact />
                <Link
                  href={resolveDashboardForMe(me)}
                  className="shrink-0 h-10 px-4 inline-flex items-center gap-1.5 rounded-[14px] bg-[var(--mint)] text-[var(--a)] text-xs font-heading font-bold transition"
                >
                  <span>{me.role === 'CUSTOMER' ? t('Your trips', 'Aap ki rides') : t('Open workspace', 'Workspace kholein')}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>

            {/* v4 2-Column Grouped Rows + Active Form Layout (matches D16-profile.jpg & 31-profile.jpg) */}
            <div className="grid grid-cols-1 lg:grid-cols-[340px_minmax(0,1fr)] gap-6 items-start">
              <div className="space-y-4">
                <V4Group>
                  {sections.map((id) => {
                    const secIcon =
                      id === 'profile' ? (
                        <User className="w-4.5 h-4.5" />
                      ) : id === 'location' ? (
                        <MapPin className="w-4.5 h-4.5" />
                      ) : id === 'documents' ? (
                        <FileText className="w-4.5 h-4.5" />
                      ) : id === 'subscription' ? (
                        <CreditCard className="w-4.5 h-4.5" />
                      ) : id === 'support' ? (
                        <HelpCircle className="w-4.5 h-4.5" />
                      ) : id === 'security' ? (
                        <ShieldCheck className="w-4.5 h-4.5" />
                      ) : (
                        <Globe className="w-4.5 h-4.5" />
                      );
                    return (
                      <V4Row
                        key={id}
                        icon={secIcon}
                        title={SECTION_LABEL[id]}
                        active={active === id}
                        showChevron
                        onClick={() => setActive(id)}
                      />
                    );
                  })}
                </V4Group>

                {/* Quick App Rows (Language, Dark Mode, Earn with GoRido, Help, Sign Out) */}
                <V4Group>
                  <V4Row
                    icon={<Globe className="w-4.5 h-4.5" />}
                    title={t('Language', 'Zubaan')}
                    rightText={lang === 'en' ? 'English' : 'Roman Urdu'}
                    onClick={toggleLang}
                    showChevron
                  />
                  <V4Row
                    icon={isDark ? <Sun className="w-4.5 h-4.5" /> : <Moon className="w-4.5 h-4.5" />}
                    title={t('Dark mode', 'Dark mode')}
                    subtitle={t('Easier at night', 'Raat ko aasan')}
                  >
                    <V4Switch checked={isDark} onChange={() => toggleTheme()} label="Toggle dark mode" />
                  </V4Row>
                  {me.role === 'CUSTOMER' && (
                    <V4Row
                      icon={<CreditCard className="w-4.5 h-4.5" />}
                      title={t('Earn with GoRido', 'GoRido se kamayein')}
                      subtitle={t('List a car, drive, or run routes', 'Gaari ya service lagayein')}
                      showChevron
                      onClick={() => {
                        window.location.href = '/register';
                      }}
                    />
                  )}
                  <V4Row
                    icon={<HelpCircle className="w-4.5 h-4.5" />}
                    title={t('Help centre', 'Madad')}
                    showChevron
                    onClick={() => {
                      window.location.href = '/help';
                    }}
                  />
                  <V4Row
                    icon={<LogOut className="w-4.5 h-4.5" />}
                    title={t('Sign out', 'Sign out')}
                    danger
                    onClick={logout}
                  />
                </V4Group>
              </div>

              <div className="min-w-0">
                {notice && (
                  <div className="mb-4">
                    <Notice tone={notice.tone} text={notice.text} />
                  </div>
                )}

                {renderSection()}
              </div>
            </div>
          </>
        )}
      </main>

      <AppFooter />
      <MobileNavBar />
    </div>
  );
}
