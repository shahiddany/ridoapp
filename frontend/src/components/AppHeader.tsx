'use client';

import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Globe,
  PlusCircle,
  User,
  ShieldCheck,
  ChevronDown,
  LogOut,
  MessageSquare,
  Bookmark,
  Sparkles,
  UserCheck,
  Bus,
  Truck,
  Menu,
  X,
  Car,
  ArrowRight,
  Phone,
  Check,
  Compass,
  Briefcase,
  HelpCircle,
  Download,
  KeyRound,
  Moon,
  Sun,
  CalendarCheck,
  Heart,
  FileText,
  ExternalLink,
} from 'lucide-react';
import { HeaderIconKey } from '@/data/websiteCmsConfig';
import { COUNTRIES, CountryInfo, SUPPORTED_CURRENCIES } from '@/data/countries';
import { getActiveUser, RegisteredUser, logoutActiveUser, getUserDashboardPath } from '@/data/userAuth';
import { getUserUnreadMessageCount } from '@/data/chatEngine';
import { useCountry } from '@/app/context/CountryContext';
import { useSettings } from '@/app/context/SettingsContext';
import { useUiPreferences } from '@/app/context/UiPreferencesContext';
import { getSiteBranding, DEFAULT_BRANDING, SiteBranding } from '@/data/branding';
import { checkIsAppInstalled } from '@/data/offlineCache';
import { MobilePullToRefresh } from '@/components/MobilePullToRefresh';
import { OfflineStatusBanner } from '@/components/OfflineStatusBanner';
import { NotificationBellButton } from '@/components/NotificationBellButton';
import { RidoBrandLogo } from '@/components/RidoBrandLogo';

interface AppHeaderProps {
  currentCountry?: CountryInfo;
  onCountryChange?: (c: CountryInfo) => void;
  accentColor?: string;
}

export function getRoleBadge(role?: string): string {
  if (role === 'CUSTOMER') return 'Customer Account';
  if (role === 'LISTER' || role === 'PROVIDER') return 'Professional Fleet Host / Business Partner';
  if (role === 'DRIVER') return 'Verified Captain / Driver';
  if (role === 'AGENT') return 'Staff Operations Desk';
  if (role === 'SUPER_ADMIN') return 'Super Admin Console';
  return 'Account';
}

export function getDashboardHref(roleOrUser?: string | RegisteredUser | null, providerSubtype?: string): string {
  if (roleOrUser && typeof roleOrUser === 'object') {
    return getUserDashboardPath(roleOrUser);
  }
  const role = typeof roleOrUser === 'string' ? roleOrUser : undefined;
  if (!role) {
    const active = getActiveUser();
    return getUserDashboardPath(active);
  }
  switch (role) {
    case 'DRIVER':
      return '/driver';
    case 'LISTER':
    case 'OWNER':
      return '/lister';
    case 'PROVIDER':
      if (providerSubtype === 'COMMERCIAL_CARGO') {
        return '/provider?mode=commercial_cargo';
      }
      if (providerSubtype === 'CITY_TO_CITY') {
        return '/intercity';
      }
      return '/provider?mode=pick_and_drop';
    case 'SUPER_ADMIN':
      return '/admin';
    case 'AGENT':
      return '/agent';
    case 'CUSTOMER':
    default:
      return '/customer';
  }
}

