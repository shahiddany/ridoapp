'use client';

import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import {
  Home,
  Search,
  Users,
  CalendarCheck,
  Heart,
  MessageSquare,
  User,
  LayoutDashboard,
  Car,
  Truck,
  FileText,
  ShieldCheck,
  Navigation,
  BookOpen,
  ChevronRight,
  Globe,
} from 'lucide-react';
import { getActiveUser, RegisteredUser, getUserDashboardPath } from '@/data/userAuth';
import { resolveStaffAccess } from '@/data/staffPermissionsMatrix';
import { getUserUnreadMessageCount } from '@/data/chatEngine';
import { useUiPreferences } from '@/app/context/UiPreferencesContext';
import { resolveFallbackVehicleWebp } from '@/components/ui/VehicleShowcaseVisual';

interface NavTabItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  isActive: boolean;
  tabKey?: string;
  badgeCount?: number;
}

interface ActiveLiveTripSummary {
  id: string;
  title: string;
  status: string;
  partnerName: string;
}

function MobileNavBarContent() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { t } = useUiPreferences();

  const [activeUser, setActiveUser] = useState<RegisteredUser | null>(null);
  const [unreadCount, setUnreadCount] = useState(0);
  const [runtimeTab, setRuntimeTab] = useState<string | null>(null);
  const [liveTrip, setLiveTrip] = useState<ActiveLiveTripSummary | null>(null);

  useEffect(() => {
    const syncAuth = () => {
      const u = getActiveUser();
      setActiveUser(u);
      setUnreadCount(getUserUnreadMessageCount(u));
    };
    syncAuth();
    window.addEventListener('safarpk_auth_state_changed', syncAuth);
    window.addEventListener('safarpk_chat_updated', syncAuth);
    return () => {
      window.removeEventListener('safarpk_auth_state_changed', syncAuth);
      window.removeEventListener('safarpk_chat_updated', syncAuth);
    };
  }, []);

  // Fetch customer's active trip for the floating dark Live Trip Pill on public/explore screens
  useEffect(() => {
    if (!activeUser || activeUser.role !== 'CUSTOMER') {
      setLiveTrip(null);
      return;
    }
    let cancelled = false;
    fetch('/api/bookings', { credentials: 'include', cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (cancelled || !Array.isArray(data?.bookings)) return;
        const active = data.bookings.find((b: any) =>
          ['PENDING', 'CONFIRMED', 'ACTIVE', 'IN_PROGRESS'].includes(String(b.status || '').toUpperCase())
        );
        if (active) {
          setLiveTrip({
            id: String(active.id),
            title: String(active.listing_title || active.vehicle_title || active.service_type || 'Your trip'),
            status: String(active.status || 'PENDING').toUpperCase(),
            partnerName: String(active.lister_name || active.partner_name || 'Partner'),
          });
        } else {
          setLiveTrip(null);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [activeUser?.id, activeUser?.role, pathname]);

  useEffect(() => {
    const handleTabEvt = (e: any) => {
      if (e.detail?.tab) setRuntimeTab(e.detail.tab);
    };
    window.addEventListener('safarpk_active_tab_changed', handleTabEvt);
    return () => window.removeEventListener('safarpk_active_tab_changed', handleTabEvt);
  }, []);

  useEffect(() => {
    setRuntimeTab(null);
  }, [pathname, searchParams]);

  // Hide bottom tab bar on full-screen focused chat/login/register views so keyboard has full room
  if (pathname === '/login' || pathname === '/register') {
    return null;
  }

  const currentTab = runtimeTab || searchParams.get('tab') || 'overview';
  const isPartnerUtilityRoute =
    pathname === '/subscription' ||
    pathname === '/settings' ||
    pathname === '/inbox' ||
    pathname === '/report' ||
    pathname === '/verify';

  const getTabs = (): NavTabItem[] => {
    // 1. SUPER ADMIN
    if (pathname.startsWith('/admin') || (activeUser?.role === 'SUPER_ADMIN' && isPartnerUtilityRoute)) {
      const isApprovals = currentTab === 'approvals';
      const isDirectory = currentTab === 'directory';
      const isPlans = currentTab === 'plans';
      const isMore =
        pathname === '/settings' ||
        (pathname === '/admin' &&
          !isApprovals &&
          !isDirectory &&
          !isPlans &&
          currentTab !== 'overview');
      const isHome = pathname === '/admin' && currentTab === 'overview';

      return [
        { label: t('Home', 'Home'), href: '/admin?tab=overview', icon: Home, isActive: isHome, tabKey: 'overview' },
        { label: t('Approvals', 'Manzoori'), href: '/admin?tab=approvals', icon: ShieldCheck, isActive: isApprovals, tabKey: 'approvals' },
        { label: t('Users', 'Log'), href: '/admin?tab=directory', icon: Users, isActive: isDirectory, tabKey: 'directory' },
        { label: t('Packages', 'Packages'), href: '/admin?tab=plans', icon: LayoutDashboard, isActive: isPlans, tabKey: 'plans' },
        { label: t('More', 'Aur'), href: '/settings', icon: User, isActive: isMore },
      ];
    }

    // 2. STAFF AGENT
    if (pathname.startsWith('/agent') || (activeUser?.role === 'AGENT' && isPartnerUtilityRoute)) {
      const staffAccess = resolveStaffAccess(activeUser);
      if (staffAccess.isWebsiteOnly) {
        const isWeb = pathname === '/agent' && currentTab !== 'profile';
        const isProf = pathname === '/settings' || (pathname === '/agent' && currentTab === 'profile');
        return [
          {
            label: t('Website', 'Website'),
            href: '/agent?tab=website_management',
            icon: Globe,
            isActive: isWeb,
            tabKey: 'website_management',
          },
          {
            label: t('Account', 'Account'),
            href: '/agent?tab=profile',
            icon: User,
            isActive: isProf,
            tabKey: 'profile',
          },
        ];
      }
      const isLeads = pathname === '/agent' && (currentTab === 'assigned_leads' || (!searchParams.get('tab') && !runtimeTab));
      const isLookup = pathname === '/agent' && currentTab === 'lookup';
      const isComplaints = pathname === '/agent' && currentTab === 'complaints';

      return [
        { label: t('Leads', 'Leads'), href: '/agent?tab=assigned_leads', icon: LayoutDashboard, isActive: isLeads, tabKey: 'assigned_leads' },
        { label: t('Lookup', 'Talash'), href: '/agent?tab=lookup', icon: Search, isActive: isLookup, tabKey: 'lookup' },
        { label: t('Complaints', 'Shikayat'), href: '/agent?tab=complaints', icon: FileText, isActive: isComplaints, tabKey: 'complaints' },
        { label: t('Inbox', 'Inbox'), href: '/inbox', icon: MessageSquare, isActive: pathname === '/inbox', badgeCount: unreadCount },
        { label: t('Account', 'Account'), href: '/settings', icon: User, isActive: pathname === '/settings' },
      ];
    }

    // 3. DRIVER
    if (pathname === '/driver' || (activeUser?.role === 'DRIVER' && isPartnerUtilityRoute)) {
      const isDriverDash = pathname === '/driver';
      const isHome = isDriverDash && (currentTab === 'overview' || (!searchParams.get('tab') && !runtimeTab));
      const isRates = isDriverDash && (currentTab === 'availability' || currentTab === 'rates' || currentTab === 'requests' || currentTab === 'analytics');
      const isLog = isDriverDash && currentTab === 'ledger';
      const isInbox = pathname === '/inbox' || (isDriverDash && currentTab === 'chats');
      const isAccount =
        pathname === '/subscription' ||
        pathname === '/settings' ||
        pathname === '/report' ||
        pathname === '/verify' ||
        (isDriverDash && ['settings', 'subscription', 'documents', 'reviews'].includes(currentTab));

      return [
        { label: t('Home', 'Home'), href: '/driver?tab=overview', icon: Home, isActive: isHome, tabKey: 'overview' },
        { label: t('Rates', 'Rates'), href: '/driver?tab=availability', icon: CalendarCheck, isActive: isRates, tabKey: 'availability' },
        { label: t('Log', 'Hisaab'), href: '/driver?tab=ledger', icon: BookOpen, isActive: isLog, tabKey: 'ledger' },
        { label: t('Inbox', 'Inbox'), href: '/inbox', icon: MessageSquare, isActive: isInbox, badgeCount: unreadCount },
        { label: t('Account', 'Account'), href: '/driver?tab=settings', icon: User, isActive: isAccount, tabKey: 'settings' },
      ];
    }

    // 4. MOVERS
    if (
      (pathname.startsWith('/provider') || (activeUser?.role === 'PROVIDER' && isPartnerUtilityRoute)) &&
      activeUser?.providerSubtype === 'COMMERCIAL_CARGO'
    ) {
      const isProvDash = pathname.startsWith('/provider');
      const isHome = isProvDash && (currentTab === 'overview' || (!searchParams.get('tab') && !runtimeTab));
      const isTrucks = isProvDash && (currentTab === 'fleet' || currentTab === 'pricing');
      const isLog = isProvDash && currentTab === 'ledger';
      const isInbox = pathname === '/inbox';
      const isAccount =
        pathname === '/subscription' ||
        pathname === '/settings' ||
        pathname === '/report' ||
        pathname === '/verify' ||
        (isProvDash && (currentTab === 'settings' || currentTab === 'subscription'));

      return [
        { label: t('Home', 'Home'), href: '/provider?mode=commercial_cargo&tab=overview', icon: Home, isActive: isHome, tabKey: 'overview' },
        { label: t('Trucks', 'Trucks'), href: '/provider?mode=commercial_cargo&tab=fleet', icon: Truck, isActive: isTrucks, tabKey: 'fleet' },
        { label: t('Log', 'Hisaab'), href: '/provider?mode=commercial_cargo&tab=ledger', icon: BookOpen, isActive: isLog, tabKey: 'ledger' },
        { label: t('Inbox', 'Inbox'), href: '/inbox', icon: MessageSquare, isActive: isInbox, badgeCount: unreadCount },
        { label: t('Account', 'Account'), href: '/provider?mode=commercial_cargo&tab=settings', icon: User, isActive: isAccount, tabKey: 'settings' },
      ];
    }

    // 5. PICK & DROP
    if (
      (pathname.startsWith('/provider') || (activeUser?.role === 'PROVIDER' && isPartnerUtilityRoute)) &&
      (activeUser?.providerSubtype === 'PICK_AND_DROP' || !activeUser?.providerSubtype)
    ) {
      const isProvDash = pathname.startsWith('/provider');
      const isHome = isProvDash && (currentTab === 'overview' || (!searchParams.get('tab') && !runtimeTab));
      const isRoutes = isProvDash && currentTab === 'routes';
      const isLog = isProvDash && currentTab === 'ledger';
      const isInbox = pathname === '/inbox';
      const isAccount =
        pathname === '/subscription' ||
        pathname === '/settings' ||
        pathname === '/report' ||
        pathname === '/verify' ||
        (isProvDash && (currentTab === 'settings' || currentTab === 'subscription'));

      return [
        { label: t('Home', 'Home'), href: '/provider?mode=pick_and_drop&tab=overview', icon: Home, isActive: isHome, tabKey: 'overview' },
        { label: t('Routes', 'Routes'), href: '/provider?mode=pick_and_drop&tab=routes', icon: Navigation, isActive: isRoutes, tabKey: 'routes' },
        { label: t('Log', 'Hisaab'), href: '/provider?mode=pick_and_drop&tab=ledger', icon: BookOpen, isActive: isLog, tabKey: 'ledger' },
        { label: t('Inbox', 'Inbox'), href: '/inbox', icon: MessageSquare, isActive: isInbox, badgeCount: unreadCount },
        { label: t('Account', 'Account'), href: '/provider?mode=pick_and_drop&tab=settings', icon: User, isActive: isAccount, tabKey: 'settings' },
      ];
    }

    // 5B. INTERCITY CITY-TO-CITY
    if (
      pathname.startsWith('/intercity') ||
      (activeUser?.role === 'PROVIDER' && activeUser?.providerSubtype === 'CITY_TO_CITY' && isPartnerUtilityRoute)
    ) {
      const isIntercityDash = pathname.startsWith('/intercity');
      const isHome = isIntercityDash && currentTab === 'inquiries';
      const isRoutes =
        isIntercityDash &&
        (currentTab === 'routes' || currentTab === 'fleet' || (!searchParams.get('tab') && !runtimeTab));
      const isLog = isIntercityDash && currentTab === 'ledger';
      const isInbox = pathname === '/inbox';
      const isAccount =
        pathname === '/subscription' ||
        pathname === '/settings' ||
        pathname === '/report' ||
        pathname === '/verify' ||
        (isIntercityDash && (currentTab === 'settings' || currentTab === 'billing'));

      return [
        { label: t('Home', 'Home'), href: '/intercity?tab=inquiries', icon: Home, isActive: isHome, tabKey: 'inquiries' },
        { label: t('Routes', 'Routes'), href: '/intercity?tab=routes', icon: Navigation, isActive: isRoutes, tabKey: 'routes' },
        { label: t('Log', 'Hisaab'), href: '/intercity?tab=ledger', icon: BookOpen, isActive: isLog, tabKey: 'ledger' },
        { label: t('Inbox', 'Inbox'), href: '/inbox', icon: MessageSquare, isActive: isInbox, badgeCount: unreadCount },
        { label: t('Account', 'Account'), href: '/intercity?tab=settings', icon: User, isActive: isAccount, tabKey: 'settings' },
      ];
    }

    // 6. CAR OWNER / LISTER
    if (
      pathname.startsWith('/lister') ||
      ((activeUser?.role === 'LISTER' || (activeUser?.role as string) === 'OWNER') && isPartnerUtilityRoute)
    ) {
      const isLister = pathname === '/lister';
      const isHome =
        isLister &&
        (currentTab === 'overview' || currentTab === 'requests' || currentTab === 'analytics' || (!searchParams.get('tab') && !runtimeTab));
      const isCars =
        isLister &&
        ['fleet', 'add_vehicle', 'availability', 'team'].includes(currentTab);
      const isLog = isLister && currentTab === 'ledger';
      const isInbox = pathname === '/inbox';
      const isAccount =
        pathname === '/subscription' ||
        pathname === '/settings' ||
        pathname === '/report' ||
        pathname === '/verify' ||
        (isLister && ['settings', 'subscription', 'profile'].includes(currentTab));

      return [
        { label: t('Home', 'Home'), href: '/lister?tab=overview', icon: Home, isActive: isHome, tabKey: 'overview' },
        { label: t('Cars', 'Gaariyan'), href: '/lister?tab=fleet', icon: Car, isActive: isCars, tabKey: 'fleet' },
        { label: t('Log', 'Hisaab'), href: '/lister?tab=ledger', icon: BookOpen, isActive: isLog, tabKey: 'ledger' },
        { label: t('Inbox', 'Inbox'), href: '/inbox', icon: MessageSquare, isActive: isInbox, badgeCount: unreadCount },
        { label: t('Account', 'Account'), href: '/lister?tab=settings', icon: User, isActive: isAccount, tabKey: 'settings' },
      ];
    }

    // 7. CUSTOMER / VISITOR (Book, Trips, Saved, Inbox, Profile)
    const isBookRoute =
      pathname === '/' ||
      pathname.startsWith('/cars') ||
      pathname.startsWith('/drivers') ||
      pathname.startsWith('/city-to-city') ||
      pathname.startsWith('/shuttles') ||
      pathname.startsWith('/movers');

    return [
      { label: t('Book', 'Book'), href: '/', icon: Search, isActive: isBookRoute },
      {
        label: activeUser && activeUser.role !== 'CUSTOMER' ? t('Portal', 'Portal') : t('Trips', 'Rides'),
        href: activeUser ? getUserDashboardPath(activeUser) : '/login?returnUrl=/customer',
        icon: CalendarCheck,
        isActive: pathname === '/customer',
      },
      { label: t('Saved', 'Pasand'), href: '/saved', icon: Heart, isActive: pathname === '/saved' },
      {
        label: t('Inbox', 'Inbox'),
        href: activeUser ? '/inbox' : '/login?returnUrl=/inbox',
        icon: MessageSquare,
        isActive: pathname === '/inbox',
        badgeCount: unreadCount,
      },
      {
        label: t('Profile', 'Profile'),
        href: activeUser ? '/settings' : '/login?returnUrl=/settings',
        icon: User,
        isActive: pathname === '/settings',
      },
    ];
  };

  const tabs = getTabs();
  const showFloatingLiveTripPill =
    Boolean(liveTrip) &&
    (pathname === '/' ||
      pathname === '/cars' ||
      pathname === '/drivers' ||
      pathname === '/city-to-city' ||
      pathname === '/shuttles' ||
      pathname === '/movers');

  return (
    <>
      {/* Floating Dark Live Trip Pill above bottom tabs when customer has an active booking */}
      {showFloatingLiveTripPill && liveTrip && (
        <Link
          href="/customer"
          className="md:hidden fixed left-3 right-3 bottom-[calc(76px+env(safe-area-inset-bottom,0px))] z-40 h-[58px] rounded-[22px] bg-[#0D1424] text-white border border-[#26324B] shadow-xl px-3 flex items-center gap-2.5 animate-calm-in"
        >
          <img
            src={resolveFallbackVehicleWebp(liveTrip.title)}
            alt=""
            className="w-16 h-10 object-contain shrink-0"
          />
          <div className="min-w-0 flex-1">
            <p className="font-heading font-bold text-sm text-white truncate leading-tight">
              {liveTrip.title}
            </p>
            <p className="text-xs text-[#B4BED0] truncate">
              {liveTrip.status === 'CONFIRMED'
                ? `${t('Confirmed', 'Confirm')} · ${liveTrip.partnerName}`
                : `${t('Waiting for reply', 'Jawab ka intezar')} · ${liveTrip.partnerName}`}
            </p>
          </div>
          <span
            className={`w-2.5 h-2.5 rounded-full shrink-0 ${
              liveTrip.status === 'CONFIRMED' ? 'bg-[#4ADE9F]' : 'bg-[#FFB020]'
            }`}
          />
          <ChevronRight className="w-4 h-4 text-[#B4BED0] shrink-0" />
        </Link>
      )}

      {/* v4 Floating Glass 5-Tab Bottom Bar */}
      <nav
        aria-label="Mobile Navigation"
        className="md:hidden fixed left-3 right-3 bottom-[max(10px,env(safe-area-inset-bottom,0px))] z-50 rounded-[26px] bg-[var(--glass)] backdrop-blur-xl border border-[var(--line)] shadow-[0_12px_30px_-8px_rgba(9,15,30,0.32)] p-1.5 grid grid-cols-5 gap-1"
      >
        {tabs.map((tab) => {
          const Icon = tab.icon;
          return (
            <Link
              key={tab.label}
              href={tab.href}
              prefetch={true}
              onClick={() => {
                if (tab.tabKey) {
                  setRuntimeTab(tab.tabKey);
                  if (pathname === '/driver') {
                    window.dispatchEvent(new CustomEvent('safarpk_driver_switch_tab', { detail: { tab: tab.tabKey } }));
                  } else if (pathname === '/lister') {
                    window.dispatchEvent(new CustomEvent('safarpk_lister_switch_tab', { detail: { tab: tab.tabKey } }));
                  } else if (pathname === '/provider') {
                    window.dispatchEvent(new CustomEvent('safarpk_provider_switch_tab', { detail: { tab: tab.tabKey } }));
                  } else if (pathname === '/customer') {
                    window.dispatchEvent(new CustomEvent('safarpk_customer_switch_tab', { detail: { tab: tab.tabKey } }));
                  } else if (pathname === '/agent') {
                    window.dispatchEvent(new CustomEvent('safarpk_agent_switch_tab', { detail: { tab: tab.tabKey } }));
                  } else if (pathname === '/admin') {
                    window.dispatchEvent(new CustomEvent('safarpk_admin_switch_tab', { detail: { tab: tab.tabKey } }));
                  } else if (pathname === '/intercity') {
                    window.dispatchEvent(new CustomEvent('safarpk_intercity_switch_tab', { detail: { tab: tab.tabKey } }));
                  }
                } else {
                  setRuntimeTab(null);
                }
              }}
              aria-current={tab.isActive ? 'page' : undefined}
              className={`relative h-[52px] rounded-[20px] flex flex-col items-center justify-center gap-0.5 transition active:scale-95 select-none ${
                tab.isActive
                  ? 'bg-[var(--mint)] text-[var(--a)] font-bold'
                  : 'text-[var(--mut)] hover:text-[var(--ink)] font-medium'
              }`}
            >
              <Icon className={`w-5 h-5 ${tab.isActive ? 'stroke-[2.3]' : 'stroke-[1.9]'}`} />
              <span className="text-[11.5px] leading-none truncate max-w-full px-1">
                {tab.label}
              </span>
              {Boolean(tab.badgeCount && tab.badgeCount > 0) && (
                <span className="absolute top-1 left-[calc(50%+4px)] min-w-[17px] h-[17px] px-1 rounded-full bg-[#C62F3B] text-white text-[10px] font-bold flex items-center justify-center">
                  {tab.badgeCount! > 9 ? '9+' : tab.badgeCount}
                </span>
              )}
            </Link>
          );
        })}
      </nav>
    </>
  );
}

export function MobileNavBar() {
  return (
    <Suspense fallback={null}>
      <MobileNavBarContent />
    </Suspense>
  );
}
