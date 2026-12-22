'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  Car,
  Calendar,
  MessageCircle,
  PlusCircle,
  ShieldCheck,
  MapPin,
  Clock,
  ArrowRight,
  Upload,
  Image as ImageIcon,
  CheckCircle2,
  AlertCircle,
  Trash2,
  RefreshCw,
  Star,
  CreditCard,
  Building2,
  Users,
  Settings,
  DollarSign,
  FileText,
  Navigation,
  Search,
  Crosshair,
  X,
  Scan,
  Check,
  Edit3,
  Sparkles,
  BarChart2,
  TrendingUp,
  Eye,
  Download,
  Receipt,
  ChevronDown,
  ChevronUp,
  BookOpen,
} from 'lucide-react';
import { MobileNavBar } from '@/components/MobileNavBar';
import { MobileDashboardNavHub, MobileDashboardGroup } from '@/components/MobileDashboardNavHub';
import { SubscriptionExtensionCelebration } from '@/components/SubscriptionExtensionCelebration';
import { InAppUserGuide, DashboardTabScrollAnchor } from '@/components/InAppUserGuide';
import { BlueVerifiedBadge } from '@/components/BlueVerifiedBadge';
import { FeaturedUpsellBanner } from '@/components/FeaturedUpsellBanner';
import { NotificationBellButton } from '@/components/NotificationBellButton';
import { DashboardPageSkeleton } from '@/components/DashboardPageSkeleton';
import { ListingApprovalCountdown, ListingLiveStatusStrip } from '@/components/ListingApprovalCountdown';
import { MobilePullToRefresh } from '@/components/MobilePullToRefresh';
import { OfflineStatusBanner } from '@/components/OfflineStatusBanner';
import { API_BASE, formatPKR, maskCnic, maskLicense, maskPhone } from '@/lib/api';
import { isValidYouTubeUrl } from '@/lib/youtubeHelper';
import { SubscriptionPricingSection } from '@/components/SubscriptionPricingSection';
import { BillingHistoryManager } from '@/components/BillingHistoryManager';
import { getActiveUser, setActiveUser, RegisteredUser, getUserDashboardPath, syncSubscriptionExpiries } from '@/data/userAuth';
import { DashboardStoreWidget } from '@/components/DashboardStoreWidget';
import { AnalyticsReportHub } from '@/components/AnalyticsReportHub';
import { ListerAutoReplyPanel } from '@/components/ListerAutoReplyPanel';
import { SupportTicketsHub } from '@/components/SupportTicketsHub';
import { PartnerRentalLedgerHub } from '@/components/PartnerRentalLedgerHub';
import { PartnerAccountHub } from '@/components/PartnerAccountHub';
import { PartnerHireRidoDriverHub } from '@/components/PartnerHireRidoDriverHub';
import { PakistanCityPicker } from '@/components/PakistanCityPicker';
import { VehiclePhotoGalleryUploader } from '@/components/VehiclePhotoGalleryUploader';
import { ListerOverview } from '@/components/lister/ListerOverview';
import { ListerBookingRequests } from '@/components/lister/ListerBookingRequests';
import { ListerAccountSettings } from '@/components/lister/ListerAccountSettings';
import { useCountry } from '@/app/context/CountryContext';
import { useBrandName } from '@/hooks/useSiteBranding';
import { resolveAllowedPartnerCities, persistPartnerCustomCity } from '@/data/countries';
import {
  isDocActiveForRole,
  isDocMandatoryForRole,
} from '@/data/docRules';
import {
  CityRideItem,
  getCustomCityRides,
  saveCustomCityRide,
  deleteCustomCityRide,
} from '@/data/marketplaceData';

const STANDARD_CAR_BRANDS = [
  'Suzuki',
  'Toyota',
  'Honda',
  'Hyundai',
  'KIA',
  'Changan',
  'MG',
  'Haval',
  'Nissan',
  'Daihatsu',
  'Audi',
  'BMW',
  'Mercedes-Benz',
  'Chery',
  'Proton',
  'Peugeot',
  'DFSK',
  'FAW',
  'Isuzu',
  'Mitsubishi',
  'Lexus',
  'Land Rover',
  'Porsche',
  'Tesla',
];

const POPULAR_CAR_SUGGESTIONS = [
  'Toyota Corolla',
  'Honda Civic',
  'Toyota Hiace',
  'Suzuki APV',
  'Toyota Prado',
  'Toyota Land Cruiser V8',
  'Suzuki Alto',
  'Suzuki Cultus',
  'Hyundai Tucson',
  'KIA Sportage',
  'Changan Alsvin',
  'Suzuki WagonR',
];

const AVAILABLE_SERVICE_TAGS = [
  'With Driver',
  'Self-Drive',
  'Wedding',
  'Airport Pickup',
  'Tourist Tours',
  'Corporate Monthly',
  'Luxury',
];

