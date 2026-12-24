'use client';

import React, { useState, useEffect, useRef, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Mail,
  KeyRound,
  Eye,
  EyeOff,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ShieldCheck,
  RefreshCw,
  AlertCircle,
  Moon,
  Sun,
  Globe,
  HelpCircle,
} from 'lucide-react';
import { RidoBrandLogo } from '@/components/RidoBrandLogo';
import { CitySkylineSilhouette } from '@/components/ui/VehicleShowcaseVisual';
import { useUiPreferences } from '@/app/context/UiPreferencesContext';
import { useCountry } from '@/app/context/CountryContext';
import { MobilePullToRefresh } from '@/components/MobilePullToRefresh';
import { OfflineStatusBanner } from '@/components/OfflineStatusBanner';

type FlowStep = 'REQUEST' | 'VERIFY_CODE' | 'NO_EMAIL_LINKED' | 'SUCCESS';

function ForgotPasswordContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialId = searchParams.get('id') || '';

  const { isDark, toggleTheme, lang: uiLang, toggleLang } = useUiPreferences();
  const { country, ipCountry, detectedCity } = useCountry();
  const regionLabel = detectedCity || ipCountry?.name || country?.name || 'Pakistan';

  const [step, setStep] = useState<FlowStep>('REQUEST');
  const [identifier, setIdentifier] = useState(initialId);
  const [maskedEmail, setMaskedEmail] = useState('');
  const [matchedBy, setMatchedBy] = useState<'email' | 'phone'>('email');
  const [noEmailMaskedPhone, setNoEmailMaskedPhone] = useState('');

  // 6-digit OTP state
  const [digits, setDigits] = useState<string[]>(['', '', '', '', '', '']);
  const digitRefs = useRef<Array<HTMLInputElement | null>>([]);

  // New password state
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [cooldown, setCooldown] = useState(0);
  const [resendCount, setResendCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoBanner, setInfoBanner] = useState<string | null>(null);

  const isUr = uiLang === 'ur';

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const codeValue = digits.join('');
  const hasMinLen = newPassword.length >= 8;
  const hasLetterAndDigit = /[A-Za-z]/.test(newPassword) && /\d/.test(newPassword);
  const passwordsMatch = newPassword.length > 0 && newPassword === confirmPassword;

  const requestResetEmail = async (e?: React.FormEvent, isResend = false) => {
    if (e) e.preventDefault();
    setError(null);
    setInfoBanner(null);

    const clean = identifier.trim();
    if (!clean) {
      setError(
        isUr
          ? 'Apna registered email ya phone number darj karein.'
          : 'Please enter your registered email address or phone number.'
      );
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: clean }),
      });
      const data = await res.json().catch(() => null);

      if (!res.ok || !data?.success) {
        if (data?.code === 'NO_EMAIL_ON_ACCOUNT') {
          setNoEmailMaskedPhone(data?.maskedPhone || clean);
          setStep('NO_EMAIL_LINKED');
          setLoading(false);
          return;
        }
        setError(
          data?.error ||
            (isUr
              ? 'Abhi reset email send nahi ho saki. Dobara koshish karein.'
              : 'Could not send reset email right now. Please try again.')
        );
        setLoading(false);
        return;
      }

      setMaskedEmail(data.maskedEmail || clean);
      setMatchedBy(data.matchedBy === 'phone' ? 'phone' : 'email');
      setCooldown(Number(data.resendCooldownSeconds) || 45);
      if (isResend) {
        setResendCount((prev) => prev + 1);
      }
      setDigits(['', '', '', '', '', '']);
      setInfoBanner(
        data.message ||
          (isUr
            ? '6-digit verification code aap ke Primary Inbox mein bhej diya gaya hai.'
            : 'We sent a 6-digit verification code and reset link to your inbox.')
      );
      setStep('VERIFY_CODE');
      setTimeout(() => digitRefs.current[0]?.focus(), 100);
    } catch {
      setError(
        isUr
          ? 'Internet connection check karein aur dobara try karein.'
          : 'Network error. Please check your internet connection and try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleDigitChange = (index: number, raw: string) => {
    const onlyNums = raw.replace(/\D/g, '');
    if (!onlyNums) {
      const next = [...digits];
      next[index] = '';
      setDigits(next);
      return;
    }

    // Handle multi-character paste or autofill into a single box
    if (onlyNums.length > 1) {
      const sliced = onlyNums.slice(0, 6).split('');
      const next = ['', '', '', '', '', ''];
      sliced.forEach((ch, idx) => {
        next[idx] = ch;
      });
      setDigits(next);
      const focusIdx = Math.min(5, sliced.length);
      digitRefs.current[focusIdx]?.focus();
      return;
    }

    const next = [...digits];
    next[index] = onlyNums[0];
    setDigits(next);
    if (index < 5) {
      digitRefs.current[index + 1]?.focus();
    }
  };

  const handleDigitKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !digits[index] && index > 0) {
      digitRefs.current[index - 1]?.focus();
    }
  };

  const handleDigitPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (!pasted) return;
    e.preventDefault();
    const next = ['', '', '', '', '', ''];
    pasted.split('').forEach((ch, idx) => {
      next[idx] = ch;
    });
    setDigits(next);
    digitRefs.current[Math.min(5, pasted.length - 1)]?.focus();
  };

  const handleVerifyAndReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (codeValue.length !== 6) {
      setError(
        isUr
          ? 'Email mein bheja gaya mukammal 6-digit code likhein.'
          : 'Please enter the complete 6-digit code from your email.'
      );
      return;
    }
    if (!hasMinLen || !hasLetterAndDigit) {
      setError(
        isUr
          ? 'Password kam az kam 8 characters ka ho jis mein letter aur number dono shamil hon.'
          : 'Password must be at least 8 characters and include both a letter and a number.'
      );
      return;
    }
    if (!passwordsMatch) {
      setError(
        isUr
          ? 'Dono password boxes ek jaise nahi hain.'
          : 'New password and confirmation do not match.'
      );
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identifier: identifier.trim(),
          code: codeValue,
          newPassword,
        }),
      });
      const data = await res.json().catch(() => null);

      if (!res.ok || !data?.success) {
        setError(
          data?.error ||
            (isUr
              ? 'Code verify nahi ho saka. Dobara check karein.'
              : 'Could not verify code. Please double-check and try again.')
        );
        setLoading(false);
        return;
      }

      setStep('SUCCESS');
    } catch {
      setError(
        isUr
          ? 'Network error. Dobara koshish karein.'
          : 'Network error while updating password. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--ink)] font-sans grid grid-cols-1 lg:grid-cols-[1.05fr_0.95fr]">
      {/* Left Pane: App-Grade Interactive Recovery Card */}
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
          <div className="w-full max-w-[460px]">
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--mut)] hover:text-[var(--a)] transition mb-3"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{isUr ? 'Sign in par wapas jayein' : 'Back to Sign in'}</span>
            </Link>

            {step === 'REQUEST' && (
              <div className="space-y-1.5">
                <h1 className="font-heading font-extrabold text-2xl sm:text-3xl tracking-tight text-[var(--ink)]">
                  {isUr ? 'Password reset karein' : 'Forgot your password?'}
                </h1>
                <p className="text-sm text-[var(--mut)] leading-relaxed">
                  {isUr
                    ? 'Apna registered email ya phone number likhein. Hum foran aap ke Primary Inbox mein 6-digit code aur 1-tap reset button bhej dein ge.'
                    : 'Enter your registered email or phone number. We will send an instant 6-digit code and a one-tap reset button straight to your inbox.'}
                </p>
              </div>
            )}

            {step === 'VERIFY_CODE' && (
              <div className="space-y-1.5">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--mint)] text-[var(--a)] text-xs font-extrabold">
                  <Mail className="w-3.5 h-3.5" />
                  <span>{isUr ? 'Inbox Check Karein' : 'Check Your Inbox'}</span>
                </div>
                <h1 className="font-heading font-extrabold text-2xl sm:text-3xl tracking-tight text-[var(--ink)]">
                  {isUr ? '6-Digit Code lagayein' : 'Enter your 6-digit code'}
                </h1>
                <p className="text-sm text-[var(--mut)] leading-relaxed">
                  {matchedBy === 'phone'
                    ? isUr
                      ? `Aap ke phone number se linked email (${maskedEmail}) par 6-digit code aur reset link bhej diya gaya hai.`
                      : `We sent a 6-digit code and reset button to your account's registered email (${maskedEmail}).`
                    : isUr
                    ? `Hum ne ${maskedEmail} par 6-digit code aur direct reset link bhej diya hai.`
                    : `We sent a 6-digit verification code and direct reset button to ${maskedEmail}.`}
                </p>
              </div>
            )}
          </div>

          {/* STEP 1: REQUEST EMAIL */}
          {step === 'REQUEST' && (
            <form
              onSubmit={requestResetEmail}
              className="w-full max-w-[460px] rido-card p-5 sm:p-7 flex flex-col gap-4"
            >
              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-bold text-[var(--ink)]">
                  {isUr ? 'Email address ya Phone number' : 'Email address or Phone number'}
                </span>
                <div className="relative flex items-center">
                  <Mail className="w-4 h-4 text-[var(--mut)] absolute left-4 pointer-events-none" />
                  <input
                    suppressHydrationWarning
                    type="text"
                    required
                    autoFocus
                    autoComplete="username"
                    placeholder="name@example.com or 0300 1234567"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    className="w-full h-12 pl-11 pr-4 border-[1.5px] border-[var(--line)] bg-[var(--bg)] rounded-2xl text-sm font-semibold text-[var(--ink)] outline-none focus:border-[var(--a)] transition"
                  />
                </div>
              </label>

              {error && (
                <div className="p-3 rounded-2xl bg-rose-500/10 border border-rose-500/25 text-rose-600 dark:text-rose-300 text-xs font-semibold flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full h-12 px-6 rounded-2xl bg-[var(--a)] hover:opacity-95 disabled:opacity-60 text-white font-heading font-extrabold text-sm sm:text-base flex items-center justify-center gap-2 transition cursor-pointer shadow-sm"
              >
                <span>
                  {loading
                    ? isUr
                      ? 'Email bheji ja rahi hai...'
                      : 'Sending reset email...'
                    : isUr
                    ? '6-Digit Code & Link Bhejein'
                    : 'Send Reset Code & Link'}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <div className="pt-2 border-t border-[var(--line)] flex items-center justify-between text-xs text-[var(--mut)]">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-[var(--a)]" />
                  <span>{isUr ? '15 min tak valid · Direct Inbox delivery' : 'Valid for 15 minutes · Direct inbox delivery'}</span>
                </span>
              </div>
            </form>
          )}

          {/* STEP 2: ENTER 6-DIGIT CODE + NEW PASSWORD ON SAME SCREEN */}
          {step === 'VERIFY_CODE' && (
            <form
              onSubmit={handleVerifyAndReset}
              className="w-full max-w-[460px] rido-card p-5 sm:p-7 flex flex-col gap-4"
            >
              {infoBanner && (
                <div className="p-3 rounded-2xl bg-[var(--mint)] border border-[var(--a)]/25 text-[var(--ink)] text-xs font-semibold flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[var(--a)] shrink-0 mt-0.5" />
                  <span>{infoBanner}</span>
                </div>
              )}

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[var(--ink)]">
                    {isUr ? '6-Digit Verification Code' : '6-Digit Verification Code'}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setStep('REQUEST');
                      setError(null);
                      setInfoBanner(null);
                    }}
                    className="text-xs font-bold text-[var(--a)] hover:underline cursor-pointer"
                  >
                    {isUr ? 'Email tabdeel karein' : 'Change email / phone'}
                  </button>
                </div>

                <div className="grid grid-cols-6 gap-2 sm:gap-2.5">
                  {digits.map((d, idx) => (
                    <input
                      key={idx}
                      ref={(el) => {
                        digitRefs.current[idx] = el;
                      }}
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      maxLength={6}
                      value={d}
                      onChange={(e) => handleDigitChange(idx, e.target.value)}
                      onKeyDown={(e) => handleDigitKeyDown(idx, e)}
                      onPaste={handleDigitPaste}
                      aria-label={`Digit ${idx + 1}`}
                      className="h-12 sm:h-14 rounded-2xl border-[1.5px] border-[var(--line)] bg-[var(--bg)] text-center font-heading font-extrabold text-lg sm:text-xl text-[var(--ink)] outline-none focus:border-[var(--a)] transition"
                    />
                  ))}
                </div>

                {/* Brand-Grade Inbox / Spam & Junk Helper Note */}
                <p className="text-[11.5px] leading-relaxed text-[var(--mut)] pt-1">
                  {isUr ? (
                    <>
                      Inbox mein email nazar na aaye to apna <strong className="text-[var(--ink)]">Spam</strong> ya <strong className="text-[var(--ink)]">Junk</strong> folder bhi check kar lein (<span className="font-semibold text-[var(--ink)]">support@gorido.co</span> se code bheja gaya hai).
                    </>
                  ) : (
                    <>
                      Can&apos;t find the code in your Primary Inbox? Please check your <strong className="text-[var(--ink)]">Spam</strong> or <strong className="text-[var(--ink)]">Junk</strong> mail folder for an email from <span className="font-semibold text-[var(--ink)]">support@gorido.co</span>.
                    </>
                  )}
                </p>
              </div>

              {/* New Password */}
              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-bold text-[var(--ink)]">
                  {isUr ? 'Naya Password rakhein' : 'New Password'}
                </span>
                <div className="flex h-12 border-[1.5px] border-[var(--line)] bg-[var(--bg)] rounded-2xl overflow-hidden focus-within:border-[var(--a)] transition">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    placeholder={isUr ? 'Kam az kam 8 characters' : 'At least 8 characters'}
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

              {/* Confirm Password */}
              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-bold text-[var(--ink)]">
                  {isUr ? 'Naya Password dobara likhein' : 'Confirm New Password'}
                </span>
                <input
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  required
                  placeholder={isUr ? 'Password confirm karein' : 'Re-enter new password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="h-12 border-[1.5px] border-[var(--line)] bg-[var(--bg)] rounded-2xl px-4 text-sm font-semibold text-[var(--ink)] outline-none focus:border-[var(--a)] transition"
                />
              </label>

              {/* Live Password Rules Pill Checklist */}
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

              {error && (
                <div className="p-3 rounded-2xl bg-rose-500/10 border border-rose-500/25 text-rose-600 dark:text-rose-300 text-xs font-semibold flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full h-12 px-6 rounded-2xl bg-[var(--a)] hover:opacity-95 disabled:opacity-60 text-white font-heading font-extrabold text-sm sm:text-base flex items-center justify-center gap-2 transition cursor-pointer shadow-sm"
              >
                <KeyRound className="w-4 h-4" />
                <span>
                  {loading
                    ? isUr
                      ? 'Password save ho raha hai...'
                      : 'Updating password...'
                    : isUr
                    ? 'Password Update Karein'
                    : 'Update Password'}
                </span>
              </button>

              <div className="pt-3 border-t border-[var(--line)] space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="text-[var(--mut)] font-medium">
                    {cooldown > 0
                      ? isUr
                        ? 'Code abhi tak nahi mila?'
                        : "Didn't receive the email yet?"
                      : isUr
                      ? 'Naya code mangwana chahte hain?'
                      : 'Still waiting for your verification code?'}
                  </span>

                  {cooldown > 0 ? (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--bg)] border border-[var(--line)] font-bold text-[var(--mut)]">
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>
                        {isUr ? `Resend available in ${cooldown}s` : `Resend available in ${cooldown}s`}
                      </span>
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => void requestResetEmail(undefined, true)}
                      className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl bg-[var(--mint)] border border-[var(--a)]/30 font-heading font-extrabold text-xs text-[var(--a)] hover:bg-[var(--a)] hover:text-white transition cursor-pointer disabled:opacity-60"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                      <span>{isUr ? 'Resend Code' : 'Resend Code'}</span>
                    </button>
                  )}
                </div>

                {(cooldown === 0 || resendCount > 0) && (
                  <div className="p-2.5 rounded-xl bg-[var(--bg)] border border-[var(--line)] text-[11.5px] leading-relaxed text-[var(--mut)]">
                    {resendCount > 0 ? (
                      isUr ? (
                        <>
                          <strong className="text-[var(--a)]">✓ Naya code bhej diya gaya hai!</strong> Agar Inbox mein foran na dikhe to baraye meharbani <strong className="text-[var(--ink)]">Spam / Junk mail</strong> check karein aur usay <em>&ldquo;Not spam&rdquo;</em> mark kar dein.
                        </>
                      ) : (
                        <>
                          <strong className="text-[var(--a)]">✓ Fresh code sent!</strong> Please check your <strong className="text-[var(--ink)]">Spam &amp; Junk mail</strong> folder as well and mark the message as <em>&ldquo;Not spam&rdquo;</em> so future GoRido emails arrive directly in your inbox.
                        </>
                      )
                    ) : isUr ? (
                      <>
                        Tip: Resend karne se pehle ek bar <strong className="text-[var(--ink)]">Spam</strong> ya <strong className="text-[var(--ink)]">Junk mail</strong> zaroor dekh lein — kabhi kabhi pehli email wahan pahonch jati hai.
                      </>
                    ) : (
                      <>
                        Tip: Before resending, check your <strong className="text-[var(--ink)]">Spam</strong> or <strong className="text-[var(--ink)]">Junk mail</strong> folder — first-time verification emails can occasionally filter there.
                      </>
                    )}
                  </div>
                )}
              </div>
            </form>
          )}

          {/* PHONE ACCOUNT WITH NO EMAIL LINKED YET */}
          {step === 'NO_EMAIL_LINKED' && (
            <div className="w-full max-w-[460px] rido-card p-6 sm:p-7 space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                <HelpCircle className="w-6 h-6" />
              </div>
              <div className="space-y-1.5">
                <h2 className="font-heading font-extrabold text-xl text-[var(--ink)]">
                  {isUr
                    ? 'Is phone number ke sath email linked nahi hai'
                    : 'No email linked to this phone number yet'}
                </h2>
                <p className="text-sm text-[var(--mut)] leading-relaxed">
                  {isUr
                    ? `Account (${noEmailMaskedPhone}) par abhi koi email address save nahi hai. Agar aap ne kisi doosre email se account banaya tha to woh email try karein, ya GoRido Support team se 1-tap mein apna password reset karwayein.`
                    : `Your account (${noEmailMaskedPhone}) does not have an email address saved yet. You can try entering an email address, or request quick verification from GoRido Support.`}
                </p>
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setStep('REQUEST');
                    setError(null);
                  }}
                  className="flex-1 h-11 px-4 rounded-2xl border border-[var(--line)] bg-[var(--bg)] font-heading font-bold text-xs text-[var(--ink)] hover:border-[var(--a)] cursor-pointer transition"
                >
                  {isUr ? 'Doosra Email Try Karein' : 'Try an Email Address'}
                </button>
                <Link
                  href="/report?issue=password_recovery"
                  className="flex-1 h-11 px-4 rounded-2xl bg-[var(--a)] text-white font-heading font-extrabold text-xs flex items-center justify-center gap-1.5 hover:opacity-95 transition"
                >
                  <span>{isUr ? 'Support se Reset Karwayein' : 'Contact Support Team'}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          )}

          {/* STEP 3: SUCCESS */}
          {step === 'SUCCESS' && (
            <div className="w-full max-w-[460px] rido-card p-6 sm:p-8 text-center space-y-4">
              <div className="w-14 h-14 mx-auto rounded-full bg-[var(--mint)] text-[var(--a)] flex items-center justify-center">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <div className="space-y-1.5">
                <h2 className="font-heading font-extrabold text-2xl text-[var(--ink)]">
                  {isUr ? 'Password update ho gaya!' : 'Password updated!'}
                </h2>
                <p className="text-sm text-[var(--mut)]">
                  {isUr
                    ? 'Aap ka naya password save ho chuka hai. Ab aap apne account mein sign in kar sakte hain.'
                    : 'Your new password is active. You can now sign in to your GoRido account.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => router.push('/login?reset=success')}
                className="w-full h-12 px-6 rounded-2xl bg-[var(--a)] hover:opacity-95 text-white font-heading font-extrabold text-sm sm:text-base flex items-center justify-center gap-2 cursor-pointer transition"
              >
                <span>{isUr ? 'Naye Password se Sign in Karein' : 'Sign in with New Password'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </main>
      </div>

      {/* Right Pane: Deep Emerald Stage (Desktop) */}
      <aside className="hidden lg:flex relative overflow-hidden rido-hero-gradient text-white p-12 flex-col justify-between">
        <div className="max-w-md space-y-3 relative z-10">
          <span className="inline-block px-3 py-1 rounded-full bg-white/15 text-[#FFC93C] text-xs font-heading font-extrabold">
            GoRido Account Security
          </span>
          <h2 className="font-heading font-extrabold text-4xl leading-[1.12] tracking-tight">
            Back into your account in under 30 seconds across {regionLabel}.
          </h2>
          <p className="text-white/80 text-sm leading-relaxed">
            Every recovery email is cryptographically signed from our official @gorido.co security server so it lands straight in your Primary Inbox — enter the 6-digit code here or tap the button inside your email.
          </p>
        </div>

        <div className="relative z-10 my-auto py-6 flex items-center justify-center">
          <img
            src="/vehicles/sedan-red-3q.webp"
            alt="GoRido Security"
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

export default function ForgotPasswordPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[var(--bg)]" />}>
      <ForgotPasswordContent />
    </Suspense>
  );
}

