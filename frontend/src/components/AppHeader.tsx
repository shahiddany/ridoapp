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
  Bell,
  MessageSquare,
  Bookmark,
  Sparkles,
  UserCheck,
  Bus,
  Truck,
  Menu,
  X,
  Car,
  Coins,
  ArrowRight,
  Phone,
  Check,
  WifiOff,
  Wifi,
  Compass,
  Briefcase,
  HelpCircle,
  Download,
  KeyRound,
} from 'lucide-react';
import { COUNTRIES, CountryInfo, SUPPORTED_CURRENCIES, CurrencyInfo } from '@/data/countries';
import { getActiveUser, RegisteredUser, logoutActiveUser, getUserDashboardPath } from '@/data/userAuth';
import { getUserUnreadMessageCount } from '@/data/chatEngine';
import { useCountry } from '@/app/context/CountryContext';
import { useSettings } from '@/app/context/SettingsContext';
import { getSiteBranding, DEFAULT_BRANDING, SiteBranding } from '@/data/branding';
import { checkIsAppInstalled } from '@/data/offlineCache';
import { MobilePullToRefresh } from '@/components/MobilePullToRefresh';
import { OfflineStatusBanner } from '@/components/OfflineStatusBanner';
import { NotificationBellButton } from '@/components/NotificationBellButton';

