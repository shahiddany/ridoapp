'use client';

import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Globe,
  Eye,
  EyeOff,
  ArrowRight,
  Car,
  Users,
  Bus,
  Package,
  Navigation,
  User,
  Zap,
  Moon,
  Sun,
} from 'lucide-react';
import { RidoBrandLogo } from '@/components/RidoBrandLogo';
import { CitySkylineSilhouette } from '@/components/ui/VehicleShowcaseVisual';
import { useUiPreferences } from '@/app/context/UiPreferencesContext';
import { useCountry } from '@/app/context/CountryContext';
import { getUserDashboardPath, setActiveUser, RegisteredUser } from '@/data/userAuth';
import { executePendingWishlistIfAny, syncWishlistFromServer } from '@/data/wishlist';
import { MobilePullToRefresh } from '@/components/MobilePullToRefresh';
import { OfflineStatusBanner } from '@/components/OfflineStatusBanner';
import { useAuthConnectivity, AuthBottomFeedback } from '@/components/AuthConnectivityGate';

type SupportedLang = 'en' | 'ur' | 'ar' | 'de';

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const returnUrl =
    searchParams.get('returnUrl') || searchParams.get('redirect') || searchParams.get('from');
  const resetSuccess = searchParams.get('reset') === 'success';

  const { isDark, toggleTheme, lang: uiLang, toggleLang } = useUiPreferences();
  const { country, ipCountry, detectedCity } = useCountry();
  const regionLabel = detectedCity || ipCountry?.name || country?.name || 'Pakistan';
  const countryLabel = ipCountry?.name || country?.name || 'Pakistan';
  const [lang, setLang] = useState<SupportedLang>(uiLang === 'ur' ? 'ur' : 'en');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const { isConnected, justRestored, checkingConnection, markNetworkFailure, recheckNow } =
    useAuthConnectivity();

  useEffect(() => {
    if (justRestored) setError(null);
  }, [justRestored]);

  const T: Record<string, Record<SupportedLang, string>> = {
    signIn: { en: 'Sign in', ur: 'سائن اِن', ar: 'تسجيل الدخول', de: 'Anmelden' },
    idField: {
      en: 'Phone number or email',
      ur: 'فون نمبر یا ای میل',
      ar: 'رقم الهاتف أو البريد الإلكتروني',
      de: 'Telefonnummer oder E-Mail',
    },
    password: { en: 'Password', ur: 'پاس ورڈ', ar: 'كلمة المرور', de: 'Passwort' },
    forgot: {
      en: 'Forgot password?',
      ur: 'پاس ورڈ بھول گئے؟',
      ar: 'نسيت كلمة المرور؟',
      de: 'Passwort vergessen?',
    },
  };

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!isConnected || (typeof navigator !== 'undefined' && !navigator.onLine)) {
      markNetworkFailure();
      return;
    }

    const cleanId = identifier.trim();
    if (!cleanId) {
      setError('Please enter your phone number or email.');
      return;
    }

    setLoading(true);
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 12000);

    try {
      const apiRes = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: cleanId, password }),
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      const data = await apiRes.json().catch(() => null);

      if (data && data.success && data.user) {
        const loggedUser: RegisteredUser = data.user;
        setActiveUser(loggedUser);

        try {
          const raw = localStorage.getItem('safarpk_registered_users');
          const users: RegisteredUser[] = raw ? JSON.parse(raw) : [];
          const idx = users.findIndex(
            (u) => u.id === loggedUser.id || u.phone === loggedUser.phone
          );
          if (idx >= 0) users[idx] = loggedUser;
          else users.push(loggedUser);
          localStorage.setItem('safarpk_registered_users', JSON.stringify(users));
        } catch { }

        if (typeof window !== 'undefined') {
          window.dispatchEvent(
            new CustomEvent('safarpk_auth_state_changed', { detail: loggedUser })
          );
        }
        await syncWishlistFromServer().catch(() => { });

        setLoading(false);

        const pending = executePendingWishlistIfAny();
        const dest = pending.executed
          ? pending.returnUrl || '/saved'
          : returnUrl || getUserDashboardPath(loggedUser);
        router.push(dest);
        return;
      }

      setError(data?.error || 'Invalid phone/email or password. Please verify your credentials.');
      setLoading(false);
    } catch (apiErr) {
      clearTimeout(timeoutId);
      console.warn('Neon DB login API call error:', apiErr);
      markNetworkFailure();
      setLoading(false);
    }
  };

  const quickSwitch = async (demoId: string) => {
    setError('');
    setLoading(true);
    try {
      const apiRes = await fetch('/api/auth/login', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: demoId, password: 'password123' }),
      });
      const data = await apiRes.json().catch(() => null);
      if (apiRes.ok && data?.success && data?.user) {
        setActiveUser(data.user);
        const pending = executePendingWishlistIfAny();
        const dest = pending.executed
          ? pending.returnUrl || '/saved'
          : returnUrl || getUserDashboardPath(data.user);
        window.location.assign(dest);
        return;
      }
      setError(data?.error || `Could not sign in to ${demoId}.`);
    } catch {
      setError('Network error connecting to authentication server.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--ink)] font-sans grid grid-cols-1 lg:grid-cols-[1.05fr_0.95fr]">
      {/* Left Pane: Form */}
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
              {isDark ? <Sun className="w-4 h-4 text-[#FFB020]" /> : <Moon className="w-4 h-4" />}
            </button>

            <label className="flex items-center gap-1.5 h-9 px-3 border border-[var(--line)] rounded-full bg-[var(--card)] text-xs font-semibold cursor-pointer">
              <Globe className="w-3.5 h-3.5 text-[var(--mut)]" />
              <select suppressHydrationWarning
                aria-label="Language"
                value={lang}
                onChange={(e) => {
                  const next = e.target.value as SupportedLang;
                  setLang(next);
                  if ((next === 'ur' && uiLang !== 'ur') || (next === 'en' && uiLang !== 'en')) {
                    toggleLang();
                  }
                }}
                className="border-0 outline-none bg-transparent font-semibold text-[var(--ink)] cursor-pointer [&>option]:text-slate-900"
              >
                <option value="en">English</option>
                <option value="ur">اردو / Roman</option>
                <option value="ar">العربية</option>
                <option value="de">Deutsch</option>
              </select>
            </label>
          </div>
        </header>
        <MobilePullToRefresh />
        <OfflineStatusBanner />

        <main className="flex-1 px-4 sm:px-10 py-6 flex flex-col items-center justify-center gap-5">
          <div className="w-full max-w-[440px] space-y-1.5">
            <div className="flex items-baseline justify-between gap-2">
              <h1 className="font-heading font-extrabold text-2xl sm:text-3xl tracking-tight text-[var(--ink)]">
                Welcome back
              </h1>
              <span dir="rtl" className="text-lg font-bold text-[var(--a)]">
                خوش آمدید
              </span>
            </div>
            <p className="text-sm text-[var(--mut)]">
              Sign in with your phone number or email to book, chat, and manage trips.
            </p>
          </div>

          <form suppressHydrationWarning
            onSubmit={handleSignIn}
            className="w-full max-w-[440px] rido-card p-5 sm:p-7 flex flex-col gap-4"
          >
            {/* Segmented Switcher */}
            <div className="rido-seg grid grid-cols-2 text-sm font-heading font-bold">
              <span className="py-2.5 rounded-xl rido-seg-active text-center">Sign in</span>
              <Link
                href={
                  returnUrl
                    ? `/register?returnUrl=${encodeURIComponent(returnUrl)}`
                    : '/register'
                }
                className="py-2.5 rounded-xl text-[var(--mut)] hover:text-[var(--ink)] text-center transition"
              >
                Register
              </Link>
            </div>

            {resetSuccess && (
              <div className="p-3 rounded-2xl bg-[var(--mint)] border border-[var(--a)]/30 text-[var(--ink)] text-xs font-bold">
                ✓ Your password has been updated! Sign in with your new password below.
              </div>
            )}

            {/* Identifier */}
            <label className="flex flex-col gap-1.5">
              <div className="flex justify-between items-baseline text-xs font-bold text-[var(--ink)]">
                <span>{T.idField.en}</span>
                {lang !== 'en' && (
                  <span className="font-normal text-[var(--mut)]">{T.idField[lang]}</span>
                )}
              </div>
              <input suppressHydrationWarning
                type="text"
                autoComplete="username"
                required
                placeholder="0300 1234567 or email@domain.com"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                className="h-12 border-[1.5px] border-[var(--line)] bg-[var(--bg)] rounded-2xl px-4 text-sm font-semibold text-[var(--ink)] outline-none focus:border-[var(--a)] transition"
              />
            </label>

            {/* Password */}
            <label className="flex flex-col gap-1.5">
              <div className="flex justify-between items-baseline text-xs font-bold text-[var(--ink)]">
                <span>{T.password.en}</span>
                {lang !== 'en' && (
                  <span className="font-normal text-[var(--mut)]">{T.password[lang]}</span>
                )}
              </div>
              <div className="flex h-12 border-[1.5px] border-[var(--line)] bg-[var(--bg)] rounded-2xl overflow-hidden focus-within:border-[var(--a)] transition">
                <input suppressHydrationWarning
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  placeholder="Enter password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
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

            <div className="flex justify-between items-center -mt-1">
              <Link
                href="/demo-accounts"
                className="text-xs font-semibold text-[var(--mut)] hover:text-[var(--a)]"
              >
                Demo portals
              </Link>
              <Link
                href={
                  identifier.trim()
                    ? `/forgot-password?id=${encodeURIComponent(identifier.trim())}`
                    : '/forgot-password'
                }
                className="text-xs font-bold text-[var(--a)] hover:underline"
              >
                {T.forgot.en}
              </Link>
            </div>

            <AuthBottomFeedback
              error={error}
              isConnected={isConnected}
              justRestored={justRestored}
              checkingConnection={checkingConnection}
              onRetryConnection={recheckNow}
            >
              <button
                type="submit"
                disabled={loading}
                className="w-full h-12 px-6 rounded-2xl bg-[var(--g)] hover:opacity-95 disabled:opacity-60 text-white font-heading font-extrabold text-sm sm:text-base flex items-center justify-center gap-2 transition cursor-pointer shadow-sm"
              >
                <span>{loading ? 'Signing in...' : T.signIn.en}</span>
                {lang !== 'en' && !loading && (
                  <span className="font-normal opacity-90">· {T.signIn[lang]}</span>
                )}
                <ArrowRight className="w-4 h-4 sm:w-5 sm:h-5" />
              </button>
            </AuthBottomFeedback>
          </form>

          {/* Local Dev Quick Switcher */}
          {process.env.NODE_ENV !== 'production' && isConnected && (
            <section className="w-full max-w-[440px] rounded-[24px] border border-dashed border-[var(--line)] bg-[var(--card)]/85 p-4 space-y-2.5">
              <div className="flex items-center gap-1.5 text-[11px] font-extrabold tracking-wider text-[var(--mut)] uppercase">
                <Zap className="w-3.5 h-3.5 text-[#FFB020] fill-[#FFB020] shrink-0" />
                <span>Quick Testing Accounts · All Portals</span>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs font-bold text-[var(--ink)]">
                <button
                  type="button"
                  onClick={() => quickSwitch('salman@salmanrentals.pk')}
                  className="flex items-center gap-2 p-2.5 rounded-2xl border border-[var(--line)] bg-[var(--bg)] hover:border-[var(--a)] text-left cursor-pointer transition min-w-0"
                >
                  <span className="w-7 h-7 rounded-lg bg-[var(--mint)] text-[var(--a)] flex items-center justify-center shrink-0">
                    <Car className="w-3.5 h-3.5" />
                  </span>
                  <span className="truncate">Salman (Car Owner)</span>
                </button>

                <button
                  type="button"
                  onClick={() => quickSwitch('tariq.driver@safarpk.com')}
                  className="flex items-center gap-2 p-2.5 rounded-2xl border border-[var(--line)] bg-[var(--bg)] hover:border-[var(--a)] text-left cursor-pointer transition min-w-0"
                >
                  <span className="w-7 h-7 rounded-lg bg-[var(--mint)] text-[var(--a)] flex items-center justify-center shrink-0">
                    <Users className="w-3.5 h-3.5" />
                  </span>
                  <span className="truncate">Tariq (Driver)</span>
                </button>

                <button
                  type="button"
                  onClick={() => quickSwitch('subhan.shuttles@safarpk.com')}
                  className="flex items-center gap-2 p-2.5 rounded-2xl border border-[var(--line)] bg-[var(--bg)] hover:border-[var(--a)] text-left cursor-pointer transition min-w-0"
                >
                  <span className="w-7 h-7 rounded-lg bg-[var(--mint)] text-[var(--a)] flex items-center justify-center shrink-0">
                    <Bus className="w-3.5 h-3.5" />
                  </span>
                  <span className="truncate">Subhan (Pick & Drop)</span>
                </button>

                <button
                  type="button"
                  onClick={() => quickSwitch('almakkah.cargo@safarpk.com')}
                  className="flex items-center gap-2 p-2.5 rounded-2xl border border-[var(--line)] bg-[var(--bg)] hover:border-[var(--a)] text-left cursor-pointer transition min-w-0"
                >
                  <span className="w-7 h-7 rounded-lg bg-[var(--mint)] text-[var(--a)] flex items-center justify-center shrink-0">
                    <Package className="w-3.5 h-3.5" />
                  </span>
                  <span className="truncate">Al-Makkah (Movers)</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => quickSwitch('farhan.intercity@safarpk.com')}
                className="w-full flex items-center gap-2.5 p-2.5 rounded-2xl border border-[var(--line)] bg-[var(--mint)] text-[var(--gd)] text-xs font-bold text-left cursor-pointer transition"
              >
                <span className="w-7 h-7 rounded-lg bg-[var(--card)] text-[var(--a)] flex items-center justify-center shrink-0">
                  <Navigation className="w-3.5 h-3.5" />
                </span>
                <span>Farhan (City to City)</span>
              </button>

              <div className="grid grid-cols-2 gap-2 text-xs font-bold pt-0.5">
                <button
                  type="button"
                  onClick={() => quickSwitch('admin@safarpk.com')}
                  className="h-11 rounded-2xl bg-[#17324A] hover:opacity-95 text-white flex items-center justify-center gap-1.5 transition cursor-pointer"
                >
                  <Zap className="w-3.5 h-3.5 text-[#FFB020] fill-[#FFB020]" />
                  <span>Command Console</span>
                </button>

                <button
                  type="button"
                  onClick={() => quickSwitch('kashif.agent@safarpk.com')}
                  className="h-11 rounded-2xl bg-[#1D3B50] hover:opacity-95 text-white flex items-center justify-center gap-1.5 transition cursor-pointer"
                >
                  <User className="w-3.5 h-3.5" />
                  <span>Staff Desk</span>
                </button>
              </div>
            </section>
          )}
        </main>
      </div>

      {/* Right Pane: Deep Emerald Skyline & Vehicle Stage (Desktop) */}
      <aside className="hidden lg:flex relative overflow-hidden rido-hero-gradient text-white p-12 flex-col justify-between">
        <div className="max-w-md space-y-3 relative z-10">
          <span className="inline-block px-3 py-1 rounded-full bg-white/15 text-[#FFB020] text-xs font-heading font-extrabold">
            {countryLabel}&apos;s Direct Mobility Marketplace
          </span>
          <h2 className="font-heading font-extrabold text-4xl leading-[1.12] tracking-tight">
            One account for every way you move across {regionLabel}.
          </h2>
          <p className="text-white/80 text-sm leading-relaxed">
            Rent cars, hire drivers, book city-to-city seats, daily pick &amp; drop vans, and home shifting trucks — pay cash at pickup, or transfer advance only to an official GoRido account when confirmed by GoRido.
          </p>
        </div>

        <div className="relative z-10 my-auto py-6 flex items-center justify-center">
          <img
            src="/vehicles/sedan-red.webp"
            alt="GoRido Sedan"
            className="w-[86%] max-w-[460px] object-contain drop-shadow-[0_28px_40px_rgba(0,0,0,0.45)]"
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

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[var(--bg)]" />}>
      <LoginContent />
    </Suspense>
  );
}
