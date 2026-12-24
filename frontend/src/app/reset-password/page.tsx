'use client';

import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  KeyRound,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  ArrowLeft,
  Moon,
  Sun,
  Globe,
  ShieldCheck,
} from 'lucide-react';
import { RidoBrandLogo } from '@/components/RidoBrandLogo';
import { CitySkylineSilhouette } from '@/components/ui/VehicleShowcaseVisual';
import { useUiPreferences } from '@/app/context/UiPreferencesContext';
import { MobilePullToRefresh } from '@/components/MobilePullToRefresh';
import { OfflineStatusBanner } from '@/components/OfflineStatusBanner';

function ResetPasswordContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get('token') || '';

  const { isDark, toggleTheme, lang: uiLang, toggleLang } = useUiPreferences();
  const isUr = uiLang === 'ur';

  const [checkingToken, setCheckingToken] = useState(true);
  const [tokenValid, setTokenValid] = useState(false);
  const [maskedEmail, setMaskedEmail] = useState('');
  const [tokenError, setTokenError] = useState<string | null>(null);

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [completed, setCompleted] = useState(false);

  useEffect(() => {
    let cancelled = false;
    if (!token) {
      setCheckingToken(false);
      setTokenValid(false);
      setTokenError(
        isUr
          ? 'Reset link adhoora hai. Naya 6-digit code ya reset link mangwayein.'
          : 'Missing password reset token. Please request a fresh reset link or 6-digit code.'
      );
      return;
    }

    fetch(`/api/auth/reset-password?token=${encodeURIComponent(token)}`, {
      cache: 'no-store',
    })
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return;
        if (data?.valid) {
          setTokenValid(true);
          setMaskedEmail(data.maskedEmail || '');
        } else {
          setTokenValid(false);
          setTokenError(data?.error || 'This password reset link is invalid or has expired.');
        }
        setCheckingToken(false);
      })
      .catch(() => {
        if (cancelled) return;
        setTokenValid(false);
        setTokenError('Could not verify your reset link. Please check your internet connection.');
        setCheckingToken(false);
      });

    return () => {
      cancelled = true;
    };
  }, [token, isUr]);

  const hasMinLen = newPassword.length >= 8;
  const hasLetterAndDigit = /[A-Za-z]/.test(newPassword) && /\d/.test(newPassword);
  const passwordsMatch = newPassword.length > 0 && newPassword === confirmPassword;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    if (!hasMinLen || !hasLetterAndDigit) {
      setSubmitError(
        isUr
          ? 'Password kam az kam 8 characters ka ho jis mein letter aur number dono shamil hon.'
          : 'Password must be at least 8 characters and include at least one letter and one number.'
      );
      return;
    }
    if (!passwordsMatch) {
      setSubmitError(
        isUr
          ? 'Dono password boxes ek jaise nahi hain.'
          : 'New password and confirmation do not match.'
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token,
          newPassword,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        setSubmitError(data?.error || 'Could not update password. Please request a fresh reset email.');
        setSubmitting(false);
        return;
      }
      setCompleted(true);
    } catch {
      setSubmitError('Network error while saving your new password. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--ink)] font-sans grid grid-cols-1 lg:grid-cols-[1.05fr_0.95fr]">
      <div className="flex flex-col min-h-screen">
        <header className="w-full px-5 sm:px-10 pt-5 pb-2 flex items-center justify-between gap-3">
          <RidoBrandLogo variant="desktop" href="/" />
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="w-9 h-9 rounded-full border border-[var(--line)] bg-[var(--card)] text-[var(--ink)] flex items-center justify-center cursor-pointer transition hover:border-[var(--a)]"
            >
              {isDark ? <Sun className="w-4 h-4 text-[#FFC93C]" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={toggleLang}
              className="flex items-center gap-1.5 h-9 px-3 border border-[var(--line)] rounded-full bg-[var(--card)] text-xs font-semibold text-[var(--ink)] cursor-pointer hover:border-[var(--a)] transition"
            >
              <Globe className="w-3.5 h-3.5 text-[var(--mut)]" />
              <span>{isUr ? 'Roman Urdu' : 'English'}</span>
            </button>
          </div>
        </header>

        <MobilePullToRefresh />
        <OfflineStatusBanner />

        <main className="flex-1 px-4 sm:px-10 py-6 flex flex-col items-center justify-center gap-5">
          {checkingToken ? (
            <div className="w-full max-w-[440px] rido-card p-7 text-center space-y-3">
              <div className="w-10 h-10 mx-auto rounded-full border-2 border-[var(--a)] border-t-transparent animate-spin" />
              <p className="text-sm font-bold text-[var(--ink)]">
                {isUr ? 'Reset link verify ho raha hai...' : 'Verifying your secure reset link...'}
              </p>
            </div>
          ) : completed ? (
            <div className="w-full max-w-[440px] rido-card p-7 text-center space-y-4">
              <div className="w-14 h-14 mx-auto rounded-full bg-[var(--mint)] text-[var(--a)] flex items-center justify-center">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <div className="space-y-1.5">
                <h1 className="font-heading font-extrabold text-2xl text-[var(--ink)]">
                  {isUr ? 'Naya Password Save Ho Gaya!' : 'Password Reset Complete!'}
                </h1>
                <p className="text-sm text-[var(--mut)]">
                  {isUr
                    ? 'Ab aap apne naye password ke sath GoRido mein sign in kar sakte hain.'
                    : 'Your GoRido password has been updated securely. You can sign in right away.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => router.push('/login?reset=success')}
                className="w-full h-12 px-6 rounded-2xl bg-[var(--a)] hover:opacity-95 text-white font-heading font-extrabold text-sm sm:text-base flex items-center justify-center gap-2 cursor-pointer transition"
              >
                <span>{isUr ? 'Sign in Karein' : 'Continue to Sign in'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          ) : !tokenValid ? (
            <div className="w-full max-w-[440px] rido-card p-6 sm:p-7 space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-rose-500/12 text-rose-600 flex items-center justify-center">
                <AlertCircle className="w-6 h-6" />
              </div>
              <div className="space-y-1.5">
                <h1 className="font-heading font-extrabold text-xl text-[var(--ink)]">
                  {isUr ? 'Reset Link Expire Ya Invalid Hai' : 'Reset link expired or already used'}
                </h1>
                <p className="text-sm text-[var(--mut)] leading-relaxed">{tokenError}</p>
              </div>
              <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                <Link
                  href="/forgot-password"
                  className="flex-1 h-11 px-4 rounded-2xl bg-[var(--a)] text-white font-heading font-extrabold text-xs flex items-center justify-center gap-1.5 hover:opacity-95 transition"
                >
                  <span>{isUr ? 'Naya Reset Link Mangwayein' : 'Request New Reset Email'}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
                <Link
                  href="/login"
                  className="h-11 px-4 rounded-2xl border border-[var(--line)] bg-[var(--bg)] font-heading font-bold text-xs text-[var(--ink)] flex items-center justify-center"
                >
                  {isUr ? 'Sign in' : 'Back to Sign in'}
                </Link>
              </div>
            </div>
          ) : (
            <>
              <div className="w-full max-w-[440px] space-y-1.5">
                <Link
                  href="/login"
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--mut)] hover:text-[var(--a)] transition mb-1"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>{isUr ? 'Sign in par wapas' : 'Back to Sign in'}</span>
                </Link>
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--mint)] text-[var(--a)] text-xs font-extrabold">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>{maskedEmail || 'Verified Account'}</span>
                </div>
                <h1 className="font-heading font-extrabold text-2xl sm:text-3xl tracking-tight text-[var(--ink)]">
                  {isUr ? 'Apna Naya Password Set Karein' : 'Set your new password'}
                </h1>
                <p className="text-sm text-[var(--mut)]">
                  {isUr
                    ? 'Kam az kam 8 characters ka strong password rakhein jis mein letter aur number shamil hon.'
                    : 'Choose a strong password with at least 8 characters, including a letter and a number.'}
                </p>
              </div>

              <form
                onSubmit={handleSubmit}
                className="w-full max-w-[440px] rido-card p-5 sm:p-7 flex flex-col gap-4"
              >
                <label className="flex flex-col gap-1.5">
                  <span className="text-xs font-bold text-[var(--ink)]">
                    {isUr ? 'Naya Password' : 'New Password'}
                  </span>
                  <div className="flex h-12 border-[1.5px] border-[var(--line)] bg-[var(--bg)] rounded-2xl overflow-hidden focus-within:border-[var(--a)] transition">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      required
                      autoFocus
                      placeholder={isUr ? 'Naya password likhein' : 'Enter new password'}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className="flex-1 min-w-0 border-0 bg-transparent px-4 text-sm font-semibold text-[var(--ink)] outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="border-l border-[var(--line)] bg-[var(--card)] px-3.5 text-xs font-bold text-[var(--mut)] hover:text-[var(--ink)] cursor-pointer flex items-center gap-1.5 shrink-0"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      <span>{showPassword ? 'Hide' : 'Show'}</span>
                    </button>
                  </div>
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="text-xs font-bold text-[var(--ink)]">
                    {isUr ? 'Password Confirm Karein' : 'Confirm New Password'}
                  </span>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    placeholder={isUr ? 'Dobara naya password likhein' : 'Re-enter new password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="h-12 border-[1.5px] border-[var(--line)] bg-[var(--bg)] rounded-2xl px-4 text-sm font-semibold text-[var(--ink)] outline-none focus:border-[var(--a)] transition"
                  />
                </label>

                <div className="flex flex-wrap gap-2 text-[11px] font-bold">
                  <span
                    className={`px-2.5 py-1 rounded-full border ${
                      hasMinLen
                        ? 'bg-[var(--mint)] border-[var(--a)]/35 text-[var(--a)]'
                        : 'bg-[var(--bg)] border-[var(--line)] text-[var(--mut)]'
                    }`}
                  >
                    {hasMinLen ? '✓' : '•'} 8+ chars
                  </span>
                  <span
                    className={`px-2.5 py-1 rounded-full border ${
                      hasLetterAndDigit
                        ? 'bg-[var(--mint)] border-[var(--a)]/35 text-[var(--a)]'
                        : 'bg-[var(--bg)] border-[var(--line)] text-[var(--mut)]'
                    }`}
                  >
                    {hasLetterAndDigit ? '✓' : '•'} Letter + Number
                  </span>
                  <span
                    className={`px-2.5 py-1 rounded-full border ${
                      passwordsMatch
                        ? 'bg-[var(--mint)] border-[var(--a)]/35 text-[var(--a)]'
                        : 'bg-[var(--bg)] border-[var(--line)] text-[var(--mut)]'
                    }`}
                  >
                    {passwordsMatch ? '✓' : '•'} {isUr ? 'Match' : 'Passwords match'}
                  </span>
                </div>

                {submitError && (
                  <div className="p-3 rounded-2xl bg-rose-500/10 border border-rose-500/25 text-rose-600 dark:text-rose-300 text-xs font-semibold flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{submitError}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full h-12 px-6 rounded-2xl bg-[var(--a)] hover:opacity-95 disabled:opacity-60 text-white font-heading font-extrabold text-sm sm:text-base flex items-center justify-center gap-2 transition cursor-pointer shadow-sm"
                >
                  <KeyRound className="w-4 h-4" />
                  <span>
                    {submitting
                      ? isUr
                        ? 'Save ho raha hai...'
                        : 'Saving new password...'
                      : isUr
                      ? 'Naya Password Save Karein'
                      : 'Save New Password'}
                  </span>
                </button>
              </form>
            </>
          )}
        </main>
      </div>

      <aside className="hidden lg:flex relative overflow-hidden rido-hero-gradient text-white p-12 flex-col justify-between">
        <div className="max-w-md space-y-3 relative z-10">
          <span className="inline-block px-3 py-1 rounded-full bg-white/15 text-[#FFC93C] text-xs font-heading font-extrabold">
            Encrypted Recovery
          </span>
          <h2 className="font-heading font-extrabold text-4xl leading-[1.12] tracking-tight">
            Instant, zero-hassle password recovery.
          </h2>
          <p className="text-white/80 text-sm leading-relaxed">
            Your new password is protected with 120,000-round PBKDF2-SHA256 hashing and all previous recovery links are invalidated automatically.
          </p>
        </div>

        <div className="relative z-10 my-auto py-6 flex items-center justify-center">
          <img
            src="/vehicles/sedan-red-3q.webp"
            alt="GoRido Sedan"
            className="w-[84%] max-w-[440px] object-contain drop-shadow-[0_28px_40px_rgba(0,0,0,0.45)]"
          />
        </div>

        <CitySkylineSilhouette
          city="Karachi"
          className="absolute inset-x-0 bottom-0 w-full h-44 text-white/10 pointer-events-none"
        />
      </aside>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[var(--bg)]" />}>
      <ResetPasswordContent />
    </Suspense>
  );
}

