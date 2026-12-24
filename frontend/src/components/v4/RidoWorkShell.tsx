'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  CheckCircle2,
  Globe,
  HelpCircle,
  LogOut,
  Moon,
  Search,
  Sun,
  Download,
  KeyRound,
  MoreHorizontal,
} from 'lucide-react';
import { RegisteredUser, logoutActiveUser } from '@/data/userAuth';
import { useUiPreferences } from '@/app/context/UiPreferencesContext';
import { NotificationBellButton } from '@/components/NotificationBellButton';
import { PortalQuickControls } from '@/components/ui/PortalQuickControls';
import { OfflineStatusBanner } from '@/components/OfflineStatusBanner';
import { MobilePullToRefresh } from '@/components/MobilePullToRefresh';
import { V4Group, V4Row, V4Switch } from '@/components/v4/RidoPrimitives';
import { checkIsAppInstalled } from '@/data/offlineCache';

export interface WorkNavItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badgeCount?: number;
  href?: string;
}

export interface WorkNavSection {
  title?: string;
  items: WorkNavItem[];
}

export interface MobileTabSpec {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badgeCount?: number;
  href?: string;
  /** If true, tapping opens the built-in v4 Account / More hub sheet listing all portal sections */
  isMoreHub?: boolean;
}

interface RidoWorkShellProps {
  dataRole?: 'driver' | 'pickdrop' | 'movers' | 'intercity' | 'staff' | 'admin';
  activeUser: RegisteredUser | null;
  actorTitle: string;
  actorRoleLabel: string;
  actorInitials?: string;
  isVerifiedPartner?: boolean;
  planDaysLeftBadge?: string | null;
  pageTitle: string;
  pageSubtitle?: string;
  /** Optional mobile hero headline on the Home tab (e.g. "2 new requests" or "4 things need you") */
  mobileHeroHeadline?: string;
  /** Show the full-bleed role-gradient .wk hero on mobile (used on Home tab) */
  showMobileHero?: boolean;
  /** Extra slot inside the mobile hero (e.g. Driver Online/On a trip/Offline duty bar) */
  mobileHeroExtra?: React.ReactNode;
  /** Extra top banner (e.g. Dual-service switcher or Subscription alert strip) */
  topBanner?: React.ReactNode;
  /** Desktop .mh primary CTA button (e.g. "+ Post your car", "+ New package") */
  primaryAction?: React.ReactNode;
  /** Optional search box inside desktop .mh header */
  searchValue?: string;
  onSearchChange?: (val: string) => void;
  searchPlaceholder?: string;
  /** Sidebar grouped sections */
  sections: WorkNavSection[];
  /** Currently active tab ID */
  activeTab: string;
  onSelectTab: (tabId: string) => void;
  /** Mobile 5-tab bar specification */
  mobileTabs: MobileTabSpec[];
  children: React.ReactNode;
}

