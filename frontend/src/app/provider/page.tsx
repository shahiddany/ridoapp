'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ListerAutoReplyPanel } from '@/components/ListerAutoReplyPanel';
import { SupportTicketsHub } from '@/components/SupportTicketsHub';
import { PartnerRentalLedgerHub } from '@/components/PartnerRentalLedgerHub';
import { PartnerAccountHub } from '@/components/PartnerAccountHub';
import { PartnerHireRidoDriverHub } from '@/components/PartnerHireRidoDriverHub';
import { InAppUserGuide, DashboardTabScrollAnchor } from '@/components/InAppUserGuide';
import { BlueVerifiedBadge } from '@/components/BlueVerifiedBadge';
import { FeaturedUpsellBanner } from '@/components/FeaturedUpsellBanner';
import { NotificationBellButton } from '@/components/NotificationBellButton';
import { DashboardPageSkeleton } from '@/components/DashboardPageSkeleton';
import { ListingApprovalCountdown, ListingLiveStatusStrip } from '@/components/ListingApprovalCountdown';
import { ListerAccountSettings } from '@/components/lister/ListerAccountSettings';
import { resolveAllowedPartnerCities, persistPartnerCustomCity } from '@/data/countries';
import {
  Bus,
  Truck,
  Users,
  Navigation,
  Calendar,
  Clock,
  ShieldCheck,
  CreditCard,
  Building2,
  DollarSign,
  PlusCircle,
  MessageCircle,
  FileText,
  MapPin,
  ArrowRight,
  CheckCircle2,
  Trash2,
  Calculator,
  Layers,
  Settings,
  HelpCircle,
  Edit3,
  X,
  Sparkles,
  AlertCircle,
  MessageSquare,
  ExternalLink,
  Send,
  Phone,
  BarChart2,
  Receipt,
  BookOpen,
  RefreshCw,
} from 'lucide-react';
import { AnalyticsReportHub } from '@/components/AnalyticsReportHub';
import { API_BASE, formatPKR, maskPhone } from '@/lib/api';
import { SubscriptionPricingSection } from '@/components/SubscriptionPricingSection';
import { BillingHistoryManager } from '@/components/BillingHistoryManager';
import {
  getActiveUser,
  setActiveUser,
  getAllRegisteredUsers,
  RegisteredUser,
  logoutActiveUser,
  getApprovedServicesForUser,
  isServiceApprovedForUser,
  getUserDashboardPath,
  SafarServiceType,
  syncSubscriptionExpiries,
} from '@/data/userAuth';
import { MobileNavBar } from '@/components/MobileNavBar';
import { MobileDashboardNavHub, MobileDashboardGroup } from '@/components/MobileDashboardNavHub';
import { SubscriptionExtensionCelebration } from '@/components/SubscriptionExtensionCelebration';
import { MobilePullToRefresh } from '@/components/MobilePullToRefresh';
import { OfflineStatusBanner } from '@/components/OfflineStatusBanner';
import { DashboardStoreWidget } from '@/components/DashboardStoreWidget';
import {
  getUserConversations,
  getConversationMessages,
  sendChatMessage,
  markConversationAsRead,
  syncConversationsFromServer,
  syncMessagesFromServer,
  ChatConversation,
  ChatMessage,
  formatMessageTime,
  getWhatsAppTargetUrl,
  generateOwnerFollowUpWhatsAppText,
} from '@/data/chatEngine';
import { CITY_COMMUTE_AREAS } from '@/data/marketplaceData';
import { useBrandName } from '@/hooks/useSiteBranding';
import { VehiclePhotoGalleryUploader } from '@/components/VehiclePhotoGalleryUploader';

const DEFAULT_ALMAKKA_FLEET = [
  {
    id: 'cf-1',
    model: 'Hyundai Shehzore D-100 Shifting Truck',
    type: 'CARGO_MOVING',
    reg: 'LHR-SH-202',
    capacityTons: 2.5,
    capacityCubicFt: '350 cu. ft',
    baseFare: 4500,
    kmRate: 120,
    helperRate: 1000,
    driverName: 'Aslam Khan',
    baseCity: 'Rawalpindi',
    status: 'READY_FOR_DISPATCH',
  },
  {
    id: 'cf-2',
    model: 'Suzuki Ravi Pickup 800cc',
    type: 'CARGO_MOVING',
    reg: 'LHR-RV-99',
    capacityTons: 0.8,
    capacityCubicFt: '120 cu. ft',
    baseFare: 2500,
    kmRate: 90,
    helperRate: 800,
    driverName: 'Muhammad Imran',
    baseCity: 'Rawalpindi',
    status: 'READY_FOR_DISPATCH',
  },
  {
    id: 'cf-3',
    model: 'Mazda Titan 14-ft Cargo Truck',
    type: 'CARGO_MOVING',
    reg: 'LEA-MZD-410',
    capacityTons: 5.0,
    capacityCubicFt: '750 cu. ft',
    baseFare: 7500,
    kmRate: 160,
    helperRate: 1200,
    driverName: 'Unassigned',
    baseCity: 'Rawalpindi',
    status: 'IN_DEPOT',
  },
];

const DEFAULT_ALMAKKA_DRIVERS = [
  {
    id: 'drv-team-1',
    name: 'Aslam Khan',
    phone: '+92 302 8819204',
    cnic: '35202-9981240-1',
    licenseCategory: 'HTV Heavy Transport',
    assignedTruck: 'Hyundai Shehzore D-100 (LHR-SH-202)',
    status: 'AVAILABLE',
  },
  {
    id: 'drv-team-2',
    name: 'Muhammad Imran',
    phone: '+92 312 4491029',
    cnic: '35201-7712049-3',
    licenseCategory: 'LTV / HTV',
    assignedTruck: 'Suzuki Ravi Cargo (LHR-RV-99)',
    status: 'AVAILABLE',
  },
];

const DEFAULT_ALMAKKA_QUOTES = [
  {
    id: 'q-101',
    customerName: 'Dr. Usman Farooq',
    customerPhone: '+92 333 4910291',
    shiftingType: '3 BHK Full House Shifting',
    fromAddress: 'House 42, Sector G-11/2, Islamabad',
    toAddress: 'Apartment 402, Bahria Town Phase 7, Rawalpindi',
    distanceKm: 28,
    truckRequired: 'Hyundai Shehzore (2.5 Ton)',
    helpersNeeded: 3,
    floorCount: 2,
    date: '2026-11-16',
    quotedAmount: 11400,
    estimatedTotal: 11400,
    assignedDriver: 'Aslam Khan',
    status: 'CONFIRMED',
  },
  {
    id: 'q-102',
    customerName: 'Saima Waqas',
    customerPhone: '+92 300 8192041',
    shiftingType: 'Office Furniture & Relocation',
    fromAddress: 'Gulberg III, Main Boulevard, Lahore',
    toAddress: 'DHA Phase 6, Raya Fairways, Lahore',
    distanceKm: 18,
    truckRequired: 'Mazda Titan (5.0 Ton)',
    helpersNeeded: 4,
    floorCount: 1,
    date: '2026-11-18',
    quotedAmount: 14500,
    estimatedTotal: 14500,
    assignedDriver: 'Muhammad Imran',
    status: 'PENDING_APPROVAL',
  },
];

const DEFAULT_SUBHAN_FLEET = [
  {
    id: 'cf-4',
    model: 'Toyota HiAce Grand Cabin (14 Seats)',
    type: 'PASSENGER_SHUTTLE',
    reg: 'LEA-24-9988',
    capacityTons: null,
    capacityCubicFt: '14 Passengers',
    baseFare: 3500,
    kmRate: 100,
    helperRate: 500,
    driverName: 'Tariq Mahmood',
    baseCity: 'Lahore',
    status: 'ON_DAILY_ROUTE',
  },
  {
    id: 'cf-5',
    model: 'Toyota Coaster Executive (22 Seats)',
    type: 'PASSENGER_SHUTTLE',
    reg: 'ISB-CS-202',
    capacityTons: null,
    capacityCubicFt: '22 Passengers',
    baseFare: 6000,
    kmRate: 140,
    helperRate: 600,
    driverName: 'Nadeem Akhtar',
    baseCity: 'Islamabad',
    status: 'ON_DAILY_ROUTE',
  },
];

const DEFAULT_SUBHAN_DRIVERS = [
  {
    id: 'drv-team-3',
    name: 'Tariq Mahmood',
    phone: '+92 301 9821045',
    cnic: '35201-4412098-5',
    licenseCategory: 'PSV / HTV',
    assignedTruck: 'Toyota HiAce Grand Cabin (LEA-24-9988)',
    status: 'ON_DUTY',
  },
  {
    id: 'drv-team-4',
    name: 'Nadeem Akhtar',
    phone: '+92 333 5510291',
    cnic: '35202-1102948-7',
    licenseCategory: 'PSV Coaster Special',
    assignedTruck: 'Toyota Coaster Executive (ISB-CS-202)',
    status: 'ON_ROUTE',
  },
];

const DEFAULT_SUBHAN_ROUTES = [
  {
    id: 'rt-1',
    title: 'Johar Town ➔ Gulberg Main Blvd / Mall Road',
    type: 'PICK_AND_DROP',
    city: 'Lahore',
    vehicle: 'Toyota HiAce Grand Cabin (LEA-24-9988)',
    assignedDriver: 'Tariq Mahmood',
    driverPhone: '+92 301 9821045',
    timings: '07:20 AM – 05:30 PM',
    capacity: 14,
    filledSeats: 11,
    availableSeats: 3,
    monthlySeatRate: 8500,
    dailySeatRate: 500,
    category: 'Corporate & Office Executives',
    acStatus: 'Chilled Dual AC',
    stops: [
      { stop: 'Johar Town G-1 Market', time: '07:20 AM' },
      { stop: 'Doctor Hospital Canal', time: '07:40 AM' },
      { stop: 'Muslim Town Flyover', time: '08:00 AM' },
      { stop: 'Gulberg Main Boulevard', time: '08:20 AM' },
      { stop: 'Mall Road / Charing Cross', time: '08:35 AM' },
    ],
    status: 'ACTIVE',
  },
  {
    id: 'rt-2',
    title: 'Rawalpindi Saddar ➔ Islamabad Blue Area / F-8',
    type: 'PICK_AND_DROP',
    city: 'Islamabad',
    vehicle: 'Toyota Coaster Executive (ISB-CS-202)',
    assignedDriver: 'Nadeem Akhtar',
    driverPhone: '+92 333 5510291',
    timings: '07:15 AM – 05:00 PM',
    capacity: 22,
    filledSeats: 16,
    availableSeats: 6,
    monthlySeatRate: 9500,
    dailySeatRate: 500,
    category: 'Office Staff & Executives',
    acStatus: 'Chilled Dual AC',
    stops: [
      { stop: 'Saddar Metro Station', time: '07:15 AM' },
      { stop: 'Chandni Chowk Murree Rd', time: '07:30 AM' },
      { stop: 'Faizabad Interchange', time: '07:45 AM' },
      { stop: 'Zero Point Islamabad', time: '08:00 AM' },
      { stop: 'Blue Area (Stock Exchange)', time: '08:15 AM' },
      { stop: 'F-8 Markaz Courts', time: '08:30 AM' },
    ],
    status: 'ACTIVE',
  },
];

const VEHICLE_PRESETS = [
  // Cargo & Moving Presets (Any vehicle size from Mini Loader to 20ft+ Heavy Container)
  {
    id: 'p-loader',
    label: 'Loader Rickshaw (0.5T)',
    model: 'Loader Rickshaw / Mini Pickup (0.5 Ton)',
    type: 'CARGO_MOVING',
    icon: '🛺',
    tons: 0.5,
    vol: '80 cu. ft',
    seats: 2,
    base: 1800,
    km: 75,
    helper: 700,
  },
  {
    id: 'p-shehzore',
    label: 'Shehzore (2.5T)',
    model: 'Hyundai Shehzore D-100 (2.5 Ton)',
    type: 'CARGO_MOVING',
    icon: '🚚',
    tons: 2.5,
    vol: '350 cu. ft',
    seats: 3,
    base: 4500,
    km: 120,
    helper: 1000,
  },
  {
    id: 'p-ravi',
    label: 'Ravi Pickup (0.8T)',
    model: 'Suzuki Ravi Pickup 800cc',
    type: 'CARGO_MOVING',
    icon: '🛻',
    tons: 0.8,
    vol: '120 cu. ft',
    seats: 2,
    base: 2500,
    km: 90,
    helper: 800,
  },
  {
    id: 'p-mazda',
    label: 'Mazda Titan (5.0T)',
    model: 'Mazda Titan 14-ft Cargo Truck',
    type: 'CARGO_MOVING',
    icon: '🚛',
    tons: 5.0,
    vol: '750 cu. ft',
    seats: 3,
    base: 7500,
    km: 160,
    helper: 1200,
  },
  {
    id: 'p-flatbed',
    label: 'Master Flatbed (7.0T)',
    model: 'Master / Isuzu Flatbed Hauler',
    type: 'CARGO_MOVING',
    icon: '🏗️',
    tons: 7.0,
    vol: 'Open Flatbed 18ft',
    seats: 3,
    base: 9500,
    km: 180,
    helper: 1500,
  },
  {
    id: 'p-container',
    label: '20ft Container (12T)',
    model: '20ft Covered Container Truck (Commercial Goods)',
    type: 'CARGO_MOVING',
    icon: '📦',
    tons: 12.0,
    vol: '1,200 cu. ft Covered',
    seats: 3,
    base: 16500,
    km: 240,
    helper: 1800,
  },

  // Commuter Shuttle Presets
  {
    id: 'p-hiace',
    label: 'HiAce Van (14 Seats)',
    model: 'Toyota HiAce Grand Cabin (14 Seats)',
    type: 'PASSENGER_SHUTTLE',
    icon: '🚐',
    tons: 0,
    vol: '14 Passengers',
    seats: 14,
    base: 3500,
    km: 100,
    helper: 500,
  },
  {
    id: 'p-coaster',
    label: 'Coaster (22 Seats)',
    model: 'Toyota Coaster Executive (22 Seats)',
    type: 'PASSENGER_SHUTTLE',
    icon: '🚌',
    tons: 0,
    vol: '22 Passengers',
    seats: 22,
    base: 6000,
    km: 140,
    helper: 600,
  },
  {
    id: 'p-apv',
    label: 'Suzuki APV (7 Seats)',
    model: 'Suzuki APV GLX Dual AC (7 Seats)',
    type: 'PASSENGER_SHUTTLE',
    icon: '🚐',
    tons: 0,
    vol: '7 Passengers',
    seats: 7,
    base: 2800,
    km: 85,
    helper: 400,
  },
];