export function AppHeader({
  currentCountry,
  onCountryChange,
  accentColor = '#14213D',
}: AppHeaderProps) {
  const pathname = usePathname();
  const {
    country: ctxCountry,
    setCountry: ctxSetCountry,
    currency: ctxCurrency,
    setCurrency: ctxSetCurrency,
  } = useCountry();
  const { isCategoryActive, websiteCms } = useSettings();
  const headerCfg = websiteCms.header;
  const { isDark, toggleTheme, lang, toggleLang, t } = useUiPreferences();

  const [activeUser, setActiveUserState] = useState<RegisteredUser | null>(null);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [showCountryMenu, setShowCountryMenu] = useState(false);
  const [showCurrencyMenu, setShowCurrencyMenu] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [branding, setBranding] = useState<SiteBranding>(DEFAULT_BRANDING);
  const [partnerExpiryAlert, setPartnerExpiryAlert] = useState<{
    type: 'ENDING_SOON' | 'CLAIM_7_DAYS';
    subId: string;
  } | null>(null);
  const [showExpiryPopup, setShowExpiryPopup] = useState(false);
  const [showTrialOfferConfetti, setShowTrialOfferConfetti] = useState(false);
  const [claimingFree7Days, setClaimingFree7Days] = useState(false);

  useEffect(() => {
    const role = (activeUser?.role || '').toUpperCase();
    if (!activeUser || !['LISTER', 'DRIVER', 'PROVIDER'].includes(role)) {
      setPartnerExpiryAlert(null);
      setShowExpiryPopup(false);
      return;
    }
    fetch('/api/subscriptions', { credentials: 'include', cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data?.success || !Array.isArray(data.subscriptions)) return;
        const policy = data.freeTrialPolicy;
        const used = Boolean(data.freeTrialUsed);
        if (policy?.enabled && !used && typeof window !== 'undefined') {
          const seenKey = `safarpk_trial_offer_seen_${activeUser.id}`;
          const eligible =
            policy.mode === 'ALL_PARTNERS' ||
            (policy.mode === 'SPECIFIC_PARTNERS' &&
              Array.isArray(policy.allowedUserIds) &&
              policy.allowedUserIds.includes(activeUser.id)) ||
            (policy.mode === 'AFTER_DAYS_UNSUBSCRIBED' &&
              !data.subscriptions.some((s: any) => s.status === 'ACTIVE') &&
              (Date.now() -
                (activeUser.registeredAt ? new Date(activeUser.registeredAt).getTime() : Date.now())) /
              86400000 >=
              Number(policy.afterDays || 3));
          if (eligible && !localStorage.getItem(seenKey)) {
            localStorage.setItem(seenKey, '1');
            setShowTrialOfferConfetti(true);
          }
        }
        const latest = data.subscriptions.find(
          (s: any) => (s.status === 'ACTIVE' || s.status === 'EXPIRED') && s.expires_at
        );
        if (!latest) return;
        const msLeft = new Date(latest.expires_at).getTime() - Date.now();
        const daysLeft = Math.ceil(msLeft / (1000 * 60 * 60 * 24));
        if (daysLeft > 0 && daysLeft <= 2) {
          setPartnerExpiryAlert({ type: 'ENDING_SOON', subId: latest.id });
          setShowExpiryPopup(true);
        } else if (daysLeft <= 0 && latest.promo_code !== 'FREE_7_DAYS_CLAIMED') {
          setPartnerExpiryAlert({ type: 'CLAIM_7_DAYS', subId: latest.id });
          setShowExpiryPopup(true);
        }
      })
      .catch(() => { });
  }, [activeUser?.id, activeUser?.role]);

  const handleClaimFree7Days = async () => {
    if (!partnerExpiryAlert?.subId) return;
    setClaimingFree7Days(true);
    try {
      const res = await fetch('/api/subscriptions', {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: partnerExpiryAlert.subId, action: 'CLAIM_FREE_7_DAYS' }),
      });
      if (res.ok) {
        setPartnerExpiryAlert(null);
        setShowExpiryPopup(false);
        window.location.reload();
      }
    } catch { }
    setClaimingFree7Days(false);
  };

  const userMenuRef = useRef<HTMLDivElement>(null);
  const countryMenuRef = useRef<HTMLDivElement>(null);
  const currencyMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node;
      if (userMenuRef.current && !userMenuRef.current.contains(target)) {
        setShowUserMenu(false);
      }
      if (countryMenuRef.current && !countryMenuRef.current.contains(target)) {
        setShowCountryMenu(false);
      }
      if (currencyMenuRef.current && !currencyMenuRef.current.contains(target)) {
        setShowCurrencyMenu(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('touchstart', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
    };
  }, []);

  useEffect(() => {
    const syncUserAndUnread = () => {
      const user = getActiveUser();
      setActiveUserState(user);
      setUnreadCount(getUserUnreadMessageCount(user));
    };
    syncUserAndUnread();
    window.addEventListener('safarpk_auth_state_changed', syncUserAndUnread);
    window.addEventListener('safarpk_chat_updated', syncUserAndUnread);
    window.addEventListener('storage', syncUserAndUnread);
    return () => {
      window.removeEventListener('safarpk_auth_state_changed', syncUserAndUnread);
      window.removeEventListener('safarpk_chat_updated', syncUserAndUnread);
      window.removeEventListener('storage', syncUserAndUnread);
    };
  }, []);

  useEffect(() => {
    setBranding(getSiteBranding());
    const handleBrandingChange = (e: any) => {
      setBranding(e.detail || getSiteBranding());
    };
    window.addEventListener('safarpk_branding_changed', handleBrandingChange);
    return () => window.removeEventListener('safarpk_branding_changed', handleBrandingChange);
  }, []);

  useEffect(() => {
    setMobileDrawerOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (mobileDrawerOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [mobileDrawerOpen]);

  const selectedCountry = currentCountry || ctxCountry || COUNTRIES[0];
  const isPakistan = selectedCountry?.code === 'PK';

  const navLinks = [
    { label: t('Rent car', 'Rent car'), href: '/cars', icon: Car, category: 'carRental' as const },
    {
      label: isPakistan ? t('Driver', 'Driver') : t('Captain', 'Captain'),
      href: '/drivers',
      icon: UserCheck,
      category: 'hireDriver' as const,
    },
    { label: t('City to city', 'Sheher se sheher'), href: '/city-to-city', icon: Car, category: 'cityToCity' as const },
    { label: t('Pick & drop', 'Pick & drop'), href: '/shuttles', icon: Bus, category: 'pickAndDrop' as const },
    { label: t('Movers', 'Shifting'), href: '/movers', icon: Truck, category: 'homeShifting' as const },
  ].filter((link) => isCategoryActive(link.category));

  const getListingButtonConfig = () => {
    if (!headerCfg.ctaButton.visible) {
      return { label: '', href: '', icon: PlusCircle, visible: false };
    }
    const cmsCtaLabel = t(
      headerCfg.ctaButton.labelEn || 'Earn with GoRido',
      headerCfg.ctaButton.labelUr || 'GoRido se kamayein'
    );
    const cmsCtaHref = headerCfg.ctaButton.href || '/register';

    if (!activeUser) {
      return {
        label: cmsCtaLabel,
        href: cmsCtaHref,
        icon: PlusCircle,
        visible: true,
      };
    }

    const role = (activeUser.role || '').toUpperCase();
    if (role === 'CUSTOMER') {
      return {
        label: cmsCtaLabel,
        href: cmsCtaHref,
        icon: PlusCircle,
        visible: true,
      };
    }

    if (role === 'SUPER_ADMIN' || role === 'AGENT') {
      return { label: '', href: '', icon: PlusCircle, visible: false };
    }

    if (role === 'DRIVER') {
      return {
        label: t('Your driver profile', 'Driver profile'),
        href: '/driver?tab=availability',
        icon: UserCheck,
        visible: true,
      };
    }

    if (role === 'PROVIDER') {
      if (activeUser.providerSubtype === 'COMMERCIAL_CARGO') {
        return {
          label: t('Add a truck', 'Truck lagayein'),
          href: '/provider?mode=commercial_cargo&tab=pricing',
          icon: Truck,
          visible: true,
        };
      }
      if (activeUser.providerSubtype === 'CITY_TO_CITY') {
        return {
          label: t('Add a route', 'Route lagayein'),
          href: '/intercity?tab=routes&action=new',
          icon: Car,
          visible: true,
        };
      }
      return {
        label: t('Add a van route', 'Van route lagayein'),
        href: '/provider?mode=pick_and_drop&tab=routes',
        icon: Bus,
        visible: true,
      };
    }

    return {
      label: t('Post your car', 'Gaari lagayein'),
      href: '/lister?tab=add_vehicle&step=1',
      icon: PlusCircle,
      visible: true,
    };
  };

  const listingBtn = getListingButtonConfig();
  const ListingBtnIcon = listingBtn.icon;

  return (
    <>
      <header
        style={{
          zIndex: 1000,
          position: headerCfg.sticky !== false ? 'sticky' : 'relative',
          top: 0,
        }}
        className={`${
          headerCfg.sticky !== false ? 'sticky top-0' : 'relative'
        } z-[1000] bg-[var(--card)]/95 backdrop-blur-md border-b border-[var(--line)] font-sans transition-colors`}
      >
        {/* ===================================================================== */}
        {/* 1. DESKTOP HEADER (v4 Clean 74px Bar: Book, Trips, Saved, Inbox)      */}
        {/* ===================================================================== */}
        <div className="hidden xl:flex w-full max-w-[1240px] mx-auto px-7 h-[74px] items-center justify-between gap-2">
          {/* Left: Dynamic Light/Dark Brand Logo + v4 Primary Nav (Book, Trips, Saved, Inbox) */}
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <Link href="/" className="shrink-0 mr-4">
              <RidoBrandLogo variant="desktop" />
            </Link>

            <nav aria-label="Main" className="flex items-center gap-1 min-w-0 overflow-x-auto no-scrollbar">
              {headerCfg.desktopNavItems
                .filter((item) => item.visible)
                .map((item) => {
                  const iconMap: Record<HeaderIconKey, React.ComponentType<{ className?: string }>> = {
                    compass: Compass,
                    calendar: CalendarCheck,
                    heart: Heart,
                    message: MessageSquare,
                    car: Car,
                    driver: UserCheck,
                    bus: Bus,
                    truck: Truck,
                    help: HelpCircle,
                    shield: ShieldCheck,
                    file: FileText,
                    sparkles: Sparkles,
                    globe: Globe,
                    phone: Phone,
                    link: ExternalLink,
                  };
                  const NavIcon = iconMap[item.iconKey] || Compass;

                  if (item.systemKey === 'book') {
                    const isBookActive =
                      pathname === '/' ||
                      pathname.startsWith('/cars') ||
                      pathname.startsWith('/drivers') ||
                      pathname.startsWith('/city-to-city') ||
                      pathname.startsWith('/shuttles') ||
                      pathname.startsWith('/movers') ||
                      pathname.startsWith('/listing/');
                    return (
                      <Link
                        key={item.id}
                        href={item.href || '/'}
                        aria-current={isBookActive ? 'page' : undefined}
                        className={`whitespace-nowrap h-[46px] px-4 rounded-[14px] text-[15px] font-semibold inline-flex items-center gap-2 transition ${
                          isBookActive
                            ? 'bg-[var(--mint)] text-[var(--a)] font-bold'
                            : 'text-[var(--ink)] hover:bg-[var(--bg)]'
                        }`}
                      >
                        <NavIcon className="w-[19px] h-[19px]" />
                        <span>{t(item.labelEn, item.labelUr || item.labelEn)}</span>
                      </Link>
                    );
                  }

                  if (item.systemKey === 'trips') {
                    const targetHref = activeUser
                      ? getDashboardHref(activeUser)
                      : `/login?returnUrl=${encodeURIComponent(item.href || '/customer')}`;
                    const isTripsActive = pathname === '/customer';
                    return (
                      <Link
                        key={item.id}
                        href={targetHref}
                        aria-current={isTripsActive ? 'page' : undefined}
                        className={`whitespace-nowrap h-[46px] px-4 rounded-[14px] text-[15px] font-semibold inline-flex items-center gap-2 transition ${
                          isTripsActive
                            ? 'bg-[var(--mint)] text-[var(--a)] font-bold'
                            : 'text-[var(--ink)] hover:bg-[var(--bg)]'
                        }`}
                      >
                        <NavIcon className="w-[19px] h-[19px]" />
                        <span>
                          {activeUser && activeUser.role !== 'CUSTOMER'
                            ? t('Workspace', 'Workspace')
                            : t(item.labelEn, item.labelUr || item.labelEn)}
                        </span>
                      </Link>
                    );
                  }

                  if (item.systemKey === 'inbox') {
                    const targetHref = activeUser ? item.href || '/inbox' : '/login?returnUrl=/inbox';
                    const isInboxActive = pathname === '/inbox';
                    return (
                      <Link
                        key={item.id}
                        href={targetHref}
                        aria-current={isInboxActive ? 'page' : undefined}
                        className={`whitespace-nowrap h-[46px] px-4 rounded-[14px] text-[15px] font-semibold inline-flex items-center gap-2 transition relative ${
                          isInboxActive
                            ? 'bg-[var(--mint)] text-[var(--a)] font-bold'
                            : 'text-[var(--ink)] hover:bg-[var(--bg)]'
                        }`}
                      >
                        <NavIcon className="w-[19px] h-[19px]" />
                        <span>{t(item.labelEn, item.labelUr || item.labelEn)}</span>
                        {unreadCount > 0 && (
                          <span className="ml-0.5 min-w-[20px] h-[20px] px-1.5 rounded-[9px] bg-[#C62F3B] text-white text-[12px] font-bold inline-flex items-center justify-center">
                            {unreadCount > 9 ? '9+' : unreadCount}
                          </span>
                        )}
                      </Link>
                    );
                  }

                  const resolvedHref =
                    item.requiresAuth && !activeUser
                      ? `/login?returnUrl=${encodeURIComponent(item.href)}`
                      : item.href;
                  const isCustomActive =
                    item.href !== '/' && pathname?.startsWith(item.href.split('?')[0]);
                  const isExternal = /^https?:\/\//i.test(resolvedHref);

                  if (isExternal || item.openInNewTab) {
                    return (
                      <a
                        key={item.id}
                        href={resolvedHref}
                        target={item.openInNewTab || isExternal ? '_blank' : undefined}
                        rel={item.openInNewTab || isExternal ? 'noopener noreferrer' : undefined}
                        className="whitespace-nowrap h-[46px] px-4 rounded-[14px] text-[15px] font-semibold inline-flex items-center gap-2 transition text-[var(--ink)] hover:bg-[var(--bg)]"
                      >
                        <NavIcon className="w-[19px] h-[19px]" />
                        <span>{t(item.labelEn, item.labelUr || item.labelEn)}</span>
                      </a>
                    );
                  }

                  return (
                    <Link
                      key={item.id}
                      href={resolvedHref}
                      aria-current={isCustomActive ? 'page' : undefined}
                      className={`whitespace-nowrap h-[46px] px-4 rounded-[14px] text-[15px] font-semibold inline-flex items-center gap-2 transition ${
                        isCustomActive
                          ? 'bg-[var(--mint)] text-[var(--a)] font-bold'
                          : 'text-[var(--ink)] hover:bg-[var(--bg)]'
                      }`}
                    >
                      <NavIcon className="w-[19px] h-[19px]" />
                      <span>{t(item.labelEn, item.labelUr || item.labelEn)}</span>
                    </Link>
                  );
                })}
            </nav>
          </div>

          {/* Right Controls: Country/Currency, Language, Dark Mode, Earn with GoRido CTA, Bell, Avatar */}
          <div className="flex items-center gap-1.5 shrink-0">
            {/* Country Selector */}
            {headerCfg.controls.showCountrySelector && (
            <div className="relative" ref={countryMenuRef}>
              <button
                type="button"
                onClick={() => {
                  setShowCountryMenu(!showCountryMenu);
                  setShowCurrencyMenu(false);
                  setShowUserMenu(false);
                }}
                className="flex items-center gap-1.5 h-10 px-2.5 rounded-[14px] border border-[var(--line)] bg-[var(--bg)] text-xs font-bold text-[var(--ink)] hover:border-[var(--a)] transition cursor-pointer"
                title="Operating Country"
              >
                <span>{selectedCountry.flag}</span>
                <span>{selectedCountry.code}</span>
                <ChevronDown className="w-3 h-3 text-[var(--mut)]" />
              </button>

              {showCountryMenu && (
                <div className="absolute top-full mt-2 right-0 w-64 bg-[var(--card)] border border-[var(--line)] rounded-2xl shadow-2xl py-2 z-[1100]">
                  <div className="px-4 py-2 border-b border-[var(--line)] flex items-center justify-between">
                    <p className="text-[11px] font-bold text-[var(--mut)] uppercase tracking-wider">
                      {t('Select Country', 'Mulk chunein')}
                    </p>
                  </div>
                  <div className="max-h-64 overflow-y-auto divide-y divide-[var(--line)] rido-scroll">
                    {COUNTRIES.map((c) => (
                      <button
                        key={c.code}
                        type="button"
                        onClick={() => {
                          if (typeof window !== 'undefined') {
                            localStorage.removeItem('safarpk_return_to_country');
                          }
                          if (onCountryChange) onCountryChange(c);
                          else ctxSetCountry(c);
                          setShowCountryMenu(false);
                        }}
                        className={`w-full text-left px-4 py-2.5 text-xs flex items-center justify-between hover:bg-[var(--bg)] transition cursor-pointer ${c.code === selectedCountry.code
                          ? 'bg-[var(--mint)] text-[var(--gd)] font-bold'
                          : 'text-[var(--ink)]'
                          }`}
                      >
                        <span className="flex items-center gap-2">
                          <span className="text-base">{c.flag}</span>
                          <span>{c.name}</span>
                        </span>
                        {c.isLive && (
                          <span className="text-[10px] font-bold text-[var(--gd)] bg-[var(--mint)] px-2 py-0.5 rounded-full">
                            Live
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
            )}

            {/* Currency Selector */}
            {headerCfg.controls.showCurrencySelector && (
            <div className="relative" ref={currencyMenuRef}>
              <button
                type="button"
                onClick={() => {
                  setShowCurrencyMenu(!showCurrencyMenu);
                  setShowCountryMenu(false);
                  setShowUserMenu(false);
                }}
                className="flex items-center gap-1 h-10 px-2.5 rounded-[14px] border border-[var(--line)] bg-[var(--bg)] text-xs font-bold text-[var(--ink)] hover:border-[var(--a)] transition cursor-pointer"
                title="Display Currency"
              >
                <span className="text-[var(--a)] font-extrabold">{ctxCurrency.symbol}</span>
                <span className="font-mono text-[11px]">{ctxCurrency.code}</span>
              </button>

              {showCurrencyMenu && (
                <div className="absolute top-full mt-2 right-0 w-64 bg-[var(--card)] border border-[var(--line)] rounded-2xl shadow-2xl py-2 z-[1100]">
                  <div className="px-4 py-2 border-b border-[var(--line)]">
                    <p className="text-[11px] font-bold text-[var(--mut)] uppercase tracking-wider">
                      {t('Currency', 'Currency')}
                    </p>
                  </div>
                  <div className="max-h-64 overflow-y-auto divide-y divide-[var(--line)] rido-scroll">
                    {SUPPORTED_CURRENCIES.map((curr) => {
                      const active = curr.code === ctxCurrency.code;
                      return (
                        <button
                          key={curr.code}
                          type="button"
                          onClick={() => {
                            ctxSetCurrency(curr);
                            setShowCurrencyMenu(false);
                          }}
                          className={`w-full text-left px-4 py-2.5 text-xs flex items-center justify-between hover:bg-[var(--bg)] transition cursor-pointer ${active ? 'bg-[var(--mint)] text-[var(--gd)] font-bold' : 'text-[var(--ink)]'
                            }`}
                        >
                          <span className="flex items-center gap-2">
                            <span>{curr.flag}</span>
                            <span className="font-semibold">{curr.name}</span>
                          </span>
                          <span className="font-mono font-bold">
                            {curr.symbol} {curr.code}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
            )}

            {/* Bilingual Toggle (English / Roman Urdu) */}
            {headerCfg.controls.showLanguageToggle && (
            <button
              type="button"
              onClick={toggleLang}
              title={lang === 'en' ? 'Switch to Roman Urdu' : 'Switch to English'}
              className="h-10 px-3 rounded-[14px] border border-[var(--line)] bg-[var(--bg)] hover:border-[var(--a)] text-xs font-bold text-[var(--ink)] inline-flex items-center gap-1.5 transition cursor-pointer"
            >
              <Globe className="w-3.5 h-3.5 text-[var(--a)]" />
              <span>{lang === 'en' ? 'Urdu' : 'English'}</span>
            </button>
            )}

            {/* Dark / Light Mode Toggle */}
            {headerCfg.controls.showThemeToggle && (
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              title={isDark ? 'Light mode' : 'Dark mode'}
              className="w-10 h-10 rounded-[14px] border border-[var(--line)] bg-[var(--bg)] hover:border-[var(--a)] text-[var(--ink)] inline-flex items-center justify-center transition cursor-pointer"
            >
              {isDark ? <Sun className="w-4 h-4 text-[#FFB020]" /> : <Moon className="w-4 h-4 text-[var(--a)]" />}
            </button>
            )}

            {/* Earn with GoRido / Partner Post CTA */}
            {listingBtn.visible && (
              <Link
                href={listingBtn.href}
                className="h-10 px-4 rounded-[14px] bg-[var(--g)] hover:opacity-95 text-white text-[13.5px] font-heading font-bold inline-flex items-center gap-1.5 transition whitespace-nowrap"
              >
                <ListingBtnIcon className="w-4 h-4 shrink-0" />
                <span>{listingBtn.label}</span>
              </Link>
            )}

            {/* Notification Bell */}
            <NotificationBellButton activeUser={activeUser} />

            {/* User Avatar / Sign In */}
            {activeUser ? (
              <div className="relative" ref={userMenuRef}>
                <button
                  type="button"
                  onClick={() => {
                    setShowUserMenu(!showUserMenu);
                    setShowCountryMenu(false);
                    setShowCurrencyMenu(false);
                  }}
                  className="flex items-center gap-2 h-10 pl-1.5 pr-2.5 rounded-[14px] border border-[var(--line)] bg-[var(--bg)] hover:border-[var(--a)] transition cursor-pointer"
                >
                  {activeUser.avatarUrl ? (
                    <img
                      src={activeUser.avatarUrl}
                      alt={activeUser.name}
                      className="w-7 h-7 rounded-[10px] object-cover"
                    />
                  ) : (
                    <span
                      className="w-7 h-7 rounded-[10px] text-white text-[11px] font-heading font-extrabold flex items-center justify-center"
                      style={{ backgroundColor: accentColor }}
                    >
                      {activeUser.name.slice(0, 2).toUpperCase()}
                    </span>
                  )}
                  <ChevronDown className="w-3.5 h-3.5 text-[var(--mut)]" />
                </button>

                {showUserMenu && (
                  <div className="absolute top-full mt-2 right-0 w-60 bg-[var(--card)] border border-[var(--line)] rounded-2xl shadow-2xl py-2 z-[1100]">
                    <div className="px-4 py-2.5 border-b border-[var(--line)]">
                      <p className="text-sm font-heading font-bold text-[var(--ink)] truncate">
                        {activeUser.name}
                      </p>
                      <p className="text-xs text-[var(--mut)]">{activeUser.phone}</p>
                      <span className="inline-block mt-1 px-2 py-0.5 rounded-lg text-[10px] font-bold bg-[var(--mint)] text-[var(--gd)]">
                        {activeUser.role}
                      </span>
                    </div>

                    <Link
                      href={getDashboardHref(activeUser.role, activeUser?.providerSubtype)}
                      onClick={() => setShowUserMenu(false)}
                      className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-[var(--ink)] hover:bg-[var(--bg)] transition font-semibold"
                    >
                      <User className="w-4 h-4 text-[var(--a)]" />
                      <span>{t('My Dashboard', 'Mera Dashboard')}</span>
                    </Link>

                    <Link
                      href="/inbox"
                      onClick={() => setShowUserMenu(false)}
                      className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-[var(--ink)] hover:bg-[var(--bg)] transition"
                    >
                      <MessageSquare className="w-4 h-4 text-[var(--mut)]" />
                      <span>{t('Inbox', 'Inbox')}</span>
                    </Link>

                    <Link
                      href="/saved"
                      onClick={() => setShowUserMenu(false)}
                      className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-[var(--ink)] hover:bg-[var(--bg)] transition"
                    >
                      <Bookmark className="w-4 h-4 text-[var(--mut)]" />
                      <span>{t('Saved', 'Pasand')}</span>
                    </Link>

                    <Link
                      href="/settings"
                      onClick={() => setShowUserMenu(false)}
                      className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-[var(--ink)] hover:bg-[var(--bg)] transition"
                    >
                      <Sparkles className="w-4 h-4 text-[var(--mut)]" />
                      <span>{t('Settings & Profile', 'Settings aur Profile')}</span>
                    </Link>

                    <Link
                      href="/demo-accounts"
                      onClick={() => setShowUserMenu(false)}
                      className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-[var(--a)] hover:bg-[var(--mint)] transition font-semibold"
                    >
                      <KeyRound className="w-4 h-4 text-[var(--a)]" />
                      <span>Test Accounts (Demo)</span>
                    </Link>

                    <div className="border-t border-[var(--line)] my-1" />

                    <button
                      type="button"
                      onClick={async () => {
                        await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' }).catch(() => { });
                        logoutActiveUser();
                        setActiveUserState(null);
                        setShowUserMenu(false);
                        window.location.href = '/';
                      }}
                      className="w-full text-left flex items-center gap-2.5 px-4 py-2.5 text-sm text-[#C62F3B] hover:bg-[#FBE4E6]/50 transition font-semibold cursor-pointer"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>{t('Sign out', 'Sign out')}</span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <Link
                href="/login"
                className="flex items-center gap-1.5 h-10 px-4 rounded-[14px] bg-[var(--ink)] text-[var(--card)] text-sm font-heading font-bold hover:opacity-90 transition shrink-0 whitespace-nowrap"
              >
                <User className="w-4 h-4 shrink-0" />
                <span>{t('Sign in', 'Sign in')}</span>
              </Link>
            )}
          </div>
        </div>

        {/* ===================================================================== */}
        {/* 2. MOBILE HEADER (Menu, Dynamic Logo, UR/EN, Dark/Light, Bell, Account) */}
        {/* ===================================================================== */}
        <div className="flex xl:hidden h-[58px] items-center justify-between px-3 w-full gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              className="w-10 h-10 rounded-[13px] flex items-center justify-center bg-[var(--bg)] border border-[var(--line)] text-[var(--ink)] active:scale-95 transition cursor-pointer shrink-0"
              aria-label="Open Navigation Drawer"
            >
              <Menu className="w-5 h-5" />
            </button>

            <Link href="/" className="flex items-center min-w-0">
              <RidoBrandLogo variant="mobile" />
            </Link>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {headerCfg.controls.showLanguageToggle && (
              <button
                type="button"
                onClick={toggleLang}
                className="h-9 px-2.5 rounded-[12px] bg-[var(--bg)] border border-[var(--line)] text-[12px] font-heading font-bold text-[var(--ink)] cursor-pointer"
                aria-label="Switch language"
              >
                {lang === 'en' ? 'Urdu' : 'EN'}
              </button>
            )}

            {headerCfg.controls.showThemeToggle && (
              <button
                type="button"
                onClick={toggleTheme}
                aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
                className="w-9 h-9 rounded-[12px] bg-[var(--bg)] border border-[var(--line)] text-[var(--ink)] flex items-center justify-center cursor-pointer"
              >
                {isDark ? <Sun className="w-4 h-4 text-[#FFB020]" /> : <Moon className="w-4 h-4 text-[var(--a)]" />}
              </button>
            )}

            <NotificationBellButton activeUser={activeUser} />

            <Link
              href={activeUser ? getDashboardHref(activeUser.role, activeUser?.providerSubtype) : '/login'}
              aria-label="My account"
              className="w-9 h-9 rounded-[12px] text-white font-heading font-extrabold text-xs flex items-center justify-center transition active:scale-95 shrink-0"
              style={{ backgroundColor: accentColor }}
            >
              {activeUser ? (
                activeUser.name.slice(0, 2).toUpperCase()
              ) : (
                <User className="w-4 h-4 text-white" />
              )}
            </Link>
          </div>
        </div>

        <MobilePullToRefresh />
        <OfflineStatusBanner />

        {/* Partner 2-Day Expiry Warning / 7-Day Free Ads Claim Strip */}
        {partnerExpiryAlert && (
          <div
            className={`px-4 py-2 text-xs font-bold flex flex-wrap items-center justify-center gap-3 border-t border-[var(--line)] ${partnerExpiryAlert.type === 'CLAIM_7_DAYS'
              ? 'bg-[var(--g)] text-white'
              : 'bg-[#FFF1D6] text-[#5C4100]'
              }`}
          >
            <span>
              {partnerExpiryAlert.type === 'CLAIM_7_DAYS'
                ? '🎉 You unlocked 7 Days Free Ads Listing — claim now to keep your listings live!'
                : '⏳ Your plan ends in 2 days. Renew any time — new days are added on top of your remaining days.'}
            </span>
            {partnerExpiryAlert.type === 'CLAIM_7_DAYS' ? (
              <button
                type="button"
                disabled={claimingFree7Days}
                onClick={handleClaimFree7Days}
                className="keep-light px-3 py-1 rounded-lg bg-white text-gr-soft-text font-extrabold text-[11px] cursor-pointer disabled:opacity-50"
              >
                {claimingFree7Days ? 'Activating...' : 'Claim 7 Days Free'}
              </button>
            ) : (
              <Link
                href="/subscription"
                className="px-3 py-1 rounded-lg bg-[#1A1A1A] text-white font-extrabold text-[11px]"
              >
                {t('Renew', 'Renew karein')}
              </Link>
            )}
          </div>
        )}
      </header>

      {/* First-Time Partner 7-Day Free Trial Popup */}
      {showTrialOfferConfetti && (
        <div className="fixed inset-0 z-[10001] bg-black/55 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[var(--card)] text-[var(--ink)] rounded-[28px] max-w-md w-full p-6 shadow-2xl border border-[var(--a)] space-y-4 text-center">
            <div className="text-4xl">🎉</div>
            <h3 className="font-heading font-extrabold text-xl text-[var(--ink)]">
              {t('Try 7 days free', '7 din muft istemal karein')}
            </h3>
            <p className="text-sm text-[var(--mut)] leading-relaxed">
              You have a complimentary <strong>7-Day Free Trial</strong> on GoRido. Activate it on your plan screen to publish your ads for Rs 0.
            </p>
            <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
              <Link
                href="/subscription"
                onClick={() => setShowTrialOfferConfetti(false)}
                className="flex-1 min-h-[48px] rounded-2xl bg-[var(--g)] text-white font-heading font-bold text-sm flex items-center justify-center"
              >
                {t('Claim 7-Day Free Trial', '7 din muft lein')}
              </Link>
              <button
                type="button"
                onClick={() => setShowTrialOfferConfetti(false)}
                className="min-h-[48px] px-5 rounded-2xl bg-[var(--seg)] text-[var(--ink)] font-bold text-sm cursor-pointer"
              >
                {t('Close', 'Band karein')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Partner Expiry / Bonus Popup */}
      {partnerExpiryAlert && showExpiryPopup && (
        <div className="fixed inset-0 z-[10000] bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[var(--card)] text-[var(--ink)] rounded-[28px] max-w-md w-full p-6 shadow-2xl border border-[var(--line)] space-y-4 text-center">
            <div className="text-3xl">{partnerExpiryAlert.type === 'CLAIM_7_DAYS' ? '🎉' : '⏳'}</div>
            <h3 className="font-heading font-extrabold text-lg text-[var(--ink)]">
              {partnerExpiryAlert.type === 'CLAIM_7_DAYS'
                ? 'You Have 7 Days Free Ads Available'
                : 'Your Plan Ends in 2 Days'}
            </h3>
            <p className="text-sm text-[var(--mut)] leading-relaxed">
              {partnerExpiryAlert.type === 'CLAIM_7_DAYS'
                ? 'Activate your 7-day free bonus now so your ads stay visible to customers.'
                : 'Renewing early adds new days on top of your remaining days — nothing is lost.'}
            </p>
            <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
              {partnerExpiryAlert.type === 'CLAIM_7_DAYS' ? (
                <button
                  type="button"
                  disabled={claimingFree7Days}
                  onClick={handleClaimFree7Days}
                  className="flex-1 min-h-[48px] rounded-2xl bg-[var(--g)] text-white font-heading font-bold text-sm cursor-pointer disabled:opacity-50"
                >
                  {claimingFree7Days ? 'Claiming...' : 'Avail 7 Days Free'}
                </button>
              ) : (
                <Link
                  href="/subscription"
                  onClick={() => setShowExpiryPopup(false)}
                  className="flex-1 min-h-[48px] rounded-2xl bg-[var(--g)] text-white font-heading font-bold text-sm flex items-center justify-center"
                >
                  {t('Renew Plan', 'Plan renew karein')}
                </Link>
              )}
              <button
                type="button"
                onClick={() => setShowExpiryPopup(false)}
                className="min-h-[48px] px-5 rounded-2xl bg-[var(--seg)] text-[var(--ink)] font-bold text-sm cursor-pointer"
              >
                {t('Later', 'Baad mein')}
              </button>
            </div>
          </div>
        </div>
      )}

      <MobileNavigationDrawer
        open={mobileDrawerOpen}
        onClose={() => setMobileDrawerOpen(false)}
        activeUser={activeUser}
        branding={branding}
        selectedCountry={selectedCountry}
        onCountryChange={onCountryChange}
        accentColor={accentColor}
      />
    </>
  );
}

export interface MobileNavigationDrawerProps {
  open: boolean;
  onClose: () => void;
  activeUser?: RegisteredUser | null;
  branding?: SiteBranding;
  selectedCountry?: CountryInfo;
  onCountryChange?: (c: CountryInfo) => void;
  accentColor?: string;
}

export function MobileNavigationDrawer({
  open,
  onClose,
  activeUser: propActiveUser,
  branding: propBranding,
  selectedCountry: propSelectedCountry,
  onCountryChange,
  accentColor = '#14213D',
}: MobileNavigationDrawerProps) {
  const pathname = usePathname();
  const {
    country: ctxCountry,
    setCountry: ctxSetCountry,
    currency: ctxCurrency,
    setCurrency: ctxSetCurrency,
  } = useCountry();
  const { isCategoryActive, websiteCms } = useSettings();
  const drawerHeaderCfg = websiteCms.header;
  const { isDark, toggleTheme, lang, toggleLang, t } = useUiPreferences();

  const [mounted, setMounted] = useState(false);
  const [activeUser, setActiveUserState] = useState<RegisteredUser | null>(propActiveUser ?? null);
  const [isStandalone, setIsStandalone] = useState(false);
  const [branding, setBranding] = useState<SiteBranding>(propBranding || DEFAULT_BRANDING);

  const [openAccordions, setOpenAccordions] = useState({
    services: true,
    portals: false,
    preferences: false,
    support: false,
  });

  const toggleAccordion = (sec: 'services' | 'portals' | 'preferences' | 'support') => {
    setOpenAccordions((prev) => ({ ...prev, [sec]: !prev[sec] }));
  };

  useEffect(() => {
    setMounted(true);
    if (typeof window !== 'undefined') {
      const updateStandalone = () => {
        const standalone =
          window.matchMedia('(display-mode: standalone)').matches ||
          (window.navigator as any).standalone === true ||
          checkIsAppInstalled();
        setIsStandalone(standalone);
      };
      updateStandalone();
      window.addEventListener('safarpk_app_installed', updateStandalone);
      window.addEventListener('appinstalled', updateStandalone);
      return () => {
        window.removeEventListener('safarpk_app_installed', updateStandalone);
        window.removeEventListener('appinstalled', updateStandalone);
      };
    }
  }, []);

  useEffect(() => {
    if (propActiveUser !== undefined) {
      setActiveUserState(propActiveUser);
    } else {
      setActiveUserState(getActiveUser());
    }
    const handleAuthChange = () => setActiveUserState(getActiveUser());
    window.addEventListener('safarpk_auth_state_changed', handleAuthChange);
    return () => window.removeEventListener('safarpk_auth_state_changed', handleAuthChange);
  }, [propActiveUser]);

  useEffect(() => {
    if (propBranding) setBranding(propBranding);
    else setBranding(getSiteBranding());
    const handleBrandingChange = (e: any) => setBranding(e.detail || getSiteBranding());
    window.addEventListener('safarpk_branding_changed', handleBrandingChange);
    return () => window.removeEventListener('safarpk_branding_changed', handleBrandingChange);
  }, [propBranding]);

  useEffect(() => {
    onClose();
  }, [pathname]);

  useEffect(() => {
    if (open) document.body.style.overflow = 'hidden';
    else document.body.style.overflow = '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [open]);

  if (!mounted) return null;

  const currentCountry = propSelectedCountry || ctxCountry || COUNTRIES[0];

  const navLinks = [
    { label: t('Rent a car', 'Gaari kiraye par'), href: '/cars', icon: Car, category: 'carRental' as const },
    { label: t('Drivers', 'Drivers'), href: '/drivers', icon: UserCheck, category: 'hireDriver' as const },
    { label: t('City to city', 'Sheher se sheher'), href: '/city-to-city', icon: Car, category: 'cityToCity' as const },
    { label: t('Pick & drop', 'Pick & drop'), href: '/shuttles', icon: Bus, category: 'pickAndDrop' as const },
    { label: t('Movers', 'Ghar shifting'), href: '/movers', icon: Truck, category: 'homeShifting' as const },
  ].filter((link) => isCategoryActive(link.category));

  const firstName = activeUser?.name ? activeUser.name.trim().split(/\s+/)[0] : '';

  return createPortal(
    <div className={`xl:hidden ${open ? 'pointer-events-auto' : 'pointer-events-none'}`}>
      {/* Backdrop */}
      <div
        className={`fixed inset-0 bg-black/55 backdrop-blur-[2px] z-[99998] transition-opacity duration-300 ${open ? 'opacity-100' : 'opacity-0 pointer-events-none'
          }`}
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Sliding Drawer Panel — FIXED: shadow-none & invisible when closed so ZERO grey shadow bleeds onto left edge! */}
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Navigation Menu"
        className={`fixed inset-y-0 left-0 w-[86vw] max-w-[340px] z-[99999] bg-[var(--card)] text-[var(--ink)] border-r border-[var(--line)] flex flex-col transition-transform duration-300 ease-out ${open
          ? 'translate-x-0 shadow-2xl visible'
          : '-translate-x-full shadow-none invisible pointer-events-none'
          }`}
      >
        {/* Drawer Header */}
        <div className="p-4 border-b border-[var(--line)] flex items-center justify-between shrink-0 bg-[var(--bg)]">
          <Link href="/" onClick={onClose} className="flex items-center gap-2">
            <RidoBrandLogo variant="mobile" />
          </Link>

          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-xl bg-[var(--card)] border border-[var(--line)] text-[var(--mut)] hover:text-[var(--ink)] flex items-center justify-center transition cursor-pointer"
            aria-label="Close menu"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3.5 text-xs rido-scroll">
          {/* Quick Theme & Language Row */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={toggleLang}
              className="min-h-[44px] px-3 rounded-2xl bg-[var(--bg)] border border-[var(--line)] flex items-center justify-center gap-2 font-heading font-bold text-xs text-[var(--ink)] cursor-pointer"
            >
              <Globe className="w-4 h-4 text-[var(--a)]" />
              <span>{lang === 'en' ? 'Roman Urdu' : 'English'}</span>
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              className="min-h-[44px] px-3 rounded-2xl bg-[var(--bg)] border border-[var(--line)] flex items-center justify-center gap-2 font-heading font-bold text-xs text-[var(--ink)] cursor-pointer"
            >
              {isDark ? (
                <>
                  <Sun className="w-4 h-4 text-[#FFB020]" />
                  <span>{t('Light mode', 'Light mode')}</span>
                </>
              ) : (
                <>
                  <Moon className="w-4 h-4 text-[var(--a)]" />
                  <span>{t('Dark mode', 'Dark mode')}</span>
                </>
              )}
            </button>
          </div>

          {/* User Card */}
          {activeUser ? (
            <div className="p-4 rounded-[20px] bg-[var(--mint)] border border-[var(--a)]/25 space-y-3">
              <div>
                <span className="text-[11px] font-semibold text-[var(--mut)] block">
                  {t('Welcome back', 'Khush aamdeed')},
                </span>
                <h4 className="font-heading font-extrabold text-base text-[var(--ink)]">
                  {firstName}
                </h4>
                <span className="inline-block mt-1 px-2 py-0.5 rounded-full bg-[var(--card)] border border-[var(--line)] text-[10px] font-bold text-[var(--a)]">
                  {getRoleBadge(activeUser.role)}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <Link
                  href={getDashboardHref(activeUser.role, activeUser?.providerSubtype)}
                  onClick={onClose}
                  className="min-h-[42px] px-3 rounded-xl bg-[var(--card)] border border-[var(--line)] font-bold text-[var(--ink)] flex items-center justify-center gap-1.5"
                >
                  <User className="w-3.5 h-3.5 text-[var(--a)]" />
                  <span>{t('Dashboard', 'Dashboard')}</span>
                </Link>
                <Link
                  href="/inbox"
                  onClick={onClose}
                  className="min-h-[42px] px-3 rounded-xl bg-[var(--card)] border border-[var(--line)] font-bold text-[var(--ink)] flex items-center justify-center gap-1.5"
                >
                  <MessageSquare className="w-3.5 h-3.5 text-[var(--a)]" />
                  <span>{t('Inbox', 'Inbox')}</span>
                </Link>
              </div>

              <div className="flex items-center justify-between pt-1 text-xs">
                <Link href="/settings" onClick={onClose} className="text-[var(--mut)] font-semibold">
                  {t('Settings', 'Settings')}
                </Link>
                <button
                  type="button"
                  onClick={async () => {
                    await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' }).catch(() => { });
                    logoutActiveUser();
                    setActiveUserState(null);
                    onClose();
                    window.location.href = '/';
                  }}
                  className="text-[#C62F3B] font-bold cursor-pointer flex items-center gap-1"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>{t('Sign out', 'Sign out')}</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="p-4 rounded-[22px] rido-hero-gradient text-white space-y-3">
              <div>
                <p className="font-heading font-extrabold text-base text-white">
                  {branding.portalName || 'GoRido'}
                </p>
                <p className="text-xs text-[#DDE3EF]">
                  {t('Book rides or earn with your vehicle', 'Ride book karein ya apni gaari se kamayein')}
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <Link
                  href="/login"
                  onClick={onClose}
                  className="keep-light min-h-[42px] rounded-xl bg-white text-gr-soft-text font-heading font-extrabold text-xs flex items-center justify-center"
                >
                  {t('Sign in', 'Sign in')}
                </Link>
                <Link
                  href="/register"
                  onClick={onClose}
                  className="min-h-[42px] rounded-xl bg-white/15 border border-white/25 text-white font-heading font-extrabold text-xs flex items-center justify-center"
                >
                  {t('Register', 'Account banayein')}
                </Link>
              </div>
            </div>
          )}

          {/* Demo Test Accounts & Staff Console Links */}
          {(!activeUser || activeUser.role === 'SUPER_ADMIN' || activeUser.role === 'AGENT') && (
            <div className="flex items-center gap-2">
              <Link
                href="/demo-accounts"
                onClick={onClose}
                className="flex-1 min-h-[42px] px-3 rounded-xl bg-[var(--mint)] border border-[var(--line)] text-[var(--gd)] font-bold text-xs flex items-center justify-center gap-1.5"
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>Test Accounts (Demo)</span>
              </Link>
              {activeUser && (
                <Link
                  href={activeUser.role === 'AGENT' ? '/agent' : '/admin'}
                  onClick={onClose}
                  className="min-h-[42px] px-3 rounded-xl bg-[var(--g)] text-white font-bold text-xs flex items-center justify-center gap-1.5"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>{activeUser.role === 'AGENT' ? 'Staff Desk' : 'Admin'}</span>
                </Link>
              )}
            </div>
          )}

          {/* SERVICES */}
          <div className="border border-[var(--line)] rounded-2xl overflow-hidden bg-[var(--bg)]">
            <button
              type="button"
              onClick={() => toggleAccordion('services')}
              className="w-full flex items-center justify-between p-3.5 text-[var(--ink)] font-bold text-xs cursor-pointer"
            >
              <span className="flex items-center gap-2 uppercase tracking-wider text-[11px]">
                <Compass className="w-4 h-4 text-[var(--a)]" />
                <span>{t('Services', 'Services')}</span>
              </span>
              <ChevronDown className={`w-4 h-4 transition-transform ${openAccordions.services ? 'rotate-180' : ''}`} />
            </button>
            {openAccordions.services && (
              <div className="p-2 pt-0 space-y-1 border-t border-[var(--line)]">
                {navLinks.map((item) => {
                  const Icon = item.icon;
                  const isActive = item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={onClose}
                      className={`min-h-[44px] flex items-center justify-between px-3 rounded-xl font-semibold transition ${isActive
                        ? 'bg-[var(--mint)] text-[var(--gd)] font-bold'
                        : 'text-[var(--ink)] hover:bg-[var(--card)]'
                        }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon className="w-4 h-4 text-[var(--a)]" />
                        <span>{item.label}</span>
                      </span>
                      <ArrowRight className="w-3.5 h-3.5 text-[var(--mut)]" />
                    </Link>
                  );
                })}
                {drawerHeaderCfg.mobileCustomLinks
                  .filter((item) => item.visible)
                  .map((item) => (
                    <Link
                      key={item.id}
                      href={item.href}
                      onClick={onClose}
                      className="min-h-[44px] flex items-center justify-between px-3 rounded-xl font-semibold text-[var(--ink)] hover:bg-[var(--card)] transition"
                    >
                      <span className="flex items-center gap-2.5">
                        <ExternalLink className="w-4 h-4 text-[var(--a)]" />
                        <span>{t(item.labelEn, item.labelUr || item.labelEn)}</span>
                      </span>
                      <ArrowRight className="w-3.5 h-3.5 text-[var(--mut)]" />
                    </Link>
                  ))}
              </div>
            )}
          </div>

          {/* PARTNER & HOST PORTALS */}
          {drawerHeaderCfg.controls.showMobilePortalsSection && (
          <div className="border border-[var(--line)] rounded-2xl overflow-hidden bg-[var(--bg)]">
            <button
              type="button"
              onClick={() => toggleAccordion('portals')}
              className="w-full flex items-center justify-between p-3.5 text-[var(--ink)] font-bold text-xs cursor-pointer"
            >
              <span className="flex items-center gap-2 uppercase tracking-wider text-[11px]">
                <Briefcase className="w-4 h-4 text-[var(--a)]" />
                <span>{t('Partner & Host Portals', 'GoRido se kamayein')}</span>
              </span>
              <ChevronDown className={`w-4 h-4 transition-transform ${openAccordions.portals ? 'rotate-180' : ''}`} />
            </button>
            {openAccordions.portals && (
              <div className="p-2 pt-0 space-y-1.5 border-t border-[var(--line)]">
                <Link
                  href="/lister?tab=add_vehicle&step=1"
                  onClick={onClose}
                  className="min-h-[44px] flex items-center justify-between px-3 rounded-xl bg-[var(--card)] border border-[var(--line)] font-bold text-[var(--ink)]"
                >
                  <span>{t('Post your car', 'Gaari lagayein')}</span>
                  <ArrowRight className="w-3.5 h-3.5 text-[var(--a)]" />
                </Link>
                <Link
                  href="/driver"
                  onClick={onClose}
                  className="min-h-[44px] flex items-center justify-between px-3 rounded-xl bg-[var(--card)] border border-[var(--line)] font-bold text-[var(--ink)]"
                >
                  <span>{t('Driver portal', 'Driver portal')}</span>
                  <ArrowRight className="w-3.5 h-3.5 text-[#0271A9]" />
                </Link>
                <Link
                  href="/intercity"
                  onClick={onClose}
                  className="min-h-[44px] flex items-center justify-between px-3 rounded-xl bg-[var(--card)] border border-[var(--line)] font-bold text-[var(--ink)]"
                >
                  <span>{t('City to city operator', 'City to city portal')}</span>
                  <ArrowRight className="w-3.5 h-3.5 text-[#0B7A71]" />
                </Link>
                <Link
                  href="/provider"
                  onClick={onClose}
                  className="min-h-[44px] flex items-center justify-between px-3 rounded-xl bg-[var(--card)] border border-[var(--line)] font-bold text-[var(--ink)]"
                >
                  <span>{t('Pick & drop / Movers', 'Van aur Movers portal')}</span>
                  <ArrowRight className="w-3.5 h-3.5 text-[#6D32D9]" />
                </Link>
              </div>
            )}
          </div>
          )}

          {/* PREFERENCES (Country & Currency) */}
          <div className="border border-[var(--line)] rounded-2xl overflow-hidden bg-[var(--bg)]">
            <button
              type="button"
              onClick={() => toggleAccordion('preferences')}
              className="w-full flex items-center justify-between p-3.5 text-[var(--ink)] font-bold text-xs cursor-pointer"
            >
              <span className="flex items-center gap-2 uppercase tracking-wider text-[11px]">
                <Globe className="w-4 h-4 text-[var(--a)]" />
                <span>{t('Preferences', 'Mulk aur Currency')}</span>
              </span>
              <span className="text-[11px] font-mono font-bold text-[var(--a)]">
                {currentCountry.code} · {ctxCurrency.code}
              </span>
            </button>
            {openAccordions.preferences && (
              <div className="p-3 pt-2 space-y-3 border-t border-[var(--line)]">
                <div className="grid grid-cols-2 gap-1.5">
                  {COUNTRIES.map((c) => {
                    const isSelected = c.code === currentCountry.code;
                    return (
                      <button
                        key={c.code}
                        type="button"
                        onClick={() => {
                          if (onCountryChange) onCountryChange(c);
                          else ctxSetCountry(c);
                        }}
                        className={`min-h-[40px] px-2.5 rounded-xl text-left flex items-center justify-between text-xs border cursor-pointer ${isSelected
                          ? 'bg-[var(--g)] text-white border-[var(--g)] font-bold'
                          : 'bg-[var(--card)] text-[var(--ink)] border-[var(--line)]'
                          }`}
                      >
                        <span className="truncate">
                          {c.flag} {c.name}
                        </span>
                        {isSelected && <Check className="w-3.5 h-3.5 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {SUPPORTED_CURRENCIES.map((curr) => {
                    const active = curr.code === ctxCurrency.code;
                    return (
                      <button
                        key={curr.code}
                        type="button"
                        onClick={() => ctxSetCurrency(curr)}
                        className={`min-h-[40px] px-2 rounded-xl text-center text-xs font-bold border cursor-pointer ${active
                          ? 'bg-[var(--g)] text-white border-[var(--g)]'
                          : 'bg-[var(--card)] text-[var(--ink)] border-[var(--line)]'
                          }`}
                      >
                        {curr.symbol} {curr.code}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* SUPPORT & LEGAL */}
          {drawerHeaderCfg.controls.showMobileSupportSection && (
          <div className="border border-[var(--line)] rounded-2xl overflow-hidden bg-[var(--bg)]">
            <button
              type="button"
              onClick={() => toggleAccordion('support')}
              className="w-full flex items-center justify-between p-3.5 text-[var(--ink)] font-bold text-xs cursor-pointer"
            >
              <span className="flex items-center gap-2 uppercase tracking-wider text-[11px]">
                <HelpCircle className="w-4 h-4 text-[var(--a)]" />
                <span>{t('Support & Legal', 'Madad aur Qawaneen')}</span>
              </span>
              <ChevronDown className={`w-4 h-4 transition-transform ${openAccordions.support ? 'rotate-180' : ''}`} />
            </button>
            {openAccordions.support && (
              <div className="p-2 pt-0 space-y-1 border-t border-[var(--line)]">
                <Link
                  href="/help"
                  onClick={onClose}
                  className="min-h-[42px] flex items-center justify-between px-3 rounded-xl text-[var(--ink)] font-semibold hover:bg-[var(--card)]"
                >
                  <span>{t('Help centre', 'Help centre')}</span>
                  <ArrowRight className="w-3.5 h-3.5 text-[var(--mut)]" />
                </Link>
                <Link
                  href="/report"
                  onClick={onClose}
                  className="min-h-[42px] flex items-center justify-between px-3 rounded-xl text-[var(--ink)] font-semibold hover:bg-[var(--card)]"
                >
                  <span>{t('Report a problem', 'Masla batayein')}</span>
                  <ArrowRight className="w-3.5 h-3.5 text-[var(--mut)]" />
                </Link>
                <Link
                  href="/legal"
                  onClick={onClose}
                  className="min-h-[42px] flex items-center justify-between px-3 rounded-xl text-[var(--ink)] font-semibold hover:bg-[var(--card)]"
                >
                  <span>{t('Terms & Privacy', 'Shartein aur Privacy')}</span>
                  <ArrowRight className="w-3.5 h-3.5 text-[var(--mut)]" />
                </Link>
              </div>
            )}
          </div>
          )}

          {!isStandalone && drawerHeaderCfg.controls.showInstallAppPrompt && (
            <button
              type="button"
              onClick={() => {
                if (typeof window !== 'undefined') {
                  window.dispatchEvent(new Event('safarpk_trigger_pwa_install'));
                }
              }}
              className="w-full min-h-[46px] px-3 rounded-2xl bg-[var(--mint)] text-[var(--gd)] text-xs font-heading font-bold flex items-center justify-center gap-2 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>{t('Install App', 'GoRido App install karein')}</span>
            </button>
          )}
        </div>

        {/* Drawer Footer */}
        <div className="p-3.5 border-t border-[var(--line)] bg-[var(--bg)] shrink-0 text-[var(--mut)] text-xs flex items-center justify-between">
          <Link href="/help" onClick={onClose} className="font-semibold hover:text-[var(--ink)]">
            {t('Help centre', 'Help centre')}
          </Link>
          <Link href="/report" onClick={onClose} className="text-[var(--a)] font-bold flex items-center gap-1">
            <Phone className="w-3.5 h-3.5" />
            <span>{t('Support', 'Support')}</span>
          </Link>
        </div>
      </div>
    </div>,
    document.body
  );
}
