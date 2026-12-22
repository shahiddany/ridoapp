'use client';

import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Car,
  MapPin,
  Clock,
  Calendar,
  Users,
  ShieldCheck,
  PlusCircle,
  Phone,
  MessageCircle,
  Trash2,
  CheckCircle2,
  AlertCircle,
  DollarSign,
  ArrowRight,
  Sparkles,
  ExternalLink,
  ChevronDown,
  Navigation,
  FileText,
  CreditCard,
  Building,
  HelpCircle,
  Eye,
  LogOut,
  X,
  Share2,
  BarChart2,
  Settings,
  BookOpen,
  Edit3,
  PauseCircle,
  PlayCircle,
  ArrowLeftRight,
  RefreshCw,
} from 'lucide-react';
import { AppHeader } from '@/components/AppHeader';
import { MobileNavBar } from '@/components/MobileNavBar';
import { MobileDashboardNavHub, MobileDashboardGroup } from '@/components/MobileDashboardNavHub';
import { BillingHistoryManager } from '@/components/BillingHistoryManager';
import { SubscriptionExtensionCelebration } from '@/components/SubscriptionExtensionCelebration';
import { InAppUserGuide, DashboardTabScrollAnchor } from '@/components/InAppUserGuide';
import { BlueVerifiedBadge } from '@/components/BlueVerifiedBadge';
import { FeaturedUpsellBanner } from '@/components/FeaturedUpsellBanner';
import { ListingApprovalCountdown, ListingLiveStatusStrip } from '@/components/ListingApprovalCountdown';
import { DashboardPageSkeleton } from '@/components/DashboardPageSkeleton';
import { DashboardStoreWidget } from '@/components/DashboardStoreWidget';
import { AnalyticsReportHub } from '@/components/AnalyticsReportHub';
import { ListerAccountSettings } from '@/components/lister/ListerAccountSettings';
import { ListerAutoReplyPanel } from '@/components/ListerAutoReplyPanel';
import { SupportTicketsHub } from '@/components/SupportTicketsHub';
import { PartnerRentalLedgerHub } from '@/components/PartnerRentalLedgerHub';
import { PartnerAccountHub } from '@/components/PartnerAccountHub';
import { PartnerHireRidoDriverHub } from '@/components/PartnerHireRidoDriverHub';
import { PakistanCityPicker } from '@/components/PakistanCityPicker';
import { VehiclePhotoGalleryUploader } from '@/components/VehiclePhotoGalleryUploader';
import {
  CITY_RIDES_DATA,
  CityRideItem,
  getCustomCityRides,
  saveCustomCityRide,
  deleteCustomCityRide,
} from '@/data/marketplaceData';
import { getActiveUser, setActiveUser, logoutActiveUser, RegisteredUser, getUserDashboardPath } from '@/data/userAuth';
import { formatPKR, maskPhone } from '@/lib/api';

function normalizeIntercityScheduleParts(raw?: string | null): { cadence: string; timing: string; display: string } {
  const cleaned = String(raw || '').trim();
  if (!cleaned) {
    return { cadence: 'Daily Available', timing: '08:30 AM Daily', display: 'Daily Available · 08:30 AM Daily' };
  }
  const parts = cleaned
    .split(/\s*[·•]\s*/)
    .map((p) => p.trim())
    .filter(Boolean);
  // Deduplicate consecutive identical segments (e.g. "Daily Available · Daily Available · 08:30 AM Daily")
  const deduped: string[] = [];
  for (const seg of parts) {
    if (deduped.length === 0 || deduped[deduped.length - 1].toLowerCase() !== seg.toLowerCase()) {
      deduped.push(seg);
    }
  }
  if (deduped.length === 0) {
    return { cadence: 'Daily Available', timing: '08:30 AM Daily', display: 'Daily Available · 08:30 AM Daily' };
  }
  if (deduped.length === 1) {
    return { cadence: 'Daily Available', timing: deduped[0], display: deduped[0] };
  }
  const cadence = deduped[0];
  const timing = deduped.slice(1).join(' · ');
  return { cadence, timing, display: `${cadence} · ${timing}` };
}

interface PassengerInquiry {
  id: string;
  bookingId?: string;
  bookingRef?: string;
  leadId?: string;
  leadStatus?: string;
  isDbBooking?: boolean;
  passengerName: string;
  phone: string;
  route: string;
  travelDate: string;
  seatsRequested: number;
  type: 'SEAT_SHARING' | 'FULL_CAR';
  status: 'CONFIRMED' | 'PENDING' | 'COMPLETED';
  notes: string;
  createdAtIso?: string;
  confirmedAtIso?: string | null;
}

const DEFAULT_INQUIRIES: PassengerInquiry[] = [
  {
    id: 'inq-1',
    passengerName: 'Zubair Hashmi',
    phone: '+92 333 4512988',
    route: 'Karachi → Hyderabad (M-9)',
    travelDate: 'Tomorrow · 08:30 AM',
    seatsRequested: 1,
    type: 'SEAT_SHARING',
    status: 'CONFIRMED',
    notes: 'Pickup from Sohrab Goth M-9 Toll. Travelling light with 1 backpack.',
  },
  {
    id: 'inq-2',
    passengerName: 'Dr. Ayesha Siddiqui',
    phone: '+92 321 8847291',
    route: 'Hyderabad → Karachi (M-9)',
    travelDate: 'Saturday · 04:00 PM',
    seatsRequested: 4,
    type: 'FULL_CAR',
    status: 'PENDING',
    notes: 'Family booking for 3 adults + 1 child. Requested doorstep pickup from Latifabad.',
  },
  {
    id: 'inq-3',
    passengerName: 'Hamza Tariq',
    phone: '+92 345 7712390',
    route: 'Karachi → Hyderabad (M-9)',
    travelDate: 'Completed Yesterday',
    seatsRequested: 1,
    type: 'SEAT_SHARING',
    status: 'COMPLETED',
    notes: 'Met at Maskan Chowrangi. Fare paid in cash.',
  },
];

const DEFAULT_HIGHWAY_FLEET = [
  {
    id: 'fleet-1',
    model: 'Honda City 1.2 i-VTEC (2022)',
    reg: 'BDX-421 (Sindh)',
    seats: 4,
    mTagStatus: 'Active & Funded (M-9 & M-2)',
    acStatus: 'Chilled Dual AC',
    fitness: 'Highway Safety Inspected · Nov 2026',
    assignedRoute: 'Karachi ⇄ Hyderabad',
  },
  {
    id: 'fleet-2',
    model: 'Toyota Corolla Altis 1.6 (2023)',
    reg: 'LEA-901 (Islamabad)',
    seats: 4,
    mTagStatus: 'Active & Funded',
    acStatus: 'Automatic Climate Control',
    fitness: 'Motorway Police Compliant',
    assignedRoute: 'Lahore ⇄ Islamabad / Rawalpindi',
  },
];

function IntercityPortalContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [activeUser, setActiveUserState] = useState<RegisteredUser | null>(null);
  const [currentTab, setCurrentTab] = useState<'routes' | 'inquiries' | 'ledger' | 'fleet' | 'analytics' | 'billing' | 'settings'>('routes');

  useEffect(() => {
    const t = searchParams.get('tab');
    if (t && ['routes', 'inquiries', 'ledger', 'fleet', 'analytics', 'billing', 'settings'].includes(t)) {
      setCurrentTab(t as any);
    }
  }, [searchParams]);

  useEffect(() => {
    const onSwitchTab = (e: Event) => {
      const next = (e as CustomEvent)?.detail?.tab;
      if (next) setCurrentTab(next);
    };
    window.addEventListener('safarpk_intercity_switch_tab', onSwitchTab);
    return () => window.removeEventListener('safarpk_intercity_switch_tab', onSwitchTab);
  }, []);
  const [subStatusText, setSubStatusText] = useState<string>('Checking...');
  const [customRides, setCustomRides] = useState<CityRideItem[]>([]);
  const [featuredQuotaLimit, setFeaturedQuotaLimit] = useState<number>(0);
  const [weeklyBoostQuotaLimit, setWeeklyBoostQuotaLimit] = useState<number>(0);
  const [isVerifiedPartner, setIsVerifiedPartner] = useState<boolean>(false);
  const [subExpiresAtIso, setSubExpiresAtIso] = useState<string | null>(null);
  const [featuredExpiresAtIso, setFeaturedExpiresAtIso] = useState<string | null>(null);
  const [publishRouteFeatured, setPublishRouteFeatured] = useState<boolean>(false);
  const [inquiries, setInquiries] = useState<PassengerInquiry[]>([]);
  const [isNewRouteModalOpen, setIsNewRouteModalOpen] = useState(false);
  const [editingRouteId, setEditingRouteId] = useState<string | null>(null);
  const [routeSubmitError, setRouteSubmitError] = useState<string | null>(null);
  const [notification, setNotification] = useState<string | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [loadingRoutes, setLoadingRoutes] = useState(true);
  const [sessionTick, setSessionTick] = useState(0);

  // Form State for New Intercity Route
  const [fromCity, setFromCity] = useState('Karachi');
  const [pickupPoint, setPickupPoint] = useState('');
  const [toCity, setToCity] = useState('Hyderabad');
  const [dropPoint, setDropPoint] = useState('');
  const [rideType, setRideType] = useState<'SEAT_SHARING' | 'FULL_CAR' | 'BOTH'>('SEAT_SHARING');
  const [carModel, setCarModel] = useState('Honda City 1.2 · Chilled AC');
  const [availableSeats, setAvailableSeats] = useState(2);
  const [totalSeats, setTotalSeats] = useState(4);
  const [pricePerSeat, setPricePerSeat] = useState(1500);
  const [fullCarPrice, setFullCarPrice] = useState(6500);
  const [departureTime, setDepartureTime] = useState('08:30 AM Daily');
  const [departureDate, setDepartureDate] = useState('Daily Available');
  const [highwayTag, setHighwayTag] = useState('Motorway Express');
  const [baggageNote, setBaggageNote] = useState('1 medium bag / backpack per seat');
  const [operatorPhone, setOperatorPhone] = useState('+92 312 9988776');
  const [operatorWhatsApp, setOperatorWhatsApp] = useState('923129988776');
  const [routeImages, setRouteImages] = useState<string[]>([]);
  const [routePhotosUploading, setRoutePhotosUploading] = useState(false);

  // Load Active User & Routes & enforce Operator guard
  useEffect(() => {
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
          window.location.replace('/login?redirect=/intercity');
        })
        .catch(() => {
          window.location.replace('/login?redirect=/intercity');
        });
      return;
    }
    if (user.role !== 'PROVIDER' || user.providerSubtype !== 'CITY_TO_CITY') {
      if (typeof window !== 'undefined') {
        window.location.replace(getUserDashboardPath(user));
      }
      return;
    }
    setActiveUserState(user);
    setAuthChecked(true);
    setCustomRides([]);
    try {
      localStorage.removeItem('safarpk_custom_city_rides');
    } catch {}

    const loadLiveRoutesAndSubscription = (isInitial = false) => {
      if (isInitial) setLoadingRoutes(true);
      fetch(`/api/intercity?providerId=${encodeURIComponent(user.id)}&includePaused=true&t=${Date.now()}`, {
        credentials: 'include',
        cache: 'no-store',
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (d?.success && Array.isArray(d.trips)) {
            const dbMapped: CityRideItem[] = d.trips.map((t: any) => {
              const rawMode = String(t.booking_mode || 'BOTH').toUpperCase();
              const normalizedRideType: 'SEAT_SHARING' | 'FULL_CAR' | 'BOTH' =
                rawMode === 'SEATS' || rawMode === 'SEAT_SHARING'
                  ? 'SEAT_SHARING'
                  : rawMode === 'FULL_CAR'
                  ? 'FULL_CAR'
                  : 'BOTH';
              return {
                id: String(t.id),
                op: t.operator_name || user.businessName || user.name || 'Intercity Operator',
                car: t.vehicle_type || 'Highway Vehicle',
                fromCity: t.origin_city,
                toCity: t.destination_city,
                bag: t.baggage_allowance || t.route_via || 'Motorway Route',
                time:
                  t.schedule_label
                    ? normalizeIntercityScheduleParts(t.schedule_label).display
                    : t.departure_time
                      ? new Date(t.departure_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                      : 'Daily',
                duration: t.route_via || 'Highway Motorway',
                one: Number(t.full_car_fare_pkr || t.per_seat_fare_pkr || 0),
                ret: Math.round(Number(t.full_car_fare_pkr || t.per_seat_fare_pkr || 0) * 1.8),
                ver: Boolean(t.is_verified_partner),
                tags: [t.route_via || 'Highway Motorway', `${t.available_seats ?? 0} Seats Open`],
                category: normalizedRideType === 'SEAT_SHARING' ? 'Seat Sharing (Carpool)' : 'Private Highway Car',
                phone: t.phone || user.phone || '',
                whatsapp: (t.phone || user.phone || '').replace(/[^0-9]/g, ''),
                rideType: normalizedRideType,
                pricePerSeat: t.per_seat_fare_pkr ? Number(t.per_seat_fare_pkr) : undefined,
                availableSeats: Number(t.available_seats ?? 0),
                totalSeats: Number(t.total_seats ?? 4),
                departureTime: t.schedule_label ? normalizeIntercityScheduleParts(t.schedule_label).display : 'Daily',
                pickupPoint: t.pickup_point || undefined,
                dropPoint: t.drop_point || undefined,
                image: Array.isArray(t.image_gallery) && t.image_gallery[0] ? String(t.image_gallery[0]) : '',
                images: Array.isArray(t.image_gallery) ? t.image_gallery.map(String).filter(Boolean).slice(0, 5) : [],
                rating: Number(t.rating ?? 4.9),
                isPaused: Boolean(t.is_paused),
                isFeatured: Boolean(t.is_featured),
                weeklyBoostsUsed: Number(t.weekly_boosts_used || 0),
                boostWindowStartedAt: t.boost_window_started_at || null,
                moderationStatus: t.moderation_status || 'APPROVED',
                moderationNote: t.moderation_note || '',
                createdAt: t.created_at || new Date().toISOString(),
                subscriptionExpiresAt: t.subscription_expires_at || null,
              } as any;
            });
            setCustomRides(dbMapped);
          }
        })
        .catch(() => {})
        .finally(() => {
          if (isInitial) setLoadingRoutes(false);
        });

      fetch(`/api/subscriptions?t=${Date.now()}`, { credentials: 'include', cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .then((sData) => {
          if (sData?.success && Array.isArray(sData.subscriptions)) {
            const activeSub = sData.subscriptions.find(
              (s: any) =>
                String(s.purchase_type || 'SUBSCRIPTION') !== 'FEATURED_ADDON' &&
                s.status === 'ACTIVE' &&
                (!s.expires_at || new Date(s.expires_at) > new Date())
            );
            const pendingSub = sData.subscriptions.find((s: any) => s.status === 'PENDING_APPROVAL');
            setSubStatusText(activeSub ? 'Active Pass' : pendingSub ? 'In Review' : 'Pass Required');
            setFeaturedQuotaLimit(Number(activeSub?.featured_quota || 0));
            setWeeklyBoostQuotaLimit(Number(activeSub?.weekly_boost_quota || 0));
            setIsVerifiedPartner(Boolean(activeSub?.includes_verified_badge));
            setSubExpiresAtIso(activeSub?.expires_at || null);
            setFeaturedExpiresAtIso(activeSub?.featured_entitlement_expires_at || activeSub?.expires_at || null);
          } else {
            setSubStatusText('Pass Required');
          }
        })
        .catch(() => setSubStatusText('Pass Required'));
    };

    // Fetch live Neon DB intercity routes & active featured quota (plus live background sync every 8s & on approval notification!)
    loadLiveRoutesAndSubscription(true);
    const livePoll = window.setInterval(() => {
      if (typeof document === 'undefined' || document.visibilityState === 'visible') {
        loadLiveRoutesAndSubscription(false);
      }
    }, 8_000);
    const onLivePartnerSync = () => loadLiveRoutesAndSubscription(false);
    window.addEventListener('rido_partner_listings_sync', onLivePartnerSync);
    window.addEventListener('focus', onLivePartnerSync);

    Promise.all([
      fetch('/api/bookings', { credentials: 'include', cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)),
      fetch('/api/leads', { credentials: 'include', cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)),
    ])
      .then(([bData, lData]) => {
        const loaded: PassengerInquiry[] = [];
        if (bData?.success && Array.isArray(bData.bookings)) {
          for (const b of bData.bookings) {
            if (b.lister_id === user.id && b.booking_status !== 'DECLINED' && b.booking_status !== 'CANCELLED') {
              loaded.push({
                id: String(b.id),
                bookingId: String(b.id),
                bookingRef: b.booking_reference || undefined,
                isDbBooking: true,
                passengerName: b.customer_name || 'Verified Passenger',
                phone: b.customer_phone || '',
                route: b.listing_title || `${b.pickup_location || 'Origin'} → ${b.dropoff_location || 'Destination'}`,
                travelDate: b.start_date ? String(b.start_date).slice(0, 10) : 'Scheduled',
                seatsRequested: Number(b.metadata?.seatsCount || 1),
                type: String(b.special_requests || '').toLowerCase().includes('full') ? 'FULL_CAR' : 'SEAT_SHARING',
                status: b.booking_status === 'CONFIRMED' ? 'CONFIRMED' : b.booking_status === 'COMPLETED' ? 'COMPLETED' : 'PENDING',
                notes: b.special_requests || '',
                createdAtIso: b.created_at || undefined,
                confirmedAtIso: b.confirmed_at || null,
              });
            }
          }
        }
        if (lData?.success && Array.isArray(lData.leads)) {
          for (const ld of lData.leads) {
            if (ld.provider_id === user.id) {
              loaded.push({
                id: String(ld.id),
                leadId: String(ld.id),
                leadStatus: String(ld.status || 'NEW').toUpperCase(),
                passengerName: ld.customer_name || 'Traveler Inquiry',
                phone: ld.customer_phone || '',
                route: ld.listing_title || `${ld.city || 'Highway'} Route`,
                travelDate: ld.created_at ? new Date(ld.created_at).toLocaleDateString('en-GB') : 'Recent',
                seatsRequested: 1,
                type: 'SEAT_SHARING',
                status: ld.status === 'CONVERTED' ? 'CONFIRMED' : 'PENDING',
                notes: ld.notes || `${ld.action_type || 'WhatsApp'} inquiry`,
              });
            }
          }
        }
        setInquiries(loaded);
      })
      .catch(() => {});

    if (user?.phone) {
      setOperatorPhone(user.phone);
      const cleanPhone = user.phone.replace(/[^0-9]/g, '');
      if (cleanPhone) setOperatorWhatsApp(cleanPhone.startsWith('0') ? '92' + cleanPhone.slice(1) : cleanPhone);
    }

    return () => {
      window.clearInterval(livePoll);
      window.removeEventListener('rido_partner_listings_sync', onLivePartnerSync);
      window.removeEventListener('focus', onLivePartnerSync);
    };
  }, [sessionTick]);

  // Sync tab with URL query parameter if present
  useEffect(() => {
    const tabParam = searchParams.get('tab');
    if (tabParam === 'subscription') {
      setCurrentTab('billing');
    } else if (
      tabParam === 'routes' ||
      tabParam === 'inquiries' ||
      tabParam === 'ledger' ||
      tabParam === 'fleet' ||
      tabParam === 'analytics' ||
      tabParam === 'billing' ||
      tabParam === 'settings'
    ) {
      setCurrentTab(tabParam);
    }
    if (searchParams.get('action') === 'new') {
      setIsNewRouteModalOpen(true);
    }
  }, [searchParams]);

  const showNotificationBanner = (msg: string) => {
    setNotification(msg);
    setTimeout(() => setNotification(null), 4500);
  };

  const handleCreateRoute = async (e: React.FormEvent) => {
    e.preventDefault();
    setRouteSubmitError(null);

    if (routePhotosUploading) {
      setRouteSubmitError('Please wait for your vehicle pictures to finish uploading.');
      return;
    }
    if (routeImages.length < 1 || routeImages.length > 5) {
      setRouteSubmitError('Please upload at least 1 vehicle picture (up to 5 pictures allowed, max 3MB each).');
      return;
    }

    const operatorName = activeUser?.businessName || activeUser?.name || 'Intercity Operator';
    const bookingMode =
      rideType === 'SEAT_SHARING' ? 'SEATS' : rideType === 'FULL_CAR' ? 'FULL_CAR' : 'BOTH';

    try {
      const depIso = new Date(Date.now() + 3600_000).toISOString();
      const cleanCadence = departureDate.trim();
      const cleanTiming = departureTime.trim();
      const rawSchedule =
        cleanCadence && cleanTiming && !cleanTiming.toLowerCase().startsWith(cleanCadence.toLowerCase())
          ? `${cleanCadence} · ${cleanTiming}`
          : cleanTiming || cleanCadence;
      const scheduleText = normalizeIntercityScheduleParts(rawSchedule).display;
      const isEditingDb = Boolean(editingRouteId && !editingRouteId.startsWith('c2c-user-'));
      const editingExistingRoute = isEditingDb ? customRides.find((r) => r.id === editingRouteId) : null;
      const wasRejectedEdit = (editingExistingRoute as any)?.moderationStatus === 'REJECTED';
      const res = await fetch('/api/intercity', {
        method: isEditingDb ? 'PATCH' : 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...(isEditingDb ? { id: editingRouteId, resubmitForApproval: true } : {}),
          originCity: fromCity.trim(),
          destinationCity: toCity.trim(),
          routeVia: highwayTag,
          departureTime: depIso,
          vehicleType: carModel.trim() || 'Executive Sedan',
          totalSeats: Number(totalSeats) || 4,
          availableSeats: Number(availableSeats) || Number(totalSeats) || 4,
          perSeatFarePkr: Number(rideType === 'FULL_CAR' ? Math.max(500, Math.round(fullCarPrice / 4)) : pricePerSeat) || 1500,
          fullCarFarePkr: Number(fullCarPrice) || 0,
          bookingMode,
          operatorName,
          phone: operatorPhone,
          pickupPoint: pickupPoint.trim(),
          dropPoint: dropPoint.trim(),
          scheduleLabel: scheduleText,
          baggageAllowance: baggageNote.trim(),
          imageGallery: routeImages.slice(0, 5),
          wantFeatured: publishRouteFeatured,
        }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success && data?.trip) {
        const t = data.trip;
        const cleanSavedSchedule = normalizeIntercityScheduleParts(t.schedule_label || scheduleText).display;
        const createdDbRoute: CityRideItem = {
          id: String(t.id),
          op: t.operator_name || operatorName,
          car: t.vehicle_type || carModel,
          fromCity: t.origin_city || fromCity.trim(),
          toCity: t.destination_city || toCity.trim(),
          bag: t.baggage_allowance || baggageNote,
          time: cleanSavedSchedule,
          duration: t.route_via || `${highwayTag} route`,
          one: Number(t.full_car_fare_pkr || fullCarPrice || t.per_seat_fare_pkr || 0),
          ret: Math.round(Number(t.full_car_fare_pkr || fullCarPrice || t.per_seat_fare_pkr || 0) * 1.8),
          ver: isVerifiedPartner,
          tags: [highwayTag, `${t.available_seats ?? availableSeats} Seats Open`, 'Tolls Included'],
          category: rideType === 'SEAT_SHARING' ? 'Seat Sharing (Carpool)' : 'Private Highway Car',
          phone: t.phone || operatorPhone,
          whatsapp: (t.phone || operatorWhatsApp || '').replace(/[^0-9]/g, ''),
          rideType,
          pricePerSeat: rideType !== 'FULL_CAR' ? Number(t.per_seat_fare_pkr || pricePerSeat) : undefined,
          availableSeats: Number(t.available_seats ?? availableSeats),
          totalSeats: Number(t.total_seats ?? totalSeats),
          departureTime: cleanSavedSchedule,
          departureDate: cleanCadence,
          pickupPoint: t.pickup_point || pickupPoint,
          dropPoint: t.drop_point || dropPoint,
          image: Array.isArray(t.image_gallery) && t.image_gallery[0] ? String(t.image_gallery[0]) : routeImages[0] || '',
          images: Array.isArray(t.image_gallery) && t.image_gallery.length > 0 ? t.image_gallery.map(String).filter(Boolean).slice(0, 5) : routeImages.slice(0, 5),
          rating: Number(t.rating ?? 4.8),
          isPaused: Boolean(t.is_paused),
          isFeatured: Boolean(t.is_featured),
          weeklyBoostsUsed: Number(t.weekly_boosts_used || 0),
          boostWindowStartedAt: t.boost_window_started_at || null,
          moderationStatus: t.moderation_status || 'PENDING_APPROVAL',
          moderationNote: t.moderation_note || '',
          createdAt: t.created_at || new Date().toISOString(),
        } as any;
        setCustomRides((prev) =>
          isEditingDb
            ? prev.map((r) => (r.id === String(t.id) ? createdDbRoute : r))
            : [createdDbRoute, ...prev]
        );
        setEditingRouteId(null);
        setPublishRouteFeatured(false);
        setRouteImages([]);
        setRouteSubmitError(null);
        setIsNewRouteModalOpen(false);
        setCurrentTab('routes');
        const resolvedMod = String(t.moderation_status || 'PENDING_APPROVAL').toUpperCase();
        showNotificationBanner(
          resolvedMod === 'APPROVED'
            ? `✅ Route ${fromCity} ➔ ${toCity} is now LIVE on Rido!`
            : wasRejectedEdit
              ? `⏳ Revised route ${fromCity} ➔ ${toCity} re-submitted to Admin for approval! Safety review completes within 24 working hours.`
              : isEditingDb
                ? `⏳ Updated route ${fromCity} ➔ ${toCity} sent for Admin approval (24h safety queue).`
                : `⏳ Route ${fromCity} ➔ ${toCity} submitted! Safety review completes within 24 working hours.`
        );
        return;
      }
      const errMsg = data?.error || 'Could not save intercity route to Neon database. Please verify your active subscription and fields.';
      setRouteSubmitError(errMsg);
      showNotificationBanner(`⚠️ ${errMsg}`);
    } catch {
      const netMsg = 'Network error while saving intercity route. Please check your connection and try again.';
      setRouteSubmitError(netMsg);
      showNotificationBanner(`⚠️ ${netMsg}`);
    }
  };

  const handleDeleteRoute = async (id: string, name: string) => {
    if (!window.confirm(`Are you sure you want to remove the route "${name}"?`)) return;
    if (!id.startsWith('c2c-user-')) {
      try {
        const res = await fetch(`/api/intercity?id=${encodeURIComponent(id)}`, {
          method: 'DELETE',
          credentials: 'include',
        });
        if (!res.ok) {
          const err = await res.json().catch(() => null);
          showNotificationBanner(`⚠️ ${err?.error || 'Could not remove route.'}`);
          return;
        }
      } catch {
        showNotificationBanner('⚠️ Network error while removing route.');
        return;
      }
    } else {
      deleteCustomCityRide(id);
    }
    setCustomRides((prev) => prev.filter((r) => r.id !== id));
    showNotificationBanner(`Route has been removed from marketplace.`);
  };

  // Compile operator's visible routes from live DB/custom routes only (no demo fallback)
  const operatorRoutes = [
    ...customRides,
  ];

  // Distinct count
  const uniqueRoutes = Array.from(new Map(operatorRoutes.map((r) => [r.id, r])).values());

  const totalSeatsAvailable = uniqueRoutes.reduce((acc, r) => acc + (r.availableSeats || 0), 0);

  const tabs = [
    { id: 'routes', label: 'Published Routes', icon: Navigation, count: uniqueRoutes.length },
    { id: 'inquiries', label: 'Passenger Requests', icon: Users, count: inquiries.filter((i) => i.status === 'PENDING').length },
    { id: 'ledger', label: 'Trip Sales & Records', icon: BookOpen, count: undefined },
    { id: 'fleet', label: 'Highway Fleet', icon: Car, count: uniqueRoutes.length },
    { id: 'analytics', label: 'Analytics & Leads', icon: BarChart2, count: undefined },
    { id: 'billing', label: 'Subscription & Pass', icon: CreditCard, count: undefined },
    { id: 'settings', label: 'Account Settings', icon: Settings, count: undefined },
  ];

  if (!authChecked) {
    return <DashboardPageSkeleton darkHeader />;
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] font-sans flex flex-col pb-24 md:pb-12">
      <AppHeader />

      {/* Compact Operator Top Bar — Clean White Desktop Header & Mobile Native App Strip */}
      <div className="bg-white border-b border-slate-200/90 shadow-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3.5 sm:py-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-teal-50 border border-teal-200 flex items-center justify-center text-teal-700 shrink-0">
                <Navigation className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="text-base sm:text-xl font-extrabold tracking-tight text-slate-900 truncate">
                    {activeUser?.businessName || activeUser?.name || 'Intercity Highway Fleet'}
                  </h1>
                  <BlueVerifiedBadge verified={isVerifiedPartner} showText />
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider inline-flex items-center gap-1 border ${
                      subStatusText === 'Active Pass'
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                        : 'bg-amber-50 text-amber-800 border-amber-300'
                    }`}
                  >
                    {subStatusText === 'Active Pass' ? (
                      <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                    ) : (
                      <AlertCircle className="w-3 h-3 text-amber-600" />
                    )}
                    <span>{subStatusText}</span>
                  </span>
                </div>
                <p className="text-[11px] sm:text-xs text-slate-500 mt-0.5 flex items-center gap-1.5 flex-wrap">
                  <span>Operator: <strong className="text-slate-700">{activeUser?.name || 'Operator'}</strong></span>
                  <span className="text-slate-300">·</span>
                  <span className="text-teal-700 font-mono font-bold">{operatorPhone}</span>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              <button
                type="button"
                onClick={() => setCurrentTab('ledger')}
                className="flex-1 sm:flex-none h-9 px-3.5 rounded-xl bg-teal-50 text-teal-900 hover:bg-teal-100 border border-teal-200 font-extrabold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
              >
                <BookOpen className="w-3.5 h-3.5 text-teal-700" />
                <span>+ Log Trip</span>
              </button>
              <button
                type="button"
                onClick={() => setIsNewRouteModalOpen(true)}
                className="flex-1 sm:flex-none h-9 px-3.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-sm transition active:scale-95 cursor-pointer"
              >
                <PlusCircle className="w-3.5 h-3.5" />
                <span>+ Post Route</span>
              </button>
              <Link
                href="/city-to-city"
                target="_blank"
                className="h-9 px-3 rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs font-semibold flex items-center justify-center gap-1.5 transition"
                title="View how passengers see city-to-city rides"
              >
                <Eye className="w-3.5 h-3.5 text-slate-500" />
                <span className="hidden sm:inline">Public Search</span>
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Notification Toast */}
      {notification && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-4 w-full">
          <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm font-semibold flex items-center justify-between shadow-sm animate-fadeIn">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{notification}</span>
            </div>
            <button onClick={() => setNotification(null)} className="text-emerald-700 hover:text-emerald-900 cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Main Container: Mobile App Grouped Hub on < lg, Proper 2-Column Desktop Workspace on lg+ */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-6 w-full flex-1 grid grid-cols-1 lg:grid-cols-4 gap-5 lg:gap-6 items-start">
        {/* Mobile Grouped Native App Hub (< lg screens) */}
        <div className="lg:hidden col-span-1">
          <MobileDashboardNavHub
            tone="teal"
            activeTab={currentTab}
            onSelectTab={(tabId) => setCurrentTab(tabId as any)}
            groups={
              [
                {
                  id: 'routes_group',
                  label: 'Routes',
                  icon: Navigation,
                  badge: uniqueRoutes.length,
                  items: [
                    { id: 'routes', label: 'Published Routes', icon: Navigation, badge: uniqueRoutes.length },
                    { id: 'fleet', label: 'Highway Fleet', icon: Car, badge: uniqueRoutes.length },
                  ],
                },
                {
                  id: 'passengers_group',
                  label: 'Requests',
                  icon: Users,
                  badge: inquiries.filter((i) => i.status === 'PENDING').length,
                  items: [
                    {
                      id: 'inquiries',
                      label: 'Requests',
                      icon: Users,
                      badge: inquiries.filter((i) => i.status === 'PENDING').length,
                    },
                    { id: 'ledger', label: 'Trip Log', icon: BookOpen },
                    { id: 'analytics', label: 'Analytics', icon: BarChart2 },
                  ],
                },
                {
                  id: 'account_group',
                  label: 'Account',
                  icon: CreditCard,
                  items: [
                    { id: 'billing', label: 'Pass & Billing', icon: CreditCard },
                    { id: 'settings', label: 'Settings', icon: Settings },
                  ],
                },
              ] as MobileDashboardGroup[]
            }
          />
        </div>

        {/* Desktop Left Sidebar Navigation (lg+ screens — Matches Lister, Provider, Driver & Customer) */}
        <aside className="hidden lg:block space-y-3 sticky top-20">
          <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-xs">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-teal-50 border border-teal-200 text-teal-700 flex items-center justify-center shrink-0">
                <Navigation className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <h3 className="font-bold text-sm text-slate-900 truncate">
                    {activeUser?.businessName || activeUser?.name || 'Intercity Operator'}
                  </h3>
                  <BlueVerifiedBadge verified={isVerifiedPartner} size={13} />
                </div>
                <span className="text-[11px] text-slate-500 block truncate">
                  {activeUser?.city || 'Nationwide Highway'} · City-to-City
                </span>
                <span
                  className={`text-[10px] font-bold px-2 py-0.5 rounded border inline-block mt-1 ${
                    subStatusText === 'Active Pass'
                      ? 'text-teal-800 bg-teal-50 border-teal-200'
                      : subStatusText === 'In Review'
                      ? 'text-amber-800 bg-amber-50 border-amber-300'
                      : 'text-rose-700 bg-rose-50 border-rose-200'
                  }`}
                >
                  {subStatusText}
                </span>
              </div>
            </div>
          </div>

          <nav className="bg-white rounded-2xl border border-slate-200 p-2 space-y-1 shadow-xs text-xs font-semibold">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = currentTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setCurrentTab(tab.id as any)}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl transition cursor-pointer text-left ${
                    isActive
                      ? 'bg-teal-600 text-white shadow-sm font-bold'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{tab.label}</span>
                  </div>
                  {tab.count !== undefined && (
                    <span
                      className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold shrink-0 ${
                        isActive ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {tab.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Main Workspace Canvas (3/4 width on Desktop) */}
        <main className="lg:col-span-3 space-y-5 min-w-0">
          <DashboardTabScrollAnchor activeTab={currentTab} />
          <SubscriptionExtensionCelebration />

          {/* Clean 4-Metric KPI Strip on Published Routes Overview */}
          {currentTab === 'routes' && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="bg-white rounded-2xl p-3.5 border border-slate-200 shadow-xs">
                <span className="text-[11px] font-semibold text-slate-500 block">Published Routes</span>
                <span className="text-lg sm:text-xl font-black text-slate-900 mt-1 block">{uniqueRoutes.length} Active</span>
              </div>
              <div className="bg-white rounded-2xl p-3.5 border border-slate-200 shadow-xs">
                <span className="text-[11px] font-semibold text-slate-500 block">Open Carpool Seats</span>
                <span className="text-lg sm:text-xl font-black text-teal-700 mt-1 block">{totalSeatsAvailable} Seats</span>
              </div>
              <button
                type="button"
                onClick={() => setCurrentTab('inquiries')}
                className="bg-white hover:border-teal-300 rounded-2xl p-3.5 border border-slate-200 shadow-xs text-left cursor-pointer transition"
              >
                <span className="text-[11px] font-semibold text-slate-500 block">Passenger Requests</span>
                <span className="text-lg sm:text-xl font-black text-slate-900 mt-1 block">{inquiries.length} Inquiries</span>
              </button>
              <button
                type="button"
                onClick={() => setCurrentTab('billing')}
                className="bg-white hover:border-teal-300 rounded-2xl p-3.5 border border-slate-200 shadow-xs text-left cursor-pointer transition"
              >
                <span className="text-[11px] font-semibold text-slate-500 block">Operator Pass</span>
                <span
                  className={`text-base sm:text-lg font-black mt-1 flex items-center gap-1 ${
                    subStatusText === 'Active Pass' ? 'text-emerald-700' : 'text-amber-700'
                  }`}
                >
                  {subStatusText === 'Active Pass' ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                  ) : (
                    <AlertCircle className="w-4 h-4 shrink-0" />
                  )}
                  <span className="truncate">{subStatusText}</span>
                </span>
              </button>
            </div>
          )}

        {/* TAB 1: PUBLISHED ROUTES */}
        {currentTab === 'routes' && (
          <div className="space-y-4">
            <FeaturedUpsellBanner
              tone="teal"
              isSubscribed={subStatusText === 'Active Pass'}
              isVerifiedPartner={isVerifiedPartner}
              featuredQuota={featuredQuotaLimit}
              usedFeaturedCount={uniqueRoutes.filter((r: any) => Boolean(r.isFeatured)).length}
              weeklyBoostQuota={weeklyBoostQuotaLimit}
              subscriptionExpiresAt={subExpiresAtIso}
              featuredExpiresAt={featuredExpiresAtIso}
            />
            <DashboardStoreWidget
              type="STORE"
              themeTone="teal"
              identifier={activeUser?.businessName || activeUser?.name || 'Intercity Operator'}
              userId={activeUser?.id}
              isSubscribed={subStatusText === 'Active Pass'}
              subtitle="Share your single encrypted intercity highway showroom link with regular passengers for direct seat & private car bookings."
            />
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-200">
              <div>
                <h2 className="text-base font-extrabold text-slate-900">Your Highway Routes & Daily Carpools</h2>
                <p className="text-xs text-slate-500">
                  Manage seats, per-passenger pricing, and full private car options between Pakistani cities.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditingRouteId(null);
                  setRouteImages([]);
                  setIsNewRouteModalOpen(true);
                }}
                className="h-9 px-3.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs flex items-center gap-1.5 transition cursor-pointer"
              >
                <PlusCircle className="w-3.5 h-3.5" />
                <span>Add Route</span>
              </button>
            </div>

            {loadingRoutes && uniqueRoutes.length === 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {[0, 1].map((idx) => (
                  <div key={idx} className="bg-white rounded-2xl p-5 border border-slate-200 animate-pulse space-y-3">
                    <div className="h-5 w-40 bg-slate-200 rounded" />
                    <div className="h-6 w-56 bg-slate-200 rounded" />
                    <div className="h-4 w-72 bg-slate-100 rounded" />
                    <div className="h-10 w-full bg-slate-100 rounded-xl mt-4" />
                  </div>
                ))}
              </div>
            ) : uniqueRoutes.length === 0 ? (
              <div className="bg-white rounded-2xl p-10 text-center border border-slate-200">
                <Navigation className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                <h3 className="text-base font-bold text-slate-800">No Intercity Routes Added Yet</h3>
                <p className="text-xs text-slate-500 max-w-md mx-auto mt-1 mb-4">
                  Start by adding your regular city to city routes (e.g. Karachi to Hyderabad or Lahore to Islamabad) to
                  receive direct passenger bookings.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setEditingRouteId(null);
                    setRouteImages([]);
                    setIsNewRouteModalOpen(true);
                  }}
                  className="h-10 px-5 rounded-xl bg-teal-600 text-white font-bold text-xs inline-flex items-center gap-2 cursor-pointer"
                >
                  <PlusCircle className="w-4 h-4" />
                  <span>Create First Route</span>
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {uniqueRoutes.map((route) => {
                  const modStatus = (route as any).moderationStatus || 'APPROVED';
                  const hasPhoto = Array.isArray((route as any).images) && (route as any).images.length > 0;
                  const cleanSched = normalizeIntercityScheduleParts(route.departureTime || route.time).display;
                  return (
                  <div
                    key={route.id}
                    className="bg-white rounded-2xl p-3.5 sm:p-4 border border-slate-200 hover:border-teal-300 transition shadow-2xs flex flex-col justify-between"
                  >
                    <div>
                      {/* Top Compact Badges */}
                      <div className="flex items-center justify-between gap-1.5 mb-2.5">
                        <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                          <span className="px-2 py-0.5 rounded-md bg-teal-50 text-teal-800 border border-teal-200 text-[10px] font-black uppercase tracking-wider">
                            {route.rideType === 'SEAT_SHARING'
                              ? '💺 Seat Sharing'
                              : route.rideType === 'FULL_CAR'
                              ? '🚗 Full Car'
                              : '💺 Seats + Car'}
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[10px] font-semibold truncate max-w-[130px]">
                            {route.tags?.[0] || 'Highway'}
                          </span>
                        </div>
                        <span
                          className={`text-[10.5px] font-extrabold px-2 py-0.5 rounded-full border flex items-center gap-1 shrink-0 ${
                            modStatus === 'PENDING_APPROVAL'
                              ? 'text-amber-900 bg-amber-100 border-amber-300'
                              : modStatus === 'REJECTED'
                              ? 'text-rose-800 bg-rose-50 border-rose-200'
                              : (route as any).isPaused
                              ? 'text-amber-800 bg-amber-50 border-amber-200'
                              : 'text-emerald-800 bg-emerald-50 border-emerald-200'
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              modStatus === 'PENDING_APPROVAL'
                                ? 'bg-amber-500 animate-ping'
                                : modStatus === 'REJECTED'
                                ? 'bg-rose-500'
                                : (route as any).isPaused
                                ? 'bg-amber-500'
                                : 'bg-emerald-500 animate-pulse'
                            }`}
                          />
                          {modStatus === 'PENDING_APPROVAL'
                            ? 'In Review'
                            : modStatus === 'REJECTED'
                            ? 'Needs Revision'
                            : (route as any).isPaused
                            ? 'Paused'
                            : 'LIVE'}
                        </span>
                      </div>

                      {/* Sleek App Media + Route Header Row (Compact on Desktop, Native App Card on Mobile) */}
                      <div className="flex items-start gap-3 mb-2.5">
                        {hasPhoto && (
                          <div className="relative w-20 h-20 sm:w-22 sm:h-20 rounded-xl overflow-hidden border border-slate-200 bg-slate-100 shrink-0">
                            <img
                              src={(route as any).images[0]}
                              alt={`${route.car} — ${route.fromCity} to ${route.toCity}`}
                              className="w-full h-full object-cover"
                            />
                            {(route as any).images.length > 1 && (
                              <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-slate-900/75 text-white text-[9px] font-bold">
                                +{(route as any).images.length - 1}
                              </span>
                            )}
                          </div>
                        )}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1.5 font-black text-slate-900 text-sm sm:text-[15px] leading-tight">
                            <MapPin className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                            <span className="truncate">{route.fromCity}</span>
                            <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <span className="truncate">{route.toCity}</span>
                          </div>
                          <p className="text-[11px] font-bold text-slate-700 mt-0.5 truncate">
                            {route.car}
                          </p>
                          {(route.pickupPoint || route.dropPoint) && (
                            <p className="text-[10.5px] text-slate-500 mt-0.5 truncate">
                              {route.pickupPoint || route.fromCity} ➔ {route.dropPoint || route.toCity}
                            </p>
                          )}
                          <p className="text-[10.5px] text-teal-700 font-semibold mt-0.5 flex items-center gap-1 truncate">
                            <Clock className="w-3 h-3 shrink-0" />
                            <span className="truncate">{cleanSched}</span>
                          </p>
                        </div>
                      </div>

                      {/* Compact Fare & Seats Pill Grid */}
                      <div className="grid grid-cols-2 gap-1.5 p-2 rounded-xl bg-slate-50 border border-slate-100 text-[11px] mb-2">
                        {route.pricePerSeat ? (
                          <div>
                            <span className="text-[9.5px] text-slate-400 font-bold uppercase block">Per Seat</span>
                            <span className="font-black text-teal-700 text-xs">{formatPKR(route.pricePerSeat)}</span>
                          </div>
                        ) : (
                          <div>
                            <span className="text-[9.5px] text-slate-400 font-bold uppercase block">Booking Mode</span>
                            <span className="font-bold text-slate-800 text-xs">Private Car</span>
                          </div>
                        )}
                        <div className="text-right">
                          <span className="text-[9.5px] text-slate-400 font-bold uppercase block">Full Car Fare</span>
                          <span className="font-black text-slate-900 text-xs">{formatPKR(route.one)}</span>
                        </div>
                        {route.rideType !== 'FULL_CAR' && !route.id.startsWith('c2c-user-') && (
                          <div className="col-span-2 flex justify-between items-center pt-1.5 mt-0.5 border-t border-slate-200/70">
                            <span className="text-[10.5px] font-semibold text-slate-600">Open Seats:</span>
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={async () => {
                                  const nextSeats = Math.max(0, Number(route.availableSeats ?? 0) - 1);
                                  setCustomRides((prev) =>
                                    prev.map((r) => (r.id === route.id ? { ...r, availableSeats: nextSeats } : r))
                                  );
                                  await fetch('/api/intercity', {
                                    method: 'PATCH',
                                    credentials: 'include',
                                    headers: { 'Content-Type': 'application/json' },
                                    body: JSON.stringify({ id: route.id, availableSeats: nextSeats }),
                                  }).catch(() => {});
                                }}
                                className="w-5 h-5 rounded-md bg-white border border-slate-200 hover:bg-slate-100 font-black text-slate-800 cursor-pointer leading-none"
                              >
                                −
                              </button>
                              <span className="font-mono font-black text-teal-800 text-[11px] px-1.5">
                                {route.availableSeats ?? 0}/{route.totalSeats ?? 4}
                              </span>
                              <button
                                type="button"
                                onClick={async () => {
                                  const maxS = Number(route.totalSeats || 4);
                                  const nextSeats = Math.min(maxS, Number(route.availableSeats ?? 0) + 1);
                                  setCustomRides((prev) =>
                                    prev.map((r) => (r.id === route.id ? { ...r, availableSeats: nextSeats } : r))
                                  );
                                  await fetch('/api/intercity', {
                                    method: 'PATCH',
                                    credentials: 'include',
                                    headers: { 'Content-Type': 'application/json' },
                                    body: JSON.stringify({ id: route.id, availableSeats: nextSeats }),
                                  }).catch(() => {});
                                }}
                                className="w-5 h-5 rounded-md bg-teal-600 hover:bg-teal-700 font-black text-white cursor-pointer leading-none"
                              >
                                +
                              </button>
                            </div>
                          </div>
                        )}
                      </div>

                      {modStatus === 'PENDING_APPROVAL' && (
                        <ListingApprovalCountdown createdAt={(route as any).createdAt} compact themeTone="teal" />
                      )}
                      {modStatus === 'APPROVED' && (
                        <ListingLiveStatusStrip
                          themeTone="teal"
                          subscriptionExpiresAt={(route as any).subscriptionExpiresAt || subExpiresAtIso}
                          isPaused={Boolean((route as any).isPaused)}
                          compact
                        />
                      )}
                      {modStatus === 'REJECTED' && (
                        <div className="my-1.5 p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-[11px] text-rose-900 space-y-0.5">
                          <div>
                            <strong>Rejected:</strong> {(route as any).moderationNote || 'Did not meet safety guidelines.'}
                          </div>
                          <p className="text-[10px] text-rose-700 font-medium">
                            Edit details/photos and save to re-submit to Admin for approval.
                          </p>
                        </div>
                      )}
                    </div>

                    {/* Card Actions — App-Grade Responsive 2-Row Toolbar (Zero Overflow on Mobile & Desktop) */}
                    <div className="pt-3 border-t border-slate-100 space-y-2">
                      {/* Row 1: Featured / Boost / WhatsApp Share */}
                      <div className="flex flex-wrap items-center gap-1.5">
                        {(() => {
                          if (featuredQuotaLimit <= 0) return null;
                          const isDbRoute = !route.id.startsWith('c2c-user-');
                          const modStatus = (route as any).moderationStatus || 'APPROVED';
                          const isFeat = Boolean((route as any).isFeatured);
                          const usedFeat = uniqueRoutes.filter((r: any) => Boolean(r.isFeatured)).length;
                          if (!isDbRoute || modStatus === 'REJECTED') return null;

                          if (modStatus === 'PENDING_APPROVAL') {
                            return isFeat ? (
                              <span className="h-8 px-2.5 rounded-xl bg-amber-100 text-amber-950 border border-amber-300 text-[11px] font-extrabold inline-flex items-center gap-1 whitespace-nowrap">
                                ★ Queued as Featured #1
                              </span>
                            ) : usedFeat < featuredQuotaLimit ? (
                              <button
                                type="button"
                                onClick={async () => {
                                  const res = await fetch('/api/intercity', {
                                    method: 'PATCH',
                                    credentials: 'include',
                                    headers: { 'Content-Type': 'application/json' },
                                    body: JSON.stringify({ id: route.id, isFeatured: true }),
                                  });
                                  const data = await res.json().catch(() => null);
                                  if (!res.ok) {
                                    showNotificationBanner(data?.error || 'Could not queue Featured status');
                                    return;
                                  }
                                  setCustomRides((prev) =>
                                    prev.map((item: any) => (item.id === route.id ? { ...item, isFeatured: true } : item))
                                  );
                                  showNotificationBanner('⭐ Queued as Featured! Will launch directly at #1 once approved.');
                                }}
                                className="h-8 px-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 text-[11px] font-extrabold inline-flex items-center gap-1 transition cursor-pointer whitespace-nowrap"
                              >
                                ☆ Queue as Featured
                              </button>
                            ) : null;
                          }

                          const winMs = (route as any).boostWindowStartedAt ? new Date((route as any).boostWindowStartedAt).getTime() : 0;
                          const expired = !winMs || Date.now() - winMs >= 7 * 86_400_000;
                          const usedB = expired ? 0 : Number((route as any).weeklyBoostsUsed || 0);
                          const leftB = Math.max(0, weeklyBoostQuotaLimit - usedB);
                          return (
                            <>
                              {(isFeat || usedFeat < featuredQuotaLimit) && (
                                <button
                                  type="button"
                                  onClick={async () => {
                                    const nextFeat = !isFeat;
                                    const res = await fetch('/api/intercity', {
                                      method: 'PATCH',
                                      credentials: 'include',
                                      headers: { 'Content-Type': 'application/json' },
                                      body: JSON.stringify({ id: route.id, isFeatured: nextFeat }),
                                    });
                                    const data = await res.json().catch(() => null);
                                    if (!res.ok) {
                                      showNotificationBanner(data?.error || 'Could not update Featured status');
                                      return;
                                    }
                                    setCustomRides((prev) =>
                                      prev.map((item: any) => (item.id === route.id ? { ...item, isFeatured: nextFeat } : item))
                                    );
                                    showNotificationBanner(nextFeat ? '⭐ Route marked as Featured at #1!' : 'Featured status removed.');
                                  }}
                                  className={`h-8 px-3 rounded-xl text-[11px] font-extrabold inline-flex items-center gap-1 transition cursor-pointer whitespace-nowrap ${
                                    isFeat
                                      ? 'bg-amber-400 text-slate-950 hover:bg-amber-300 shadow-2xs'
                                      : 'bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100'
                                  }`}
                                >
                                  {isFeat ? '★ Featured' : '☆ Make Featured'}
                                </button>
                              )}
                              {isFeat && !(route as any).isPaused && weeklyBoostQuotaLimit > 0 && (
                                <button
                                  type="button"
                                  disabled={leftB <= 0}
                                  onClick={async () => {
                                    const res = await fetch('/api/intercity', {
                                      method: 'PATCH',
                                      credentials: 'include',
                                      headers: { 'Content-Type': 'application/json' },
                                      body: JSON.stringify({ id: route.id, boostAction: true }),
                                    });
                                    const data = await res.json().catch(() => null);
                                    if (!res.ok || !data?.success) {
                                      showNotificationBanner(data?.error || 'Could not boost route');
                                      return;
                                    }
                                    setCustomRides((prev) =>
                                      prev.map((item: any) =>
                                        item.id === route.id
                                          ? {
                                              ...item,
                                              weeklyBoostsUsed: data.weeklyBoostsUsed,
                                              boostWindowStartedAt: data.trip?.boost_window_started_at || new Date().toISOString(),
                                            }
                                          : item
                                      )
                                    );
                                    showNotificationBanner(`🚀 Route boosted to #1! (${data.remainingBoosts}/${data.weeklyBoostQuota} left this week)`);
                                  }}
                                  className="h-8 px-3 rounded-xl text-[11px] font-extrabold bg-sky-600 hover:bg-sky-700 text-white inline-flex items-center gap-1 transition cursor-pointer disabled:opacity-50 whitespace-nowrap"
                                >
                                  🚀 Boost ({leftB}/{weeklyBoostQuotaLimit})
                                </button>
                              )}
                            </>
                          );
                        })()}
                        <a
                          href={`https://wa.me/${route.whatsapp}?text=${encodeURIComponent(
                            `Assalam o Alaikum, inquiring about ${route.fromCity} to ${route.toCity} ride on Rido.`
                          )}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="h-8 px-3 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200/80 hover:bg-emerald-100 text-[11px] font-extrabold inline-flex items-center gap-1.5 transition whitespace-nowrap"
                        >
                          <MessageCircle className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          <span>WhatsApp Link</span>
                        </a>
                      </div>

                      {/* Row 2: Clean 3-Column App Action Grid (Edit | Status/Pause | Remove) */}
                      <div className="grid grid-cols-3 gap-1.5">
                        {!route.id.startsWith('c2c-user-') ? (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                const parsedSched = normalizeIntercityScheduleParts(route.departureTime || route.time);
                                setEditingRouteId(route.id);
                                setFromCity(route.fromCity || 'Karachi');
                                setToCity(route.toCity || 'Hyderabad');
                                setPickupPoint(route.pickupPoint || '');
                                setDropPoint(route.dropPoint || '');
                                setRideType((route.rideType as any) || 'BOTH');
                                setCarModel(route.car || 'Executive Sedan');
                                setAvailableSeats(Number(route.availableSeats ?? 2));
                                setTotalSeats(Number(route.totalSeats ?? 4));
                                setPricePerSeat(Number(route.pricePerSeat || 1500));
                                setFullCarPrice(Number(route.one || 6500));
                                setDepartureDate(parsedSched.cadence);
                                setDepartureTime(parsedSched.timing);
                                setRouteImages(
                                  Array.isArray((route as any).images)
                                    ? (route as any).images.slice(0, 5)
                                    : (route as any).image
                                      ? [(route as any).image]
                                      : []
                                );
                                setIsNewRouteModalOpen(true);
                              }}
                              className="h-9 px-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                            >
                              <Edit3 className="w-3.5 h-3.5 shrink-0" />
                              <span>Edit</span>
                            </button>
                            {(route as any).moderationStatus === 'REJECTED' ? (
                              <button
                                type="button"
                                onClick={() => {
                                  const parsedSched = normalizeIntercityScheduleParts(route.departureTime || route.time);
                                  setEditingRouteId(route.id);
                                  setFromCity(route.fromCity || 'Karachi');
                                  setToCity(route.toCity || 'Hyderabad');
                                  setPickupPoint(route.pickupPoint || '');
                                  setDropPoint(route.dropPoint || '');
                                  setRideType((route.rideType as any) || 'BOTH');
                                  setCarModel(route.car || 'Executive Sedan');
                                  setAvailableSeats(Number(route.availableSeats ?? 2));
                                  setTotalSeats(Number(route.totalSeats ?? 4));
                                  setPricePerSeat(Number(route.pricePerSeat || 1500));
                                  setFullCarPrice(Number(route.one || 6500));
                                  setDepartureDate(parsedSched.cadence);
                                  setDepartureTime(parsedSched.timing);
                                  setRouteImages(
                                    Array.isArray((route as any).images)
                                      ? (route as any).images.slice(0, 5)
                                      : (route as any).image
                                        ? [(route as any).image]
                                        : []
                                  );
                                  setIsNewRouteModalOpen(true);
                                }}
                                className="h-9 px-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-[11px] font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer shadow-2xs whitespace-nowrap truncate"
                                title="Edit & re-submit this route for Admin approval"
                              >
                                <RefreshCw className="w-3 h-3 shrink-0" />
                                <span>Re-submit</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={(route as any).moderationStatus === 'PENDING_APPROVAL'}
                                onClick={async () => {
                                  const nextPaused = !(route as any).isPaused;
                                  const res = await fetch('/api/intercity', {
                                    method: 'PATCH',
                                    credentials: 'include',
                                    headers: { 'Content-Type': 'application/json' },
                                    body: JSON.stringify({ id: route.id, isPaused: nextPaused }),
                                  });
                                  if (res.ok) {
                                    setCustomRides((prev) =>
                                      prev.map((r: any) => (r.id === route.id ? { ...r, isPaused: nextPaused } : r))
                                    );
                                    showNotificationBanner(nextPaused ? 'Route paused on marketplace.' : 'Route activated live!');
                                  }
                                }}
                                className="h-9 px-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed whitespace-nowrap truncate"
                              >
                                {(route as any).moderationStatus === 'PENDING_APPROVAL' ? (
                                  <span className="text-[11px] text-amber-800 font-extrabold">⏳ In Review</span>
                                ) : (
                                  <>
                                    {(route as any).isPaused ? (
                                      <PlayCircle className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                                    ) : (
                                      <PauseCircle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                                    )}
                                    <span>{(route as any).isPaused ? 'Resume' : 'Pause'}</span>
                                  </>
                                )}
                              </button>
                            )}
                          </>
                        ) : (
                          <div className="col-span-2" />
                        )}
                        <button
                          type="button"
                          onClick={() => handleDeleteRoute(route.id, `${route.fromCity} to ${route.toCity}`)}
                          className="h-9 px-2.5 rounded-xl border border-rose-200/80 bg-rose-50/50 text-rose-600 hover:bg-rose-100 text-xs font-bold inline-flex items-center justify-center gap-1 transition cursor-pointer whitespace-nowrap"
                          title="Delete route"
                        >
                          <Trash2 className="w-3.5 h-3.5 shrink-0" />
                          <span>Remove</span>
                        </button>
                      </div>
                    </div>
                  </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: PASSENGER INQUIRIES */}
        {currentTab === 'inquiries' && (
          <div className="space-y-4">
            <div className="bg-white p-4 rounded-2xl border border-slate-200">
              <h2 className="text-base font-extrabold text-slate-900">Passenger Seat Bookings & Inquiries</h2>
              <p className="text-xs text-slate-500">
                Direct phone and WhatsApp inquiries from travelers wanting to join your highway rides.
              </p>
            </div>

            {inquiries.length === 0 ? (
              <div className="bg-white rounded-2xl p-8 text-center border border-slate-200 text-xs text-slate-500">
                No passenger booking requests or WhatsApp inquiries yet. Once travelers inquire or reserve seats on your routes, they will appear here automatically.
              </div>
            ) : (
            <div className="space-y-3">
              {inquiries.map((inq) => (
                <div
                  key={inq.id}
                  className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200 hover:border-slate-300 transition flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-extrabold text-slate-900 text-base">{inq.passengerName}</span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ${
                          inq.status === 'CONFIRMED'
                            ? 'bg-emerald-100 text-emerald-800'
                            : inq.status === 'PENDING'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {inq.status}
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-teal-50 text-teal-800 text-[11px] font-bold">
                        {inq.type === 'SEAT_SHARING' ? `${inq.seatsRequested} Seat(s)` : 'Full Car'}
                      </span>
                    </div>

                    <div className="text-xs text-slate-600 flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-slate-800">{inq.route}</span>
                      <span>·</span>
                      <span className="text-slate-500">{inq.travelDate}</span>
                    </div>

                    {inq.notes && (
                      <p className="text-xs text-slate-500 italic bg-slate-50 p-2 rounded-lg border border-slate-100 max-w-xl">
                        "{inq.notes}"
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2 self-end sm:self-center shrink-0 flex-wrap">
                    {inq.isDbBooking && inq.bookingId && inq.status === 'PENDING' && (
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
                                  id: inq.bookingId,
                                  bookingStatus: 'CONFIRMED',
                                }),
                              });
                              const data = await res.json().catch(() => null);
                              if (!res.ok || !data?.success) {
                                alert(data?.error || 'Could not confirm booking.');
                                return;
                              }
                              setInquiries((prev) =>
                                prev.map((item) =>
                                  item.id === inq.id
                                    ? {
                                        ...item,
                                        status: 'CONFIRMED',
                                        confirmedAtIso: new Date().toISOString(),
                                      }
                                    : item
                                )
                              );
                            } catch {
                              alert('Network error while confirming booking.');
                            }
                          }}
                          className="h-9 px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 transition shadow-sm cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Confirm Booking &amp; Add to Log</span>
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
                                  id: inq.bookingId,
                                  bookingStatus: 'DECLINED',
                                }),
                              });
                              const data = await res.json().catch(() => null);
                              if (!res.ok || !data?.success) {
                                alert(data?.error || 'Could not decline booking.');
                                return;
                              }
                              setInquiries((prev) => prev.filter((item) => item.id !== inq.id));
                            } catch {
                              alert('Network error while declining booking.');
                            }
                          }}
                          className="h-9 px-3 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold inline-flex items-center gap-1 transition cursor-pointer"
                        >
                          <span>Decline</span>
                        </button>
                      </>
                    )}
                    {inq.isDbBooking && inq.bookingId && inq.status === 'CONFIRMED' && (
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            const res = await fetch('/api/bookings', {
                              method: 'PATCH',
                              credentials: 'include',
                              headers: { 'Content-Type': 'application/json' },
                              body: JSON.stringify({
                                id: inq.bookingId,
                                bookingStatus: 'COMPLETED',
                              }),
                            });
                            const data = await res.json().catch(() => null);
                            if (!res.ok || !data?.success) {
                              alert(data?.error || 'Could not complete booking.');
                              return;
                            }
                            setInquiries((prev) =>
                              prev.map((item) =>
                                item.id === inq.id ? { ...item, status: 'COMPLETED' } : item
                              )
                            );
                          } catch {
                            alert('Network error while completing booking.');
                          }
                        }}
                        className="h-9 px-3.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold inline-flex items-center gap-1.5 transition shadow-sm cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Mark Completed</span>
                      </button>
                    )}
                    {!inq.isDbBooking && inq.leadId && (
                      <>
                        {inq.leadStatus !== 'CONTACTED' && inq.leadStatus !== 'CONVERTED' && (
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                const res = await fetch('/api/leads', {
                                  method: 'PATCH',
                                  credentials: 'include',
                                  headers: { 'Content-Type': 'application/json' },
                                  body: JSON.stringify({ id: inq.leadId, status: 'CONTACTED' }),
                                });
                                if (res.ok) {
                                  setInquiries((prev) =>
                                    prev.map((item) =>
                                      item.id === inq.id ? { ...item, leadStatus: 'CONTACTED' } : item
                                    )
                                  );
                                }
                              } catch {}
                            }}
                            className="h-9 px-3 rounded-xl border border-sky-200 bg-sky-50 hover:bg-sky-100 text-sky-800 text-xs font-bold inline-flex items-center gap-1 transition cursor-pointer"
                          >
                            <span>Mark Contacted</span>
                          </button>
                        )}
                        {inq.leadStatus !== 'CONVERTED' && (
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                const res = await fetch('/api/leads', {
                                  method: 'PATCH',
                                  credentials: 'include',
                                  headers: { 'Content-Type': 'application/json' },
                                  body: JSON.stringify({ id: inq.leadId, status: 'CONVERTED' }),
                                });
                                if (res.ok) {
                                  setInquiries((prev) =>
                                    prev.map((item) =>
                                      item.id === inq.id
                                        ? { ...item, leadStatus: 'CONVERTED', status: 'CONFIRMED' }
                                        : item
                                    )
                                  );
                                }
                              } catch {}
                            }}
                            className="h-9 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1 transition cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Mark Converted</span>
                          </button>
                        )}
                      </>
                    )}
                    <a
                      href={`tel:${inq.phone}`}
                      className="h-9 px-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-xs font-bold inline-flex items-center gap-1.5 transition"
                    >
                      <Phone className="w-3.5 h-3.5 text-slate-600" />
                      <span>Call</span>
                    </a>
                    <a
                      href={`https://wa.me/${inq.phone.replace(/[^0-9]/g, '')}?text=${encodeURIComponent(
                        `Assalam o Alaikum ${inq.passengerName}, regarding your seat request for ${inq.route} on Rido.`
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="h-9 px-3.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold inline-flex items-center gap-1.5 transition shadow-sm"
                    >
                      <MessageCircle className="w-4 h-4" />
                      <span>WhatsApp Passenger</span>
                    </a>
                  </div>
                </div>
              ))}
            </div>
            )}
          </div>
        )}

        {/* TAB 3: HIGHWAY FLEET */}
        {currentTab === 'fleet' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-200">
              <div>
                <h2 className="text-base font-extrabold text-slate-900">Motorway Verified Fleet & M-Tags</h2>
                <p className="text-xs text-slate-500">
                  Vehicles meeting National Highways & Motorway Police safety standards for intercity travel.
                </p>
              </div>
            </div>

            {loadingRoutes && uniqueRoutes.length === 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {[0, 1].map((idx) => (
                  <div key={idx} className="bg-white rounded-2xl p-5 border border-slate-200 animate-pulse space-y-3">
                    <div className="h-5 w-40 bg-slate-200 rounded" />
                    <div className="h-6 w-56 bg-slate-200 rounded" />
                    <div className="h-4 w-72 bg-slate-100 rounded" />
                    <div className="h-10 w-full bg-slate-100 rounded-xl mt-4" />
                  </div>
                ))}
              </div>
            ) : uniqueRoutes.length === 0 ? (
              <div className="bg-white rounded-2xl p-8 text-center border border-slate-200 text-xs text-slate-500">
                No highway fleet vehicles published yet. Add a route to assign your vehicle.
              </div>
            ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {uniqueRoutes.map((vehicle) => {
                const vModStatus = String((vehicle as any).moderationStatus || 'APPROVED').toUpperCase();
                const vPaused = Boolean((vehicle as any).isPaused);
                const badgeLabel =
                  vModStatus === 'APPROVED' && !vPaused
                    ? 'Live Route'
                    : vModStatus === 'REJECTED'
                    ? 'Needs Revision'
                    : vModStatus === 'PENDING_APPROVAL'
                    ? 'In Safety Review'
                    : 'Paused';
                const badgeClass =
                  vModStatus === 'APPROVED' && !vPaused
                    ? 'bg-teal-50 text-teal-800 border-teal-200'
                    : vModStatus === 'REJECTED'
                    ? 'bg-rose-50 text-rose-800 border-rose-200'
                    : 'bg-amber-50 text-amber-800 border-amber-200';
                return (
                <div key={vehicle.id} className="bg-white rounded-2xl p-5 border border-slate-200 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-extrabold text-slate-900 text-base">{vehicle.car}</h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Operator: <span className="font-mono font-bold text-slate-700">{vehicle.op}</span>
                      </p>
                    </div>
                    <span className={`px-2.5 py-1 rounded-md border text-[10px] font-black uppercase ${badgeClass}`}>
                      {badgeLabel}
                    </span>
                  </div>

                  <div className="space-y-1.5 text-xs text-slate-600 bg-slate-50 p-3 rounded-xl border border-slate-100">
                    <div className="flex justify-between py-0.5">
                      <span className="text-slate-500">Seats Available:</span>
                      <span className="font-bold text-teal-700">{vehicle.availableSeats ?? 0} / {vehicle.totalSeats ?? 4}</span>
                    </div>
                    <div className="flex justify-between py-0.5">
                      <span className="text-slate-500">Schedule:</span>
                      <span className="font-bold text-slate-800">{vehicle.departureTime || vehicle.time}</span>
                    </div>
                    <div className="flex justify-between py-0.5">
                      <span className="text-slate-500">Active Route:</span>
                      <span className="font-bold text-slate-900">{vehicle.fromCity} ➔ {vehicle.toCity}</span>
                    </div>
                  </div>
                </div>
                );
              })}
            </div>
            )}

            {/* HIRE RIDO-LISTED INDEPENDENT DRIVERS FOR INTERCITY ROUTES */}
            <div className="pt-2">
              <PartnerHireRidoDriverHub
                partnerUser={activeUser}
                partnerBusinessName={activeUser?.businessName || activeUser?.name || 'Intercity Operator'}
                partnerCity={activeUser?.city || fromCity}
                partnerRole="PROVIDER"
                partnerServiceLabel="City-to-City Intercity"
                serviceIncludesDriverOption={true}
                fleetOptions={uniqueRoutes.map((r) => ({
                  id: String(r.id),
                  label: `${r.fromCity} → ${r.toCity} (${r.car})`,
                }))}
                accentColor="teal"
              />
            </div>
          </div>
        )}

        {/* TAB 2B: INTERCITY TRIP SALES & PASSENGER RECORDS */}
        {currentTab === 'ledger' && (
          <PartnerRentalLedgerHub
            serviceCategory="CITY_TO_CITY"
            themeTone="teal"
            itemLabel="Intercity Route / Vehicle"
            listings={uniqueRoutes.map((r) => ({
              id: String(r.id),
              title: `${r.fromCity} → ${r.toCity} (${r.car})`,
              ratePkr: Number(
                r.rideType === 'FULL_CAR'
                  ? r.one || r.pricePerSeat || 0
                  : r.pricePerSeat || r.one || 0
              ),
              fullRatePkr: Number(r.one || 0),
              perSeatRatePkr: Number(r.pricePerSeat || 0),
              originCity: r.pickupPoint ? `${r.fromCity} (${r.pickupPoint})` : r.fromCity,
              destinationCity: r.dropPoint ? `${r.toCity} (${r.dropPoint})` : r.toCity,
            }))}
          />
        )}

        {/* TAB 3B: ANALYTICS & LEADS */}
        {currentTab === 'analytics' && (
          <AnalyticsReportHub
            role="PROVIDER"
            themeTone="teal"
            serviceSubtype="CITY_TO_CITY"
            viewerName={activeUser?.businessName || activeUser?.name || 'Intercity Operator'}
            viewerPhone={operatorPhone || activeUser?.phone}
            allowExport={subStatusText === 'Active Pass'}
            accentColor="#0D9488"
          />
        )}

        {/* TAB 4: BILLING & ROUTE OPERATOR PASS */}
        {currentTab === 'billing' && (
          <div className="space-y-4">
            <BillingHistoryManager
              role="CITY_TO_CITY"
              roleTitle="Intercity Highway Operator"
              businessName={activeUser?.businessName || activeUser?.name || 'Intercity Operator'}
              initialPlanName="Intercity Route Operator Pass"
            />
          </div>
        )}

        {/* TAB 5: ACCOUNT SETTINGS, AUTO-REPLY & SUPPORT */}
        {currentTab === 'settings' && (
          <PartnerAccountHub partnerId={activeUser?.id} themeTone="teal" />
        )}

        <InAppUserGuide role="CITY_TO_CITY" themeTone="teal" />
        </main>
      </div>

      {/* POST INTERCITY ROUTE MODAL */}
      {isNewRouteModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="rido-app-sheet bg-white rounded-t-3xl sm:rounded-3xl sm:max-w-xl w-full shadow-2xl border border-slate-200 max-h-[92dvh] sm:max-h-[88vh] flex flex-col overflow-hidden">
            {/* Mobile Drag Handle */}
            <div className="w-10 h-1.5 rounded-full bg-slate-200 mx-auto mt-2.5 sm:hidden shrink-0" />

            {/* Sticky Modal Header */}
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between shrink-0 bg-white">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-teal-50 border border-teal-100 text-teal-700 flex items-center justify-center shrink-0">
                  <Navigation className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-heading font-extrabold text-base sm:text-lg text-slate-900 truncate">
                    {editingRouteId
                      ? (customRides.find((r) => r.id === editingRouteId) as any)?.moderationStatus === 'REJECTED'
                        ? 'Revise & Re-submit Intercity Route'
                        : 'Edit Intercity Route'
                      : 'Post New Intercity Route'}
                  </h3>
                  <p className="text-xs text-slate-500 truncate">
                    Select any departure &amp; arrival city across Pakistan
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditingRouteId(null);
                  setIsNewRouteModalOpen(false);
                }}
                className="w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center transition cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateRoute} className="flex flex-col flex-1 min-h-0">
              {/* Scrollable Form Body with Teal Profile Custom Scrollbar */}
              <div className="p-5 overflow-y-auto flex-1 space-y-4 rido-scroll-teal">
                {routeSubmitError && (
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-800 flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                    <span>{routeSubmitError}</span>
                  </div>
                )}
                {/* Single Unified Origin & Destination Picker (All Pakistan Cities) */}
                <div className="p-3.5 rounded-2xl bg-slate-50/80 border border-slate-200/80 space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] gap-2.5 items-end">
                    <PakistanCityPicker
                      label="From (Departure City)"
                      value={fromCity}
                      onChange={(city) => setFromCity(city)}
                      excludeCity={toCity}
                      themeTone="teal"
                      placeholder="Select departure city"
                    />

                    <button
                      type="button"
                      onClick={() => {
                        const prevFrom = fromCity;
                        const prevPickup = pickupPoint;
                        setFromCity(toCity);
                        setToCity(prevFrom);
                        setPickupPoint(dropPoint);
                        setDropPoint(prevPickup);
                      }}
                      title="Swap Departure & Arrival Cities"
                      className="h-11 sm:w-10 px-3 sm:px-0 rounded-xl border border-slate-200 bg-white hover:bg-teal-50 hover:border-teal-300 text-slate-600 hover:text-teal-700 flex items-center justify-center gap-1.5 text-xs font-bold transition cursor-pointer"
                    >
                      <ArrowLeftRight className="w-4 h-4" />
                      <span className="sm:hidden">Swap Cities</span>
                    </button>

                    <PakistanCityPicker
                      label="To (Arrival City)"
                      value={toCity}
                      onChange={(city) => setToCity(city)}
                      excludeCity={fromCity}
                      themeTone="teal"
                      placeholder="Select arrival city"
                    />
                  </div>

                  {/* Landmark points */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <label className="flex flex-col gap-1">
                      <span className="text-xs font-bold text-slate-700">
                        Pickup Point in {fromCity || 'Origin'} *
                      </span>
                      <input
                        type="text"
                        required
                        placeholder={`e.g. Main Bus Terminal / Toll Plaza (${fromCity || 'Origin'})`}
                        value={pickupPoint}
                        onChange={(e) => setPickupPoint(e.target.value)}
                        className="h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-900 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-500/15"
                      />
                    </label>
                    <label className="flex flex-col gap-1">
                      <span className="text-xs font-bold text-slate-700">
                        Dropoff Point in {toCity || 'Destination'} *
                      </span>
                      <input
                        type="text"
                        required
                        placeholder={`e.g. City Center / Interchange (${toCity || 'Destination'})`}
                        value={dropPoint}
                        onChange={(e) => setDropPoint(e.target.value)}
                        className="h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-900 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-500/15"
                      />
                    </label>
                  </div>
                </div>

                {/* Ride Mode Selection */}
                <div className="flex flex-col gap-1.5">
                  <span className="text-xs font-bold text-slate-700">Ride Type</span>
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => setRideType('SEAT_SHARING')}
                      className={`h-10 rounded-xl text-xs font-bold border transition cursor-pointer ${
                        rideType === 'SEAT_SHARING'
                          ? 'border-teal-600 bg-teal-50 text-teal-900 shadow-2xs'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      💺 Seat Sharing
                    </button>
                    <button
                      type="button"
                      onClick={() => setRideType('FULL_CAR')}
                      className={`h-10 rounded-xl text-xs font-bold border transition cursor-pointer ${
                        rideType === 'FULL_CAR'
                          ? 'border-teal-600 bg-teal-50 text-teal-900 shadow-2xs'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      🚗 Full Car
                    </button>
                    <button
                      type="button"
                      onClick={() => setRideType('BOTH')}
                      className={`h-10 rounded-xl text-xs font-bold border transition cursor-pointer ${
                        rideType === 'BOTH'
                          ? 'border-teal-600 bg-teal-50 text-teal-900 shadow-2xs'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      🔄 Both Options
                    </button>
                  </div>
                </div>

                {/* Pricing & Seats */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {rideType !== 'FULL_CAR' && (
                    <label className="flex flex-col gap-1">
                      <span className="text-xs font-bold text-slate-700">Per Seat Price (PKR)</span>
                      <input
                        type="number"
                        required
                        min={100}
                        step={50}
                        value={pricePerSeat}
                        onChange={(e) => setPricePerSeat(Number(e.target.value))}
                        className="h-10 px-3 rounded-xl border border-slate-200 text-xs font-bold text-slate-900 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-500/15"
                      />
                    </label>
                  )}

                  <label className="flex flex-col gap-1">
                    <span className="text-xs font-bold text-slate-700">Full Vehicle Fare (PKR)</span>
                    <input
                      type="number"
                      required
                      min={500}
                      step={100}
                      value={fullCarPrice}
                      onChange={(e) => setFullCarPrice(Number(e.target.value))}
                      className="h-10 px-3 rounded-xl border border-slate-200 text-xs font-bold text-slate-900 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-500/15"
                    />
                  </label>

                  {rideType !== 'FULL_CAR' && (
                    <label className="flex flex-col gap-1">
                      <span className="text-xs font-bold text-slate-700">Available Seats Now</span>
                      <select
                        value={availableSeats}
                        onChange={(e) => setAvailableSeats(Number(e.target.value))}
                        className="h-10 px-3 rounded-xl border border-slate-200 text-xs font-bold text-slate-900 outline-none focus:border-teal-600 bg-white"
                      >
                        <option value={1}>1 Seat Left</option>
                        <option value={2}>2 Seats Left</option>
                        <option value={3}>3 Seats Left</option>
                        <option value={4}>4 Seats Available</option>
                        <option value={6}>6 Seats (SUV / MPV)</option>
                        <option value={10}>10+ Seats (Hiace / Coaster)</option>
                      </select>
                    </label>
                  )}
                </div>

                {/* Vehicle & Road Preference (City-Agnostic — No Duplicate City Pairs) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="flex flex-col gap-1">
                    <span className="text-xs font-bold text-slate-700">Vehicle Model &amp; AC</span>
                    <input
                      type="text"
                      required
                      value={carModel}
                      onChange={(e) => setCarModel(e.target.value)}
                      placeholder="e.g. Honda City 1.2 · Chilled AC"
                      className="h-10 px-3 rounded-xl border border-slate-200 text-xs font-semibold text-slate-900 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-500/15"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="text-xs font-bold text-slate-700">Road Type / Via Preference</span>
                    <select
                      value={highwayTag}
                      onChange={(e) => setHighwayTag(e.target.value)}
                      className="h-10 px-3 rounded-xl border border-slate-200 text-xs font-bold text-slate-900 outline-none focus:border-teal-600 bg-white"
                    >
                      <option value="Motorway Express">Motorway Express (Fastest Toll Route)</option>
                      <option value="National Highway / GT Road">National Highway / GT Road</option>
                      <option value="Direct Non-Stop Highway">Direct Non-Stop Highway</option>
                      <option value="Scenic / Coastal / Mountain Highway">Coastal / Mountain Highway</option>
                    </select>
                  </label>
                </div>

                {/* Schedule */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="flex flex-col gap-1">
                    <span className="text-xs font-bold text-slate-700">Departure Timing</span>
                    <input
                      type="text"
                      required
                      value={departureTime}
                      onChange={(e) => setDepartureTime(e.target.value)}
                      placeholder="e.g. 08:30 AM Daily or Flexible"
                      className="h-10 px-3 rounded-xl border border-slate-200 text-xs font-semibold text-slate-900 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-500/15"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="text-xs font-bold text-slate-700">Departure Cadence</span>
                    <input
                      type="text"
                      required
                      value={departureDate}
                      onChange={(e) => setDepartureDate(e.target.value)}
                      placeholder="e.g. Daily Available or Weekends"
                      className="h-10 px-3 rounded-xl border border-slate-200 text-xs font-semibold text-slate-900 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-500/15"
                    />
                  </label>
                </div>

                {/* Mandatory 1–5 Highway Vehicle Pictures */}
                <VehiclePhotoGalleryUploader
                  images={routeImages}
                  onChange={setRouteImages}
                  themeTone="teal"
                  label="Highway Vehicle Pictures (1 to 5 Mandatory) *"
                  helperText="Passengers always inspect the car/van before booking intercity seats. Upload 1 to 5 clear pictures (max 3MB each, iPhone HEIC & PDF supported)."
                  onUploadingChange={setRoutePhotosUploading}
                  compact
                />

                {featuredQuotaLimit > 0 && (() => {
                  const usedFeat = uniqueRoutes.filter((r: any) => Boolean(r.isFeatured)).length;
                  if (usedFeat >= featuredQuotaLimit) return null;
                  return (
                    <label className="flex items-start gap-2.5 p-3 rounded-xl bg-amber-50 border border-amber-300 cursor-pointer text-xs">
                      <input
                        type="checkbox"
                        checked={publishRouteFeatured}
                        onChange={(e) => setPublishRouteFeatured(e.target.checked)}
                        className="mt-0.5 w-4 h-4 accent-amber-600"
                      />
                      <div>
                        <span className="font-extrabold text-slate-900">★ Publish as Featured Route ({usedFeat}/{featuredQuotaLimit} used)</span>
                        <span className="block text-[11px] text-slate-600">Appears at #1 in City-to-City search with Blue Verified Partner badge.</span>
                      </div>
                    </label>
                  );
                })()}
              </div>

              {/* Sticky Modal Footer */}
              <div className="px-5 py-3.5 bg-slate-50/95 border-t border-slate-100 flex items-center justify-end gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setEditingRouteId(null);
                    setIsNewRouteModalOpen(false);
                  }}
                  className="h-11 px-4 rounded-xl border border-slate-200 bg-white text-slate-700 font-bold text-xs hover:bg-slate-50 transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={routePhotosUploading}
                  className="h-11 px-6 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white font-extrabold text-xs flex items-center gap-2 transition cursor-pointer shadow-md"
                >
                  <PlusCircle className="w-4 h-4" />
                  <span>
                    {routePhotosUploading
                      ? 'Uploading Photos...'
                      : editingRouteId
                        ? (customRides.find((r) => r.id === editingRouteId) as any)?.moderationStatus === 'REJECTED'
                          ? 'Save & Re-submit for Approval'
                          : 'Save & Send for Review'
                        : 'Publish Route Live'}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <MobileNavBar />
    </div>
  );
}

export default function IntercityPortalPage() {
  return (
    <Suspense fallback={<DashboardPageSkeleton darkHeader />}>
      <IntercityPortalContent />
    </Suspense>
  );
}