export default function ServiceProviderDashboardPage() {
  const [activeTab, setActiveTab] = useState<
    'overview' | 'analytics' | 'pricing' | 'team' | 'fleet' | 'routes' | 'quotes' | 'ledger' | 'chats' | 'subscription' | 'settings'
  >('overview');

  const hasSyncedProviderTabRef = React.useRef(false);
  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!hasSyncedProviderTabRef.current) {
      const t = new URLSearchParams(window.location.search).get('tab');
      if (t) setActiveTab(t as any);
      hasSyncedProviderTabRef.current = true;
      return;
    }
    const url = new URL(window.location.href);
    url.searchParams.set('tab', String(activeTab));
    window.history.replaceState(window.history.state, '', url.pathname + url.search);
  }, [activeTab]);

  React.useEffect(() => {
    const onSwitchTab = (e: Event) => {
      const next = (e as CustomEvent)?.detail?.tab;
      if (next) setActiveTab(next);
    };
    window.addEventListener('safarpk_provider_switch_tab', onSwitchTab);
    return () => window.removeEventListener('safarpk_provider_switch_tab', onSwitchTab);
  }, []);

  // Active Authenticated Provider
  const brandName = useBrandName();
  const [currentUser, setCurrentUser] = useState<RegisteredUser | null>(null);
  const [isLoadingSubscription, setIsLoadingSubscription] = useState(true);

  // Provider In-App Customer Chats State
  const [providerConversations, setProviderConversations] = useState<ChatConversation[]>([]);
  const [activeProviderChatId, setActiveProviderChatId] = useState<string>('');
  const [providerChatMessages, setProviderChatMessages] = useState<ChatMessage[]>([]);
  const [providerChatInput, setProviderChatInput] = useState<string>('');
  const [providerChatMobileView, setProviderChatMobileView] = useState<'LIST' | 'CONV'>('LIST');

  // Provider Mode: Strictly Distinguish Pick & Drop Shuttles (Violet) vs Commercial Cargo/Shifting (Orange)
  // Always initialize deterministically so SSR HTML and initial client hydration HTML match 100%;
  // `useEffect` resolves `?mode=` / `providerSubtype` immediately while `<DashboardPageSkeleton />` gates initial render.
  const [providerMode, setProviderMode] = useState<'PICK_AND_DROP' | 'COMMERCIAL_CARGO'>('COMMERCIAL_CARGO');
  const [isRedirectingOut, setIsRedirectingOut] = useState<boolean>(false);
  const [featuredQuotaLimit, setFeaturedQuotaLimit] = useState<number>(0);
  const [weeklyBoostQuotaLimit, setWeeklyBoostQuotaLimit] = useState<number>(0);
  const [isVerifiedPartner, setIsVerifiedPartner] = useState<boolean>(false);
  const [featuredExpiresAtIso, setFeaturedExpiresAtIso] = useState<string | null>(null);

  React.useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const mode = params.get('mode');
      if (mode === 'city_to_city') {
        setIsRedirectingOut(true);
        const tabParam = params.get('tab');
        const nextHref =
          tabParam === 'subscription'
            ? '/intercity?tab=billing'
            : tabParam === 'ledger'
            ? '/intercity?tab=ledger'
            : tabParam === 'analytics'
            ? '/intercity?tab=analytics'
            : tabParam === 'settings'
            ? '/intercity?tab=settings'
            : '/intercity';
        window.location.replace(nextHref);
        return;
      }
      if (mode === 'pick_and_drop') {
        setProviderMode('PICK_AND_DROP');
        setActiveTab('routes');
      } else if (mode === 'commercial_cargo') {
        setProviderMode('COMMERCIAL_CARGO');
        setActiveTab('pricing');
      }
      const tab = params.get('tab');
      if (tab && ['overview', 'analytics', 'pricing', 'team', 'fleet', 'routes', 'quotes', 'ledger', 'chats', 'subscription', 'settings'].includes(tab)) {
        setActiveTab(tab as any);
      }
    }
  }, []);

  // Commercial Provider Business State (hydrated from authenticated session)
  const [companyName, setCompanyName] = useState('');
  const [managerName, setManagerName] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [cityBase, setCityBase] = useState('Lahore');

  const [isCustomerBlocked, setIsCustomerBlocked] = React.useState(false);
  const [sessionTick, setSessionTick] = React.useState(0);

  const approvedServices = React.useMemo(() => {
    return currentUser ? getApprovedServicesForUser(currentUser) : ['PICK_AND_DROP', 'HOME_SHIFTING'];
  }, [currentUser]);

  const hasPickAndDrop = approvedServices.includes('PICK_AND_DROP');
  const hasHomeShifting = approvedServices.includes('HOME_SHIFTING');

  // Sync with logged-in user profile & enforce Provider role guard
  React.useEffect(() => {
    syncSubscriptionExpiries();
    const user = getActiveUser();
    if (!user) {
      fetch('/api/auth/me', { credentials: 'include', cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (data?.authenticated && data?.user) {
            setActiveUser(data.user);
            setSessionTick((t) => t + 1);
            return;
          }
          window.location.replace('/login?redirect=/provider');
        })
        .catch(() => {
          window.location.replace('/login?redirect=/provider');
        });
      return;
    }

    if (user.role !== 'PROVIDER') {
      setIsRedirectingOut(true);
      if (typeof window !== 'undefined') {
        window.location.replace(getUserDashboardPath(user));
      }
      return;
    }

    // City-to-City operators MUST go to their dedicated Teal /intercity dashboard — NEVER render /provider (Shuttles/Movers)
    const userServices = getApprovedServicesForUser(user);
    if (
      user.providerSubtype === 'CITY_TO_CITY' &&
      !userServices.includes('PICK_AND_DROP') &&
      !userServices.includes('HOME_SHIFTING')
    ) {
      setIsRedirectingOut(true);
      if (typeof window !== 'undefined') {
        window.location.replace('/intercity');
      }
      return;
    }

    if (user && user.role === 'PROVIDER') {
      setCurrentUser(user);
      fetch(`/api/subscriptions?t=${Date.now()}`, { cache: 'no-store', credentials: 'include' })
        .then((r) => (r.ok ? r.json() : null))
        .then((subData) => {
          if (subData?.success && Array.isArray(subData.subscriptions)) {
            const activeSub = subData.subscriptions.find(
              (s: any) =>
                String(s.purchase_type || 'SUBSCRIPTION') !== 'FEATURED_ADDON' &&
                s.status === 'ACTIVE' &&
                (!s.expires_at || new Date(s.expires_at) > new Date())
            );
            setFeaturedQuotaLimit(Number(activeSub?.featured_quota || 0));
            setWeeklyBoostQuotaLimit(Number(activeSub?.weekly_boost_quota || 0));
            setIsVerifiedPartner(Boolean(activeSub?.includes_verified_badge));
            setFeaturedExpiresAtIso(activeSub?.featured_entitlement_expires_at || activeSub?.expires_at || null);
            const latestSub = activeSub || subData.subscriptions.find((s: any) => String(s.purchase_type || 'SUBSCRIPTION') !== 'FEATURED_ADDON' && s.status === 'PENDING_APPROVAL') || subData.subscriptions[0];
            if (latestSub) {
              const syncedSub = {
                ...(user.subscription || {}),
                planName: latestSub.catalog_plan_name || latestSub.plan_name || user.subscription?.planName || 'Provider Pass',
                status: latestSub.status,
                quota: Number(latestSub.max_listings_quota ?? latestSub.max_quota ?? user.subscription?.quota ?? 5),
                validUntil: latestSub.expires_at || user.subscription?.validUntil,
                startDate: latestSub.started_at || user.subscription?.startDate,
                amountPaid: Number(latestSub.amount_paid_pkr ?? latestSub.price_pkr ?? 0),
                paymentRef: latestSub.payment_reference || user.subscription?.paymentRef,
                paymentMode: latestSub.payment_mode || user.subscription?.paymentMode,
                billingCycle: latestSub.billing_cycle || user.subscription?.billingCycle,
              };
              const updatedUser = { ...user, subscription: syncedSub };
              setCurrentUser(updatedUser);
              setActiveUser(updatedUser);
            }
          }
        })
        .catch(() => {})
        .finally(() => setIsLoadingSubscription(false));
      if (user.businessName) setCompanyName(user.businessName);
      if (user.name) setManagerName(user.name);
      if (user.phone) setContactPhone(user.phone);
      if (user.city) {
        setCityBase(user.city);
        setServiceCoverageCities((prev) => (prev.includes(user.city) ? prev : [user.city, ...prev]));
      }

      // Sync Admin-allowed partner cities & custom-city permission from Neon DB
      fetch('/api/settings', { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          const policy = data?.settings?.partnerCityPolicy;
          if (policy) {
            const allowed = resolveAllowedPartnerCities(policy);
            setAvailableCoverageCities(allowed);
            setAdminAllowsCustomCity(Boolean(policy.allowCustomCity));
            if (allowed.length > 0 && !allowed.includes(user.city || '')) {
              setCityBase(allowed[0]);
            }
          }
        })
        .catch(() => {})
        .finally(() => setIsLoadingSubscription(false));
      const services = getApprovedServicesForUser(user);
      if (services.includes('PICK_AND_DROP') && !services.includes('HOME_SHIFTING')) {
        setProviderMode('PICK_AND_DROP');
        setActiveTab((prev) => (prev === 'pricing' || prev === 'quotes' ? 'routes' : prev));
      } else if (services.includes('HOME_SHIFTING') && !services.includes('PICK_AND_DROP')) {
        setProviderMode('COMMERCIAL_CARGO');
        setActiveTab((prev) => (prev === 'routes' ? 'pricing' : prev));
      } else if (user.providerSubtype === 'PICK_AND_DROP') {
        setProviderMode('PICK_AND_DROP');
      } else if (user.providerSubtype === 'COMMERCIAL_CARGO') {
        setProviderMode('COMMERCIAL_CARGO');
      }

      // Dynamic Per-Account Isolation & Storage Sync
      const userKey = user?.id || (user?.email ? user.email.replace(/[^a-zA-Z0-9]/g, '_') : 'guest_provider');
      const isDemo = Boolean(user?.id && user.id.startsWith('usr-demo-'));
      const isShuttleOnly = user.email === 'subhan.shuttles@safarpk.com' || (services.includes('PICK_AND_DROP') && !services.includes('HOME_SHIFTING'));

      // 1. Fleet
      try {
        const savedFleet = localStorage.getItem(`safarpk_provider_fleet_${userKey}`);
        if (savedFleet) {
          let parsed = JSON.parse(savedFleet);
          if (Array.isArray(parsed)) {
            if (isShuttleOnly) {
              parsed = parsed.map((v: any) => ({
                ...v,
                type: 'PASSENGER_SHUTTLE',
                capacityCubicFt: v.capacityCubicFt && (v.capacityCubicFt.includes('cu. ft') || v.capacityCubicFt.includes('Tons'))
                  ? '14 Passengers'
                  : (v.capacityCubicFt || '14 Passengers'),
              }));
            }
            setCommercialFleet(parsed);
            if (parsed.length > 0) setSelectedCalcVehicleId(parsed[0].id);
          }
        } else {
          setCommercialFleet([]);
        }
      } catch {}

      // 2. Drivers
      try {
        const savedDrivers = localStorage.getItem(`safarpk_provider_drivers_${userKey}`);
        if (savedDrivers) {
          const parsed = JSON.parse(savedDrivers);
          if (Array.isArray(parsed)) setDriverTeam(parsed);
        } else {
          setDriverTeam([]);
        }
      } catch {}

      // 3. Quotes
      try {
        const savedQuotes = localStorage.getItem(`safarpk_provider_quotes_${userKey}`);
        if (savedQuotes) {
          const parsed = JSON.parse(savedQuotes);
          if (Array.isArray(parsed)) setQuoteRequests(parsed);
        } else {
          setQuoteRequests([]);
        }
      } catch {}

      // 4. Routes (Synced with Neon DB /api/shuttles + /api/movers)
      try {
        const savedRoutes = localStorage.getItem(`safarpk_provider_routes_${userKey}`);
        if (savedRoutes) {
          const parsed = JSON.parse(savedRoutes);
          if (Array.isArray(parsed)) setRoutes(parsed);
        } else {
          setRoutes([]);
        }
      } catch {}

      if (!isDemo && /^[0-9a-f-]{36}$/i.test(String(user.id))) {
        fetch('/api/profile', { credentials: 'include', cache: 'no-store' })
          .then((r) => (r.ok ? r.json() : null))
          .then((pData) => {
            const prof = pData?.profile;
            if (!prof) return;
            if (prof.business_name) setCompanyName(prof.business_name);
            if (prof.full_name) setManagerName(prof.full_name);
            if (prof.phone) setContactPhone(prof.phone);
            if (prof.city) setCityBase(prof.city);
            const mvRates = prof.role_preferences?.movingRates;
            if (mvRates && typeof mvRates === 'object') {
              setRates((prev) => ({
                ...prev,
                ratePerKmLocal: Number(mvRates.ratePerKmLocal ?? prev.ratePerKmLocal),
                ratePerKmIntercity: Number(mvRates.ratePerKmIntercity ?? prev.ratePerKmIntercity),
                ratePerMazdoor: Number(mvRates.ratePerMazdoor ?? prev.ratePerMazdoor),
                floorSurchargePerFloor: Number(mvRates.floorSurchargePerFloor ?? prev.floorSurchargePerFloor),
                includedBaseKm: Number(mvRates.includedBaseKm ?? prev.includedBaseKm),
              }));
            }
            if (Array.isArray(prof.role_preferences?.serviceCoverageCities) && prof.role_preferences.serviceCoverageCities.length > 0) {
              setServiceCoverageCities(prof.role_preferences.serviceCoverageCities.map(String));
            }
          })
          .catch(() => {});

        fetch(`/api/shuttles?providerId=${encodeURIComponent(user.id)}&includePaused=true`, { credentials: 'include', cache: 'no-store' })
          .then((r) => (r.ok ? r.json() : null))
          .then((sData) => {
            if (sData?.success && Array.isArray(sData.shuttles)) {
              const dbRoutes = sData.shuttles.map((s: any) => ({
                id: String(s.id),
                title: s.route_name,
                type: 'PICK_AND_DROP',
                city: s.city,
                vehicle: s.vehicle_model || 'Toyota HiAce AC',
                assignedDriver: s.assigned_driver_name || s.operator_name || user.name,
                driverPhone: s.phone || user.phone,
                timings: `${s.morning_time_label || s.morning_departure_time || '07:45'} – ${s.evening_time_label || s.evening_return_time || '17:30'}`,
                capacity: Number(s.total_seats || 14),
                filledSeats: Math.max(0, Number(s.total_seats || 14) - Number(s.available_seats || 0)),
                availableSeats: Number(s.available_seats || 0),
                monthlySeatRate: Number(s.monthly_fare_pkr || 9500),
                dailySeatRate: Number(s.daily_fare_pkr || 500),
                category: s.category || 'Office & Corporate',
                acStatus: s.ac_status || 'Chilled Dual AC',
                stops: Array.isArray(s.stop_timings) && s.stop_timings.length > 0 ? s.stop_timings : [],
                images: Array.isArray(s.image_gallery) ? s.image_gallery.map(String).filter(Boolean).slice(0, 5) : [],
                img: Array.isArray(s.image_gallery) && s.image_gallery[0] ? String(s.image_gallery[0]) : '',
                status: s.moderation_status === 'PENDING_APPROVAL' ? 'PENDING_APPROVAL' : s.moderation_status === 'REJECTED' ? 'REJECTED' : s.is_active ? 'ACTIVE' : 'PAUSED',
                moderationStatus: s.moderation_status || 'APPROVED',
                moderationNote: s.moderation_note || '',
                createdAt: s.created_at || new Date().toISOString(),
                subscriptionExpiresAt: s.subscription_expires_at || null,
                isFeatured: Boolean(s.is_featured),
                weekly_boosts_used: Number(s.weekly_boosts_used || 0),
                boost_window_started_at: s.boost_window_started_at || null,
              }));
              setRoutes(dbRoutes);
              try {
                localStorage.removeItem(`safarpk_provider_routes_${userKey}`);
              } catch {}
            }
          })
          .catch(() => {});

        fetch(`/api/movers?providerId=${encodeURIComponent(user.id)}&includePaused=true`, { credentials: 'include', cache: 'no-store' })
          .then((r) => (r.ok ? r.json() : null))
          .then((mData) => {
            if (mData?.success && Array.isArray(mData.movers)) {
              const dbTrucks = mData.movers.map((m: any) => {
                const specs = m.vehicle_specs && typeof m.vehicle_specs === 'object' ? m.vehicle_specs : {};
                const isShuttleVan = Boolean(specs.isShuttleFleet || specs.truckCategory === 'PASSENGER_SHUTTLE');
                const resolvedType = isShuttleVan ? 'PASSENGER_SHUTTLE' : (specs.truckCategory || 'CARGO_MOVING');
                return {
                  id: String(m.id),
                  model: m.trucks || m.truck_type || (isShuttleVan ? 'Toyota HiAce Grand Cabin' : 'Hyundai Shehzore D-100'),
                  type: resolvedType,
                  reg: specs.reg || m.reg || `MOV-${String(m.id).slice(0, 5).toUpperCase()}`,
                  capacityTons: isShuttleVan ? null : Number(specs.capacityTons ?? m.capacity_tons ?? 2.5),
                  capacityCubicFt: specs.capacityCubicFt || m.capacity_cubic_ft || m.truck_type || (isShuttleVan ? '14 Passengers' : '350 cu. ft'),
                  baseFare: Number(m.base_rate_pkr || 4500),
                  kmRate: Number(m.per_km_rate_pkr || 120),
                  helperRate: Number(m.per_helper_rate_pkr || 1000),
                  driverName: specs.driverName || m.driver_name || 'Unassigned',
                  baseCity: m.city || user.city || 'Karachi',
                  images: Array.isArray(m.image_gallery) ? m.image_gallery.map(String).filter(Boolean).slice(0, 5) : [],
                  img: Array.isArray(m.image_gallery) && m.image_gallery[0] ? String(m.image_gallery[0]) : '',
                  status: m.moderation_status === 'PENDING_APPROVAL' ? 'PENDING_APPROVAL' : m.moderation_status === 'REJECTED' ? 'REJECTED' : m.is_paused ? 'IN_DEPOT' : (isShuttleVan ? 'ON_DAILY_ROUTE' : 'READY_FOR_DISPATCH'),
                  moderationStatus: m.moderation_status || 'APPROVED',
                  moderationNote: m.moderation_note || '',
                  createdAt: m.created_at || new Date().toISOString(),
                  subscriptionExpiresAt: m.subscription_expires_at || null,
                  isPaused: Boolean(m.is_paused),
                  isFeatured: Boolean(m.is_featured),
                  weekly_boosts_used: Number(m.weekly_boosts_used || 0),
                  boost_window_started_at: m.boost_window_started_at || null,
                };
              });
              const firstWithRates = mData.movers.find((m: any) => m?.vehicle_specs && (m.vehicle_specs.ratePerKmIntercity || m.vehicle_specs.floorSurchargePerFloor));
              if (firstWithRates?.vehicle_specs) {
                setRates((prev) => ({
                  ...prev,
                  ratePerKmIntercity: Number(firstWithRates.vehicle_specs.ratePerKmIntercity ?? prev.ratePerKmIntercity),
                  floorSurchargePerFloor: Number(firstWithRates.vehicle_specs.floorSurchargePerFloor ?? prev.floorSurchargePerFloor),
                }));
              }
              setCommercialFleet(dbTrucks);
              if (dbTrucks.length > 0) setSelectedCalcVehicleId(dbTrucks[0].id);
              try {
                localStorage.removeItem(`safarpk_provider_fleet_${userKey}`);
              } catch {}
            }
          })
          .catch(() => {});

        fetch('/api/fleet-drivers', { credentials: 'include', cache: 'no-store' })
          .then((r) => (r.ok ? r.json() : null))
          .then((fdData) => {
            if (fdData?.success && Array.isArray(fdData.drivers)) {
              const dbTeam = fdData.drivers.map((d: any) => ({
                id: String(d.id),
                name: d.full_name || 'Fleet Driver',
                phone: d.phone || '',
                cnic: d.cnic || '35201-XXXXXXX-X',
                licenseCategory: d.license_category || 'HTV',
                assignedVehicleId: d.assigned_vehicle_id ? String(d.assigned_vehicle_id) : '',
                assignedTruck: d.assigned_vehicle_label || 'Unassigned',
                status: d.status === 'ON_TRIP' ? 'ON_TRIP' : 'AVAILABLE',
              }));
              setDriverTeam(dbTeam);
              try {
                localStorage.removeItem(`safarpk_provider_drivers_${userKey}`);
              } catch {}
            }
          })
          .catch(() => {});

        Promise.all([
          fetch('/api/bookings', { credentials: 'include', cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)),
          fetch('/api/leads', { credentials: 'include', cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)),
          fetch('/api/movers?mode=quotes', { credentials: 'include', cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)),
        ])
          .then(([bData, lData, mqData]) => {
            const dbQuotes: any[] = [];
            if (mqData?.success && Array.isArray(mqData.quotes)) {
              for (const mq of mqData.quotes) {
                dbQuotes.push({
                  id: String(mq.id),
                  customerName: mq.customer_phone ? `Client (${mq.customer_phone})` : 'Moving Quote Client',
                  customerPhone: mq.customer_phone || '',
                  shiftingType: mq.service_type || 'Home / Commercial Shifting',
                  fromAddress: mq.pickup_address || user.city || 'Origin',
                  toAddress: mq.dropoff_address || 'Destination',
                  distanceKm: Number(mq.estimated_distance_km || 15),
                  truckRequired: mq.truck_type || 'Shehzore (2.5 Ton)',
                  helpersNeeded: Number(mq.helpers_count ?? 2),
                  floorCount: Number(mq.floor_number ?? 0),
                  date: mq.created_at ? String(mq.created_at).slice(0, 10) : 'Recent',
                  quotedAmount: Number(mq.quoted_price_pkr || 4500),
                  estimatedTotal: Number(mq.quoted_price_pkr || 4500),
                  assignedDriver: 'Unassigned',
                  status: 'NEW_INQUIRY',
                });
              }
            }
            if (bData?.success && Array.isArray(bData.bookings)) {
              for (const b of bData.bookings) {
                if (b.lister_id === user.id && b.booking_status !== 'DECLINED' && b.booking_status !== 'CANCELLED') {
                  const amt = Number(b.total_amount_pkr || 4500);
                  dbQuotes.push({
                    id: String(b.booking_reference || b.id),
                    bookingUuid: String(b.id),
                    isDbBooking: true,
                    rawBookingStatus: String(b.booking_status || 'PENDING').toUpperCase(),
                    serviceType: String(b.service_type || ''),
                    customerName: b.customer_name || 'Verified Client',
                    customerPhone: b.customer_phone || '',
                    shiftingType: b.service_type === 'PICK_AND_DROP' ? 'Commuter Pass Request' : 'Home / Goods Shifting',
                    fromAddress: b.pickup_location || user.city || 'City',
                    toAddress: b.dropoff_location || 'Destination',
                    distanceKm: 15,
                    truckRequired: b.listing_title || 'Commercial Vehicle',
                    helpersNeeded: 2,
                    floorCount: 0,
                    date: b.start_date ? String(b.start_date).slice(0, 10) : 'Scheduled',
                    bookedAt: b.created_at || null,
                    confirmedAt: b.confirmed_at || null,
                    quotedAmount: amt,
                    estimatedTotal: amt,
                    assignedDriver: b.assigned_driver_name || 'Unassigned',
                    status:
                      b.booking_status === 'COMPLETED'
                        ? 'COMPLETED'
                        : b.booking_status === 'CONFIRMED' || b.booking_status === 'ACTIVE'
                        ? 'CONFIRMED'
                        : 'NEW_INQUIRY',
                  });
                }
              }
            }
            if (lData?.success && Array.isArray(lData.leads)) {
              for (const ld of lData.leads) {
                if (ld.provider_id === user.id) {
                  dbQuotes.push({
                    id: `LEAD-${String(ld.id).slice(0, 6).toUpperCase()}`,
                    leadUuid: String(ld.id),
                    leadStatus: String(ld.status || 'NEW').toUpperCase(),
                    customerName: ld.customer_name || 'Customer Inquiry',
                    customerPhone: ld.customer_phone || '',
                    shiftingType: `${ld.action_type || 'WHATSAPP'} Inquiry`,
                    fromAddress: ld.city || user.city || 'City',
                    toAddress: ld.listing_title || 'Direct Request',
                    distanceKm: 10,
                    truckRequired: ld.listing_title || 'Service Listing',
                    helpersNeeded: 0,
                    floorCount: 0,
                    date: ld.created_at ? String(ld.created_at).slice(0, 10) : 'Recent',
                    quotedAmount: 0,
                    estimatedTotal: 0,
                    assignedDriver: 'Unassigned',
                    status: ld.status === 'CONVERTED' ? 'CONFIRMED' : ld.status === 'CONTACTED' ? 'CONTACTED' : 'NEW_INQUIRY',
                  });
                }
              }
            }
            if (bData?.success || lData?.success || mqData?.success) {
              setQuoteRequests(dbQuotes);
              try {
                localStorage.removeItem(`safarpk_provider_quotes_${userKey}`);
              } catch {}
            }
          })
          .catch(() => {});
      }
    }
  }, [sessionTick]);

  React.useEffect(() => {
    const onPartnerSync = () => setSessionTick((t) => t + 1);
    const poll = window.setInterval(() => {
      if (typeof document === 'undefined' || document.visibilityState === 'visible') {
        setSessionTick((t) => t + 1);
      }
    }, 8_000);
    window.addEventListener('rido_partner_listings_sync', onPartnerSync);
    window.addEventListener('focus', onPartnerSync);
    return () => {
      window.clearInterval(poll);
      window.removeEventListener('rido_partner_listings_sync', onPartnerSync);
      window.removeEventListener('focus', onPartnerSync);
    };
  }, []);

  // Sync Provider In-App Chats from Neon DB
  React.useEffect(() => {
    if (!currentUser) return;
    let active = true;
    const syncChats = async () => {
      const convs = await syncConversationsFromServer(currentUser);
      if (!active) return;
      setProviderConversations(convs);
      if (convs.length > 0 && !activeProviderChatId) {
        setActiveProviderChatId(convs[0].id);
      }
    };
    syncChats();
    const timer = setInterval(syncChats, 6000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [currentUser]);

  React.useEffect(() => {
    if (!activeProviderChatId || !currentUser) return;
    let active = true;
    const syncActiveMsgs = async () => {
      markConversationAsRead(activeProviderChatId, currentUser.id);
      const msgs = await syncMessagesFromServer(activeProviderChatId);
      if (!active) return;
      setProviderChatMessages(msgs);
      setProviderConversations(getUserConversations(currentUser));
    };
    syncActiveMsgs();
    const timer = setInterval(syncActiveMsgs, 4500);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [activeProviderChatId, currentUser]);

  React.useEffect(() => {
    const handleChatUpdate = (e: any) => {
      const activeProvider = currentUser || {
        id: 'usr-demo-provider',
        name: managerName,
        role: 'PROVIDER' as any,
        phone: contactPhone,
        city: cityBase,
      };
      const convs = getUserConversations(activeProvider as any);
      setProviderConversations(convs);
      if (activeProviderChatId && e.detail?.conversationId === activeProviderChatId) {
        setProviderChatMessages(getConversationMessages(activeProviderChatId));
      }
    };
    window.addEventListener('safarpk_chat_updated', handleChatUpdate);
    window.addEventListener('storage', handleChatUpdate);
    return () => {
      window.removeEventListener('safarpk_chat_updated', handleChatUpdate);
      window.removeEventListener('storage', handleChatUpdate);
    };
  }, [activeProviderChatId, currentUser]);

  const handleSendProviderMessage = () => {
    if (!providerChatInput.trim() || !activeProviderChatId) return;
    const activeProvider = currentUser || {
      id: 'usr-demo-provider',
      name: managerName || 'Haji Abdul Rasheed',
      businessName: companyName || 'Pak Movers & Al-Makkah Logistics',
      role: 'PROVIDER' as any,
      city: cityBase || 'Lahore',
      phone: contactPhone || '+92 321 4409124',
      countryCode: 'PK',
      registeredAt: new Date().toISOString(),
      subscription: { status: 'ACTIVE', quota: 10, usedQuota: 2 },
      metrics: { viewCount: 0, leadsCount: 0, clickCount: 0, lastActive: 'Now' },
      activities: [],
    };

    const activeConv = providerConversations.find((c) => c.id === activeProviderChatId);
    if (!activeConv) return;

    const partnerId =
      activeConv.participantIds.find((id) => id !== activeProvider.id) || 'usr-demo-customer';
    const partnerName = activeConv.participantNames[partnerId] || 'Customer Booker';

    sendChatMessage({
      conversationId: activeProviderChatId,
      senderUser: activeProvider as any,
      receiverId: partnerId,
      receiverName: partnerName,
      text: providerChatInput.trim(),
      ref: activeConv.bookingRef,
      itemDetails: activeConv.about,
    });

    setProviderChatInput('');
    setProviderChatMessages(getConversationMessages(activeProviderChatId));
  };

  const unreadProviderChatsCount = providerConversations.reduce((acc, c) => {
    const providerId = currentUser?.id || 'usr-demo-provider';
    return acc + (c.unreadCountFor?.[providerId] || 0);
  }, 0);
  const [availableCoverageCities, setAvailableCoverageCities] = useState<string[]>(resolveAllowedPartnerCities());
  const [adminAllowsCustomCity, setAdminAllowsCustomCity] = useState(false);
  const canAddCustomCity = adminAllowsCustomCity && currentUser?.subscription?.status === 'ACTIVE';
  const [serviceCoverageCities, setServiceCoverageCities] = useState<string[]>([
    'Lahore',
    'Islamabad',
    'Rawalpindi',
    'Karachi',
    'Faisalabad',
  ]);
  const [customCityInput, setCustomCityInput] = useState('');
  const [showCustomCityInput, setShowCustomCityInput] = useState(false);

  const handleAddCustomCity = () => {
    if (!canAddCustomCity) return;
    const trimmed = customCityInput.trim();
    if (!trimmed) return;
    const formatted = trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
    if (!availableCoverageCities.includes(formatted)) {
      setAvailableCoverageCities([...availableCoverageCities, formatted]);
    }
    if (!serviceCoverageCities.includes(formatted)) {
      setServiceCoverageCities([...serviceCoverageCities, formatted]);
    }
    persistPartnerCustomCity(formatted).then((updated) => {
      if (updated) setAvailableCoverageCities(updated);
    });
    setCustomCityInput('');
    setShowCustomCityInput(false);
  };

  // Pricing Model State
  const [rates, setRates] = useState({
    ratePerKmLocal: 120, // Intra-city
    ratePerKmIntercity: 180, // Inter-city (e.g. M-2 Motorway)
    ratePerMazdoor: 1000, // Per helper for loading & unloading
    floorSurchargePerFloor: 500, // Per floor if no elevator
    includedBaseKm: 5,
  });
  const [ratesSavedNotice, setRatesSavedNotice] = useState<string | null>(null);

  // Dynamic Fleet, Drivers, Quotes & Routes States (Zero dummy initializers)
  const [commercialFleet, setCommercialFleet] = useState<any[]>([]);
  const [driverTeam, setDriverTeam] = useState<any[]>([]);
  const [quoteRequests, setQuoteRequests] = useState<any[]>([]);
  const [routes, setRoutes] = useState<any[]>([]);

  // Storage Persistence Helpers for Account-Level Isolation
  const getUserKey = () => {
    return currentUser?.id || (currentUser?.email ? currentUser.email.replace(/[^a-zA-Z0-9]/g, '_') : 'guest_provider');
  };

  const updateAndSaveFleet = (newFleet: any[]) => {
    setCommercialFleet(newFleet);
    if (typeof window !== 'undefined') {
      localStorage.setItem(`safarpk_provider_fleet_${getUserKey()}`, JSON.stringify(newFleet));
    }
  };

  const updateAndSaveDrivers = (newDrivers: any[]) => {
    setDriverTeam(newDrivers);
    if (typeof window !== 'undefined') {
      localStorage.setItem(`safarpk_provider_drivers_${getUserKey()}`, JSON.stringify(newDrivers));
    }
  };

  const updateAndSaveQuotes = (newQuotes: any[]) => {
    setQuoteRequests(newQuotes);
    if (typeof window !== 'undefined') {
      localStorage.setItem(`safarpk_provider_quotes_${getUserKey()}`, JSON.stringify(newQuotes));
    }
  };

  const updateAndSaveRoutes = (newRoutes: any[]) => {
    setRoutes(newRoutes);
    if (typeof window !== 'undefined') {
      localStorage.setItem(`safarpk_provider_routes_${getUserKey()}`, JSON.stringify(newRoutes));
    }
  };

  // Inline Vehicle Rate Updater (Persists to Neon DB /api/movers)
  const handleUpdateVehicleRate = (vehicleId: string, field: 'baseFare' | 'kmRate' | 'helperRate', val: number) => {
    const updated = commercialFleet.map((v) => (v.id === vehicleId ? { ...v, [field]: val } : v));
    updateAndSaveFleet(updated);
    if (/^[0-9a-f-]{36}$/i.test(String(vehicleId))) {
      const payload: Record<string, unknown> = { id: vehicleId };
      if (field === 'baseFare') payload.baseRatePkr = val;
      if (field === 'kmRate') payload.perKmRatePkr = val;
      if (field === 'helperRate') payload.perHelperRatePkr = val;
      fetch('/api/movers', {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      }).catch(() => {});
    }
    setRatesSavedNotice(`✅ Updated rate for ${commercialFleet.find((v) => v.id === vehicleId)?.model || 'vehicle'} in Neon DB!`);
    setTimeout(() => setRatesSavedNotice(null), 3000);
  };

  // Interactive Live Shifting Quote Calculator State (Dynamic per Listed Vehicle)
  const [selectedCalcVehicleId, setSelectedCalcVehicleId] = useState<string>('cf-1');
  const [calcDistanceKm, setCalcDistanceKm] = useState<number>(25);
  const [calcMazdoorCount, setCalcMazdoorCount] = useState<number>(3);
  const [calcFloorCount, setCalcFloorCount] = useState<number>(2);
  const [calcIsIntercity, setCalcIsIntercity] = useState<boolean>(false);

  // Compute Live Quote dynamically based on selected listed vehicle
  const computeQuote = () => {
    const activeVeh =
      commercialFleet.find((v) => v.id === selectedCalcVehicleId) || commercialFleet[0];
    const base = Number(activeVeh?.baseFare) || 3500;
    const extraKm = Math.max(calcDistanceKm - rates.includedBaseKm, 0);
    const standardKmRate = Number(activeVeh?.kmRate) || rates.ratePerKmLocal;
    const kmRate = calcIsIntercity ? Math.round(standardKmRate * 1.5) : standardKmRate;
    const kmCost = extraKm * kmRate;
    const helperUnitRate = Number(activeVeh?.helperRate) || rates.ratePerMazdoor;
    const mazdoorCost = calcMazdoorCount * helperUnitRate;
    const floorCost = calcFloorCount * rates.floorSurchargePerFloor;
    const total = base + kmCost + mazdoorCost + floorCost;

    return {
      activeVeh,
      base,
      extraKm,
      kmRate,
      kmCost,
      helperUnitRate,
      mazdoorCost,
      floorCost,
      total,
    };
  };
  const liveCalc = computeQuote();

  // New Driver Form State
  const [showAddDriverModal, setShowAddDriverModal] = useState(false);
  const [newDriverName, setNewDriverName] = useState('');
  const [newDriverPhone, setNewDriverPhone] = useState('');
  const [newDriverCnic, setNewDriverCnic] = useState('');
  const [newDriverLicense, setNewDriverLicense] = useState<'LTV' | 'HTV' | 'PSV'>('HTV');
  const [newDriverAssignTruck, setNewDriverAssignTruck] = useState('Unassigned');

  // Live Seat Occupancy Stepper (Persists to Neon DB /api/shuttles)
  const handleAdjustSeats = (routeId: string, delta: number) => {
    let nextSeatsToPersist: number | null = null;
    const updated = routes.map((r) => {
      if (r.id === routeId) {
        const newAvail = Math.max(0, Math.min(r.capacity, r.availableSeats + delta));
        nextSeatsToPersist = newAvail;
        const newFilled = r.capacity - newAvail;
        return {
          ...r,
          availableSeats: newAvail,
          filledSeats: newFilled,
          status: newAvail === 0 ? 'FULL' : 'ACTIVE',
        };
      }
      return r;
    });
    updateAndSaveRoutes(updated);
    if (nextSeatsToPersist !== null && /^[0-9a-f-]{36}$/i.test(String(routeId))) {
      fetch('/api/shuttles', {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: routeId, availableSeats: nextSeatsToPersist }),
      }).catch(() => {});
    }
  };

  // Add Route Modal State
  const [showAddRouteModal, setShowAddRouteModal] = useState(false);
  const [newRouteTitle, setNewRouteTitle] = useState('');
  const [newRouteCity, setNewRouteCity] = useState('Islamabad');
  const [newRouteCategory, setNewRouteCategory] = useState('Office Staff & Corporate');
  const [newRouteVehicle, setNewRouteVehicle] = useState('Toyota HiAce Grand Cabin (LEA-24-9988)');
  const [newRouteDriver, setNewRouteDriver] = useState('Nadeem Akhtar');
  const [newRouteCapacity, setNewRouteCapacity] = useState(14);
  const [newRouteAvailableSeats, setNewRouteAvailableSeats] = useState(4);
  const [newRouteMonthlyRate, setNewRouteMonthlyRate] = useState(9500);
  const [newRouteDailyRate, setNewRouteDailyRate] = useState(500);
  const [newRouteMorningTime, setNewRouteMorningTime] = useState('07:30 AM');
  const [newRouteEveningTime, setNewRouteEveningTime] = useState('05:30 PM');
  const [newRouteStopsText, setNewRouteStopsText] = useState('Saddar (07:15) ➔ Faizabad (07:45) ➔ Blue Area (08:15)');
  const [quickStopTagInput, setQuickStopTagInput] = useState('');
  const [newRouteWantFeatured, setNewRouteWantFeatured] = useState(false);
  const [newRouteImages, setNewRouteImages] = useState<string[]>([]);
  const [newRouteUploading, setNewRouteUploading] = useState(false);
  const [editRouteUploading, setEditRouteUploading] = useState(false);
  const [newTruckWantFeatured, setNewTruckWantFeatured] = useState(false);
  const [newTruckImages, setNewTruckImages] = useState<string[]>([]);
  const [newTruckUploading, setNewTruckUploading] = useState(false);
  const [editTruckUploading, setEditTruckUploading] = useState(false);
  const [newTruckServiceScope, setNewTruckServiceScope] = useState('Home Shifting & Residential');
  const [newTruckMaxHelpers, setNewTruckMaxHelpers] = useState(6);

  const handleAddRouteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRouteTitle) return;
    if (newRouteUploading) {
      alert('Please wait for your shuttle pictures to finish uploading.');
      return;
    }
    if (newRouteImages.length < 1 || newRouteImages.length > 5) {
      alert('Please upload at least 1 shuttle / van picture (up to 5 pictures allowed, max 3MB each).');
      return;
    }

    const parsedStops = newRouteStopsText
      .split(/➔|->|,/)
      .map((s) => s.trim())
      .filter(Boolean)
      .map((s, idx) => ({
        stop: s.replace(/\(.*?\)/g, '').trim(),
        time: s.match(/\((.*?)\)/)?.[1] || `${7 + Math.floor(idx / 2)}:${(idx % 2) * 30 || '00'} AM`,
      }));

    if (currentUser && !currentUser.id.startsWith('usr-demo-')) {
      try {
        const res = await fetch('/api/shuttles', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            city: newRouteCity,
            routeName: newRouteTitle,
            vehicleModel: newRouteVehicle,
            totalSeats: Number(newRouteCapacity) || 14,
            availableSeats: Number(newRouteAvailableSeats) || 4,
            pickupStops: parsedStops.map((p) => p.stop),
            dropoffStops: parsedStops.slice(-2).map((p) => p.stop),
            morningDepartureTime: newRouteMorningTime,
            eveningReturnTime: newRouteEveningTime,
            monthlyFarePkr: Number(newRouteMonthlyRate) || 9500,
            dailyFarePkr: Number(newRouteDailyRate) || 500,
            stopTimings: parsedStops,
            operatorName: companyName,
            phone: contactPhone,
            category: newRouteCategory,
            assignedDriverName: newRouteDriver,
            imageGallery: newRouteImages.slice(0, 5),
            wantFeatured: Boolean(featuredQuotaLimit > 0 && newRouteWantFeatured),
          }),
        });
        const data = await res.json().catch(() => null);
        if (!res.ok || !data?.shuttle) {
          alert(data?.error || 'Could not publish shuttle route to database.');
          return;
        }
        const s = data.shuttle;
        const createdRt = {
          id: String(s.id),
          title: s.route_name,
          type: 'PICK_AND_DROP',
          city: s.city,
          vehicle: s.vehicle_model,
          assignedDriver: newRouteDriver,
          driverPhone: contactPhone,
          timings: `${newRouteMorningTime} – ${newRouteEveningTime}`,
          capacity: Number(s.total_seats) || 14,
          filledSeats: (Number(s.total_seats) || 14) - (Number(s.available_seats) || 4),
          availableSeats: Number(s.available_seats) || 4,
          monthlySeatRate: Number(s.monthly_fare_pkr) || 9500,
          dailySeatRate: Number(s.daily_fare_pkr) || 500,
          category: s.category || newRouteCategory,
          acStatus: 'Chilled Dual AC',
          stops: parsedStops,
          images: Array.isArray(s.image_gallery) && s.image_gallery.length > 0 ? s.image_gallery.map(String).filter(Boolean).slice(0, 5) : newRouteImages.slice(0, 5),
          img: (Array.isArray(s.image_gallery) && s.image_gallery[0]) || newRouteImages[0] || '',
          status: s.moderation_status === 'PENDING_APPROVAL' ? 'PENDING_APPROVAL' : s.is_active ? 'ACTIVE' : 'PAUSED',
          moderationStatus: s.moderation_status || 'PENDING_APPROVAL',
          createdAt: s.created_at || new Date().toISOString(),
          isFeatured: Boolean(s.is_featured),
        };
        updateAndSaveRoutes([createdRt, ...routes]);
        setShowAddRouteModal(false);
        setNewRouteTitle('');
        setNewRouteImages([]);
        setNewRouteWantFeatured(false);
        setSaveNotice(
          s.moderation_status === 'PENDING_APPROVAL'
            ? '⏳ Commuter route submitted! Our safety review team will approve it within 24 working hours.'
            : '✅ Commuter route published LIVE on Rido!'
        );
        setTimeout(() => setSaveNotice(null), 5000);
        return;
      } catch {
        alert('Network error while publishing commuter route.');
        return;
      }
    }

    const newRt = {
      id: `rt-${Date.now()}`,
      title: newRouteTitle,
      type: 'PICK_AND_DROP',
      city: newRouteCity,
      vehicle: newRouteVehicle,
      assignedDriver: newRouteDriver,
      driverPhone: contactPhone,
      timings: `${newRouteMorningTime} – ${newRouteEveningTime}`,
      capacity: Number(newRouteCapacity) || 14,
      filledSeats: (Number(newRouteCapacity) || 14) - (Number(newRouteAvailableSeats) || 4),
      availableSeats: Number(newRouteAvailableSeats) || 4,
      monthlySeatRate: Number(newRouteMonthlyRate) || 9500,
      dailySeatRate: Number(newRouteDailyRate) || 500,
      category: newRouteCategory,
      acStatus: 'Chilled Dual AC',
      stops:
        parsedStops.length > 0
          ? parsedStops
          : [
              { stop: `${newRouteCity} Origin Point`, time: newRouteMorningTime },
              { stop: 'Faizabad / Midway', time: '08:00 AM' },
              { stop: 'Commercial Hub / Office Stop', time: '08:30 AM' },
            ],
      status: 'ACTIVE',
    };

    const updated = [newRt, ...routes];
    updateAndSaveRoutes(updated);
    setShowAddRouteModal(false);
    setNewRouteTitle('');
  };

  // EDIT ROUTE STATE & HANDLERS (FULL CRUD)
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [editingRoute, setEditingRoute] = useState<any | null>(null);
  const [editRouteStops, setEditRouteStops] = useState<{ stop: string; time: string }[]>([]);
  const [newStopInput, setNewStopInput] = useState('');
  const [newStopTimeInput, setNewStopTimeInput] = useState('08:00 AM');

  // EDIT TRUCK STATE & HANDLERS (FULL CRUD)
  const [editingTruck, setEditingTruck] = useState<any | null>(null);

  // NEW VEHICLE REGISTRATION MODAL STATE (FOR FLEET VEHICLES)
  const [showAddTruckModal, setShowAddTruckModal] = useState(false);
  const [newTruckModel, setNewTruckModel] = useState('Hyundai Shehzore D-100 (2.5 Ton)');
  const [newTruckType, setNewTruckType] = useState('CARGO_MOVING');
  const [newTruckReg, setNewTruckReg] = useState('');
  const [newTruckCity, setNewTruckCity] = useState('Lahore');
  const [newTruckCapacityTons, setNewTruckCapacityTons] = useState(2.5);
  const [newTruckCapacityCubicFt, setNewTruckCapacityCubicFt] = useState('350 cu. ft');
  const [newTruckSeats, setNewTruckSeats] = useState(14);
  const [newTruckBaseFare, setNewTruckBaseFare] = useState(4500);
  const [newTruckKmRate, setNewTruckKmRate] = useState(120);
  const [newTruckHelperRate, setNewTruckHelperRate] = useState(1000);
  const [newTruckDriver, setNewTruckDriver] = useState('Unassigned');

  const applyVehiclePreset = (preset: typeof VEHICLE_PRESETS[0]) => {
    setNewTruckModel(preset.model);
    setNewTruckType(preset.type);
    setNewTruckCapacityTons(preset.tons);
    setNewTruckCapacityCubicFt(preset.vol);
    setNewTruckSeats(preset.seats || (preset.type === 'PASSENGER_SHUTTLE' ? 14 : 3));
    setNewTruckBaseFare(preset.base);
    setNewTruckKmRate(preset.km);
    setNewTruckHelperRate(preset.helper);
  };

  const handleSwitchCategory = (type: string) => {
    setNewTruckType(type);
    const preset = VEHICLE_PRESETS.find((p) => p.type === type);
    if (preset) {
      applyVehiclePreset(preset);
    }
  };

  const openAddVehicleModal = () => {
    const isShuttle = (hasPickAndDrop && !hasHomeShifting) || providerMode === 'PICK_AND_DROP';
    if (isShuttle) {
      setNewTruckType('PASSENGER_SHUTTLE');
      const preset = VEHICLE_PRESETS.find((p) => p.type === 'PASSENGER_SHUTTLE');
      if (preset) {
        applyVehiclePreset(preset);
      } else {
        setNewTruckModel('Toyota HiAce Grand Cabin (14 Seats)');
        setNewTruckCapacityTons(0);
        setNewTruckCapacityCubicFt('14 Passengers');
        setNewTruckSeats(14);
        setNewTruckBaseFare(3500);
        setNewTruckKmRate(100);
        setNewTruckHelperRate(500);
      }
    } else {
      setNewTruckType('CARGO_MOVING');
      const preset = VEHICLE_PRESETS.find((p) => p.type === 'CARGO_MOVING');
      if (preset) {
        applyVehiclePreset(preset);
      } else {
        setNewTruckModel('Hyundai Shehzore D-100 (2.5 Ton)');
        setNewTruckCapacityTons(2.5);
        setNewTruckCapacityCubicFt('350 cu. ft');
        setNewTruckSeats(3);
        setNewTruckBaseFare(4500);
        setNewTruckKmRate(120);
        setNewTruckHelperRate(1000);
      }
    }
    setNewTruckReg('');
    setNewTruckCity(cityBase || 'Lahore');
    setNewTruckDriver('Unassigned');
    setNewTruckImages([]);
    setShowAddTruckModal(true);
  };

  const handleCreateNewTruck = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newTruckUploading) {
      alert('Please wait for your vehicle pictures to finish uploading.');
      return;
    }
    if (newTruckImages.length < 1 || newTruckImages.length > 5) {
      alert('Please upload at least 1 vehicle picture (up to 5 pictures allowed, max 3MB each).');
      return;
    }
    const isShuttle = newTruckType === 'PASSENGER_SHUTTLE';
    if (currentUser && !currentUser.id.startsWith('usr-demo-')) {
      try {
        const cleanReg = newTruckReg.trim().toUpperCase();
        const capCubic = isShuttle ? `${newTruckSeats || 14} Passengers` : (newTruckCapacityCubicFt || '350 cu. ft');
        const capTons = isShuttle ? null : (Number(newTruckCapacityTons) || 2.5);
        const res = await fetch('/api/movers', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            companyName: companyName || currentUser.businessName || currentUser.name || 'Transport Partner',
            category: isShuttle ? 'Pick & Drop Shuttle Fleet' : (newTruckServiceScope || 'Home Shifting'),
            serviceScope: isShuttle ? 'Pick & Drop Commuter Shuttle' : (newTruckServiceScope || 'Home Shifting & Commercial Goods'),
            vehicleSizeTier: isShuttle
              ? `${newTruckModel.trim() || 'Toyota HiAce'} (${newTruckSeats || 14} Seats)`
              : `${newTruckModel.trim() || 'Shehzore'} (${capTons} Ton)`,
            city: newTruckCity || cityBase,
            trucks: newTruckModel.trim() || (isShuttle ? 'Toyota HiAce Grand Cabin' : 'Hyundai Shehzore Commercial Truck'),
            truckType: isShuttle
              ? `${newTruckModel.trim() || 'Toyota HiAce'} (${newTruckSeats || 14} Seats)`
              : `${newTruckModel.trim() || 'Shehzore'} (${capTons} Ton)`,
            baseRatePkr: Number(newTruckBaseFare) || (isShuttle ? 3500 : 4500),
            perKmRatePkr: Number(newTruckKmRate) || (isShuttle ? 100 : 120),
            perHelperRatePkr: Number(newTruckHelperRate) || (isShuttle ? 0 : 1000),
            maxHelpers: isShuttle ? 0 : (Number(newTruckMaxHelpers) || 6),
            serviceAreas: serviceCoverageCities,
            phone: contactPhone,
            imageGallery: newTruckImages.slice(0, 5),
            wantFeatured: Boolean(!isShuttle && featuredQuotaLimit > 0 && newTruckWantFeatured),
            reg: cleanReg,
            capacityTons: capTons,
            capacityCubicFt: capCubic,
            driverName: newTruckDriver,
            truckCategory: newTruckType,
            isShuttleFleet: isShuttle,
            ratePerKmIntercity: rates.ratePerKmIntercity,
            floorSurchargePerFloor: rates.floorSurchargePerFloor,
          }),
        });
        const data = await res.json().catch(() => null);
        if (!res.ok || !data?.mover) {
          alert(data?.error || 'Could not save vehicle to database.');
          return;
        }
        const m = data.mover;
        const mSpecs = m.vehicle_specs && typeof m.vehicle_specs === 'object' ? m.vehicle_specs : {};
        const dbVeh = {
          id: String(m.id),
          model: m.trucks || newTruckModel,
          type: newTruckType,
          reg: mSpecs.reg || cleanReg || `MOV-${String(m.id).slice(0, 5).toUpperCase()}`,
          capacityTons: isShuttle ? null : Number(mSpecs.capacityTons ?? capTons ?? 2.5),
          capacityCubicFt: mSpecs.capacityCubicFt || capCubic,
          baseFare: Number(m.base_rate_pkr) || (isShuttle ? 3500 : 4500),
          kmRate: Number(m.per_km_rate_pkr) || (isShuttle ? 100 : 120),
          helperRate: Number(m.per_helper_rate_pkr) || (isShuttle ? 0 : 1000),
          driverName: mSpecs.driverName || newTruckDriver,
          baseCity: m.city || cityBase,
          images: Array.isArray(m.image_gallery) && m.image_gallery.length > 0 ? m.image_gallery.map(String).filter(Boolean).slice(0, 5) : newTruckImages.slice(0, 5),
          img: (Array.isArray(m.image_gallery) && m.image_gallery[0]) || newTruckImages[0] || '',
          status: m.moderation_status === 'PENDING_APPROVAL' ? 'PENDING_APPROVAL' : (isShuttle ? 'ON_DAILY_ROUTE' : 'READY_FOR_DISPATCH'),
          moderationStatus: m.moderation_status || 'APPROVED',
          createdAt: m.created_at || new Date().toISOString(),
          isFeatured: Boolean(m.is_featured),
        };
        updateAndSaveFleet([dbVeh, ...commercialFleet]);
        setSelectedCalcVehicleId(dbVeh.id);
        if (newTruckDriver && newTruckDriver !== 'Unassigned') {
          const matchedDrv = driverTeam.find((d) => d.name === newTruckDriver);
          const updatedDrivers = driverTeam.map((d) =>
            d.name === newTruckDriver ? { ...d, assignedVehicleId: dbVeh.id, assignedTruck: `${dbVeh.model} (${dbVeh.reg})` } : d
          );
          updateAndSaveDrivers(updatedDrivers);
          if (matchedDrv && /^[0-9a-f-]{36}$/i.test(String(matchedDrv.id))) {
            fetch('/api/fleet-drivers', {
              method: 'PATCH',
              credentials: 'include',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                id: matchedDrv.id,
                assignedVehicleId: dbVeh.id,
                assignedVehicleLabel: `${dbVeh.model} (${dbVeh.reg})`,
              }),
            }).catch(() => {});
          }
        }
        setShowAddTruckModal(false);
        setNewTruckImages([]);
        setNewTruckWantFeatured(false);
        setSaveNotice(
          isShuttle
            ? `✅ Shuttle van "${dbVeh.model}" (${dbVeh.reg}) saved to Neon DB fleet!`
            : m.moderation_status === 'PENDING_APPROVAL'
            ? '⏳ Shifting vehicle submitted! Our safety review team will approve it within 24 working hours.'
            : `✅ Vehicle "${dbVeh.model}" published LIVE on Rido!`
        );
        setTimeout(() => setSaveNotice(null), 5000);
        return;
      } catch {
        alert('Network error while saving vehicle to Neon DB.');
        return;
      }
    }

    const newVeh = {
      id: `cf-${Date.now()}`,
      model: newTruckModel.trim() || (isShuttle ? 'Toyota HiAce Commercial Shuttle' : 'Hyundai Shehzore Commercial Truck'),
      type: newTruckType,
      reg: newTruckReg.trim().toUpperCase() || `PK-${Math.floor(100 + Math.random() * 900)}`,
      capacityTons: isShuttle ? null : (Number(newTruckCapacityTons) || 2.5),
      capacityCubicFt: isShuttle ? `${newTruckSeats || 14} Passengers` : (newTruckCapacityCubicFt || '350 cu. ft'),
      baseFare: Number(newTruckBaseFare) || (isShuttle ? 3500 : 4500),
      kmRate: Number(newTruckKmRate) || (isShuttle ? 100 : 120),
      helperRate: Number(newTruckHelperRate) || (isShuttle ? 500 : 1000),
      driverName: newTruckDriver,
      baseCity: newTruckCity || cityBase,
      images: newTruckImages.slice(0, 5),
      img: newTruckImages[0] || '',
      status: isShuttle ? 'ON_DAILY_ROUTE' : 'READY_FOR_DISPATCH',
    };
    const updated = [newVeh, ...commercialFleet];
    updateAndSaveFleet(updated);
    setSelectedCalcVehicleId(newVeh.id);

    if (newTruckDriver && newTruckDriver !== 'Unassigned') {
      const updatedDrivers = driverTeam.map((d) =>
        d.name === newTruckDriver ? { ...d, assignedTruck: `${newVeh.model} (${newVeh.reg})` } : d
      );
      updateAndSaveDrivers(updatedDrivers);
    }

    setShowAddTruckModal(false);
    setNewTruckImages([]);
    setSaveNotice(`✅ Vehicle "${newVeh.model}" (${newVeh.reg}) added to your fleet successfully!`);
    setTimeout(() => setSaveNotice(null), 4000);
  };

  const handleOpenEditRoute = (route: any) => {
    const existingImgs = Array.isArray(route.images) && route.images.length > 0
      ? route.images.filter(Boolean).slice(0, 5)
      : route.img
        ? [route.img]
        : [];
    setEditingRoute({ ...route, images: existingImgs, img: existingImgs[0] || route.img || '' });
    setEditRouteStops(route.stops ? route.stops.map((s: any) => ({ ...s })) : []);
  };

  const handleSaveRouteEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRoute) return;
    if (editRouteUploading) {
      alert('Please wait for your shuttle pictures to finish uploading.');
      return;
    }
    const editImgs: string[] = Array.isArray(editingRoute.images)
      ? editingRoute.images.filter(Boolean).slice(0, 5)
      : editingRoute.img
        ? [editingRoute.img]
        : [];
    if (editImgs.length < 1 || editImgs.length > 5) {
      alert('Please upload at least 1 shuttle / van picture (up to 5 pictures allowed, max 3MB each).');
      return;
    }
    const wasRejectedRoute = (editingRoute as any).moderationStatus === 'REJECTED';
    let serverShuttle: any = null;
    if (/^[0-9a-f-]{36}$/i.test(String(editingRoute.id))) {
      const [mornPart, evePart] = String(editingRoute.timings || '').split(/–|-/).map((x: string) => x.trim());
      try {
        const res = await fetch('/api/shuttles', {
          method: 'PATCH',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: editingRoute.id,
            resubmitForApproval: true,
            routeName: editingRoute.title,
            city: editingRoute.city,
            category: editingRoute.category,
            vehicleModel: editingRoute.vehicle,
            assignedDriverName: editingRoute.assignedDriver,
            phone: editingRoute.driverPhone || contactPhone || undefined,
            wantFeatured: Boolean(editingRoute.isFeatured),
            totalSeats: Number(editingRoute.capacity) || 14,
            availableSeats: Number(editingRoute.availableSeats ?? 0),
            monthlyFarePkr: Number(editingRoute.monthlySeatRate) || 9500,
            dailyFarePkr: Number(editingRoute.dailySeatRate) || 500,
            morningDepartureTime: mornPart || undefined,
            eveningReturnTime: evePart || undefined,
            pickupStops: editRouteStops.map((s) => s.stop),
            dropoffStops: editRouteStops.slice(-2).map((s) => s.stop),
            stopTimings: editRouteStops,
            imageGallery: editImgs,
          }),
        });
        const data = await res.json().catch(() => null);
        if (!res.ok) {
          alert(data?.error || 'Could not save shuttle route changes.');
          return;
        }
        serverShuttle = data?.shuttle || null;
      } catch {
        alert('Network error while saving shuttle route changes.');
        return;
      }
    }
    const nextModStatus = serverShuttle?.moderation_status
      ? String(serverShuttle.moderation_status).toUpperCase()
      : 'PENDING_APPROVAL';
    const updated = routes.map((r) =>
      r.id === editingRoute.id
        ? {
            ...editingRoute,
            stops: editRouteStops,
            images: editImgs,
            img: editImgs[0] || '',
            isFeatured: serverShuttle ? Boolean(serverShuttle.is_featured) : Boolean(editingRoute.isFeatured),
            moderationStatus: nextModStatus,
            moderationNote: serverShuttle?.moderation_note || '',
            createdAt: serverShuttle?.created_at || new Date().toISOString(),
            status: nextModStatus === 'APPROVED' && serverShuttle?.is_active !== false ? 'ACTIVE' : 'PAUSED',
          }
        : r
    );
    updateAndSaveRoutes(updated);
    setEditingRoute(null);
    setSaveNotice(
      nextModStatus === 'APPROVED'
        ? '✅ Route details, photos, stops & timings updated and published LIVE!'
        : wasRejectedRoute
          ? '⏳ Revised shuttle route re-submitted to Admin for approval! Safety review completes within 24 working hours.'
          : '⏳ Route updates saved and sent to Admin for safety review (within 24 working hours).'
    );
    setTimeout(() => setSaveNotice(null), 4500);
  };

  const handleAddStopToEdit = () => {
    if (!newStopInput.trim()) return;
    setEditRouteStops([...editRouteStops, { stop: newStopInput.trim(), time: newStopTimeInput }]);
    setNewStopInput('');
  };

  const handleRemoveStopFromEdit = (index: number) => {
    setEditRouteStops(editRouteStops.filter((_, idx) => idx !== index));
  };

  const handleOpenEditTruck = (truck: any) => {
    const existingImgs = Array.isArray(truck.images) && truck.images.length > 0
      ? truck.images.filter(Boolean).slice(0, 5)
      : truck.img
        ? [truck.img]
        : [];
    setEditingTruck({ ...truck, images: existingImgs, img: existingImgs[0] || truck.img || '' });
  };

  const handleSaveTruckEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTruck) return;
    if (editTruckUploading) {
      alert('Please wait for your vehicle pictures to finish uploading.');
      return;
    }
    const editImgs: string[] = Array.isArray(editingTruck.images)
      ? editingTruck.images.filter(Boolean).slice(0, 5)
      : editingTruck.img
        ? [editingTruck.img]
        : [];
    if (editImgs.length < 1 || editImgs.length > 5) {
      alert('Please upload at least 1 vehicle picture (up to 5 pictures allowed, max 3MB each).');
      return;
    }
    const wasRejectedTruck = (editingTruck as any).moderationStatus === 'REJECTED';
    let serverMover: any = null;
    if (/^[0-9a-f-]{36}$/i.test(String(editingTruck.id))) {
      const isShuttleEdit = editingTruck.type === 'PASSENGER_SHUTTLE';
      try {
        const res = await fetch('/api/movers', {
          method: 'PATCH',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: editingTruck.id,
            resubmitForApproval: !isShuttleEdit,
            city: editingTruck.baseCity,
            trucks: editingTruck.model,
            truckType: isShuttleEdit
              ? `${editingTruck.model} (${editingTruck.capacityCubicFt || '14 Passengers'})`
              : `${editingTruck.model} (${editingTruck.capacityTons || 2.5} Ton)`,
            vehicleSizeTier: isShuttleEdit
              ? `${editingTruck.model} (${editingTruck.capacityCubicFt || '14 Passengers'})`
              : `${editingTruck.model} (${editingTruck.capacityTons || 2.5} Ton)`,
            baseRatePkr: Number(editingTruck.baseFare) || 4500,
            perKmRatePkr: Number(editingTruck.kmRate) || 120,
            perHelperRatePkr: Number(editingTruck.helperRate) || (isShuttleEdit ? 0 : 1000),
            reg: editingTruck.reg,
            capacityTons: isShuttleEdit ? null : (Number(editingTruck.capacityTons) || 2.5),
            capacityCubicFt: editingTruck.capacityCubicFt,
            driverName: editingTruck.driverName,
            truckCategory: editingTruck.type,
            isShuttleFleet: isShuttleEdit,
            imageGallery: editImgs,
          }),
        });
        const data = await res.json().catch(() => null);
        if (!res.ok) {
          alert(data?.error || 'Could not save vehicle changes.');
          return;
        }
        serverMover = data?.mover || null;
      } catch {
        alert('Network error while saving vehicle changes.');
        return;
      }
    }
    const nextModStatus = serverMover?.moderation_status
      ? String(serverMover.moderation_status).toUpperCase()
      : 'PENDING_APPROVAL';
    const updated = commercialFleet.map((t: any) =>
      t.id === editingTruck.id
        ? {
            ...editingTruck,
            images: editImgs,
            img: editImgs[0] || '',
            moderationStatus: nextModStatus,
            moderationNote: serverMover?.moderation_note || '',
            createdAt: serverMover?.created_at || new Date().toISOString(),
            isPaused: serverMover ? Boolean(serverMover.is_paused) : true,
          }
        : t
    );
    updateAndSaveFleet(updated);
    if (editingTruck.driverName && editingTruck.driverName !== 'Unassigned') {
      const updatedDrivers = driverTeam.map((d) =>
        d.name === editingTruck.driverName
          ? { ...d, assignedTruck: `${editingTruck.model} (${editingTruck.reg})` }
          : d
      );
      updateAndSaveDrivers(updatedDrivers);
    }
    setEditingTruck(null);
    setSaveNotice(
      nextModStatus === 'APPROVED'
        ? '✅ Vehicle specifications, tariff rates & photos updated LIVE!'
        : wasRejectedTruck
          ? '⏳ Revised moving vehicle re-submitted to Admin for approval! Safety review completes within 24 working hours.'
          : '⏳ Vehicle updates saved and sent to Admin for safety review (within 24 working hours).'
    );
    setTimeout(() => setSaveNotice(null), 4500);
  };

  const handleDeleteTruck = async (vehicleId: string, modelName: string) => {
    if (confirm(`Remove vehicle "${modelName}" from your listed fleet?`)) {
      if (/^[0-9a-f-]{36}$/i.test(String(vehicleId))) {
        await fetch(`/api/movers?id=${encodeURIComponent(vehicleId)}`, {
          method: 'DELETE',
          credentials: 'include',
        }).catch(() => {});
      }
      const updated = commercialFleet.filter((f) => f.id !== vehicleId);
      updateAndSaveFleet(updated);
      setSaveNotice(`✅ Vehicle "${modelName}" removed from fleet & Neon DB.`);
      setTimeout(() => setSaveNotice(null), 3500);
    }
  };

  const handleAllotDriverToVehicle = async (vehicleId: string, driverName: string) => {
    const targetVeh = commercialFleet.find((v) => v.id === vehicleId);
    const updated = commercialFleet.map((v) => (v.id === vehicleId ? { ...v, driverName } : v));
    updateAndSaveFleet(updated);

    if (/^[0-9a-f-]{36}$/i.test(String(vehicleId))) {
      fetch('/api/movers', {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: vehicleId, driverName }),
      }).catch(() => {});
    }

    if (targetVeh) {
      const vehLabel = `${targetVeh.model} (${targetVeh.reg})`;
      if (driverName !== 'Unassigned') {
        const matchedDrv = driverTeam.find((d) => d.name === driverName);
        const updatedDrivers = driverTeam.map((d) =>
          d.name === driverName ? { ...d, assignedVehicleId: vehicleId, assignedTruck: vehLabel } : d
        );
        updateAndSaveDrivers(updatedDrivers);
        if (matchedDrv && /^[0-9a-f-]{36}$/i.test(String(matchedDrv.id))) {
          fetch('/api/fleet-drivers', {
            method: 'PATCH',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              id: matchedDrv.id,
              assignedVehicleId: String(vehicleId),
              assignedVehicleLabel: vehLabel,
            }),
          }).catch(() => {});
        }
      } else {
        const prevAssignedDrv = driverTeam.find(
          (d) => d.assignedVehicleId === String(vehicleId) || d.assignedTruck === vehLabel
        );
        if (prevAssignedDrv) {
          const updatedDrivers = driverTeam.map((d) =>
            d.id === prevAssignedDrv.id ? { ...d, assignedVehicleId: '', assignedTruck: 'Unassigned' } : d
          );
          updateAndSaveDrivers(updatedDrivers);
          if (/^[0-9a-f-]{36}$/i.test(String(prevAssignedDrv.id))) {
            fetch('/api/fleet-drivers', {
              method: 'PATCH',
              credentials: 'include',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                id: prevAssignedDrv.id,
                assignedVehicleId: '',
                assignedVehicleLabel: 'Unassigned',
              }),
            }).catch(() => {});
          }
        }
      }
    }
  };

  const handleAddDriverSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDriverName || !newDriverPhone) return;

    let savedId = `drv-team-${Date.now()}`;
    try {
      const res = await fetch('/api/fleet-drivers', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: newDriverName,
          phone: newDriverPhone,
          cnic: newDriverCnic || undefined,
          licenseCategory: newDriverLicense,
          assignedVehicleLabel: newDriverAssignTruck,
          status: 'ACTIVE',
        }),
      });
      const d = await res.json().catch(() => null);
      if (res.ok && d?.driver?.id) savedId = String(d.driver.id);
    } catch {}

    const newDrv = {
      id: savedId,
      name: newDriverName,
      phone: newDriverPhone,
      cnic: newDriverCnic || '35201-XXXXXXX-X',
      licenseCategory: newDriverLicense,
      assignedTruck: newDriverAssignTruck,
      status: 'AVAILABLE',
    };

    const updatedDrivers = [...driverTeam, newDrv];
    updateAndSaveDrivers(updatedDrivers);

    if (newDriverAssignTruck && newDriverAssignTruck !== 'Unassigned') {
      const updatedFleet = commercialFleet.map((f) =>
        newDriverAssignTruck.includes(f.reg) || newDriverAssignTruck.includes(f.model)
          ? { ...f, driverName: newDriverName }
          : f
      );
      updateAndSaveFleet(updatedFleet);
    }

    setShowAddDriverModal(false);
    setNewDriverName('');
    setNewDriverPhone('');
    setNewDriverCnic('');
  };

  const handleSaveRates = async (e: React.FormEvent) => {
    e.preventDefault();
    await fetch('/api/profile', {
      method: 'PATCH',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        rolePreferences: {
          movingRates: rates,
          serviceCoverageCities,
        },
      }),
    }).catch(() => {});

    for (const v of commercialFleet) {
      if (/^[0-9a-f-]{36}$/i.test(String(v.id))) {
        await fetch('/api/movers', {
          method: 'PATCH',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: v.id,
            perKmRatePkr: Number(v.kmRate || rates.ratePerKmLocal),
            perHelperRatePkr: Number(v.helperRate || rates.ratePerMazdoor),
            ratePerKmIntercity: Number(rates.ratePerKmIntercity),
            floorSurchargePerFloor: Number(rates.floorSurchargePerFloor),
            serviceAreas: serviceCoverageCities,
          }),
        }).catch(() => {});
      }
    }
    setRatesSavedNotice('✅ Logistics & Shifting Rates synced to Neon DB! Automatic fare calculator is updated.');
    setTimeout(() => setRatesSavedNotice(null), 3500);
  };

  if (isCustomerBlocked) {
    return (
      <div className="min-h-screen bg-[#F4F7F5] flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-3xl border border-[#EEF0F2] p-8 text-center space-y-4 shadow-xl">
          <div className="w-16 h-16 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto">
            <AlertCircle className="w-8 h-8" />
          </div>
          <h2 className="text-xl font-extrabold text-[#101828]">Access Restricted</h2>
          <p className="text-sm text-[#475467] leading-relaxed">
            You are signed in as a <strong>Customer</strong> ({currentUser?.name}).
            The Shuttles & Movers Provider Console is only accessible to registered Commercial Transport Operators.
          </p>
          <div className="pt-2 flex flex-col gap-2.5">
            <Link
              href="/customer"
              className="w-full py-3 rounded-xl bg-[#0B6B4F] text-white font-bold text-sm hover:bg-[#08513C] transition"
            >
              Go to Customer Dashboard
            </Link>
            <button
              type="button"
              onClick={() => {
                logoutActiveUser();
                window.location.href = '/register';
              }}
              className="w-full py-3 rounded-xl border border-slate-200 text-slate-700 font-bold text-sm hover:bg-slate-50 transition cursor-pointer"
            >
              Sign Out & Register as Provider
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Active Customer Chat Contact Calculations
  const activeProviderConv =
    providerConversations.find((c) => c.id === activeProviderChatId) || providerConversations[0] || null;
  const providerEffectiveId = currentUser?.id || 'usr-demo-provider';
  const activeCustomerPartnerId =
    activeProviderConv?.participantIds.find((id) => id !== providerEffectiveId) || 'usr-demo-customer';
  const activeCustomerName =
    activeProviderConv?.participantNames[activeCustomerPartnerId] || 'Customer Booker';
  const activeCustomerPhone =
    activeProviderConv?.participantPhones[activeCustomerPartnerId] || '+92 300 0000000';

  const activeCustomerMeta = activeProviderConv?.bookingMetadata || {
    category: (providerMode === 'PICK_AND_DROP' ? 'shuttle' : 'mover') as any,
    customerName: activeCustomerName,
    customerPhone: activeCustomerPhone,
    customerCity: activeProviderConv?.bookingMetadata?.customerCity || cityBase,
    providerName: companyName,
    providerManager: managerName,
    providerPhone: contactPhone,
    itemName: activeProviderConv?.about || 'Commercial Logistics Inquiry',
    pickupDate: activeProviderConv?.dates || 'Scheduled Service',
    bookingRef: activeProviderConv?.bookingRef || 'SF-ProviderInquiry',
  };

  const activeCustomerWhatsAppUrl = getWhatsAppTargetUrl(
    activeCustomerPhone,
    generateOwnerFollowUpWhatsAppText(activeCustomerMeta)
  );

  const isShuttleMode = providerMode === 'PICK_AND_DROP' || (hasPickAndDrop && !hasHomeShifting);

  const providerNavItems = React.useMemo(() => {
    return [
      ...(hasPickAndDrop
        ? [{ id: 'routes', label: 'Pick & Drop Shuttle Routes', icon: Navigation, badge: routes.length, highlight: 'violet' }]
        : []),
      ...(hasHomeShifting
        ? [{ id: 'pricing', label: 'Home Shifting Rates & Pricing', icon: DollarSign }]
        : []),
      {
        id: 'overview',
        label: isShuttleMode ? 'Shuttle Overview' : 'Movers & Cargo Overview',
        icon: Building2,
      },
      {
        id: 'ledger',
        label: isShuttleMode ? 'Pass Log & Passengers' : 'Job Log & Clients',
        icon: BookOpen,
      },
      { id: 'analytics', label: '📊 Analytics & Actions', icon: BarChart2 },
      {
        id: 'chats',
        label: 'Customer Chats (Inbox)',
        icon: MessageSquare,
        badge: unreadProviderChatsCount > 0 ? unreadProviderChatsCount : providerConversations.length,
        isHighlight: unreadProviderChatsCount > 0,
      },
      { id: 'team', label: 'Driver Team & Allocations', icon: Users, badge: driverTeam.length },
      {
        id: 'fleet',
        label: isShuttleMode ? 'Commuter Shuttles Fleet' : 'Commercial Moving Trucks',
        icon: isShuttleMode ? Bus : Truck,
        badge: commercialFleet.length,
      },
      ...(hasHomeShifting
        ? [{ id: 'quotes', label: 'Moving Quotations Queue', icon: FileText, badge: quoteRequests.length }]
        : []),
      {
        id: 'subscription',
        label: isShuttleMode ? 'Shuttle Pass & Billing' : 'Billing & Movers Pass',
        icon: Receipt,
        badge: currentUser?.subscription?.status === 'ACTIVE' ? 'Active' : undefined,
      },
      { id: 'settings', label: 'Account Settings & Auto-Reply', icon: Settings },
    ];
  }, [isShuttleMode, hasPickAndDrop, hasHomeShifting, routes.length, unreadProviderChatsCount, providerConversations.length, driverTeam.length, commercialFleet.length, quoteRequests.length, currentUser?.subscription?.status]);

  if (isRedirectingOut || (!currentUser && isLoadingSubscription)) {
    return <DashboardPageSkeleton />;
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans pb-28 md:pb-0">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 bg-white/90 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link href="/" className="flex items-center gap-2">
              <div
                className={`w-9 h-9 rounded-xl text-white flex items-center justify-center font-black text-lg shadow-sm ${
                  isShuttleMode
                    ? 'bg-gradient-to-tr from-violet-600 to-indigo-600'
                    : 'bg-gradient-to-tr from-[#C2410C] to-amber-500'
                }`}
              >
                R
              </div>
              <span className="font-extrabold text-xl text-slate-900 tracking-tight">Rido</span>
            </Link>
            <span
              className={`hidden sm:inline-block text-xs font-semibold px-2.5 py-1 rounded-full border ${
                isShuttleMode
                  ? 'bg-violet-50 text-violet-900 border-violet-200'
                  : 'bg-orange-50 text-[#9A3412] border-orange-200'
              }`}
            >
              {isShuttleMode
                ? '🚌 Pick & Drop Commuter Transport'
                : '📦 Home Shifting & Cargo Movers'}
            </span>
          </div>

          {/* Quick Category Mode Switcher: ONLY show if provider is approved for BOTH services */}
          {hasPickAndDrop && hasHomeShifting && (
            <div className="hidden md:flex rounded-xl bg-slate-100 p-1 border border-slate-200 text-xs font-bold">
              <button
                type="button"
                onClick={() => {
                  setProviderMode('PICK_AND_DROP');
                  setActiveTab('routes');
                }}
                className={`px-3 py-1.5 rounded-lg transition flex items-center gap-1.5 cursor-pointer ${
                  isShuttleMode
                    ? 'bg-violet-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Bus className="w-3.5 h-3.5" />
                <span>Pick & Drop Commuter Routes</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setProviderMode('COMMERCIAL_CARGO');
                  setActiveTab('pricing');
                }}
                className={`px-3 py-1.5 rounded-lg transition flex items-center gap-1.5 cursor-pointer ${
                  !isShuttleMode
                    ? 'bg-[#C2410C] text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Truck className="w-3.5 h-3.5" />
                <span>Home Shifting & Cargo Movers</span>
              </button>
            </div>
          )}

          <div className="flex items-center gap-2 sm:gap-3">
            <NotificationBellButton activeUser={currentUser} />
            {/* Quick Customer Chats Button in Top Navbar */}
            <button
              type="button"
              onClick={() => setActiveTab('chats')}
              className={`h-9 px-3 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
                activeTab === 'chats'
                  ? isShuttleMode
                    ? 'bg-violet-700 text-white border-violet-600 shadow-sm'
                    : 'bg-[#9A3412] text-white border-[#C2410C] shadow-sm'
                  : 'bg-white border-slate-200 text-slate-800 hover:bg-slate-50'
              }`}
              title="Customer Inquiries & Live In-App Chats"
            >
              <MessageSquare
                className={`w-4 h-4 ${
                  activeTab === 'chats'
                    ? 'text-white'
                    : isShuttleMode
                    ? 'text-violet-600'
                    : 'text-[#C2410C]'
                }`}
              />
              <span className="hidden sm:inline">Customer Chats</span>
              {unreadProviderChatsCount > 0 ? (
                <span className="px-1.5 py-0.2 rounded-full text-[10px] font-black bg-rose-500 text-white animate-pulse">
                  {unreadProviderChatsCount}
                </span>
              ) : (
                <span className="px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600 hidden sm:inline">
                  {providerConversations.length}
                </span>
              )}
            </button>

            <Link
              href="/"
              className="text-xs font-bold px-3 py-1.5 rounded-xl text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 transition"
            >
              <span className="hidden sm:inline">← Public Marketplace</span>
              <span className="sm:hidden">← Market</span>
            </Link>
            <div className="flex items-center gap-2 pl-2 border-l border-slate-200">
              <div
                className={`w-8 h-8 rounded-lg text-white font-bold text-xs flex items-center justify-center shadow-xs ${
                  isShuttleMode ? 'bg-violet-600' : 'bg-[#9A3412]'
                }`}
              >
                {isShuttleMode ? <Bus className="w-4 h-4" /> : <Building2 className="w-4 h-4" />}
              </div>
              <div className="hidden md:block text-left text-xs">
                <span className="font-bold text-slate-900 block leading-tight">{companyName}</span>
                <span
                  className={`text-[10px] font-semibold ${
                    isShuttleMode ? 'text-violet-700' : 'text-[#C2410C]'
                  }`}
                >
                  {cityBase} {isShuttleMode ? 'Shuttle Hub' : 'Movers Hub'}
                </span>
              </div>
            </div>
          </div>
        </div>
        <MobilePullToRefresh />
        <OfflineStatusBanner />
      </header>

      {/* Main Grid */}
      <div className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 pb-24 grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Grouped Native Mobile App Hub (4 Logical Provider Pillars tailored to Shuttle vs Movers permissions) */}
        <div className="lg:hidden col-span-1 w-full">
          <MobileDashboardNavHub
            tone={isShuttleMode ? 'violet' : 'orange'}
            activeTab={activeTab}
            onSelectTab={(tabId) => setActiveTab(tabId as any)}
            groups={
              [
                {
                  id: 'overview_group',
                  label: 'Overview',
                  icon: Building2,
                  items: [{ id: 'overview', label: 'Overview', icon: Building2 }],
                },
                {
                  id: 'operations_group',
                  label: hasPickAndDrop && !hasHomeShifting ? 'Shuttles' : hasHomeShifting && !hasPickAndDrop ? 'Movers' : 'Services',
                  icon: hasPickAndDrop && !hasHomeShifting ? Bus : Truck,
                  badge: (hasPickAndDrop ? routes.length : 0) + commercialFleet.length,
                  items: [
                    ...(hasPickAndDrop
                      ? [{ id: 'routes', label: 'Routes', icon: Navigation, badge: routes.length }]
                      : []),
                    ...(hasHomeShifting
                      ? [{ id: 'pricing', label: 'Rates', icon: DollarSign }]
                      : []),
                    {
                      id: 'fleet',
                      label: hasPickAndDrop && !hasHomeShifting ? 'Shuttles' : 'Vehicles',
                      icon: Truck,
                      badge: commercialFleet.length,
                    },
                    { id: 'team', label: 'Drivers', icon: Users, badge: driverTeam.length },
                  ],
                },
                {
                  id: 'leads_group',
                  label: 'Leads',
                  icon: MessageSquare,
                  badge:
                    (unreadProviderChatsCount > 0 ? unreadProviderChatsCount : 0) +
                    (hasHomeShifting ? quoteRequests.length : 0),
                  isHighlight: unreadProviderChatsCount > 0,
                  items: [
                    {
                      id: 'chats',
                      label: 'Chats',
                      icon: MessageSquare,
                      badge: unreadProviderChatsCount > 0 ? unreadProviderChatsCount : providerConversations.length,
                      isHighlight: unreadProviderChatsCount > 0,
                    },
                    ...(hasHomeShifting
                      ? [{ id: 'quotes', label: 'Quotes', icon: FileText, badge: quoteRequests.length }]
                      : []),
                    {
                      id: 'ledger',
                      label: hasPickAndDrop && !hasHomeShifting ? 'Pass Log' : 'Job Log',
                      icon: BookOpen,
                    },
                    { id: 'analytics', label: 'Analytics', icon: BarChart2 },
                  ],
                },
                {
                  id: 'account_group',
                  label: 'Account',
                  icon: Settings,
                  items: [
                    {
                      id: 'subscription',
                      label: 'Billing',
                      icon: Receipt,
                      badge: currentUser?.subscription?.status === 'ACTIVE' ? 'Active' : undefined,
                    },
                    { id: 'settings', label: 'Settings', icon: Settings },
                  ],
                },
              ] as MobileDashboardGroup[]
            }
          />
        </div>

        {/* Sidebar Nav */}
        <aside className="hidden lg:block space-y-3 sticky top-20 self-start">
          <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-xs">
            <div className="flex items-center gap-3">
              <div
                className={`w-11 h-11 rounded-xl border flex items-center justify-center shrink-0 ${
                  isShuttleMode
                    ? 'bg-violet-50 text-violet-700 border-violet-200'
                    : 'bg-orange-50 text-[#C2410C] border-orange-200'
                }`}
              >
                {isShuttleMode ? <Bus className="w-5 h-5" /> : <Building2 className="w-5 h-5" />}
              </div>
              <div>
                <h3 className="font-bold text-sm text-slate-900">{companyName}</h3>
                <span className="text-[11px] text-slate-500 block">Manager: {managerName}</span>
                <span
                  className={`text-[10px] font-bold px-2 py-0.5 rounded border inline-block mt-0.5 ${
                    currentUser?.subscription?.status === 'ACTIVE'
                      ? isShuttleMode
                        ? 'text-violet-800 bg-violet-50 border-violet-200'
                        : 'text-[#C2410C] bg-orange-50 border-orange-200'
                      : currentUser?.subscription?.status === 'PENDING_APPROVAL'
                      ? 'text-amber-800 bg-amber-50 border-amber-300'
                      : 'text-rose-700 bg-rose-50 border-rose-200'
                  }`}
                >
                  {currentUser?.subscription?.planName ||
                    (currentUser?.subscription?.status === 'ACTIVE'
                      ? isShuttleMode
                        ? 'Shuttle Partner'
                        : 'Movers Partner'
                      : currentUser?.subscription?.status === 'PENDING_APPROVAL'
                      ? 'Pending Approval'
                      : 'Unsubscribed')}
                </span>

                {/* Approved Service Badges */}
                <div className="flex flex-wrap gap-1 mt-1.5">
                  {hasPickAndDrop && (
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-violet-50 text-violet-800 border border-violet-200">
                      🚌 Pick & Drop
                    </span>
                  )}
                  {hasHomeShifting && (
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-orange-50 text-orange-900 border border-orange-200">
                      📦 Home Shifting
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Dual-Service Focus Switcher if Provider is approved for both */}
          {hasPickAndDrop && hasHomeShifting && (
            <div className="p-2 bg-slate-50 border border-slate-200 rounded-2xl mb-3 flex items-center gap-1.5 text-xs">
              <span className="text-[10px] font-black text-slate-400 uppercase px-1">Focus:</span>
              <button
                type="button"
                onClick={() => {
                  setProviderMode('PICK_AND_DROP');
                  setActiveTab('routes');
                }}
                className={`flex-1 py-1 px-2 rounded-xl text-[11px] font-bold transition cursor-pointer ${
                  isShuttleMode
                    ? 'bg-violet-600 text-white shadow-xs'
                    : 'bg-white text-violet-800 hover:bg-violet-50 border border-violet-200'
                }`}
              >
                🚌 Pick & Drop
              </button>
              <button
                type="button"
                onClick={() => {
                  setProviderMode('COMMERCIAL_CARGO');
                  setActiveTab('quotes');
                }}
                className={`flex-1 py-1 px-2 rounded-xl text-[11px] font-bold transition cursor-pointer ${
                  !isShuttleMode
                    ? 'bg-[#C2410C] text-white shadow-xs'
                    : 'bg-white text-orange-900 hover:bg-orange-50 border border-orange-200'
                }`}
              >
                📦 Home Shifting
              </button>
            </div>
          )}

          <nav className="bg-white rounded-2xl border border-slate-200 p-2 space-y-1 shadow-xs text-xs font-semibold">
            {providerNavItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              const isViolet = isShuttleMode || item.id === 'routes';
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id as any)}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl transition cursor-pointer ${
                    active
                      ? isViolet
                        ? 'bg-violet-600 text-white shadow-sm font-bold'
                        : 'bg-[#C2410C] text-white shadow-sm font-bold'
                      : item.id === 'routes'
                      ? 'text-violet-900 bg-violet-50/60 hover:bg-violet-100 font-bold'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <Icon className="w-4 h-4" />
                    <span>{item.label}</span>
                  </div>
                  {item.badge !== undefined && (
                    <span
                      className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold ${
                        item.isHighlight
                          ? 'bg-rose-500 text-white font-black animate-pulse'
                          : active
                          ? 'bg-white/20 text-white'
                          : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Canvas */}
        <main className="lg:col-span-3 space-y-6">
          <DashboardTabScrollAnchor activeTab={activeTab} />
          <SubscriptionExtensionCelebration />
          {saveNotice && (
            <div className="p-4 bg-emerald-50 border border-emerald-300 rounded-2xl text-emerald-900 text-xs font-bold flex items-center justify-between shadow-2xs">
              <span>{saveNotice}</span>
              <button onClick={() => setSaveNotice(null)} className="text-emerald-700 hover:text-emerald-900 cursor-pointer">✕</button>
            </div>
          )}

          {/* PROVIDER SUBSCRIPTION PROMOTIONAL BANNER */}
          {activeTab !== 'subscription' && !isLoadingSubscription && currentUser && (!currentUser.subscription || currentUser.subscription.status === 'UNSUBSCRIBED') && (
            <div
              className={`p-4 border-2 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs ${
                isShuttleMode
                  ? 'bg-gradient-to-r from-violet-500/10 via-indigo-500/10 to-violet-500/10 border-violet-400/40'
                  : 'bg-gradient-to-r from-amber-500/10 via-orange-500/10 to-amber-500/10 border-orange-500/30'
              }`}
            >
              <div className="flex items-start gap-3">
                <div
                  className={`w-10 h-10 rounded-xl text-white flex items-center justify-center shrink-0 shadow-sm font-bold text-lg ${
                    isShuttleMode ? 'bg-violet-600' : 'bg-[#C2410C]'
                  }`}
                >
                  {isShuttleMode ? '🚌' : '📦'}
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h4 className="font-extrabold text-sm text-slate-900">
                      {isShuttleMode
                        ? `Welcome, ${companyName}! Activate Your Pick & Drop Shuttle Pass`
                        : `Welcome, ${companyName}! Activate Your Movers & Cargo Pass`}
                    </h4>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-black border ${
                        isShuttleMode
                          ? 'bg-violet-100 text-violet-800 border-violet-300'
                          : 'bg-amber-100 text-amber-800 border border-amber-300'
                      }`}
                    >
                      {isShuttleMode ? 'Shuttle Pass Required' : 'Movers Pass Required'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 mt-0.5">
                    {isShuttleMode
                      ? 'Activate your Pick & Drop Shuttle Pass to publish daily school, university, and office commuter routes, unlock your Digital Showroom link, and receive monthly seat subscribers.'
                      : 'Activate your Movers & Cargo Pass to publish moving trucks & per-km rates, unlock your Digital Showroom link, and receive direct home & commercial shifting inquiries.'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => { if (typeof window !== 'undefined') window.location.href = '/subscription'; }}
                className={`px-5 py-2.5 text-white rounded-xl text-xs font-black shadow-md transition cursor-pointer shrink-0 ${
                  isShuttleMode
                    ? 'bg-violet-600 hover:bg-violet-700'
                    : 'bg-[#C2410C] hover:bg-[#9A3412]'
                }`}
              >
                {isShuttleMode
                  ? '⚡ Choose Shuttle Package & Promo'
                  : '⚡ Choose Movers Package & Promo'}
              </button>
            </div>
          )}

          {activeTab !== 'subscription' && currentUser?.subscription?.status === 'PENDING_APPROVAL' && (
            <div className="p-4 bg-amber-50 border border-amber-300 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
              <div className="flex items-center gap-3">
                <Clock className="w-5 h-5 text-amber-600 shrink-0 animate-pulse" />
                <div>
                  <div className="flex items-center gap-2">
                    <h4 className="font-black text-xs text-amber-950">
                      ⏳ Commercial Subscription Payment Under Review
                    </h4>
                    <span className="px-2 py-0.2 rounded text-[9px] font-bold bg-amber-200 text-amber-900">
                      Ref: {currentUser.subscription.paymentRef || 'Submitted'}
                    </span>
                  </div>
                  <p className="text-[11px] text-amber-800 mt-0.5">
                    Your payment receipt for &ldquo;{currentUser.subscription.planName}&rdquo; is pending {brandName} verification. Your routes and commercial pricing will go LIVE once approved.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => { if (typeof window !== 'undefined') window.location.href = '/subscription'; }}
                className="px-3.5 py-1.5 bg-amber-200 hover:bg-amber-300 text-amber-900 rounded-xl text-xs font-bold shrink-0"
              >
                View Status
              </button>
            </div>
          )}

          {/* FREE PROMOTIONAL PROVIDER PASS BANNER */}
          {activeTab === 'overview' && currentUser?.subscription?.isFreePromo && currentUser.subscription.status === 'ACTIVE' && (
            <div className={`p-4 ${isShuttleMode ? 'bg-violet-50/80 border-2 border-violet-300' : 'bg-orange-50/80 border-2 border-orange-300'} rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs`}>
              <div className="flex items-center gap-3">
                <div className={`w-10 h-10 rounded-xl ${isShuttleMode ? 'bg-violet-600' : 'bg-[#C2410C]'} text-white flex items-center justify-center text-lg font-black shrink-0`}>
                  🎁
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h4 className={`font-black text-xs ${isShuttleMode ? 'text-violet-950' : 'text-[#7C2D12]'}`}>
                      Launch Promotion Active: 100% Free Transport Provider Pass!
                    </h4>
                    <span className={`px-2 py-0.2 rounded text-[9px] font-black ${isShuttleMode ? 'bg-violet-600' : 'bg-[#C2410C]'} text-white`}>
                      Rs. 0 Paid (Value: Rs. {formatPKR(currentUser.subscription.originalAmount || 5000)})
                    </span>
                  </div>
                  <p className={`text-[11px] ${isShuttleMode ? 'text-violet-800' : 'text-[#9A3412]'} mt-0.5`}>
                    {currentUser.subscription.freePromoReason || 'Rido Provider Promotion: Free subscription granted to publish routes and receive direct corporate leads.'}
                    {currentUser.subscription.validUntil && ` Valid until ${new Date(currentUser.subscription.validUntil).toLocaleDateString('en-PK', { day: 'numeric', month: 'short', year: 'numeric' })}.`}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => { if (typeof window !== 'undefined') window.location.href = '/subscription'; }}
                className={`px-3.5 py-1.5 ${isShuttleMode ? 'bg-violet-700 hover:bg-violet-800' : 'bg-[#C2410C] hover:bg-[#9A3412]'} text-white rounded-xl text-xs font-bold shrink-0 cursor-pointer`}
              >
                View Pass & Receipt
              </button>
            </div>
          )}

          {/* SUBSCRIPTION PAUSED / EXPIRED BANNER */}
          {(currentUser?.subscription?.status === 'PAUSED' || currentUser?.subscription?.status === 'EXPIRED') && (
            <div className="p-4 bg-rose-50 border-2 border-rose-300 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-rose-600 text-white flex items-center justify-center text-lg font-black shrink-0">
                  ⏸️
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h4 className="font-black text-xs text-rose-950">
                      Transport Provider Subscription Paused / Expired
                    </h4>
                    <span className="px-2 py-0.2 rounded text-[9px] font-black bg-rose-600 text-white">
                      Listings Paused
                    </span>
                  </div>
                  <p className="text-[11px] text-rose-800 mt-0.5">
                    Your transport subscription validity has expired. Your active routes and commercial listings have been automatically paused. Please renew your subscription pass or contact support to reactivate.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => { if (typeof window !== 'undefined') window.location.href = '/subscription'; }}
                className="px-4 py-2 bg-rose-700 hover:bg-rose-800 text-white rounded-xl text-xs font-bold shrink-0 cursor-pointer"
              >
                Renew Provider Pass
              </button>
            </div>
          )}
          {/* TAB 1: OVERVIEW */}
          {activeTab === 'overview' && (
            <div className="space-y-4">
              <FeaturedUpsellBanner
                tone={isShuttleMode ? 'violet' : 'orange'}
                isSubscribed={currentUser?.subscription?.status === 'ACTIVE'}
                isVerifiedPartner={isVerifiedPartner}
                featuredQuota={featuredQuotaLimit}
                usedFeaturedCount={
                  routes.filter((r: any) => Boolean(r.isFeatured)).length +
                  commercialFleet.filter((c: any) => Boolean(c.isFeatured)).length
                }
                weeklyBoostQuota={weeklyBoostQuotaLimit}
                subscriptionExpiresAt={currentUser?.subscription?.validUntil || null}
                featuredExpiresAt={featuredExpiresAtIso}
              />
              {isShuttleMode ? (
                <>
                  {/* Commuter Pick & Drop Operations Banner */}
                  <div className="p-4 sm:p-5 bg-slate-900 bg-gradient-to-br from-slate-900 via-indigo-950 to-violet-900 text-white rounded-2xl shadow-md border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
                    <div>
                      <span className="text-[10px] uppercase tracking-wider font-extrabold text-violet-300">
                        Daily Commuter Shuttle Operations Desk
                      </span>
                      <div className="flex items-center gap-2 flex-wrap mt-0.5">
                        <h2 className="text-lg sm:text-xl font-black">{companyName}</h2>
                        <BlueVerifiedBadge verified={isVerifiedPartner} showText />
                      </div>
                      <p className="text-xs sm:text-sm text-white font-medium mt-1.5 leading-relaxed">
                        Operating daily school, university, and corporate office pick &amp; drop commuter routes in {cityBase} and surrounding areas.
                      </p>
                    </div>
                    <div className="grid grid-cols-2 sm:flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setActiveTab('ledger')}
                        className="h-9 px-3.5 bg-white text-slate-950 hover:bg-violet-50 rounded-xl text-xs font-extrabold transition shadow-2xs whitespace-nowrap cursor-pointer flex items-center justify-center gap-1.5"
                      >
                        <BookOpen className="w-3.5 h-3.5 text-violet-700" />
                        <span>+ Log Pass</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveTab('routes')}
                        className="h-9 px-3.5 bg-violet-600 hover:bg-violet-700 text-white rounded-xl text-xs font-extrabold transition shadow-2xs whitespace-nowrap cursor-pointer flex items-center justify-center gap-1.5"
                      >
                        <Bus className="w-3.5 h-3.5" />
                        <span>Manage Routes</span>
                      </button>
                    </div>
                  </div>

                  {/* Public Storefront Shareable Widget */}
                  <DashboardStoreWidget
                    type="STORE"
                    themeTone="violet"
                    identifier={companyName || 'Commuter Transport'}
                    userId={currentUser?.id}
                    isSubscribed={currentUser?.subscription?.status === 'ACTIVE'}
                    subtitle="Share your single encrypted commuter showroom link displaying active van routes, stops, schedules, and vacant seats with direct WhatsApp booking."
                  />

                  {/* Pick & Drop KPI Cards */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <div className="p-3.5 bg-white rounded-2xl border border-slate-200 shadow-2xs">
                      <span className="text-[11px] text-slate-500 font-semibold block">Active Routes</span>
                      <span className="text-lg sm:text-xl font-black text-slate-900 mt-1 block">
                        {routes.length} Routes
                      </span>
                      <span className="text-[10px] text-violet-700 font-bold mt-0.5 block">Fixed Schedules</span>
                    </div>
                    <div className="p-3.5 bg-white rounded-2xl border border-slate-200 shadow-2xs">
                      <span className="text-[11px] text-slate-500 font-semibold block">Shuttle Fleet</span>
                      <span className="text-lg sm:text-xl font-black text-violet-700 mt-1 block">
                        {commercialFleet.filter((c) => c.type === 'PASSENGER_SHUTTLE').length} Vans
                      </span>
                      <span className="text-[10px] text-slate-500 mt-0.5 block">Registered Vans</span>
                    </div>
                    <div className="p-3.5 bg-white rounded-2xl border border-slate-200 shadow-2xs">
                      <span className="text-[11px] text-slate-500 font-semibold block">Vacant Seats</span>
                      <span className="text-lg sm:text-xl font-black text-emerald-600 mt-1 block">
                        {routes.reduce((acc, r) => acc + (r.availableSeats || 0), 0)} Seats
                      </span>
                      <span className="text-[10px] text-slate-500 mt-0.5 block">Open for Enrollment</span>
                    </div>
                    <div className="p-3.5 bg-white rounded-2xl border border-slate-200 shadow-2xs">
                      <span className="text-[11px] text-slate-500 font-semibold block">Enrolled</span>
                      <span className="text-lg sm:text-xl font-black text-slate-900 mt-1 block">
                        {routes.reduce((acc, r) => acc + (r.filledSeats || 0), 0)} Commuters
                      </span>
                      <span className="text-[10px] text-slate-500 mt-0.5 block">Monthly Passes</span>
                    </div>
                  </div>

                  {/* Active Routes Live Card */}
                  <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs space-y-3">
                    <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                      <h3 className="font-extrabold text-sm text-slate-900">Your Active Commuter Routes</h3>
                      <button onClick={() => setActiveTab('routes')} className="text-xs font-bold text-violet-700 hover:underline cursor-pointer">
                        View All Routes ({routes.length}) →
                      </button>
                    </div>

                    <div className="space-y-3 text-xs">
                      {routes.map((r) => (
                        <div key={r.id} className="p-4 bg-slate-50 rounded-2xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-xs font-bold text-violet-900 bg-white px-2 py-0.5 rounded border border-violet-200">
                                {r.id}
                              </span>
                              <h4 className="font-bold text-xs text-slate-900">{r.title}</h4>
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-violet-100 text-violet-900">
                                {r.vehicle}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-600 mt-1">
                              Timings: {r.timings} · Category: {r.category} · {r.stops?.length || 0} Scheduled Stops
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="px-2.5 py-1 rounded-xl text-xs font-extrabold bg-violet-50 text-violet-800 border border-violet-200">
                              Rs. {r.monthlySeatRate?.toLocaleString()}/mo
                            </span>
                            <span className="px-2.5 py-1 rounded-xl text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                              {r.availableSeats} Seats Left
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div className="p-4 sm:p-5 bg-slate-900 bg-gradient-to-br from-slate-900 via-orange-950 to-[#9A3412] text-white rounded-2xl shadow-md border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
                    <div>
                      <span className="text-[10px] uppercase tracking-wider font-extrabold text-orange-200">
                        Home Shifting &amp; Cargo Moving Desk
                      </span>
                      <div className="flex items-center gap-2 flex-wrap mt-0.5">
                        <h2 className="text-lg sm:text-xl font-black">{companyName}</h2>
                        <BlueVerifiedBadge verified={isVerifiedPartner} showText />
                      </div>
                      <p className="text-xs sm:text-sm text-white font-medium mt-1.5 leading-relaxed">
                        Operating home shifting, office relocations, freight cargo, and heavy item moving in {cityBase} and nationwide.
                      </p>
                    </div>
                    <div className="grid grid-cols-2 sm:flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setActiveTab('ledger')}
                        className="h-9 px-3.5 bg-white text-slate-950 hover:bg-orange-50 rounded-xl text-xs font-extrabold transition shadow-2xs whitespace-nowrap cursor-pointer flex items-center justify-center gap-1.5"
                      >
                        <BookOpen className="w-3.5 h-3.5 text-[#C2410C]" />
                        <span>+ Log Job</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveTab('pricing')}
                        className="h-9 px-3.5 bg-[#C2410C] hover:bg-[#9A3412] text-white rounded-xl text-xs font-extrabold transition shadow-2xs whitespace-nowrap cursor-pointer flex items-center justify-center gap-1.5"
                      >
                        <Calculator className="w-3.5 h-3.5" />
                        <span>Fare Rules</span>
                      </button>
                    </div>
                  </div>

                  {/* Public Commercial Storefront Shareable Widget */}
                  <DashboardStoreWidget
                    type="STORE"
                    themeTone="orange"
                    identifier={companyName || 'Commercial Movers'}
                    userId={currentUser?.id}
                    isSubscribed={currentUser?.subscription?.status === 'ACTIVE'}
                    subtitle="Share your single encrypted commercial showroom link displaying registered trucks and home shifting quotation rates with direct WhatsApp booking."
                  />

                  {/* KPI Cards */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <div className="p-3.5 bg-white rounded-2xl border border-slate-200 shadow-2xs">
                      <span className="text-[11px] text-slate-500 font-semibold block">Moving Trucks</span>
                      <span className="text-lg sm:text-xl font-black text-slate-900 mt-1 block">
                        {commercialFleet.filter((c) => c.type === 'CARGO_MOVING').length} Vehicles
                      </span>
                      <span className="text-[10px] text-emerald-600 font-bold mt-0.5 block">Registered Fleet</span>
                    </div>
                    <div className="p-3.5 bg-white rounded-2xl border border-slate-200 shadow-2xs">
                      <span className="text-[11px] text-slate-500 font-semibold block">Company Drivers</span>
                      <span className="text-lg sm:text-xl font-black text-[#C2410C] mt-1 block">
                        {driverTeam.length} Drivers
                      </span>
                      <span className="text-[10px] text-slate-500 mt-0.5 block">HTV / LTV Allotted</span>
                    </div>
                    <div className="p-3.5 bg-white rounded-2xl border border-slate-200 shadow-2xs">
                      <span className="text-[11px] text-slate-500 font-semibold block">Base Fleet Fare</span>
                      <span className="text-lg sm:text-xl font-black text-slate-900 mt-1 block">
                        PKR {formatPKR(commercialFleet[0]?.baseFare ?? 0)}
                      </span>
                      <span className="text-[10px] text-slate-500 mt-0.5 block">First {rates.includedBaseKm} km</span>
                    </div>
                    <div className="p-3.5 bg-white rounded-2xl border border-slate-200 shadow-2xs">
                      <span className="text-[11px] text-slate-500 font-semibold block">Mazdoor / Labor</span>
                      <span className="text-lg sm:text-xl font-black text-emerald-600 mt-1 block">
                        PKR {formatPKR(commercialFleet[0]?.helperRate ?? rates.ratePerMazdoor ?? 0)}
                      </span>
                      <span className="text-[10px] text-slate-500 mt-0.5 block">Per Helper</span>
                    </div>
                  </div>

                  {/* Live Calculator Preview Card */}
                  <div className="bg-orange-50/60 border border-orange-200 rounded-3xl p-5 space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Calculator className="w-5 h-5 text-[#C2410C]" />
                        <h3 className="font-extrabold text-sm text-[#7C2D12]">
                          Live Shifting Fare Formula (Active on Public Portal)
                        </h3>
                      </div>
                      <button onClick={() => setActiveTab('pricing')} className="text-xs font-bold text-[#C2410C] hover:underline">
                        Edit Pricing Rules →
                      </button>
                    </div>
                    <p className="text-xs text-[#9A3412]">
                      Total Fare = <strong>Base Truck Fare</strong> + (<strong>Distance km</strong> × PKR {rates.ratePerKmLocal}/km) + (<strong>Mazdoor Count</strong> × PKR {rates.ratePerMazdoor}) + Floor Surcharge.
                    </p>
                    <div className="p-3 bg-white rounded-2xl border border-orange-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                      <div>
                        <span className="text-slate-500 text-[11px] block">Sample: {liveCalc.activeVeh?.model || 'Commercial Fleet'} + 25 km + 3 Mazdoors + 2 Floors</span>
                        <strong className="text-slate-900 text-sm">
                          Base {formatPKR(liveCalc.base)} + KM {formatPKR(liveCalc.kmCost)} + Mazdoor {formatPKR(liveCalc.mazdoorCost)} + Floor {formatPKR(liveCalc.floorCost)}
                        </strong>
                      </div>
                      <span className="text-base font-black text-[#9A3412] bg-orange-100 px-3 py-1 rounded-xl">
                        Total: PKR {formatPKR(liveCalc.total)}
                      </span>
                    </div>
                  </div>

                  {/* Shifting Quotes Queue Alert */}
                  <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs space-y-3">
                    <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                      <h3 className="font-extrabold text-sm text-slate-900">Recent Shifting Bookings & Assigned Drivers</h3>
                      <button onClick={() => setActiveTab('quotes')} className="text-xs font-bold text-[#C2410C] hover:underline">
                        Manage All Quotes →
                      </button>
                    </div>

                    <div className="space-y-3 text-xs">
                      {quoteRequests.map((q) => (
                        <div key={q.id} className="p-4 bg-slate-50 rounded-2xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-xs font-bold text-[#9A3412] bg-white px-2 py-0.5 rounded border border-orange-200">
                                {q.id}
                              </span>
                              <h4 className="font-bold text-xs text-slate-900">{q.shiftingType}</h4>
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-orange-100 text-[#9A3412]">
                                {q.truckRequired}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-600 mt-1">
                              From: {q.fromAddress} ➔ To: {q.toAddress} ({q.distanceKm} km · {q.helpersNeeded} Mazdoors)
                            </p>
                            <p className="text-[11px] text-emerald-700 font-semibold mt-0.5">
                              Assigned Driver: <strong>{q.assignedDriver}</strong>
                            </p>
                          </div>
                          <span className="px-3 py-1 rounded-full text-xs font-black bg-orange-100 text-[#9A3412]">
                            PKR {formatPKR(q.estimatedTotal)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {/* TAB 1B: LOGISTICS & ROUTES ANALYTICS */}
          {activeTab === 'analytics' && (
            <div className="space-y-6">
              <AnalyticsReportHub
                role="PROVIDER"
                themeTone={isShuttleMode ? 'violet' : 'orange'}
                serviceSubtype={isShuttleMode ? 'PICK_AND_DROP' : 'COMMERCIAL_CARGO'}
                viewerName={currentUser?.businessName || (isShuttleMode ? 'Commuter Shuttles' : 'Movers & Cargo')}
                viewerPhone={currentUser?.phone || ''}
                allowExport={currentUser?.subscription?.status === 'ACTIVE'}
                allowClaim={false}
              />
            </div>
          )}

          {/* TAB 2: PRICING RULES & KM / MAZDOOR CALCULATOR */}
          {activeTab === 'pricing' && (
            !hasHomeShifting ? (
              <div className="bg-white rounded-3xl border border-rose-200 p-8 text-center space-y-4 shadow-xs">
                <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto text-xl font-bold">
                  🚫
                </div>
                <h3 className="font-heading font-extrabold text-base sm:text-lg text-slate-900">
                  Service Access Restricted: Home Shifting
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 max-w-lg mx-auto leading-relaxed">
                  Your provider account ({companyName}) is approved for <strong>Pick & Drop Commuter Routes</strong> only. You do not have permissions to access Home Shifting pricing or moving calculations.
                </p>
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => setActiveTab('routes')}
                    className="px-5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white font-bold text-xs transition cursor-pointer"
                  >
                    Go to Your Approved Pick & Drop Workspace
                  </button>
                </div>
              </div>
            ) : (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs space-y-6 text-xs">
              <div>
                <h3 className="font-extrabold text-base text-slate-900">
                  Logistics & Shifting Rate Engine (KM, Mazdoor, Base Fare)
                </h3>
                <p className="text-slate-500">
                  Configure your pricing rules. The portal automatically computes transparent customer moving quotes based on distance, truck capacity, and helpers.
                </p>
              </div>

              {ratesSavedNotice && (
                <div className="p-3 bg-emerald-50 text-emerald-800 font-bold rounded-xl border border-emerald-200">
                  {ratesSavedNotice}
                </div>
              )}

              {/* Interactive Live Fare Simulator */}
              <div className="p-5 bg-gradient-to-r from-orange-50 to-amber-50 border border-orange-200 rounded-3xl space-y-4">
                <div className="flex items-center gap-2">
                  <Calculator className="w-5 h-5 text-[#C2410C]" />
                  <h4 className="font-bold text-sm text-[#7C2D12]">Live Fare Simulator (Test Your Calculation)</h4>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Select Listed Vehicle</label>
                    <select
                      value={selectedCalcVehicleId}
                      onChange={(e) => setSelectedCalcVehicleId(e.target.value)}
                      className="w-full p-2.5 bg-white border border-orange-200 rounded-xl font-bold text-slate-900 cursor-pointer text-xs"
                    >
                      {commercialFleet.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.model} ({v.reg}) · Base Rs. {formatPKR(v.baseFare || 3500)}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Estimated Distance</label>
                    <div className="flex items-center gap-1 bg-white border border-orange-200 rounded-xl px-2.5 py-1.5">
                      <input
                        type="number"
                        value={calcDistanceKm}
                        onChange={(e) => setCalcDistanceKm(Number(e.target.value))}
                        className="w-full font-bold outline-none"
                      />
                      <span className="text-[10px] text-slate-500">km</span>
                    </div>
                  </div>

                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Mazdoor / Helpers</label>
                    <select
                      value={calcMazdoorCount}
                      onChange={(e) => setCalcMazdoorCount(Number(e.target.value))}
                      className="w-full p-2.5 bg-white border border-orange-200 rounded-xl font-medium"
                    >
                      <option value={0}>0 Helpers (Truck Only)</option>
                      <option value={1}>1 Mazdoor</option>
                      <option value={2}>2 Mazdoors</option>
                      <option value={3}>3 Mazdoors</option>
                      <option value={4}>4 Mazdoors</option>
                      <option value={6}>6 Mazdoors (Heavy Moving)</option>
                    </select>
                  </div>

                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Floor / Stairs</label>
                    <select
                      value={calcFloorCount}
                      onChange={(e) => setCalcFloorCount(Number(e.target.value))}
                      className="w-full p-2.5 bg-white border border-orange-200 rounded-xl font-medium"
                    >
                      <option value={0}>Ground Floor / Elevator</option>
                      <option value={1}>1st Floor (Stairs)</option>
                      <option value={2}>2nd Floor (Stairs)</option>
                      <option value={3}>3rd Floor (Stairs)</option>
                    </select>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="intercityCheck"
                    checked={calcIsIntercity}
                    onChange={(e) => setCalcIsIntercity(e.target.checked)}
                    className="w-4 h-4 text-[#C2410C] rounded"
                  />
                  <label htmlFor="intercityCheck" className="font-bold text-slate-800 cursor-pointer">
                    Inter-City Travel Route (Applies outstation rate: PKR {rates.ratePerKmIntercity}/km)
                  </label>
                </div>

                {/* Calculation Breakdown Result */}
                <div className="p-4 bg-white rounded-2xl border border-orange-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <span className="text-[11px] text-slate-400 block font-semibold">
                      Calculation Formula for {liveCalc.activeVeh?.model || 'Vehicle'}:
                    </span>
                    <div className="flex flex-wrap gap-2 text-[11px] text-slate-700 font-medium">
                      <span className="bg-orange-50 px-2 py-0.5 rounded border border-orange-200">
                        Base: PKR {formatPKR(liveCalc.base)}
                      </span>
                      <span>+</span>
                      <span className="bg-orange-50 px-2 py-0.5 rounded border border-orange-200">
                        Distance ({liveCalc.extraKm} km × PKR {liveCalc.kmRate}/km): PKR {formatPKR(liveCalc.kmCost)}
                      </span>
                      <span>+</span>
                      <span className="bg-orange-50 px-2 py-0.5 rounded border border-orange-200">
                        Labor ({calcMazdoorCount} Mazdoors × PKR {liveCalc.helperUnitRate}): PKR {formatPKR(liveCalc.mazdoorCost)}
                      </span>
                      {liveCalc.floorCost > 0 && (
                        <>
                          <span>+</span>
                          <span className="bg-orange-50 px-2 py-0.5 rounded border border-orange-200">
                            Stairs: PKR {formatPKR(liveCalc.floorCost)}
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="text-right">
                    <span className="text-[10px] text-slate-400 font-bold block uppercase">Estimated Moving Total</span>
                    <span className="text-2xl font-black text-[#7C2D12]">PKR {formatPKR(liveCalc.total)}</span>
                  </div>
                </div>
              </div>

              {/* Form to Edit Standard Rates */}
              <form onSubmit={handleSaveRates} className="space-y-5">
                {/* 1. Listed Fleet Vehicles & Customized Rates */}
                <div className="p-4 sm:p-5 bg-slate-50 rounded-2xl border border-slate-200 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-200">
                    <div>
                      <h4 className="font-extrabold text-sm text-slate-900">
                        1. Listed Fleet Vehicles & Rates (Base Fare, KM & Helper Rates)
                      </h4>
                      <p className="text-[11px] text-slate-500">
                        Directly customize base fares and distance rates for your listed vehicles. Changes automatically update customer quotes and the live simulator.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={openAddVehicleModal}
                      className="px-3.5 py-1.5 bg-[#C2410C] hover:bg-[#9A3412] text-white rounded-xl font-bold text-xs flex items-center gap-1.5 shadow-2xs self-start sm:self-auto cursor-pointer transition active:scale-95"
                    >
                      <PlusCircle className="w-3.5 h-3.5" />
                      <span>+ Add / Register Vehicle</span>
                    </button>
                  </div>

                  {commercialFleet.length === 0 ? (
                    <div className="p-6 text-center bg-white rounded-xl border border-dashed border-slate-300 space-y-2">
                      <p className="font-bold text-slate-600">No vehicles listed yet in your fleet.</p>
                      <button
                        type="button"
                        onClick={openAddVehicleModal}
                        className="px-4 py-2 bg-[#C2410C] text-white rounded-xl font-bold text-xs cursor-pointer"
                      >
                        + Add Your First Vehicle
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {commercialFleet.map((v) => (
                        <div
                          key={v.id}
                          className="p-3.5 sm:p-4 bg-white rounded-xl border border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-3 shadow-2xs hover:border-orange-200 transition"
                        >
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-mono text-xs font-bold text-slate-800 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                                {v.reg}
                              </span>
                              <h5 className="font-bold text-sm text-slate-900 truncate">{v.model}</h5>
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                                {v.driverName && v.driverName !== 'Unassigned' ? `👨‍✈️ ${v.driverName}` : 'Driver Unassigned'}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-500">
                              Capacity: <strong>{v.capacityTons ? `${v.capacityTons} Tons (${v.capacityCubicFt})` : v.capacityCubicFt || 'Standard'}</strong> · Base City: {v.baseCity || cityBase}
                            </p>
                          </div>

                          <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
                            <div>
                              <label className="text-[10px] font-bold text-slate-500 block mb-0.5">Base Fare (PKR)</label>
                              <input
                                type="number"
                                min={500}
                                value={v.baseFare || 3500}
                                onChange={(e) => handleUpdateVehicleRate(v.id, 'baseFare', Number(e.target.value))}
                                className="w-24 p-1.5 bg-slate-50 border border-slate-200 rounded-lg font-mono font-bold text-xs text-[#9A3412] outline-none focus:border-[#C2410C]"
                              />
                            </div>
                            <div>
                              <label className="text-[10px] font-bold text-slate-500 block mb-0.5">Rate / KM (PKR)</label>
                              <input
                                type="number"
                                min={10}
                                value={v.kmRate || 120}
                                onChange={(e) => handleUpdateVehicleRate(v.id, 'kmRate', Number(e.target.value))}
                                className="w-24 p-1.5 bg-slate-50 border border-slate-200 rounded-lg font-mono font-bold text-xs text-slate-800 outline-none focus:border-[#C2410C]"
                              />
                            </div>
                            <div>
                              <label className="text-[10px] font-bold text-slate-500 block mb-0.5">Helper Rate (PKR)</label>
                              <input
                                type="number"
                                min={100}
                                value={v.helperRate || 1000}
                                onChange={(e) => handleUpdateVehicleRate(v.id, 'helperRate', Number(e.target.value))}
                                className="w-24 p-1.5 bg-slate-50 border border-slate-200 rounded-lg font-mono font-bold text-xs text-slate-800 outline-none focus:border-[#C2410C]"
                              />
                            </div>
                            <button
                              type="button"
                              onClick={() => handleOpenEditTruck(v)}
                              className="p-2 border border-slate-200 hover:bg-slate-50 text-slate-600 rounded-lg font-bold text-xs transition cursor-pointer self-end mb-0.5"
                              title="Edit complete vehicle details & driver"
                            >
                              <Edit3 className="w-3.5 h-3.5 text-slate-700" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* 2. Distance & Labor Rates */}
                <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-3">
                  <h4 className="font-bold text-sm text-slate-900">2. Distance & Mazdoor / Labor Charges</h4>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div>
                      <label className="font-bold text-slate-700 block mb-1">Per KM Local (PKR / km)</label>
                      <input
                        type="number"
                        value={rates.ratePerKmLocal}
                        onChange={(e) => setRates({ ...rates, ratePerKmLocal: Number(e.target.value) })}
                        className="w-full p-2.5 bg-white border border-slate-200 rounded-xl font-mono font-bold"
                      />
                    </div>
                    <div>
                      <label className="font-bold text-slate-700 block mb-1">Per KM Inter-City (PKR / km)</label>
                      <input
                        type="number"
                        value={rates.ratePerKmIntercity}
                        onChange={(e) => setRates({ ...rates, ratePerKmIntercity: Number(e.target.value) })}
                        className="w-full p-2.5 bg-white border border-slate-200 rounded-xl font-mono font-bold"
                      />
                    </div>
                    <div>
                      <label className="font-bold text-slate-700 block mb-1">Per Mazdoor Rate (PKR / helper)</label>
                      <input
                        type="number"
                        value={rates.ratePerMazdoor}
                        onChange={(e) => setRates({ ...rates, ratePerMazdoor: Number(e.target.value) })}
                        className="w-full p-2.5 bg-white border border-slate-200 rounded-xl font-mono font-bold text-emerald-800"
                      />
                    </div>
                    <div>
                      <label className="font-bold text-slate-700 block mb-1">Floor Stairs Surcharge (PKR)</label>
                      <input
                        type="number"
                        value={rates.floorSurchargePerFloor}
                        onChange={(e) => setRates({ ...rates, floorSurchargePerFloor: Number(e.target.value) })}
                        className="w-full p-2.5 bg-white border border-slate-200 rounded-xl font-mono font-bold"
                      />
                    </div>
                  </div>
                </div>

                {/* 3. Coverage Cities */}
                <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
                    <div>
                      <label className="font-bold text-slate-700 block text-xs">Service Area & Operating Cities</label>
                      <span className="text-[10px] text-slate-400">
                        Select cities your cargo moving & logistics team actively covers.
                      </span>
                    </div>
                    <span className="text-[11px] text-[#C2410C] font-bold bg-orange-50 px-2.5 py-0.5 rounded-full border border-orange-200 self-start sm:self-auto">
                      ✓ {serviceCoverageCities.length} Cities Active
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-2 items-center">
                    {availableCoverageCities.map((c) => {
                      const active = serviceCoverageCities.includes(c);
                      const isCustom = !['Lahore', 'Islamabad', 'Rawalpindi', 'Karachi', 'Faisalabad', 'Multan', 'Peshawar', 'Gujranwala'].includes(c);
                      return (
                        <div key={c} className="flex items-center">
                          <button
                            type="button"
                            onClick={() => {
                              if (active) {
                                setServiceCoverageCities(serviceCoverageCities.filter((x) => x !== c));
                              } else {
                                setServiceCoverageCities([...serviceCoverageCities, c]);
                              }
                            }}
                            className={`px-3 py-1.5 rounded-xl border font-bold transition cursor-pointer text-xs ${
                              active
                                ? 'bg-[#C2410C] text-white border-orange-600 shadow-xs'
                                : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
                            }`}
                          >
                            {active ? '✓ ' : '+ '} {c}
                          </button>
                          {isCustom && (
                            <button
                              type="button"
                              onClick={() => {
                                setAvailableCoverageCities(availableCoverageCities.filter((x) => x !== c));
                                setServiceCoverageCities(serviceCoverageCities.filter((x) => x !== c));
                              }}
                              className="ml-1 text-slate-400 hover:text-rose-600 p-1 text-[11px] transition"
                              title={`Delete custom city ${c}`}
                            >
                              ✕
                            </button>
                          )}
                        </div>
                      );
                    })}

                    {/* Inline Custom City Input & Button (Only when Admin allows & Paid Sub Active) */}
                    {canAddCustomCity && (!showCustomCityInput ? (
                      <button
                        type="button"
                        onClick={() => setShowCustomCityInput(true)}
                        className="px-3 py-1.5 rounded-xl border-2 border-dashed border-orange-300 text-[#C2410C] hover:border-orange-500 hover:bg-orange-50 font-bold transition flex items-center gap-1.5 cursor-pointer text-xs"
                      >
                        <span>+ Custom City</span>
                      </button>
                    ) : (
                      <div className="flex items-center gap-1.5 bg-white p-1 rounded-xl border-2 border-orange-500 shadow-sm">
                        <input
                          type="text"
                          autoFocus
                          value={customCityInput}
                          onChange={(e) => setCustomCityInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleAddCustomCity();
                            } else if (e.key === 'Escape') {
                              setShowCustomCityInput(false);
                            }
                          }}
                          placeholder="Type city name (e.g. Sialkot, Sargodha)"
                          className="px-2.5 py-1 text-xs outline-none w-44 font-medium text-slate-800"
                        />
                        <button
                          type="button"
                          onClick={handleAddCustomCity}
                          className="px-3 py-1 bg-[#C2410C] hover:bg-[#9A3412] text-white rounded-lg text-xs font-bold transition cursor-pointer"
                        >
                          Add
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setShowCustomCityInput(false);
                            setCustomCityInput('');
                          }}
                          className="px-2 py-1 text-slate-400 hover:text-slate-600 text-xs cursor-pointer"
                        >
                          ✕
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex justify-end pt-3 border-t border-slate-100">
                  <button
                    type="submit"
                    className="px-6 py-2.5 bg-[#C2410C] hover:bg-[#9A3412] text-white font-extrabold rounded-xl transition shadow-sm cursor-pointer"
                  >
                    Save Logistics & Moving Rates
                  </button>
                </div>
              </form>
            </div>
            )
          )}

          {/* TAB 3: DRIVER TEAM & ALLOCATIONS */}
          {activeTab === 'team' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs space-y-5 text-xs">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-extrabold text-base text-slate-900">
                    {isShuttleMode ? 'Driver Team & Shuttle Allotments' : 'Driver Team & Truck Allotments'}
                  </h3>
                  <p className="text-slate-500">
                    {isShuttleMode
                      ? 'Manage your in-house shuttle captains, assign them to commuter vans, and track their daily status.'
                      : 'Manage your in-house commercial drivers, assign them to moving trucks, and track their daily status.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAddDriverModal(true)}
                  className={`px-4 py-2 text-white rounded-xl font-bold flex items-center gap-1.5 cursor-pointer transition ${
                    isShuttleMode
                      ? 'bg-violet-600 hover:bg-violet-700'
                      : 'bg-[#C2410C] hover:bg-[#9A3412]'
                  }`}
                >
                  <PlusCircle className="w-4 h-4" />
                  <span>+ Add Driver</span>
                </button>
              </div>

              <div className="space-y-3">
                {driverTeam.map((drv) => (
                  <div key={drv.id} className="p-4 bg-slate-50 rounded-2xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold text-lg ${
                          isShuttleMode
                            ? 'bg-violet-100 text-violet-900'
                            : 'bg-orange-100 text-orange-900'
                        }`}
                      >
                        👨‍✈️
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="font-bold text-sm text-slate-900">{drv.name}</h4>
                          <span className="font-mono text-[10px] font-bold bg-white px-2 py-0.5 rounded border border-slate-200">
                            {drv.licenseCategory}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              drv.status === 'ON_DUTY' || drv.status === 'ON_ROUTE'
                                ? 'bg-amber-100 text-amber-900'
                                : 'bg-emerald-100 text-emerald-900'
                            }`}
                          >
                            {drv.status}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 mt-1">
                          Phone: <strong>{drv.phone}</strong> · CNIC: {drv.cnic}
                        </p>
                        <p
                          className={`text-[11px] font-semibold mt-0.5 ${
                            isShuttleMode ? 'text-violet-700' : 'text-[#9A3412]'
                          }`}
                        >
                          Assigned Vehicle: {drv.assignedTruck}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <select
                        value={drv.assignedTruck}
                        onChange={async (e) => {
                          const nextTruck = e.target.value;
                          const updated = driverTeam.map((d) =>
                            d.id === drv.id ? { ...d, assignedTruck: nextTruck } : d
                          );
                          setDriverTeam(updated);
                          if (/^[0-9a-f-]{36}$/i.test(String(drv.id))) {
                            await fetch('/api/fleet-drivers', {
                              method: 'PATCH',
                              credentials: 'include',
                              headers: { 'Content-Type': 'application/json' },
                              body: JSON.stringify({ id: drv.id, assignedVehicleLabel: nextTruck }),
                            }).catch(() => {});
                          }
                        }}
                        className="p-2 bg-white border border-slate-200 rounded-xl font-medium text-xs text-slate-700"
                      >
                        <option value="Unassigned">Unassigned / Pool</option>
                        {commercialFleet.map((f) => (
                          <option key={f.id} value={`${f.model} (${f.reg})`}>
                            Allot: {f.model} ({f.reg})
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={async () => {
                          if (/^[0-9a-f-]{36}$/i.test(String(drv.id))) {
                            await fetch(`/api/fleet-drivers?id=${encodeURIComponent(drv.id)}`, {
                              method: 'DELETE',
                              credentials: 'include',
                            }).catch(() => {});
                          }
                          setDriverTeam(driverTeam.filter((d) => d.id !== drv.id));
                        }}
                        className="p-2 text-rose-500 hover:bg-rose-50 rounded-xl transition cursor-pointer"
                        title="Remove driver"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* HIRE RIDO-LISTED INDEPENDENT DRIVERS FOR PICK & DROP OR MOVERS */}
              <div className="pt-4 border-t border-slate-100">
                <PartnerHireRidoDriverHub
                  partnerUser={currentUser}
                  partnerBusinessName={companyName || currentUser?.businessName || 'Service Provider'}
                  partnerCity={cityBase}
                  partnerRole="PROVIDER"
                  partnerServiceLabel={
                    isShuttleMode
                      ? 'Pick & Drop Commuter Shuttle'
                      : 'Movers & Goods Transport'
                  }
                  serviceIncludesDriverOption={true}
                  fleetOptions={[
                    ...commercialFleet.map((f) => ({
                      id: String(f.id),
                      label: `${f.model} (${f.reg})`,
                    })),
                    ...routes.map((rt) => ({
                      id: String(rt.id),
                      label: `${rt.title} (${rt.vehicle})`,
                    })),
                  ]}
                  accentColor={isShuttleMode ? 'violet' : 'orange'}
                />
              </div>
            </div>
          )}

          {/* TAB 4: COMMERCIAL FLEET & CAPACITY */}
          {activeTab === 'fleet' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs space-y-5 text-xs">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-extrabold text-base text-slate-900">
                    {hasHomeShifting && !hasPickAndDrop
                      ? 'Moving Trucks & Commercial Fleet'
                      : hasPickAndDrop && !hasHomeShifting
                      ? 'Commuter Shuttles & Fleet'
                      : 'Commercial Fleet & Listed Vehicles'}
                  </h3>
                  <p className="text-slate-500">
                    {hasHomeShifting && !hasPickAndDrop
                      ? 'Suzuki Ravi, Hyundai Shehzore, Mazda Titan moving vehicles with dynamic tariffs and driver allotments.'
                      : hasPickAndDrop && !hasHomeShifting
                      ? 'Toyota HiAce Grand Cabin, APV, and Coasters with dedicated driver allotments.'
                      : 'Commercial transport vehicles with custom base fare, per km rate, and dedicated driver allotments.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={openAddVehicleModal}
                  className={`px-4 py-2 text-white rounded-xl font-bold transition flex items-center gap-1.5 cursor-pointer shadow-sm ${
                    isShuttleMode
                      ? 'bg-violet-600 hover:bg-violet-700'
                      : 'bg-[#C2410C] hover:bg-[#9A3412]'
                  }`}
                >
                  <PlusCircle className="w-4 h-4" />
                  <span>{isShuttleMode ? '+ Register Shuttle' : '+ Add / Register Vehicle'}</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {commercialFleet
                  .filter((c) => {
                    if (hasHomeShifting && !hasPickAndDrop) {
                      return c.type === 'CARGO_MOVING' || c.type === 'COMMERCIAL_HAULAGE' || !c.type || c.id.startsWith('cf-');
                    }
                    if (hasPickAndDrop && !hasHomeShifting) {
                      return c.type === 'PASSENGER_SHUTTLE' || !c.type || c.id.startsWith('cf-');
                    }
                    return true;
                  })
                  .map((c) => (
                  <div key={c.id} className="p-3.5 bg-white rounded-2xl border border-slate-200 hover:border-orange-300 transition shadow-2xs space-y-2.5">
                    <div className="flex items-start gap-2.5">
                      {Array.isArray((c as any).images) && (c as any).images.length > 0 && (
                        <div className="relative w-18 h-16 sm:w-20 sm:h-16 rounded-xl overflow-hidden border border-slate-200 bg-slate-100 shrink-0">
                          <img
                            src={(c as any).images[0]}
                            alt={c.model}
                            className="w-full h-full object-cover"
                          />
                          {(c as any).images.length > 1 && (
                            <span className="absolute bottom-1 right-1 px-1 py-0.2 rounded bg-slate-900/75 text-white text-[9px] font-bold">
                              +{(c as any).images.length - 1}
                            </span>
                          )}
                        </div>
                      )}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="font-mono text-[10px] font-bold text-slate-700 bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200">
                            {c.reg}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold shrink-0 ${
                              (c as any).moderationStatus === 'PENDING_APPROVAL'
                                ? 'bg-amber-100 text-amber-900 border border-amber-300'
                                : (c as any).moderationStatus === 'REJECTED'
                                ? 'bg-rose-100 text-rose-800 border border-rose-300'
                                : 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                            }`}
                          >
                            {(c as any).moderationStatus === 'PENDING_APPROVAL'
                              ? '⏳ In Review'
                              : (c as any).moderationStatus === 'REJECTED'
                              ? '✕ Needs Revision'
                              : (c as any).isPaused || c.status === 'IN_DEPOT'
                              ? 'Paused'
                              : 'LIVE'}
                          </span>
                        </div>
                        <h4 className="font-extrabold text-xs sm:text-sm text-slate-900 mt-1 truncate">{c.model}</h4>
                        <p className="text-[11px] text-slate-500 truncate">
                          Capacity: <strong>{c.capacityTons ? `${c.capacityTons}T (${c.capacityCubicFt})` : c.capacityCubicFt}</strong>
                        </p>
                      </div>
                    </div>

                    {c.type === 'PASSENGER_SHUTTLE' ? (
                      <div className="flex flex-wrap items-center gap-1.5 text-[10.5px] font-bold text-violet-800 bg-violet-50 px-2.5 py-1 rounded-lg border border-violet-200">
                        <span>Fare: Rs. {c.baseFare || 3500}</span>
                        <span>·</span>
                        <span>Rs. {c.kmRate || 100}/km</span>
                        <span>·</span>
                        <span>Dual AC Shuttle</span>
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center gap-1.5 text-[10.5px] font-bold text-[#C2410C] bg-orange-50 px-2.5 py-1 rounded-lg border border-orange-200">
                        <span>Base: Rs. {c.baseFare || 4500}</span>
                        <span>·</span>
                        <span>Rs. {c.kmRate || 120}/km</span>
                        <span>·</span>
                        <span>Rs. {c.helperRate || 1000}/helper</span>
                      </div>
                    )}

                    {/* Pending Safety Review Countdown / Live Subscription Expiry Strip / Rejection Banner */}
                    {(c as any).moderationStatus === 'PENDING_APPROVAL' && (
                      <ListingApprovalCountdown
                        createdAt={(c as any).createdAt}
                        compact
                        themeTone={c.type === 'PASSENGER_SHUTTLE' || isShuttleMode ? 'violet' : 'orange'}
                      />
                    )}
                    {((c as any).moderationStatus || 'APPROVED') === 'APPROVED' && (
                      <ListingLiveStatusStrip
                        themeTone={c.type === 'PASSENGER_SHUTTLE' || isShuttleMode ? 'violet' : 'orange'}
                        subscriptionExpiresAt={(c as any).subscriptionExpiresAt || currentUser?.subscription?.validUntil || null}
                        isPaused={Boolean((c as any).isPaused || c.status === 'IN_DEPOT')}
                        compact
                      />
                    )}
                    {(c as any).moderationStatus === 'REJECTED' && (
                      <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-[11px] text-rose-900 space-y-0.5">
                        <div>
                          <strong>Rejected:</strong> {(c as any).moderationNote || 'Please update vehicle details and re-submit.'}
                        </div>
                        <p className="text-[10px] text-rose-700 font-medium">
                          Edit details/photos and save to re-submit to Admin for approval.
                        </p>
                      </div>
                    )}

                    {/* Allot Driver Dropdown */}
                    <div className="p-2.5 bg-white rounded-xl border border-slate-200 space-y-1">
                      <label className="text-[10px] font-bold text-slate-500 block">Allotted Driver</label>
                      <select
                        value={c.driverName}
                        onChange={(e) => handleAllotDriverToVehicle(c.id, e.target.value)}
                        className="w-full p-1.5 bg-slate-50 border border-slate-200 rounded-lg font-bold text-xs text-slate-900"
                      >
                        <option value="Unassigned">-- Unassigned Driver --</option>
                        {driverTeam.map((d) => (
                          <option key={d.id} value={d.name}>
                            👨‍✈️ {d.name} ({d.licenseCategory})
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Actions: Edit Vehicle, Featured/Boost & Delete */}
                    <div className="flex items-center justify-between gap-2 flex-wrap pt-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <button
                          type="button"
                          onClick={() => handleOpenEditTruck(c)}
                          className={`px-3 py-1.5 rounded-lg border font-bold text-xs flex items-center gap-1.5 transition cursor-pointer ${
                            (c as any).moderationStatus === 'REJECTED'
                              ? c.type === 'PASSENGER_SHUTTLE' || isShuttleMode
                                ? 'border-violet-700 bg-violet-600 hover:bg-violet-700 text-white shadow-xs'
                                : 'border-[#9A3412] bg-[#C2410C] hover:bg-[#9A3412] text-white shadow-xs'
                              : c.type === 'PASSENGER_SHUTTLE' || isShuttleMode
                                ? 'border-violet-300 bg-violet-50 hover:bg-violet-100 text-violet-800'
                                : 'border-orange-300 bg-orange-50 hover:bg-orange-100 text-[#9A3412]'
                          }`}
                        >
                          {(c as any).moderationStatus === 'REJECTED' ? (
                            <RefreshCw className="w-3.5 h-3.5 shrink-0" />
                          ) : (
                            <Edit3
                              className={`w-3.5 h-3.5 ${
                                c.type === 'PASSENGER_SHUTTLE' || isShuttleMode
                                  ? 'text-violet-700'
                                  : 'text-[#C2410C]'
                              }`}
                            />
                          )}
                          <span>
                            {(c as any).moderationStatus === 'REJECTED'
                              ? 'Edit & Re-submit for Approval'
                              : 'Edit Vehicle & Rates'}
                          </span>
                        </button>

                        {featuredQuotaLimit > 0 && c.type !== 'PASSENGER_SHUTTLE' && /^[0-9a-f-]{36}$/i.test(String(c.id)) && (() => {
                          const isFeat = Boolean((c as any).isFeatured || (c as any).is_featured);
                          const usedFeat =
                            routes.filter((item: any) => Boolean(item.isFeatured || item.is_featured)).length +
                            commercialFleet.filter((item: any) => Boolean(item.isFeatured || item.is_featured)).length;
                          const isPending = (c as any).moderationStatus === 'PENDING_APPROVAL';
                          const isRejected = (c as any).moderationStatus === 'REJECTED';
                          if (isRejected) return null;
                          const winMs = (c as any).boost_window_started_at ? new Date((c as any).boost_window_started_at).getTime() : 0;
                          const expired = !winMs || Date.now() - winMs >= 7 * 86_400_000;
                          const usedB = expired ? 0 : Number((c as any).weekly_boosts_used || 0);
                          const leftB = Math.max(0, weeklyBoostQuotaLimit - usedB);
                          return (
                            <>
                              {(isFeat || usedFeat < featuredQuotaLimit) && (
                                <button
                                  type="button"
                                  onClick={async () => {
                                    const nextFeat = !isFeat;
                                    const res = await fetch('/api/movers', {
                                      method: 'PATCH',
                                      credentials: 'include',
                                      headers: { 'Content-Type': 'application/json' },
                                      body: JSON.stringify({ id: c.id, isFeatured: nextFeat }),
                                    });
                                    const data = await res.json().catch(() => null);
                                    if (!res.ok || !data?.success) {
                                      alert(data?.error || 'Could not update Featured status.');
                                      return;
                                    }
                                    updateAndSaveFleet(
                                      commercialFleet.map((item: any) =>
                                        item.id === c.id ? { ...item, isFeatured: nextFeat } : item
                                      )
                                    );
                                    setSaveNotice(
                                      nextFeat
                                        ? isPending
                                          ? '★ Moving vehicle queued as Featured #1 right after approval!'
                                          : '★ Moving vehicle marked as Featured at #1!'
                                        : 'Removed Featured status.'
                                    );
                                    setTimeout(() => setSaveNotice(null), 4000);
                                  }}
                                  className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition cursor-pointer ${
                                    isFeat
                                      ? 'bg-amber-500 hover:bg-amber-600 text-white'
                                      : 'bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-300'
                                  }`}
                                >
                                  {isFeat
                                    ? isPending
                                      ? '★ Queued Featured #1'
                                      : '★ Featured'
                                    : isPending
                                    ? '★ Queue as Featured'
                                    : '★ Make Featured'}
                                </button>
                              )}
                              {!isPending && isFeat && weeklyBoostQuotaLimit > 0 && (
                                <button
                                  type="button"
                                  disabled={leftB <= 0}
                                  onClick={async () => {
                                    const res = await fetch('/api/movers', {
                                      method: 'PATCH',
                                      credentials: 'include',
                                      headers: { 'Content-Type': 'application/json' },
                                      body: JSON.stringify({ id: c.id, boostAction: true }),
                                    });
                                    const data = await res.json().catch(() => null);
                                    if (!res.ok || !data?.success) {
                                      alert(data?.error || 'Could not boost moving vehicle.');
                                      return;
                                    }
                                    updateAndSaveFleet(
                                      commercialFleet.map((item: any) =>
                                        item.id === c.id
                                          ? {
                                              ...item,
                                              weekly_boosts_used: data.weeklyBoostsUsed,
                                              boost_window_started_at: data.mover?.boost_window_started_at || new Date().toISOString(),
                                            }
                                          : item
                                      )
                                    );
                                    setSaveNotice(`🚀 Vehicle boosted to #1! (${data.remainingBoosts}/${data.weeklyBoostQuota} weekly boosts left)`);
                                    setTimeout(() => setSaveNotice(null), 4500);
                                  }}
                                  className="px-2.5 py-1.5 rounded-lg text-xs font-extrabold bg-sky-600 hover:bg-sky-700 text-white transition cursor-pointer disabled:opacity-50"
                                >
                                  🚀 Boost ({leftB}/{weeklyBoostQuotaLimit})
                                </button>
                              )}
                            </>
                          );
                        })()}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteTruck(c.id, c.model)}
                        className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg transition cursor-pointer"
                        title="Delete vehicle"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 5: SHIFTING QUOTES QUEUE */}
          {activeTab === 'quotes' && (
            !hasHomeShifting ? (
              <div className="bg-white rounded-3xl border border-rose-200 p-8 text-center space-y-4 shadow-xs">
                <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto text-xl font-bold">
                  🚫
                </div>
                <h3 className="font-heading font-extrabold text-base sm:text-lg text-slate-900">
                  Service Access Restricted: Home Shifting Quotes
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 max-w-lg mx-auto leading-relaxed">
                  Your provider account ({companyName}) is approved for <strong>Pick & Drop Commuter Routes</strong> only. You do not have permissions to access Home Shifting customer quotes or moving bookings.
                </p>
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => setActiveTab('routes')}
                    className="px-5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white font-bold text-xs transition cursor-pointer"
                  >
                    Go to Your Approved Pick & Drop Workspace
                  </button>
                </div>
              </div>
            ) : (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs space-y-4 text-xs">
              <div>
                <h3 className="font-extrabold text-base text-slate-900">Customer Shifting Quotes & Booking Requests</h3>
                <p className="text-slate-500">
                  Manage incoming customer shifting inquiries, assign trucks and drivers, and send booking confirmations.
                </p>
              </div>

              <div className="space-y-3">
                {quoteRequests.map((q) => (
                  <div key={q.id} className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-200">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-bold text-[#9A3412] bg-white px-2 py-0.5 rounded border border-orange-200">
                            {q.id}
                          </span>
                          <h4 className="font-bold text-sm text-slate-900">{q.shiftingType}</h4>
                        </div>
                        <p className="text-[11px] text-slate-500 mt-1">
                          Client: <strong>{q.customerName}</strong> ({q.customerPhone}) · Date: {q.date}
                        </p>
                      </div>
                      <span className="text-base font-black text-[#9A3412]">PKR {formatPKR(q.quotedAmount)}</span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      <div className="min-w-0">
                        <span className="text-slate-400 text-[10px] font-semibold block">Pickup</span>
                        <span className="font-bold text-slate-800 truncate block">{q.fromAddress}</span>
                      </div>
                      <div className="min-w-0">
                        <span className="text-slate-400 text-[10px] font-semibold block">Destination</span>
                        <span className="font-bold text-slate-800 truncate block">{q.toAddress}</span>
                      </div>
                      <div className="min-w-0">
                        <span className="text-slate-400 text-[10px] font-semibold block">Vehicle & Helpers</span>
                        <span className="font-bold text-slate-800 truncate block">
                          {q.truckRequired} · {q.helpersNeeded} Helpers
                        </span>
                      </div>
                      <div className="min-w-0">
                        <span className="text-slate-400 text-[10px] font-semibold block mb-0.5">Allotted Driver</span>
                        <select
                          value={q.assignedDriver}
                          onChange={(e) => {
                            const newDriver = e.target.value;
                            const updated = quoteRequests.map((item) =>
                              item.id === q.id ? { ...item, assignedDriver: newDriver } : item
                            );
                            updateAndSaveQuotes(updated);
                          }}
                          className="w-full max-w-full p-1.5 bg-white border border-orange-200 rounded-lg text-xs font-bold text-[#9A3412] cursor-pointer truncate outline-none"
                        >
                          <option value="Unassigned">-- Assign Driver Later --</option>
                          {driverTeam.map((d) => (
                            <option key={d.id} value={d.name}>
                              👨‍✈️ {d.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-slate-100">
                      {q.isDbBooking && q.bookingUuid && q.status !== 'CONFIRMED' && q.status !== 'COMPLETED' && (
                        <>
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                const res = await fetch('/api/bookings', {
                                  method: 'PATCH',
                                  credentials: 'include',
                                  headers: { 'Content-Type': 'application/json' },
                                  body: JSON.stringify({
                                    id: q.bookingUuid,
                                    bookingStatus: 'CONFIRMED',
                                    assignedDriverName:
                                      q.assignedDriver && q.assignedDriver !== 'Unassigned'
                                        ? q.assignedDriver
                                        : undefined,
                                  }),
                                });
                                const data = await res.json().catch(() => null);
                                if (!res.ok || !data?.success) {
                                  alert(data?.error || 'Could not confirm booking in database.');
                                  return;
                                }
                                updateAndSaveQuotes(
                                  quoteRequests.map((item) =>
                                    item.id === q.id
                                      ? { ...item, status: 'CONFIRMED', confirmedAt: new Date().toISOString() }
                                      : item
                                  )
                                );
                              } catch {
                                alert('Network error while confirming booking.');
                              }
                            }}
                            className="px-4 py-2 bg-[#C2410C] hover:bg-[#9A3412] text-white rounded-xl font-bold flex items-center gap-1.5 transition cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Confirm Online Booking &amp; Record in Log</span>
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                const res = await fetch('/api/bookings', {
                                  method: 'PATCH',
                                  credentials: 'include',
                                  headers: { 'Content-Type': 'application/json' },
                                  body: JSON.stringify({
                                    id: q.bookingUuid,
                                    bookingStatus: 'DECLINED',
                                  }),
                                });
                                const data = await res.json().catch(() => null);
                                if (!res.ok || !data?.success) {
                                  alert(data?.error || 'Could not decline booking.');
                                  return;
                                }
                                updateAndSaveQuotes(quoteRequests.filter((item) => item.id !== q.id));
                              } catch {
                                alert('Network error while declining booking.');
                              }
                            }}
                            className="px-3.5 py-2 bg-white hover:bg-rose-50 text-rose-700 border border-rose-200 rounded-xl font-bold transition cursor-pointer"
                          >
                            Decline
                          </button>
                        </>
                      )}
                      {q.isDbBooking && q.bookingUuid && q.status === 'CONFIRMED' && (
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              const res = await fetch('/api/bookings', {
                                method: 'PATCH',
                                credentials: 'include',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({
                                  id: q.bookingUuid,
                                  bookingStatus: 'COMPLETED',
                                }),
                              });
                              const data = await res.json().catch(() => null);
                              if (!res.ok || !data?.success) {
                                alert(data?.error || 'Could not mark booking completed.');
                                return;
                              }
                              updateAndSaveQuotes(
                                quoteRequests.map((item) =>
                                  item.id === q.id ? { ...item, status: 'COMPLETED' } : item
                                )
                              );
                            } catch {
                              alert('Network error while completing booking.');
                            }
                          }}
                          className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl font-bold flex items-center gap-1.5 transition cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Mark Completed</span>
                        </button>
                      )}
                      {!q.isDbBooking && q.leadUuid && (
                        <>
                          {q.leadStatus !== 'CONTACTED' && q.leadStatus !== 'CONVERTED' && (
                            <button
                              type="button"
                              onClick={async () => {
                                try {
                                  const res = await fetch('/api/leads', {
                                    method: 'PATCH',
                                    credentials: 'include',
                                    headers: { 'Content-Type': 'application/json' },
                                    body: JSON.stringify({ id: q.leadUuid, status: 'CONTACTED' }),
                                  });
                                  if (res.ok) {
                                    updateAndSaveQuotes(
                                      quoteRequests.map((item) =>
                                        item.id === q.id ? { ...item, leadStatus: 'CONTACTED', status: 'CONTACTED' } : item
                                      )
                                    );
                                  }
                                } catch {}
                              }}
                              className="px-3.5 py-2 bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-200 rounded-xl font-bold transition cursor-pointer"
                            >
                              Mark Contacted
                            </button>
                          )}
                          {q.leadStatus !== 'CONVERTED' && (
                            <button
                              type="button"
                              onClick={async () => {
                                try {
                                  const res = await fetch('/api/leads', {
                                    method: 'PATCH',
                                    credentials: 'include',
                                    headers: { 'Content-Type': 'application/json' },
                                    body: JSON.stringify({ id: q.leadUuid, status: 'CONVERTED' }),
                                  });
                                  if (res.ok) {
                                    updateAndSaveQuotes(
                                      quoteRequests.map((item) =>
                                        item.id === q.id ? { ...item, leadStatus: 'CONVERTED', status: 'CONFIRMED' } : item
                                      )
                                    );
                                  }
                                } catch {}
                              }}
                              className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold flex items-center gap-1.5 transition cursor-pointer"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Mark Converted</span>
                            </button>
                          )}
                        </>
                      )}
                      {(q.status === 'CONFIRMED' || q.status === 'COMPLETED') && (
                        <span className="px-3 py-2 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl font-bold flex items-center gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                          <span>{q.status === 'COMPLETED' ? 'Completed & Saved in Log' : 'Confirmed & Saved in Permanent Log'}</span>
                        </span>
                      )}
                      <a
                        href={`https://wa.me/${q.customerPhone.replace(/[^0-9]/g, '')}?text=As-salamu%20alaykum%20${encodeURIComponent(q.customerName)}!%20Your%20shifting%20booking%20${q.id}%20with%20${encodeURIComponent(companyName)}%20is%20CONFIRMED.%20Designated%20Driver:%20${encodeURIComponent(q.assignedDriver)}%20will%20arrive%20with%20${encodeURIComponent(q.truckRequired)}%20on%20${encodeURIComponent(q.date)}.%20Total:%20PKR%20${formatPKR(q.quotedAmount)}.`}
                        target="_blank"
                        rel="noreferrer"
                        className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold flex items-center gap-1.5 transition cursor-pointer"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>WhatsApp Client ({q.customerPhone})</span>
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            )
          )}

          {/* TAB 6: COMMUTER ROUTES (PICK & DROP EXPANDED DASHBOARD) */}
          {activeTab === 'routes' && (
            !hasPickAndDrop ? (
              <div className="bg-white rounded-3xl border border-rose-200 p-8 text-center space-y-4 shadow-xs">
                <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto text-xl font-bold">
                  🚫
                </div>
                <h3 className="font-heading font-extrabold text-base sm:text-lg text-slate-900">
                  Service Access Restricted: Pick & Drop Commuter Routes
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 max-w-lg mx-auto leading-relaxed">
                  Your provider account ({companyName}) is approved for <strong>Home Shifting Services</strong> only. You do not have permissions to access Commuter Pick & Drop routes or shuttle management.
                </p>
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => setActiveTab('quotes')}
                    className="px-5 py-2.5 rounded-xl bg-[#C2410C] hover:bg-[#9A3412] text-white font-bold text-xs transition cursor-pointer"
                  >
                    Go to Your Approved Home Shifting Workspace
                  </button>
                </div>
              </div>
            ) : (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs space-y-6 text-xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="p-1 rounded-lg bg-violet-100 text-violet-800 font-bold text-sm">🚌</span>
                    <h3 className="font-extrabold text-base text-slate-900">
                      School & Office Pick & Drop Commuter Routes
                    </h3>
                  </div>
                  <p className="text-slate-500 mt-1">
                    Demonstrate your ongoing vehicles, scheduled stops, live vacant seats, and monthly fares so commuters can join your route.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setShowAddRouteModal(true)}
                  className="px-4 py-2.5 bg-violet-600 hover:bg-violet-700 text-white rounded-xl font-bold flex items-center gap-1.5 shadow-sm transition cursor-pointer self-start sm:self-auto shrink-0"
                >
                  <PlusCircle className="w-4 h-4" />
                  <span>+ Add New Commuter Route</span>
                </button>
              </div>

              {/* KPI Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200">
                  <span className="text-[10px] text-slate-400 font-semibold block">Active Routes</span>
                  <span className="text-xl font-black text-slate-900 mt-1 block">{routes.length} Routes</span>
                  <span className="text-[10px] text-violet-700 font-bold mt-0.5 block">{cityBase} Corridor</span>
                </div>
                <div className="p-3.5 bg-violet-50 rounded-2xl border border-violet-200">
                  <span className="text-[10px] text-violet-700 font-semibold block">Available Vacant Seats</span>
                  <span className="text-xl font-black text-violet-900 mt-1 block">
                    {routes.reduce((acc, r) => acc + (r.availableSeats || 0), 0)} Seats
                  </span>
                  <span className="text-[10px] text-violet-700 font-bold mt-0.5 block">Live for Customer Booking</span>
                </div>
                <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200">
                  <span className="text-[10px] text-slate-400 font-semibold block">Occupied / Registered</span>
                  <span className="text-xl font-black text-slate-900 mt-1 block">
                    {routes.reduce((acc, r) => acc + (r.filledSeats || 0), 0)} Passengers
                  </span>
                  <span className="text-[10px] text-slate-500 mt-0.5 block">Monthly Passes Active</span>
                </div>
                <div className="p-3.5 bg-indigo-50 rounded-2xl border border-indigo-200">
                  <span className="text-[10px] text-indigo-700 font-semibold block">Fleet Assigned</span>
                  <span className="text-xl font-black text-indigo-950 mt-1 block">
                    {routes.length} Shuttles
                  </span>
                  <span className="text-[10px] text-indigo-700 font-bold mt-0.5 block">HiAce & Coasters</span>
                </div>
              </div>

              {/* Commuter Routes Cards — Compact Minimal 2-Column Desktop Grid & Native Mobile App Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {routes.map((r) => {
                  const occupancyPct = Math.round(((r.capacity - r.availableSeats) / Math.max(1, r.capacity)) * 100);
                  const rModStatus = (r as any).moderationStatus || 'APPROVED';
                  return (
                    <div
                      key={r.id}
                      className="p-3.5 sm:p-4 bg-white rounded-2xl border border-slate-200 hover:border-violet-300 transition space-y-2.5 shadow-2xs flex flex-col justify-between"
                    >
                      <div className="space-y-2.5">
                        {/* Compact Thumbnail + Route Header */}
                        <div className="flex items-start gap-2.5 pb-2 border-b border-slate-100">
                          {Array.isArray((r as any).images) && (r as any).images.length > 0 && (
                            <div className="relative w-18 h-16 sm:w-20 sm:h-16 rounded-xl overflow-hidden border border-slate-200 bg-slate-100 shrink-0">
                              <img
                                src={(r as any).images[0]}
                                alt={r.title}
                                className="w-full h-full object-cover"
                              />
                              {(r as any).images.length > 1 && (
                                <span className="absolute bottom-1 right-1 px-1 py-0.2 rounded bg-slate-900/75 text-white text-[9px] font-bold">
                                  +{(r as any).images.length - 1}
                                </span>
                              )}
                            </div>
                          )}
                          <div className="flex-1 min-w-0">
                            <div className="flex items-start justify-between gap-1.5">
                              <div className="flex items-center gap-1.5 min-w-0">
                                <span className="font-mono text-[10px] font-bold text-violet-900 bg-violet-50 px-1.5 py-0.5 rounded border border-violet-200 shrink-0">
                                  {r.city}
                                </span>
                                <h4 className="font-extrabold text-xs sm:text-sm text-slate-900 truncate">{r.title}</h4>
                              </div>
                              <span className="text-xs sm:text-sm font-black text-violet-800 whitespace-nowrap shrink-0">
                                {formatPKR(r.monthlySeatRate)}<span className="text-[10px] font-semibold text-slate-500">/mo</span>
                              </span>
                            </div>
                            <p className="text-[10.5px] text-slate-500 mt-0.5 truncate">
                              <strong>{r.category}</strong> · {r.acStatus} · Daily {formatPKR(r.dailySeatRate || 500)}
                            </p>
                            <p className="text-[10.5px] text-violet-700 font-semibold mt-0.5 truncate">
                              🚐 {r.vehicle} · 🕒 {r.timings}
                            </p>
                          </div>
                        </div>

                        {/* Waypoints Strip */}
                        {r.stops && r.stops.length > 0 && (
                          <div className="p-2 bg-violet-50/50 rounded-xl border border-violet-100 flex flex-wrap gap-1">
                            {r.stops.slice(0, 6).map((s: any, idx: number) => (
                              <span
                                key={idx}
                                className="px-1.5 py-0.5 bg-white rounded-lg text-[9.5px] font-semibold text-slate-700 border border-violet-200 flex items-center gap-1"
                              >
                                <span className="text-violet-700 font-bold">{idx + 1}.</span>
                                <span>{s.stop}</span>
                              </span>
                            ))}
                            {r.stops.length > 6 && (
                              <span className="px-1.5 py-0.5 text-[9.5px] font-bold text-violet-700">
                                +{r.stops.length - 6} more
                              </span>
                            )}
                          </div>
                        )}

                        {rModStatus === 'PENDING_APPROVAL' && (
                          <ListingApprovalCountdown createdAt={(r as any).createdAt} compact themeTone="violet" />
                        )}
                        {rModStatus === 'APPROVED' && (
                          <ListingLiveStatusStrip
                            themeTone="violet"
                            subscriptionExpiresAt={(r as any).subscriptionExpiresAt || currentUser?.subscription?.validUntil || null}
                            isPaused={r.status !== 'ACTIVE'}
                            compact
                          />
                        )}
                        {rModStatus === 'REJECTED' && (
                          <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-[11px] text-rose-900 space-y-0.5">
                            <div>
                              <strong>Rejected:</strong> {(r as any).moderationNote || 'Please update route details and re-submit.'}
                            </div>
                            <p className="text-[10px] text-rose-700 font-medium">
                              Edit stops, timings, or photos and save to re-submit to Admin for approval.
                            </p>
                          </div>
                        )}
                      </div>

                      {/* LIVE SEATS OCCUPANCY CONTROLLER */}
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
                        {/* Stepper */}
                        <div className="flex items-center gap-3">
                          <span className="text-[11px] font-bold text-slate-700">Live Vacant Space:</span>
                          <div className="flex items-center gap-1.5 bg-white border border-slate-300 rounded-xl p-1 shadow-2xs">
                            <button
                              type="button"
                              onClick={() => handleAdjustSeats(r.id, -1)}
                              disabled={r.availableSeats <= 0}
                              className="w-7 h-7 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-black text-sm flex items-center justify-center disabled:opacity-40 transition cursor-pointer"
                              title="Decrease available seats (passenger boarded)"
                            >
                              -
                            </button>
                            <span className="px-3 font-mono font-black text-xs text-slate-900">
                              {r.availableSeats} of {r.capacity} Available
                            </span>
                            <button
                              type="button"
                              onClick={() => handleAdjustSeats(r.id, 1)}
                              disabled={r.availableSeats >= r.capacity}
                              className="w-7 h-7 rounded-lg bg-violet-600 hover:bg-violet-700 text-white font-black text-sm flex items-center justify-center disabled:opacity-40 transition cursor-pointer"
                              title="Increase available seats (seat vacated)"
                            >
                              +
                            </button>
                          </div>
                          <span className="text-[10px] text-slate-400">({occupancyPct}% Full)</span>
                        </div>

                        {/* Actions: Edit, Pause, Featured, Delete — Responsive Flex-Wrap (Zero Mobile Overflow) */}
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleOpenEditRoute(r)}
                            className="px-3 py-1.5 rounded-xl border border-violet-600 bg-violet-50 hover:bg-violet-100 font-bold text-violet-800 text-xs transition flex items-center gap-1.5 cursor-pointer shadow-2xs"
                          >
                            <Edit3 className="w-3.5 h-3.5 text-violet-700" />
                            <span>Edit Route</span>
                          </button>
                          {(r as any).moderationStatus === 'REJECTED' ? (
                            <button
                              type="button"
                              onClick={() => handleOpenEditRoute(r)}
                              className="px-3 py-1.5 rounded-xl bg-violet-600 hover:bg-violet-700 font-extrabold text-white text-xs transition flex items-center gap-1.5 cursor-pointer shadow-xs"
                              title="Edit & re-submit this shuttle route for Admin approval"
                            >
                              <RefreshCw className="w-3.5 h-3.5 shrink-0" />
                              <span>Re-submit for Approval</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={(r as any).moderationStatus === 'PENDING_APPROVAL'}
                              onClick={async () => {
                                const nextActive = r.status !== 'ACTIVE';
                                const nextStatus = nextActive ? 'ACTIVE' : 'PAUSED';
                                updateAndSaveRoutes(
                                  routes.map((item) => (item.id === r.id ? { ...item, status: nextStatus } : item))
                                );
                                if (/^[0-9a-f-]{36}$/i.test(String(r.id))) {
                                  await fetch('/api/shuttles', {
                                    method: 'PATCH',
                                    credentials: 'include',
                                    headers: { 'Content-Type': 'application/json' },
                                    body: JSON.stringify({ id: r.id, isActive: nextActive }),
                                  }).catch(() => {});
                                }
                              }}
                              className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 font-bold text-slate-700 text-xs transition cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                            >
                              {(r as any).moderationStatus === 'PENDING_APPROVAL'
                                ? '⏳ In Review'
                                : r.status === 'ACTIVE'
                                ? 'Pause Route'
                                : 'Make Active'}
                            </button>
                          )}
                          {(() => {
                            if (featuredQuotaLimit <= 0) return null;
                            const isFeat = Boolean((r as any).isFeatured || (r as any).is_featured);
                            const usedFeat =
                              routes.filter((item: any) => Boolean(item.isFeatured || item.is_featured)).length +
                              commercialFleet.filter((item: any) => Boolean(item.isFeatured || item.is_featured)).length;
                            const isPending = (r as any).moderationStatus === 'PENDING_APPROVAL' || r.status === 'PENDING_APPROVAL';
                            if (r.status !== 'ACTIVE' && !isPending) return null;
                            const winMs = (r as any).boost_window_started_at ? new Date((r as any).boost_window_started_at).getTime() : 0;
                            const expired = !winMs || Date.now() - winMs >= 7 * 86_400_000;
                            const usedB = expired ? 0 : Number((r as any).weekly_boosts_used || 0);
                            const leftB = Math.max(0, weeklyBoostQuotaLimit - usedB);
                            return (
                              <>
                                {(isFeat || usedFeat < featuredQuotaLimit) && (
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      const nextFeat = !isFeat;
                                      const res = await fetch('/api/shuttles', {
                                        method: 'PATCH',
                                        credentials: 'include',
                                        headers: { 'Content-Type': 'application/json' },
                                        body: JSON.stringify({ id: r.id, isFeatured: nextFeat }),
                                      });
                                      const data = await res.json().catch(() => null);
                                      if (!res.ok || !data?.success) {
                                        alert(data?.error || 'Could not update Featured status.');
                                        return;
                                      }
                                      setRoutes(routes.map((item: any) => (item.id === r.id ? { ...item, isFeatured: nextFeat } : item)));
                                    }}
                                    className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition cursor-pointer ${
                                      isFeat
                                        ? 'bg-amber-500 hover:bg-amber-600 text-white'
                                        : 'bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-300'
                                    }`}
                                  >
                                    {isFeat
                                      ? isPending
                                        ? '★ Queued Featured #1'
                                        : '★ Featured'
                                      : isPending
                                      ? '★ Queue as Featured'
                                      : '★ Make Featured'}
                                  </button>
                                )}
                                {!isPending && isFeat && weeklyBoostQuotaLimit > 0 && (
                                  <button
                                    type="button"
                                    disabled={leftB <= 0}
                                    onClick={async () => {
                                      const res = await fetch('/api/shuttles', {
                                        method: 'PATCH',
                                        credentials: 'include',
                                        headers: { 'Content-Type': 'application/json' },
                                        body: JSON.stringify({ id: r.id, boostAction: true }),
                                      });
                                      const data = await res.json().catch(() => null);
                                      if (!res.ok || !data?.success) {
                                        alert(data?.error || 'Could not boost shuttle route.');
                                        return;
                                      }
                                      setRoutes(
                                        routes.map((item: any) =>
                                          item.id === r.id
                                            ? {
                                                ...item,
                                                weekly_boosts_used: data.weeklyBoostsUsed,
                                                boost_window_started_at: data.shuttle?.boost_window_started_at || new Date().toISOString(),
                                              }
                                            : item
                                        )
                                      );
                                      alert(`🚀 Shuttle route boosted to #1! (${data.remainingBoosts}/${data.weeklyBoostQuota} weekly boosts left)`);
                                    }}
                                    className="px-3 py-1.5 rounded-xl text-xs font-extrabold bg-sky-600 hover:bg-sky-700 text-white transition cursor-pointer disabled:opacity-50"
                                  >
                                    🚀 Boost ({leftB}/{weeklyBoostQuotaLimit})
                                  </button>
                                )}
                              </>
                            );
                          })()}
                          <button
                            type="button"
                            onClick={async () => {
                              if (confirm(`Delete commuter route "${r.title}"?`)) {
                                if (/^[0-9a-f-]{36}$/i.test(String(r.id))) {
                                  await fetch(`/api/shuttles?id=${encodeURIComponent(r.id)}`, {
                                    method: 'DELETE',
                                    credentials: 'include',
                                  }).catch(() => {});
                                }
                                updateAndSaveRoutes(routes.filter((item) => item.id !== r.id));
                              }
                            }}
                            className="p-2 text-rose-500 hover:bg-rose-50 rounded-xl transition cursor-pointer"
                            title="Delete route"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
            )
          )}

          {/* TAB: CUSTOMER CHATS (INBOX & INQUIRIES) */}
          {activeTab === 'chats' && (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden flex flex-col">
              {/* Tab Header */}
              <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white">
                <div>
                  <div className="flex items-center gap-2">
                    <div
                      className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                        isShuttleMode
                          ? 'bg-violet-50 text-violet-700'
                          : 'bg-orange-50 text-[#C2410C]'
                      }`}
                    >
                      <MessageSquare className="w-4 h-4" />
                    </div>
                    <h3 className="font-extrabold text-base text-slate-900">
                      Customer Inquiries & Live In-App Chats
                    </h3>
                    <span
                      className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                        isShuttleMode
                          ? 'bg-violet-100 text-violet-900'
                          : 'bg-orange-100 text-orange-900'
                      }`}
                    >
                      {providerConversations.length} Active Threads
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    {isShuttleMode
                      ? 'Real-time messaging with commuters inquiring about monthly seat passes, stops, or shuttle timings.'
                      : 'Real-time messaging with customers inquiring about home shifting quotes, truck sizes, or cargo delivery.'}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <Link
                    href="/inbox"
                    className="h-9 px-3.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 flex items-center gap-1.5 transition shadow-2xs"
                  >
                    <ExternalLink className="w-3.5 h-3.5 text-slate-500" />
                    <span>Open Full Screen Inbox</span>
                  </Link>
                </div>
              </div>

              <div className="p-4 border-b border-slate-200 bg-slate-50/70">
                <ListerAutoReplyPanel listerId={currentUser?.id} themeTone={isShuttleMode ? 'violet' : 'orange'} compact />
              </div>

              {/* Online Seat Pass & Service Booking Requests Queue (Confirm directly to DB & Permanent Log) */}
              {quoteRequests.some((q) => q.isDbBooking) && (
                <div className="p-4 border-b border-slate-200 bg-white space-y-2.5">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="text-xs font-extrabold text-slate-900">
                      Online Booking Applications ({quoteRequests.filter((q) => q.isDbBooking).length})
                    </span>
                    <span className="text-[11px] text-slate-500">
                      Confirming automatically records booking details &amp; timestamp in your permanent Sales Log
                    </span>
                  </div>
                  <div className="space-y-2">
                    {quoteRequests
                      .filter((q) => q.isDbBooking)
                      .map((q) => (
                        <div
                          key={q.id}
                          className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs"
                        >
                          <div className="min-w-0 space-y-0.5">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-700">
                                {q.id}
                              </span>
                              <span className="font-bold text-slate-900">{q.customerName}</span>
                              <span className="font-mono text-slate-600">({q.customerPhone})</span>
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                  q.status === 'CONFIRMED'
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : 'bg-amber-100 text-amber-800'
                                }`}
                              >
                                {q.status === 'CONFIRMED' ? 'CONFIRMED · IN LOG' : 'PENDING CONFIRMATION'}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-600 truncate">
                              {q.truckRequired} · {q.fromAddress} → {q.toAddress} · Date: {q.date} · PKR {formatPKR(q.quotedAmount)}
                            </p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0 flex-wrap">
                            {q.status !== 'CONFIRMED' && q.status !== 'COMPLETED' && q.bookingUuid && (
                              <>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    try {
                                      const res = await fetch('/api/bookings', {
                                        method: 'PATCH',
                                        credentials: 'include',
                                        headers: { 'Content-Type': 'application/json' },
                                        body: JSON.stringify({
                                          id: q.bookingUuid,
                                          bookingStatus: 'CONFIRMED',
                                        }),
                                      });
                                      const data = await res.json().catch(() => null);
                                      if (!res.ok || !data?.success) {
                                        alert(data?.error || 'Could not confirm booking.');
                                        return;
                                      }
                                      updateAndSaveQuotes(
                                        quoteRequests.map((item) =>
                                          item.id === q.id
                                            ? { ...item, status: 'CONFIRMED', confirmedAt: new Date().toISOString() }
                                            : item
                                        )
                                      );
                                    } catch {
                                      alert('Network error while confirming booking.');
                                    }
                                  }}
                                  className={`h-8 px-3 rounded-lg text-white font-bold text-xs inline-flex items-center gap-1 cursor-pointer ${
                                    isShuttleMode ? 'bg-violet-600 hover:bg-violet-700' : 'bg-[#C2410C] hover:bg-[#9A3412]'
                                  }`}
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  <span>Confirm &amp; Log</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    try {
                                      const res = await fetch('/api/bookings', {
                                        method: 'PATCH',
                                        credentials: 'include',
                                        headers: { 'Content-Type': 'application/json' },
                                        body: JSON.stringify({
                                          id: q.bookingUuid,
                                          bookingStatus: 'DECLINED',
                                        }),
                                      });
                                      const data = await res.json().catch(() => null);
                                      if (!res.ok || !data?.success) {
                                        alert(data?.error || 'Could not decline booking.');
                                        return;
                                      }
                                      updateAndSaveQuotes(quoteRequests.filter((item) => item.id !== q.id));
                                    } catch {
                                      alert('Network error while declining booking.');
                                    }
                                  }}
                                  className="h-8 px-2.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-xs inline-flex items-center cursor-pointer"
                                >
                                  Decline
                                </button>
                              </>
                            )}
                            {q.status === 'CONFIRMED' && q.bookingUuid && (
                              <button
                                type="button"
                                onClick={async () => {
                                  try {
                                    const res = await fetch('/api/bookings', {
                                      method: 'PATCH',
                                      credentials: 'include',
                                      headers: { 'Content-Type': 'application/json' },
                                      body: JSON.stringify({
                                        id: q.bookingUuid,
                                        bookingStatus: 'COMPLETED',
                                      }),
                                    });
                                    const data = await res.json().catch(() => null);
                                    if (!res.ok || !data?.success) {
                                      alert(data?.error || 'Could not complete booking.');
                                      return;
                                    }
                                    updateAndSaveQuotes(
                                      quoteRequests.map((item) =>
                                        item.id === q.id ? { ...item, status: 'COMPLETED' } : item
                                      )
                                    );
                                  } catch {
                                    alert('Network error while completing booking.');
                                  }
                                }}
                                className="h-8 px-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs inline-flex items-center gap-1 cursor-pointer"
                              >
                                <CheckCircle2 className="w-3 h-3" />
                                <span>Mark Completed</span>
                              </button>
                            )}
                            <a
                              href={`tel:${q.customerPhone}`}
                              className="h-8 px-2.5 rounded-lg border border-slate-200 bg-white text-slate-700 font-bold text-xs inline-flex items-center"
                            >
                              Call
                            </a>
                          </div>
                        </div>
                      ))}
                  </div>
                </div>
              )}

              {/* Chat Workspace: Threads Sidebar + Active Chat Stream */}
              <div className="flex flex-col md:flex-row h-[580px] bg-slate-50/50">
                {/* Conversation Threads Sidebar */}
                <div
                  className={`w-full md:w-72 lg:w-80 border-r border-slate-200 flex flex-col bg-white ${
                    providerChatMobileView === 'CONV' ? 'hidden md:flex' : 'flex'
                  }`}
                >
                  <div className="p-3 border-b border-slate-100 bg-slate-50/70 flex items-center justify-between text-xs font-bold text-slate-600">
                    <span>Recent Customer Inquiries</span>
                    <span className="text-[10px] font-mono text-slate-400">TTL: 7 Days</span>
                  </div>

                  <div className="flex-1 overflow-y-auto divide-y divide-slate-100 no-scrollbar">
                    {providerConversations.length > 0 ? (
                      providerConversations.map((c) => {
                        const selected = c.id === activeProviderChatId;
                        const partnerId = currentUser
                          ? c.participantIds.find((id) => id !== currentUser.id) || ''
                          : '';
                        const partnerName = c.participantNames[partnerId] || 'Customer Booker';
                        const unread = (currentUser && c.unreadCountFor?.[currentUser.id]) || 0;

                        return (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => {
                              setActiveProviderChatId(c.id);
                              setProviderChatMobileView('CONV');
                            }}
                            className={`w-full p-3.5 text-left flex items-start gap-2.5 transition cursor-pointer ${
                              selected
                                ? isShuttleMode
                                  ? 'bg-violet-50/70 border-l-4 border-l-violet-600'
                                  : 'bg-orange-50/60 border-l-4 border-l-[#C2410C]'
                                : 'hover:bg-slate-50'
                            }`}
                          >
                            <div
                              className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-xs shrink-0 ${
                                isShuttleMode
                                  ? 'bg-violet-100 text-violet-900'
                                  : 'bg-orange-100 text-orange-900'
                              }`}
                            >
                              {partnerName.slice(0, 2).toUpperCase()}
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center justify-between gap-1">
                                <span className="font-bold text-xs text-slate-900 truncate">
                                  {partnerName}
                                </span>
                                <span className="text-[10px] text-slate-400 shrink-0">
                                  {formatMessageTime(c.lastMessageTimestamp)}
                                </span>
                              </div>
                              <p className="text-[11px] text-slate-600 font-medium truncate mt-0.5">
                                {c.about}
                              </p>
                              <p className="text-[11px] text-slate-400 truncate mt-0.5">
                                {c.lastMessageText}
                              </p>
                            </div>
                            {unread > 0 && (
                              <span
                                className={`w-5 h-5 rounded-full text-white text-[10px] font-bold flex items-center justify-center shrink-0 ${
                                  isShuttleMode ? 'bg-violet-600' : 'bg-[#C2410C]'
                                }`}
                              >
                                {unread}
                              </span>
                            )}
                          </button>
                        );
                      })
                    ) : (
                      <div className="p-8 text-center text-xs text-slate-400 space-y-2">
                        <MessageSquare className="w-8 h-8 text-slate-300 mx-auto" />
                        <p>No customer chats yet.</p>
                      </div>
                    )}
                  </div>
                </div>

                {/* Active Conversation Pane */}
                <div
                  className={`flex-1 flex flex-col min-w-0 bg-[#FAFBFC] ${
                    providerChatMobileView === 'LIST' ? 'hidden md:flex' : 'flex'
                  }`}
                >
                  {activeProviderConv ? (
                    <>
                      {/* Active Conversation Top Bar */}
                      <div className="p-3.5 bg-white border-b border-slate-200 flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-2.5">
                          <button
                            type="button"
                            onClick={() => setProviderChatMobileView('LIST')}
                            className="md:hidden p-1.5 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer"
                          >
                            <ArrowRight className="w-4 h-4 rotate-180" />
                          </button>
                          <div
                            className={`w-9 h-9 rounded-full flex items-center justify-center font-bold text-xs shrink-0 ${
                              isShuttleMode
                                ? 'bg-violet-100 text-violet-900'
                                : 'bg-orange-100 text-orange-900'
                            }`}
                          >
                            {activeCustomerName.slice(0, 2).toUpperCase()}
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <h4 className="font-bold text-sm text-slate-900">{activeCustomerName}</h4>
                              <span className="px-1.5 py-0.2 rounded text-[10px] font-bold bg-slate-100 text-slate-600">
                                Customer
                              </span>
                              {activeProviderConv.bookingRef && (
                                <span
                                  className={`font-mono text-[10px] font-bold px-1.5 py-0.2 rounded border ${
                                    isShuttleMode
                                      ? 'bg-violet-50 text-violet-900 border-violet-200'
                                      : 'bg-orange-50 text-orange-900 border border-orange-200'
                                  }`}
                                >
                                  {activeProviderConv.bookingRef}
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-slate-500 truncate max-w-xs">
                              {activeProviderConv.about} {activeProviderConv.dates ? `· ${activeProviderConv.dates}` : ''}
                            </p>
                          </div>
                        </div>

                        {/* Customer Direct Contact Actions */}
                        <div className="flex items-center gap-2">
                          <a
                            href={`tel:${activeCustomerPhone}`}
                            className="h-8 px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-xs font-bold flex items-center gap-1 transition"
                            title={`Call Customer (${activeCustomerPhone})`}
                          >
                            <Phone
                              className={`w-3 h-3 ${
                                isShuttleMode ? 'text-violet-600' : 'text-[#C2410C]'
                              }`}
                            />
                            <span className="hidden sm:inline">Call Customer</span>
                          </a>

                          <a
                            href={activeCustomerWhatsAppUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="h-8 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1 transition shadow-2xs"
                            title={`WhatsApp Customer (${activeCustomerPhone})`}
                          >
                            <MessageSquare className="w-3 h-3" />
                            <span>Direct WhatsApp</span>
                          </a>
                        </div>
                      </div>

                      {/* Messages Stream */}
                      <div className="flex-1 overflow-y-auto p-4 space-y-3">
                        {providerChatMessages.map((m) => {
                          const isMe = currentUser ? m.senderId === currentUser.id : m.senderRole === 'PROVIDER';
                          return (
                            <div
                              key={m.id}
                              className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}
                            >
                              <div
                                className={`max-w-[85%] sm:max-w-[75%] p-3 rounded-2xl text-xs leading-relaxed ${
                                  isMe
                                    ? isShuttleMode
                                      ? 'bg-violet-700 text-white rounded-br-xs shadow-xs'
                                      : 'bg-[#7C2D12] text-white rounded-br-xs shadow-xs'
                                    : 'bg-white border border-slate-200 text-slate-900 rounded-bl-xs shadow-2xs'
                                }`}
                              >
                                <p className="whitespace-pre-wrap">{m.text}</p>
                              </div>
                              <span className="text-[10px] text-slate-400 px-1 mt-0.5">
                                {m.timeStr}
                              </span>
                            </div>
                          );
                        })}
                      </div>

                      {/* Reply Input Bar */}
                      <div className="p-3 bg-white border-t border-slate-200 flex items-center gap-2">
                        <input
                          type="text"
                          value={providerChatInput}
                          onChange={(e) => setProviderChatInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleSendProviderMessage();
                            }
                          }}
                          placeholder={`Reply to ${activeCustomerName} as ${companyName}...`}
                          className={`flex-1 h-10 px-3.5 border border-slate-300 rounded-xl font-sans text-xs text-slate-900 outline-none ${
                            isShuttleMode ? 'focus:border-violet-600' : 'focus:border-orange-600'
                          }`}
                        />
                        <button
                          type="button"
                          onClick={handleSendProviderMessage}
                          className={`h-10 px-4 rounded-xl text-white font-bold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer ${
                            isShuttleMode
                              ? 'bg-violet-600 hover:bg-violet-700'
                              : 'bg-[#C2410C] hover:bg-[#9A3412]'
                          }`}
                        >
                          <Send className="w-3.5 h-3.5" />
                          <span>Send</span>
                        </button>
                      </div>
                    </>
                  ) : (
                    <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-slate-400 space-y-2">
                      <MessageSquare className="w-10 h-10 text-slate-300" />
                      <p className="text-xs font-semibold">Select an inquiry to view messages.</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 6B: SERVICE SALES LOG & CUSTOMER FINDER */}
          {activeTab === 'ledger' && (
            <PartnerRentalLedgerHub
              serviceCategory={isShuttleMode ? 'PICK_AND_DROP' : 'HOME_SHIFTING'}
              themeTone={isShuttleMode ? 'violet' : 'orange'}
              itemLabel={isShuttleMode ? 'Shuttle Van / Route' : 'Moving Truck / Job'}
              listings={
                isShuttleMode
                  ? routes.map((r: any) => ({
                      id: String(r.id),
                      title: r.title,
                      regNumber: r.vehicle || '',
                      ratePkr: Number(r.monthlySeatRate || 0),
                      dailyRatePkr: Number(r.dailySeatRate || 0),
                      originCity: r.stops?.[0]?.stop || r.stops?.[0]?.stopName || r.city || '',
                      destinationCity:
                        Array.isArray(r.stops) && r.stops.length > 1
                          ? r.stops[r.stops.length - 1]?.stop || r.stops[r.stops.length - 1]?.stopName || ''
                          : '',
                    }))
                  : commercialFleet
                      .filter((v: any) => v.type !== 'PASSENGER_SHUTTLE')
                      .map((v: any) => ({
                        id: String(v.id),
                        title: v.model,
                        regNumber: v.reg || '',
                        ratePkr: Number(v.baseFare || 0),
                        originCity: v.baseCity || cityBase || '',
                      }))
              }
            />
          )}

          {/* TAB 7: BILLING & SUBSCRIPTION */}
          {activeTab === 'subscription' && (
            <BillingHistoryManager
              role={isShuttleMode ? 'PICK_AND_DROP' : 'SHIFTING'}
              roleTitle={
                isShuttleMode
                  ? 'Pick & Drop Shuttle Operator'
                  : 'Movers & Goods Shifting Partner'
              }
              businessName={companyName}
              initialPlanName={
                isShuttleMode
                  ? 'Pick & Drop Shuttle Pass'
                  : 'Home Shifting & Cargo Pass'
              }
            />
          )}

          {activeTab === 'settings' && (
            <PartnerAccountHub
              partnerId={currentUser?.id}
              themeTone={isShuttleMode ? 'violet' : 'orange'}
            />
          )}

          <InAppUserGuide
            role={isShuttleMode ? 'PICK_AND_DROP' : 'SHIFTING'}
            themeTone={isShuttleMode ? 'violet' : 'orange'}
          />
        </main>
      </div>

      {/* MODAL: ADD DRIVER TO COMPANY ROSTER */}
      {showAddDriverModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="rido-app-sheet bg-white rounded-t-3xl sm:rounded-3xl sm:max-w-md w-full shadow-2xl border border-slate-200 max-h-[90dvh] sm:max-h-[88vh] flex flex-col overflow-hidden text-xs">
            <div className="w-10 h-1.5 rounded-full bg-slate-200 mx-auto mt-2.5 sm:hidden shrink-0" />
            <div className="px-5 py-4 flex items-center justify-between border-b border-slate-100 shrink-0 bg-white">
              <h3 className="font-black text-base text-slate-900">Add Driver to Company Fleet</h3>
              <button
                type="button"
                onClick={() => setShowAddDriverModal(false)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center cursor-pointer shrink-0"
              >
                ✕
              </button>
            </div>

            <form
              onSubmit={handleAddDriverSubmit}
              className={`p-5 overflow-y-auto flex-1 space-y-3 ${
                isShuttleMode ? 'rido-scroll-violet' : 'rido-scroll-orange'
              }`}
            >
              <div>
                <label className="font-bold text-slate-700 block mb-1">Driver Full Name *</label>
                <input
                  type="text"
                  value={newDriverName}
                  onChange={(e) => setNewDriverName(e.target.value)}
                  placeholder="e.g. Muhammad Asif"
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl"
                  required
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Direct Contact / Phone *</label>
                <input
                  type="tel"
                  value={newDriverPhone}
                  onChange={(e) => setNewDriverPhone(e.target.value)}
                  placeholder="+92 300 1234567"
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono"
                  required
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">National ID (CNIC / Passport)</label>
                <input
                  type="text"
                  value={newDriverCnic}
                  onChange={(e) => setNewDriverCnic(e.target.value)}
                  placeholder="35201-1234567-1"
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">License Category</label>
                  <select
                    value={newDriverLicense}
                    onChange={(e: any) => setNewDriverLicense(e.target.value)}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-medium"
                  >
                    <option value="HTV">HTV (Heavy Transport)</option>
                    <option value="PSV">PSV (Passenger Public)</option>
                    <option value="LTV">LTV (Light Transport)</option>
                  </select>
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">
                    {isShuttleMode ? 'Assign Shuttle' : 'Assign Vehicle'}
                  </label>
                  <select
                    value={newDriverAssignTruck}
                    onChange={(e) => setNewDriverAssignTruck(e.target.value)}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-medium"
                  >
                    <option value="Unassigned">Unassigned / Pool</option>
                    {commercialFleet.map((f) => (
                      <option key={f.id} value={`${f.model} (${f.reg})`}>
                        {f.model} ({f.reg})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAddDriverModal(false)}
                  className="px-4 py-2 border border-slate-200 bg-white rounded-xl font-bold text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className={`px-5 py-2 text-white font-bold rounded-xl cursor-pointer transition ${
                    isShuttleMode
                      ? 'bg-violet-600 hover:bg-violet-700'
                      : 'bg-[#C2410C] hover:bg-[#9A3412]'
                  }`}
                >
                  Add & Allot Driver
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: ADD COMMUTER PICK & DROP ROUTE */}
      {showAddRouteModal && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-950/60 backdrop-blur-xs"
          onClick={() => setShowAddRouteModal(false)}
        >
          <div
            className="rido-app-sheet bg-white rounded-t-3xl sm:rounded-3xl sm:max-w-lg w-full shadow-2xl border border-slate-200 max-h-[92dvh] sm:max-h-[88vh] flex flex-col overflow-hidden text-xs"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1.5 rounded-full bg-slate-200 mx-auto mt-2.5 sm:hidden shrink-0" />
            <div className="px-5 py-4 flex items-center justify-between border-b border-slate-100 shrink-0 bg-white">
              <div>
                <h3 className="font-black text-base text-slate-900">+ Add Pick &amp; Drop Commuter Route</h3>
                <p className="text-[11px] text-slate-500">
                  Publish a new school, college, or corporate route with stops &amp; live seats.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddRouteModal(false)}
                className="w-9 h-9 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center hover:bg-slate-200 cursor-pointer shrink-0"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleAddRouteSubmit} className="p-5 overflow-y-auto flex-1 space-y-3 rido-scroll-violet">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Route Title / Main Path *</label>
                <input
                  type="text"
                  required
                  value={newRouteTitle}
                  onChange={(e) => setNewRouteTitle(e.target.value)}
                  placeholder="e.g. Rawalpindi Saddar to Islamabad Blue Area / F-8"
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Operating City</label>
                  <select
                    value={newRouteCity}
                    onChange={(e) => setNewRouteCity(e.target.value)}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                  >
                    {availableCoverageCities.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Target Commute Audience</label>
                  <select
                    value={newRouteCategory}
                    onChange={(e) => setNewRouteCategory(e.target.value)}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                  >
                    <option value="Office Staff & Corporate">🏢 Office Staff & Corporate</option>
                    <option value="School / College Students">🎒 School & College Students</option>
                    <option value="University Campus Commute">🎓 University Students (NUST/FAST/LUMS)</option>
                    <option value="Women Only & Families">👩‍💼 Women Only & Working Women</option>
                  </select>
                </div>
              </div>

              {/* Stops & Timings */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-bold text-slate-700 block">
                    Scheduled Waypoints & In-Between Stops *
                  </label>
                  <span className="text-[11px] font-bold text-violet-700 bg-violet-50 border border-violet-200 px-2 py-0.5 rounded-md">
                    Sub-route matching active
                  </span>
                </div>
                <div className="flex items-center gap-1.5 mb-2">
                  <input
                    type="text"
                    value={quickStopTagInput}
                    onChange={(e) => setQuickStopTagInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ',') {
                        e.preventDefault();
                        const val = quickStopTagInput.replace(/,/g, '').trim();
                        if (val) {
                          const sep = newRouteStopsText.trim() ? ' ➔ ' : '';
                          setNewRouteStopsText((prev) => `${prev.trim()}${sep}${val}`);
                          setQuickStopTagInput('');
                        }
                      }
                    }}
                    placeholder="Type any stop / block / sector & press Enter or + Add Stop..."
                    className="flex-1 p-2 bg-white border border-violet-300 focus:border-violet-600 rounded-xl font-bold text-xs outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const val = quickStopTagInput.trim();
                      if (!val) return;
                      const sep = newRouteStopsText.trim() ? ' ➔ ' : '';
                      setNewRouteStopsText((prev) => `${prev.trim()}${sep}${val}`);
                      setQuickStopTagInput('');
                    }}
                    className="px-3 py-2 bg-violet-600 hover:bg-violet-700 text-white rounded-xl font-extrabold text-xs cursor-pointer shrink-0"
                  >
                    + Add Stop
                  </button>
                </div>
                <textarea
                  rows={2}
                  value={newRouteStopsText}
                  onChange={(e) => setNewRouteStopsText(e.target.value)}
                  placeholder="e.g. Area 1 (07:15) ➔ Area 2 (07:30) ➔ Area 3 (07:45) ➔ Area 4 (08:15)"
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 focus:border-violet-600 outline-none rounded-xl font-medium text-xs sm:text-sm"
                />
                
                {/* Quick Area Chips for Selected City */}
                <div className="mt-2 flex flex-col gap-1.5 p-2.5 bg-violet-50/70 border border-violet-200/80 rounded-xl">
                  <span className="text-[10px] font-extrabold text-violet-900 flex items-center gap-1">
                    <MapPin className="w-3 h-3 text-violet-700" />
                    <span>Quick-add major areas in {newRouteCity} (Click to append):</span>
                  </span>
                  <div className="flex flex-wrap gap-1">
                    {(CITY_COMMUTE_AREAS[newRouteCity] || CITY_COMMUTE_AREAS['Karachi'] || []).slice(0, 10).map((area) => (
                      <button
                        key={area}
                        type="button"
                        onClick={() => {
                          const separator = newRouteStopsText.trim() ? ' ➔ ' : '';
                          setNewRouteStopsText((prev) => `${prev.trim()}${separator}${area}`);
                        }}
                        className="px-2 py-0.5 rounded-md bg-white border border-violet-200 text-[10px] font-bold text-violet-800 hover:bg-violet-600 hover:text-white transition cursor-pointer"
                      >
                        + {area}
                      </button>
                    ))}
                  </div>
                  <span className="text-[10px] text-slate-500 block leading-tight">
                    💡 <strong>How sub-route matching works:</strong> If you add 8 stops between your origin and destination, passengers searching between <em>any two stops along the corridor</em> (e.g. Stop 2 to Stop 5) will be matched to your van!
                  </span>
                </div>
              </div>

              {/* Timings */}
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Morning Pickup Time</label>
                  <input
                    type="text"
                    value={newRouteMorningTime}
                    onChange={(e) => setNewRouteMorningTime(e.target.value)}
                    placeholder="07:15 AM"
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold font-mono"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Evening Return Time</label>
                  <input
                    type="text"
                    value={newRouteEveningTime}
                    onChange={(e) => setNewRouteEveningTime(e.target.value)}
                    placeholder="05:30 PM"
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold font-mono"
                  />
                </div>
              </div>

              {/* Vehicle & Driver */}
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Assign Shuttle Vehicle</label>
                  <select
                    value={newRouteVehicle}
                    onChange={(e) => setNewRouteVehicle(e.target.value)}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                  >
                    {commercialFleet.map((f) => (
                      <option key={f.id} value={`${f.model} (${f.reg})`}>
                        {f.model} ({f.reg})
                      </option>
                    ))}
                    <option value="Toyota HiAce Grand Cabin (14 Seats)">Toyota HiAce Grand Cabin (14 Seats)</option>
                    <option value="Toyota Coaster Executive (22 Seats)">Toyota Coaster Executive (22 Seats)</option>
                    <option value="Suzuki APV GLX (7 Seats)">Suzuki APV GLX (7 Seats)</option>
                    <option value="Suzuki Bolan Carry Van (7 Seats)">Suzuki Bolan Carry Van (7 Seats)</option>
                  </select>
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Assign Captain</label>
                  <select
                    value={newRouteDriver}
                    onChange={(e) => setNewRouteDriver(e.target.value)}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                  >
                    {driverTeam.map((d) => (
                      <option key={d.id} value={d.name}>
                        👨‍✈️ {d.name} ({d.licenseCategory})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Capacity & Live Available Seats */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Total Capacity</label>
                  <input
                    type="number"
                    value={newRouteCapacity}
                    onChange={(e) => setNewRouteCapacity(Number(e.target.value))}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Available Seats</label>
                  <input
                    type="number"
                    value={newRouteAvailableSeats}
                    onChange={(e) => setNewRouteAvailableSeats(Number(e.target.value))}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl font-mono font-bold text-violet-800"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Monthly Fare (PKR)</label>
                  <input
                    type="number"
                    value={newRouteMonthlyRate}
                    onChange={(e) => setNewRouteMonthlyRate(Number(e.target.value))}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Daily Rate (PKR)</label>
                  <input
                    type="number"
                    value={newRouteDailyRate}
                    onChange={(e) => setNewRouteDailyRate(Number(e.target.value))}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl font-mono"
                  />
                </div>
              </div>

              {/* Mandatory 1–5 Shuttle / Van Pictures */}
              <VehiclePhotoGalleryUploader
                images={newRouteImages}
                onChange={setNewRouteImages}
                themeTone="violet"
                label="Shuttle / Van Pictures (1 to 5 Mandatory) *"
                helperText="Commuters & parents always verify the van/coaster condition. Upload 1 to 5 clear pictures (max 3MB each, iPhone HEIC & PDF supported)."
                onUploadingChange={setNewRouteUploading}
                compact
              />

              {featuredQuotaLimit > 0 && (
                <label className="flex items-center gap-2.5 p-3 rounded-xl bg-amber-50 border border-amber-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newRouteWantFeatured}
                    onChange={(e) => setNewRouteWantFeatured(e.target.checked)}
                    className="w-4 h-4 accent-amber-600"
                  />
                  <span className="text-xs font-extrabold text-amber-950">
                    ★ Apply Featured Top-Spot Slot on Publish (Package quota: {featuredQuotaLimit})
                  </span>
                </label>
              )}

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAddRouteModal(false)}
                  className="px-4 py-2 border border-slate-200 bg-white rounded-xl font-bold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={newRouteUploading}
                  className="px-6 py-2.5 bg-violet-600 hover:bg-violet-700 disabled:opacity-60 text-white font-extrabold rounded-xl shadow-sm transition cursor-pointer"
                >
                  {newRouteUploading ? 'Uploading Photos...' : 'Publish & List Commuter Route'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL: EDIT PICK & DROP COMMUTER ROUTE (FULL CRUD)                         */}
      {/* ========================================================================= */}
      {editingRoute && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-xs p-0 sm:p-4">
          <div className="rido-app-sheet bg-white rounded-t-3xl sm:rounded-3xl sm:max-w-xl w-full shadow-2xl border border-slate-200 max-h-[92dvh] sm:max-h-[88vh] flex flex-col overflow-hidden text-xs">
            <div className="w-10 h-1.5 rounded-full bg-slate-200 mx-auto mt-2.5 sm:hidden shrink-0" />
            <div className="px-5 py-4 flex items-center justify-between border-b border-slate-100 shrink-0 bg-white">
              <div className="flex items-center gap-2">
                <Edit3 className="w-5 h-5 text-violet-600" />
                <h3 className="font-black text-base text-slate-900">Edit Commuter Route</h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingRoute(null)}
                className="w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveRouteEdit} className="p-5 overflow-y-auto flex-1 space-y-3.5 rido-scroll-violet">
              {/* Route Title */}
              <div>
                <label className="font-bold text-slate-700 block mb-1">Route Title / Path *</label>
                <input
                  type="text"
                  required
                  value={editingRoute.title}
                  onChange={(e) => setEditingRoute({ ...editingRoute, title: e.target.value })}
                  placeholder="e.g. Johar Town ➔ Gulberg Main Blvd / Mall Road"
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-900"
                />
              </div>

              {/* City & Target Group */}
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Base Operating City</label>
                  <select
                    value={editingRoute.city}
                    onChange={(e) => setEditingRoute({ ...editingRoute, city: e.target.value })}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                  >
                    {availableCoverageCities.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Target Commuter Group</label>
                  <select
                    value={editingRoute.category}
                    onChange={(e) => setEditingRoute({ ...editingRoute, category: e.target.value })}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                  >
                    <option value="Office Staff & Corporate">🏢 Office Staff & Corporate</option>
                    <option value="School / College Students">🎒 School & College Students</option>
                    <option value="University Campus Commute">🎓 University Students (NUST/FAST/LUMS)</option>
                    <option value="Women Only & Families">👩‍💼 Women Only & Working Women</option>
                  </select>
                </div>
              </div>

              {/* Vehicle & Captain */}
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Designated Shuttle Vehicle</label>
                  <input
                    type="text"
                    value={editingRoute.vehicle}
                    onChange={(e) => setEditingRoute({ ...editingRoute, vehicle: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl font-medium"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Designated Captain & Phone</label>
                  <div className="grid grid-cols-2 gap-1">
                    <input
                      type="text"
                      value={editingRoute.assignedDriver}
                      onChange={(e) => setEditingRoute({ ...editingRoute, assignedDriver: e.target.value })}
                      placeholder="Driver Name"
                      className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                    />
                    <input
                      type="text"
                      value={editingRoute.driverPhone}
                      onChange={(e) => setEditingRoute({ ...editingRoute, driverPhone: e.target.value })}
                      placeholder="+92 301 0000000"
                      className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl font-mono text-[11px]"
                    />
                  </div>
                </div>
              </div>

              {/* Timings */}
              <div>
                <label className="font-bold text-slate-700 block mb-1">Scheduled Duty Timings</label>
                <input
                  type="text"
                  value={editingRoute.timings}
                  onChange={(e) => setEditingRoute({ ...editingRoute, timings: e.target.value })}
                  placeholder="e.g. 07:20 AM – 05:30 PM"
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono font-bold"
                />
              </div>

              {/* Fares & Seats */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Total Capacity</label>
                  <input
                    type="number"
                    value={editingRoute.capacity}
                    onChange={(e) => setEditingRoute({ ...editingRoute, capacity: Number(e.target.value) })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Available Seats</label>
                  <input
                    type="number"
                    value={editingRoute.availableSeats}
                    onChange={(e) => setEditingRoute({ ...editingRoute, availableSeats: Number(e.target.value) })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl font-mono font-bold text-violet-800"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Monthly Fare (PKR)</label>
                  <input
                    type="number"
                    value={editingRoute.monthlySeatRate}
                    onChange={(e) => setEditingRoute({ ...editingRoute, monthlySeatRate: Number(e.target.value) })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Daily Pass (PKR)</label>
                  <input
                    type="number"
                    value={editingRoute.dailySeatRate}
                    onChange={(e) => setEditingRoute({ ...editingRoute, dailySeatRate: Number(e.target.value) })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl font-mono"
                  />
                </div>
              </div>

              {/* Intermediate Boarding Stops Manager */}
              <div className="p-3 bg-violet-50/70 border border-violet-200 rounded-2xl space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-black text-xs text-violet-950 flex items-center gap-1.5">
                    <span>🚏</span>
                    <span>Intermediate Boarding Stops & Timings</span>
                  </span>
                  <span className="text-[10px] text-violet-800 font-bold">{editRouteStops.length} Stops Configured</span>
                </div>

                {/* Existing Stops Editor */}
                <div className="space-y-1.5 max-h-40 overflow-y-auto rido-scroll-violet">
                  {editRouteStops.map((st, idx) => (
                    <div key={idx} className="flex items-center gap-2 bg-white p-1.5 rounded-xl border border-violet-100">
                      <span className="w-5 h-5 rounded-full bg-violet-600 text-white font-bold text-[10px] flex items-center justify-center shrink-0">
                        {idx + 1}
                      </span>
                      <input
                        type="text"
                        value={st.stop}
                        onChange={(e) => {
                          const updated = [...editRouteStops];
                          updated[idx].stop = e.target.value;
                          setEditRouteStops(updated);
                        }}
                        className="flex-1 p-1 text-xs font-bold text-slate-900 border-b border-slate-200 outline-none"
                      />
                      <input
                        type="text"
                        value={st.time}
                        onChange={(e) => {
                          const updated = [...editRouteStops];
                          updated[idx].time = e.target.value;
                          setEditRouteStops(updated);
                        }}
                        className="w-20 p-1 font-mono text-[11px] font-bold text-violet-800 border-b border-slate-200 outline-none text-center"
                      />
                      <button
                        type="button"
                        onClick={() => handleRemoveStopFromEdit(idx)}
                        className="w-6 h-6 rounded-lg text-rose-500 hover:bg-rose-50 flex items-center justify-center cursor-pointer"
                        title="Remove stop"
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                </div>

                {/* Add New Stop Inline Input */}
                <div className="flex items-center gap-2 pt-1">
                  <input
                    type="text"
                    value={newStopInput}
                    onChange={(e) => setNewStopInput(e.target.value)}
                    placeholder="New stop name (e.g. Canal View, F-8 Markaz...)"
                    className="flex-1 p-2 bg-white border border-violet-200 rounded-xl text-xs font-bold text-slate-900 outline-none"
                  />
                  <input
                    type="text"
                    value={newStopTimeInput}
                    onChange={(e) => setNewStopTimeInput(e.target.value)}
                    placeholder="08:00 AM"
                    className="w-24 p-2 bg-white border border-violet-200 rounded-xl text-xs font-mono font-bold text-center"
                  />
                  <button
                    type="button"
                    onClick={handleAddStopToEdit}
                    className="px-3 py-2 bg-violet-700 hover:bg-violet-800 text-white font-bold rounded-xl text-xs cursor-pointer shrink-0"
                  >
                    + Add Stop
                  </button>
                </div>
              </div>

              {/* Mandatory 1–5 Shuttle / Van Pictures on Edit */}
              <VehiclePhotoGalleryUploader
                images={
                  Array.isArray(editingRoute.images)
                    ? editingRoute.images
                    : editingRoute.img
                      ? [editingRoute.img]
                      : []
                }
                onChange={(nextImgs) =>
                  setEditingRoute({ ...editingRoute, images: nextImgs, img: nextImgs[0] || '' })
                }
                themeTone="violet"
                label="Shuttle / Van Pictures (1 to 5 Mandatory) *"
                helperText="Add or reorder 1 to 5 pictures of your shuttle van (max 3MB each, iPhone HEIC & PDF supported)."
                onUploadingChange={setEditRouteUploading}
                compact
              />

              {/* Bottom Actions */}
              {featuredQuotaLimit > 0 && (
                <label className="flex items-center gap-2.5 p-3 rounded-xl bg-amber-50 border border-amber-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(editingRoute.isFeatured)}
                    onChange={(e) => setEditingRoute({ ...editingRoute, isFeatured: e.target.checked })}
                    className="w-4 h-4 accent-amber-600"
                  />
                  <span className="text-xs font-extrabold text-amber-950">
                    ★ Apply Featured Top-Spot Slot on Publish (Package quota: {featuredQuotaLimit})
                  </span>
                </label>
              )}

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditingRoute(null)}
                  className="px-4 py-2 border border-slate-200 bg-white rounded-xl font-bold text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={editRouteUploading}
                  className="px-6 py-2.5 bg-violet-600 hover:bg-violet-700 disabled:opacity-60 text-white font-black rounded-xl shadow-sm transition cursor-pointer"
                >
                  {editRouteUploading
                    ? 'Uploading Photos...'
                    : (editingRoute as any).moderationStatus === 'REJECTED'
                      ? 'Save & Re-submit for Approval'
                      : 'Save & Send for Review'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL: EDIT COMMERCIAL VEHICLE (FULL CRUD & TARIFFS - RESPONSIVE MODAL)    */}
      {/* ========================================================================= */}
      {editingTruck && (
        <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-xs p-0 sm:p-4 flex items-end sm:items-center justify-center">
          <div className="rido-app-sheet relative w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[92dvh] sm:max-h-[88vh]">
            <div className="w-10 h-1.5 rounded-full bg-slate-200 mx-auto mt-2.5 sm:hidden shrink-0" />
            <div className="sticky top-0 z-10 bg-white/95 backdrop-blur-md px-5 py-3.5 border-b border-slate-100 flex items-center justify-between flex-shrink-0">
              <div className="flex items-center gap-2">
                <Edit3
                  className={`w-5 h-5 ${
                    editingTruck.type === 'PASSENGER_SHUTTLE' || isShuttleMode
                      ? 'text-violet-600'
                      : 'text-[#C2410C]'
                  }`}
                />
                <h3 className="font-black text-sm sm:text-base text-slate-900">
                  {editingTruck.type === 'PASSENGER_SHUTTLE' || isShuttleMode
                    ? 'Edit Commuter Shuttle & Fare'
                    : 'Edit Vehicle & Tariff Rates'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingTruck(null)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center cursor-pointer transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={handleSaveTruckEdit}
              className={`p-4 sm:p-5 overflow-y-auto space-y-3.5 flex-1 text-xs ${
                editingTruck.type === 'PASSENGER_SHUTTLE' || isShuttleMode
                  ? 'rido-scroll-violet'
                  : 'rido-scroll-orange'
              }`}
            >
              <div>
                <label className="font-bold text-slate-700 block mb-1">Vehicle Model & Specification *</label>
                <input
                  type="text"
                  required
                  value={editingTruck.model}
                  onChange={(e) => setEditingTruck({ ...editingTruck, model: e.target.value })}
                  className={`w-full h-10 px-3 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-900 outline-none focus:bg-white ${
                    editingTruck.type === 'PASSENGER_SHUTTLE' || isShuttleMode
                      ? 'focus:border-violet-600'
                      : 'focus:border-[#C2410C]'
                  }`}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {hasPickAndDrop && hasHomeShifting ? (
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Category / Type *</label>
                    <select
                      value={editingTruck.type || 'CARGO_MOVING'}
                      onChange={(e) => setEditingTruck({ ...editingTruck, type: e.target.value })}
                      className="w-full h-10 px-3 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                    >
                      <option value="CARGO_MOVING">Cargo & Moving (Shehzore/Ravi/Mazda)</option>
                      <option value="PASSENGER_SHUTTLE">Passenger Shuttle (HiAce/Coaster/APV)</option>
                      <option value="COMMERCIAL_HAULAGE">Commercial Haulage / Flatbed</option>
                    </select>
                  </div>
                ) : (
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Service Category</label>
                    <div className="h-10 px-3 bg-slate-50 border border-slate-200 rounded-xl flex items-center font-bold text-slate-800">
                      {isShuttleMode ? '🚌 Passenger Commuter Shuttle' : '🚛 Moving & Cargo Vehicle'}
                    </div>
                  </div>
                )}
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Registration # *</label>
                  <input
                    type="text"
                    required
                    value={editingTruck.reg}
                    onChange={(e) => setEditingTruck({ ...editingTruck, reg: e.target.value })}
                    className="w-full h-10 px-3 bg-slate-50 border border-slate-200 rounded-xl font-mono font-bold uppercase"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Base Operating City</label>
                  <select
                    value={editingTruck.baseCity}
                    onChange={(e) => setEditingTruck({ ...editingTruck, baseCity: e.target.value })}
                    className="w-full h-10 px-3 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                  >
                    {availableCoverageCities.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                {editingTruck.type === 'PASSENGER_SHUTTLE' ? (
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Passenger Capacity</label>
                    <input
                      type="text"
                      value={editingTruck.capacityCubicFt || '14 Passengers'}
                      onChange={(e) => setEditingTruck({ ...editingTruck, capacityCubicFt: e.target.value })}
                      className="w-full h-10 px-3 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                      placeholder="e.g. 14 Passengers"
                    />
                  </div>
                ) : (
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Capacity in Tons</label>
                    <input
                      type="number"
                      step="0.1"
                      value={editingTruck.capacityTons || 2.5}
                      onChange={(e) => setEditingTruck({ ...editingTruck, capacityTons: Number(e.target.value) })}
                      className="w-full h-10 px-3 bg-slate-50 border border-slate-200 rounded-xl font-mono font-bold"
                    />
                  </div>
                )}
              </div>

              {editingTruck.type !== 'PASSENGER_SHUTTLE' && (
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Volume / Cargo Space Description</label>
                  <input
                    type="text"
                    value={editingTruck.capacityCubicFt}
                    onChange={(e) => setEditingTruck({ ...editingTruck, capacityCubicFt: e.target.value })}
                    className="w-full h-10 px-3 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                    placeholder="e.g. 350 cu. ft"
                  />
                </div>
              )}

              {/* Tariff & Rates Setup */}
              <div
                className={`p-3.5 border rounded-2xl space-y-2 ${
                  editingTruck.type === 'PASSENGER_SHUTTLE' || isShuttleMode
                    ? 'bg-violet-50/70 border-violet-200'
                    : 'bg-orange-50/70 border-orange-200'
                }`}
              >
                <span
                  className={`font-extrabold text-xs block ${
                    editingTruck.type === 'PASSENGER_SHUTTLE' || isShuttleMode
                      ? 'text-violet-900'
                      : 'text-[#9A3412]'
                  }`}
                >
                  {editingTruck.type === 'PASSENGER_SHUTTLE' || isShuttleMode
                    ? 'Shuttle Charter & KM Rates'
                    : 'Vehicle Tariff & Rates Setup'}
                </span>
                <div
                  className={`grid gap-2 ${
                    editingTruck.type === 'PASSENGER_SHUTTLE' || isShuttleMode
                      ? 'grid-cols-2'
                      : 'grid-cols-3'
                  }`}
                >
                  <div>
                    <label className="text-[10px] font-bold text-slate-700 block mb-0.5">Base Fare (PKR)</label>
                    <input
                      type="number"
                      required
                      value={editingTruck.baseFare || (editingTruck.type === 'PASSENGER_SHUTTLE' ? 3500 : 4500)}
                      onChange={(e) => setEditingTruck({ ...editingTruck, baseFare: Number(e.target.value) })}
                      className="w-full h-9 px-2 bg-white border border-slate-200 rounded-xl font-mono font-bold text-xs"
                      placeholder="4500"
                    />
                    <span className="text-[9px] text-slate-500 block mt-0.5">Includes base distance</span>
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-700 block mb-0.5">Per KM (PKR/km)</label>
                    <input
                      type="number"
                      required
                      value={editingTruck.kmRate || 120}
                      onChange={(e) => setEditingTruck({ ...editingTruck, kmRate: Number(e.target.value) })}
                      className="w-full h-9 px-2 bg-white border border-slate-200 rounded-xl font-mono font-bold text-xs"
                      placeholder="120"
                    />
                    <span className="text-[9px] text-slate-500 block mt-0.5">Distance fee</span>
                  </div>
                  {editingTruck.type !== 'PASSENGER_SHUTTLE' && !isShuttleMode && (
                    <div>
                      <label className="text-[10px] font-bold text-slate-700 block mb-0.5">Per Helper (PKR)</label>
                      <input
                        type="number"
                        required
                        value={editingTruck.helperRate || 1000}
                        onChange={(e) => setEditingTruck({ ...editingTruck, helperRate: Number(e.target.value) })}
                        className="w-full h-9 px-2 bg-white border border-slate-200 rounded-xl font-mono font-bold text-xs"
                        placeholder="1000"
                      />
                      <span className="text-[9px] text-slate-500 block mt-0.5">Labor per helper</span>
                    </div>
                  )}
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Allotted Captain / Driver</label>
                <select
                  value={editingTruck.driverName}
                  onChange={(e) => setEditingTruck({ ...editingTruck, driverName: e.target.value })}
                  className="w-full h-10 px-3 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-900"
                >
                  <option value="Unassigned">-- Assign Driver Later (Unassigned) --</option>
                  {driverTeam.map((d) => (
                    <option key={d.id} value={d.name}>
                      👨‍✈️ {d.name} ({d.licenseCategory})
                    </option>
                  ))}
                </select>
              </div>

              {/* Mandatory 1–5 Truck / Vehicle Pictures on Edit */}
              <VehiclePhotoGalleryUploader
                images={
                  Array.isArray(editingTruck.images)
                    ? editingTruck.images
                    : editingTruck.img
                      ? [editingTruck.img]
                      : []
                }
                onChange={(nextImgs) =>
                  setEditingTruck({ ...editingTruck, images: nextImgs, img: nextImgs[0] || '' })
                }
                themeTone={editingTruck.type === 'PASSENGER_SHUTTLE' || isShuttleMode ? 'violet' : 'orange'}
                label="Vehicle / Truck Pictures (1 to 5 Mandatory) *"
                helperText="Upload 1 to 5 clear pictures of your moving truck or shuttle (max 3MB each, iPhone HEIC & PDF supported)."
                onUploadingChange={setEditTruckUploading}
                compact
              />

              <div className="sticky bottom-0 z-10 bg-slate-50/95 backdrop-blur-md -mx-4 -mb-4 sm:-mx-5 sm:-mb-5 px-4 sm:px-5 py-3 border-t border-slate-100 flex items-center justify-end gap-2 flex-shrink-0 mt-4">
                <button
                  type="button"
                  onClick={() => setEditingTruck(null)}
                  className="px-4 py-2 border border-slate-200 bg-white hover:bg-slate-100 rounded-xl font-bold text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={editTruckUploading}
                  className={`px-6 py-2 disabled:opacity-60 text-white font-black rounded-xl shadow-sm transition cursor-pointer ${
                    editingTruck.type === 'PASSENGER_SHUTTLE' || isShuttleMode
                      ? 'bg-violet-600 hover:bg-violet-700'
                      : 'bg-[#C2410C] hover:bg-[#9A3412]'
                  }`}
                >
                  {editTruckUploading
                    ? 'Uploading Photos...'
                    : (editingTruck as any).moderationStatus === 'REJECTED'
                      ? 'Save & Re-submit for Approval'
                      : 'Save & Send for Review'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL: REGISTER NEW VEHICLE (RESPONSIVE, NON-CLUTTERED, DESKTOP + MOBILE) */}
      {/* ========================================================================= */}
      {showAddTruckModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-xs p-0 sm:p-4 flex items-end sm:items-center justify-center">
          <div className="rido-app-sheet relative w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[92dvh] sm:max-h-[88vh]">
            <div className="w-10 h-1.5 rounded-full bg-slate-200 mx-auto mt-2.5 sm:hidden shrink-0" />
            {/* STICKY HEADER */}
            <div className="sticky top-0 z-10 bg-white/95 backdrop-blur-md px-5 py-3.5 border-b border-slate-100 flex items-center justify-between flex-shrink-0">
              <div className="flex items-center gap-2.5">
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                    newTruckType === 'PASSENGER_SHUTTLE'
                      ? 'bg-violet-100 text-violet-700'
                      : 'bg-orange-100 text-[#C2410C]'
                  }`}
                >
                  {newTruckType === 'PASSENGER_SHUTTLE' ? (
                    <Bus className="w-5 h-5" />
                  ) : (
                    <Truck className="w-5 h-5" />
                  )}
                </div>
                <div>
                  <h3 className="font-black text-sm sm:text-base text-slate-900 leading-tight">
                    {newTruckType === 'PASSENGER_SHUTTLE'
                      ? 'Register Commuter Shuttle'
                      : 'Register Moving / Cargo Truck'}
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    {newTruckType === 'PASSENGER_SHUTTLE'
                      ? 'Add passenger van or coaster to your shuttle fleet'
                      : 'Add moving truck with custom base fare & rates'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowAddTruckModal(false)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* SCROLLABLE BODY */}
            <form
              onSubmit={handleCreateNewTruck}
              className={`p-4 sm:p-5 overflow-y-auto space-y-3.5 flex-1 text-xs ${
                newTruckType === 'PASSENGER_SHUTTLE' ? 'rido-scroll-violet' : 'rido-scroll-orange'
              }`}
            >
              {/* Category Segmented Control — ONLY shown if partner is approved for BOTH Pick & Drop AND Home Shifting */}
              {hasPickAndDrop && hasHomeShifting && (
                <div className="flex bg-slate-100 p-1 rounded-xl">
                  <button
                    type="button"
                    onClick={() => handleSwitchCategory('PASSENGER_SHUTTLE')}
                    className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
                      newTruckType === 'PASSENGER_SHUTTLE'
                        ? 'bg-white text-violet-800 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Bus className="w-3.5 h-3.5" />
                    <span>Passenger Shuttle</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSwitchCategory('CARGO_MOVING')}
                    className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
                      newTruckType === 'CARGO_MOVING'
                        ? 'bg-white text-[#C2410C] shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Truck className="w-3.5 h-3.5" />
                    <span>Moving & Cargo Truck</span>
                  </button>
                </div>
              )}

              {/* Quick Presets Pills */}
              <div>
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1.5">
                  Quick 1-Click Fill:
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {VEHICLE_PRESETS.filter((p) => p.type === newTruckType).map((p) => {
                    const isSelected = newTruckModel === p.model;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => applyVehiclePreset(p)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition flex items-center gap-1 cursor-pointer ${
                          isSelected
                            ? newTruckType === 'PASSENGER_SHUTTLE'
                              ? 'bg-violet-600 text-white border-violet-600 shadow-xs'
                              : 'bg-[#C2410C] text-white border-[#C2410C] shadow-xs'
                            : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
                        }`}
                      >
                        <span>{p.icon}</span>
                        <span>{p.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Model & Specification */}
              <div>
                <label className="font-bold text-slate-700 block mb-1">
                  Vehicle Model & Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder={
                    newTruckType === 'PASSENGER_SHUTTLE'
                      ? 'e.g. Toyota HiAce Grand Cabin (14 Seats)'
                      : 'e.g. Hyundai Shehzore D-100 (2.5 Ton)'
                  }
                  value={newTruckModel}
                  onChange={(e) => setNewTruckModel(e.target.value)}
                  className="w-full h-10 px-3 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-900 outline-none focus:border-[#C2410C] focus:bg-white transition"
                />
              </div>

              {/* Reg # & Operating City */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">
                    Registration Number *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. LEA-24-9988"
                    value={newTruckReg}
                    onChange={(e) => setNewTruckReg(e.target.value)}
                    className="w-full h-10 px-3 bg-slate-50 border border-slate-200 rounded-xl font-mono font-bold text-slate-900 outline-none focus:border-[#C2410C] focus:bg-white transition uppercase"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">
                    Operating City Base
                  </label>
                  <select
                    value={newTruckCity}
                    onChange={(e) => setNewTruckCity(e.target.value)}
                    className="w-full h-10 px-3 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-900 outline-none focus:border-[#C2410C] focus:bg-white transition"
                  >
                    {availableCoverageCities.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Capacity & Specs based on Type */}
              {newTruckType === 'PASSENGER_SHUTTLE' ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">
                      Passenger Seats *
                    </label>
                    <input
                      type="number"
                      min={4}
                      max={60}
                      value={newTruckSeats}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setNewTruckSeats(val);
                        setNewTruckCapacityCubicFt(`${val} Passengers`);
                      }}
                      className="w-full h-10 px-3 bg-slate-50 border border-slate-200 rounded-xl font-mono font-bold text-slate-900"
                      placeholder="14"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">
                      Comfort & AC Status
                    </label>
                    <div className="h-10 px-3 bg-slate-50 border border-slate-200 rounded-xl flex items-center font-bold text-slate-800 text-xs">
                      ❄️ Chilled Dual AC / Executive Seats
                    </div>
                  </div>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="font-bold text-slate-700 block mb-1">
                        Shifting / Goods Service Scope *
                      </label>
                      <select
                        value={newTruckServiceScope}
                        onChange={(e) => setNewTruckServiceScope(e.target.value)}
                        className="w-full h-10 px-3 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-900"
                      >
                        <option value="Home Shifting & Residential">🏠 Home Shifting &amp; Residential</option>
                        <option value="Office Relocation & IT Setup">🏢 Office Relocation &amp; Corporate</option>
                        <option value="Commercial / Company Goods Transport">📦 Company &amp; Industrial Goods Transport</option>
                        <option value="Home, Office & Commercial Goods">🚛 All Shifting &amp; Commercial Cargo</option>
                      </select>
                    </div>
                    <div>
                      <label className="font-bold text-slate-700 block mb-1">
                        Max Labour / Helpers Available
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={30}
                        value={newTruckMaxHelpers}
                        onChange={(e) => setNewTruckMaxHelpers(Math.max(0, Number(e.target.value)))}
                        className="w-full h-10 px-3 bg-slate-50 border border-slate-200 rounded-xl font-mono font-bold text-slate-900"
                        placeholder="6"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="font-bold text-slate-700 block mb-1">
                        Payload Capacity (Tons) *
                      </label>
                      <input
                        type="number"
                        step="0.1"
                        min={0.3}
                        value={newTruckCapacityTons}
                        onChange={(e) => setNewTruckCapacityTons(Number(e.target.value))}
                        className="w-full h-10 px-3 bg-slate-50 border border-slate-200 rounded-xl font-mono font-bold text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="font-bold text-slate-700 block mb-1">
                        Cargo Box Space (cu. ft)
                      </label>
                      <input
                        type="text"
                        value={newTruckCapacityCubicFt}
                        onChange={(e) => setNewTruckCapacityCubicFt(e.target.value)}
                        className="w-full h-10 px-3 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-900"
                        placeholder="350 cu. ft"
                      />
                    </div>
                  </div>
                </>
              )}

              {/* Tariff & Rates Card */}
              <div
                className={`p-3 border rounded-2xl space-y-2 ${
                  newTruckType === 'PASSENGER_SHUTTLE'
                    ? 'bg-violet-50/80 border-violet-200'
                    : 'bg-orange-50/80 border-orange-200'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span
                    className={`font-black text-xs ${
                      newTruckType === 'PASSENGER_SHUTTLE' ? 'text-violet-900' : 'text-[#9A3412]'
                    }`}
                  >
                    {newTruckType === 'PASSENGER_SHUTTLE'
                      ? 'Shuttle Charter & KM Setup'
                      : 'Tariff & Rates Setup'}
                  </span>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      newTruckType === 'PASSENGER_SHUTTLE'
                        ? 'text-violet-800 bg-violet-100'
                        : 'text-orange-800 bg-orange-100'
                    }`}
                  >
                    Auto-used in Calculations
                  </span>
                </div>

                {newTruckType === 'PASSENGER_SHUTTLE' ? (
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[10px] font-bold text-slate-700 block mb-0.5">
                        Base Route / Trip Fare (PKR)
                      </label>
                      <input
                        type="number"
                        required
                        min={500}
                        value={newTruckBaseFare}
                        onChange={(e) => setNewTruckBaseFare(Number(e.target.value))}
                        className="w-full h-9 px-2.5 bg-white border border-slate-200 rounded-xl font-mono font-bold text-xs outline-none focus:border-[#C2410C]"
                        placeholder="3500"
                      />
                      <span className="text-[9px] text-slate-500 block mt-0.5">Base charter or trip fee</span>
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-slate-700 block mb-0.5">
                        Per KM Rate (PKR/km)
                      </label>
                      <input
                        type="number"
                        required
                        min={10}
                        value={newTruckKmRate}
                        onChange={(e) => setNewTruckKmRate(Number(e.target.value))}
                        className="w-full h-9 px-2.5 bg-white border border-slate-200 rounded-xl font-mono font-bold text-xs outline-none focus:border-[#C2410C]"
                        placeholder="100"
                      />
                      <span className="text-[9px] text-slate-500 block mt-0.5">Per km fuel/wear charge</span>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="text-[10px] font-bold text-slate-700 block mb-0.5">
                        Base Fare (PKR) *
                      </label>
                      <input
                        type="number"
                        required
                        min={500}
                        value={newTruckBaseFare}
                        onChange={(e) => setNewTruckBaseFare(Number(e.target.value))}
                        className="w-full h-9 px-2 bg-white border border-slate-200 rounded-xl font-mono font-bold text-xs outline-none focus:border-[#C2410C]"
                        placeholder="4500"
                      />
                      <span className="text-[9px] text-slate-500 block mt-0.5">First 5 km included</span>
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-slate-700 block mb-0.5">
                        Per KM (PKR/km) *
                      </label>
                      <input
                        type="number"
                        required
                        min={10}
                        value={newTruckKmRate}
                        onChange={(e) => setNewTruckKmRate(Number(e.target.value))}
                        className="w-full h-9 px-2 bg-white border border-slate-200 rounded-xl font-mono font-bold text-xs outline-none focus:border-[#C2410C]"
                        placeholder="120"
                      />
                      <span className="text-[9px] text-slate-500 block mt-0.5">Distance fee</span>
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-slate-700 block mb-0.5">
                        Per Helper (PKR) *
                      </label>
                      <input
                        type="number"
                        required
                        min={100}
                        value={newTruckHelperRate}
                        onChange={(e) => setNewTruckHelperRate(Number(e.target.value))}
                        className="w-full h-9 px-2 bg-white border border-slate-200 rounded-xl font-mono font-bold text-xs outline-none focus:border-[#C2410C]"
                        placeholder="1000"
                      />
                      <span className="text-[9px] text-slate-500 block mt-0.5">Labor per helper</span>
                    </div>
                  </div>
                )}
              </div>

              {/* Allotted Driver */}
              <div>
                <label className="font-bold text-slate-700 block mb-1">
                  Allotted Driver / Captain
                </label>
                <select
                  value={newTruckDriver}
                  onChange={(e) => setNewTruckDriver(e.target.value)}
                  className="w-full h-10 px-3 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-900"
                >
                  <option value="Unassigned">-- Assign Driver Later (Unassigned) --</option>
                  {driverTeam.map((d) => (
                    <option key={d.id} value={d.name}>
                      👨‍✈️ {d.name} ({d.licenseCategory})
                    </option>
                  ))}
                </select>
              </div>

              {/* Mandatory 1–5 Vehicle / Truck Pictures */}
              <VehiclePhotoGalleryUploader
                images={newTruckImages}
                onChange={setNewTruckImages}
                themeTone={newTruckType === 'PASSENGER_SHUTTLE' ? 'violet' : 'orange'}
                label={
                  newTruckType === 'PASSENGER_SHUTTLE'
                    ? 'Shuttle / Van Pictures (1 to 5 Mandatory) *'
                    : 'Moving Truck / Vehicle Pictures (1 to 5 Mandatory) *'
                }
                helperText="Customers want to see the actual vehicle size and condition. Upload 1 to 5 clear pictures (max 3MB each, iPhone HEIC & PDF supported)."
                onUploadingChange={setNewTruckUploading}
                compact
              />

              {featuredQuotaLimit > 0 && newTruckType !== 'PASSENGER_SHUTTLE' && (
                <label className="flex items-center gap-2.5 p-3 rounded-xl bg-amber-50 border border-amber-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newTruckWantFeatured}
                    onChange={(e) => setNewTruckWantFeatured(e.target.checked)}
                    className="w-4 h-4 accent-amber-600"
                  />
                  <span className="text-xs font-extrabold text-amber-950">
                    ★ Apply Featured Top-Spot Slot on Publish (Package quota: {featuredQuotaLimit})
                  </span>
                </label>
              )}

              {/* STICKY FOOTER ACTION BUTTONS */}
              <div className="sticky bottom-0 z-10 bg-slate-50/95 backdrop-blur-md -mx-4 -mb-4 sm:-mx-5 sm:-mb-5 px-4 sm:px-5 py-3 border-t border-slate-100 flex items-center justify-end gap-2 flex-shrink-0 mt-4">
                <button
                  type="button"
                  onClick={() => setShowAddTruckModal(false)}
                  className="px-4 py-2 border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 font-bold rounded-xl text-xs transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={newTruckUploading}
                  className={`px-5 py-2 disabled:opacity-60 text-white font-black rounded-xl text-xs shadow-sm transition cursor-pointer flex items-center gap-1.5 ${
                    newTruckType === 'PASSENGER_SHUTTLE'
                      ? 'bg-violet-600 hover:bg-violet-700'
                      : 'bg-[#C2410C] hover:bg-[#9A3412]'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>
                    {newTruckUploading
                      ? 'Uploading Photos...'
                      : newTruckType === 'PASSENGER_SHUTTLE'
                        ? 'Add Shuttle to Fleet'
                        : 'Add Vehicle to Fleet'}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Persistent Mobile Bottom Navigation Bar */}
      <MobileNavBar />
    </div>
  );
}