export function RidoWorkShell({
  dataRole,
  activeUser,
  actorTitle,
  actorRoleLabel,
  actorInitials,
  isVerifiedPartner = false,
  planDaysLeftBadge,
  pageTitle,
  pageSubtitle,
  mobileHeroHeadline,
  showMobileHero = false,
  mobileHeroExtra,
  topBanner,
  primaryAction,
  searchValue,
  onSearchChange,
  searchPlaceholder,
  sections,
  activeTab,
  onSelectTab,
  mobileTabs,
  children,
}: RidoWorkShellProps) {
  const { isDark, toggleTheme, lang, toggleLang, t } = useUiPreferences();
  const [mobileHubOpen, setMobileHubOpen] = useState(false);
  const [isStandalone, setIsStandalone] = useState(true);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as any).standalone === true ||
      checkIsAppInstalled();
    setIsStandalone(standalone);
  }, []);

  // Close mobile More/Account hub whenever activeTab changes
  useEffect(() => {
    setMobileHubOpen(false);
  }, [activeTab]);

  const initials =
    actorInitials ||
    (actorTitle || 'R')
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p.charAt(0).toUpperCase())
      .join('') ||
    'R';

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' }).catch(() => {});
    logoutActiveUser();
    window.location.href = '/';
  };

  return (
    <div data-role={dataRole} className="v4-shell font-sans">
      {/* =================================================================== */}
      {/* 1. DESKTOP STICKY 264px ROLE-GRADIENT WORK SIDEBAR (lg+)            */}
      {/* =================================================================== */}
      <aside aria-label="Workspace Navigation" className="hidden lg:flex v4-sbar">
        {/* Top .who profile block */}
        <div className="flex items-center gap-3 px-2 pb-4 mb-1 border-b border-white/12">
          {activeUser?.avatarUrl ? (
            <img
              src={activeUser.avatarUrl}
              alt={actorTitle}
              className="w-[46px] h-[46px] rounded-[16px] object-cover border border-white/25 shrink-0"
            />
          ) : (
            <span className="keep-white-pill w-[46px] h-[46px] rounded-[16px] bg-white text-[#0D1424] font-heading font-extrabold text-[16px] flex items-center justify-center shrink-0">
              {initials}
            </span>
          )}
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <b className="font-heading font-bold text-[15.5px] leading-tight text-white truncate">
                {actorTitle}
              </b>
              {isVerifiedPartner && (
                <CheckCircle2
                  className="w-4 h-4 text-[#38BDF8] fill-[#38BDF8]/20 shrink-0"
                  aria-label="Verified"
                />
              )}
            </div>
            <small className="block text-[12.5px] text-white/75 truncate mt-0.5">
              {actorRoleLabel}
            </small>
          </div>
        </div>

        {/* Grouped Navigation Buttons */}
        <nav className="flex-1 space-y-0.5 py-1">
          {sections.map((sec, sIdx) => (
            <div key={sIdx} className={sec.title ? 'pt-3.5' : ''}>
              {sec.title ? (
                <h4 className="px-3 pb-1 text-[12px] font-semibold text-white/65 tracking-wide">
                  {sec.title}
                </h4>
              ) : null}
              <div className="space-y-0.5">
                {sec.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeTab === item.id;
                  if (item.href) {
                    return (
                      <Link
                        key={item.id}
                        href={item.href}
                        data-active={isActive ? 'true' : undefined}
                        className="v4-sbar-btn"
                      >
                        <Icon className="w-[19px] h-[19px] shrink-0" />
                        <span className="truncate">{item.label}</span>
                        {Boolean(item.badgeCount && item.badgeCount > 0) && (
                          <em className="v4-sbar-badge">
                            {item.badgeCount! > 99 ? '99+' : item.badgeCount}
                          </em>
                        )}
                      </Link>
                    );
                  }
                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-current={isActive ? 'page' : undefined}
                      data-active={isActive ? 'true' : undefined}
                      onClick={() => onSelectTab(item.id)}
                      className="v4-sbar-btn"
                    >
                      <Icon className="w-[19px] h-[19px] shrink-0" />
                      <span className="truncate">{item.label}</span>
                      {Boolean(item.badgeCount && item.badgeCount > 0) && (
                        <em className="v4-sbar-badge">
                          {item.badgeCount! > 99 ? '99+' : item.badgeCount}
                        </em>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Bottom Marketplace & Sign Out Footer */}
        <div className="pt-3 mt-3 border-t border-white/12 space-y-1">
          <Link href="/" className="v4-sbar-btn text-white/80 text-[13.5px]">
            <ArrowLeft className="w-4 h-4 shrink-0" />
            <span className="truncate">{t('Back to marketplace', 'Marketplace par jayein')}</span>
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="v4-sbar-btn text-rose-200 hover:text-white text-[13.5px]"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span className="truncate">{t('Sign out', 'Sign out')}</span>
          </button>
        </div>
      </aside>

      {/* =================================================================== */}
      {/* 2. MAIN WORKSPACE CANVAS (Desktop + Mobile App Views)               */}
      {/* =================================================================== */}
      <main className="v4-main">
        <MobilePullToRefresh />
        <OfflineStatusBanner />

        {topBanner}

        {/* DESKTOP .mh TOP PAGE BAR (Title on left; Search, CTA, Theme/Urdu, Right-Aligned Notification Bell on right) */}
        <div className="hidden lg:flex items-center justify-between gap-4 mb-6">
          <div className="min-w-0 flex-1">
            <h1 className="font-heading font-extrabold text-[32px] leading-tight text-[var(--ink)] truncate">
              {pageTitle}
            </h1>
            {pageSubtitle ? (
              <p className="text-sm text-[var(--mut)] mt-0.5 truncate">{pageSubtitle}</p>
            ) : null}
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {onSearchChange && (
              <label className="flex items-center gap-2.5 h-[46px] w-[290px] px-3.5 rounded-[16px] bg-[var(--card)] border border-[var(--line)] focus-within:border-[var(--a)]">
                <Search className="w-4 h-4 text-[var(--a)] shrink-0" />
                <input suppressHydrationWarning
                  type="text"
                  value={searchValue || ''}
                  onChange={(e) => onSearchChange(e.target.value)}
                  placeholder={searchPlaceholder || t('Search...', 'Talash karein...')}
                  className="flex-1 bg-transparent border-0 outline-none text-sm text-[var(--ink)] placeholder:text-[var(--mut)]"
                />
              </label>
            )}

            {primaryAction}

            {planDaysLeftBadge ? (
              <Link
                href="/subscription"
                className="h-[42px] px-3.5 rounded-[14px] bg-[var(--mint)] text-[var(--a)] font-heading font-bold text-xs inline-flex items-center"
              >
                {planDaysLeftBadge}
              </Link>
            ) : null}

            <PortalQuickControls />
            <NotificationBellButton activeUser={activeUser} />
          </div>
        </div>

        {/* MOBILE HEADER / HERO */}
        <div className="lg:hidden">
          {mobileHubOpen ? (
            /* Mobile "Account / More" Full-Screen Hub (matches 61-owner-account.jpg & 97-admin-more_full.jpg) */
            <div className="pb-6">
              <div className="v4-wk-hero pb-6!">
                <div className="flex items-center justify-between gap-3 mb-4">
                  <Link
                    href="/"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/14 text-white text-xs font-bold"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>{t('Marketplace', 'Marketplace')}</span>
                  </Link>
                  <div className="flex items-center gap-1.5">
                    <PortalQuickControls onDark compact />
                    <NotificationBellButton activeUser={activeUser} darkTrigger />
                  </div>
                </div>
                <div className="flex items-center gap-3.5">
                  <span className="keep-white-pill w-[58px] h-[58px] rounded-[20px] bg-white text-[#0D1424] font-heading font-extrabold text-xl flex items-center justify-center shrink-0">
                    {initials}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <h1 className="font-heading font-extrabold text-[21px] text-white truncate">
                        {actorTitle}
                      </h1>
                      {isVerifiedPartner && (
                        <CheckCircle2 className="w-4 h-4 text-[#38BDF8] shrink-0" />
                      )}
                    </div>
                    <p className="text-xs text-white/80 truncate">{actorRoleLabel}</p>
                    {planDaysLeftBadge && (
                      <span className="inline-block mt-1.5 px-2.5 py-0.5 rounded-lg bg-white/18 text-white text-[11px] font-bold">
                        {planDaysLeftBadge}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="px-4 pt-4 space-y-4">
                {sections.map((sec, idx) => (
                  <div key={idx}>
                    {sec.title ? (
                      <p className="px-1 pb-1.5 text-xs font-bold uppercase tracking-wider text-[var(--mut)]">
                        {sec.title}
                      </p>
                    ) : null}
                    <V4Group>
                      {sec.items.map((item) => {
                        const Icon = item.icon;
                        return (
                          <V4Row
                            key={item.id}
                            icon={<Icon className="w-5 h-5" />}
                            title={item.label}
                            active={activeTab === item.id}
                            showChevron
                            badge={
                              item.badgeCount && item.badgeCount > 0 ? (
                                <span className="px-2 py-0.5 rounded-lg bg-[#FFB020] text-[#1A1A1A] text-xs font-extrabold">
                                  {item.badgeCount}
                                </span>
                              ) : undefined
                            }
                            onClick={() => {
                              if (item.href) {
                                window.location.href = item.href;
                              } else {
                                setMobileHubOpen(false);
                                onSelectTab(item.id);
                              }
                            }}
                          />
                        );
                      })}
                    </V4Group>
                  </div>
                ))}

                {/* Preferences & Session Group */}
                <div>
                  <p className="px-1 pb-1.5 text-xs font-bold uppercase tracking-wider text-[var(--mut)]">
                    {t('Preferences', 'Preferences')}
                  </p>
                  <V4Group>
                    <V4Row
                      icon={<Globe className="w-5 h-5" />}
                      title={t('Language', 'Zubaan')}
                      rightText={lang === 'en' ? 'English' : 'Roman Urdu'}
                      onClick={toggleLang}
                      showChevron
                    />
                    <V4Row
                      icon={isDark ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
                      title={t('Dark mode', 'Dark mode')}
                      subtitle={t('Easier on eyes at night', 'Raat ko aasan')}
                    >
                      <V4Switch
                        checked={isDark}
                        onChange={() => toggleTheme()}
                        label="Toggle dark mode"
                      />
                    </V4Row>
                    {!isStandalone && (
                      <V4Row
                        icon={<Download className="w-5 h-5" />}
                        title={t('Install GoRido App', 'GoRido App install karein')}
                        showChevron
                        onClick={() => {
                          if (typeof window !== 'undefined') {
                            window.dispatchEvent(new Event('safarpk_trigger_pwa_install'));
                          }
                        }}
                      />
                    )}
                    <V4Row
                      icon={<HelpCircle className="w-5 h-5" />}
                      title={t('Help centre', 'Help centre')}
                      showChevron
                      onClick={() => {
                        window.location.href = '/help';
                      }}
                    />
                    <V4Row
                      icon={<KeyRound className="w-5 h-5" />}
                      title="Test Accounts (Demo)"
                      showChevron
                      onClick={() => {
                        window.location.href = '/demo-accounts';
                      }}
                    />
                    <V4Row
                      icon={<LogOut className="w-5 h-5" />}
                      title={t('Sign out', 'Sign out')}
                      danger
                      onClick={handleLogout}
                    />
                  </V4Group>
                </div>
              </div>
            </div>
          ) : showMobileHero ? (
            /* Full-bleed Role-Gradient .wk Hero on Home Tab (matches 50-owner-home.jpg, 63-driver-home.jpg, 90-admin-home.jpg) */
            <div className="v4-wk-hero">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0 flex items-center gap-2">
                  <b className="font-heading font-bold text-[15px] text-white truncate">
                    {actorTitle}
                  </b>
                  {isVerifiedPartner && (
                    <CheckCircle2 className="w-4 h-4 text-[#38BDF8] shrink-0" />
                  )}
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {planDaysLeftBadge ? (
                    <Link
                      href="/subscription"
                      className="px-2.5 py-1 rounded-[10px] bg-white/18 text-white text-[12px] font-semibold"
                    >
                      {planDaysLeftBadge}
                    </Link>
                  ) : null}
                  <PortalQuickControls onDark compact />
                  <NotificationBellButton activeUser={activeUser} darkTrigger />
                </div>
              </div>
              <h1 className="font-heading font-extrabold text-[32px] leading-[1.12] text-white mt-4">
                {mobileHeroHeadline || pageTitle}
              </h1>
              {mobileHeroExtra ? <div className="mt-4">{mobileHeroExtra}</div> : null}
            </div>
          ) : (
            /* Clean Mobile App Bar on Secondary Tabs (matches 51-owner-cars.jpg, 56-log.jpg, 92-admin-approvals.jpg) */
            <div className="sticky top-0 z-30 bg-[var(--card)]/95 backdrop-blur-md border-b border-[var(--line)] px-4 py-3 flex items-center justify-between gap-2">
              <div className="min-w-0 flex-1">
                <h1 className="font-heading font-extrabold text-[21px] text-[var(--ink)] truncate">
                  {pageTitle}
                </h1>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <PortalQuickControls compact />
                <NotificationBellButton activeUser={activeUser} />
              </div>
            </div>
          )}
        </div>

        {/* PAGE CONTENT */}
        {!mobileHubOpen && (
          <div className={showMobileHero ? 'px-4 lg:px-0 -mt-8 lg:mt-0 relative z-10' : 'px-4 pt-4 lg:px-0 lg:pt-0'}>
            {children}
          </div>
        )}
      </main>

      {/* =================================================================== */}
      {/* 3. MOBILE FLOATING 5-TAB BOTTOM BAR (< lg)                          */}
      {/* =================================================================== */}
      <nav
        aria-label="Workspace Mobile Navigation"
        className="lg:hidden fixed left-3 right-3 bottom-[max(10px,env(safe-area-inset-bottom,0px))] z-50 rounded-[26px] bg-[var(--glass)] backdrop-blur-xl border border-[var(--line)] shadow-[0_12px_30px_-8px_rgba(9,15,30,0.32)] p-1.5 grid grid-cols-5 gap-1"
      >
        {mobileTabs.slice(0, 5).map((tb) => {
          const Icon = tb.icon || MoreHorizontal;
          const isActive = tb.isMoreHub ? mobileHubOpen : !mobileHubOpen && activeTab === tb.id;

          if (tb.href && !tb.isMoreHub) {
            return (
              <Link
                key={tb.id}
                href={tb.href}
                className={`relative h-[52px] rounded-[20px] flex flex-col items-center justify-center gap-0.5 transition active:scale-95 select-none ${
                  isActive
                    ? 'bg-[var(--mint)] text-[var(--a)] font-bold'
                    : 'text-[var(--mut)] font-medium'
                }`}
              >
                <Icon className={`w-5 h-5 ${isActive ? 'stroke-[2.3]' : 'stroke-[1.9]'}`} />
                <span className="text-[11.5px] leading-none truncate max-w-full px-1">
                  {tb.label}
                </span>
                {Boolean(tb.badgeCount && tb.badgeCount > 0) && (
                  <span className="absolute top-1 left-[calc(50%+4px)] min-w-[17px] h-[17px] px-1 rounded-full bg-[#C62F3B] text-white text-[10px] font-bold flex items-center justify-center">
                    {tb.badgeCount! > 9 ? '9+' : tb.badgeCount}
                  </span>
                )}
              </Link>
            );
          }

          return (
            <button
              key={tb.id}
              type="button"
              aria-current={isActive ? 'page' : undefined}
              onClick={() => {
                if (tb.isMoreHub) {
                  setMobileHubOpen((prev) => !prev);
                } else {
                  setMobileHubOpen(false);
                  onSelectTab(tb.id);
                }
              }}
              className={`relative h-[52px] rounded-[20px] flex flex-col items-center justify-center gap-0.5 transition active:scale-95 select-none cursor-pointer ${
                isActive
                  ? 'bg-[var(--mint)] text-[var(--a)] font-bold'
                  : 'text-[var(--mut)] font-medium'
              }`}
            >
              <Icon className={`w-5 h-5 ${isActive ? 'stroke-[2.3]' : 'stroke-[1.9]'}`} />
              <span className="text-[11.5px] leading-none truncate max-w-full px-1">
                {tb.label}
              </span>
              {Boolean(tb.badgeCount && tb.badgeCount > 0) && (
                <span className="absolute top-1 left-[calc(50%+4px)] min-w-[17px] h-[17px] px-1 rounded-full bg-[#C62F3B] text-white text-[10px] font-bold flex items-center justify-center">
                  {tb.badgeCount! > 9 ? '9+' : tb.badgeCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>
    </div>
  );
}

