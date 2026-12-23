'use client';

import React, { useEffect, useState } from 'react';
import { Check, Edit3, Loader2, ShieldCheck, X } from 'lucide-react';
import { getActiveUser, setActiveUser } from '@/data/userAuth';
import { getRoleTheme, RoleThemeTone } from '@/lib/roleTheme';

interface AccountProfile {
  full_name: string | null;
  business_name: string | null;
  phone: string | null;
  email: string | null;
  city: string | null;
  showroom_address?: string | null;
  bio?: string | null;
  kyc_status: string | null;
  phone_verified: boolean | null;
}

function Field({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/70">
      <span className="text-[10px] font-bold uppercase tracking-wide text-slate-400 block">{label}</span>
      <span className="font-semibold text-slate-900 text-xs break-words mt-0.5 block">{value || 'Not added'}</span>
    </div>
  );
}

const PAKISTAN_CITIES = [
  'Karachi',
  'Lahore',
  'Islamabad',
  'Rawalpindi',
  'Faisalabad',
  'Multan',
  'Peshawar',
  'Hyderabad',
  'Quetta',
  'Sialkot',
  'Gujranwala',
  'Abbottabad',
  'Sukkur',
  'Bahawalpur',
];

export function ListerAccountSettings({ themeTone = 'emerald' }: { themeTone?: RoleThemeTone }) {
  const theme = getRoleTheme(themeTone);
  const [profile, setProfile] = useState<AccountProfile | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Inline Profile Edit State (saves directly to Neon DB without leaving the partner dashboard!)
  const [editingProfile, setEditingProfile] = useState(false);
  const [fullName, setFullName] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [city, setCity] = useState('Lahore');
  const [showroomAddress, setShowroomAddress] = useState('');
  const [bio, setBio] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  // Password Change State
  const [showPwForm, setShowPwForm] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPw, setSavingPw] = useState(false);
  const [message, setMessage] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);

  useEffect(() => {
    fetch('/api/profile', { credentials: 'include', cache: 'no-store' })
      .then((r) => r.json().catch(() => null))
      .then((data) => {
        if (data?.success && data?.profile) {
          const p = data.profile as AccountProfile;
          setProfile(p);
          setFullName(p.full_name || '');
          setBusinessName(p.business_name || '');
          setCity(p.city || 'Lahore');
          setShowroomAddress(p.showroom_address || '');
          setBio(p.bio || '');
        } else {
          setLoadError(data?.error || 'Could not load your account details.');
        }
      })
      .catch(() => setLoadError('Network error while loading your account details.'));
  }, []);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);
    setSavingProfile(true);
    try {
      const res = await fetch('/api/profile', {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: fullName.trim(),
          businessName: businessName.trim(),
          city: city.trim(),
          showroomAddress: showroomAddress.trim(),
          bio: bio.trim(),
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        setMessage({ type: 'error', text: data?.error || 'Could not save profile changes.' });
        return;
      }
      setProfile(data.profile);
      setEditingProfile(false);
      const active = getActiveUser();
      if (active) {
        setActiveUser({
          ...active,
          name: data.profile.full_name || active.name,
          businessName: data.profile.business_name || active.businessName,
          city: data.profile.city || active.city,
          bio: data.profile.bio || active.bio,
        });
      }
      setMessage({ type: 'ok', text: 'Account & business profile updated in database!' });
    } catch {
      setMessage({ type: 'error', text: 'Network error while saving profile.' });
    } finally {
      setSavingProfile(false);
    }
  };

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);
    if (newPassword !== confirmPassword) {
      setMessage({ type: 'error', text: 'New password and confirmation do not match.' });
      return;
    }
    setSavingPw(true);
    try {
      const res = await fetch('/api/profile', {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        setMessage({ type: 'error', text: data?.error || 'Could not change password.' });
        return;
      }
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setShowPwForm(false);
      setMessage({ type: 'ok', text: 'Password changed successfully.' });
    } catch {
      setMessage({ type: 'error', text: 'Network error while changing password.' });
    } finally {
      setSavingPw(false);
    }
  };

  const inputCls = `w-full h-10 px-3 bg-white border border-slate-300 rounded-xl text-xs text-slate-900 outline-none ${theme.ringFocus}`;

  const friendlyStatus =
    profile?.kyc_status === 'VERIFIED'
      ? 'Verified Partner'
      : profile?.phone_verified
        ? 'Active Account'
        : 'Active Member';

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 shadow-2xs space-y-3.5">
        <div className="flex items-start sm:items-center justify-between gap-2">
          <div>
            <h3 className="font-heading font-extrabold text-base text-slate-900">Account &amp; Business Profile</h3>
            <p className="text-xs text-slate-500">Update your business name, city, and showroom details right here.</p>
          </div>
          <button
            type="button"
            onClick={() => {
              setEditingProfile((v) => !v);
              setMessage(null);
            }}
            className={`h-8 px-3 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition ${editingProfile
              ? 'bg-slate-100 text-slate-700 border border-slate-200'
              : theme.badgePill
              }`}
          >
            {editingProfile ? <X className="w-3.5 h-3.5" /> : <Edit3 className="w-3.5 h-3.5" />}
            <span>{editingProfile ? 'Cancel' : 'Edit Details'}</span>
          </button>
        </div>

        {loadError && <p className="text-xs text-rose-600 font-semibold">{loadError}</p>}

        {message && (
          <div
            className={`p-2.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 ${message.type === 'ok'
              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
              : 'bg-rose-50 text-rose-700 border border-rose-200'
              }`}
          >
            {message.type === 'ok' && <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />}
            <span>{message.text}</span>
          </div>
        )}

        {!profile && !loadError && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 animate-pulse">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="p-3 rounded-xl bg-slate-100 h-14" />
            ))}
          </div>
        )}

        {profile && !editingProfile && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            <Field label="Owner / Operator Name" value={profile.full_name} />
            <Field label="Business / Showroom Name" value={profile.business_name || profile.full_name} />
            <Field label="Login & WhatsApp Phone" value={profile.phone} />
            <Field label="Email" value={profile.email} />
            <Field label="Base City" value={profile.city} />
            <Field label="Account Status" value={friendlyStatus} />
          </div>
        )}

        {profile && editingProfile && (
          <form suppressHydrationWarning onSubmit={handleSaveProfile} className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="text-[11px] font-bold text-slate-600 block mb-1">Owner / Operator Name *</label>
                <input suppressHydrationWarning
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="text-[11px] font-bold text-slate-600 block mb-1">Business / Showroom Name</label>
                <input suppressHydrationWarning
                  type="text"
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  placeholder="e.g. Al-Madina Rent a Car"
                  className={inputCls}
                />
              </div>
              <div>
                <label className="text-[11px] font-bold text-slate-600 block mb-1">Base Operating City</label>
                <select suppressHydrationWarning
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className={`${inputCls} font-semibold`}
                >
                  {Array.from(new Set([city, ...PAKISTAN_CITIES].filter(Boolean))).map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-[11px] font-bold text-slate-600 block mb-1">Office / Pickup Address</label>
                <input suppressHydrationWarning
                  type="text"
                  value={showroomAddress}
                  onChange={(e) => setShowroomAddress(e.target.value)}
                  placeholder="e.g. Main Boulevard, Gulberg"
                  className={inputCls}
                />
              </div>
            </div>
            <div>
              <label className="text-[11px] font-bold text-slate-600 block mb-1">Short Business Bio (Shown on Public Showroom)</label>
              <textarea suppressHydrationWarning
                rows={2}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Tell customers about your fleet, service quality, and timings..."
                className={`w-full p-2.5 bg-white border border-slate-300 rounded-xl text-xs text-slate-900 outline-none ${theme.ringFocus} resize-none`}
              />
            </div>
            <div className="flex items-center justify-between gap-2 pt-1">
              <span className="text-[11px] text-slate-500">
                Login Phone: <strong className="font-mono text-slate-700">{profile.phone}</strong>
              </span>
              <button
                type="submit"
                disabled={savingProfile}
                className={`h-9 px-4 rounded-xl ${theme.btnBg} disabled:opacity-50 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer`}
              >
                {savingProfile && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Save Profile</span>
              </button>
            </div>
          </form>
        )}

        <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
            <ShieldCheck className={`w-4 h-4 ${theme.btnText}`} />
            <span>Password &amp; Login Security</span>
          </div>
          <button
            type="button"
            onClick={() => setShowPwForm((v) => !v)}
            className="h-8 px-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer"
          >
            {showPwForm ? 'Cancel' : 'Change Password'}
          </button>
        </div>

        {showPwForm && (
          <form suppressHydrationWarning onSubmit={changePassword} className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
            <input suppressHydrationWarning
              type="password"
              autoComplete="current-password"
              placeholder="Current password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className={inputCls}
              required
            />
            <input suppressHydrationWarning
              type="password"
              autoComplete="new-password"
              placeholder="New password (8+ chars)"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className={inputCls}
              minLength={8}
              required
            />
            <div className="flex gap-2">
              <input suppressHydrationWarning
                type="password"
                autoComplete="new-password"
                placeholder="Confirm new"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className={inputCls}
                minLength={8}
                required
              />
              <button
                type="submit"
                disabled={savingPw}
                className={`h-10 px-4 ${theme.btnBg} disabled:opacity-50 text-white rounded-xl text-xs font-extrabold flex items-center gap-1.5 cursor-pointer shrink-0`}
              >
                {savingPw && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Save</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