export default function ListerDashboardPage() {
  const [activeTab, setActiveTab] = useState<
    'overview' | 'fleet' | 'intercity' | 'analytics' | 'add_vehicle' | 'requests' | 'ledger' | 'availability' | 'reviews' | 'subscription' | 'profile' | 'team' | 'settings'
  >('overview');

  const hasSyncedListerTabRef = React.useRef(false);
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!hasSyncedListerTabRef.current) {
      const t = new URLSearchParams(window.location.search).get('tab');
      if (t) setActiveTab(t as any);
      hasSyncedListerTabRef.current = true;
      return;
    }
    const url = new URL(window.location.href);
    url.searchParams.set('tab', String(activeTab));
    window.history.replaceState(window.history.state, '', url.pathname + url.search);
  }, [activeTab]);

  useEffect(() => {
    const onSwitchTab = (e: Event) => {
      const next = (e as CustomEvent)?.detail?.tab;
      if (next) setActiveTab(next);
    };
    window.addEventListener('safarpk_lister_switch_tab', onSwitchTab);
    return () => window.removeEventListener('safarpk_lister_switch_tab', onSwitchTab);
  }, []);

  const { country } = useCountry();
  const isPakistan = !country || country.code === 'PK';
  const [featuredQuotaLimit, setFeaturedQuotaLimit] = useState<number>(0);
  const [weeklyBoostQuotaLimit, setWeeklyBoostQuotaLimit] = useState<number>(0);
  const [isVerifiedPartner, setIsVerifiedPartner] = useState<boolean>(false);
  const [publishAsFeatured, setPublishAsFeatured] = useState<boolean>(false);

  // Intercity City-to-City Lister State
  const [listerIntercityRides, setListerIntercityRides] = useState<CityRideItem[]>([]);
  const [showAddIntercityModal, setShowAddIntercityModal] = useState(false);
  const [editingListerC2cId, setEditingListerC2cId] = useState<string | null>(null);
  const [newC2cFrom, setNewC2cFrom] = useState('Karachi');
  const [newC2cTo, setNewC2cTo] = useState('Hyderabad');
  const [newC2cDate, setNewC2cDate] = useState('Daily Departure');
  const [newC2cTime, setNewC2cTime] = useState('08:30 AM');
  const [newC2cRideType, setNewC2cRideType] = useState<'SEAT_SHARING' | 'FULL_CAR' | 'BOTH'>('BOTH');
  const [newC2cCar, setNewC2cCar] = useState('Toyota Corolla Altis · AC');
  const [newC2cPricePerSeat, setNewC2cPricePerSeat] = useState<number>(1500);
  const [newC2cAvailableSeats, setNewC2cAvailableSeats] = useState<number>(3);
  const [newC2cFullCarOne, setNewC2cFullCarOne] = useState<number>(8500);
  const [newC2cFullCarRet, setNewC2cFullCarRet] = useState<number>(15000);
  const [newC2cPickup, setNewC2cPickup] = useState('Sohrab Goth / M-9 Toll Plaza');
  const [newC2cDrop, setNewC2cDrop] = useState('Qasim Chowk / Autobahn, Hyderabad');
  const [newC2cBag, setNewC2cBag] = useState('1 bag per passenger');

  // Availability Calendar State (Neon DB unavailable_dates)
  const [selectedAvailVehicleId, setSelectedAvailVehicleId] = useState<string>('');
  const [newBlockedDate, setNewBlockedDate] = useState<string>('');
  const [savingAvailDates, setSavingAvailDates] = useState<boolean>(false);

  useEffect(() => {
    setNewBlockedDate(new Date().toISOString().slice(0, 10));
  }, []);

  // Handle URL query parameters (?tab=add_vehicle&step=1)
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const tabParam = params.get('tab');
      if (
        tabParam &&
        [
          'overview',
          'fleet',
          'intercity',
          'analytics',
          'add_vehicle',
          'requests',
          'ledger',
          'availability',
          'reviews',
          'subscription',
          'profile',
          'team',
          'settings',
        ].includes(tabParam)
      ) {
        setActiveTab(tabParam as any);
      }
      const stepParam = params.get('step');
      if (stepParam) {
        setWizardStep(Number(stepParam) || 1);
      }
    }
  }, []);

  const hasSyncedInitialTabRef = React.useRef(false);
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!hasSyncedInitialTabRef.current) {
      hasSyncedInitialTabRef.current = true;
      return;
    }
    const url = new URL(window.location.href);
    url.searchParams.set('tab', String(activeTab));
    window.history.replaceState(window.history.state, '', url.pathname + url.search);
  }, [activeTab]);

  // Lister Data State (Step 1: Your Business)
  const brandName = useBrandName();
  const [currentUser, setCurrentUser] = useState<RegisteredUser | null>(null);
  const [showSubscriptionRequiredModal, setShowSubscriptionRequiredModal] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [isLoadingFleet, setIsLoadingFleet] = useState(true);
  const [isLoadingSubscription, setIsLoadingSubscription] = useState(true);
  const [featuredExpiresAtIso, setFeaturedExpiresAtIso] = useState<string | null>(null);
  const [businessName, setBusinessName] = useState('Fleet Partner');
  const [operatingCity, setOperatingCity] = useState('Islamabad');

  const [userSessionTick, setUserSessionTick] = useState(0);

  // Sync with active authenticated registered user & enforce Lister role guard
  useEffect(() => {
    syncSubscriptionExpiries();
    const user = getActiveUser();
    if (!user) {
      fetch('/api/auth/me', { credentials: 'include', cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (data?.authenticated && data?.user) {
            setActiveUser(data.user);
            setUserSessionTick((t) => t + 1);
            return;
          }
          window.location.replace('/login?redirect=/lister');
        })
        .catch(() => {
          window.location.replace('/login?redirect=/lister');
        });
      return;
    }
    if (user.role !== 'LISTER' && (user.role as string) !== 'OWNER') {
      if (typeof window !== 'undefined') {
        window.location.replace(getUserDashboardPath(user));
      }
      return;
    }
    setAuthReady(true);

    setCurrentUser(user);
    fetch(`/api/subscriptions?t=${Date.now()}`, { cache: 'no-store', credentials: 'include' })
      .then((r) => (r.ok ? r.json() : null))
      .then((subData) => {
        if (subData?.success && Array.isArray(subData.subscriptions) && subData.subscriptions.length > 0) {
          const activeSub = subData.subscriptions.find(
            (s: any) =>
              String(s.purchase_type || 'SUBSCRIPTION') !== 'FEATURED_ADDON' &&
              s.status === 'ACTIVE' &&
              (!s.expires_at || new Date(s.expires_at) > new Date())
          );
          if (activeSub) {
            setFeaturedQuotaLimit(Number(activeSub.featured_quota || 0));
            setWeeklyBoostQuotaLimit(Number(activeSub.weekly_boost_quota || 0));
            setIsVerifiedPartner(Boolean(activeSub.includes_verified_badge));
            setFeaturedExpiresAtIso(activeSub.featured_entitlement_expires_at || activeSub.expires_at || null);
          } else {
            setFeaturedQuotaLimit(0);
            setWeeklyBoostQuotaLimit(0);
            setIsVerifiedPartner(false);
            setFeaturedExpiresAtIso(null);
          }
          const latestSub = activeSub || subData.subscriptions.find((s: any) => String(s.purchase_type || 'SUBSCRIPTION') !== 'FEATURED_ADDON' && s.status === 'PENDING_APPROVAL') || subData.subscriptions[0];
          if (latestSub) {
            const syncedSub = {
              ...(user.subscription || {}),
              planName: latestSub.catalog_plan_name || latestSub.plan_name || user.subscription?.planName || 'Partner Plan',
              status: latestSub.status,
              quota: Number(latestSub.max_listings_quota ?? latestSub.max_quota ?? user.subscription?.quota ?? 1),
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
      .catch(() => {});
    if (user.businessName) setBusinessName(user.businessName);
    else if (user.name) setBusinessName(`${user.name} Fleet`);
    if (user.city) setOperatingCity(user.city);
    if (user.phone) {
      setListerPhone(user.phone);
      setListerWhatsApp(user.phone);
    }
    if (user.name) setListerName(user.name);

    // Sync Admin-allowed partner cities & custom-city permission from Neon DB
    fetch('/api/settings', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        const policy = data?.settings?.partnerCityPolicy;
        if (policy) {
          const allowed = resolveAllowedPartnerCities(policy);
          setListerAvailableCities(allowed);
          setAdminAllowsCustomCity(Boolean(policy.allowCustomCity));
          if (allowed.length > 0 && !allowed.includes(user.city || '')) {
            setPersonalCity(allowed[0]);
            setOperatingCity(allowed[0]);
          }
        }
      })
      .catch(() => {});

    // Load user's personal fleet, driver team & bookings if registered non-demo
    if (user.id !== 'usr-demo-lister') {
      setPersonalFullName((prev) => prev || user.name || '');
      setPersonalPrimaryNumber((prev) => prev || user.phone || '');
      setShopName((prev) => prev || user.businessName || (user.name ? `${user.name} Fleet` : ''));
      setPersonalCity((prev) => prev || user.city || '');

      // Hydrate showroom_address & gps_location from Neon DB GET /api/profile so refresh never resets location
      fetch('/api/profile', { credentials: 'include', cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .then((pData) => {
          const prof = pData?.profile;
          if (!prof) return;
          if (prof.full_name) {
            setPersonalFullName(prof.full_name);
            setListerName(prof.full_name);
          }
          if (prof.business_name) {
            setBusinessName(prof.business_name);
            setShopName(prof.business_name);
          }
          if (prof.city) {
            setOperatingCity(prof.city);
            setPersonalCity(prof.city);
          }
          if (prof.phone) {
            setListerPhone(prof.phone);
            setListerWhatsApp(prof.phone);
            setPersonalPrimaryNumber(prof.phone);
          }
          const savedLoc = prof.showroom_address || prof.gps_location || (prof.city ? `${prof.city}` : '');
          if (savedLoc) {
            setConfirmedMapLocation(savedLoc);
            setPersonalSearchLocation(savedLoc);
            setMapSearchTerm(savedLoc);
            setOperatingArea(savedLoc);
            setListerAddress(savedLoc);
          }
          if (prof.gps_location) {
            setListerGoogleMaps(`https://maps.google.com/?q=${encodeURIComponent(prof.gps_location)}`);
          }
        })
        .catch(() => {});

      // Load active subscription featured_quota & live status from Neon DB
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
                planName: latestSub.catalog_plan_name || latestSub.plan_name || user.subscription?.planName || 'Partner Plan',
                status: latestSub.status,
                quota: Number(latestSub.max_listings_quota ?? latestSub.max_quota ?? user.subscription?.quota ?? 1),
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

      // Hydrate fleet from Neon DB alongside live analytics views & leads AND fleet-drivers roster
      Promise.all([
        fetch(`/api/listings?ownerId=${encodeURIComponent(user.id)}&includePaused=true`, { cache: 'no-store', credentials: 'include' }).then((r) => (r.ok ? r.json() : null)),
        fetch('/api/analytics?range=ALL', { cache: 'no-store', credentials: 'include' }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
        /^[0-9a-f-]{36}$/i.test(String(user.id))
          ? fetch('/api/fleet-drivers', { credentials: 'include', cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null)
          : Promise.resolve(null),
      ])
        .then(([data, analyticsData, fdData]) => {
          const analyticsMap = new Map<string, { views: number; leads: number }>();
          if (analyticsData?.success && Array.isArray(analyticsData.listings)) {
            for (const al of analyticsData.listings) {
              if (al?.id) {
                analyticsMap.set(String(al.id), {
                  views: Number(al.views || 0),
                  leads: Number(al.totalActions || 0),
                });
              }
            }
          }

          let mappedDrivers: any[] = [];
          const driverByVehicleId = new Map<string, string>();
          const driverByVehicleLabel = new Map<string, string>();
          if (fdData?.success && Array.isArray(fdData.drivers)) {
            mappedDrivers = fdData.drivers.map((d: any) => {
              const drvName = d.full_name || 'Company Captain';
              if (d.assigned_vehicle_id) {
                driverByVehicleId.set(String(d.assigned_vehicle_id), drvName);
              }
              if (d.assigned_vehicle_label) {
                driverByVehicleLabel.set(String(d.assigned_vehicle_label), drvName);
              }
              return {
                id: String(d.id),
                name: drvName,
                phone: d.phone || '',
                cnic: d.cnic || '35201-XXXXXXX-X',
                licenseCategory: d.license_category || 'LTV Certified Captain',
                assignedVehicleId: d.assigned_vehicle_id ? String(d.assigned_vehicle_id) : '',
                assignedVehicleTitle: d.assigned_vehicle_label || 'Unassigned / Pool Reserve',
                status: d.status === 'ON_TRIP' ? 'ON_DUTY' : 'AVAILABLE',
                rating: 5.0,
                tripsCompleted: 0,
              };
            });
            setListerDriverTeam(mappedDrivers);
            try {
              localStorage.removeItem(`safarpk_lister_drivers_${user.id}`);
            } catch {}
          }

          if (data?.success && Array.isArray(data.listings)) {
            const dbMapped = data.listings.map((l: any) => {
              const specs = l.listing_specs && typeof l.listing_specs === 'object' ? l.listing_specs : {};
              const lid = String(l.id);
              const titleStr = l.title || `${l.brand} ${l.model} ${l.model_year || ''}`.trim();
              const regStr = l.registration_number || 'Pending';
              const stat = analyticsMap.get(lid);
              const matchedRosterDriver =
                driverByVehicleId.get(lid) ||
                Array.from(driverByVehicleLabel.entries()).find(
                  ([lbl]) => (regStr !== 'Pending' && lbl.includes(regStr)) || lbl.includes(titleStr)
                )?.[1];
              const scope = l.service_scope || (l.with_driver ? 'BOTH' : 'WITHOUT_DRIVER');
              const resolvedDriver =
                matchedRosterDriver ||
                specs.assignedDriver ||
                (scope === 'WITHOUT_DRIVER' ? 'Self-Drive Only' : '');

              return {
                id: lid,
                title: titleStr,
                reg: regStr,
                city: l.city || user.city || 'Pakistan',
                dailyRate: Number(l.daily_rate_pkr || 0),
                weeklyRate: l.weekly_rate_pkr ? Number(l.weekly_rate_pkr) : undefined,
                monthlyRate: l.monthly_rate_pkr ? Number(l.monthly_rate_pkr) : undefined,
                withDriverRate: Number(l.with_driver_rate_pkr || l.daily_rate_pkr || 0),
                withDriver: Boolean(l.with_driver),
                serviceScope: scope,
                driverMode: scope,
                transmission: l.transmission || 'Automatic',
                seats: Number(l.seats || 5),
                location: l.pickup_address || '',
                description: l.description || '',
                listingSpecs: specs,
                assignedDriver: resolvedDriver,
                bookingRequirement: specs.bookingRequirement || 'REQUIRED_DETAILS',
                unavailableDates: Array.isArray(l.unavailable_dates) ? l.unavailable_dates : [],
                status: l.moderation_status === 'APPROVED'
                  ? (l.is_paused ? 'PAUSED' : 'LIVE')
                  : (l.moderation_status || 'PENDING_APPROVAL'),
                isPaused: Boolean(l.is_paused),
                pauseReason: l.pause_reason,
                moderationNote: l.moderation_note || l.pause_reason || '',
                isSuspicious: Boolean(l.is_suspicious),
                flaggedWords: l.flagged_words || [],
                adTier: l.ad_tier || 'NORMAL',
                isFeatured: Boolean(l.is_featured === true || l.ad_tier === 'FEATURED'),
                weeklyBoostsUsed: Number(l.weekly_boosts_used || 0),
                boostWindowStartedAt: l.boost_window_started_at || null,
                lastBoostedAt: l.last_boosted_at || null,
                createdAt: l.created_at || null,
                subscriptionExpiresAt: l.subscription_expires_at || null,
                views: stat ? stat.views : 0,
                leads: stat ? stat.leads : 0,
                img:
                  Array.isArray(l.image_gallery) &&
                  l.image_gallery[0] &&
                  !String(l.image_gallery[0]).includes('images.unsplash.com')
                    ? l.image_gallery[0]
                    : '',
                images: Array.isArray(l.image_gallery)
                  ? l.image_gallery
                      .map((u: unknown) => String(u || '').trim())
                      .filter((u: string) => u && !u.includes('images.unsplash.com'))
                      .slice(0, 5)
                  : [],
                youtubeUrl: l.youtube_url || undefined,
              };
            });
            setFleetList(() => {
              try {
                localStorage.setItem(`safarpk_fleet_${user.id}`, JSON.stringify(dbMapped));
              } catch {}
              return dbMapped;
            });
          }
        })
        .catch(() => {})
        .finally(() => setIsLoadingFleet(false));
    }
  }, [userSessionTick]);
  useEffect(() => {
    const onPartnerSync = () => setUserSessionTick((t) => t + 1);
    const poll = window.setInterval(() => {
      if (typeof document === 'undefined' || document.visibilityState === 'visible') {
        setUserSessionTick((t) => t + 1);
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

  const [operatingArea, setOperatingArea] = useState('F-10 Markaz');
  const [listerAddress, setListerAddress] = useState('Plaza 14, Main Road, F-10 Markaz');
  const [listerWebsite, setListerWebsite] = useState('https://salmanrentacar.pk');
  const [listerGoogleMaps, setListerGoogleMaps] = useState('https://maps.google.com/?q=Islamabad+F10');
  const [fleetSize, setFleetSize] = useState('3-5 Cars');

  // 3-Step Lister Ad Posting State (Matching Reference Screenshots & Prompt)
  // Step 1: Car Details
  const [carBrand, setCarBrand] = useState('Suzuki');
  const [isCustomBrand, setIsCustomBrand] = useState(false);
  const [showDetailedSpecs, setShowDetailedSpecs] = useState(false);
  const [customFeatureInput, setCustomFeatureInput] = useState('');
  const [showCustomFeatureInput, setShowCustomFeatureInput] = useState(false);
  const [customFeaturesList, setCustomFeaturesList] = useState<string[]>([]);
  const [carModel, setCarModel] = useState('Alto VXR');
  const [carYear, setCarYear] = useState('2024');
  const [carRentPerDay, setCarRentPerDay] = useState('4500');
  const [carDescription, setCarDescription] = useState(
    'Clean interior, chilled AC & heater, family driven, fuel efficient. Available for rental in Islamabad & Rawalpindi with or without driver.'
  );
  const [carDriver, setCarDriver] = useState<'WITH_DRIVER' | 'WITHOUT_DRIVER' | 'BOTH'>('BOTH');
  const [carTransmission, setCarTransmission] = useState<'AUTOMATIC' | 'MANUAL'>('MANUAL');
  const [carAcHeater, setCarAcHeater] = useState<'AC_HEATER' | 'NONE'>('AC_HEATER');
  const [carSeats, setCarSeats] = useState<number>(4);

  // Detailed Specifications & Pricing (OneClickDrive grade, optional)
  const [carWeeklyRent, setCarWeeklyRent] = useState('');
  const [carMonthlyRent, setCarMonthlyRent] = useState('');
  const [carBodyType, setCarBodyType] = useState('Hatchback');
  const [carEngineCapacity, setCarEngineCapacity] = useState('660cc');
  const [carHorsepower, setCarHorsepower] = useState('');
  const [carDoors, setCarDoors] = useState<number>(4);
  const [carBags, setCarBags] = useState('2 large bags');
  const [carMinAge, setCarMinAge] = useState('21');
  const [carDeposit, setCarDeposit] = useState('');
  const [carMileageDaily, setCarMileageDaily] = useState('');
  const [carMileageWeekly, setCarMileageWeekly] = useState('');
  const [carMileageMonthly, setCarMileageMonthly] = useState('');
  const [carExtraKmRate, setCarExtraKmRate] = useState('');
  const [carServiceScope, setCarServiceScope] = useState<'BOTH' | 'WITH_DRIVER' | 'WITHOUT_DRIVER'>('BOTH');
  const [carFuelIncluded, setCarFuelIncluded] = useState(false);
  const [carFuelKmAllowance, setCarFuelKmAllowance] = useState('');
  const [carExteriorColor, setCarExteriorColor] = useState('White');
  const [carInteriorColor, setCarInteriorColor] = useState('Grey Fabric');

  // Categorized Features
  const [selectedInteriorFeatures, setSelectedInteriorFeatures] = useState<string[]>([
    'Air Conditioning & Heating',
  ]);
  const [selectedSafetyFeatures, setSelectedSafetyFeatures] = useState<string[]>([
    'ABS with EBD',
    'Dual Front Airbags',
  ]);
  const [selectedExteriorFeatures, setSelectedExteriorFeatures] = useState<string[]>([
    'Factory Alloy Wheels',
  ]);
  const [selectedComfortFeatures, setSelectedComfortFeatures] = useState<string[]>([
    'Keyless Entry',
  ]);
  const [selectedInfotainmentFeatures, setSelectedInfotainmentFeatures] = useState<string[]>([
    'Bluetooth Audio & Calling',
  ]);

  // Step 2: Upload Photos (1 to 5 Mandatory Vehicle Pictures, Max 3MB each) & Optional YouTube Video Link
  const [carYoutubeUrl, setCarYoutubeUrl] = useState('');
  const [carImages, setCarImages] = useState<string[]>([]);
  const [newC2cImages, setNewC2cImages] = useState<string[]>([]);
  const [newC2cUploading, setNewC2cUploading] = useState(false);
  const [editVehicleUploading, setEditVehicleUploading] = useState(false);

  // Step 3: Personal Info (Matching Reference Image 1)
  const [personalFullName, setPersonalFullName] = useState('');
  const [personalPrimaryNumber, setPersonalPrimaryNumber] = useState('03102355671');
  const [personalSecondaryNumber, setPersonalSecondaryNumber] = useState('03219876543');
  const [shopName, setShopName] = useState('');
  const [personalCity, setPersonalCity] = useState('Islamabad');
  const [personalSearchLocation, setPersonalSearchLocation] = useState('Centaurus Mall, F-8, Islamabad');
  const [showGeoBanner, setShowGeoBanner] = useState(true);
  const [listerAvailableCities, setListerAvailableCities] = useState<string[]>(resolveAllowedPartnerCities());
  const [adminAllowsCustomCity, setAdminAllowsCustomCity] = useState(false);
  const [showCustomCityLister, setShowCustomCityLister] = useState(false);
  const [customCityListerInput, setCustomCityListerInput] = useState('');
  const canAddCustomCity = adminAllowsCustomCity && currentUser?.subscription?.status === 'ACTIVE';

  // Legacy Contact Info Sync
  const [listerName, setListerName] = useState('');
  const [listerPhone, setListerPhone] = useState('+92 300 1234567');
  const [listerWhatsApp, setListerWhatsApp] = useState('03102355671');
  const [listerSecondaryPhone, setListerSecondaryPhone] = useState('03219876543');

  const loadListerIntercityFromDb = React.useCallback(async (uid?: string | null) => {
    const targetId = uid || currentUser?.id;
    if (!targetId || !/^[0-9a-f-]{36}$/i.test(String(targetId))) {
      setListerIntercityRides([]);
      return;
    }
    try {
      const res = await fetch(`/api/intercity?providerId=${encodeURIComponent(targetId)}&includePaused=true`, {
        credentials: 'include',
        cache: 'no-store',
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success && Array.isArray(data.trips)) {
        setListerIntercityRides(
          data.trips.map((t: any) => {
            const rawMode = String(t.booking_mode || 'BOTH').toUpperCase();
            const rideType: 'SEAT_SHARING' | 'FULL_CAR' | 'BOTH' =
              rawMode === 'SEATS' || rawMode === 'SEAT_SHARING'
                ? 'SEAT_SHARING'
                : rawMode === 'FULL_CAR'
                ? 'FULL_CAR'
                : 'BOTH';
            const perSeat = Number(t.per_seat_fare_pkr || 1500);
            const fullOne = Number(t.full_car_fare_pkr || 0) || perSeat * Math.max(1, Number(t.total_seats || 4));
            return {
              id: String(t.id),
              op: t.operator_name || businessName || 'Fleet Partner',
              car: t.vehicle_type || 'Executive Sedan',
              fromCity: t.origin_city || 'Karachi',
              toCity: t.destination_city || 'Hyderabad',
              bag: t.baggage_allowance || '1 bag per passenger',
              time: t.schedule_label || 'Daily Departure',
              duration: t.route_via || 'Direct Highway / Motorway',
              one: fullOne,
              ret: Math.round(fullOne * 1.85),
              ver: Boolean(t.is_verified_partner),
              tags: [t.route_via || 'Direct Highway'],
              category: rideType === 'SEAT_SHARING' ? 'Seat Sharing (Carpool)' : 'Private Car (Full Vehicle)',
              phone: t.phone || listerPhone || '',
              whatsapp: (t.phone || listerWhatsApp || '').replace(/[^0-9]/g, ''),
              rideType,
              availableSeats: Number(t.available_seats ?? 3),
              totalSeats: Number(t.total_seats || 4),
              pricePerSeat: perSeat,
              departureDate: 'Daily Departure',
              departureTime: t.schedule_label || '08:30 AM',
              pickupPoint: t.pickup_point || t.origin_city,
              dropPoint: t.drop_point || t.destination_city,
              rating: Number(t.rating || 4.8),
              providerId: String(t.provider_id || targetId),
              image: Array.isArray(t.image_gallery) && t.image_gallery[0] ? String(t.image_gallery[0]) : '',
              images: Array.isArray(t.image_gallery) ? t.image_gallery.map(String).filter(Boolean).slice(0, 5) : [],
              moderationStatus: t.moderation_status || 'APPROVED',
              moderationNote: t.moderation_note || '',
              createdAt: t.created_at || new Date().toISOString(),
            } as any;
          })
        );
      }
    } catch {}
  }, [currentUser?.id, businessName, listerPhone, listerWhatsApp]);

  useEffect(() => {
    if (currentUser?.id && /^[0-9a-f-]{36}$/i.test(String(currentUser.id))) {
      loadListerIntercityFromDb(currentUser.id);
    }
  }, [currentUser?.id, loadListerIntercityFromDb]);

  const handlePublishIntercityRide = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newC2cUploading) {
      alert('Please wait for your vehicle pictures to finish uploading.');
      return;
    }
    if (newC2cImages.length < 1 || newC2cImages.length > 5) {
      alert('Please upload at least 1 vehicle picture (up to 5 pictures allowed, max 3MB each).');
      return;
    }
    try {
      const isEdit = Boolean(editingListerC2cId && /^[0-9a-f-]{36}$/i.test(editingListerC2cId));
      const cleanTime = newC2cTime.trim();
      const cleanDate = newC2cDate.trim();
      const scheduleLabel =
        cleanDate && cleanTime && !cleanTime.toLowerCase().startsWith(cleanDate.toLowerCase())
          ? `${cleanDate} · ${cleanTime}`
          : cleanTime || cleanDate;
      const res = await fetch('/api/intercity', {
        method: isEdit ? 'PATCH' : 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...(isEdit ? { id: editingListerC2cId, resubmitForApproval: true } : {}),
          originCity: newC2cFrom,
          destinationCity: newC2cTo,
          routeVia: 'Direct Highway / Motorway',
          departureTime: new Date().toISOString(),
          vehicleType: newC2cCar,
          totalSeats: Number(newC2cAvailableSeats) || 4,
          availableSeats: Number(newC2cAvailableSeats) || 3,
          perSeatFarePkr: Number(newC2cPricePerSeat) || 1500,
          fullCarFarePkr: Number(newC2cFullCarOne) || 8000,
          bookingMode: newC2cRideType,
          operatorName: businessName || listerName || 'Fleet Partner',
          phone: listerPhone || undefined,
          pickupPoint: newC2cPickup,
          dropPoint: newC2cDrop,
          scheduleLabel,
          baggageAllowance: newC2cBag,
          imageGallery: newC2cImages.slice(0, 5),
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        alert(data?.error || 'Could not publish intercity route.');
        return;
      }
      await loadListerIntercityFromDb(currentUser?.id);
      setEditingListerC2cId(null);
      setNewC2cImages([]);
      setShowAddIntercityModal(false);
      setWizardSuccessMsg(
        isEdit
          ? `⏳ Revised intercity route ${newC2cFrom} ➔ ${newC2cTo} re-submitted to Admin for approval!`
          : `⏳ Intercity route ${newC2cFrom} ➔ ${newC2cTo} submitted for Admin safety review!`
      );
      setTimeout(() => setWizardSuccessMsg(null), 4000);
    } catch {
      alert('Network error publishing intercity route.');
    }
  };

  // Step 3: Cars & Services
  const [selectedOfferTags, setSelectedOfferTags] = useState<string[]>([
    'With Driver',
    'Self-Drive',
    'Airport Pickup',
    'Wedding',
  ]);
  const [multiCars, setMultiCars] = useState<
    Array<{
      id: number;
      model: string;
      dailyRate: string;
      driverMode: 'WITH_DRIVER' | 'WITHOUT_DRIVER' | 'BOTH';
    }>
  >([
    { id: 1, model: 'Toyota Corolla Altis Grande', dailyRate: '8500', driverMode: 'BOTH' },
    { id: 2, model: 'Honda Civic Oriel Turbo', dailyRate: '14000', driverMode: 'BOTH' },
  ]);
  const [vehicleTransmission, setVehicleTransmission] = useState<'AUTOMATIC' | 'MANUAL'>('AUTOMATIC');
  const [vehicleAcMode, setVehicleAcMode] = useState<'AC_HEATER' | 'NONE'>('AC_HEATER');
  const [vehicleSeats, setVehicleSeats] = useState<number>(5);
  const [activeSuggestionIdx, setActiveSuggestionIdx] = useState<number | null>(null);

  // Step 4: Legal & Security OCR
  const [ownerCnic, setOwnerCnic] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [cnicDocPreview, setCnicDocPreview] = useState<string | null>(null);
  const [cnicFileName, setCnicFileName] = useState<string | null>(null);
  const [cnicScanState, setCnicScanState] = useState<'IDLE' | 'SCANNING' | 'SCANNED'>('IDLE');

  const [regNumber, setRegNumber] = useState('');
  const [engineNumber, setEngineNumber] = useState('');
  const [chassisNumber, setChassisNumber] = useState('');
  const [smartCardDocPreview, setSmartCardDocPreview] = useState<string | null>(null);
  const [smartCardFileName, setSmartCardFileName] = useState<string | null>(null);
  const [smartCardScanState, setSmartCardScanState] = useState<'IDLE' | 'SCANNING' | 'SCANNED'>('IDLE');

  const [poaDocPreview, setPoaDocPreview] = useState<string | null>(null);
  const [poaFileName, setPoaFileName] = useState<string | null>(null);
  const [ownershipType, setOwnershipType] = useState<'REGISTERED_OWNER' | 'AUTHORIZED_REPRESENTATIVE'>('REGISTERED_OWNER');
  const [termsAgreed, setTermsAgreed] = useState(false);

  // Step 5: About & Logo & Photos
  const [listerBio, setListerBio] = useState(
    'Reliable, clean, and inspected fleet in Islamabad & Rawalpindi. On-time doorstep delivery with Chilled AC and 24/7 road assistance.'
  );
  const [listerLogoName, setListerLogoName] = useState<string | null>('salman_rentals_logo.png');

  // Wizard Navigation
  const [wizardStep, setWizardStep] = useState(1);
  const [wizardSubmitting, setWizardSubmitting] = useState(false);
  const [photoUploadsPending, setPhotoUploadsPending] = useState(0);
  const [wizardSuccessMsg, setWizardSuccessMsg] = useState<string | null>(null);

  // Interactive Free Map Picker Modal State
  const [showMapModal, setShowMapModal] = useState(false);
  const [mapSearchTerm, setMapSearchTerm] = useState('Centaurus Mall, Islamabad');
  const [confirmedMapLocation, setConfirmedMapLocation] = useState('Centaurus Mall, F-8, Islamabad');
  const [isLocating, setIsLocating] = useState(false);

  // EDIT VEHICLE STATE & HANDLERS (FULL CRUD)
  const [editingVehicle, setEditingVehicle] = useState<any | null>(null);

  const handleOpenEditVehicle = (vehicle: any) => {
    const existingGallery = Array.isArray(vehicle.images) && vehicle.images.length > 0
      ? vehicle.images.filter(Boolean).slice(0, 5)
      : vehicle.img
        ? [vehicle.img]
        : [];
    setEditingVehicle({
      ...vehicle,
      images: existingGallery,
      img: existingGallery[0] || vehicle.img || '',
    });
  };

  const handleSaveVehicleEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingVehicle) return;
    if (editVehicleUploading) {
      alert('Please wait for your vehicle pictures to finish uploading.');
      return;
    }
    const editImages: string[] = Array.isArray(editingVehicle.images)
      ? editingVehicle.images.filter(Boolean).slice(0, 5)
      : editingVehicle.img
        ? [editingVehicle.img]
        : [];
    if (editImages.length < 1 || editImages.length > 5) {
      alert('Please upload at least 1 vehicle picture (up to 5 pictures allowed, max 3MB each).');
      return;
    }
    const wasRejected = editingVehicle.status === 'REJECTED';
    const nextListingSpecs = {
      ...(editingVehicle.listingSpecs && typeof editingVehicle.listingSpecs === 'object' ? editingVehicle.listingSpecs : {}),
      assignedDriver: editingVehicle.assignedDriver || '',
      bookingRequirement: editingVehicle.bookingRequirement || 'REQUIRED_DETAILS',
    };
    let serverUpdatedRow: any = null;
    if (currentUser && currentUser.id !== 'usr-demo-lister') {
      try {
        const res = await fetch(`/api/listings/${encodeURIComponent(editingVehicle.id)}`, {
          method: 'PATCH',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            resubmitForApproval: true,
            title: editingVehicle.title,
            registrationNumber: editingVehicle.reg,
            city: editingVehicle.city,
            pickupAddress: editingVehicle.location,
            dailyRatePkr: Number(editingVehicle.dailyRate || 0),
            weeklyRatePkr: editingVehicle.weeklyRate ? Number(editingVehicle.weeklyRate) : null,
            monthlyRatePkr: editingVehicle.monthlyRate ? Number(editingVehicle.monthlyRate) : null,
            withDriverRatePkr: Number(editingVehicle.withDriverRate || 0),
            serviceScope: editingVehicle.serviceScope || editingVehicle.driverMode || 'BOTH',
            withDriver: (editingVehicle.serviceScope || editingVehicle.driverMode || 'BOTH') !== 'WITHOUT_DRIVER',
            transmission: editingVehicle.transmission,
            description: editingVehicle.description || undefined,
            youtubeUrl: editingVehicle.youtubeUrl || null,
            imageGallery: editImages,
            listingSpecs: nextListingSpecs,
          }),
        });
        const data = await res.json().catch(() => null);
        if (!res.ok) {
          alert(data?.error || 'Could not save vehicle changes.');
          return;
        }
        serverUpdatedRow = data?.listing || null;
        // Also persist listingSpecs via /api/listings PATCH so JSONB column updates cleanly
        await fetch('/api/listings', {
          method: 'PATCH',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: editingVehicle.id,
            listingSpecs: nextListingSpecs,
          }),
        }).catch(() => {});
      } catch {
        alert('Network error while saving vehicle changes.');
        return;
      }
    }

    const nextModStatus = serverUpdatedRow?.moderation_status
      ? String(serverUpdatedRow.moderation_status).toUpperCase()
      : 'PENDING_APPROVAL';
    const nextUiStatus =
      nextModStatus === 'APPROVED'
        ? serverUpdatedRow?.is_paused
          ? 'PAUSED'
          : 'LIVE'
        : nextModStatus;

    const updatedVehicle = {
      ...editingVehicle,
      listingSpecs: nextListingSpecs,
      images: editImages,
      img: editImages[0] || '',
      status: nextUiStatus,
      isPaused: serverUpdatedRow ? Boolean(serverUpdatedRow.is_paused) : true,
      moderationNote: serverUpdatedRow?.moderation_note || '',
      pauseReason: serverUpdatedRow?.pause_reason || '',
      createdAt: serverUpdatedRow?.created_at || new Date().toISOString(),
    };
    const nextList = fleetList.map((f) => (f.id === editingVehicle.id ? updatedVehicle : f));
    setFleetList(nextList);
    if (currentUser && currentUser.id !== 'usr-demo-lister') {
      try {
        localStorage.setItem(`safarpk_fleet_${currentUser.id}`, JSON.stringify(nextList));
      } catch {}
    }
    setEditingVehicle(null);
    setWizardSuccessMsg(
      nextModStatus === 'APPROVED'
        ? '✅ Vehicle details & photos updated and published LIVE!'
        : wasRejected
          ? '⏳ Revised vehicle re-submitted to Admin for approval! Safety review completes within 24 working hours.'
          : '⏳ Vehicle updates saved and sent to Admin for safety review (within 24 working hours).'
    );
    setTimeout(() => setWizardSuccessMsg(null), 4500);
  };

  // Existing Fleet
  const [fleetList, setFleetList] = useState<any[]>([]);

  // Lister Employed Driver / Captain Team
  const [listerDriverTeam, setListerDriverTeam] = useState<any[]>([]);

  const [showAddListerDriverModal, setShowAddListerDriverModal] = useState(false);
  const [newListerDriverName, setNewListerDriverName] = useState('');
  const [newListerDriverPhone, setNewListerDriverPhone] = useState('');
  const [newListerDriverCnic, setNewListerDriverCnic] = useState('');
  const [newListerDriverLicense, setNewListerDriverLicense] = useState('HTV Commercial Captain');
  const [newListerDriverAssignVehicle, setNewListerDriverAssignVehicle] = useState('');

  // Add Driver to Lister Fleet Handler (persisted in Neon DB /api/fleet-drivers)
  const handleAddListerDriverSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newListerDriverName || !newListerDriverPhone) return;

    const targetVeh = fleetList.find(
      (f) =>
        `${f.title} (${f.reg})` === newListerDriverAssignVehicle ||
        (f.reg && f.reg !== 'Pending' && newListerDriverAssignVehicle.includes(f.reg)) ||
        newListerDriverAssignVehicle.includes(f.title)
    );
    const resolvedVehicleLabel = targetVeh ? `${targetVeh.title} (${targetVeh.reg})` : (newListerDriverAssignVehicle || 'Unassigned / Pool Reserve');

    let savedId = `ldrv-${Date.now()}`;
    try {
      const res = await fetch('/api/fleet-drivers', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: newListerDriverName,
          phone: newListerDriverPhone,
          cnic: newListerDriverCnic || undefined,
          licenseCategory: newListerDriverLicense,
          assignedVehicleId: targetVeh ? String(targetVeh.id) : undefined,
          assignedVehicleLabel: resolvedVehicleLabel,
          status: 'ACTIVE',
        }),
      });
      const d = await res.json().catch(() => null);
      if (res.ok && d?.driver?.id) savedId = String(d.driver.id);
    } catch {}

    const newDrv = {
      id: savedId,
      name: newListerDriverName,
      phone: newListerDriverPhone,
      cnic: newListerDriverCnic || '35201-XXXXXXX-X',
      licenseCategory: newListerDriverLicense,
      assignedVehicleId: targetVeh ? String(targetVeh.id) : '',
      assignedVehicleTitle: resolvedVehicleLabel,
      status: 'AVAILABLE',
      rating: 5.0,
      tripsCompleted: 0,
    };

    setListerDriverTeam([...listerDriverTeam, newDrv]);

    if (targetVeh) {
      const nextSpecs = {
        ...(targetVeh.listingSpecs && typeof targetVeh.listingSpecs === 'object' ? targetVeh.listingSpecs : {}),
        assignedDriver: newListerDriverName,
      };
      setFleetList(
        fleetList.map((f) =>
          f.id === targetVeh.id ? { ...f, assignedDriver: newListerDriverName, listingSpecs: nextSpecs } : f
        )
      );
      if (/^[0-9a-f-]{36}$/i.test(String(targetVeh.id))) {
        fetch('/api/listings', {
          method: 'PATCH',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: targetVeh.id, listingSpecs: nextSpecs }),
        }).catch(() => {});
      }
    }

    setShowAddListerDriverModal(false);
    setNewListerDriverName('');
    setNewListerDriverPhone('');
    setNewListerDriverCnic('');
  };

  // Seating calculator helper
  const getSuggestedSeats = (modelName: string): number => {
    const combined = modelName.toLowerCase();
    if (combined.includes('hiace') || combined.includes('coaster') || combined.includes('cabin')) return 13;
    if (combined.includes('apv') || combined.includes('bolan')) return 9;
    if (combined.includes('prado') || combined.includes('fortuner') || combined.includes('br-v') || combined.includes('v8')) return 7;
    if (combined.includes('alto') || combined.includes('cultus') || combined.includes('mira')) return 4;
    return 5;
  };

  // Toggle Service Tag
  const handleToggleTag = (tag: string) => {
    if (selectedOfferTags.includes(tag)) {
      setSelectedOfferTags(selectedOfferTags.filter((t) => t !== tag));
    } else {
      setSelectedOfferTags([...selectedOfferTags, tag]);
    }
  };

  // Multi-car Handlers
  const handleAddCarRow = () => {
    setMultiCars([
      ...multiCars,
      {
        id: Date.now(),
        model: 'Toyota Corolla',
        dailyRate: '8000',
        driverMode: 'BOTH',
      },
    ]);
  };

  const handleUpdateCarRow = (id: number, field: string, val: any) => {
    setMultiCars(
      multiCars.map((c) => {
        if (c.id === id) {
          const updated = { ...c, [field]: val };
          if (field === 'model') {
            setVehicleSeats(getSuggestedSeats(val));
          }
          return updated;
        }
        return c;
      })
    );
  };

  const handleRemoveCarRow = (id: number) => {
    if (multiCars.length <= 1) return;
    setMultiCars(multiCars.filter((c) => c.id !== id));
  };

  // Geolocation Trigger
  const handleUseCurrentLocation = () => {
    setIsLocating(true);
    if ('geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setIsLocating(false);
          const locStr = `${personalCity || operatingCity} (GPS: ${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)})`;
          setMapSearchTerm(locStr);
        },
        () => {
          setIsLocating(false);
          setMapSearchTerm(`${personalCity || operatingCity} Central Area, Pakistan`);
        }
      );
    } else {
      setIsLocating(false);
    }
  };

  // Confirm Location Picker (Matching Reference Image 2)
  const handleConfirmLocation = () => {
    setConfirmedMapLocation(mapSearchTerm);
    setPersonalSearchLocation(mapSearchTerm);
    setOperatingArea(mapSearchTerm);
    setListerGoogleMaps(`https://maps.google.com/?q=${encodeURIComponent(mapSearchTerm)}`);
    setShowMapModal(false);
  };

  // CNIC File Upload (Real /api/upload to safarpk/documents)
  const handleCnicFileUpload = async (file: File) => {
    setCnicScanState('SCANNING');
    setCnicFileName(file.name);
    setPhotoUploadsPending((n) => n + 1);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('folder', 'safarpk/documents');
      fd.append('documentType', 'CNIC');
      if (ownerCnic.trim()) fd.append('documentNumber', ownerCnic.trim());
      const res = await fetch('/api/upload', { method: 'POST', credentials: 'include', body: fd });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.secureUrl) {
        alert(data?.error || 'Could not upload CNIC document. Please try a JPG, PNG, WebP, or PDF under 3MB.');
        setCnicScanState('IDLE');
        setCnicFileName(null);
        return;
      }
      setCnicDocPreview(data.secureUrl);
      setCnicScanState('SCANNED');
      if (!ownerName) setOwnerName(personalFullName || '');
    } catch {
      alert('Network error uploading CNIC document.');
      setCnicScanState('IDLE');
    } finally {
      setPhotoUploadsPending((n) => Math.max(0, n - 1));
    }
  };

  // Vehicle Smart Card Upload (Real /api/upload to safarpk/documents)
  const handleSmartCardFileUpload = async (file: File) => {
    setSmartCardScanState('SCANNING');
    setSmartCardFileName(file.name);
    setPhotoUploadsPending((n) => n + 1);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('folder', 'safarpk/documents');
      fd.append('documentType', 'SMART_CARD');
      if (regNumber.trim()) fd.append('documentNumber', regNumber.trim().toUpperCase());
      const res = await fetch('/api/upload', { method: 'POST', credentials: 'include', body: fd });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.secureUrl) {
        alert(data?.error || 'Could not upload vehicle registration card. Please try a JPG, PNG, WebP, or PDF under 3MB.');
        setSmartCardScanState('IDLE');
        setSmartCardFileName(null);
        return;
      }
      setSmartCardDocPreview(data.secureUrl);
      setSmartCardScanState('SCANNED');
    } catch {
      alert('Network error uploading Smart Card document.');
      setSmartCardScanState('IDLE');
    } finally {
      setPhotoUploadsPending((n) => Math.max(0, n - 1));
    }
  };

  // Power of Attorney Upload
  const handlePoaFileUpload = (file?: File) => {
    setPoaFileName(file ? file.name : 'power_of_attorney_stamped.pdf');
    if (file) {
      const url = URL.createObjectURL(file);
      setPoaDocPreview(url);
    } else {
      setPoaDocPreview('https://images.unsplash.com/photo-1450133064473-71024230f91b?w=400&auto=format&fit=crop&q=80');
    }
  };

  const [draftRestoredNotice, setDraftRestoredNotice] = useState(false);
  const draftLoadedRef = React.useRef(false);

  // Restore listing form auto-draft on mount
  useEffect(() => {
    if (typeof window === 'undefined' || draftLoadedRef.current) return;
    draftLoadedRef.current = true;
    try {
      const uid = getActiveUser()?.id || 'guest';
      const raw = localStorage.getItem(`safarpk_lister_ad_draft_${uid}`);
      if (!raw) return;
      const d = JSON.parse(raw);
      if (d.carBrand !== undefined) setCarBrand(d.carBrand);
      if (d.carModel !== undefined) setCarModel(d.carModel);
      if (d.carYear !== undefined) setCarYear(d.carYear);
      if (d.carRentPerDay !== undefined) setCarRentPerDay(d.carRentPerDay);
      if (d.carWeeklyRent !== undefined) setCarWeeklyRent(d.carWeeklyRent);
      if (d.carMonthlyRent !== undefined) setCarMonthlyRent(d.carMonthlyRent);
      if (d.carDescription !== undefined) setCarDescription(d.carDescription);
      if (d.carDriver !== undefined) setCarDriver(d.carDriver);
      if (d.carTransmission !== undefined) setCarTransmission(d.carTransmission);
      if (d.carAcHeater !== undefined) setCarAcHeater(d.carAcHeater);
      if (d.carSeats !== undefined) setCarSeats(d.carSeats);
      if (Array.isArray(d.photoUrls)) {
        const restored = d.photoUrls
          .filter((u: unknown): u is string => typeof u === 'string' && Boolean(u) && !u.startsWith('https://images.unsplash.com/') && !/^(data|blob):/i.test(u))
          .slice(0, 5);
        setCarImages(restored);
      }
      setDraftRestoredNotice(true);
    } catch {}
  }, []);

  // Auto-save listing form draft whenever fields change
  useEffect(() => {
    if (typeof window === 'undefined' || !draftLoadedRef.current) return;
    try {
      const uid = currentUser?.id || getActiveUser()?.id || 'guest';
      localStorage.setItem(
        `safarpk_lister_ad_draft_${uid}`,
        JSON.stringify({
          carBrand,
          carModel,
          carYear,
          carRentPerDay,
          carWeeklyRent,
          carMonthlyRent,
          carDescription,
          carDriver,
          carTransmission,
          carAcHeater,
          carSeats,
          photoUrls: carImages.slice(0, 5),
        })
      );
    } catch {}
  }, [
    currentUser?.id,
    carBrand,
    carModel,
    carYear,
    carRentPerDay,
    carWeeklyRent,
    carMonthlyRent,
    carDescription,
    carDriver,
    carTransmission,
    carAcHeater,
    carSeats,
    carImages,
  ]);

  const clearListingDraft = () => {
    if (typeof window === 'undefined') return;
    try {
      const uid = currentUser?.id || getActiveUser()?.id || 'guest';
      localStorage.removeItem(`safarpk_lister_ad_draft_${uid}`);
      setDraftRestoredNotice(false);
    } catch {}
  };

  // Publish Listing Handler (Supporting 3-Step Streamlined Flow & Double-Gate Approval)
  const handlePublishVehicle = (isDraft: boolean) => {
    if (photoUploadsPending > 0) {
      alert('Please wait for your photos to finish uploading before posting the listing.');
      return;
    }
    const validPhotos = carImages.filter((url) => Boolean(url && !/^(data|blob):/i.test(url))).slice(0, 5);
    if (validPhotos.length < 1) {
      alert('Please upload at least 1 vehicle picture (up to 5 pictures allowed, max 3MB each).');
      setWizardStep(2);
      return;
    }
    if (carImages.length > 5) {
      alert('Maximum 5 pictures are allowed per vehicle listing.');
      setWizardStep(2);
      return;
    }

    clearListingDraft();
    if (!isDraft) {
      const isListerCnicMandatory = isDocMandatoryForRole('LISTER', 'cnic', country?.code || 'PK');
      const isListerOwnerCardMandatory = isDocMandatoryForRole('LISTER', 'owner_card', country?.code || 'PK');
      if (isListerCnicMandatory && !ownerCnic && !currentUser?.cnicFrontUrl) {
        alert('⚠️ National ID (CNIC) is marked mandatory by platform administration. Please upload your CNIC before publishing.');
        setWizardStep(2);
        return;
      }
      if (isListerOwnerCardMandatory && !regNumber && !smartCardDocPreview && !currentUser?.carOwnerCardUploaded) {
        alert('⚠️ Car Owner Card / Excise Smart Card is marked mandatory by platform administration. Please upload vehicle documents before publishing.');
        setWizardStep(2);
        return;
      }
    }

    setWizardSubmitting(true);
    setTimeout(() => {
      const hasActiveSub = currentUser?.subscription?.status === 'ACTIVE';
      // If user has no active subscription or chooses draft, strictly save as DRAFT/PAUSED
      const vehicleStatus = (!hasActiveSub || isDraft) ? 'DRAFT' : 'PENDING_APPROVAL';
      const allGalleryUrls = carImages
        .filter((url): url is string => Boolean(url && !/^(data|blob):/i.test(url)))
        .slice(0, 5);
      const vehicleImg = allGalleryUrls[0] || '';

      const cleanPlate = regNumber.trim().toUpperCase();
      const mergedFeatures = Array.from(
        new Set([
          ...selectedInteriorFeatures,
          ...selectedSafetyFeatures,
          ...selectedExteriorFeatures,
          ...selectedComfortFeatures,
          ...selectedInfotainmentFeatures,
          ...customFeaturesList,
        ].map((f) => String(f || '').trim()).filter(Boolean))
      );
      const assignedDrvLabel =
        (carDriver || carServiceScope) === 'WITHOUT_DRIVER'
          ? 'Self-Drive Only'
          : (listerDriverTeam[0]?.name || 'Company Chauffeur');

      const wizardListingSpecs = {
        bodyType: carBodyType || 'Sedan',
        acMode: carAcHeater,
        fuelIncluded: Boolean(carFuelIncluded),
        fuelKmAllowance: carFuelIncluded && carFuelKmAllowance ? carFuelKmAllowance : null,
        mileageDaily: carMileageDaily ? (carMileageDaily.includes('km') ? carMileageDaily : `${carMileageDaily} km / day`) : null,
        mileageWeekly: carWeeklyRent && carMileageWeekly ? (carMileageWeekly.includes('km') ? carMileageWeekly : `${carMileageWeekly} km / week`) : null,
        mileageMonthly: carMonthlyRent && carMileageMonthly ? (carMileageMonthly.includes('km') ? carMileageMonthly : `${carMileageMonthly} km / month`) : null,
        extraKmRate: carExtraKmRate ? `PKR ${carExtraKmRate} / km` : null,
        deposit: carDeposit ? Number(carDeposit) : null,
        engineCapacity: carEngineCapacity || null,
        horsepower: carHorsepower ? `${carHorsepower} HP` : null,
        doors: carDoors || 4,
        bags: carBags || '2 large bags',
        minAge: carMinAge ? Number(carMinAge) : 21,
        exteriorColor: carExteriorColor || null,
        interiorColor: carInteriorColor || null,
        assignedDriver: assignedDrvLabel,
        bookingRequirement: 'REQUIRED_DETAILS',
      };

      const newVehicle = {
        id: `f-${Date.now()}`,
        title: `${carBrand} ${carModel} ${carYear}`,
        reg: cleanPlate || 'Pending',
        city: personalCity || operatingCity,
        dailyRate: Number(carRentPerDay) || 4500,
        withDriverRate: (Number(carRentPerDay) || 4500) + 2500,
        weeklyRate: carWeeklyRent ? Number(carWeeklyRent) : undefined,
        monthlyRate: carMonthlyRent ? Number(carMonthlyRent) : undefined,
        bodyType: carBodyType || 'Sedan',
        serviceScope: carServiceScope,
        fuelIncluded: carFuelIncluded,
        fuelKmAllowance: carFuelIncluded && carFuelKmAllowance ? carFuelKmAllowance : undefined,
        mileageDaily: carMileageDaily ? (carMileageDaily.includes('km') ? carMileageDaily : `${carMileageDaily} km / day`) : undefined,
        mileageWeekly: carWeeklyRent && carMileageWeekly ? (carMileageWeekly.includes('km') ? carMileageWeekly : `${carMileageWeekly} km / week`) : undefined,
        mileageMonthly: carMonthlyRent && carMileageMonthly ? (carMileageMonthly.includes('km') ? carMileageMonthly : `${carMileageMonthly} km / month`) : undefined,
        extraKmRate: carExtraKmRate ? `PKR ${carExtraKmRate} / km` : undefined,
        extraKmRateNum: carExtraKmRate ? Number(carExtraKmRate.replace(/\D/g, '')) || undefined : undefined,
        deposit: carDeposit ? Number(carDeposit) : undefined,
        insuranceIncluded: true,
        insuranceType: 'Comprehensive Insurance Included',
        engineCapacity: carEngineCapacity || undefined,
        horsepower: carHorsepower ? `${carHorsepower} HP` : undefined,
        doors: carDoors || 4,
        bags: carBags || '2 large bags',
        minAge: carMinAge ? Number(carMinAge) : 21,
        exteriorColor: carExteriorColor || undefined,
        interiorColor: carInteriorColor || undefined,
        interiorFeatures: selectedInteriorFeatures.length > 0 ? selectedInteriorFeatures : undefined,
        safetyFeatures: selectedSafetyFeatures.length > 0 ? selectedSafetyFeatures : undefined,
        exteriorFeatures: selectedExteriorFeatures.length > 0 ? selectedExteriorFeatures : undefined,
        comfortFeatures: selectedComfortFeatures.length > 0 ? selectedComfortFeatures : undefined,
        infotainmentFeatures:
          selectedInfotainmentFeatures.length > 0 ? selectedInfotainmentFeatures : undefined,
        features: mergedFeatures,
        listingSpecs: wizardListingSpecs,
        bookingRequirement: 'REQUIRED_DETAILS',
        status: vehicleStatus,
        isPaused: !hasActiveSub || isDraft,
        pauseReason: !hasActiveSub ? 'Awaiting Active Subscription Payment' : undefined,
        isFeatured: Boolean(!isDraft && hasActiveSub && publishAsFeatured),
        adTier: !isDraft && hasActiveSub && publishAsFeatured ? 'FEATURED' : 'NORMAL',
        weeklyBoostsUsed: 0,
        boostWindowStartedAt: null,
        createdAt: new Date().toISOString(),
        views: 0,
        leads: 0,
        img: vehicleImg,
        images: allGalleryUrls,
        youtubeUrl: carYoutubeUrl && isValidYouTubeUrl(carYoutubeUrl) ? carYoutubeUrl.trim() : undefined,
        driverMode: carDriver,
        transmission: carTransmission === 'AUTOMATIC' ? 'Automatic' : 'Manual',
        acMode: carAcHeater,
        seats: carSeats,
        assignedDriver: assignedDrvLabel,
        registrationNumber: cleanPlate || undefined,
        chassisNumber: chassisNumber.trim() || undefined,
        engineNumber: engineNumber.trim() || undefined,
        exciseLocked: Boolean(smartCardDocPreview),
        smartCardUrl: smartCardDocPreview && !smartCardDocPreview.startsWith('blob:') ? smartCardDocPreview : undefined,
        shopName: shopName || businessName,
        location: personalSearchLocation || confirmedMapLocation,
        phone: personalPrimaryNumber || listerWhatsApp,
      };

      const updated = [newVehicle, ...fleetList];
      setFleetList(updated);
      if (currentUser && currentUser.id !== 'usr-demo-lister') {
        try {
          localStorage.setItem(`safarpk_fleet_${currentUser.id}`, JSON.stringify(updated));
        } catch (e) {}

        // Persist Step 3 personal & showroom info to Neon DB users table
        fetch('/api/profile', {
          method: 'PATCH',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fullName: personalFullName || undefined,
            businessName: shopName || businessName || undefined,
            city: personalCity || operatingCity || undefined,
            showroomAddress: personalSearchLocation || confirmedMapLocation || undefined,
            gpsLocation: personalSearchLocation || confirmedMapLocation || undefined,
          }),
        }).catch(() => {});

        fetch('/api/listings', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: newVehicle.title,
            brand: carBrand || newVehicle.title.split(' ')[0] || 'Toyota',
            model: carModel || newVehicle.title.split(' ').slice(1).join(' ') || 'Sedan',
            modelYear: Number(carYear) || 2024,
            category: carBodyType || 'Sedan',
            registrationNumber: cleanPlate || null,
            smartCardDocUrl: newVehicle.smartCardUrl || null,
            city: newVehicle.city,
            pickupAddress: newVehicle.location,
            dailyRatePkr: newVehicle.dailyRate,
            weeklyRatePkr: carWeeklyRent ? Number(carWeeklyRent) : undefined,
            monthlyRatePkr: carMonthlyRent ? Number(carMonthlyRent) : undefined,
            withDriverRatePkr: newVehicle.withDriverRate,
            serviceScope: carDriver || carServiceScope || 'BOTH',
            withDriver: (carDriver || carServiceScope) !== 'WITHOUT_DRIVER',
            transmission: newVehicle.transmission,
            fuelType: 'Petrol',
            seats: Number(carSeats) || 5,
            color: newVehicle.exteriorColor || null,
            features: mergedFeatures,
            listingSpecs: wizardListingSpecs,
            description: carDescription || undefined,
            imageGallery: allGalleryUrls,
            youtubeUrl: newVehicle.youtubeUrl || null,
            isDraft: Boolean(isDraft || !hasActiveSub),
            wantFeatured: Boolean(!isDraft && hasActiveSub && publishAsFeatured),
            adTier: !isDraft && hasActiveSub && publishAsFeatured ? 'FEATURED' : 'NORMAL',
          }),
        })
          .then(async (r) => {
            const resData = await r.json().catch(() => null);
            if (!r.ok || !resData?.listing) {
              setFleetList((prev) => {
                const rolledBack = prev.filter((item) => item.id !== newVehicle.id);
                try {
                  localStorage.setItem(`safarpk_fleet_${currentUser.id}`, JSON.stringify(rolledBack));
                } catch {}
                return rolledBack;
              });
              alert(resData?.error || '⚠️ Failed to save listing to database. Please check fields and try again.');
              return;
            }
            const srv = resData.listing;
            const srvStatus =
              srv.moderation_status === 'APPROVED'
                ? (srv.is_paused ? 'PAUSED' : 'LIVE')
                : (srv.moderation_status || 'PENDING_APPROVAL');
            setFleetList((prev) => {
              const synced = prev.map((item) =>
                item.id === newVehicle.id
                  ? {
                      ...item,
                      id: srv.id,
                      status: srvStatus,
                      isFeatured: Boolean(srv.is_featured || srv.ad_tier === 'FEATURED'),
                      adTier: srv.ad_tier || 'NORMAL',
                      createdAt: srv.created_at || new Date().toISOString(),
                    }
                  : item
              );
              try {
                localStorage.setItem(`safarpk_fleet_${currentUser.id}`, JSON.stringify(synced));
              } catch {}
              return synced;
            });
            setPublishAsFeatured(false);
            setCarImages([]);
          })
          .catch(() => {});
      }

      // Synchronize Lister profile details
      if (shopName) setBusinessName(shopName);
      if (personalFullName) setListerName(personalFullName);
      if (personalPrimaryNumber) setListerWhatsApp(personalPrimaryNumber);
      if (personalSecondaryNumber) setListerSecondaryPhone(personalSecondaryNumber);
      if (personalCity) setOperatingCity(personalCity);
      if (personalSearchLocation) setOperatingArea(personalSearchLocation);

      setWizardSubmitting(false);

      if (isDraft) {
        setWizardSuccessMsg('💾 Saved as Draft in your Fleet Roster!');
        setActiveTab('fleet');
      } else if (!hasActiveSub) {
        setWizardSuccessMsg('⚠️ Vehicle saved as Draft / Paused! Active subscription is required before listings can be published LIVE.');
        setShowSubscriptionRequiredModal(true);
        setActiveTab('fleet');
      } else {
        setWizardSuccessMsg(`✅ Vehicle "${carBrand} ${carModel}" saved! Submitted for ${brandName} quality verification before going LIVE.`);
        setActiveTab('fleet');
      }
      setTimeout(() => {
        setWizardSuccessMsg(null);
        setWizardStep(1);
      }, 2000);
    }, 700);
  };

  if (!authReady) {
    return <DashboardPageSkeleton />;
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans pb-32 md:pb-0">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 bg-white/90 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link href="/" className="flex items-center gap-2">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-500 text-white flex items-center justify-center font-black text-lg shadow-sm">
                {brandName.charAt(0).toUpperCase()}
              </div>
              <span className="font-extrabold text-xl text-slate-900 tracking-tight">{brandName}</span>
            </Link>
            <span className="hidden sm:inline-block text-xs font-semibold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
              Lister & Fleet Partner Desk
            </span>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3">
            <NotificationBellButton activeUser={currentUser} />
            <Link
              href="/"
              className="text-xs font-bold px-3 py-1.5 rounded-xl text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 transition"
            >
              <span className="hidden sm:inline">← Public Marketplace</span>
              <span className="sm:hidden">← Market</span>
            </Link>
            <div className="flex items-center gap-2 pl-2 border-l border-slate-200">
              <div className="w-8 h-8 rounded-full bg-emerald-700 text-white font-bold text-xs flex items-center justify-center shadow">
                🏢
              </div>
              <div className="hidden md:block text-left text-xs">
                <div className="flex items-center gap-1.5">
                  <span className="font-bold text-slate-900 leading-tight">{businessName}</span>
                  <BlueVerifiedBadge verified={isVerifiedPartner} showText size={13} />
                </div>
                <span className="text-[10px] text-slate-500 font-semibold">{operatingCity} · Fleet Partner</span>
              </div>
            </div>
          </div>
        </div>
        <MobilePullToRefresh />
        <OfflineStatusBanner />
      </header>

      {/* Main Workspace Layout */}
      <div className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 py-4 sm:py-6 grid grid-cols-1 lg:grid-cols-4 gap-4 sm:gap-6">
        {/* Mobile App Navigation Bar (Horizontal Scrollable Chips with zero clutter) */}
        <div className="lg:hidden col-span-1 space-y-2.5">
          <div className="p-3 bg-white/95 backdrop-blur-md rounded-2xl border border-slate-200/90 shadow-2xs flex items-center justify-between">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center text-base font-black shrink-0">
                🏢
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <h3 className="font-heading font-extrabold text-xs text-slate-900 truncate">{businessName}</h3>
                  <BlueVerifiedBadge verified={isVerifiedPartner} showText size={12} />
                </div>
                <span className="text-[10px] text-slate-500 font-bold block truncate">{operatingCity} · Fleet Partner</span>
              </div>
            </div>
            <span
              className={`text-[9px] font-black px-2 py-0.5 rounded-full border shrink-0 ${
                currentUser?.subscription?.status === 'ACTIVE'
                  ? 'text-emerald-700 bg-emerald-50 border-emerald-200'
                  : currentUser?.subscription?.status === 'PENDING_APPROVAL'
                  ? 'text-amber-800 bg-amber-50 border-amber-300'
                  : 'text-slate-600 bg-slate-100 border-slate-300'
              }`}
            >
              {currentUser?.subscription?.status === 'ACTIVE'
                ? 'Pro Fleet'
                : currentUser?.subscription?.status === 'PENDING_APPROVAL'
                ? 'Pending'
                : 'Unsubscribed'}
            </span>
          </div>

          {/* Grouped Native Mobile App Hub (4 Logical Fleet Pillars + Sub-Section Tray — All 10 Options Accessible Without Clutter) */}
          <MobileDashboardNavHub
            tone="emerald"
            activeTab={activeTab}
            onSelectTab={(tabId) => setActiveTab(tabId as any)}
            groups={
              [
                {
                  id: 'overview_group',
                  label: 'Overview',
                  icon: Car,
                  items: [{ id: 'overview', label: 'Overview', icon: Car }],
                },
                {
                  id: 'fleet_group',
                  label: 'Fleet',
                  icon: PlusCircle,
                  badge: fleetList.length,
                  items: [
                    { id: 'fleet', label: 'My Vehicles', icon: Car, badge: fleetList.length },
                    { id: 'add_vehicle', label: '+ Add Car', icon: PlusCircle },
                    { id: 'availability', label: 'Calendar', icon: Clock },
                    { id: 'team', label: 'Drivers', icon: Users },
                  ],
                },
                {
                  id: 'leads_group',
                  label: 'Bookings',
                  icon: Calendar,
                  items: [
                    { id: 'requests', label: 'Requests', icon: Calendar },
                    { id: 'ledger', label: 'Sales Log', icon: BookOpen },
                    { id: 'analytics', label: 'Leads & Clicks', icon: BarChart2 },
                  ],
                },
                {
                  id: 'business_group',
                  label: 'Business',
                  icon: Building2,
                  items: [
                    { id: 'profile', label: 'Storefront', icon: Building2 },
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

        {/* Desktop Sidebar Nav */}
        <aside className="hidden lg:block space-y-3 sticky top-20 self-start">
          <div className="p-4 bg-white rounded-2xl border border-slate-200 mb-4 shadow-xs">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-800 flex items-center justify-center text-xl font-bold">
                🚗
              </div>
              <div>
                <div className="flex items-center gap-1.5 flex-wrap">
                  <h3 className="font-bold text-sm text-slate-900">{businessName}</h3>
                  <BlueVerifiedBadge verified={isVerifiedPartner} showText size={13} />
                </div>
                <span className="text-[11px] text-slate-500 block">{listerName} (Manager)</span>
                <span
                  className={`text-[10px] font-bold px-2 py-0.5 rounded border inline-block mt-0.5 ${
                    currentUser?.subscription?.status === 'ACTIVE'
                      ? 'text-emerald-700 bg-emerald-50 border-emerald-200'
                      : currentUser?.subscription?.status === 'PENDING_APPROVAL'
                      ? 'text-amber-800 bg-amber-50 border-amber-300'
                      : 'text-rose-700 bg-rose-50 border-rose-200'
                  }`}
                >
                  {currentUser?.subscription?.planName ||
                    (currentUser?.subscription?.status === 'ACTIVE'
                      ? 'Pro Fleet Plan'
                      : currentUser?.subscription?.status === 'PENDING_APPROVAL'
                      ? 'Pending Approval'
                      : 'Unsubscribed')}
                </span>
              </div>
            </div>
          </div>

          <nav className="bg-white rounded-2xl border border-slate-200 p-2 space-y-1 shadow-xs text-xs font-semibold">
            {[
              { id: 'overview', label: 'Fleet Overview', icon: Car },
              { id: 'fleet', label: 'My Vehicles Roster', icon: Car, badge: fleetList.length },
              { id: 'analytics', label: 'Ad Analytics & Leads', icon: BarChart2, badge: 'Live' },
              { id: 'add_vehicle', label: '+ Add New Vehicle', icon: PlusCircle },
              { id: 'requests', label: 'Customer Requests', icon: Calendar },
              { id: 'ledger', label: 'Sales Log & Customer Finder', icon: BookOpen },
              { id: 'availability', label: 'Availability Calendar', icon: Clock },
              { id: 'subscription', label: 'Billing & Invoices', icon: Receipt, badge: currentUser?.subscription?.status === 'ACTIVE' ? 'Active' : undefined },
              { id: 'profile', label: 'Business Profile & Map', icon: Building2 },
              { id: 'team', label: 'Team & Drivers', icon: Users },
              { id: 'settings', label: 'Lister Settings', icon: Settings },
            ].map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id as any)}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl transition cursor-pointer ${
                    active
                      ? 'bg-[#0B6B4F] text-white shadow-sm font-bold'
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
                        active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-700'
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

        {/* Tab Canvas */}
        <main className="lg:col-span-3 space-y-6">
          <DashboardTabScrollAnchor activeTab={activeTab} />
          <SubscriptionExtensionCelebration />
          {/* SUBSCRIPTION GATEWAY & PROMOTIONAL BANNER (gated until live DB subscription loads; hidden on Billing tab) */}
          {activeTab !== 'subscription' && !isLoadingSubscription && currentUser && (!currentUser.subscription || currentUser.subscription.status === 'UNSUBSCRIBED') && (
            <div className="p-4 bg-gradient-to-r from-amber-500/10 via-emerald-500/10 to-amber-500/10 border-2 border-emerald-600/30 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-sm">
                  <Sparkles className="w-5 h-5 text-white" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h4 className="font-extrabold text-sm text-slate-900">
                      Welcome, {businessName}! Activate Your Fleet Listing Quota
                    </h4>
                    <span className="px-2 py-0.5 rounded text-[10px] font-black bg-amber-100 text-amber-800 border border-amber-300">
                      Subscription Pass Required
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 mt-0.5">
                    You can create and manage your vehicle drafts right now. To publish vehicles live on the marketplace and receive direct customer calls, please select an active subscription pass.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => window.location.assign('/subscription')}
                className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black shadow-md transition cursor-pointer shrink-0"
              >
                ⚡ Choose Package & Unlock Quota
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
                      ⏳ Subscription Payment Under {brandName} Verification
                    </h4>
                    <span className="px-2 py-0.2 rounded text-[9px] font-bold bg-amber-200 text-amber-900">
                      Ref: {currentUser.subscription.paymentRef || 'Submitted'}
                    </span>
                  </div>
                  <p className="text-[11px] text-amber-800 mt-0.5">
                    Your payment receipt for &ldquo;{currentUser.subscription.planName}&rdquo; has been submitted. Your vehicles are safely drafted and will go LIVE automatically once approved.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('subscription')}
                className="px-3.5 py-1.5 bg-amber-200 hover:bg-amber-300 text-amber-900 rounded-xl text-xs font-bold shrink-0"
              >
                View Status
              </button>
            </div>
          )}

          {/* TAB 1: OVERVIEW */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              <ListerOverview
                businessName={businessName}
                operatingCity={operatingCity}
                statusMessage={
                  currentUser?.subscription?.status === 'ACTIVE'
                    ? `Your fleet is currently LIVE in ${operatingCity}. Direct booking leads and online booking requests appear instantly below.`
                    : currentUser?.subscription?.status === 'PENDING_APPROVAL'
                    ? 'Your subscription payment receipt is under review. Your vehicles are saved as Draft / Paused until approved.'
                    : `Your subscription is inactive. Your vehicles are saved as Draft / Paused. Please activate a subscription package to publish your fleet live in ${operatingCity}.`
                }
                onNavigate={(tab) => setActiveTab(tab as typeof activeTab)}
              />

              <FeaturedUpsellBanner
                tone="emerald"
                isSubscribed={currentUser?.subscription?.status === 'ACTIVE'}
                isVerifiedPartner={isVerifiedPartner}
                featuredQuota={featuredQuotaLimit}
                usedFeaturedCount={fleetList.filter((f) => Boolean(f.isFeatured)).length}
                weeklyBoostQuota={weeklyBoostQuotaLimit}
                subscriptionExpiresAt={currentUser?.subscription?.validUntil || null}
                featuredExpiresAt={featuredExpiresAtIso}
              />

              <DashboardStoreWidget
                type="STORE"
                identifier={businessName}
                userId={currentUser?.id}
                isSubscribed={currentUser?.subscription?.status === 'ACTIVE'}
                subtitle="Send one encrypted showroom link to WhatsApp or walk-in clients so they can browse your full inventory, photos, and pricing without sending car pictures one by one."
              />
            </div>
          )}

          {/* TAB 2: FLEET ROSTER */}
          {activeTab === 'fleet' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs space-y-4">
              {(() => {
                const activeQuotaLimit = Number(currentUser?.subscription?.quota || 2);
                const usedQuotaCount = fleetList.filter((f) => f.status !== 'REJECTED').length;
                const quotaReached = currentUser?.subscription?.status === 'ACTIVE' && usedQuotaCount >= activeQuotaLimit;
                return (
                  <>
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
                      <div>
                        <h3 className="font-extrabold text-base text-slate-900">
                          My Vehicles Roster ({usedQuotaCount} / {activeQuotaLimit} Quota Used)
                        </h3>
                        <p className="text-xs text-slate-500">Currently active and inspected rental fleet.</p>
                      </div>
                      {quotaReached ? (
                        <Link
                          href={`/subscription?upgrade=true&minQuota=${activeQuotaLimit + 1}`}
                          className="px-4 py-2 bg-amber-500 hover:bg-amber-600 text-slate-950 rounded-xl text-xs font-extrabold transition shadow-sm"
                        >
                          ⚡ Limit Reached — Upgrade Package
                        </Link>
                      ) : (
                        <button
                          onClick={() => setActiveTab('add_vehicle')}
                          className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition shadow-sm cursor-pointer"
                        >
                          + Add Vehicle
                        </button>
                      )}
                    </div>
                    {quotaReached && (
                      <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-300 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                        <div className="text-amber-950">
                          <strong>Listing Limit Reached ({usedQuotaCount}/{activeQuotaLimit}):</strong> Your existing live vehicles remain active and will not be paused. Upgrade your package to post more vehicles!
                        </div>
                        <Link
                          href={`/subscription?upgrade=true&minQuota=${activeQuotaLimit + 1}`}
                          className="px-3.5 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold shrink-0 text-center"
                        >
                          Upgrade &amp; Pay →
                        </Link>
                      </div>
                    )}
                  </>
                );
              })()}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {isLoadingFleet ? (
                  [1, 2].map((sk) => (
                    <div key={sk} className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200 animate-pulse space-y-2.5">
                      <div className="flex items-start gap-3">
                        <div className="w-16 h-16 rounded-xl bg-slate-200 shrink-0" />
                        <div className="flex-1 space-y-1.5">
                          <div className="h-4 w-40 bg-slate-200 rounded" />
                          <div className="h-3 w-28 bg-slate-200 rounded" />
                          <div className="h-3 w-20 bg-slate-200 rounded" />
                        </div>
                      </div>
                      <div className="h-7 w-full bg-slate-200 rounded-xl" />
                    </div>
                  ))
                ) : fleetList.length === 0 ? (
                  <div className="md:col-span-2 p-8 text-center rounded-2xl bg-slate-50 border border-dashed border-slate-300 text-xs text-slate-500">
                    No vehicles added yet. Click &ldquo;+ Add Vehicle&rdquo; above to publish your first listing.
                  </div>
                ) : (
                fleetList.map((f) => (
                  <div key={f.id} className="p-3 sm:p-3.5 bg-white rounded-2xl border border-slate-200 hover:border-emerald-300 transition shadow-2xs flex flex-col justify-between space-y-2.5">
                    <div className="space-y-2">
                      {/* Top: Compact Thumbnail + Info */}
                      <div className="flex items-start gap-2.5">
                        <div className="relative w-16 h-16 sm:w-20 sm:h-16 shrink-0 rounded-xl overflow-hidden bg-[#E9F3EE] border border-slate-200 flex items-center justify-center">
                          {f.img && !String(f.img).includes('images.unsplash.com') ? (
                            <img
                              src={f.img}
                              alt={f.title}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <Car className="w-6 h-6 text-[#0B6B4F]" />
                          )}
                          {Array.isArray(f.images) && f.images.length > 1 && (
                            <span className="absolute bottom-1 right-1 px-1 py-0.2 rounded bg-slate-900/75 text-white text-[9px] font-bold">
                              +{f.images.length - 1}
                            </span>
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-1.5">
                            <h4 className="font-extrabold text-xs sm:text-sm text-slate-900 truncate">{f.title}</h4>
                            <span
                              className={`shrink-0 px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                                f.status === 'LIVE'
                                  ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                                  : f.status === 'REJECTED'
                                  ? 'bg-rose-100 text-rose-800 border border-rose-200'
                                  : f.status === 'PENDING_APPROVAL'
                                  ? 'bg-amber-100 text-amber-800 border border-amber-300'
                                  : 'bg-slate-200 text-slate-700'
                              }`}
                            >
                              {f.status === 'REJECTED' ? 'Needs Revision' : f.status === 'PENDING_APPROVAL' ? 'In Review' : f.status}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500 mt-0.5">
                            <span className="font-mono font-bold px-1.5 py-0.2 rounded bg-slate-100 border border-slate-200 text-slate-800 text-[10px]">
                              {f.reg}
                            </span>
                            <span>📍 {f.city}</span>
                            <span className="font-extrabold text-[#0B6B4F]">PKR {formatPKR(f.dailyRate)}/day</span>
                          </div>

                          <div className="flex items-center justify-between gap-1.5 text-[10px] text-slate-500 mt-1">
                            <span className="truncate">
                              👨‍✈️ <strong className="text-slate-700">{f.assignedDriver || 'Self-Drive'}</strong>
                            </span>
                            <span className="text-emerald-700 font-bold shrink-0">
                              {f.views} Views · {f.leads} Leads
                            </span>
                          </div>
                        </div>
                      </div>

                      {f.status === 'PENDING_APPROVAL' && (
                        <ListingApprovalCountdown createdAt={(f as any).createdAt} compact themeTone="emerald" />
                      )}

                      {(f.status === 'LIVE' || f.status === 'PAUSED') && (
                        <ListingLiveStatusStrip
                          themeTone="emerald"
                          subscriptionExpiresAt={(f as any).subscriptionExpiresAt || currentUser?.subscription?.validUntil || null}
                          isPaused={f.status === 'PAUSED' || Boolean(f.isPaused)}
                          compact
                        />
                      )}

                      {f.status === 'REJECTED' && (
                        <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-[11px] text-rose-900 space-y-0.5">
                          <div className="font-bold">❌ Needs Revision: {(f as any).moderationNote || (f as any).pauseReason || 'Did not meet listing requirements.'}</div>
                          <p className="text-[10px] text-rose-700 font-medium">
                            Edit vehicle details/photos and save to re-submit to Admin for approval.
                          </p>
                        </div>
                      )}
                    </div>

                    {/* Actions Toolbar */}
                    <div className="grid grid-cols-3 gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => handleOpenEditVehicle(f)}
                        className="py-1.5 px-2 text-xs font-bold rounded-xl border border-emerald-600 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 transition flex items-center justify-center gap-1 cursor-pointer shadow-2xs"
                      >
                        <Edit3 className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                        <span>Edit</span>
                      </button>
                      {f.status === 'REJECTED' ? (
                        <button
                          type="button"
                          onClick={() => handleOpenEditVehicle(f)}
                          className="py-1.5 px-2 text-xs font-extrabold rounded-xl bg-[#0B6B4F] hover:bg-[#08513C] text-white transition flex items-center justify-center gap-1 cursor-pointer shadow-2xs truncate"
                          title="Edit & re-submit this vehicle for Admin approval"
                        >
                          <RefreshCw className="w-3.5 h-3.5 shrink-0" />
                          <span>Re-submit</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={f.status === 'PENDING_APPROVAL'}
                          onClick={() => {
                            if (f.status === 'PENDING_APPROVAL') return;
                            const isActivating = f.status !== 'LIVE';
                            if (isActivating && currentUser?.subscription?.status !== 'ACTIVE') {
                              setShowSubscriptionRequiredModal(true);
                              setWizardSuccessMsg('⚠️ Active subscription required to make listings LIVE. Please activate your subscription pass or contact support.');
                              setTimeout(() => setWizardSuccessMsg(null), 4000);
                              return;
                            }
                            const nextStatus = f.status === 'LIVE' ? 'PAUSED' : 'LIVE';
                            const updated = fleetList.map((item) =>
                              item.id === f.id ? { ...item, status: nextStatus } : item
                            );
                            setFleetList(updated);
                            if (currentUser && currentUser.id !== 'usr-demo-lister') {
                              try {
                                localStorage.setItem(`safarpk_fleet_${currentUser.id}`, JSON.stringify(updated));
                              } catch (e) {}
                              fetch(`/api/listings/${encodeURIComponent(f.id)}`, {
                                method: 'PATCH',
                                credentials: 'include',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({ isPaused: nextStatus !== 'LIVE' }),
                              }).catch(() => {});
                            }
                          }}
                          className="py-1.5 px-2 text-xs font-bold rounded-xl border border-slate-300 bg-white hover:bg-slate-100 transition cursor-pointer text-center truncate disabled:opacity-60 disabled:cursor-not-allowed"
                        >
                          {f.status === 'PENDING_APPROVAL'
                            ? '⏳ In Review'
                            : f.status === 'LIVE'
                            ? 'Pause'
                            : 'Activate'}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          if (confirm(`Delete listing "${f.title}" (${f.reg}) from your fleet roster?`)) {
                            const remaining = fleetList.filter((item) => item.id !== f.id);
                            setFleetList(remaining);
                            if (currentUser && currentUser.id !== 'usr-demo-lister') {
                              try {
                                localStorage.setItem(`safarpk_fleet_${currentUser.id}`, JSON.stringify(remaining));
                              } catch {}
                              fetch(`/api/listings/${encodeURIComponent(f.id)}`, {
                                method: 'DELETE',
                                credentials: 'include',
                              }).catch(() => {});
                            }
                          }
                        }}
                        className="py-1.5 px-2 bg-white text-rose-600 border border-slate-200 rounded-xl hover:bg-rose-50 transition cursor-pointer flex items-center justify-center gap-1"
                        title="Delete vehicle"
                      >
                        <Trash2 className="w-3.5 h-3.5 shrink-0" />
                        <span>Delete</span>
                      </button>

                      {/* Featured Ad Toggle & Weekly Boost (Works immediately on PENDING_APPROVAL & LIVE listings!) */}
                      {(() => {
                        if (featuredQuotaLimit <= 0) return null;
                        const isItemFeatured = Boolean((f as any).isFeatured || f.adTier === 'FEATURED');
                        const usedFeatured = fleetList.filter((item: any) => Boolean(item.isFeatured || item.adTier === 'FEATURED')).length;
                        const canFeatureMore = usedFeatured < featuredQuotaLimit;
                        const isPendingReview = f.status === 'PENDING_APPROVAL';
                        if (f.status !== 'LIVE' && !isPendingReview) return null;

                        const windowStartMs = (f as any).boostWindowStartedAt
                          ? new Date((f as any).boostWindowStartedAt).getTime()
                          : 0;
                        const windowExpired = !windowStartMs || Date.now() - windowStartMs >= 7 * 86_400_000;
                        const usedBoosts = windowExpired ? 0 : Number((f as any).weeklyBoostsUsed || 0);
                        const remainingBoosts = Math.max(0, weeklyBoostQuotaLimit - usedBoosts);
                        const showBoostBtn = !isPendingReview && isItemFeatured && weeklyBoostQuotaLimit > 0;

                        return (
                          <>
                            {(isItemFeatured || canFeatureMore) && (
                              <button
                                type="button"
                                onClick={async () => {
                                  const nextFeat = !isItemFeatured;
                                  const res = await fetch(`/api/listings/${encodeURIComponent(f.id)}`, {
                                    method: 'PATCH',
                                    credentials: 'include',
                                    headers: { 'Content-Type': 'application/json' },
                                    body: JSON.stringify({ isFeatured: nextFeat }),
                                  });
                                  const data = await res.json().catch(() => null);
                                  if (!res.ok || !data?.success) {
                                    setWizardSuccessMsg(`⚠️ ${data?.error || 'Could not update Featured status.'}`);
                                    setTimeout(() => setWizardSuccessMsg(null), 4000);
                                    return;
                                  }
                                  setFleetList((prev) =>
                                    prev.map((item) =>
                                      item.id === f.id
                                        ? { ...item, isFeatured: nextFeat, adTier: nextFeat ? 'FEATURED' : 'NORMAL' }
                                        : item
                                    )
                                  );
                                  setWizardSuccessMsg(
                                    nextFeat
                                      ? isPendingReview
                                        ? `★ "${f.title}" queued as Featured #1 right after approval!`
                                        : `★ "${f.title}" is now Featured with Blue Verified Badge at #1!`
                                      : `Removed "${f.title}" from Featured slot.`
                                  );
                                  setTimeout(() => setWizardSuccessMsg(null), 4000);
                                }}
                                className={`${showBoostBtn ? 'col-span-2' : 'col-span-3'} py-1.5 px-2.5 rounded-xl text-xs font-extrabold transition cursor-pointer flex items-center justify-center gap-1.5 ${
                                  isItemFeatured
                                    ? 'bg-amber-500 hover:bg-amber-600 text-white shadow-xs'
                                    : 'bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-300'
                                }`}
                              >
                                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                                <span className="truncate">
                                  {isItemFeatured
                                    ? isPendingReview
                                      ? `★ Queued Featured #1 (${usedFeatured}/${featuredQuotaLimit})`
                                      : `★ Featured (${usedFeatured}/${featuredQuotaLimit})`
                                    : isPendingReview
                                    ? `★ Queue as Featured (${usedFeatured}/${featuredQuotaLimit})`
                                    : `★ Make Featured (${usedFeatured}/${featuredQuotaLimit})`}
                                </span>
                              </button>
                            )}

                            {showBoostBtn && (
                              <button
                                type="button"
                                disabled={remainingBoosts <= 0}
                                onClick={async () => {
                                  const res = await fetch(`/api/listings/${encodeURIComponent(f.id)}`, {
                                    method: 'PATCH',
                                    credentials: 'include',
                                    headers: { 'Content-Type': 'application/json' },
                                    body: JSON.stringify({ boostAction: true }),
                                  });
                                  const data = await res.json().catch(() => null);
                                  if (!res.ok || !data?.success) {
                                    setWizardSuccessMsg(`⚠️ ${data?.error || 'Could not boost listing.'}`);
                                    setTimeout(() => setWizardSuccessMsg(null), 4500);
                                    return;
                                  }
                                  setFleetList((prev) =>
                                    prev.map((item) =>
                                      item.id === f.id
                                        ? {
                                            ...item,
                                            weeklyBoostsUsed: data.weeklyBoostsUsed,
                                            boostWindowStartedAt: data.listing?.boost_window_started_at || new Date().toISOString(),
                                            lastBoostedAt: data.listing?.last_boosted_at || new Date().toISOString(),
                                          }
                                        : item
                                    )
                                  );
                                  setWizardSuccessMsg(
                                    `🚀 "${f.title}" boosted to #1! (${data.remainingBoosts}/${data.weeklyBoostQuota} weekly boosts left)`
                                  );
                                  setTimeout(() => setWizardSuccessMsg(null), 4500);
                                }}
                                className="col-span-1 py-1.5 px-2 rounded-xl text-xs font-extrabold transition cursor-pointer flex items-center justify-center gap-1 bg-sky-600 hover:bg-sky-700 text-white shadow-xs disabled:opacity-50 disabled:cursor-not-allowed"
                                title="Boost this Featured listing back to #1 in fair sequence"
                              >
                                <span>🚀 Boost ({remainingBoosts}/{weeklyBoostQuotaLimit})</span>
                              </button>
                            )}
                          </>
                        );
                      })()}
                    </div>
                  </div>
                )))}
              </div>
            </div>
          )}

          {/* TAB 2A: INTERCITY ROUTES & SEAT SHARING CARPOOL */}
          {activeTab === 'intercity' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs space-y-6">
              {/* Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-blue-600 animate-pulse" />
                    <h3 className="font-extrabold text-base text-slate-900">
                      Intercity Routes & Seat Sharing (Carpool)
                    </h3>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Post scheduled city-to-city trips with Seat Sharing (per-seat carpool) or full private car bookings.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAddIntercityModal(true)}
                  className="px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition shadow-sm flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                >
                  <PlusCircle className="w-4 h-4" />
                  <span>+ Post New Intercity Route</span>
                </button>
              </div>

              {/* Informational Callout */}
              <div className="p-4 bg-blue-50/70 border border-blue-200 rounded-2xl flex items-start gap-3">
                <Navigation className="w-5 h-5 text-blue-700 shrink-0 mt-0.5" />
                <div className="text-xs text-blue-900 leading-relaxed space-y-1">
                  <p className="font-bold">How City-to-City Intercity Works on Rido:</p>
                  <p className="text-blue-800">
                    <strong>1. Seat Sharing (Carpool):</strong> Traveling with spare seats (e.g. Karachi ➔ Hyderabad or Lahore ➔ Islamabad)? Set a per-seat fare (e.g. Rs. 1,500/seat) and number of available seats. Passengers can call or WhatsApp to join.
                  </p>
                  <p className="text-blue-800">
                    <strong>2. Full Private Car:</strong> Offering a private vehicle with driver for families or executives? Set one-way and return fares.
                  </p>
                  <p className="text-blue-800">
                    <strong>3. Both:</strong> Allow passengers to book individual spare seats OR rent the entire vehicle for their group.
                  </p>
                </div>
              </div>

              {/* Active Published Routes List */}
              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                  <span>Your Published Intercity Routes ({listerIntercityRides.length})</span>
                  <span className="text-emerald-600 font-medium">Live on Rido Marketplace</span>
                </div>

                {listerIntercityRides.length > 0 ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {listerIntercityRides.map((r) => (
                      <div key={r.id} className="p-4 bg-slate-50 border border-slate-200 rounded-2xl space-y-3 hover:border-blue-300 transition">
                        <div className="flex items-center justify-between">
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-[#E0EAFF] text-[#1D3A8A]">
                            <Navigation className="w-3.5 h-3.5" />
                            <span>{r.fromCity} ➔ {r.toCity}</span>
                          </span>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                            r.rideType === 'SEAT_SHARING'
                              ? 'bg-emerald-100 text-emerald-800'
                              : r.rideType === 'FULL_CAR'
                              ? 'bg-blue-100 text-blue-800'
                              : 'bg-purple-100 text-purple-800'
                          }`}>
                            {r.rideType === 'SEAT_SHARING'
                              ? `👥 Seat Sharing (${r.availableSeats} open)`
                              : r.rideType === 'FULL_CAR'
                              ? '🚗 Full Private Car'
                              : '✨ Seats & Full Car'}
                          </span>
                        </div>

                        <div>
                          <h4 className="font-bold text-sm text-slate-900">{r.car}</h4>
                          <p className="text-xs text-slate-500 mt-0.5">
                            {r.departureTime || r.time}
                          </p>
                        </div>

                        {(r as any).moderationStatus === 'PENDING_APPROVAL' && (
                          <ListingApprovalCountdown createdAt={(r as any).createdAt} compact themeTone="emerald" />
                        )}
                        {(r as any).moderationStatus === 'APPROVED' && (
                          <ListingLiveStatusStrip
                            themeTone="emerald"
                            subscriptionExpiresAt={currentUser?.subscription?.validUntil || null}
                            isPaused={Boolean((r as any).isPaused)}
                            compact
                          />
                        )}
                        {(r as any).moderationStatus === 'REJECTED' && (
                          <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-900 space-y-1">
                            <div>
                              <strong>Rejected:</strong> {(r as any).moderationNote || 'Did not meet safety guidelines.'}
                            </div>
                            <p className="text-[10.5px] text-rose-700">
                              Edit your route details or vehicle pictures and save to re-submit to Admin for approval.
                            </p>
                          </div>
                        )}

                        {/* Pricing details */}
                        <div className="grid grid-cols-2 gap-2 p-2.5 bg-white rounded-xl border border-slate-200 text-center">
                          {r.rideType !== 'FULL_CAR' && (
                            <div>
                              <span className="text-[10px] text-slate-400 block font-bold uppercase">Per Seat</span>
                              <span className="text-xs font-black text-emerald-700">Rs. {r.pricePerSeat?.toLocaleString('en-US') || '1,500'}</span>
                            </div>
                          )}
                          {r.rideType !== 'SEAT_SHARING' && (
                            <div className={r.rideType === 'BOTH' ? 'border-l border-slate-100' : 'col-span-2'}>
                              <span className="text-[10px] text-slate-400 block font-bold uppercase">Full Car Fare</span>
                              <span className="text-xs font-black text-blue-900">{formatPKR(r.one)}</span>
                            </div>
                          )}
                        </div>

                        <div className="text-[11px] text-slate-600 space-y-0.5 border-t border-slate-200/60 pt-2">
                          <p className="truncate"><strong>Pickup:</strong> {r.pickupPoint || r.fromCity}</p>
                          <p className="truncate"><strong>Drop:</strong> {r.dropPoint || r.toCity}</p>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/60 text-xs">
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingListerC2cId(String(r.id));
                                setNewC2cFrom(r.fromCity || 'Karachi');
                                setNewC2cTo(r.toCity || 'Hyderabad');
                                setNewC2cRideType((r.rideType as any) || 'BOTH');
                                setNewC2cCar(r.car || 'Executive Sedan');
                                setNewC2cPricePerSeat(Number(r.pricePerSeat || 1500));
                                setNewC2cAvailableSeats(Number(r.availableSeats || 3));
                                setNewC2cFullCarOne(Number(r.one || 8000));
                                const rawSched = String(r.departureTime || r.time || '08:30 AM');
                                const schedParts = rawSched.split(/\s*[·•]\s*/).filter(Boolean);
                                setNewC2cDate(schedParts.length > 1 ? schedParts[0] : 'Daily Departure');
                                setNewC2cTime(schedParts.length > 1 ? schedParts.slice(1).join(' · ') : rawSched);
                                setNewC2cPickup(r.pickupPoint || '');
                                setNewC2cDrop(r.dropPoint || '');
                                setNewC2cBag(r.bag || '1 bag per passenger');
                                setNewC2cImages(
                                  Array.isArray((r as any).images)
                                    ? (r as any).images.slice(0, 5)
                                    : (r as any).image
                                      ? [(r as any).image]
                                      : []
                                );
                                setShowAddIntercityModal(true);
                              }}
                              className={`px-2.5 py-1 rounded-lg font-bold inline-flex items-center gap-1 cursor-pointer transition ${
                                (r as any).moderationStatus === 'REJECTED'
                                  ? 'bg-[#0B6B4F] hover:bg-[#08513C] text-white'
                                  : 'bg-emerald-50 border border-emerald-300 text-emerald-800 hover:bg-emerald-100'
                              }`}
                            >
                              {(r as any).moderationStatus === 'REJECTED' ? (
                                <>
                                  <RefreshCw className="w-3 h-3" />
                                  <span>Edit &amp; Re-submit</span>
                                </>
                              ) : (
                                <>
                                  <Edit3 className="w-3 h-3" />
                                  <span>Edit</span>
                                </>
                              )}
                            </button>
                            {(r as any).moderationStatus === 'APPROVED' && (
                              <Link
                                href={`/city-to-city/${r.id}`}
                                className="text-blue-600 hover:underline font-bold"
                              >
                                View Live ➔
                              </Link>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={async () => {
                              if (/^[0-9a-f-]{36}$/i.test(String(r.id))) {
                                await fetch(`/api/intercity?id=${encodeURIComponent(r.id)}`, {
                                  method: 'DELETE',
                                  credentials: 'include',
                                }).catch(() => {});
                                setListerIntercityRides((prev) => prev.filter((item) => item.id !== r.id));
                              } else {
                                deleteCustomCityRide(r.id);
                              }
                            }}
                            className="text-rose-600 hover:text-rose-800 font-bold flex items-center gap-1 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Remove</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="p-8 text-center bg-slate-50 border border-dashed border-slate-300 rounded-2xl space-y-2">
                    <Navigation className="w-8 h-8 text-slate-400 mx-auto" />
                    <p className="text-sm font-bold text-slate-700">No Custom Intercity Routes Published Yet</p>
                    <p className="text-xs text-slate-500 max-w-md mx-auto">
                      Click below to post your first route (e.g. Karachi ➔ Hyderabad or Lahore ➔ Islamabad) with seat sharing or whole vehicle booking.
                    </p>
                    <button
                      type="button"
                      onClick={() => setShowAddIntercityModal(true)}
                      className="mt-2 px-4 py-2 bg-blue-600 text-white rounded-xl text-xs font-bold hover:bg-blue-700 transition cursor-pointer"
                    >
                      + Post Intercity Route
                    </button>
                  </div>
                )}
              </div>

              {/* POST INTERCITY ROUTE MODAL */}
              {showAddIntercityModal && (
                <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
                  <div className="rido-app-sheet bg-white rounded-t-3xl sm:rounded-3xl border border-slate-200 shadow-2xl sm:max-w-xl w-full max-h-[92dvh] sm:max-h-[88vh] flex flex-col overflow-hidden">
                    <div className="w-10 h-1.5 rounded-full bg-slate-200 mx-auto mt-2.5 sm:hidden shrink-0" />
                    <div className="px-5 py-4 flex items-center justify-between border-b border-slate-100 shrink-0 bg-white">
                      <div>
                        <h3 className="font-extrabold text-base text-slate-900">
                          {editingListerC2cId ? 'Edit & Re-submit Intercity Route' : 'Post New Intercity Route'}
                        </h3>
                        <p className="text-xs text-slate-500">Select any departure &amp; destination city across Pakistan</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingListerC2cId(null);
                          setShowAddIntercityModal(false);
                        }}
                        className="w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center cursor-pointer shrink-0"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    <form onSubmit={handlePublishIntercityRide} className="flex flex-col flex-1 min-h-0 text-xs">
                      <div className="p-5 overflow-y-auto flex-1 space-y-4 rido-scroll-emerald">
                        {/* From City & To City (All Pakistan Cities) */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <PakistanCityPicker
                            label="From (Departure City)"
                            value={newC2cFrom}
                            onChange={(city) => setNewC2cFrom(city)}
                            excludeCity={newC2cTo}
                            themeTone="emerald"
                            placeholder="Select departure city"
                          />
                          <PakistanCityPicker
                            label="To (Destination City)"
                            value={newC2cTo}
                            onChange={(city) => setNewC2cTo(city)}
                            excludeCity={newC2cFrom}
                            themeTone="emerald"
                            placeholder="Select destination city"
                          />
                        </div>

                        {/* Ride / Booking Offering */}
                        <div>
                          <label className="font-bold text-slate-700 block mb-1">Booking Model *</label>
                          <div className="grid grid-cols-3 gap-2">
                            {[
                              { id: 'SEAT_SHARING', label: 'Seat Sharing Only', desc: 'Per seat price' },
                              { id: 'FULL_CAR', label: 'Full Car Only', desc: 'Private trip' },
                              { id: 'BOTH', label: 'Both Options', desc: 'Seats or full car' },
                            ].map((opt) => (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() => setNewC2cRideType(opt.id as any)}
                                className={`p-2.5 rounded-xl border text-center transition cursor-pointer ${
                                  newC2cRideType === opt.id
                                    ? 'bg-emerald-50 border-[#0B6B4F] text-[#0B6B4F] font-extrabold shadow-2xs'
                                    : 'bg-slate-50 border-slate-200 text-slate-700 font-medium'
                                }`}
                              >
                                <span className="block font-bold">{opt.label}</span>
                                <span className="text-[10px] text-slate-500">{opt.desc}</span>
                              </button>
                            ))}
                          </div>
                        </div>

                        {/* Fares & Seats based on Selection */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 bg-slate-50 rounded-2xl border border-slate-200">
                          {newC2cRideType !== 'FULL_CAR' && (
                            <>
                              <div>
                                <label className="font-bold text-slate-700 block mb-1">Price Per Seat (PKR) *</label>
                                <input
                                  type="number"
                                  value={newC2cPricePerSeat}
                                  onChange={(e) => setNewC2cPricePerSeat(Number(e.target.value))}
                                  placeholder="1500"
                                  required
                                  className="w-full h-10 px-3 bg-white border border-slate-200 rounded-xl font-bold text-emerald-700 font-mono"
                                />
                              </div>
                              <div>
                                <label className="font-bold text-slate-700 block mb-1">Available Seats *</label>
                                <select
                                  value={newC2cAvailableSeats}
                                  onChange={(e) => setNewC2cAvailableSeats(Number(e.target.value))}
                                  className="w-full h-10 px-3 bg-white border border-slate-200 rounded-xl font-bold"
                                >
                                  <option value={1}>1 Seat Available</option>
                                  <option value={2}>2 Seats Available</option>
                                  <option value={3}>3 Seats Available</option>
                                  <option value={4}>4 Seats Available</option>
                                  <option value={6}>6 Seats (SUV / MPV)</option>
                                  <option value={10}>10+ Seats (Hiace / Coaster)</option>
                                </select>
                              </div>
                            </>
                          )}
                          {newC2cRideType !== 'SEAT_SHARING' && (
                            <>
                              <div>
                                <label className="font-bold text-slate-700 block mb-1">Full Car One-Way (PKR) *</label>
                                <input
                                  type="number"
                                  value={newC2cFullCarOne}
                                  onChange={(e) => setNewC2cFullCarOne(Number(e.target.value))}
                                  placeholder="8500"
                                  required
                                  className="w-full h-10 px-3 bg-white border border-slate-200 rounded-xl font-bold font-mono"
                                />
                              </div>
                              <div>
                                <label className="font-bold text-slate-700 block mb-1">Full Car Return Trip (PKR)</label>
                                <input
                                  type="number"
                                  value={newC2cFullCarRet}
                                  onChange={(e) => setNewC2cFullCarRet(Number(e.target.value))}
                                  placeholder="15000"
                                  className="w-full h-10 px-3 bg-white border border-slate-200 rounded-xl font-bold font-mono"
                                />
                              </div>
                            </>
                          )}
                        </div>

                        {/* Car Details & Schedule */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="font-bold text-slate-700 block mb-1">Vehicle Model *</label>
                            <input
                              type="text"
                              value={newC2cCar}
                              onChange={(e) => setNewC2cCar(e.target.value)}
                              placeholder="e.g. Honda City 1.2 · Chilled AC"
                              required
                              className="w-full h-10 px-3 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                            />
                          </div>
                          <div>
                            <label className="font-bold text-slate-700 block mb-1">Departure Schedule *</label>
                            <input
                              type="text"
                              value={newC2cTime}
                              onChange={(e) => setNewC2cTime(e.target.value)}
                              placeholder="e.g. 08:30 AM Daily or Flexible"
                              required
                              className="w-full h-10 px-3 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                            />
                          </div>
                        </div>

                        {/* Mandatory 1–5 Vehicle Photos for Intercity Route */}
                        <VehiclePhotoGalleryUploader
                          images={newC2cImages}
                          onChange={setNewC2cImages}
                          themeTone="emerald"
                          label="Intercity Vehicle Pictures (1 to 5 Mandatory) *"
                          helperText="Customers want to see the actual vehicle they will travel in. Upload 1 to 5 clear pictures (max 3MB each, iPhone HEIC & PDF supported)."
                          onUploadingChange={setNewC2cUploading}
                          compact
                        />

                        {/* Pickup & Drop Points */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="font-bold text-slate-700 block mb-1">Pickup Point in {newC2cFrom || 'Origin'}</label>
                            <input
                              type="text"
                              value={newC2cPickup}
                              onChange={(e) => setNewC2cPickup(e.target.value)}
                              placeholder={`e.g. Main Terminal / Toll Plaza (${newC2cFrom || 'Origin'})`}
                              className="w-full h-10 px-3 bg-slate-50 border border-slate-200 rounded-xl"
                            />
                          </div>
                          <div>
                            <label className="font-bold text-slate-700 block mb-1">Drop-off Point in {newC2cTo || 'Destination'}</label>
                            <input
                              type="text"
                              value={newC2cDrop}
                              onChange={(e) => setNewC2cDrop(e.target.value)}
                              placeholder={`e.g. City Center / Interchange (${newC2cTo || 'Destination'})`}
                              className="w-full h-10 px-3 bg-slate-50 border border-slate-200 rounded-xl"
                            />
                          </div>
                        </div>
                      </div>

                      {/* Sticky Actions */}
                      <div className="px-5 py-3.5 bg-slate-50/95 border-t border-slate-100 flex items-center justify-end gap-2.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingListerC2cId(null);
                            setShowAddIntercityModal(false);
                          }}
                          className="h-10 px-4 border border-slate-200 bg-white rounded-xl text-slate-700 font-bold hover:bg-slate-50 cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          disabled={newC2cUploading}
                          className="h-10 px-5 bg-[#0B6B4F] hover:bg-[#08513C] disabled:opacity-60 text-white rounded-xl font-bold shadow-md cursor-pointer flex items-center gap-1.5"
                        >
                          <Check className="w-4 h-4" />
                          <span>
                            {newC2cUploading
                              ? 'Uploading Photos...'
                              : editingListerC2cId
                                ? 'Save & Re-submit for Approval'
                                : 'Publish Route to Marketplace'}
                          </span>
                        </button>
                      </div>
                    </form>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 2B: CAR RENTAL AD ANALYTICS & LEADS HUB */}
          {activeTab === 'analytics' && (
            <div className="space-y-6">
              <AnalyticsReportHub
                role="LISTER"
                themeTone="emerald"
                viewerName={businessName}
                viewerPhone={listerPhone}
                allowExport={currentUser?.subscription?.status === 'ACTIVE'}
                allowClaim={false}
              />
            </div>
          )}

          {/* TAB 3: ADD VEHICLE WIZARD (STREAMLINED 3-STEP PROCESS) */}
          {activeTab === 'add_vehicle' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-extrabold text-base text-slate-900">Rent Out Your Car in Just 3 Simple Steps</h3>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                      ✓ Auto-Draft Saved
                    </span>
                    {draftRestoredNotice && (
                      <button
                        type="button"
                        onClick={clearListingDraft}
                        className="text-[10px] font-bold text-slate-500 hover:text-rose-600 underline cursor-pointer"
                      >
                        Clear Draft
                      </button>
                    )}
                  </div>
                  <p className="text-xs text-slate-500">
                    Share car details, upload photos, and start earning — it’s that easy!
                  </p>
                </div>
                <button
                  onClick={() => setActiveTab('fleet')}
                  className="text-xs font-bold text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  ✕ Cancel
                </button>
              </div>

              {wizardSuccessMsg && (
                <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl text-emerald-800 text-xs font-bold text-center">
                  {wizardSuccessMsg}
                </div>
              )}

              {/* 3 Simple Steps Header */}
              <div className="grid grid-cols-3 gap-2 text-center text-xs font-bold">
                {[
                  { num: 1, label: '1. Enter Your Car Details' },
                  { num: 2, label: '2. Upload Photos' },
                  { num: 3, label: '3. Enter Your Personal Info' },
                ].map((s) => (
                  <button
                    key={s.num}
                    type="button"
                    onClick={() => setWizardStep(s.num)}
                    className={`py-3 px-2 rounded-xl transition text-xs font-bold cursor-pointer ${
                      wizardStep === s.num
                        ? 'bg-emerald-600 text-white shadow-sm'
                        : wizardStep > s.num
                        ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                        : 'bg-slate-100 text-slate-400'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>

              {/* ========================================================================= */}
              {/* STEP 1: ENTER YOUR CAR DETAILS                                            */}
              {/* ========================================================================= */}
              {wizardStep === 1 && (
                <div className="space-y-5 text-xs">
                  <div>
                    <h4 className="font-bold text-sm text-slate-900">Quick Vehicle Essentials</h4>
                    <p className="text-[11px] text-slate-500">Enter vehicle name, registration plate, model year &amp; daily rent. Weekly/monthly &amp; extra specs are optional. Photos are uploaded in Step 2.</p>
                  </div>

                  {/* Make / Brand */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="font-bold text-slate-700">Make / Brand *</label>
                      <button
                        type="button"
                        onClick={() => {
                          setIsCustomBrand(!isCustomBrand);
                          if (!isCustomBrand) setCarBrand('');
                        }}
                        className="text-[11px] font-bold text-emerald-700 hover:text-emerald-800 flex items-center gap-1 cursor-pointer"
                      >
                        <PlusCircle className="w-3.5 h-3.5" />
                        <span>{isCustomBrand ? 'Choose from brand list' : '+ Add Custom Brand'}</span>
                      </button>
                    </div>

                    {/* Quick top brand pills */}
                    <div className="flex flex-wrap gap-1.5 mb-2">
                      {['Suzuki', 'Toyota', 'Honda', 'KIA', 'Hyundai'].map((b) => (
                        <button
                          key={b}
                          type="button"
                          onClick={() => {
                            setIsCustomBrand(false);
                            setCarBrand(b);
                            if (b === 'Suzuki') {
                              setCarModel('Alto VXR');
                              setCarSeats(4);
                            } else if (b === 'Toyota') {
                              setCarModel('Corolla Altis');
                              setCarSeats(5);
                            } else if (b === 'Honda') {
                              setCarModel('Civic Oriel');
                              setCarSeats(5);
                            }
                          }}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold transition border cursor-pointer ${
                            !isCustomBrand && carBrand === b
                              ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                              : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                          }`}
                        >
                          {b}
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() => {
                          setIsCustomBrand(true);
                          setCarBrand('');
                        }}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition border cursor-pointer ${
                          isCustomBrand
                            ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                            : 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                        }`}
                      >
                        + Other / Custom
                      </button>
                    </div>

                    {/* Dropdown or Custom Input */}
                    {isCustomBrand ? (
                      <div className="space-y-1">
                        <input
                          type="text"
                          value={carBrand}
                          onChange={(e) => setCarBrand(e.target.value)}
                          placeholder="Type custom brand name (e.g. BYD, Deepal, Baic, GWM...)"
                          className="w-full p-2.5 bg-slate-50 border border-emerald-400 rounded-xl font-bold text-slate-900 outline-none focus:ring-2 focus:ring-emerald-500/20"
                          required
                          autoFocus
                        />
                        <p className="text-[10px] text-slate-500">Enter any local, imported, or custom vehicle manufacturer.</p>
                      </div>
                    ) : (
                      <div className="relative">
                        <select
                          value={STANDARD_CAR_BRANDS.includes(carBrand) ? carBrand : 'CUSTOM'}
                          onChange={(e) => {
                            if (e.target.value === 'CUSTOM') {
                              setIsCustomBrand(true);
                              setCarBrand('');
                            } else {
                              setCarBrand(e.target.value);
                            }
                          }}
                          className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-900 cursor-pointer text-xs"
                        >
                          <option value="" disabled>Choose brand or manufacturer...</option>
                          {STANDARD_CAR_BRANDS.map((b) => (
                            <option key={b} value={b}>{b}</option>
                          ))}
                          <option value="CUSTOM">+ Add Custom / Other Brand...</option>
                        </select>
                      </div>
                    )}
                  </div>

                  {/* Model & Registration Plate Number */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="font-bold text-slate-700 block mb-1">Model is required *</label>
                      <input
                        type="text"
                        value={carModel}
                        onChange={(e) => {
                          setCarModel(e.target.value);
                          setCarSeats(getSuggestedSeats(e.target.value));
                        }}
                        placeholder="e.g. Alto VXR / Corolla Altis / Civic Oriel"
                        className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-medium"
                        required
                      />
                    </div>
                    <div>
                      <label className="font-bold text-slate-700 block mb-1">Vehicle Registration Plate Number</label>
                      <input
                        type="text"
                        value={regNumber}
                        onChange={(e) => setRegNumber(e.target.value.toUpperCase())}
                        placeholder="e.g. ISB-24-1024 or LEA-23-4410"
                        className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono font-bold uppercase text-slate-900"
                      />
                    </div>
                  </div>

                  {/* Year & Rent Amounts (Per Day Mandatory, Per Week & Per Month Optional) */}
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                    <div>
                      <label className="font-bold text-slate-700 block mb-1">Year *</label>
                      <select
                        value={carYear}
                        onChange={(e) => setCarYear(e.target.value)}
                        className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-medium cursor-pointer text-xs"
                      >
                        {['2026', '2025', '2024', '2023', '2022', '2021', '2020', '2019', '2018', '2017', '2016', '2015', '2014', '2012'].map((y) => (
                          <option key={y} value={y}>{y}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="font-bold text-slate-700 block mb-1">Rent / Day (PKR) *</label>
                      <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-2">
                        <span className="font-bold text-slate-500 text-xs">PKR</span>
                        <input
                          type="number"
                          value={carRentPerDay}
                          onChange={(e) => setCarRentPerDay(e.target.value)}
                          placeholder="4500"
                          className="w-full font-mono font-bold outline-none text-slate-900 bg-transparent text-xs"
                          required
                        />
                        <span className="text-[10px] text-slate-400">/d</span>
                      </div>
                    </div>

                    <div>
                      <label className="font-bold text-slate-600 block mb-1">Rent / Week (Optional)</label>
                      <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-2">
                        <span className="font-bold text-slate-400 text-xs">PKR</span>
                        <input
                          type="number"
                          value={carWeeklyRent}
                          onChange={(e) => setCarWeeklyRent(e.target.value)}
                          placeholder="28000"
                          className="w-full font-mono font-bold outline-none text-slate-900 bg-transparent text-xs"
                        />
                        <span className="text-[10px] text-slate-400">/w</span>
                      </div>
                    </div>

                    <div>
                      <label className="font-bold text-slate-600 block mb-1">Rent / Month (Optional)</label>
                      <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-2">
                        <span className="font-bold text-slate-400 text-xs">PKR</span>
                        <input
                          type="number"
                          value={carMonthlyRent}
                          onChange={(e) => setCarMonthlyRent(e.target.value)}
                          placeholder="95000"
                          className="w-full font-mono font-bold outline-none text-slate-900 bg-transparent text-xs"
                        />
                        <span className="text-[10px] text-slate-400">/m</span>
                      </div>
                    </div>
                  </div>

                  {/* Description */}
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Description</label>
                    <textarea
                      rows={3}
                      value={carDescription}
                      onChange={(e) => setCarDescription(e.target.value)}
                      placeholder="Share condition, fuel average, chilled AC, cleanliness, and booking requirements..."
                      className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl"
                    />
                  </div>

                  {/* Driver : */}
                  <div>
                    <label className="font-bold text-slate-700 block mb-1.5">Driver :</label>
                    <div className="grid grid-cols-3 gap-2">
                      {[
                        { id: 'WITH_DRIVER', label: 'With Driver' },
                        { id: 'WITHOUT_DRIVER', label: 'Without Driver' },
                        { id: 'BOTH', label: 'Both' },
                      ].map((d) => (
                        <button
                          key={d.id}
                          type="button"
                          onClick={() => setCarDriver(d.id as any)}
                          className={`p-2.5 rounded-xl border text-center font-bold text-xs transition cursor-pointer ${
                            carDriver === d.id
                              ? 'bg-emerald-50 border-emerald-500 text-emerald-950 ring-2 ring-emerald-500/20'
                              : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                          }`}
                        >
                          {d.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Transmission : */}
                  <div>
                    <label className="font-bold text-slate-700 block mb-1.5">Transmission :</label>
                    <div className="grid grid-cols-2 gap-2">
                      {[
                        { id: 'AUTOMATIC', label: 'automatic' },
                        { id: 'MANUAL', label: 'manual' },
                      ].map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setCarTransmission(t.id as any)}
                          className={`p-2.5 rounded-xl border text-center font-bold text-xs transition cursor-pointer capitalize ${
                            carTransmission === t.id
                              ? 'bg-emerald-50 border-emerald-500 text-emerald-950 ring-2 ring-emerald-500/20'
                              : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                          }`}
                        >
                          {t.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* AC/Heater : */}
                  <div>
                    <label className="font-bold text-slate-700 block mb-1.5">AC/Heater :</label>
                    <div className="grid grid-cols-2 gap-2">
                      {[
                        { id: 'AC_HEATER', label: 'AC / Heater installed' },
                        { id: 'NONE', label: 'None' },
                      ].map((a) => (
                        <button
                          key={a.id}
                          type="button"
                          onClick={() => setCarAcHeater(a.id as any)}
                          className={`p-2.5 rounded-xl border text-center font-bold text-xs transition cursor-pointer ${
                            carAcHeater === a.id
                              ? 'bg-emerald-50 border-emerald-500 text-emerald-950 ring-2 ring-emerald-500/20'
                              : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                          }`}
                        >
                          {a.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Seats : */}
                  <div>
                    <label className="font-bold text-slate-700 block mb-1.5">Seats :</label>
                    <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                      {[2, 4, 5, 7, 9, 13].map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => setCarSeats(s)}
                          className={`p-2.5 rounded-xl border text-center font-bold text-xs transition cursor-pointer ${
                            carSeats === s
                              ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                              : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          {s} Persons
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Detailed Specifications & Categorized Options (Collapsible to save mobile height) */}
                  <div className="rounded-2xl bg-slate-50 border border-slate-200/90 overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setShowDetailedSpecs(!showDetailedSpecs)}
                      className="w-full p-3.5 flex items-center justify-between text-left hover:bg-slate-100/70 transition cursor-pointer"
                    >
                      <div className="flex items-center gap-2">
                        <Sparkles className="w-4 h-4 text-emerald-600 shrink-0" />
                        <div>
                          <span className="font-heading font-extrabold text-xs sm:text-sm text-slate-900 block">
                            Detailed Specifications & Optional Rates
                          </span>
                          <span className="text-[10px] text-slate-500 font-medium hidden sm:inline">
                            Weekly/Monthly rates, engine size, baggage, security deposit & colors
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="text-[9px] font-bold text-slate-500 uppercase bg-white px-2 py-0.5 rounded border border-slate-200">
                          Optional
                        </span>
                        <span className="text-xs font-bold text-emerald-700 flex items-center gap-0.5 ml-1">
                          {showDetailedSpecs ? (
                            <><span>Hide</span> <ChevronUp className="w-4 h-4" /></>
                          ) : (
                            <><span>More Specs</span> <ChevronDown className="w-4 h-4" /></>
                          )}
                        </span>
                      </div>
                    </button>

                    {showDetailedSpecs && (
                      <div className="p-4 pt-2 space-y-4 border-t border-slate-200/60 mt-1">
                        {/* Driver & Service Scope Selection */}
                        <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                          <label className="font-bold text-slate-800 text-xs block">
                            Driver Service Scope *
                          </label>
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                            <label className={`flex items-center gap-2 p-2 rounded-lg border cursor-pointer text-xs font-bold transition ${carServiceScope === 'BOTH' ? 'bg-emerald-50 border-emerald-500 text-emerald-900' : 'bg-white border-slate-200 text-slate-700'}`}>
                              <input
                                type="radio"
                                name="serviceScope"
                                value="BOTH"
                                checked={carServiceScope === 'BOTH'}
                                onChange={() => setCarServiceScope('BOTH')}
                                className="accent-[#0B6B4F]"
                              />
                              <span>Both (Self-Drive or Driver)</span>
                            </label>
                            <label className={`flex items-center gap-2 p-2 rounded-lg border cursor-pointer text-xs font-bold transition ${carServiceScope === 'WITH_DRIVER' ? 'bg-emerald-50 border-emerald-500 text-emerald-900' : 'bg-white border-slate-200 text-slate-700'}`}>
                              <input
                                type="radio"
                                name="serviceScope"
                                value="WITH_DRIVER"
                                checked={carServiceScope === 'WITH_DRIVER'}
                                onChange={() => setCarServiceScope('WITH_DRIVER')}
                                className="accent-[#0B6B4F]"
                              />
                              <span>With Driver Only</span>
                            </label>
                            <label className={`flex items-center gap-2 p-2 rounded-lg border cursor-pointer text-xs font-bold transition ${carServiceScope === 'WITHOUT_DRIVER' ? 'bg-emerald-50 border-emerald-500 text-emerald-900' : 'bg-white border-slate-200 text-slate-700'}`}>
                              <input
                                type="radio"
                                name="serviceScope"
                                value="WITHOUT_DRIVER"
                                checked={carServiceScope === 'WITHOUT_DRIVER'}
                                onChange={() => setCarServiceScope('WITHOUT_DRIVER')}
                                className="accent-[#0B6B4F]"
                              />
                              <span>Self-Drive Only</span>
                            </label>
                          </div>
                        </div>

                        {/* Fuel Package Option (For Driver Bundles) */}
                        <div className="p-3 bg-emerald-50/50 border border-emerald-200/80 rounded-xl space-y-2">
                          <label className="flex items-center gap-2 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={carFuelIncluded}
                              onChange={(e) => setCarFuelIncluded(e.target.checked)}
                              className="w-4 h-4 rounded text-[#0B6B4F] accent-[#0B6B4F]"
                            />
                            <span className="font-extrabold text-xs text-slate-900">
                              Include Fuel in Rental Package (Mandatory Fuel & Km by Driver)?
                            </span>
                          </label>
                          {carFuelIncluded && (
                            <div className="pt-1.5 pl-6">
                              <label className="text-[11px] font-bold text-slate-700 block mb-1">
                                Included Fuel Mileage Allowance:
                              </label>
                              <input
                                type="text"
                                value={carFuelKmAllowance}
                                onChange={(e) => setCarFuelKmAllowance(e.target.value)}
                                placeholder="e.g. 100 km / day with fuel included in package"
                                className="w-full p-2 bg-white border border-emerald-300 rounded-xl text-xs font-semibold text-slate-900"
                              />
                              <span className="text-[10px] text-slate-500 block mt-1">
                                💡 Commuters will see that Fuel is bundled up to this limit. Extra km beyond this will be charged at the extra km rate.
                              </span>
                            </div>
                          )}
                        </div>

                        {/* Kilometers Allowances (Daily, Weekly, Monthly - All Blank by default) */}
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div>
                            <label className="font-bold text-slate-700 block mb-1">Daily Km Limit <span className="text-[10px] text-slate-400 font-normal">(Blank = Unlimited)</span></label>
                            <input
                              type="text"
                              value={carMileageDaily}
                              onChange={(e) => setCarMileageDaily(e.target.value)}
                              placeholder="e.g. 200 km / day"
                              className="w-full p-2 bg-white border border-slate-200 rounded-xl text-xs font-medium"
                            />
                          </div>

                          <div>
                            <label className="font-bold text-slate-700 block mb-1">Weekly Km Limit <span className="text-[10px] text-slate-400 font-normal">(Optional)</span></label>
                            <input
                              type="text"
                              value={carMileageWeekly}
                              onChange={(e) => setCarMileageWeekly(e.target.value)}
                              placeholder="e.g. 1400 km / week"
                              className="w-full p-2 bg-white border border-slate-200 rounded-xl text-xs font-medium"
                            />
                          </div>

                          <div>
                            <label className="font-bold text-slate-700 block mb-1">Monthly Km Limit <span className="text-[10px] text-slate-400 font-normal">(Optional)</span></label>
                            <input
                              type="text"
                              value={carMileageMonthly}
                              onChange={(e) => setCarMileageMonthly(e.target.value)}
                              placeholder="e.g. 4500 km / mo"
                              className="w-full p-2 bg-white border border-slate-200 rounded-xl text-xs font-medium"
                            />
                          </div>
                        </div>

                        {/* Extra Mileage Rate & Deposit */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="font-bold text-slate-700 block mb-1">Extra Mileage Rate (PKR / km) <span className="text-[10px] text-slate-400 font-normal">(Optional)</span></label>
                            <input
                              type="text"
                              value={carExtraKmRate}
                              onChange={(e) => setCarExtraKmRate(e.target.value)}
                              placeholder="e.g. 25"
                              className="w-full p-2 bg-white border border-slate-200 rounded-xl text-xs font-medium font-mono"
                            />
                            <span className="text-[10px] text-slate-400 block mt-0.5">
                              Automatically converted into foreign currencies for international renters.
                            </span>
                          </div>

                          <div>
                            <label className="font-bold text-slate-700 block mb-1">Refundable Security Deposit (PKR) <span className="text-[10px] text-slate-400 font-normal">(Optional)</span></label>
                            <input
                              type="number"
                              value={carDeposit}
                              onChange={(e) => setCarDeposit(e.target.value)}
                              placeholder="Leave blank if 0"
                              className="w-full p-2 bg-white border border-slate-200 rounded-xl text-xs font-medium"
                            />
                          </div>
                        </div>

                        {/* Body Type & Engine */}
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div>
                            <label className="font-bold text-slate-700 block mb-1">Body Type</label>
                            <select
                              value={carBodyType}
                              onChange={(e) => setCarBodyType(e.target.value)}
                              className="w-full p-2 bg-white border border-slate-200 rounded-xl text-xs font-medium cursor-pointer"
                            >
                              <option value="Hatchback">Hatchback</option>
                              <option value="Sedan">Sedan</option>
                              <option value="SUV / 4x4">SUV / 4x4</option>
                              <option value="Crossover">Crossover</option>
                              <option value="Van / Hiace">Van / Hiace</option>
                              <option value="Luxury Sedan">Luxury Sedan</option>
                              <option value="Sports Car">Sports Car</option>
                            </select>
                          </div>

                          <div>
                            <label className="font-bold text-slate-700 block mb-1">Engine Capacity</label>
                            <input
                              type="text"
                              value={carEngineCapacity}
                              onChange={(e) => setCarEngineCapacity(e.target.value)}
                              placeholder="e.g. 660cc, 1.5L Turbo"
                              className="w-full p-2 bg-white border border-slate-200 rounded-xl text-xs font-medium"
                            />
                          </div>

                          <div>
                            <label className="font-bold text-slate-700 block mb-1">Horsepower (HP)</label>
                            <input
                              type="text"
                              value={carHorsepower}
                              onChange={(e) => setCarHorsepower(e.target.value)}
                              placeholder="e.g. 68, 178"
                              className="w-full p-2 bg-white border border-slate-200 rounded-xl text-xs font-medium"
                            />
                          </div>
                        </div>

                        {/* Doors, Luggage Boot, Min Age, Security Deposit */}
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                          <div>
                            <label className="font-bold text-slate-700 block mb-1">Doors</label>
                            <select
                              value={carDoors}
                              onChange={(e) => setCarDoors(Number(e.target.value))}
                              className="w-full p-2 bg-white border border-slate-200 rounded-xl text-xs font-medium cursor-pointer"
                            >
                              <option value={2}>2 Doors</option>
                              <option value={4}>4 Doors</option>
                              <option value={5}>5 Doors</option>
                            </select>
                          </div>

                          <div>
                            <label className="font-bold text-slate-700 block mb-1">Luggage Boot</label>
                            <input
                              type="text"
                              value={carBags}
                              onChange={(e) => setCarBags(e.target.value)}
                              placeholder="e.g. 2 large bags"
                              className="w-full p-2 bg-white border border-slate-200 rounded-xl text-xs font-medium"
                            />
                          </div>

                          <div>
                            <label className="font-bold text-slate-700 block mb-1">Min Driver Age</label>
                            <input
                              type="number"
                              value={carMinAge}
                              onChange={(e) => setCarMinAge(e.target.value)}
                              placeholder="21"
                              className="w-full p-2 bg-white border border-slate-200 rounded-xl text-xs font-medium"
                            />
                          </div>
                        </div>

                        {/* Colors */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="font-bold text-slate-700 block mb-1">Exterior Color</label>
                            <input
                              type="text"
                              value={carExteriorColor}
                              onChange={(e) => setCarExteriorColor(e.target.value)}
                              placeholder="e.g. White / Black / Silver"
                              className="w-full p-2 bg-white border border-slate-200 rounded-xl text-xs font-medium"
                            />
                          </div>

                          <div>
                            <label className="font-bold text-slate-700 block mb-1">Interior Color</label>
                            <input
                              type="text"
                              value={carInteriorColor}
                              onChange={(e) => setCarInteriorColor(e.target.value)}
                              placeholder="e.g. Black Leather / Beige"
                              className="w-full p-2 bg-white border border-slate-200 rounded-xl text-xs font-medium"
                            />
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Features & Inclusions with Custom Feature Adding */}
                  <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/90 space-y-3">
                    <div className="flex items-center justify-between">
                      <label className="font-bold text-slate-800 block text-xs">Features & Inclusions</label>
                      <button
                        type="button"
                        onClick={() => setShowCustomFeatureInput(!showCustomFeatureInput)}
                        className="text-[11px] font-bold text-emerald-700 hover:text-emerald-800 flex items-center gap-1 cursor-pointer"
                      >
                        <PlusCircle className="w-3.5 h-3.5" />
                        <span>{showCustomFeatureInput ? 'Done' : '+ Add Custom Feature'}</span>
                      </button>
                    </div>

                    {showCustomFeatureInput && (
                      <div className="flex items-center gap-1.5 p-2 bg-emerald-50/70 border border-emerald-200 rounded-xl">
                        <input
                          type="text"
                          value={customFeatureInput}
                          onChange={(e) => setCustomFeatureInput(e.target.value)}
                          placeholder="e.g. Roof Carrier, Dashcam, Child Safety Seat..."
                          className="flex-1 bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs outline-none"
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' && customFeatureInput.trim()) {
                              e.preventDefault();
                              const feat = customFeatureInput.trim();
                              if (!customFeaturesList.includes(feat)) {
                                setCustomFeaturesList([...customFeaturesList, feat]);
                                setSelectedComfortFeatures((prev) => [...prev, feat]);
                              }
                              setCustomFeatureInput('');
                            }
                          }}
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (customFeatureInput.trim()) {
                              const feat = customFeatureInput.trim();
                              if (!customFeaturesList.includes(feat)) {
                                setCustomFeaturesList([...customFeaturesList, feat]);
                                setSelectedComfortFeatures((prev) => [...prev, feat]);
                              }
                              setCustomFeatureInput('');
                            }
                          }}
                          className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold cursor-pointer"
                        >
                          Add
                        </button>
                      </div>
                    )}

                    <div className="flex flex-wrap gap-1.5">
                      {[
                        'Air Conditioning & Heating',
                        'Leather Seats',
                        'Sunroof / Moonroof',
                        'Factory Alloy Wheels',
                        'Push Button Start',
                        'Keyless Entry',
                        'Cruise Control',
                        'Apple CarPlay & Android Auto',
                        'Reverse Camera',
                        '360-Degree Camera',
                        'Parking Sensors',
                        'ABS with EBD',
                        'Dual Airbags',
                        'Bluetooth Audio',
                        ...customFeaturesList,
                      ].map((feature) => {
                        const isSelected =
                          selectedInteriorFeatures.includes(feature) ||
                          selectedSafetyFeatures.includes(feature) ||
                          selectedExteriorFeatures.includes(feature) ||
                          selectedComfortFeatures.includes(feature) ||
                          selectedInfotainmentFeatures.includes(feature);

                        const toggle = () => {
                          if (isSelected) {
                            setSelectedInteriorFeatures((prev) => prev.filter((x) => x !== feature));
                            setSelectedSafetyFeatures((prev) => prev.filter((x) => x !== feature));
                            setSelectedExteriorFeatures((prev) => prev.filter((x) => x !== feature));
                            setSelectedComfortFeatures((prev) => prev.filter((x) => x !== feature));
                            setSelectedInfotainmentFeatures((prev) => prev.filter((x) => x !== feature));
                          } else {
                            setSelectedComfortFeatures((prev) => [...prev, feature]);
                          }
                        };

                        return (
                          <button
                            key={feature}
                            type="button"
                            onClick={toggle}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition cursor-pointer flex items-center gap-1 ${
                              isSelected
                                ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
                                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                            }`}
                          >
                            {isSelected && <Check className="w-3 h-3 text-emerald-700" />}
                            <span>{feature}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex justify-end pt-3 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => setWizardStep(2)}
                      className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl transition cursor-pointer flex items-center gap-1.5"
                    >
                      <span>Next: Upload Photos</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}

              {/* ========================================================================= */}
              {/* STEP 2: UPLOAD PHOTOS (1 to 5 Mandatory Vehicle Pictures, Max 3MB each)   */}
              {/* ========================================================================= */}
              {wizardStep === 2 && (
                <div className="space-y-5 text-xs">
                  <VehiclePhotoGalleryUploader
                    images={carImages}
                    onChange={setCarImages}
                    themeTone="emerald"
                    label={`Upload ${carBrand} ${carModel} Pictures (1 to 5 Mandatory) *`}
                    helperText="Upload at least 1 and up to 5 clear vehicle pictures (max 3MB per image). Supports all photo formats including iPhone HEIC/HEIF & PDF (auto-converted to image)."
                    onUploadingChange={(isUp) => setPhotoUploadsPending(isUp ? 1 : 0)}
                  />

                  {/* Optional YouTube Vehicle / Intro Video Link */}
                  <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <label className="text-xs font-extrabold text-slate-900">
                        Vehicle / Intro Video (YouTube Link Only · Optional)
                      </label>
                      {carYoutubeUrl.trim() && (
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            isValidYouTubeUrl(carYoutubeUrl)
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-rose-100 text-rose-700'
                          }`}
                        >
                          {isValidYouTubeUrl(carYoutubeUrl) ? '✓ Valid YouTube Video' : 'YouTube links only'}
                        </span>
                      )}
                    </div>
                    <input
                      type="url"
                      value={carYoutubeUrl}
                      onChange={(e) => setCarYoutubeUrl(e.target.value)}
                      placeholder="https://www.youtube.com/watch?v=... or https://youtu.be/..."
                      className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-900 outline-none focus:border-[#0B6B4F]"
                    />
                    <p className="text-[11px] text-slate-500">
                      Only YouTube links are accepted. Plays smoothly inside your listing gallery on loop without recommended end-screen videos.
                    </p>
                  </div>

                  {/* Editable Vehicle Registration Plate Number in Step 2 */}
                  <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-2">
                    <label className="text-xs font-extrabold text-slate-900 block">
                      Vehicle Registration Plate Number
                    </label>
                    <input
                      type="text"
                      value={regNumber}
                      onChange={(e) => setRegNumber(e.target.value.toUpperCase())}
                      placeholder="Enter official Excise Plate # (e.g. ISB-24-1024 or Applied For)"
                      className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs font-mono font-bold uppercase text-slate-900 outline-none focus:border-[#0B6B4F]"
                    />
                    <p className="text-[11px] text-slate-500">
                      Enter your real vehicle registration plate number (stored cleanly in Neon DB — never hardcoded).
                    </p>
                  </div>

                  {/* Verified Lister Documents Upload (Strictly Controlled by Super Admin docRules) */}
                  {(() => {
                    const isCnicActive = isDocActiveForRole('LISTER', 'cnic', country?.code || 'PK');
                    const isOwnerCardActive = isDocActiveForRole('LISTER', 'owner_card', country?.code || 'PK');
                    const isCnicMandatory = isDocMandatoryForRole('LISTER', 'cnic', country?.code || 'PK');
                    const isOwnerCardMandatory = isDocMandatoryForRole('LISTER', 'owner_card', country?.code || 'PK');
                    const hasActive = isCnicActive || isOwnerCardActive;
                    const hasMandatory = isCnicMandatory || isOwnerCardMandatory;

                    if (!hasActive) return null;

                    return (
                      <details
                        open={hasMandatory}
                        className={`p-4 rounded-2xl border space-y-3 cursor-pointer ${
                          hasMandatory ? 'bg-amber-50/50 border-amber-300' : 'bg-slate-50 border-slate-200'
                        }`}
                      >
                        <summary className="font-bold text-slate-800 flex items-center justify-between text-xs outline-none">
                          <span className="flex items-center gap-2">
                            <ShieldCheck className="w-4 h-4 text-emerald-600" />
                            <span>
                              {hasMandatory
                                ? 'Mandatory Verification: Upload Required Documents'
                                : 'Optional: Get "Verified Owner" Badge (Upload CNIC & Excise Smart Card)'}
                            </span>
                          </span>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                              hasMandatory ? 'text-amber-800 bg-amber-100 border border-amber-300' : 'text-emerald-700 bg-emerald-100'
                            }`}
                          >
                            {hasMandatory ? 'Mandatory' : 'Recommended'}
                          </span>
                        </summary>

                        <div className="pt-3 space-y-3 border-t border-slate-200">
                          {/* CNIC Upload */}
                          {isCnicActive && (
                            <div className="p-3 bg-white rounded-xl border border-slate-200 space-y-2">
                              <div className="flex items-center justify-between">
                                <span className="font-bold text-xs text-slate-900">
                                  Owner National ID {isCnicMandatory && <span className="text-rose-600">*</span>}
                                </span>
                                {cnicScanState === 'SCANNING' && (
                                  <span className="text-[10px] font-bold text-amber-700">Uploading to secure vault...</span>
                                )}
                              </div>
                              <input
                                type="text"
                                value={ownerCnic}
                                onChange={(e) => setOwnerCnic(e.target.value)}
                                placeholder="Owner CNIC Number (e.g. 35202-1234567-1)"
                                className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-mono"
                              />
                              {cnicDocPreview ? (
                                <div className="flex items-center justify-between gap-2 p-2 bg-emerald-50 rounded-lg">
                                  <div className="flex items-center gap-2">
                                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                                    <span className="text-xs font-bold text-emerald-950">
                                      Uploaded: {cnicFileName || 'CNIC Document'}
                                    </span>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setCnicDocPreview(null);
                                      setCnicFileName(null);
                                      setCnicScanState('IDLE');
                                    }}
                                    className="text-[11px] font-bold text-rose-600 hover:underline cursor-pointer"
                                  >
                                    Replace
                                  </button>
                                </div>
                              ) : (
                                <label className="block p-3 border border-dashed border-slate-300 rounded-lg text-center cursor-pointer hover:border-emerald-500">
                                  <span className="text-xs text-slate-600 font-bold">
                                    {cnicScanState === 'SCANNING' ? 'Uploading CNIC...' : 'Choose CNIC image or PDF (Max 3MB)'}
                                  </span>
                                  <input
                                    type="file"
                                    accept="image/*,.pdf"
                                    className="hidden"
                                    onChange={(e) => {
                                      const f = e.target.files?.[0];
                                      if (f) handleCnicFileUpload(f);
                                    }}
                                  />
                                </label>
                              )}
                            </div>
                          )}

                          {/* Smart Card Real Upload */}
                          {isOwnerCardActive && (
                            <div className="p-3 bg-white rounded-xl border border-slate-200 space-y-2">
                              <div className="flex items-center justify-between">
                                <span className="font-bold text-xs text-slate-900">
                                  Vehicle Excise Smart Card / Registration {isOwnerCardMandatory && <span className="text-rose-600">*</span>}
                                </span>
                                {smartCardScanState === 'SCANNING' && (
                                  <span className="text-[10px] font-bold text-amber-700">Uploading document...</span>
                                )}
                              </div>
                              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                                <input
                                  type="text"
                                  value={regNumber}
                                  onChange={(e) => setRegNumber(e.target.value.toUpperCase())}
                                  placeholder="Plate # (e.g. ISB-24-1024)"
                                  className="p-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-mono font-bold uppercase"
                                />
                                <input
                                  type="text"
                                  value={chassisNumber}
                                  onChange={(e) => setChassisNumber(e.target.value.toUpperCase())}
                                  placeholder="Chassis # (Optional)"
                                  className="p-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-mono uppercase"
                                />
                                <input
                                  type="text"
                                  value={engineNumber}
                                  onChange={(e) => setEngineNumber(e.target.value.toUpperCase())}
                                  placeholder="Engine # (Optional)"
                                  className="p-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-mono uppercase"
                                />
                              </div>
                              {smartCardDocPreview ? (
                                <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-200 space-y-2">
                                  <div className="flex items-center justify-between">
                                    <span className="flex items-center gap-1.5 text-xs font-bold text-emerald-950">
                                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                                      <span>Excise Smart Card uploaded ({smartCardFileName || 'Document'})</span>
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setSmartCardDocPreview(null);
                                        setSmartCardFileName(null);
                                        setSmartCardScanState('IDLE');
                                      }}
                                      className="text-[10px] font-bold text-rose-700 hover:underline cursor-pointer"
                                    >
                                      Replace
                                    </button>
                                  </div>
                                  {regNumber && (
                                    <div className="text-[11px] font-mono text-slate-800">
                                      Registration Plate: <strong className="text-slate-950">{regNumber}</strong>
                                    </div>
                                  )}
                                  <p className="text-[10px] font-sans text-emerald-900 bg-white/80 p-2 rounded-lg leading-tight border border-emerald-200/60">
                                    🛡️ <strong>Privacy Shield Guaranteed:</strong> Vehicle registration documents are stored securely and are never displayed publicly.
                                  </p>
                                </div>
                              ) : (
                                <label className="block p-3 border border-dashed border-slate-300 rounded-lg text-center cursor-pointer hover:border-emerald-500">
                                  <span className="text-xs text-slate-600 font-bold">
                                    {smartCardScanState === 'SCANNING' ? 'Uploading Smart Card...' : 'Choose Smart Card image or PDF (Max 3MB)'}
                                  </span>
                                  <input
                                    type="file"
                                    accept="image/*,.pdf"
                                    className="hidden"
                                    onChange={(e) => {
                                      const f = e.target.files?.[0];
                                      if (f) handleSmartCardFileUpload(f);
                                    }}
                                  />
                                </label>
                              )}
                            </div>
                          )}
                        </div>
                      </details>
                    );
                  })()}

                  <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => setWizardStep(1)}
                      className="px-4 py-2 bg-slate-100 text-slate-700 font-bold rounded-xl cursor-pointer"
                    >
                      ← Back
                    </button>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handlePublishVehicle(true)}
                        className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl transition cursor-pointer"
                      >
                        Save as Draft
                      </button>
                      <button
                        type="button"
                        onClick={() => setWizardStep(3)}
                        className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl transition cursor-pointer flex items-center gap-1.5"
                      >
                        <span>Next: Enter Personal Info</span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* ========================================================================= */}
              {/* STEP 3: ENTER YOUR PERSONAL INFO (Matching Reference Image 1)             */}
              {/* ========================================================================= */}
              {wizardStep === 3 && (
                <div className="space-y-4 text-xs">
                  <div>
                    <h4 className="font-black text-base text-slate-900">Personal Info</h4>
                    <p className="text-[11px] text-slate-500">Please fill all fields marked required to continue.</p>
                  </div>

                  {/* First and Last Name */}
                  <div>
                    <input
                      type="text"
                      value={personalFullName}
                      onChange={(e) => setPersonalFullName(e.target.value)}
                      placeholder="First and Last Name"
                      className="w-full p-3 bg-white border border-slate-300 rounded-xl text-xs font-medium text-slate-900 outline-none focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600"
                      required
                    />
                  </div>

                  {/* Primary Phone / WhatsApp */}
                  <div>
                    <input
                      type="tel"
                      value={personalPrimaryNumber}
                      onChange={(e) => setPersonalPrimaryNumber(e.target.value)}
                      placeholder="03102355671"
                      className="w-full p-3 bg-white border border-slate-300 rounded-xl text-xs font-mono font-bold text-slate-900 outline-none focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600"
                      required
                    />
                  </div>

                  {/* Secondary Number */}
                  <div>
                    <input
                      type="tel"
                      value={personalSecondaryNumber}
                      onChange={(e) => setPersonalSecondaryNumber(e.target.value)}
                      placeholder="Secondary Number"
                      className="w-full p-3 bg-white border border-slate-300 rounded-xl text-xs font-mono text-slate-900 outline-none focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600"
                    />
                  </div>

                  {/* Shop Name */}
                  <div>
                    <input
                      type="text"
                      value={shopName}
                      onChange={(e) => setShopName(e.target.value)}
                      placeholder="Shop Name"
                      className="w-full p-3 bg-white border border-slate-300 rounded-xl text-xs font-medium text-slate-900 outline-none focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600"
                    />
                  </div>

                  {/* City Dropdown (Synced with Admin Partner City Policy; Custom City only when Admin allows & Paid Sub Active) */}
                  <div>
                    {!showCustomCityLister || !canAddCustomCity ? (
                      <div className="relative">
                        <select
                          value={personalCity}
                          onChange={(e) => {
                            if (e.target.value === '__CUSTOM__' && canAddCustomCity) {
                              setShowCustomCityLister(true);
                            } else {
                              setPersonalCity(e.target.value);
                              setMapSearchTerm(`${e.target.value}, Pakistan`);
                            }
                          }}
                          className="w-full p-3 bg-white border border-slate-300 rounded-xl text-xs font-medium text-slate-900 appearance-none outline-none focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 cursor-pointer"
                        >
                          <option value="" disabled>
                            City
                          </option>
                          {listerAvailableCities.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                          {canAddCustomCity && (
                            <option value="__CUSTOM__">+ Custom City (Add Your City)...</option>
                          )}
                        </select>
                        <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-3 text-slate-500">
                          <svg className="w-4 h-4 fill-current" viewBox="0 0 20 20">
                            <path d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" />
                          </svg>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 p-1.5 bg-white border-2 border-emerald-600 rounded-xl">
                        <input
                          type="text"
                          autoFocus
                          value={customCityListerInput}
                          onChange={(e) => setCustomCityListerInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              const trimmed = customCityListerInput.trim();
                              if (trimmed) {
                                const formatted = trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
                                if (!listerAvailableCities.includes(formatted)) {
                                  setListerAvailableCities([formatted, ...listerAvailableCities]);
                                }
                                persistPartnerCustomCity(formatted).then((updated) => {
                                  if (updated) setListerAvailableCities(updated);
                                });
                                setPersonalCity(formatted);
                                setMapSearchTerm(`${formatted}, Pakistan`);
                                setCustomCityListerInput('');
                                setShowCustomCityLister(false);
                              }
                            } else if (e.key === 'Escape') {
                              setShowCustomCityLister(false);
                            }
                          }}
                          placeholder="Type city name (e.g. Sargodha, Bahawalpur, Swat...)"
                          className="flex-1 p-2 text-xs outline-none font-bold text-slate-900"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const trimmed = customCityListerInput.trim();
                            if (trimmed) {
                              const formatted = trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
                              if (!listerAvailableCities.includes(formatted)) {
                                setListerAvailableCities([formatted, ...listerAvailableCities]);
                              }
                              persistPartnerCustomCity(formatted).then((updated) => {
                                if (updated) setListerAvailableCities(updated);
                              });
                              setPersonalCity(formatted);
                              setMapSearchTerm(`${formatted}, Pakistan`);
                              setCustomCityListerInput('');
                              setShowCustomCityLister(false);
                            }
                          }}
                          className="px-3.5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg font-bold text-xs cursor-pointer"
                        >
                          + Add City
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowCustomCityLister(false)}
                          className="px-2 py-2 text-slate-400 hover:text-slate-600 text-xs cursor-pointer"
                        >
                          ✕
                        </button>
                      </div>
                    )}
                    {canAddCustomCity && !showCustomCityLister && (
                      <div className="flex justify-end mt-1">
                        <button
                          type="button"
                          onClick={() => setShowCustomCityLister(true)}
                          className="text-[10px] font-bold text-emerald-700 hover:underline cursor-pointer"
                        >
                          + City not listed? Add custom city
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Search Location with Pin Icon on the Right (Matching Image 1) */}
                  <div className="relative">
                    <input
                      type="text"
                      value={personalSearchLocation}
                      onClick={() => setShowMapModal(true)}
                      readOnly
                      placeholder="Search Location"
                      className="w-full p-3 pr-10 bg-white border border-emerald-600 rounded-xl text-xs font-medium text-slate-900 outline-none cursor-pointer"
                    />
                    <button
                      type="button"
                      onClick={() => setShowMapModal(true)}
                      className="absolute inset-y-0 right-0 flex items-center pr-3 text-slate-400 hover:text-emerald-700 cursor-pointer"
                      aria-label="Pick on Map"
                    >
                      <MapPin className="w-4 h-4 text-emerald-600" />
                    </button>
                  </div>

                  {/* Package-Gated Upload-Time Featured Option */}
                  {(() => {
                    if (featuredQuotaLimit <= 0) return null;
                    const usedFeat = fleetList.filter((item: any) => Boolean(item.isFeatured || item.adTier === 'FEATURED')).length;
                    const slotsLeft = Math.max(0, featuredQuotaLimit - usedFeat);
                    if (slotsLeft <= 0) return null;
                    return (
                      <label className="flex items-start gap-3 p-3.5 rounded-2xl bg-gradient-to-r from-amber-50 to-sky-50 border border-amber-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={publishAsFeatured}
                          onChange={(e) => setPublishAsFeatured(e.target.checked)}
                          className="mt-0.5 w-4 h-4 accent-amber-600 shrink-0"
                        />
                        <div className="text-xs">
                          <div className="font-extrabold text-slate-900 flex items-center gap-1.5 flex-wrap">
                            <span>★ Apply Featured Slot on Publish ({usedFeat}/{featuredQuotaLimit} used)</span>
                            <BlueVerifiedBadge verified={isVerifiedPartner} showText size={12} />
                          </div>
                          <p className="text-[11px] text-slate-600 mt-0.5">
                            Once approved by moderation (within 24 working hours), this listing goes straight to #1 Featured spotlight.
                          </p>
                        </div>
                      </label>
                    );
                  })()}

                  {/* Platform Disclaimer */}
                  <p className="text-[10px] text-slate-400 pt-1">
                    * Renters will contact you directly ({personalPrimaryNumber || 'your number'}). Direct marketplace contact between parties.
                  </p>

                  {/* Bottom Buttons (Matching Reference Image 1) */}
                  <div className="flex items-center justify-between gap-4 pt-4">
                    <button
                      type="button"
                      onClick={() => setWizardStep(2)}
                      className="flex-1 py-3 px-6 rounded-xl border border-emerald-700 text-emerald-800 bg-white hover:bg-emerald-50 text-xs font-bold transition text-center cursor-pointer"
                    >
                      Back
                    </button>

                    <button
                      type="button"
                      disabled={wizardSubmitting || photoUploadsPending > 0}
                      onClick={() => handlePublishVehicle(false)}
                      className="flex-1 py-3 px-6 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold transition text-center shadow-md cursor-pointer disabled:bg-slate-300"
                    >
                      {wizardSubmitting ? 'Posting...' : photoUploadsPending > 0 ? 'Uploading photos...' : 'Post Now'}
                    </button>
                  </div>

                  <div className="text-center pt-1">
                    <button
                      type="button"
                      onClick={() => handlePublishVehicle(true)}
                      className="text-[11px] font-bold text-slate-500 hover:text-slate-800 underline cursor-pointer"
                    >
                      Save as Draft
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 4: REQUESTS */}
          {activeTab === 'requests' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs space-y-4">
              <div>
                <h3 className="font-extrabold text-base text-slate-900">Customer booking requests</h3>
                <p className="text-xs text-slate-500">Confirm or decline requests, message the customer on WhatsApp, or open the in-app chat.</p>
              </div>
              <ListerBookingRequests />
            </div>
          )}

          {/* TAB 5: AVAILABILITY */}
          {activeTab === 'availability' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs space-y-4 text-xs">
              <div>
                <h3 className="font-extrabold text-base text-slate-900">Fleet Availability &amp; Blocked Dates Calendar</h3>
                <p className="text-xs text-slate-500">
                  Block booked dates, workshop maintenance downtime, or offline handovers per vehicle in Neon DB so customers see real availability.
                </p>
              </div>

              {fleetList.length === 0 ? (
                <div className="p-8 text-center bg-slate-50 rounded-2xl border border-slate-200">
                  <Calendar className="w-10 h-10 text-emerald-600 mx-auto mb-2" />
                  <h4 className="font-bold text-sm text-slate-800">No Vehicles in Fleet Roster Yet</h4>
                  <p className="text-xs text-slate-500 max-w-md mx-auto mt-1">
                    Add your first vehicle listing to manage blocked dates and availability schedules.
                  </p>
                </div>
              ) : (
                (() => {
                  const activeVeh =
                    fleetList.find((v) => String(v.id) === String(selectedAvailVehicleId)) || fleetList[0];
                  const blockedDates: string[] = Array.isArray(activeVeh?.unavailableDates)
                    ? activeVeh.unavailableDates
                    : [];

                  const persistVehicleBlockedDates = async (vehId: string, nextDates: string[]) => {
                    setFleetList((prev) =>
                      prev.map((item) =>
                        String(item.id) === String(vehId) ? { ...item, unavailableDates: nextDates } : item
                      )
                    );
                    if (/^[0-9a-f-]{36}$/i.test(String(vehId))) {
                      setSavingAvailDates(true);
                      try {
                        await fetch(`/api/listings/${encodeURIComponent(vehId)}`, {
                          method: 'PATCH',
                          credentials: 'include',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({ unavailableDates: nextDates }),
                        });
                      } finally {
                        setSavingAvailDates(false);
                      }
                    }
                  };

                  return (
                    <div className="space-y-4">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 rounded-2xl bg-slate-50 border border-slate-200">
                        <div>
                          <label className="font-bold text-slate-700 block mb-1">Select Fleet Vehicle</label>
                          <select
                            value={activeVeh.id}
                            onChange={(e) => setSelectedAvailVehicleId(e.target.value)}
                            className="w-full p-2.5 rounded-xl bg-white border border-slate-300 font-bold text-slate-900"
                          >
                            {fleetList.map((v) => (
                              <option key={v.id} value={v.id}>
                                {v.title} ({v.reg}) — {(v.unavailableDates || []).length} blocked date(s)
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="font-bold text-slate-700 block mb-1">Block Date (Booked / Maintenance)</label>
                          <div className="flex items-center gap-2">
                            <input
                              type="date"
                              value={newBlockedDate}
                              onChange={(e) => setNewBlockedDate(e.target.value)}
                              className="flex-1 p-2.5 rounded-xl bg-white border border-slate-300 font-semibold text-slate-900"
                            />
                            <button
                              type="button"
                              disabled={!newBlockedDate || savingAvailDates}
                              onClick={() => {
                                if (!newBlockedDate) return;
                                if (blockedDates.includes(newBlockedDate)) return;
                                const next = [...blockedDates, newBlockedDate].sort();
                                persistVehicleBlockedDates(String(activeVeh.id), next);
                              }}
                              className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold cursor-pointer disabled:opacity-50"
                            >
                              + Block Date
                            </button>
                          </div>
                        </div>
                      </div>

                      <div className="p-4 rounded-2xl bg-white border border-slate-200 space-y-2.5">
                        <div className="flex items-center justify-between">
                          <span className="font-extrabold text-slate-800">
                            Blocked / Unavailable Dates for {activeVeh.title} ({blockedDates.length})
                          </span>
                          {savingAvailDates && (
                            <span className="text-[11px] font-bold text-emerald-700">Saving to Neon DB...</span>
                          )}
                        </div>
                        {blockedDates.length === 0 ? (
                          <p className="text-slate-500 py-3">
                            All dates are currently open for customer bookings on this vehicle.
                          </p>
                        ) : (
                          <div className="flex flex-wrap gap-2">
                            {blockedDates.map((dt) => (
                              <span
                                key={dt}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 font-mono font-bold"
                              >
                                <span>📅 {dt}</span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    persistVehicleBlockedDates(
                                      String(activeVeh.id),
                                      blockedDates.filter((d) => d !== dt)
                                    )
                                  }
                                  className="text-rose-600 hover:text-rose-800 font-black cursor-pointer"
                                  title="Unblock date"
                                >
                                  ✕
                                </button>
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })()
              )}
            </div>
          )}

          {/* TAB 6: BILLING & SUBSCRIPTION */}
          {activeTab === 'subscription' && (
            <BillingHistoryManager
              role="LISTER"
              roleTitle="Fleet Lister"
              businessName={businessName}
              initialPlanName="Professional Fleet Hub (15 Vehicles)"
            />
          )}

          {/* TAB 7: PROFILE & MAP */}
          {activeTab === 'profile' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs space-y-4">
              <h3 className="font-extrabold text-base text-slate-900">Business Profile & Map Location</h3>
              <p className="text-xs text-slate-500">Public profile details displayed on your vehicle listing cards.</p>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Company Name</label>
                  <input
                    type="text"
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Operating City</label>
                  <select
                    value={operatingCity}
                    onChange={(e) => setOperatingCity(e.target.value)}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-medium text-slate-900 cursor-pointer"
                  >
                    {listerAvailableCities.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Confirmed Location Pin</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={confirmedMapLocation}
                    readOnly
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-medium text-slate-900"
                  />
                  <button
                    type="button"
                    onClick={() => setShowMapModal(true)}
                    className="px-4 py-2.5 bg-slate-800 hover:bg-slate-900 text-white rounded-xl font-bold whitespace-nowrap cursor-pointer text-xs"
                  >
                    Change Pin
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-end pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      const res = await fetch('/api/profile', {
                        method: 'PATCH',
                        credentials: 'include',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                          businessName,
                          city: operatingCity,
                          showroomAddress: confirmedMapLocation,
                          gpsLocation: confirmedMapLocation,
                        }),
                      });
                      if (res.ok) {
                        setWizardSuccessMsg('✅ Business profile, city & map location saved to Neon DB!');
                        setTimeout(() => setWizardSuccessMsg(null), 3500);
                      }
                    } catch {}
                  }}
                  className="px-5 py-2.5 bg-[#0B6B4F] hover:bg-[#08513C] text-white rounded-xl font-extrabold text-xs shadow-sm transition cursor-pointer"
                >
                  Save Business Profile
                </button>
              </div>
            </div>
          )}

          {/* TAB 8: TEAM & DRIVERS ROSTER (COMPANY CHAUFFEURS ASSIGNED TO VEHICLES) */}
          {activeTab === 'team' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs space-y-5 text-xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
                <div>
                  <h3 className="font-extrabold text-base text-slate-900">
                    {isPakistan ? 'Company Drivers & Captains Roster' : 'Company Drivers & Chauffeurs Roster'}
                  </h3>
                  <p className="text-slate-500">
                    {isPakistan
                      ? 'Register company drivers/captains and assign them to your fleet vehicles. When a customer books a car with driver, they receive the driver name and phone.'
                      : 'Register company drivers and assign them to your fleet vehicles. When a customer books a car with captain, they receive the driver name and phone.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAddListerDriverModal(true)}
                  className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold flex items-center gap-2 shadow-sm cursor-pointer whitespace-nowrap"
                >
                  <PlusCircle className="w-4 h-4" />
                  <span>+ Add {isPakistan ? 'Driver / Captain' : 'Driver / Captain'}</span>
                </button>
              </div>

              {/* Summary Metric Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                  <span className="text-[10px] text-slate-400 font-semibold block">Total Employed Drivers</span>
                  <span className="text-xl font-black text-slate-900 mt-1 block">{listerDriverTeam.length}</span>
                </div>
                <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-200">
                  <span className="text-[10px] text-emerald-700 font-semibold block">Assigned to Vehicles</span>
                  <span className="text-xl font-black text-emerald-800 mt-1 block">
                    {listerDriverTeam.filter((d) => d.assignedVehicleTitle).length}
                  </span>
                </div>
                <div className="p-3 bg-sky-50 rounded-xl border border-sky-200">
                  <span className="text-[10px] text-sky-700 font-semibold block">On Duty / Active</span>
                  <span className="text-xl font-black text-sky-800 mt-1 block">
                    {listerDriverTeam.filter((d) => d.status === 'ON_DUTY').length}
                  </span>
                </div>
                <div className="p-3 bg-amber-50 rounded-xl border border-amber-200">
                  <span className="text-[10px] text-amber-700 font-semibold block">Available in Depot</span>
                  <span className="text-xl font-black text-amber-800 mt-1 block">
                    {listerDriverTeam.filter((d) => d.status === 'AVAILABLE').length}
                  </span>
                </div>
              </div>

              {/* Drivers Cards */}
              <div className="space-y-3">
                {listerDriverTeam.map((drv) => (
                  <div
                    key={drv.id}
                    className="p-4 bg-slate-50 rounded-2xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold text-xl shrink-0">
                        👨‍✈️
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="font-extrabold text-sm text-slate-900">{drv.name}</h4>
                          <span className="font-mono text-[10px] font-bold bg-white px-2 py-0.5 rounded border border-slate-200">
                            {drv.licenseCategory}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              drv.status === 'ON_DUTY' ? 'bg-amber-100 text-amber-900' : 'bg-emerald-100 text-emerald-900'
                            }`}
                          >
                            {drv.status}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 mt-1">
                          Phone: <strong>{drv.phone}</strong> · ID: {drv.cnic} · ⭐ {drv.rating} ({drv.tripsCompleted} trips)
                        </p>
                        <div className="flex items-center gap-1.5 text-xs text-emerald-900 font-bold mt-1">
                          <Car className="w-3.5 h-3.5 text-emerald-600" />
                          <span>Currently Driving: {drv.assignedVehicleTitle}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <div>
                        <label className="text-[10px] text-slate-400 block font-semibold mb-0.5">Assign Fleet Vehicle</label>
                        <select
                          value={drv.assignedVehicleTitle}
                          onChange={async (e) => {
                            const newCar = e.target.value;
                            const matchedVeh = fleetList.find((f) => `${f.title} (${f.reg})` === newCar);
                            setListerDriverTeam(
                              listerDriverTeam.map((d) =>
                                d.id === drv.id
                                  ? { ...d, assignedVehicleId: matchedVeh ? String(matchedVeh.id) : '', assignedVehicleTitle: newCar }
                                  : d
                              )
                            );
                            setFleetList(
                              fleetList.map((f) =>
                                matchedVeh && f.id === matchedVeh.id
                                  ? {
                                      ...f,
                                      assignedDriver: drv.name,
                                      listingSpecs: { ...(f.listingSpecs || {}), assignedDriver: drv.name },
                                    }
                                  : f
                              )
                            );
                            if (/^[0-9a-f-]{36}$/i.test(String(drv.id))) {
                              await fetch('/api/fleet-drivers', {
                                method: 'PATCH',
                                credentials: 'include',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({
                                  id: drv.id,
                                  assignedVehicleId: matchedVeh ? String(matchedVeh.id) : '',
                                  assignedVehicleLabel: newCar,
                                }),
                              }).catch(() => {});
                            }
                            if (matchedVeh && /^[0-9a-f-]{36}$/i.test(String(matchedVeh.id))) {
                              await fetch('/api/listings', {
                                method: 'PATCH',
                                credentials: 'include',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({
                                  id: matchedVeh.id,
                                  listingSpecs: { ...(matchedVeh.listingSpecs || {}), assignedDriver: drv.name },
                                }),
                              }).catch(() => {});
                            }
                          }}
                          className="p-2 bg-white border border-slate-300 rounded-xl font-bold text-xs text-slate-800 cursor-pointer"
                        >
                          {fleetList.map((f) => (
                            <option key={f.id} value={`${f.title} (${f.reg})`}>
                              {f.title} ({f.reg})
                            </option>
                          ))}
                          <option value="Unassigned / Pool Reserve">Unassigned / Pool Reserve</option>
                        </select>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          if (/^[0-9a-f-]{36}$/i.test(String(drv.id))) {
                            await fetch(`/api/fleet-drivers?id=${encodeURIComponent(drv.id)}`, {
                              method: 'DELETE',
                              credentials: 'include',
                            }).catch(() => {});
                          }
                          setListerDriverTeam(listerDriverTeam.filter((d) => d.id !== drv.id));
                        }}
                        className="p-2 text-rose-500 hover:bg-rose-50 rounded-xl transition mt-4"
                        title="Remove driver"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* HIRE RIDO-LISTED INDEPENDENT DRIVERS (STRICTLY GATED ON CHAUFFEUR / WITH-DRIVER SERVICE) */}
              <div className="pt-4 border-t border-slate-100">
                <PartnerHireRidoDriverHub
                  partnerUser={currentUser}
                  partnerBusinessName={businessName}
                  partnerCity={operatingCity}
                  partnerRole="LISTER"
                  partnerServiceLabel="Rent-a-Car Fleet"
                  serviceIncludesDriverOption={
                    fleetList.length > 0
                      ? fleetList.some(
                          (v) =>
                            Boolean(v.withDriver) ||
                            (v.serviceScope && v.serviceScope !== 'WITHOUT_DRIVER') ||
                            (v.driverMode && v.driverMode !== 'WITHOUT_DRIVER')
                        )
                      : carDriver !== 'WITHOUT_DRIVER' && selectedOfferTags.includes('With Driver')
                  }
                  fleetOptions={fleetList
                    .filter(
                      (v) =>
                        Boolean(v.withDriver) ||
                        (v.serviceScope && v.serviceScope !== 'WITHOUT_DRIVER') ||
                        (v.driverMode && v.driverMode !== 'WITHOUT_DRIVER')
                    )
                    .map((v) => ({
                      id: String(v.id),
                      label: `${v.title} (${v.reg})`,
                    }))}
                  accentColor="emerald"
                />
              </div>
            </div>
          )}

          {/* TAB 8B: DIRECT SALES LOG & CUSTOMER FINDER */}
          {activeTab === 'ledger' && (
            <PartnerRentalLedgerHub
              serviceCategory="RENT_A_CAR"
              itemLabel="Vehicle"
              listings={fleetList.map((f) => ({
                id: String(f.id),
                title: f.title,
                regNumber: f.reg && f.reg !== 'Pending' ? f.reg : '',
                ratePkr: Number(f.dailyRate || 0),
              }))}
            />
          )}

          {/* TAB 9: SETTINGS & PARTNER SUPPORT */}
          {activeTab === 'settings' && (
            <PartnerAccountHub partnerId={currentUser?.id} themeTone="emerald" />
          )}

          <InAppUserGuide role="LISTER" themeTone="emerald" />
        </main>
      </div>

      {/* ========================================================================= */}
      {/* ADD DRIVER TO FLEET MODAL                                                 */}
      {/* ========================================================================= */}
      {showAddListerDriverModal && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-950/60 backdrop-blur-xs"
          onClick={() => setShowAddListerDriverModal(false)}
        >
          <div
            className="rido-app-sheet bg-white rounded-t-3xl sm:rounded-3xl sm:max-w-md w-full shadow-2xl border border-slate-200 max-h-[90dvh] sm:max-h-[88vh] flex flex-col overflow-hidden text-xs"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1.5 rounded-full bg-slate-200 mx-auto mt-2.5 sm:hidden shrink-0" />
            <div className="px-5 py-4 flex items-center justify-between border-b border-slate-100 shrink-0">
              <div>
                <h3 className="font-extrabold text-base text-slate-900">+ Add {isPakistan ? 'Company Driver / Captain' : 'Company Captain'}</h3>
                <p className="text-[11px] text-slate-500">Register a driver and assign them to your fleet car.</p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddListerDriverModal(false)}
                className="w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAddListerDriverSubmit} className="p-5 overflow-y-auto flex-1 space-y-3 rido-scroll-emerald">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Driver Full Name *</label>
                <input
                  type="text"
                  required
                  value={newListerDriverName}
                  onChange={(e) => setNewListerDriverName(e.target.value)}
                  placeholder="e.g. Zahid Iqbal"
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Direct Contact / Phone *</label>
                  <input
                    type="tel"
                    required
                    value={newListerDriverPhone}
                    onChange={(e) => setNewListerDriverPhone(e.target.value)}
                    placeholder="+92 300 1234567"
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">National ID (CNIC / Passport)</label>
                  <input
                    type="text"
                    value={newListerDriverCnic}
                    onChange={(e) => setNewListerDriverCnic(e.target.value)}
                    placeholder="35201-1234567-1"
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">License Category</label>
                <select
                  value={newListerDriverLicense}
                  onChange={(e) => setNewListerDriverLicense(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                >
                  <option value="HTV Commercial Captain">HTV Commercial Captain</option>
                  <option value="LTV Certified Captain">LTV Certified Captain</option>
                  <option value="VIP Executive Captain">VIP Executive Captain</option>
                  <option value="Luxury 4x4 Specialist">Luxury 4x4 Specialist</option>
                </select>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Assign to Fleet Vehicle *</label>
                <select
                  value={newListerDriverAssignVehicle}
                  onChange={(e) => setNewListerDriverAssignVehicle(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-900"
                >
                  {fleetList.map((f) => (
                    <option key={f.id} value={`${f.title} (${f.reg})`}>
                      {f.title} ({f.reg})
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="submit"
                className="w-full py-3 bg-[#0B6B4F] hover:bg-[#08513C] text-white rounded-xl font-bold transition shadow-sm cursor-pointer mt-2"
              >
                Confirm &amp; Allot Driver to Vehicle
              </button>
            </form>
          </div>
        </div>
      )}
      {/* ========================================================================= */}
      {/* INTERACTIVE FREE MAP LOCATION PICKER MODAL                                */}
      {/* ========================================================================= */}
      {showMapModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="rido-app-sheet bg-white rounded-t-3xl sm:rounded-3xl sm:max-w-2xl w-full shadow-2xl border border-slate-200 max-h-[92dvh] sm:max-h-[88vh] flex flex-col overflow-hidden text-xs relative">
            <div className="w-10 h-1.5 rounded-full bg-slate-200 mx-auto mt-2.5 sm:hidden shrink-0" />
            <div className="px-5 py-4 flex items-center justify-between border-b border-slate-100 shrink-0">
              <div className="flex items-center gap-2">
                <MapPin className="w-5 h-5 text-emerald-600" />
                <h3 className="font-black text-base text-slate-900">Search &amp; Confirm Vehicle Location</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowMapModal(false)}
                className="w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto flex-1 space-y-4 rido-scroll-emerald">
              {/* Browser Permission Popup Simulation */}
              {showGeoBanner && (
                <div className="p-3.5 bg-white border border-slate-200 rounded-2xl shadow-lg space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <MapPin className="w-4 h-4 text-slate-700" />
                      <div>
                        <span className="font-bold text-slate-900 text-xs block">Rido wants to</span>
                        <span className="text-[11px] text-slate-600">Know your pickup location</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowGeoBanner(false)}
                      className="text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
                    >
                      ✕
                    </button>
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        handleUseCurrentLocation();
                        setShowGeoBanner(false);
                      }}
                      className="flex-1 py-2 px-3 bg-emerald-100 hover:bg-emerald-200 text-emerald-950 font-bold rounded-xl text-center text-xs transition cursor-pointer"
                    >
                      Allow while visiting the site
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        handleUseCurrentLocation();
                        setShowGeoBanner(false);
                      }}
                      className="flex-1 py-2 px-3 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-semibold rounded-xl text-center text-xs transition cursor-pointer"
                    >
                      Allow this time
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowGeoBanner(false)}
                      className="py-2 px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-xl text-center text-xs transition cursor-pointer"
                    >
                      Never allow
                    </button>
                  </div>
                </div>
              )}

              {/* Search Input for Pakistani Locations */}
              <div>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                    <input
                      type="text"
                      value={mapSearchTerm}
                      onChange={(e) => setMapSearchTerm(e.target.value)}
                      placeholder="Search Location (e.g. Centaurus Mall, Islamabad / DHA Phase 5, Lahore)"
                      className="w-full pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-medium outline-none text-xs"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setMapSearchTerm(mapSearchTerm)}
                    className="px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl font-bold cursor-pointer"
                  >
                    Search
                  </button>
                </div>
              </div>

              {/* Quick Pakistani Landmark Chips */}
              <div className="flex flex-wrap gap-1.5">
                {[
                  'Centaurus Mall, Islamabad',
                  'F-8 Markaz, Islamabad',
                  'G-8 / Shifa Hospital, Islamabad',
                  'DHA Phase 5, Lahore',
                  'Gulberg Main Blvd, Lahore',
                  'Clifton Block 5, Karachi',
                  'Saddar, Rawalpindi',
                ].map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => setMapSearchTerm(chip)}
                    className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-emerald-50 hover:text-emerald-900 text-slate-600 text-[10px] font-semibold transition cursor-pointer"
                  >
                    {chip}
                  </button>
                ))}
              </div>

              {/* Keyless Live Google Maps Embed */}
              <div className="relative w-full h-64 sm:h-72 rounded-2xl overflow-hidden border border-slate-200 shadow-inner bg-slate-100">
                <iframe
                  title="Location Map"
                  width="100%"
                  height="100%"
                  style={{ border: 0 }}
                  loading="lazy"
                  allowFullScreen
                  src={`https://maps.google.com/maps?q=${encodeURIComponent(mapSearchTerm || 'Islamabad, Pakistan')}&t=&z=14&ie=UTF8&iwloc=&output=embed`}
                />
                <div className="absolute top-2 right-2 px-3 py-1 bg-white/95 backdrop-blur-md rounded-lg text-[10px] font-bold text-slate-800 shadow-sm border border-slate-200 pointer-events-none">
                  📍 {mapSearchTerm}
                </div>
              </div>
            </div>

            {/* Bottom Actions */}
            <div className="px-5 py-3.5 bg-slate-50/95 border-t border-slate-100 flex items-center justify-end gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => setShowMapModal(false)}
                className="px-5 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-bold transition cursor-pointer text-xs"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmLocation}
                className="px-6 py-2.5 rounded-xl bg-[#0B6B4F] hover:bg-[#08513C] text-white font-black shadow-sm transition cursor-pointer text-xs"
              >
                Confirm Location
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL: EDIT VEHICLE LISTING (FULL CRUD)                                   */}
      {/* ========================================================================= */}
      {editingVehicle && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-xs p-0 sm:p-4">
          <div className="rido-app-sheet bg-white rounded-t-3xl sm:rounded-3xl sm:max-w-xl w-full shadow-2xl border border-slate-200 max-h-[92dvh] sm:max-h-[88vh] flex flex-col overflow-hidden text-xs">
            <div className="w-10 h-1.5 rounded-full bg-slate-200 mx-auto mt-2.5 sm:hidden shrink-0" />
            <div className="px-5 py-4 flex items-center justify-between border-b border-slate-100 shrink-0 bg-white">
              <div className="flex items-center gap-2">
                <Edit3 className="w-5 h-5 text-emerald-600" />
                <h3 className="font-black text-base text-slate-900">Edit Vehicle Listing</h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingVehicle(null)}
                className="w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveVehicleEdit} className="flex flex-col flex-1 min-h-0">
              <div className="p-5 overflow-y-auto flex-1 space-y-3.5 rido-scroll-emerald">
                {/* Vehicle Title & Model */}
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Vehicle Make, Model &amp; Year *</label>
                  <input
                    type="text"
                    required
                    value={editingVehicle.title}
                    onChange={(e) => setEditingVehicle({ ...editingVehicle, title: e.target.value })}
                    placeholder="e.g. Toyota Corolla Altis Grande 2024"
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-900"
                  />
                </div>

                {/* Registration Number & City */}
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Registration # *</label>
                    <input
                      type="text"
                      required
                      value={editingVehicle.reg}
                      onChange={(e) => setEditingVehicle({ ...editingVehicle, reg: e.target.value })}
                      className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono font-bold"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Operating City</label>
                    <select
                      value={editingVehicle.city}
                      onChange={(e) => setEditingVehicle({ ...editingVehicle, city: e.target.value })}
                      className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                    >
                      {listerAvailableCities.map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Rates */}
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Daily Rent Rate (PKR / Day) *</label>
                    <input
                      type="number"
                      required
                      value={editingVehicle.dailyRate}
                      onChange={(e) => setEditingVehicle({ ...editingVehicle, dailyRate: Number(e.target.value) })}
                      className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono font-bold text-emerald-800"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">With-Driver Daily Rent (PKR)</label>
                    <input
                      type="number"
                      value={editingVehicle.withDriverRate || editingVehicle.dailyRate + 2500}
                      onChange={(e) => setEditingVehicle({ ...editingVehicle, withDriverRate: Number(e.target.value) })}
                      className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono font-bold"
                    />
                  </div>
                </div>

                {/* Weekly & Monthly Rates (Optional) */}
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Weekly Rent (PKR, Optional)</label>
                    <input
                      type="number"
                      value={editingVehicle.weeklyRate || ''}
                      onChange={(e) => setEditingVehicle({ ...editingVehicle, weeklyRate: e.target.value ? Number(e.target.value) : undefined })}
                      placeholder="e.g. 28000"
                      className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono font-bold"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Monthly Rent (PKR, Optional)</label>
                    <input
                      type="number"
                      value={editingVehicle.monthlyRate || ''}
                      onChange={(e) => setEditingVehicle({ ...editingVehicle, monthlyRate: e.target.value ? Number(e.target.value) : undefined })}
                      placeholder="e.g. 95000"
                      className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono font-bold"
                    />
                  </div>
                </div>

                {/* Vehicle Photos (1 to 5 Mandatory, Max 3MB each) & YouTube Video URL */}
                <div className="space-y-3">
                  <VehiclePhotoGalleryUploader
                    images={
                      Array.isArray(editingVehicle.images)
                        ? editingVehicle.images
                        : editingVehicle.img
                          ? [editingVehicle.img]
                          : []
                    }
                    onChange={(nextImgs) =>
                      setEditingVehicle({
                        ...editingVehicle,
                        images: nextImgs,
                        img: nextImgs[0] || '',
                      })
                    }
                    themeTone="emerald"
                    label="Vehicle Pictures (1 to 5 Mandatory) *"
                    helperText="Add or reorder up to 5 vehicle pictures (max 3MB each). All image formats, iPhone HEIC & PDF supported."
                    onUploadingChange={setEditVehicleUploading}
                    compact
                  />
                  <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200">
                    <label className="font-bold text-slate-700 block mb-1">YouTube Video URL (Optional)</label>
                    <input
                      type="url"
                      value={editingVehicle.youtubeUrl || ''}
                      onChange={(e) => setEditingVehicle({ ...editingVehicle, youtubeUrl: e.target.value })}
                      placeholder="https://www.youtube.com/watch?v=..."
                      className="w-full p-2 bg-white border border-slate-200 rounded-xl text-xs"
                    />
                  </div>
                </div>

                {/* Description */}
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Description</label>
                  <textarea
                    rows={2}
                    value={editingVehicle.description || ''}
                    onChange={(e) => setEditingVehicle({ ...editingVehicle, description: e.target.value })}
                    placeholder="Share vehicle condition, AC, fuel average, or terms..."
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-medium"
                  />
                </div>

                {/* Transmission, Service Mode & Status */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Driver Option</label>
                    <select
                      value={editingVehicle.serviceScope || editingVehicle.driverMode || 'BOTH'}
                      onChange={(e) =>
                        setEditingVehicle({
                          ...editingVehicle,
                          serviceScope: e.target.value,
                          driverMode: e.target.value,
                          withDriver: e.target.value !== 'WITHOUT_DRIVER',
                        })
                      }
                      className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                    >
                      <option value="BOTH">With &amp; Without Driver</option>
                      <option value="WITH_DRIVER">With Driver Only</option>
                      <option value="WITHOUT_DRIVER">Self-Drive Only (No Driver)</option>
                    </select>
                  </div>
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Transmission</label>
                    <select
                      value={editingVehicle.transmission || 'Automatic'}
                      onChange={(e) => setEditingVehicle({ ...editingVehicle, transmission: e.target.value })}
                      className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                    >
                      <option value="Automatic">Automatic Transmission</option>
                      <option value="Manual">Manual Transmission</option>
                    </select>
                  </div>
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Moderation Status</label>
                    <div className="w-full p-2.5 bg-emerald-50/70 border border-emerald-200 rounded-xl font-bold text-emerald-900 text-xs">
                      {editingVehicle.status === 'REJECTED'
                        ? '↻ Will Re-submit to Admin Approval'
                        : '⏳ Sends Updates for Safety Review'}
                    </div>
                  </div>
                </div>

                {/* Assigned Driver / Captain */}
                <div>
                  <label className="font-bold text-slate-700 block mb-1">
                    {isPakistan ? 'Assigned Driver / Captain Name' : 'Assigned Captain / Driver Name'}
                  </label>
                  <input
                    type="text"
                    value={editingVehicle.assignedDriver || ''}
                    onChange={(e) => setEditingVehicle({ ...editingVehicle, assignedDriver: e.target.value })}
                    placeholder="e.g. Tariq Mahmood (or leave empty for Self-Drive Only)"
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-medium"
                  />
                </div>

                {/* Location Area */}
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Showroom / Pickup Location</label>
                  <input
                    type="text"
                    value={editingVehicle.location || ''}
                    onChange={(e) => setEditingVehicle({ ...editingVehicle, location: e.target.value })}
                    placeholder="e.g. DHA Phase 5 / Centaurus Mall"
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-medium"
                  />
                </div>

                {/* Customer Booking & Contact Requirement */}
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Customer Booking &amp; Direct Contact Policy</label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingVehicle({ ...editingVehicle, bookingRequirement: 'REQUIRED_DETAILS' })}
                      className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
                        (editingVehicle.bookingRequirement || 'REQUIRED_DETAILS') === 'REQUIRED_DETAILS'
                          ? 'bg-emerald-50 border-emerald-500 text-emerald-950 font-bold ring-1 ring-emerald-500'
                          : 'bg-slate-50 border-slate-200 text-slate-700 font-medium'
                      }`}
                    >
                      <span className="block text-xs">🔒 Required Details (Default)</span>
                      <span className="text-[10px] text-slate-500 block leading-tight mt-0.5">
                        Customer must provide verified Name &amp; Phone before connecting.
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setEditingVehicle({ ...editingVehicle, bookingRequirement: 'DIRECT_CONTACT' })}
                      className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
                        editingVehicle.bookingRequirement === 'DIRECT_CONTACT'
                          ? 'bg-blue-50 border-blue-500 text-blue-950 font-bold ring-1 ring-blue-500'
                          : 'bg-slate-50 border-slate-200 text-slate-700 font-medium'
                      }`}
                    >
                      <span className="block text-xs">⚡ Direct Contact (No Form)</span>
                      <span className="text-[10px] text-slate-500 block leading-tight mt-0.5">
                        Allow customers to connect directly on WhatsApp without forms.
                      </span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Sticky Bottom Actions */}
              <div className="px-5 py-3.5 bg-slate-50/95 border-t border-slate-100 flex justify-end gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setEditingVehicle(null)}
                  className="px-4 py-2.5 border border-slate-200 bg-white rounded-xl font-bold text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={editVehicleUploading}
                  className="px-6 py-2.5 bg-[#0B6B4F] hover:bg-[#08513C] disabled:opacity-60 text-white font-black rounded-xl shadow-sm transition cursor-pointer"
                >
                  {editVehicleUploading
                    ? 'Uploading Photos...'
                    : editingVehicle.status === 'REJECTED'
                      ? 'Save & Re-submit for Approval'
                      : 'Save & Send for Review'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* SUBSCRIPTION REQUIRED MODAL */}
      {showSubscriptionRequiredModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="rido-app-sheet bg-white rounded-t-3xl sm:rounded-3xl sm:max-w-md w-full p-6 shadow-2xl border border-slate-200 max-h-[90dvh] overflow-y-auto rido-scroll-emerald space-y-4">
            <div className="w-10 h-1.5 rounded-full bg-slate-200 mx-auto -mt-2 mb-2 sm:hidden" />
            <div className="flex items-start justify-between">
              <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-800 flex items-center justify-center text-2xl">
                ⚡
              </div>
              <button
                type="button"
                onClick={() => setShowSubscriptionRequiredModal(false)}
                className="w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500 hover:text-slate-700 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div>
              <h3 className="text-base font-black text-slate-900">
                Listing Saved as Pending — Subscription Required to Go LIVE
              </h3>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                Your vehicle has been successfully saved to your roster as <strong className="text-amber-700">Pending Approval</strong>. To make this listing LIVE on the public marketplace and start receiving customer booking calls &amp; WhatsApp leads, please activate your subscription pass.
              </p>
            </div>

            <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-3.5 space-y-1.5 text-xs text-emerald-950">
              <div className="flex items-center gap-2 font-bold">
                <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Unlimited direct customer phone &amp; WhatsApp calls</span>
              </div>
              <div className="flex items-center gap-2 font-bold">
                <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Direct booking inquiries &amp; fleet analytics</span>
              </div>
              <div className="flex items-center gap-2 font-bold">
                <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Featured packages include Blue Verified Partner badge &amp; weekly boosts</span>
              </div>
            </div>

            <div className="space-y-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setShowSubscriptionRequiredModal(false);
                  setActiveTab('subscription');
                }}
                className="w-full py-3 bg-[#0B6B4F] hover:bg-[#08513C] text-white rounded-xl text-xs font-black shadow-md transition cursor-pointer flex items-center justify-center gap-2"
              >
                <span>⚡ View Subscription Packages &amp; Activate</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowSubscriptionRequiredModal(false);
                  setActiveTab('fleet');
                }}
                className="w-full py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition cursor-pointer"
              >
                👀 View My Listings (Saved as Pending)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Global Mobile Bottom Navigation Bar */}
      <MobileNavBar />
    </div>
  );
}