interface AppHeaderProps {
  currentCountry?: CountryInfo;
  onCountryChange?: (c: CountryInfo) => void;
  accentColor?: string;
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
  accentColor = '#0B6B4F',
}: AppHeaderProps) {
  const pathname = usePathname();
  const {
    country: ctxCountry,
    setCountry: ctxSetCountry,
    currency: ctxCurrency,
    setCurrency: ctxSetCurrency,
  } = useCountry();
  const { isCategoryActive } = useSettings();

  const [activeUser, setActiveUserState] = useState<RegisteredUser | null>(null);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [mounted, setMounted] = useState(false);
  const [showCountryMenu, setShowCountryMenu] = useState(false);
  const [showCurrencyMenu, setShowCurrencyMenu] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [showMobileUserMenu, setShowMobileUserMenu] = useState(false);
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
            (policy.mode === 'SPECIFIC_PARTNERS' && Array.isArray(policy.allowedUserIds) && policy.allowedUserIds.includes(activeUser.id)) ||
            (policy.mode === 'AFTER_DAYS_UNSUBSCRIBED' &&
              !data.subscriptions.some((s: any) => s.status === 'ACTIVE') &&
              (Date.now() - (activeUser.registeredAt ? new Date(activeUser.registeredAt).getTime() : Date.now())) / 86400000 >= Number(policy.afterDays || 3));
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
      .catch(() => {});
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
    } catch {}
    setClaimingFree7Days(false);
  };

  const userMenuRef = useRef<HTMLDivElement>(null);
  const mobileUserMenuRef = useRef<HTMLDivElement>(null);
  const countryMenuRef = useRef<HTMLDivElement>(null);
  const currencyMenuRef = useRef<HTMLDivElement>(null);

  // Close menus when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node;
      if (userMenuRef.current && !userMenuRef.current.contains(target)) {
        setShowUserMenu(false);
      }
      if (mobileUserMenuRef.current && !mobileUserMenuRef.current.contains(target)) {
        setShowMobileUserMenu(false);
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
    setMounted(true);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
    };
  }, []);

  // Sync active user & unread messages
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

  // Sync site branding and logos
  useEffect(() => {
    setBranding(getSiteBranding());
    const handleBrandingChange = (e: any) => {
      setBranding(e.detail || getSiteBranding());
    };
    window.addEventListener('safarpk_branding_changed', handleBrandingChange);
    return () => {
      window.removeEventListener('safarpk_branding_changed', handleBrandingChange);
    };
  }, []);

  // Close mobile drawer on route change
  useEffect(() => {
    setMobileDrawerOpen(false);
  }, [pathname]);

  // Prevent background scroll when mobile drawer is open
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
    { label: 'Rent a car', href: '/cars', icon: Car, category: 'carRental' as const },
    { label: isPakistan ? 'Hire a driver' : 'Hire a captain', href: '/drivers', icon: UserCheck, category: 'hireDriver' as const },
    { label: 'City to city', href: '/city-to-city', icon: Car, category: 'cityToCity' as const },
    { label: 'Pick & drop', href: '/shuttles', icon: Bus, category: 'pickAndDrop' as const },
    { label: isPakistan ? 'Home shifting' : 'Moving & cargo', href: '/movers', icon: Truck, category: 'homeShifting' as const },
  ].filter((link) => isCategoryActive(link.category));

  // Dynamic Role-Aware Listing Action Button Config
  const getListingButtonConfig = () => {
    if (!activeUser) {
      return {
        label: 'Post a Service',
        href: '/register',
        icon: PlusCircle,
        visible: true,
      };
    }

    const role = (activeUser.role || '').toUpperCase();

    if (role === 'CUSTOMER' || role === 'SUPER_ADMIN' || role === 'AGENT') {
      return {
        label: '',
        href: '',
        icon: PlusCircle,
        visible: false,
      };
    }

    if (role === 'DRIVER') {
      return {
        label: 'Offer Driving Service',
        href: '/driver?tab=availability',
        icon: UserCheck,
        visible: true,
      };
    }

    if (role === 'PROVIDER') {
      if (activeUser.providerSubtype === 'COMMERCIAL_CARGO') {
        return {
          label: 'List Cargo Service',
          href: '/provider?mode=commercial_cargo&tab=pricing',
          icon: Truck,
          visible: true,
        };
      }
      if (activeUser.providerSubtype === 'CITY_TO_CITY') {
        return {
          label: 'Post Intercity Route',
          href: '/intercity?tab=routes&action=new',
          icon: Car,
          visible: true,
        };
      }
      return {
        label: 'List Pick & Drop Route',
        href: '/provider?mode=pick_and_drop&tab=routes',
        icon: Bus,
        visible: true,
      };
    }

    // Default for LISTER
    return {
      label: 'List your vehicle',
      href: '/lister?tab=add_vehicle&step=1',
      icon: PlusCircle,
      visible: true,
    };
  };

  const listingBtn = getListingButtonConfig();
  const ListingBtnIcon = listingBtn.icon;

  const getListingBtnStyle = () => {
    if (!activeUser) {
      return 'bg-emerald-50 text-emerald-800 border-emerald-200/90 hover:bg-emerald-100';
    }
    const role = (activeUser.role || '').toUpperCase();
    if (role === 'PROVIDER') {
      if (activeUser.providerSubtype === 'COMMERCIAL_CARGO') {
        return 'bg-orange-50 text-[#C2410C] border-orange-200/90 hover:bg-orange-100';
      }
      if (activeUser.providerSubtype === 'CITY_TO_CITY') {
        return 'bg-teal-50 text-teal-800 border-teal-200/90 hover:bg-teal-100';
      }
      return 'bg-violet-50 text-violet-800 border-violet-200/90 hover:bg-violet-100';
    }
    if (role === 'DRIVER') {
      return 'bg-blue-50 text-blue-800 border-blue-200/90 hover:bg-blue-100';
    }
    return 'bg-emerald-50 text-emerald-800 border-emerald-200/90 hover:bg-emerald-100';
  };

  return (
    <>
      <header
        style={{ zIndex: 1000, position: 'sticky', top: 0 }}
        className="sticky top-0 z-[1000] bg-white/95 backdrop-blur-md border-b border-slate-200/80 shadow-2xs font-sans transition-all"
      >
      {/* ========================================================================= */}
      {/* 1. DESKTOP HEADER                                                        */}
      {/* ========================================================================= */}
      <div className="hidden xl:flex w-full max-w-[1360px] mx-auto px-3 lg:px-6 h-16 items-center justify-between gap-2">
        {/* Brand Logo & Desktop Nav Links */}
        <div className="flex items-center gap-3 lg:gap-6 xl:gap-8 shrink-0">
          <Link href="/" className="flex items-center gap-2 sm:gap-2.5 shrink-0 group">
            {branding.desktopLogoUrl ? (
              <img
                src={branding.desktopLogoUrl}
                alt={branding.portalName || 'Rido'}
                className="h-9 w-auto max-w-[200px] object-contain transition-transform duration-200 group-hover:scale-102"
              />
            ) : (
              <>
                <span
                  className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl text-white flex items-center justify-center font-extrabold text-base sm:text-lg shadow-sm transition-transform duration-200 group-hover:scale-105 shrink-0"
                  style={{ backgroundColor: accentColor }}
                >
                  {(branding.portalName || 'Rido').charAt(0).toUpperCase()}
                </span>
                <div className="flex flex-col shrink-0">
                  <span className="font-heading font-black text-lg sm:text-[22px] tracking-tight text-[#101828] leading-none shrink-0 whitespace-nowrap">
                    {branding.portalName || 'Rido'}
                  </span>
                  <span className="text-[9px] font-bold text-slate-400 tracking-wider uppercase mt-0.5 hidden xl:block">
                    Mobility Portal
                  </span>
                </div>
              </>
            )}
          </Link>

          {/* Desktop Nav Links */}
          <nav
            aria-label="Main"
            className="flex items-center gap-1 lg:gap-1.5 xl:gap-2 min-w-0"
          >
            {navLinks.map((item) => {
              const isActive =
                item.href === '/'
                  ? pathname === '/'
                  : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`whitespace-nowrap px-3 lg:px-3.5 py-1.5 rounded-full text-[13px] lg:text-[14px] font-semibold transition-all duration-150 ${
                    isActive
                      ? 'text-white shadow-xs font-bold'
                      : 'text-slate-600 hover:text-slate-950 hover:bg-slate-100'
                  }`}
                  style={isActive ? { backgroundColor: accentColor } : undefined}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Right Section */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          {/* 1. Country Selector Dropdown */}
          <div className="relative" ref={countryMenuRef} style={{ zIndex: 1050 }}>
            <button
              type="button"
              onClick={() => {
                setShowCountryMenu(!showCountryMenu);
                setShowCurrencyMenu(false);
                setShowUserMenu(false);
              }}
              className="flex items-center gap-1 sm:gap-1.5 h-8 sm:h-10 px-2 sm:px-3 rounded-full border border-slate-200 bg-white text-xs sm:text-[13px] font-semibold text-slate-700 hover:bg-slate-50 hover:border-slate-300 shadow-2xs transition cursor-pointer whitespace-nowrap shrink-0"
              title="Select Operating Country"
            >
              <Globe className="w-3.5 h-3.5 text-[#0B6B4F] shrink-0" />
              <span className="hidden 2xl:inline font-semibold">
                {selectedCountry.name}
              </span>
              <span className="font-extrabold text-[11px] sm:text-xs text-slate-800 shrink-0">
                {selectedCountry.code}
              </span>
              <ChevronDown className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-slate-400 shrink-0" />
            </button>

            {showCountryMenu && (
              <div style={{ zIndex: 1100 }} className="absolute top-full mt-2 left-0 w-64 max-w-[280px] bg-white border border-slate-200 rounded-2xl shadow-xl py-2 z-[1050] animate-in fade-in slide-in-from-top-1 duration-150">
                <div className="px-4 py-2 border-b border-slate-100 flex items-center justify-between">
                  <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                    Select Country
                  </p>
                  <span className="text-[10px] bg-emerald-50 text-emerald-800 font-bold px-1.5 py-0.5 rounded">
                    Global Network
                  </span>
                </div>
                <div className="max-h-64 overflow-y-auto divide-y divide-slate-50">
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
                      className={`w-full text-left px-4 py-2.5 text-xs sm:text-sm flex items-center justify-between hover:bg-slate-50 transition cursor-pointer ${
                        c.code === selectedCountry.code
                          ? 'bg-[#E9F3EE] text-[#08513C] font-bold'
                          : 'text-[#344054]'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <span className="text-base">{c.flag}</span>
                        <span>{c.name}</span>
                      </span>
                      {c.isLive ? (
                        <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100/70 px-2 py-0.5 rounded-full">
                          Live Fleet
                        </span>
                      ) : (
                        <span className="text-[10px] font-semibold text-slate-400 bg-slate-100 px-2 py-0.5 rounded-full">
                          Coming Soon
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* 2. Independent Currency Selector Dropdown */}
          <div className="relative" ref={currencyMenuRef} style={{ zIndex: 1050 }}>
            <button
              type="button"
              onClick={() => {
                setShowCurrencyMenu(!showCurrencyMenu);
                setShowCountryMenu(false);
                setShowUserMenu(false);
              }}
              className="flex items-center gap-1 sm:gap-1.5 h-8 sm:h-10 px-2 sm:px-3 rounded-full border border-slate-200 bg-white text-xs sm:text-[13px] font-bold text-slate-800 hover:bg-slate-50 hover:border-slate-300 shadow-2xs transition cursor-pointer whitespace-nowrap shrink-0"
              title="Display Currency (Live Auto-Conversion)"
            >
              <span className="text-xs text-emerald-700 font-extrabold shrink-0">{ctxCurrency.symbol}</span>
              <span className="font-mono text-[10px] sm:text-[11px] font-extrabold text-slate-800 shrink-0">
                {ctxCurrency.code}
              </span>
              <ChevronDown className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-slate-400 shrink-0" />
            </button>

            {showCurrencyMenu && (
              <div style={{ zIndex: 1100 }} className="absolute top-full mt-2 left-0 w-72 max-w-[300px] bg-white border border-slate-200 rounded-2xl shadow-xl py-2 z-[1050] animate-in fade-in slide-in-from-top-1 duration-150">
                <div className="px-4 py-2 border-b border-slate-100 flex items-center justify-between">
                  <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                    Select Currency
                  </p>
                  <span className="text-[10px] text-slate-400">Live Converted</span>
                </div>
                <div className="max-h-64 overflow-y-auto divide-y divide-slate-50">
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
                        className={`w-full text-left px-4 py-2.5 text-xs sm:text-sm flex items-center justify-between hover:bg-slate-50 transition cursor-pointer ${
                          active ? 'bg-[#E9F3EE] text-[#08513C] font-bold' : 'text-[#344054]'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <span className="text-base">{curr.flag}</span>
                          <div>
                            <p className="font-semibold text-slate-800 leading-tight">
                              {curr.name}
                            </p>
                            <p className="text-[10px] text-slate-400">
                              {curr.code === 'PKR' ? 'Base marketplace rate' : `1 ${curr.code} ≈ Rs ${curr.rateToPkr}`}
                            </p>
                          </div>
                        </div>
                        <span className="font-mono text-xs font-bold text-slate-700">
                          {curr.symbol} {curr.code}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Dynamic Role-Aware Listing Action Button */}
          {listingBtn.visible && (
            <Link
              href={listingBtn.href}
              className={`hidden sm:inline-flex items-center gap-1.5 h-8 sm:h-10 px-3 sm:px-4 rounded-full border text-xs sm:text-[13px] font-bold transition shadow-2xs whitespace-nowrap shrink-0 ${getListingBtnStyle()}`}
            >
              <ListingBtnIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              <span>{listingBtn.label}</span>
            </Link>
          )}

          {/* Desktop Notification Bell */}
          <NotificationBellButton activeUser={activeUser} />

          {/* User Auth / Profile Dropdown (Desktop) */}
          {activeUser ? (
            <div className="relative" ref={userMenuRef} style={{ zIndex: 1050 }}>
              <button
                type="button"
                onClick={() => {
                  setShowUserMenu(!showUserMenu);
                  setShowCountryMenu(false);
                  setShowCurrencyMenu(false);
                }}
                className="flex items-center gap-2 h-8 sm:h-10 px-2 sm:px-3 rounded-full border border-slate-200 bg-white hover:bg-slate-50 shadow-2xs transition cursor-pointer shrink-0"
              >
                <div className="relative">
                  {activeUser.avatarUrl ? (
                    <img
                      src={activeUser.avatarUrl}
                      alt={activeUser.name}
                      className="w-7 h-7 sm:w-7.5 sm:h-7.5 rounded-full object-cover shadow-xs"
                    />
                  ) : (
                    <span
                      className="w-7 h-7 sm:w-7.5 sm:h-7.5 rounded-full text-white text-[11px] font-black flex items-center justify-center shadow-xs"
                      style={{ backgroundColor: accentColor }}
                    >
                      {activeUser.name.slice(0, 2).toUpperCase()}
                    </span>
                  )}
                  <span className="absolute -bottom-0.5 -right-0.5 w-2 h-2 rounded-full bg-emerald-500 ring-2 ring-white" />
                </div>
                <span className="hidden xl:inline text-xs font-bold text-[#101828] max-w-[100px] truncate">
                  {activeUser.name}
                </span>
                <ChevronDown className="w-3 h-3 text-slate-400" />
              </button>

              {showUserMenu && (
                <div style={{ zIndex: 1100 }} className="absolute top-full mt-2 right-0 w-56 max-w-[240px] bg-white border border-slate-200 rounded-2xl shadow-xl py-2 z-[1050] animate-in fade-in slide-in-from-top-1 duration-150">
                  <div className="px-4 py-2 border-b border-slate-100">
                    <p className="text-sm font-bold text-[#101828] truncate">
                      {activeUser.name}
                    </p>
                    <p className="text-xs text-slate-500">{activeUser.phone}</p>
                    <span className="inline-block mt-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#E9F3EE] text-[#0B6B4F]">
                      {activeUser.role}
                    </span>
                  </div>

                  <Link
                    href={getDashboardHref(activeUser.role, activeUser?.providerSubtype)}
                    onClick={() => setShowUserMenu(false)}
                    className="flex items-center gap-2.5 px-4 py-2 text-sm text-[#344054] hover:bg-[#F7F8FA] transition font-semibold"
                  >
                    <User className="w-4 h-4 text-[#0B6B4F]" />
                    <span>My Dashboard</span>
                  </Link>

                  <Link
                    href="/inbox"
                    onClick={() => setShowUserMenu(false)}
                    className="flex items-center gap-2.5 px-4 py-2 text-sm text-[#344054] hover:bg-[#F7F8FA] transition"
                  >
                    <MessageSquare className="w-4 h-4 text-slate-500" />
                    <span>Messages</span>
                  </Link>

                  <Link
                    href="/saved"
                    onClick={() => setShowUserMenu(false)}
                    className="flex items-center gap-2.5 px-4 py-2 text-sm text-[#344054] hover:bg-[#F7F8FA] transition"
                  >
                    <Bookmark className="w-4 h-4 text-slate-500" />
                    <span>Saved Items</span>
                  </Link>

                  <Link
                    href="/settings"
                    onClick={() => setShowUserMenu(false)}
                    className="flex items-center gap-2.5 px-4 py-2 text-sm text-[#344054] hover:bg-[#F7F8FA] transition"
                  >
                    <Sparkles className="w-4 h-4 text-slate-500" />
                    <span>Settings & Profile</span>
                  </Link>

                  <Link
                    href="/demo-accounts"
                    onClick={() => setShowUserMenu(false)}
                    className="flex items-center gap-2.5 px-4 py-2 text-sm text-[#0B6B4F] hover:bg-[#E9F3EE] transition font-semibold"
                  >
                    <KeyRound className="w-4 h-4 text-[#0B6B4F]" />
                    <span>Test Accounts (Demo)</span>
                  </Link>

                  <div className="border-t border-slate-100 my-1" />

                  <button
                    type="button"
                    onClick={async () => {
                      await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' }).catch(() => {});
                      logoutActiveUser();
                      setActiveUserState(null);
                      setShowUserMenu(false);
                      window.location.href = '/';
                    }}
                    className="w-full text-left flex items-center gap-2.5 px-4 py-2 text-sm text-red-600 hover:bg-red-50 transition font-medium cursor-pointer"
                  >
                    <LogOut className="w-4 h-4 text-red-500" />
                    <span>Log Out</span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            <Link
              href="/login"
              className="flex items-center gap-1.5 sm:gap-2 h-8 sm:h-10 px-2.5 sm:px-4 rounded-full bg-[#101828] text-white text-xs sm:text-[14px] font-bold hover:bg-slate-800 shadow-xs transition shrink-0 whitespace-nowrap"
            >
              <User className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              <span>Sign in</span>
            </Link>
          )}
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 2. MOBILE HEADER (Clean 3-Lines Icon Left, Logo Center, Account Right)    */}
      {/* ========================================================================= */}
      <div className="flex xl:hidden h-15 items-center justify-between px-3 w-full">
        {/* Left: 3-lines Menu Icon Button */}
        <button
          type="button"
          onClick={() => setMobileDrawerOpen(true)}
          className="w-9 h-9 rounded-xl flex items-center justify-center bg-slate-100/90 hover:bg-slate-200 active:scale-95 text-slate-800 transition cursor-pointer shrink-0 shadow-2xs border border-slate-200/60"
          aria-label="Open Navigation Drawer"
        >
          <Menu className="w-5 h-5 text-slate-800" />
        </button>

        {/* Center: Brand Logo (Always perfectly centered) */}
        <Link href="/" className="flex items-center justify-center group shrink-0 max-w-[170px]">
          {branding.mobileLogoUrl ? (
            <img
              src={branding.mobileLogoUrl}
              alt={branding.portalName || 'Rido'}
              className="h-8 max-h-8 w-auto max-w-[140px] object-contain"
            />
          ) : branding.desktopLogoUrl ? (
            <img
              src={branding.desktopLogoUrl}
              alt={branding.portalName || 'Rido'}
              className="h-8 max-h-8 w-auto max-w-[140px] object-contain"
            />
          ) : (
            <div className="flex items-center gap-2">
              <span
                className="w-7 h-7 rounded-xl text-white flex items-center justify-center font-extrabold text-sm shadow-xs shrink-0"
                style={{ backgroundColor: accentColor }}
              >
                {(branding.portalName || 'Rido').charAt(0).toUpperCase()}
              </span>
              <span className="font-heading font-black text-lg tracking-tight text-[#101828] leading-none whitespace-nowrap">
                {branding.portalName || 'Rido'}
              </span>
            </div>
          )}
        </Link>

        {/* Right: Notification Bell + User Profile Avatar / Initials */}
        <div className="flex items-center gap-2 shrink-0">
          <NotificationBellButton activeUser={activeUser} />

          <Link
            href={activeUser ? getDashboardHref(activeUser.role, activeUser?.providerSubtype) : '/login'}
            aria-label="My account"
            className="w-9 h-9 rounded-full text-white font-black text-xs flex items-center justify-center shadow-xs transition active:scale-95 hover:ring-2 hover:ring-emerald-400"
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

      {/* Mobile Animated Pull-to-Refresh Car below header (In-flow, pushes content down) */}
      <MobilePullToRefresh />

      {/* Dynamic Offline / Back Online Status Banner (In-flow, pushes content down) */}
      <OfflineStatusBanner />

      {/* Partner-Only 2-Day Expiry Warning / 7-Day Free Ads Claim Top Notification Bar */}
      {partnerExpiryAlert && (
        <div
          className={`px-4 py-2 text-xs font-bold flex flex-wrap items-center justify-center gap-3 border-t ${
            partnerExpiryAlert.type === 'CLAIM_7_DAYS'
              ? 'bg-emerald-700 text-white border-emerald-800'
              : 'bg-amber-50 text-amber-950 border-amber-200'
          }`}
        >
          <span>
            {partnerExpiryAlert.type === 'CLAIM_7_DAYS'
              ? '🎉 Congratulations! You have won 7 Days Free Ads Listing — claim now to keep your listings live!'
              : '⚠️ Your subscription will end in 2 days. Please renew your monthly subscription payment to keep your listings active.'}
          </span>
          {partnerExpiryAlert.type === 'CLAIM_7_DAYS' ? (
            <button
              type="button"
              disabled={claimingFree7Days}
              onClick={handleClaimFree7Days}
              className="px-3 py-1 rounded-lg bg-white text-emerald-800 font-extrabold text-[11px] cursor-pointer disabled:opacity-50"
            >
              {claimingFree7Days ? 'Activating...' : '🎁 Claim 7 Days Free Ads'}
            </button>
          ) : (
            <Link
              href="/subscription"
              className="px-3 py-1 rounded-lg bg-amber-900 text-white font-extrabold text-[11px]"
            >
              Renew Subscription
            </Link>
          )}
        </div>
      )}
    </header>

    {/* First-Time Partner 7-Day Free Trial Congratulations Popup with Confetti */}
    {showTrialOfferConfetti && (
      <div className="fixed inset-0 z-[10001] bg-black/55 backdrop-blur-xs flex items-center justify-center p-4">
        <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border-2 border-emerald-400 space-y-4 text-center relative overflow-hidden">
          <div className="text-4xl animate-bounce">🎊🎉✨</div>
          <h3 className="font-heading font-black text-xl text-slate-900">
            Congratulations! You Got 7 Days Free!
          </h3>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
            You have unlocked a complimentary <strong>7-Day Free Trial</strong> on Rido. Activate it now on the subscription page to start publishing your listings for Rs. 0!
          </p>
          <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
            <Link
              href="/subscription"
              onClick={() => setShowTrialOfferConfetti(false)}
              className="flex-1 h-11 rounded-xl bg-[#0B6B4F] hover:bg-[#08513C] text-white font-bold text-xs flex items-center justify-center"
            >
              🎁 Claim 7-Day Free Trial
            </Link>
            <button
              type="button"
              onClick={() => setShowTrialOfferConfetti(false)}
              className="h-11 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    )}

    {/* Partner-Only Expiry / 7-Day Free Bonus Popup on Page Refresh */}
    {partnerExpiryAlert && showExpiryPopup && (
      <div className="fixed inset-0 z-[10000] bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
        <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4 text-center">
          <div className="text-3xl">
            {partnerExpiryAlert.type === 'CLAIM_7_DAYS' ? '🎉' : '⏳'}
          </div>
          <h3 className="font-heading font-black text-lg text-slate-900">
            {partnerExpiryAlert.type === 'CLAIM_7_DAYS'
              ? 'Congratulations! You Have Won 7 Days Free Ads Listing!'
              : 'Your Subscription Will End in 2 Days'}
          </h3>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
            {partnerExpiryAlert.type === 'CLAIM_7_DAYS'
              ? 'Your subscription has expired, and you have unlocked a special 7-day free ads bonus! Click below to avail it now and keep your listings live.'
              : 'Your subscription will end in 2 days. Please renew your monthly subscription payment so your listings stay active for customers.'}
          </p>
          <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
            {partnerExpiryAlert.type === 'CLAIM_7_DAYS' ? (
              <button
                type="button"
                disabled={claimingFree7Days}
                onClick={handleClaimFree7Days}
                className="flex-1 h-11 rounded-xl bg-[#0B6B4F] hover:bg-[#08513C] text-white font-bold text-xs cursor-pointer disabled:opacity-50"
              >
                {claimingFree7Days ? 'Claiming...' : '🎁 Avail 7 Days Free Ads'}
              </button>
            ) : (
              <Link
                href="/subscription"
                onClick={() => setShowExpiryPopup(false)}
                className="flex-1 h-11 rounded-xl bg-[#0B6B4F] hover:bg-[#08513C] text-white font-bold text-xs flex items-center justify-center"
              >
                Renew Monthly Subscription
              </Link>
            )}
            <button
              type="button"
              onClick={() => setShowExpiryPopup(false)}
              className="h-11 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs cursor-pointer"
            >
              Later
            </button>
          </div>
        </div>
      </div>
    )}

    {/* ========================================================================= */}
    {/* 3. MOBILE SLIDING DRAWER (Portal to document.body, Full Viewport, Solid) */}
    {/* ========================================================================= */}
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
  accentColor = '#0B6B4F',
}: MobileNavigationDrawerProps) {
  const pathname = usePathname();
  const {
    country: ctxCountry,
    setCountry: ctxSetCountry,
    currency: ctxCurrency,
    setCurrency: ctxSetCurrency,
  } = useCountry();
  const { isCategoryActive } = useSettings();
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
    const handleAuthChange = () => {
      setActiveUserState(getActiveUser());
    };
    window.addEventListener('safarpk_auth_state_changed', handleAuthChange);
    return () => {
      window.removeEventListener('safarpk_auth_state_changed', handleAuthChange);
    };
  }, [propActiveUser]);

  useEffect(() => {
    if (propBranding) {
      setBranding(propBranding);
    } else {
      setBranding(getSiteBranding());
    }
    const handleBrandingChange = (e: any) => {
      setBranding(e.detail || getSiteBranding());
    };
    window.addEventListener('safarpk_branding_changed', handleBrandingChange);
    return () => {
      window.removeEventListener('safarpk_branding_changed', handleBrandingChange);
    };
  }, [propBranding]);

  // Close mobile drawer on route change
  useEffect(() => {
    onClose();
  }, [pathname]);

  // Prevent background scroll when mobile drawer is open
  useEffect(() => {
    if (open) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [open]);

  if (!mounted) return null;

  const currentCountry = propSelectedCountry || ctxCountry || COUNTRIES[0];
  const isPakistan = currentCountry?.code === 'PK';

  const navLinks = [
    { label: 'Rent a car', href: '/cars', icon: Car, category: 'carRental' as const },
    { label: 'Drivers', href: '/drivers', icon: UserCheck, category: 'hireDriver' as const },
    { label: 'City to city', href: '/city-to-city', icon: Car, category: 'cityToCity' as const },
    { label: 'Pick & drop', href: '/shuttles', icon: Bus, category: 'pickAndDrop' as const },
    { label: isPakistan ? 'Home shifting' : 'Moving & cargo', href: '/movers', icon: Truck, category: 'homeShifting' as const },
  ].filter((link) => isCategoryActive(link.category));

  const firstName = activeUser?.name ? activeUser.name.trim().split(/\s+/)[0] : '';
  const getRoleBadge = (role?: string) => {
    if (role === 'CUSTOMER') return 'Customer Account';
    if (role === 'LISTER' || role === 'PROVIDER') return 'Professional Fleet Host / Business Partner';
    if (role === 'DRIVER') return 'Verified Captain / Driver';
    return 'Customer Account';
  };

  return createPortal(
    <div className={`xl:hidden ${open ? 'pointer-events-auto' : 'pointer-events-none'}`}>
      {/* Dark Backdrop Overlay */}
      <div
        className={`fixed inset-0 bg-black/60 backdrop-blur-xs z-[99998] transition-opacity duration-300 ease-in-out ${
          open ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Solid White Sliding Drawer Panel */}
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Navigation Menu"
        className={`fixed inset-y-0 left-0 w-[86vw] max-w-[340px] z-[99999] bg-white border-r border-slate-200 shadow-2xl flex flex-col transition-transform duration-300 ease-out transform ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Drawer Header with Logo & Close Button */}
        <div className="p-4 border-b border-slate-100 flex items-center justify-between shrink-0 bg-slate-50/80">
          <Link
            href="/"
            onClick={onClose}
            className="flex items-center gap-2 group"
          >
            {branding.mobileLogoUrl ? (
              <img
                src={branding.mobileLogoUrl}
                alt={branding.portalName || 'Rido'}
                className="h-7 w-auto max-w-[130px] object-contain"
              />
            ) : branding.desktopLogoUrl ? (
              <img
                src={branding.desktopLogoUrl}
                alt={branding.portalName || 'Rido'}
                className="h-7 w-auto max-w-[130px] object-contain"
              />
            ) : (
              <div className="flex items-center gap-2">
                <span
                  className="w-7 h-7 rounded-lg text-white flex items-center justify-center font-extrabold text-xs shadow-xs"
                  style={{ backgroundColor: accentColor }}
                >
                  {(branding.portalName || 'Rido').charAt(0).toUpperCase()}
                </span>
                <span className="font-heading font-black text-base text-[#101828]">
                  {branding.portalName || 'Rido'}
                </span>
              </div>
            )}
          </Link>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 active:scale-95 text-slate-600 flex items-center justify-center transition cursor-pointer"
            aria-label="Close menu"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Drawer Body with Collapsible Accordions */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
          {/* User Status Card & Auth Action Area */}
          {activeUser ? (
            <div className="p-3.5 rounded-2xl bg-gradient-to-br from-emerald-50/80 to-slate-50 border border-emerald-100 shadow-2xs space-y-2.5">
              <div className="space-y-1">
                <span className="text-[11px] font-semibold text-slate-500 block leading-tight">Welcome back,</span>
                <h4 className="font-heading font-black text-base text-[#101828] leading-tight">
                  {firstName}
                </h4>
                {/* Account role badge directly beneath first name */}
                <div>
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-[#E9F3EE] text-[#08513C] border border-[#CDE3D7]">
                    <ShieldCheck className="w-3 h-3 text-[#0B6B4F]" />
                    <span>{getRoleBadge(activeUser.role)}</span>
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-1.5 pt-1">
                <Link
                  href={getDashboardHref(activeUser.role, activeUser?.providerSubtype)}
                  onClick={onClose}
                  className="p-2 rounded-xl bg-white border border-slate-200 text-center font-bold text-slate-700 hover:bg-slate-50 transition flex items-center justify-center gap-1.5"
                >
                  <User className="w-3.5 h-3.5 text-[#0B6B4F]" />
                  <span>Dashboard</span>
                </Link>
                <Link
                  href="/inbox"
                  onClick={onClose}
                  className="p-2 rounded-xl bg-white border border-slate-200 text-center font-bold text-slate-700 hover:bg-slate-50 transition flex items-center justify-center gap-1.5"
                >
                  <MessageSquare className="w-3.5 h-3.5 text-slate-500" />
                  <span>Messages</span>
                </Link>
              </div>

              <div className="flex items-center justify-between pt-1 text-[11px]">
                <Link
                  href="/settings"
                  onClick={onClose}
                  className="text-slate-500 hover:text-slate-800 font-medium"
                >
                  Settings & Profile
                </Link>
                <button
                  type="button"
                  onClick={async () => {
                    await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' }).catch(() => {});
                    logoutActiveUser();
                    setActiveUserState(null);
                    onClose();
                    window.location.href = '/';
                  }}
                  className="text-rose-600 font-bold hover:underline cursor-pointer flex items-center gap-1"
                >
                  <LogOut className="w-3 h-3" />
                  <span>Log Out</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="p-3.5 rounded-2xl bg-gradient-to-br from-slate-900 to-slate-800 text-white shadow-md space-y-2.5">
              <div>
                <p className="font-extrabold text-sm text-white">Join {branding.portalName || 'Rido'}</p>
                <p className="text-[11px] text-slate-300">Book rides, list vehicles, or earn as a driver</p>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <Link
                  href="/login"
                  onClick={onClose}
                  className="py-2 px-3 rounded-xl bg-white text-[#101828] text-center font-extrabold text-xs shadow-xs hover:bg-slate-100 transition"
                >
                  Sign in
                </Link>
                <Link
                  href="/register"
                  onClick={onClose}
                  className="py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-center font-extrabold text-xs transition"
                >
                  Register
                </Link>
              </div>
            </div>
          )}

          {/* Quick Demo Test Accounts & Admin Portal Links (Hidden for regular Customers) */}
          {(!activeUser || activeUser.role === 'SUPER_ADMIN' || activeUser.role === 'AGENT') && (
            <div className="flex items-center gap-2">
              <Link
                href="/demo-accounts"
                onClick={onClose}
                className="flex-1 py-2 px-3 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-[#0B6B4F] text-center font-bold text-xs transition flex items-center justify-center gap-1.5"
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>Test Accounts (Demo)</span>
              </Link>
              {activeUser && (
                <Link
                  href={activeUser.role === 'AGENT' ? '/agent' : '/admin'}
                  onClick={onClose}
                  className="py-2 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-center font-bold text-xs transition flex items-center justify-center gap-1.5"
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                  <span>{activeUser.role === 'AGENT' ? 'Agent Desk' : 'Admin Panel'}</span>
                </Link>
              )}
            </div>
          )}

          {/* ACCORDION SECTION 1: SERVICES (Collapsible, Open by default) */}
          <div className="border border-slate-200/80 rounded-2xl overflow-hidden bg-slate-50/50">
            <button
              type="button"
              onClick={() => toggleAccordion('services')}
              className="w-full flex items-center justify-between p-3 text-slate-800 font-bold text-xs bg-slate-50 hover:bg-slate-100 transition cursor-pointer select-none"
            >
              <span className="flex items-center gap-2 uppercase tracking-wider text-[11px] text-slate-600 font-extrabold">
                <Compass className="w-3.5 h-3.5 text-[#0B6B4F]" />
                <span>Services</span>
              </span>
              <ChevronDown
                className={`w-4 h-4 text-slate-400 transition-transform duration-200 ${
                  openAccordions.services ? 'rotate-180' : ''
                }`}
              />
            </button>
            {openAccordions.services && (
              <div className="p-2 pt-0 space-y-0.5 border-t border-slate-100">
                {navLinks.map((item) => {
                  const Icon = item.icon;
                  const isActive = item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={onClose}
                      className={`flex items-center justify-between px-2.5 py-2 rounded-xl font-bold transition ${
                        isActive
                          ? 'bg-emerald-50 text-[#0B6B4F] border border-emerald-200/80'
                          : 'text-slate-700 hover:bg-white'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-[#0B6B4F]' : 'text-slate-400'}`} />
                        <span>{item.label}</span>
                      </div>
                      <ArrowRight className="w-3 h-3 text-slate-400" />
                    </Link>
                  );
                })}
              </div>
            )}
          </div>

          {/* ACCORDION SECTION 2: PARTNER & HOST PORTALS (Collapsible, Closed by default) */}
          <div className="border border-slate-200/80 rounded-2xl overflow-hidden bg-slate-50/50">
            <button
              type="button"
              onClick={() => toggleAccordion('portals')}
              className="w-full flex items-center justify-between p-3 text-slate-800 font-bold text-xs bg-slate-50 hover:bg-slate-100 transition cursor-pointer select-none"
            >
              <span className="flex items-center gap-2 uppercase tracking-wider text-[11px] text-slate-600 font-extrabold">
                <Briefcase className="w-3.5 h-3.5 text-emerald-700" />
                <span>Partner & Host Portals</span>
              </span>
              <ChevronDown
                className={`w-4 h-4 text-slate-400 transition-transform duration-200 ${
                  openAccordions.portals ? 'rotate-180' : ''
                }`}
              />
            </button>
            {openAccordions.portals && (
              <div className="p-2 pt-0 space-y-1.5 border-t border-slate-100">
                <Link
                  href="/lister?tab=add_vehicle&step=1"
                  onClick={onClose}
                  className="flex items-center justify-between p-2 rounded-xl bg-white border border-slate-200 text-[#0B6B4F] font-bold hover:bg-emerald-50 transition"
                >
                  <div className="flex items-center gap-2">
                    <Car className="w-3.5 h-3.5 text-[#0B6B4F]" />
                    <span>List Vehicle / Car Fleet</span>
                  </div>
                  <span className="text-[10px] bg-[#0B6B4F] text-white px-2 py-0.5 rounded-full font-bold">
                    Host
                  </span>
                </Link>

                <Link
                  href="/driver?tab=availability"
                  onClick={onClose}
                  className="flex items-center justify-between p-2 rounded-xl bg-white border border-slate-200 text-sky-800 font-bold hover:bg-sky-50 transition"
                >
                  <div className="flex items-center gap-2">
                    <UserCheck className="w-3.5 h-3.5 text-sky-700" />
                    <span>Captain & Driver Portal</span>
                  </div>
                  <span className="text-[10px] bg-sky-700 text-white px-2 py-0.5 rounded-full font-bold">
                    Driver
                  </span>
                </Link>

                <Link
                  href="/provider?mode=commercial_cargo&tab=pricing"
                  onClick={onClose}
                  className="flex items-center justify-between p-2 rounded-xl bg-white border border-slate-200 text-amber-900 font-bold hover:bg-amber-50 transition"
                >
                  <div className="flex items-center gap-2">
                    <Truck className="w-3.5 h-3.5 text-amber-700" />
                    <span>Shuttle & Cargo Operators</span>
                  </div>
                  <span className="text-[10px] bg-amber-700 text-white px-2 py-0.5 rounded-full font-bold">
                    Fleet
                  </span>
                </Link>
              </div>
            )}
          </div>

          {/* ACCORDION SECTION 3: PREFERENCES (Country & Currency, Closed by default) */}
          <div className="border border-slate-200/80 rounded-2xl overflow-hidden bg-slate-50/50">
            <button
              type="button"
              onClick={() => toggleAccordion('preferences')}
              className="w-full flex items-center justify-between p-3 text-slate-800 font-bold text-xs bg-slate-50 hover:bg-slate-100 transition cursor-pointer select-none"
            >
              <span className="flex items-center gap-2 uppercase tracking-wider text-[11px] text-slate-600 font-extrabold">
                <Globe className="w-3.5 h-3.5 text-blue-600" />
                <span>Preferences</span>
              </span>
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] text-emerald-700 font-mono font-bold bg-emerald-50 px-1.5 py-0.5 rounded">
                  {currentCountry.code} · {ctxCurrency.code}
                </span>
                <ChevronDown
                  className={`w-4 h-4 text-slate-400 transition-transform duration-200 ${
                    openAccordions.preferences ? 'rotate-180' : ''
                  }`}
                />
              </div>
            </button>
            {openAccordions.preferences && (
              <div className="p-3 pt-1 space-y-3 border-t border-slate-100">
                {/* Operating Country */}
                <div className="space-y-1.5">
                  <span className="font-extrabold text-slate-700 text-[11px] block">Operating Country</span>
                  <div className="grid grid-cols-2 gap-1.5">
                    {COUNTRIES.map((c) => {
                      const isSelected = c.code === currentCountry.code;
                      return (
                        <button
                          key={c.code}
                          type="button"
                          onClick={() => {
                            if (typeof window !== 'undefined') {
                              localStorage.removeItem('safarpk_return_to_country');
                            }
                            if (onCountryChange) onCountryChange(c);
                            else ctxSetCountry(c);
                          }}
                          className={`py-1.5 px-2 rounded-xl text-left flex items-center justify-between text-xs transition cursor-pointer border ${
                            isSelected
                              ? 'bg-emerald-600 text-white border-emerald-600 font-bold shadow-xs'
                              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                          }`}
                        >
                          <span className="flex items-center gap-1.5 truncate">
                            <span>{c.flag}</span>
                            <span className="truncate">{c.name}</span>
                          </span>
                          {isSelected && <Check className="w-3.5 h-3.5 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Display Currency */}
                <div className="space-y-1.5">
                  <span className="font-extrabold text-slate-700 text-[11px] block">Display Currency</span>
                  <div className="grid grid-cols-3 gap-1.5">
                    {SUPPORTED_CURRENCIES.map((curr) => {
                      const active = curr.code === ctxCurrency.code;
                      return (
                        <button
                          key={curr.code}
                          type="button"
                          onClick={() => ctxSetCurrency(curr)}
                          className={`py-1.5 px-2 rounded-xl text-center text-xs font-bold transition cursor-pointer border ${
                            active
                              ? 'bg-[#101828] text-white border-[#101828] shadow-xs'
                              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                          }`}
                        >
                          <span className="block font-mono text-[11px]">{curr.code}</span>
                          <span className="text-[9px] opacity-75 font-normal">{curr.symbol}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* ACCORDION SECTION 4: SUPPORT & LEGAL (Closed by default) */}
          <div className="border border-slate-200/80 rounded-2xl overflow-hidden bg-slate-50/50">
            <button
              type="button"
              onClick={() => toggleAccordion('support')}
              className="w-full flex items-center justify-between p-3 text-slate-800 font-bold text-xs bg-slate-50 hover:bg-slate-100 transition cursor-pointer select-none"
            >
              <span className="flex items-center gap-2 uppercase tracking-wider text-[11px] text-slate-600 font-extrabold">
                <HelpCircle className="w-3.5 h-3.5 text-amber-600" />
                <span>Support & Legal</span>
              </span>
              <ChevronDown
                className={`w-4 h-4 text-slate-400 transition-transform duration-200 ${
                  openAccordions.support ? 'rotate-180' : ''
                }`}
              />
            </button>
            {openAccordions.support && (
              <div className="p-2 pt-0 space-y-0.5 border-t border-slate-100">
                <Link
                  href="/help"
                  onClick={onClose}
                  className="flex items-center justify-between px-2.5 py-2 rounded-xl text-slate-700 font-semibold hover:bg-white transition"
                >
                  <span>Help & Safety Center</span>
                  <ArrowRight className="w-3 h-3 text-slate-400" />
                </Link>
                <Link
                  href="/terms"
                  onClick={onClose}
                  className="flex items-center justify-between px-2.5 py-2 rounded-xl text-slate-700 font-semibold hover:bg-white transition"
                >
                  <span>Terms & Privacy Policy</span>
                  <ArrowRight className="w-3 h-3 text-slate-400" />
                </Link>
                <a
                  href="https://wa.me/923001234567"
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center justify-between px-2.5 py-2 rounded-xl text-emerald-700 font-bold hover:bg-white transition"
                >
                  <span className="flex items-center gap-2">
                    <Phone className="w-3 h-3" />
                    <span>WhatsApp Support Desk</span>
                  </span>
                  <ArrowRight className="w-3 h-3 text-slate-400" />
                </a>
              </div>
            )}
          </div>

          {/* SUBTLE "INSTALL APP" BUTTON (Hidden in standalone mode) */}
          {!isStandalone && (
            <div className="pt-1">
              <button
                type="button"
                onClick={() => {
                  if (typeof window !== 'undefined') {
                    window.dispatchEvent(new Event('safarpk_trigger_pwa_install'));
                  }
                }}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 active:scale-[0.98] text-slate-700 text-xs font-semibold transition cursor-pointer border border-slate-200/80 shadow-2xs"
              >
                <Download className="w-3.5 h-3.5 text-[#0B6B4F]" />
                <span>Install App</span>
              </button>
            </div>
          )}
        </div>

        {/* Drawer Footer */}
        <div className="p-3.5 border-t border-slate-100 bg-slate-50/60 shrink-0 text-slate-500 text-[11px] flex items-center justify-between">
          <Link
            href="/help"
            onClick={onClose}
            className="hover:text-slate-800 font-semibold"
          >
            Help & Safety
          </Link>
          <a
            href="https://wa.me/923001234567"
            target="_blank"
            rel="noreferrer"
            className="text-emerald-700 font-bold flex items-center gap-1 hover:underline"
          >
            <Phone className="w-3 h-3" />
            <span>WhatsApp Desk</span>
          </a>
        </div>
      </div>
    </div>,
    document.body
  );
}
