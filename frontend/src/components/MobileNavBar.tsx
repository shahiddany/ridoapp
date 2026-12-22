'use client';

import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import {
  Home,
  Compass,
  Search,
  Users,
  PlusCircle,
  HelpCircle,
  LogIn,
  CalendarCheck,
  Heart,
  MessageSquare,
  User,
  LayoutDashboard,
  Car,
  Truck,
  FileText,
  Calendar,
  Wallet,
  ShieldCheck,
  Navigation,
  Clock,
  BookOpen,
} from 'lucide-react';
import { getActiveUser, RegisteredUser, getUserDashboardPath } from '@/data/userAuth';
import { getRoleTheme, RoleThemeTone } from '@/lib/roleTheme';

interface NavTabItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  isActive: boolean;
  isAction?: boolean;
  tabKey?: string;
}

function MobileNavBarContent() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [activeUser, setActiveUser] = useState<RegisteredUser | null>(null);
  const [runtimeTab, setRuntimeTab] = useState<string | null>(null);

  useEffect(() => {
    setActiveUser(getActiveUser());
    const handleAuth = () => setActiveUser(getActiveUser());
    window.addEventListener('safarpk_auth_state_changed', handleAuth);
    return () => window.removeEventListener('safarpk_auth_state_changed', handleAuth);
  }, []);

  useEffect(() => {
    const handleTabEvt = (e: any) => {
      if (e.detail?.tab) setRuntimeTab(e.detail.tab);
    };
    window.addEventListener('safarpk_active_tab_changed', handleTabEvt);
    return () => window.removeEventListener('safarpk_active_tab_changed', handleTabEvt);
  }, []);

  // Reset runtimeTab when route or query tab changes so rapid taps stay in sync with URL
  useEffect(() => {
    setRuntimeTab(null);
  }, [pathname, searchParams]);

  const currentTab = runtimeTab || searchParams.get('tab') || 'overview';
  // Partner utility screens where logged-in partners must retain their own role-themed bottom bar (never fall back to Customer "Saved ❤️" bar)
  const isPartnerUtilityRoute =
    pathname === '/subscription' ||
    pathname === '/settings' ||
    pathname === '/inbox' ||
    pathname === '/report' ||
    pathname === '/verify';

  // Generate dynamic tabs based strictly on user authentication status, role, and current screen route
  const getTabs = (): NavTabItem[] => {
    // 1. ADMIN / SUPER ADMIN VIEW (/admin, /admin/console, etc. - Matching Page 42)
    if (pathname.startsWith('/admin') || activeUser?.role === 'SUPER_ADMIN') {
      const isApprovals = currentTab === 'approvals';
      const isDirectory = currentTab === 'directory';
      const isPlans = currentTab === 'plans';
      const isHome = pathname === '/admin' && !isApprovals && !isDirectory && !isPlans;

      return [
        {
          label: 'Home',
          href: '/admin?tab=overview',
          icon: Home,
          isActive: isHome,
          tabKey: 'overview',
        },
        {
          label: 'Approvals',
          href: '/admin?tab=approvals',
          icon: ShieldCheck,
          isActive: isApprovals,
          tabKey: 'approvals',
        },
        {
          label: 'Directory',
          href: '/admin?tab=directory',
          icon: Users,
          isActive: isDirectory,
          tabKey: 'directory',
        },
        {
          label: 'Packages',
          href: '/admin?tab=plans',
          icon: LayoutDashboard,
          isActive: isPlans,
          tabKey: 'plans',
        },
        {
          label: 'Profile',
          href: '/settings',
          icon: User,
          isActive: pathname === '/settings',
        },
      ];
    }

    // 2. STAFF AGENT DESK (/agent - Matching Page 28)
    if (pathname.startsWith('/agent') || activeUser?.role === 'AGENT') {
      const isLeads = currentTab === 'assigned_leads' || (!searchParams.get('tab') && !runtimeTab);
      const isLookup = currentTab === 'lookup';
      const isComplaints = currentTab === 'complaints';

      return [
        {
          label: 'Leads',
          href: '/agent?tab=assigned_leads',
          icon: LayoutDashboard,
          isActive: isLeads,
          tabKey: 'assigned_leads',
        },
        {
          label: 'Lookup',
          href: '/agent?tab=lookup',
          icon: Search,
          isActive: isLookup,
          tabKey: 'lookup',
        },
        {
          label: 'Complaints',
          href: '/agent?tab=complaints',
          icon: FileText,
          isActive: isComplaints,
          tabKey: 'complaints',
        },
        {
          label: 'Inbox',
          href: '/inbox',
          icon: MessageSquare,
          isActive: pathname === '/inbox',
        },
        {
          label: 'Profile',
          href: '/settings',
          icon: User,
          isActive: pathname === '/settings',
        },
      ];
    }

    // 3. DRIVER DASHBOARD (/driver + partner utility screens when logged in as DRIVER)
    // Never activate on public marketplace pages like /, /drivers, /driver/[slug]
    if (pathname === '/driver' || (activeUser?.role === 'DRIVER' && isPartnerUtilityRoute)) {
      const isDriverDash = pathname === '/driver';
      const isOverview =
        isDriverDash &&
        (currentTab === 'overview' ||
          currentTab === 'availability' ||
          currentTab === 'rates' ||
          (!searchParams.get('tab') && !runtimeTab));
      const isRequests = isDriverDash && (currentTab === 'requests' || currentTab === 'analytics');
      const isSalesLog = isDriverDash && currentTab === 'ledger';
      const isInbox = pathname === '/inbox' || (isDriverDash && currentTab === 'chats');
      const isProfile =
        pathname === '/subscription' ||
        pathname === '/settings' ||
        pathname === '/report' ||
        pathname === '/verify' ||
        (isDriverDash &&
          (currentTab === 'settings' ||
            currentTab === 'subscription' ||
            currentTab === 'documents' ||
            currentTab === 'reviews'));

      return [
        {
          label: 'Home',
          href: '/driver?tab=overview',
          icon: Home,
          isActive: isOverview,
          tabKey: 'overview',
        },
        {
          label: 'Requests',
          href: '/driver?tab=requests',
          icon: CalendarCheck,
          isActive: isRequests,
          tabKey: 'requests',
        },
        {
          label: 'Duty Log',
          href: '/driver?tab=ledger',
          icon: BookOpen,
          isActive: isSalesLog,
          tabKey: 'ledger',
        },
        {
          label: 'Inbox',
          href: '/inbox',
          icon: MessageSquare,
          isActive: isInbox,
        },
        {
          label: 'Account',
          href: '/driver?tab=settings',
          icon: User,
          isActive: isProfile,
          tabKey: 'settings',
        },
      ];
    }

    // 4. MOVERS / COMMERCIAL CARGO PROVIDER (/provider + partner utility screens)
    if (
      (pathname.startsWith('/provider') || (activeUser?.role === 'PROVIDER' && isPartnerUtilityRoute)) &&
      activeUser?.providerSubtype === 'COMMERCIAL_CARGO'
    ) {
      const isProvDash = pathname.startsWith('/provider');
      const isHome = isProvDash && (currentTab === 'overview' || (!searchParams.get('tab') && !runtimeTab));
      const isTrucks = isProvDash && (currentTab === 'fleet' || currentTab === 'pricing');
      const isSalesLog = isProvDash && currentTab === 'ledger';
      const isInbox = pathname === '/inbox';
      const isAccount =
        pathname === '/subscription' ||
        pathname === '/settings' ||
        pathname === '/report' ||
        pathname === '/verify' ||
        (isProvDash && (currentTab === 'settings' || currentTab === 'subscription'));

      return [
        {
          label: 'Home',
          href: '/provider?mode=commercial_cargo&tab=overview',
          icon: Home,
          isActive: isHome,
          tabKey: 'overview',
        },
        {
          label: 'Trucks',
          href: '/provider?mode=commercial_cargo&tab=fleet',
          icon: Truck,
          isActive: isTrucks,
          tabKey: 'fleet',
        },
        {
          label: 'Job Log',
          href: '/provider?mode=commercial_cargo&tab=ledger',
          icon: BookOpen,
          isActive: isSalesLog,
          tabKey: 'ledger',
        },
        {
          label: 'Inbox',
          href: '/inbox',
          icon: MessageSquare,
          isActive: isInbox,
        },
        {
          label: 'Account',
          href: '/provider?mode=commercial_cargo&tab=settings',
          icon: User,
          isActive: isAccount,
          tabKey: 'settings',
        },
      ];
    }

    // 5. PICK & DROP / SHUTTLE PROVIDER (/provider + partner utility screens)
    if (
      (pathname.startsWith('/provider') || (activeUser?.role === 'PROVIDER' && isPartnerUtilityRoute)) &&
      (activeUser?.providerSubtype === 'PICK_AND_DROP' || !activeUser?.providerSubtype)
    ) {
      const isProvDash = pathname.startsWith('/provider');
      const isHome = isProvDash && (currentTab === 'overview' || (!searchParams.get('tab') && !runtimeTab));
      const isRoutes = isProvDash && currentTab === 'routes';
      const isSalesLog = isProvDash && currentTab === 'ledger';
      const isInbox = pathname === '/inbox';
      const isAccount =
        pathname === '/subscription' ||
        pathname === '/settings' ||
        pathname === '/report' ||
        pathname === '/verify' ||
        (isProvDash && (currentTab === 'settings' || currentTab === 'subscription'));

      return [
        {
          label: 'Home',
          href: '/provider?mode=pick_and_drop&tab=overview',
          icon: Home,
          isActive: isHome,
          tabKey: 'overview',
        },
        {
          label: 'Routes',
          href: '/provider?mode=pick_and_drop&tab=routes',
          icon: Navigation,
          isActive: isRoutes,
          tabKey: 'routes',
        },
        {
          label: 'Pass Log',
          href: '/provider?mode=pick_and_drop&tab=ledger',
          icon: BookOpen,
          isActive: isSalesLog,
          tabKey: 'ledger',
        },
        {
          label: 'Inbox',
          href: '/inbox',
          icon: MessageSquare,
          isActive: isInbox,
        },
        {
          label: 'Account',
          href: '/provider?mode=pick_and_drop&tab=settings',
          icon: User,
          isActive: isAccount,
          tabKey: 'settings',
        },
      ];
    }

    // 5B. INTERCITY CITY-TO-CITY OPERATOR (/intercity + partner utility screens)
    if (
      pathname.startsWith('/intercity') ||
      (activeUser?.role === 'PROVIDER' && activeUser?.providerSubtype === 'CITY_TO_CITY' && isPartnerUtilityRoute)
    ) {
      const isIntercityDash = pathname.startsWith('/intercity');
      const isRoutes =
        isIntercityDash &&
        (currentTab === 'routes' ||
          currentTab === 'fleet' ||
          (!searchParams.get('tab') && !runtimeTab && !pathname.includes('?')));
      const isRequests = isIntercityDash && (currentTab === 'inquiries' || currentTab === 'analytics');
      const isSalesLog = isIntercityDash && currentTab === 'ledger';
      const isInbox = pathname === '/inbox';
      const isAccount =
        pathname === '/subscription' ||
        pathname === '/settings' ||
        pathname === '/report' ||
        pathname === '/verify' ||
        (isIntercityDash && (currentTab === 'settings' || currentTab === 'billing'));

      return [
        {
          label: 'Routes',
          href: '/intercity?tab=routes',
          icon: Navigation,
          isActive: isRoutes,
          tabKey: 'routes',
        },
        {
          label: 'Requests',
          href: '/intercity?tab=inquiries',
          icon: CalendarCheck,
          isActive: isRequests,
          tabKey: 'inquiries',
        },
        {
          label: 'Trip Log',
          href: '/intercity?tab=ledger',
          icon: BookOpen,
          isActive: isSalesLog,
          tabKey: 'ledger',
        },
        {
          label: 'Inbox',
          href: '/inbox',
          icon: MessageSquare,
          isActive: isInbox,
        },
        {
          label: 'Account',
          href: '/intercity?tab=settings',
          icon: User,
          isActive: isAccount,
          tabKey: 'settings',
        },
      ];
    }

    // 6. OWNER / CAR RENTAL LISTER (/lister + partner utility screens)
    if (
      pathname.startsWith('/lister') ||
      ((activeUser?.role === 'LISTER' || (activeUser?.role as string) === 'OWNER') && isPartnerUtilityRoute)
    ) {
      const isLister = pathname === '/lister';
      const isDashboard =
        isLister &&
        (currentTab === 'overview' ||
          currentTab === 'requests' ||
          currentTab === 'analytics' ||
          (!searchParams.get('tab') && !runtimeTab));
      const isSalesLog = isLister && currentTab === 'ledger';
      const isCars =
        isLister &&
        (currentTab === 'fleet' ||
          currentTab === 'add_vehicle' ||
          currentTab === 'availability' ||
          currentTab === 'team');
      const isInbox = pathname === '/inbox';
      const isAccount =
        pathname === '/subscription' ||
        pathname === '/settings' ||
        pathname === '/report' ||
        pathname === '/verify' ||
        (isLister &&
          (currentTab === 'settings' || currentTab === 'subscription' || currentTab === 'profile'));

      return [
        {
          label: 'Home',
          href: '/lister?tab=overview',
          icon: LayoutDashboard,
          isActive: isDashboard,
          tabKey: 'overview',
        },
        {
          label: 'My Cars',
          href: '/lister?tab=fleet',
          icon: Car,
          isActive: isCars,
          tabKey: 'fleet',
        },
        {
          label: 'Sales Log',
          href: '/lister?tab=ledger',
          icon: BookOpen,
          isActive: isSalesLog,
          tabKey: 'ledger',
        },
        {
          label: 'Inbox',
          href: '/inbox',
          icon: MessageSquare,
          isActive: isInbox,
        },
        {
          label: 'Account',
          href: '/lister?tab=settings',
          icon: User,
          isActive: isAccount,
          tabKey: 'settings',
        },
      ];
    }

    // 7. DEFAULT: CUSTOMER / VISITOR (Matching Page 6, 7, 10, 11, 13, 48)
    return [
      {
        label: 'Explore',
        href: '/',
        icon: Compass,
        isActive: pathname === '/' || pathname.startsWith('/listing'),
      },
      {
        label: activeUser ? (activeUser.role === 'CUSTOMER' ? 'Bookings' : 'Dashboard') : 'Bookings',
        href: activeUser ? getUserDashboardPath(activeUser) : '/login?returnUrl=/customer',
        icon: CalendarCheck,
        isActive: pathname === '/customer',
      },
      {
        label: 'Saved',
        href: '/saved',
        icon: Heart,
        isActive: pathname === '/saved',
      },
      {
        label: 'Inbox',
        href: activeUser ? '/inbox' : '/login?returnUrl=/inbox',
        icon: MessageSquare,
        isActive: pathname === '/inbox',
      },
      {
        label: 'Profile',
        href: activeUser ? '/settings' : '/login?returnUrl=/settings',
        icon: User,
        isActive: pathname === '/settings' || pathname === '/login',
      },
    ];
  };

  const tabs = getTabs();

  const navTone: RoleThemeTone =
    pathname === '/driver' || (activeUser?.role === 'DRIVER' && isPartnerUtilityRoute)
      ? 'sky'
      : pathname.startsWith('/intercity') ||
        (activeUser?.role === 'PROVIDER' && activeUser?.providerSubtype === 'CITY_TO_CITY' && isPartnerUtilityRoute)
      ? 'teal'
      : pathname.startsWith('/provider') || (activeUser?.role === 'PROVIDER' && isPartnerUtilityRoute)
      ? activeUser?.providerSubtype === 'COMMERCIAL_CARGO'
        ? 'orange'
        : 'violet'
      : 'emerald';
  const navTheme = getRoleTheme(navTone);

  return (
    <nav
      aria-label="Mobile Navigation"
      className={`md:hidden fixed bottom-2.5 left-3 right-3 z-50 rounded-full ${navTheme.navBg} text-white px-2 py-1.5 ${navTheme.navShadow} border ${navTheme.navBorder} flex items-center justify-between gap-1`}
    >
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const isAction = tab.isAction;
        return (
          <Link
            key={tab.label}
            href={tab.href}
            prefetch={true}
            title={tab.label}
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
            className={`flex items-center justify-center gap-1.5 rounded-full transition-colors duration-100 active:scale-95 min-h-[42px] touch-manipulation select-none ${
              tab.isActive
                ? `bg-white ${navTheme.activeTabText} font-extrabold px-3.5 py-2 shadow-sm shrink-0 whitespace-nowrap`
                : `flex-1 min-w-0 ${navTheme.navIdleText} hover:text-white hover:bg-white/10 px-2 py-2`
            }`}
          >
            <Icon className={`${isAction && !tab.isActive ? 'w-5 h-5 text-emerald-200' : 'w-4 h-4'} stroke-[2.2] shrink-0`} />
            {tab.isActive && (
              <span className="text-[11px] leading-tight tracking-tight font-heading whitespace-nowrap">
                {tab.label}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}

export function MobileNavBar() {
  return (
    <Suspense fallback={null}>
      <MobileNavBarContent />
    </Suspense>
  );
}
