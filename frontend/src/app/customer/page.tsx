'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { InAppUserGuide, DashboardTabScrollAnchor } from '@/components/InAppUserGuide';
import {
  Car,
  Calendar,
  MessageCircle,
  Heart,
  ShieldCheck,
  MapPin,
  Clock,
  ArrowRight,
  AlertCircle,
  CheckCircle2,
  FileText,
  User,
  Lock,
  ChevronRight,
  RefreshCw,
  LogOut,
  Navigation,
  Bus,
  Truck,
  PlusCircle,
  HelpCircle,
  Upload,
  Scan,
  Check,
  ExternalLink,
} from 'lucide-react';
import { MobileNavBar } from '@/components/MobileNavBar';
import { MobileDashboardNavHub, MobileDashboardGroup } from '@/components/MobileDashboardNavHub';
import { SupportTicketsHub } from '@/components/SupportTicketsHub';
import { MobilePullToRefresh } from '@/components/MobilePullToRefresh';
import { OfflineStatusBanner } from '@/components/OfflineStatusBanner';
import { NotificationBellButton } from '@/components/NotificationBellButton';
import { DashboardPageSkeleton } from '@/components/DashboardPageSkeleton';
import { API_BASE, formatPKR, maskCnic, maskLicense, maskPhone } from '@/lib/api';
import { getActiveUser, setActiveUser, RegisteredUser, getUserDashboardPath } from '@/data/userAuth';
import { WhatsAppIcon } from '@/components/WhatsAppIcon';
import {
  maskPakistaniCnic,
  maskPakistaniLicense,
  DriverBooking,
} from '@/data/driverBookings';

import { removeWishlistItem } from '@/data/wishlist';

export default function CustomerDashboardPage() {
  const [activeTab, setActiveTab] = useState<
    'overview' | 'bookings' | 'city_to_city' | 'shuttles' | 'drivers' | 'shifting' | 'wishlist' | 'leads' | 'complaints' | 'profile' | 'security'
  >('overview');

  const hasSyncedCustomerTabRef = React.useRef(false);
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!hasSyncedCustomerTabRef.current) {
      const t = new URLSearchParams(window.location.search).get('tab');
      if (t) setActiveTab(t as any);
      hasSyncedCustomerTabRef.current = true;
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
    const onBookingsSync = () => setSessionTick((t) => t + 1);
    window.addEventListener('safarpk_customer_switch_tab', onSwitchTab);
    window.addEventListener('rido_bookings_sync', onBookingsSync);
    return () => {
      window.removeEventListener('safarpk_customer_switch_tab', onSwitchTab);
      window.removeEventListener('rido_bookings_sync', onBookingsSync);
    };
  }, []);

  // Customer State - Initialized clean for real registered users
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerCity, setCustomerCity] = useState('');
  const [customerCnic, setCustomerCnic] = useState('');
  const [customerLicense, setCustomerLicense] = useState('');
  const [customerLicenseExpiry, setCustomerLicenseExpiry] = useState('');
  const [showFullCnic, setShowFullCnic] = useState(false);
  const [savingKycNumbers, setSavingKycNumbers] = useState(false);
  const [kycSaveNotice, setKycSaveNotice] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);
  const [licenseDocPreview, setLicenseDocPreview] = useState<string | null>(null);
  const [licenseFileName, setLicenseFileName] = useState<string | null>(null);
  const [licenseScanning, setLicenseScanning] = useState(false);
  const [licenseUploadNotice, setLicenseUploadNotice] = useState<string | null>(null);

  const handleSaveCustomerKycNumbers = async (e: React.FormEvent) => {
    e.preventDefault();
    setKycSaveNotice(null);
    setSavingKycNumbers(true);
    try {
      const res = await fetch('/api/profile', {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          cnicNumber: customerCnic.trim(),
          licenseNumber: customerLicense.trim(),
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        setKycSaveNotice({ tone: 'err', text: data?.error || 'Could not save CNIC & Licence numbers.' });
      } else {
        const p = data.profile;
        if (p) {
          setCustomerCnic(p.cnic_number || '');
          setCustomerLicense(p.license_number || '');
          const u = getActiveUser();
          if (u) {
            u.nationalId = p.cnic_number || '';
            u.cnicNumber = p.cnic_number || '';
            u.licenseNumber = p.license_number || '';
            setActiveUser(u);
          }
        }
        setKycSaveNotice({ tone: 'ok', text: '✓ National ID / CNIC & Driving Licence numbers saved to Neon DB.' });
      }
    } catch {
      setKycSaveNotice({ tone: 'err', text: 'Network error while saving identity numbers.' });
    } finally {
      setSavingKycNumbers(false);
      setTimeout(() => setKycSaveNotice(null), 5000);
    }
  };

  const handleCustomerLicenseUpload = async (file?: File) => {
    setLicenseScanning(true);
    setLicenseFileName(file ? file.name : 'driving_license_uploaded.jpg');
    if (file) {
      setLicenseDocPreview(URL.createObjectURL(file));
      try {
        const fd = new FormData();
        fd.append('file', file);
        fd.append('folder', 'safarpk/documents');
        fd.append('documentType', 'LICENSE');
        const up = await fetch('/api/upload', { method: 'POST', credentials: 'include', body: fd });
        const upData = await up.json().catch(() => null);
        if (up.ok && upData?.secureUrl) {
          setLicenseDocPreview(upData.secureUrl);
          setLicenseUploadNotice('Driving License uploaded to Neon DB & submitted for verification.');
        } else {
          setLicenseUploadNotice(upData?.error || 'Driving License preview saved.');
        }
      } catch {
        setLicenseUploadNotice('Driving License saved locally; will sync when online.');
      }
    }
    setLicenseScanning(false);
    setTimeout(() => setLicenseUploadNotice(null), 4000);
  };

  // Data states - Clean default state for real registered users
  const [selectedSmartCardModal, setSelectedSmartCardModal] = useState<any | null>(null);
  const [driverBookings, setDriverBookings] = useState<DriverBooking[]>([]);
  const [bookings, setBookings] = useState<any[]>([]);
  const [intercityBookings, setIntercityBookings] = useState<any[]>([]);
  const [shuttleBookings, setShuttleBookings] = useState<any[]>([]);
  const [shiftingBookings, setShiftingBookings] = useState<any[]>([]);
  const [loadingBookings, setLoadingBookings] = useState(true);
  const [leadsHistory, setLeadsHistory] = useState<any[]>([]);
  const [wishlist, setWishlist] = useState<any[]>([]);
  const [authChecked, setAuthChecked] = useState(false);
  const [sessionTick, setSessionTick] = useState(0);
  const [showChangePwForm, setShowChangePwForm] = useState(false);
  const [pwCurrent, setPwCurrent] = useState('');
  const [pwNext, setPwNext] = useState('');
  const [pwConfirm, setPwConfirm] = useState('');
  const [pwSaving, setPwSaving] = useState(false);
  const [pwMessage, setPwMessage] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);

  const handleCustomerPasswordUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwMessage(null);
    if (pwNext.length < 8 || !/[A-Za-z]/.test(pwNext) || !/\d/.test(pwNext)) {
      setPwMessage({ tone: 'err', text: 'New password must be at least 8 characters with 1 letter and 1 number.' });
      return;
    }
    if (pwNext !== pwConfirm) {
      setPwMessage({ tone: 'err', text: 'New password and confirmation do not match.' });
      return;
    }
    setPwSaving(true);
    try {
      const res = await fetch('/api/profile', {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword: pwCurrent, newPassword: pwNext }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        setPwMessage({ tone: 'err', text: data?.error || 'Could not update password.' });
      } else {
        setPwCurrent('');
        setPwNext('');
        setPwConfirm('');
        setShowChangePwForm(false);
        setPwMessage({ tone: 'ok', text: '✓ Your password has been updated securely in Neon DB.' });
      }
    } catch {
      setPwMessage({ tone: 'err', text: 'Network error while updating password.' });
    } finally {
      setPwSaving(false);
    }
  };

  // Sync authenticated profile and populate clean user data or demo data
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
          window.location.replace('/login?redirect=/customer');
        })
        .catch(() => {
          window.location.replace('/login?redirect=/customer');
        });
      return;
    }
    if (user.role !== 'CUSTOMER') {
      if (typeof window !== 'undefined') {
        window.location.replace(getUserDashboardPath(user));
      }
      return;
    }
    setAuthChecked(true);

    // Populate user profile info
    setCustomerName(user.name || 'Valued Member');
    setCustomerPhone(user.phone || '');
    setCustomerEmail(user.email || '');
    setCustomerCity(user.city || 'Lahore');
    setCustomerCnic(user.nationalId || user.cnicNumber || '');
    setCustomerLicense(user.licenseNumber || '');

    // Bookings come only from the database
    fetch('/api/bookings', { cache: 'no-store', credentials: 'include' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.success && Array.isArray(data.bookings)) {
          const dbMapped: any[] = data.bookings.map((b: any) => {
            const ref = b.booking_reference || b.id;
            const title =
              b.vehicle_title ||
              b.listing_title ||
              (b.service_type === 'CAR_RENTAL' || b.service_type === 'RENT_A_CAR'
                ? 'Car Rental Booking'
                : b.service_type || 'Rido Booking');
            const start = b.start_date ? String(b.start_date).slice(0, 10) : 'Flexible';
            const end = b.end_date ? String(b.end_date).slice(0, 10) : 'On Handover';
            const area = b.pickup_location || b.city || 'Pakistan';
            const amt = Number(b.total_amount_pkr || 0);
            return {
              id: ref,
              dbId: b.id ? String(b.id) : undefined,
              listerId: b.lister_id ? String(b.lister_id) : undefined,
              bookingRef: ref,
              vehicleName: title,
              vehicleTitle: title,
              listerName: b.lister_business_name || b.lister_name || 'Host',
              listerPhone: b.lister_phone || b.driver_user_phone || '',
              city: area,
              pickupArea: area,
              pickupDate: start,
              startDate: start,
              returnDate: end,
              endDate: end,
              totalEstimate: amt,
              totalAmount: amt,
              withDriver: String(b.special_requests || '').toLowerCase().includes('captain') || String(b.special_requests || '').toLowerCase().includes('driver'),
              assignedVehicleReg: b.assigned_vehicle_reg || b.vehicle_reg || undefined,
              assignedDriver: b.assigned_driver_name ? { name: b.assigned_driver_name, phone: b.assigned_driver_phone || '' } : undefined,
              status: String(b.booking_status || 'PENDING').toUpperCase() as any,
              serviceType: String(b.service_type || 'RENT_A_CAR').toUpperCase(),
              dropoffArea: b.dropoff_location || '',
              documentsSubmitted: true,
              requestedAt: b.created_at ? new Date(b.created_at).toLocaleDateString('en-GB') : 'Recent',
            };
          });
          setBookings(dbMapped.filter((x) => x.serviceType === 'RENT_A_CAR' || x.serviceType === 'CAR_RENTAL'));
          setIntercityBookings(dbMapped.filter((x) => x.serviceType === 'CITY_TO_CITY'));
          setShuttleBookings(dbMapped.filter((x) => x.serviceType === 'PICK_AND_DROP'));
          setShiftingBookings(dbMapped.filter((x) => x.serviceType === 'HOME_SHIFTING'));
          const dbDriverHires = data.bookings
            .filter((b: any) => {
              const st = String(b.service_type || '').toUpperCase();
              return st === 'HIRE_A_DRIVER' || st === 'HIRE_DRIVER';
            })
            .map((b: any) => {
              const rawStatus = String(b.booking_status || 'PENDING').toUpperCase();
              return {
                id: String(b.id),
                dbId: b.id ? String(b.id) : undefined,
                bookingRef: b.booking_reference || String(b.id).slice(0, 8),
                driverId: String(b.driver_id || b.lister_id || ''),
                driverName: b.listing_title || b.driver_user_name || b.lister_name || 'Verified Captain',
                driverPhone: b.driver_user_phone || b.lister_phone || '',
                driverCnic: b.metadata?.driverCnic || '****-*******-*',
                driverLicense: b.metadata?.driverLicense || '****',
                customerName: b.customer_name || user.name || 'Customer',
                customerPhone: b.customer_phone || user.phone || '',
                startDate: b.start_date ? String(b.start_date).slice(0, 10) : 'Scheduled',
                days: Number(b.days || 1),
                dutyType: b.duty_type || 'LOCAL_FULL_DAY',
                destination: b.dropoff_location || b.pickup_location || 'City Duty',
                vehicleProvided: b.vehicle_provided || 'Customer Vehicle',
                totalFare: Number(b.total_amount_pkr || 0),
                rawStatus,
                status:
                  rawStatus === 'CONFIRMED' || rawStatus === 'ACTIVE' || rawStatus === 'COMPLETED'
                    ? 'CONFIRMED'
                    : rawStatus === 'CANCELLED' || rawStatus === 'DECLINED'
                    ? ('CANCELLED' as any)
                    : 'PENDING_CONFIRMATION',
                createdAt: b.created_at || new Date().toISOString(),
              };
            });
          setDriverBookings(dbDriverHires);
        }
      })
      .catch(() => {})
      .finally(() => setLoadingBookings(false));

    // Fetch live profile & uploaded license document from Neon DB
    fetch('/api/profile', { cache: 'no-store', credentials: 'include' })
      .then((r) => (r.ok ? r.json() : null))
      .then((pData) => {
        const p = pData?.profile;
        if (p) {
          if (p.full_name) setCustomerName(p.full_name);
          if (p.phone) setCustomerPhone(p.phone);
          if (p.email) setCustomerEmail(p.email);
          if (p.city) setCustomerCity(p.city);
          if (p.cnic_number) setCustomerCnic(p.cnic_number);
          if (p.license_number) setCustomerLicense(p.license_number);
        }
      })
      .catch(() => {});

    fetch('/api/documents', { cache: 'no-store', credentials: 'include' })
      .then((r) => (r.ok ? r.json() : null))
      .then((dData) => {
        if (Array.isArray(dData?.documents)) {
          const lic = dData.documents.find((doc: any) => doc.document_type === 'LICENSE');
          if (lic?.file_url) {
            setLicenseDocPreview(lic.file_url);
            setLicenseFileName('Verified Driving License on File');
          }
        }
      })
      .catch(() => {});

    // 2. Contact History: Sync real inquiries/leads strictly from Neon DB (/api/leads)
    fetch('/api/leads', { cache: 'no-store', credentials: 'include' })
      .then((r) => (r.ok ? r.json() : null))
      .then((lData) => {
        if (lData?.success && Array.isArray(lData.leads)) {
          const dbLeads = lData.leads.map((ld: any) => ({
            id: String(ld.id),
            listingId: ld.listing_id ? String(ld.listing_id) : '',
            category: String(ld.category || 'car').toLowerCase(),
            vehicleTitle:
              ld.listing_title && ld.listing_title !== 'Listing Inquiry'
                ? String(ld.listing_title)
                : 'Partner Contact',
            city: ld.city || 'Pakistan',
            dailyRate: 0,
            actionType: String(ld.action_type || 'WHATSAPP').toUpperCase(),
            providerName: String(ld.provider_name || 'Rido Partner').replace(/SafarPK/gi, 'Rido'),
            createdAt: ld.created_at,
            status: ld.status || 'CONTACTED',
          }));
          setLeadsHistory(dbLeads);
        }
      })
      .catch(() => {});

    // 3. Wishlist: Load real saved items from Neon DB (/api/wishlist) + live listings photos (ZERO stock/dummy Unsplash fallback)
    const sanitizeRealImg = (raw?: string | null): string | null => {
      if (!raw || typeof raw !== 'string') return null;
      const t = raw.trim();
      if (!t || t.includes('images.unsplash.com')) return null;
      return t;
    };

    Promise.all([
      fetch('/api/wishlist', { cache: 'no-store', credentials: 'include' })
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
      fetch('/api/listings', { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
    ]).then(([wData, lData]) => {
      const dbListingMap = new Map<string, any>();
      if (lData?.success && Array.isArray(lData.listings)) {
        for (const l of lData.listings) {
          if (l.id) dbListingMap.set(String(l.id), l);
        }
      }

      if (wData?.success && Array.isArray(wData.items)) {
        const mapped = wData.items.map((item: any) => {
          const vid = String(item.vehicle_id);
          const live = dbListingMap.get(vid);
          const liveGalleryImg =
            live && Array.isArray(live.image_gallery) && live.image_gallery[0]
              ? sanitizeRealImg(live.image_gallery[0])
              : null;
          const cat = String(item.category || 'car').toLowerCase();
          const href =
            cat.includes('ride') || cat.includes('city')
              ? `/city-to-city/${vid}`
              : cat.includes('shuttle') || cat.includes('pick')
              ? `/shuttles/${vid}`
              : cat.includes('mover') || cat.includes('cargo')
              ? `/movers/${vid}`
              : cat.includes('driver')
              ? `/driver/${vid}`
              : `/listing/${vid}`;
          const parsedRate =
            Number(live?.daily_rate_pkr || 0) ||
            parseInt(String(item.price || '0').replace(/[^0-9]/g, ''), 10) ||
            0;

          return {
            id: vid,
            category: cat,
            href,
            title: live?.title || item.title || 'Saved Listing',
            city: live?.city || item.city || 'Pakistan',
            dailyRate: parsedRate,
            priceLabel:
              parsedRate > 0 ? `PKR ${formatPKR(parsedRate)} / day` : item.price || '',
            specs:
              live
                ? `${live.seats || live.seating_capacity || 4} Seats · ${live.transmission || 'Automatic'}`
                : item.specs || '',
            img: liveGalleryImg || sanitizeRealImg(item.image),
          };
        });
        setWishlist(mapped);
      }
    });
  }, [sessionTick]);

  // Support Tickets state synced via <SupportTicketsHub> (notifications handled by <NotificationBellButton>)
  const [dbCustomerTickets, setDbCustomerTickets] = useState<any[]>([]);

  const handleCancelBooking = async (
    dbId: string | undefined,
    bookingRef: string,
    category: 'bookings' | 'city_to_city' | 'shuttles' | 'drivers' | 'shifting'
  ) => {
    if (!dbId) return;
    if (!confirm(`Cancel booking ${bookingRef}?`)) return;
    try {
      const res = await fetch(`/api/bookings/${encodeURIComponent(dbId)}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bookingStatus: 'CANCELLED', cancellationReason: 'Cancelled by customer' }),
      });
      if (res.ok) {
        if (category === 'bookings') {
          setBookings((prev) => prev.map((x) => (x.dbId === dbId ? { ...x, status: 'CANCELLED' } : x)));
        } else if (category === 'city_to_city') {
          setIntercityBookings((prev) => prev.map((x) => (x.dbId === dbId ? { ...x, status: 'CANCELLED' } : x)));
        } else if (category === 'shuttles') {
          setShuttleBookings((prev) => prev.map((x) => (x.dbId === dbId ? { ...x, status: 'CANCELLED' } : x)));
        } else if (category === 'drivers') {
          setDriverBookings((prev) =>
            prev.map((x: any) =>
              x.dbId === dbId || x.id === dbId ? { ...x, status: 'CANCELLED' as any, rawStatus: 'CANCELLED' } : x
            )
          );
        } else if (category === 'shifting') {
          setShiftingBookings((prev) => prev.map((x) => (x.dbId === dbId ? { ...x, status: 'CANCELLED' } : x)));
        }
      }
    } catch {}
  };

  if (!authChecked) {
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
                R
              </div>
              <span className="font-extrabold text-xl text-slate-900 tracking-tight">Rido</span>
            </Link>
            <span className="hidden sm:inline-block text-xs font-semibold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
              Customer Portal
            </span>
          </div>

          <div className="flex items-center gap-3">
            <NotificationBellButton />
            <Link
              href="/"
              className="text-xs font-bold px-3 py-1.5 rounded-xl text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 transition"
            >
              ← Back to Marketplace
            </Link>
            <div className="flex items-center gap-2 pl-2 border-l border-slate-200">
              <div className="w-8 h-8 rounded-full bg-emerald-600 text-white font-bold text-xs flex items-center justify-center shadow">
                {customerName.charAt(0)}
              </div>
              <div className="hidden md:block text-left text-xs">
                <span className="font-bold text-slate-900 block leading-tight">{customerName}</span>
                <span className="text-[10px] text-slate-400 font-mono">{maskPhone(customerPhone)}</span>
              </div>
            </div>
          </div>
        </div>
        <MobilePullToRefresh />
        <OfflineStatusBanner />
      </header>

      {/* Main Body with Sidebar Layout */}
      <div className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 py-4 sm:py-6 grid grid-cols-1 lg:grid-cols-4 gap-4 sm:gap-6">
        {/* Mobile App Navigation Bar (Horizontal Scrollable Chips with zero clutter) */}
        <div className="lg:hidden col-span-1 space-y-2.5">
          <div className="p-3 bg-white/95 backdrop-blur-md rounded-2xl border border-slate-200/90 shadow-2xs flex items-center justify-between">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center text-base font-black shrink-0">
                👤
              </div>
              <div className="min-w-0">
                <h3 className="font-heading font-extrabold text-xs text-slate-900 truncate">{customerName}</h3>
                <span className="text-[10px] text-emerald-700 font-bold block truncate">Verified Member Portal</span>
              </div>
            </div>
            <span className="text-[9px] font-black px-2 py-0.5 rounded-full border border-emerald-200 text-emerald-700 bg-emerald-50 shrink-0">
              Active
            </span>
          </div>

          {/* Grouped Native Mobile App Hub (4 Logical Pillars + Sub-Section Tray — All 11 Options Accessible Without Clutter) */}
          <MobileDashboardNavHub
            tone="emerald"
            activeTab={activeTab}
            onSelectTab={(tabId) => setActiveTab(tabId as any)}
            groups={
              [
                {
                  id: 'home_group',
                  label: 'Overview',
                  icon: Car,
                  items: [{ id: 'overview', label: 'Overview', icon: Car }],
                },
                {
                  id: 'bookings_group',
                  label: 'My Trips',
                  icon: Calendar,
                  badge:
                    bookings.length +
                    intercityBookings.length +
                    shuttleBookings.length +
                    driverBookings.length +
                    shiftingBookings.length,
                  items: [
                    { id: 'bookings', label: 'Rentals', icon: Calendar, badge: bookings.length },
                    { id: 'city_to_city', label: 'City to City', icon: Navigation, badge: intercityBookings.length },
                    { id: 'shuttles', label: 'Pick & Drop', icon: Bus, badge: shuttleBookings.length },
                    { id: 'drivers', label: 'Drivers', icon: User, badge: driverBookings.length },
                    { id: 'shifting', label: 'Movers', icon: Truck, badge: shiftingBookings.length },
                  ],
                },
                {
                  id: 'activity_group',
                  label: 'Activity',
                  icon: Heart,
                  badge:
                    wishlist.length +
                    dbCustomerTickets.filter((t: any) => t.status !== 'RESOLVED' && t.status !== 'CLOSED').length,
                  items: [
                    { id: 'wishlist', label: 'Saved', icon: Heart, badge: wishlist.length },
                    { id: 'leads', label: 'Inquiries', icon: MessageCircle, badge: leadsHistory.length },
                    { id: 'complaints', label: 'Support', icon: AlertCircle, badge: dbCustomerTickets.length },
                  ],
                },
                {
                  id: 'account_group',
                  label: 'Account',
                  icon: ShieldCheck,
                  items: [
                    { id: 'profile', label: 'Profile', icon: ShieldCheck },
                    { id: 'security', label: 'Security', icon: Lock },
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
                👤
              </div>
              <div>
                <h3 className="font-bold text-sm text-slate-900">{customerName}</h3>
                <span className="text-[11px] text-emerald-700 font-semibold bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                  Verified Customer
                </span>
              </div>
            </div>
          </div>

          <nav className="bg-white rounded-2xl border border-slate-200 p-2 space-y-1 shadow-xs text-xs font-semibold">
            {[
              { id: 'overview', label: 'Dashboard Overview', icon: Car },
              { id: 'bookings', label: 'My Rental Bookings', icon: Calendar, badge: bookings.length },
              { id: 'city_to_city', label: 'City to City Rides', icon: Navigation, badge: intercityBookings.length },
              { id: 'shuttles', label: 'Pick & Drop Shuttles', icon: Bus, badge: shuttleBookings.length },
              { id: 'drivers', label: 'My Hired Drivers', icon: User, badge: driverBookings.length },
              { id: 'shifting', label: 'Home Shifting Quotes', icon: Truck, badge: shiftingBookings.length },
              { id: 'wishlist', label: 'Saved Wishlist', icon: Heart, badge: wishlist.length },
              { id: 'leads', label: 'WhatsApp Inquiries Log', icon: MessageCircle },
              { id: 'complaints', label: 'Disputes & Complaints', icon: AlertCircle },
              { id: 'profile', label: 'Identity & Verification', icon: ShieldCheck },
              { id: 'security', label: 'Security & Privacy', icon: Lock },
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

          <div className="p-4 bg-emerald-50/80 border border-emerald-200 rounded-2xl mt-4 text-xs text-emerald-950 space-y-2">
            <span className="font-bold flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              Helpful Safety Guide
            </span>
            <p className="text-[11px] text-emerald-800 leading-relaxed">
              Rido connects you directly with independent hosts and drivers. For your peace of mind, always inspect the vehicle in person, check original registration documents upon arrival, and settle rental payments directly with the host at handover.
            </p>
          </div>
        </aside>

        {/* Tab Content Canvas */}
        <main className="lg:col-span-3 space-y-6">
          <DashboardTabScrollAnchor activeTab={activeTab} />
          {/* TAB 1: OVERVIEW (Compact Native App Layout) */}
          {activeTab === 'overview' && (() => {
            const isConfirmedState = (st: unknown) => {
              const s = String(st || '').toUpperCase();
              return s === 'CONFIRMED' || s === 'ACTIVE' || s === 'COMPLETED';
            };
            const totalTripsCount =
              bookings.length +
              intercityBookings.length +
              shuttleBookings.length +
              driverBookings.length +
              shiftingBookings.length;
            const confirmedRentals = bookings.filter((b) => isConfirmedState(b.status));
            const confirmedIntercity = intercityBookings.filter((b) => isConfirmedState(b.status));
            const confirmedShuttles = shuttleBookings.filter((b) => isConfirmedState(b.status));
            const confirmedDrivers = driverBookings.filter((b: any) => isConfirmedState(b.rawStatus || b.status));
            const confirmedShifting = shiftingBookings.filter((b) => isConfirmedState(b.status));
            const confirmedTripsCount =
              confirmedRentals.length +
              confirmedIntercity.length +
              confirmedShuttles.length +
              confirmedDrivers.length +
              confirmedShifting.length;

            const resolveSmartTab = (confirmedOnly: boolean) => {
              if (confirmedOnly) {
                if (confirmedRentals.length > 0) return 'bookings' as const;
                if (confirmedIntercity.length > 0) return 'city_to_city' as const;
                if (confirmedShuttles.length > 0) return 'shuttles' as const;
                if (confirmedDrivers.length > 0) return 'drivers' as const;
                if (confirmedShifting.length > 0) return 'shifting' as const;
              }
              if (bookings.length > 0) return 'bookings' as const;
              if (intercityBookings.length > 0) return 'city_to_city' as const;
              if (shuttleBookings.length > 0) return 'shuttles' as const;
              if (driverBookings.length > 0) return 'drivers' as const;
              if (shiftingBookings.length > 0) return 'shifting' as const;
              return 'bookings' as const;
            };

            return (
            <div className="space-y-3.5">
              {/* Welcome Banner (Compact High-Contrast V2 Green Card) */}
              <div className="p-4 sm:p-5 bg-[#0B6B4F] bg-gradient-to-br from-[#0B6B4F] via-[#0C7858] to-[#08513C] text-white rounded-2xl shadow-md border border-emerald-700/40">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <span className="text-[10px] uppercase tracking-wider font-extrabold text-emerald-200 block">
                      Welcome Back
                    </span>
                    <h2 className="text-lg sm:text-xl font-black mt-0.5 text-white truncate">
                      Hello, {customerName}!
                    </h2>
                  </div>
                  <Link
                    href="/inbox"
                    className="h-8 px-3 rounded-xl bg-white/15 hover:bg-white/25 text-white text-[11px] font-bold border border-white/20 inline-flex items-center gap-1 shrink-0 whitespace-nowrap"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span>Messages</span>
                  </Link>
                </div>
                <p className="text-xs sm:text-sm text-white font-medium mt-1.5 max-w-xl leading-relaxed" style={{ color: '#FFFFFF' }}>
                  Book cars, captains, city-to-city rides, shuttles &amp; cargo trucks in one place.
                </p>
                <div className="mt-3.5 grid grid-cols-2 sm:flex sm:flex-wrap gap-2">
                  <Link
                    href="/cars"
                    className="h-9 px-3.5 bg-white text-[#0B6B4F] rounded-xl text-xs font-extrabold hover:bg-emerald-50 transition shadow-2xs flex items-center justify-center whitespace-nowrap"
                  >
                    + Book a Vehicle
                  </Link>
                  <button
                    type="button"
                    onClick={() => setActiveTab(resolveSmartTab(false))}
                    className="h-9 px-3.5 bg-white/15 hover:bg-white/25 text-white rounded-xl text-xs font-bold border border-white/25 transition cursor-pointer flex items-center justify-center whitespace-nowrap"
                  >
                    My Requests ({totalTripsCount})
                  </button>
                </div>
              </div>

              {/* Tap-to-Open 2x2 App Metric Tiles (Zero Fake 4.9 Rating) */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <button
                  type="button"
                  onClick={() => setActiveTab(resolveSmartTab(true))}
                  className="p-3.5 bg-white rounded-2xl border border-slate-200/90 shadow-2xs text-left hover:border-emerald-300 transition cursor-pointer"
                >
                  <span className="text-[11px] text-slate-500 font-semibold block">Confirmed Trips</span>
                  <span className="text-xl sm:text-2xl font-black text-slate-900 mt-0.5 block">
                    {confirmedTripsCount}
                  </span>
                  <span className="text-[10px] text-[#0B6B4F] font-bold mt-0.5 block">
                    {confirmedTripsCount > 0 ? 'Handover Ready' : 'No confirmed trips'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab(resolveSmartTab(false))}
                  className="p-3.5 bg-white rounded-2xl border border-slate-200/90 shadow-2xs text-left hover:border-emerald-300 transition cursor-pointer"
                >
                  <span className="text-[11px] text-slate-500 font-semibold block">Open Requests</span>
                  <span className="text-xl sm:text-2xl font-black text-[#0B6B4F] mt-0.5 block">
                    {totalTripsCount}
                  </span>
                  <span className="text-[10px] text-slate-500 mt-0.5 block">
                    {bookings.length} Rentals · {totalTripsCount - bookings.length} Other
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('leads')}
                  className="p-3.5 bg-white rounded-2xl border border-slate-200/90 shadow-2xs text-left hover:border-emerald-300 transition cursor-pointer"
                >
                  <span className="text-[11px] text-slate-500 font-semibold block">Contacted Hosts</span>
                  <span className="text-xl sm:text-2xl font-black text-slate-900 mt-0.5 block">
                    {leadsHistory.length}
                  </span>
                  <span className="text-[10px] text-slate-500 mt-0.5 block">Tap to view history</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('wishlist')}
                  className="p-3.5 bg-white rounded-2xl border border-slate-200/90 shadow-2xs text-left hover:border-emerald-300 transition cursor-pointer"
                >
                  <span className="text-[11px] text-slate-500 font-semibold block">Saved Listings</span>
                  <span className="text-xl sm:text-2xl font-black text-slate-900 mt-0.5 block">
                    {wishlist.length}
                  </span>
                  <span className="text-[10px] text-slate-500 mt-0.5 block">Tap to open saved</span>
                </button>
              </div>

              {/* Recent Bookings & Trips Snapshot (Across All 5 Categories) */}
              {(() => {
                const allUnifiedTrips = [
                  ...bookings.map((b) => ({
                    key: `car-${b.id}`,
                    ref: b.bookingRef,
                    title: b.vehicleName,
                    badge: 'Car Rental',
                    status: b.status,
                    amount: b.totalAmount,
                    subline: `${b.startDate} → ${b.endDate} · ${b.pickupArea}`,
                    phone: b.listerPhone || '',
                    tab: 'bookings' as const,
                    dbId: b.dbId,
                    rawObj: b,
                    isCar: true,
                  })),
                  ...intercityBookings.map((ib) => ({
                    key: `ic-${ib.id}`,
                    ref: ib.bookingRef,
                    title: ib.vehicleName,
                    badge: 'City to City',
                    status: ib.status,
                    amount: ib.totalAmount,
                    subline: `${ib.startDate} · ${ib.pickupArea}${ib.dropoffArea ? ` → ${ib.dropoffArea}` : ''}`,
                    phone: ib.listerPhone || '',
                    tab: 'city_to_city' as const,
                    dbId: ib.dbId,
                    rawObj: ib,
                    isCar: false,
                  })),
                  ...shuttleBookings.map((sb) => ({
                    key: `sh-${sb.id}`,
                    ref: sb.bookingRef,
                    title: sb.vehicleName,
                    badge: 'Pick & Drop',
                    status: sb.status,
                    amount: sb.totalAmount,
                    subline: `${sb.startDate} → ${sb.endDate} · ${sb.pickupArea}`,
                    phone: sb.listerPhone || '',
                    tab: 'shuttles' as const,
                    dbId: sb.dbId,
                    rawObj: sb,
                    isCar: false,
                  })),
                  ...driverBookings.map((db: any) => ({
                    key: `drv-${db.id}`,
                    ref: db.bookingRef,
                    title: db.driverName,
                    badge: 'Driver Hire',
                    status: String(db.rawStatus || db.status || 'PENDING').toUpperCase(),
                    amount: Number(db.totalAmount || 0),
                    subline: `${db.startDate} (${db.days}d) · ${db.city}`,
                    phone: db.driverPhone || '',
                    tab: 'drivers' as const,
                    dbId: db.dbId,
                    rawObj: db,
                    isCar: false,
                  })),
                  ...shiftingBookings.map((mb) => ({
                    key: `mv-${mb.id}`,
                    ref: mb.bookingRef,
                    title: mb.vehicleName,
                    badge: 'Home Shifting',
                    status: mb.status,
                    amount: mb.totalAmount,
                    subline: `${mb.startDate} · ${mb.pickupArea}${mb.dropoffArea ? ` → ${mb.dropoffArea}` : ''}`,
                    phone: mb.listerPhone || '',
                    tab: 'shifting' as const,
                    dbId: mb.dbId,
                    rawObj: mb,
                    isCar: false,
                  })),
                ];

                return (
                  <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-2xs space-y-3">
                    <div className="flex items-center justify-between pb-2.5 border-b border-slate-100">
                      <h3 className="font-heading font-extrabold text-sm text-slate-900">
                        Recent Bookings &amp; Trips
                      </h3>
                      {allUnifiedTrips.length > 0 && (
                        <button
                          onClick={() => setActiveTab(resolveSmartTab(false))}
                          className="text-xs font-bold text-[#0B6B4F] hover:underline cursor-pointer"
                        >
                          View All ({allUnifiedTrips.length}) →
                        </button>
                      )}
                    </div>

                    <div className="space-y-2.5">
                      {loadingBookings ? (
                        <div className="space-y-2.5">
                          {[0, 1].map((idx) => (
                            <div key={idx} className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 animate-pulse flex items-center justify-between gap-3">
                              <div className="space-y-2 flex-1">
                                <div className="h-3.5 w-48 bg-slate-200 rounded" />
                                <div className="h-3 w-64 bg-slate-100 rounded" />
                              </div>
                              <div className="h-8 w-24 bg-slate-200 rounded-xl" />
                            </div>
                          ))}
                        </div>
                      ) : allUnifiedTrips.length > 0 ? (
                        allUnifiedTrips.slice(0, 5).map((t) => {
                          const isConf = t.status === 'CONFIRMED' || t.status === 'ACTIVE' || t.status === 'COMPLETED';
                          return (
                            <div key={t.key} className="p-3 bg-slate-50/90 rounded-2xl border border-slate-200/80 space-y-2">
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <span className="font-mono text-[10px] font-extrabold text-slate-700 bg-white px-2 py-0.5 rounded-md border border-slate-200 whitespace-nowrap">
                                      {t.ref}
                                    </span>
                                    <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-slate-200/80 text-slate-700 whitespace-nowrap">
                                      {t.badge}
                                    </span>
                                    <span
                                      className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold whitespace-nowrap ${
                                        isConf
                                          ? 'bg-emerald-100 text-emerald-800'
                                          : t.status === 'CANCELLED' || t.status === 'DECLINED'
                                          ? 'bg-rose-100 text-rose-800'
                                          : 'bg-amber-100 text-amber-800'
                                      }`}
                                    >
                                      {isConf ? 'Confirmed' : t.status}
                                    </span>
                                  </div>
                                  <h4 className="font-heading font-extrabold text-xs sm:text-sm text-slate-900 truncate mt-1">
                                    {t.title}
                                  </h4>
                                </div>
                                <span className="font-heading font-black text-xs sm:text-sm text-[#0B6B4F] whitespace-nowrap shrink-0">
                                  PKR {formatPKR(t.amount)}
                                </span>
                              </div>

                              <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-200/60">
                                <span className="text-[11px] text-slate-500 truncate">{t.subline}</span>
                                <div className="flex items-center gap-1.5 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => setActiveTab(t.tab)}
                                    className="h-8 px-2.5 bg-white hover:bg-slate-100 text-slate-800 border border-slate-200 rounded-xl font-bold text-xs transition cursor-pointer whitespace-nowrap"
                                  >
                                    Open Details
                                  </button>
                                  {t.phone && (
                                    <a
                                      href={`https://wa.me/${t.phone.replace(/[^0-9]/g, '')}?text=Hello%20regarding%20my%20booking%20${t.ref}`}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="h-8 px-3 bg-[#25D366] hover:bg-[#20bd5a] text-white rounded-xl text-[11px] font-bold flex items-center gap-1.5 shadow-2xs transition whitespace-nowrap shrink-0"
                                    >
                                      <WhatsAppIcon className="w-3 h-3 fill-white shrink-0" />
                                      <span>WhatsApp</span>
                                    </a>
                                  )}
                                </div>
                              </div>
                            </div>
                          );
                        })
                      ) : (
                        <div className="py-8 text-center flex flex-col items-center justify-center gap-2">
                          <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                            <Car className="w-6 h-6" />
                          </div>
                          <p className="text-xs font-bold text-slate-800">No Bookings or Trips Yet</p>
                          <p className="text-[11px] text-slate-400 max-w-xs leading-relaxed">
                            When you book a car, intercity ride, pick &amp; drop shuttle, driver, or moving truck on Rido, your confirmed bookings and history appear here.
                          </p>
                          <Link
                            href="/"
                            className="mt-1 px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition shadow-xs"
                          >
                            Explore Rido Services
                          </Link>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })()}
            </div>
            );
          })()}

          {/* TAB 2: MY BOOKINGS (Sleek Mobile App Cards — Zero Broken Badges) */}
          {activeTab === 'bookings' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-2xs space-y-3.5">
              <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
                <div className="min-w-0">
                  <h3 className="font-heading font-extrabold text-base text-slate-900">Vehicle Rentals</h3>
                  <p className="text-xs text-slate-500 truncate">Your car rental bookings &amp; handover status.</p>
                </div>
                <Link
                  href="/cars"
                  className="h-9 px-3.5 bg-[#0B6B4F] hover:bg-[#08513C] text-white rounded-xl text-xs font-extrabold flex items-center justify-center transition shadow-2xs whitespace-nowrap shrink-0"
                >
                  + Book Car
                </Link>
              </div>

              {loadingBookings ? (
                <div className="space-y-3">
                  {[0, 1, 2].map((idx) => (
                    <div key={idx} className="p-3.5 rounded-2xl border border-slate-200 animate-pulse space-y-2.5">
                      <div className="flex items-center justify-between">
                        <div className="h-4 w-44 bg-slate-200 rounded" />
                        <div className="h-4 w-20 bg-slate-200 rounded" />
                      </div>
                      <div className="h-3 w-64 bg-slate-100 rounded" />
                      <div className="h-9 w-full bg-slate-50 rounded-xl" />
                    </div>
                  ))}
                </div>
              ) : bookings.length > 0 ? (
                <div className="space-y-3">
                  {bookings.map((b) => (
                    <div key={b.id} className="p-3.5 sm:p-4 rounded-2xl border border-slate-200/90 bg-slate-50/40 space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-mono text-[10px] font-extrabold text-[#0B6B4F] bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200 whitespace-nowrap">
                              {b.bookingRef}
                            </span>
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold whitespace-nowrap ${
                              b.withDriver ? 'bg-purple-100 text-purple-800' : 'bg-amber-100 text-amber-800'
                            }`}>
                              {b.withDriver ? 'With Captain' : 'Self-Drive'}
                            </span>
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold whitespace-nowrap ${
                              b.status === 'CONFIRMED' || b.status === 'ACTIVE' || b.status === 'COMPLETED'
                                ? 'bg-emerald-100 text-emerald-800'
                                : b.status === 'CANCELLED' || b.status === 'DECLINED'
                                ? 'bg-rose-100 text-rose-800'
                                : 'bg-slate-200/80 text-slate-700'
                            }`}>
                              {b.status}
                            </span>
                          </div>
                          <h4 className="font-heading font-extrabold text-sm text-slate-900 truncate mt-1.5">
                            {b.vehicleName}
                          </h4>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            <strong>{b.startDate}</strong> to <strong>{b.endDate}</strong> · {b.pickupArea}
                          </p>
                        </div>

                        <div className="text-right shrink-0">
                          <span className="text-[10px] font-bold text-slate-400 uppercase block">Estimate</span>
                          <span className="text-sm sm:text-base font-black text-slate-900 whitespace-nowrap">
                            PKR {formatPKR(b.totalAmount)}
                          </span>
                        </div>
                      </div>

                      {b.withDriver && b.assignedDriver ? (
                        <div className="p-2.5 bg-emerald-50/90 rounded-xl border border-emerald-200 flex items-center justify-between gap-2 text-xs">
                          <div className="min-w-0">
                            <span className="text-[10px] font-extrabold text-[#0B6B4F] uppercase block">
                              Assigned Captain · Reg {b.assignedVehicleReg}
                            </span>
                            <span className="font-bold text-slate-900 truncate block">
                              {b.assignedDriver.name} ({b.assignedDriver.phone})
                            </span>
                          </div>
                          <a
                            href={`https://wa.me/${b.assignedDriver.phone.replace(/[^0-9]/g, '')}?text=Hello%20${encodeURIComponent(b.assignedDriver.name)},%20regarding%20booking%20${b.bookingRef}`}
                            target="_blank"
                            rel="noreferrer"
                            className="h-8 px-3 bg-[#25D366] hover:bg-[#20bd5a] text-white rounded-lg font-bold text-[11px] flex items-center gap-1 whitespace-nowrap shrink-0"
                          >
                            <WhatsAppIcon className="w-3.5 h-3.5 fill-white shrink-0" />
                            <span>Captain</span>
                          </a>
                        </div>
                      ) : (
                        <div className="px-3 py-2 bg-amber-50/70 rounded-xl border border-amber-200/80 flex items-center justify-between gap-2 text-[11px] text-amber-950">
                          <span className="font-semibold truncate">
                            Key Handover · Bring original CNIC &amp; Driving Licence
                          </span>
                          {b.assignedVehicleReg && (
                            <span className="font-mono font-bold text-[10px] bg-white px-2 py-0.5 rounded border border-amber-200 whitespace-nowrap shrink-0">
                              {b.assignedVehicleReg}
                            </span>
                          )}
                        </div>
                      )}

                      <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-200/60 text-xs">
                        <span className="text-[11px] font-semibold text-slate-500">
                          Pay directly at handover
                        </span>

                        <div className="flex items-center gap-2">
                          {(b.status === 'PENDING' || b.status === 'CONFIRMED') && b.dbId && (
                            <button
                              type="button"
                              onClick={async () => {
                                if (!confirm(`Cancel booking ${b.bookingRef}?`)) return;
                                const res = await fetch(`/api/bookings/${encodeURIComponent(b.dbId)}`, {
                                  method: 'PATCH',
                                  credentials: 'include',
                                  headers: { 'Content-Type': 'application/json' },
                                  body: JSON.stringify({ bookingStatus: 'CANCELLED', cancellationReason: 'Cancelled by customer' }),
                                });
                                if (res.ok) {
                                  setBookings((prev) => prev.map((x) => (x.id === b.id ? { ...x, status: 'CANCELLED' } : x)));
                                }
                              }}
                              className="h-8 px-2.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-xl font-bold text-xs transition cursor-pointer whitespace-nowrap shrink-0"
                            >
                              Cancel
                            </button>
                          )}
                          {b.status === 'CONFIRMED' && (
                            <button
                              type="button"
                              onClick={() => setSelectedSmartCardModal(b)}
                              className="h-8 px-3 bg-slate-900 hover:bg-slate-800 text-white rounded-xl font-bold text-xs flex items-center gap-1.5 shadow-2xs transition cursor-pointer whitespace-nowrap shrink-0"
                            >
                              <FileText className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                              <span>View Documents</span>
                            </button>
                          )}
                          <a
                            href={`https://wa.me/${(b.listerPhone || '').replace(/[^0-9]/g, '')}?text=Hello%20regarding%20booking%20${b.bookingRef}`}
                            target="_blank"
                            rel="noreferrer"
                            className="h-8 px-3.5 bg-[#25D366] hover:bg-[#20bd5a] text-white rounded-xl font-bold text-xs flex items-center gap-1.5 shadow-2xs transition whitespace-nowrap shrink-0"
                          >
                            <WhatsAppIcon className="w-3.5 h-3.5 fill-white shrink-0" />
                            <span>WhatsApp</span>
                          </a>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="py-12 text-center flex flex-col items-center justify-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                    <Car className="w-6 h-6" />
                  </div>
                  <h4 className="font-heading font-black text-sm text-slate-900">No Rental Bookings Found</h4>
                  <p className="text-xs text-slate-500 max-w-sm leading-relaxed">
                    You haven&apos;t placed any vehicle rental bookings yet. Browse hundreds of verified cars available for self-drive or with a captain.
                  </p>
                  {intercityBookings.length + shuttleBookings.length + driverBookings.length + shiftingBookings.length > 0 && (
                    <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 max-w-md w-full space-y-2 text-left">
                      <p className="text-xs font-extrabold text-emerald-950">
                        ✅ You have active bookings in other categories:
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {intercityBookings.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setActiveTab('city_to_city')}
                            className="px-3 py-1.5 rounded-lg bg-[#0B6B4F] hover:bg-[#08513C] text-white text-xs font-extrabold cursor-pointer transition"
                          >
                            City to City Rides ({intercityBookings.length}) →
                          </button>
                        )}
                        {shuttleBookings.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setActiveTab('shuttles')}
                            className="px-3 py-1.5 rounded-lg bg-[#0B6B4F] hover:bg-[#08513C] text-white text-xs font-extrabold cursor-pointer transition"
                          >
                            Pick &amp; Drop ({shuttleBookings.length}) →
                          </button>
                        )}
                        {driverBookings.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setActiveTab('drivers')}
                            className="px-3 py-1.5 rounded-lg bg-[#0B6B4F] hover:bg-[#08513C] text-white text-xs font-extrabold cursor-pointer transition"
                          >
                            Hired Drivers ({driverBookings.length}) →
                          </button>
                        )}
                        {shiftingBookings.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setActiveTab('shifting')}
                            className="px-3 py-1.5 rounded-lg bg-[#0B6B4F] hover:bg-[#08513C] text-white text-xs font-extrabold cursor-pointer transition"
                          >
                            Home Shifting ({shiftingBookings.length}) →
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                  <Link
                    href="/cars"
                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition shadow-xs"
                  >
                    Browse Available Cars
                  </Link>
                </div>
              )}
            </div>
          )}

          {/* TAB 3A: CITY TO CITY RIDES (Single CTA — Zero Duplicate Buttons) */}
          {activeTab === 'city_to_city' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-2xs space-y-4">
              <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
                <div className="min-w-0">
                  <h3 className="font-heading font-extrabold text-base text-slate-900">City to City Rides</h3>
                  <p className="text-xs text-slate-500">Your intercity carpool &amp; private motorway bookings.</p>
                </div>
                {intercityBookings.length > 0 && (
                  <Link
                    href="/city-to-city"
                    className="h-9 px-3.5 bg-[#0B6B4F] hover:bg-[#08513C] text-white rounded-xl text-xs font-extrabold flex items-center justify-center whitespace-nowrap shrink-0"
                  >
                    + Find Route
                  </Link>
                )}
              </div>
              {intercityBookings.length > 0 ? (
                <div className="space-y-2.5">
                  {intercityBookings.map((ib) => (
                    <div key={ib.id} className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-2.5 text-xs">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-mono text-[10px] font-extrabold text-[#0B6B4F] bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                              {ib.bookingRef}
                            </span>
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              ib.status === 'CONFIRMED' || ib.status === 'ACTIVE' || ib.status === 'COMPLETED'
                                ? 'bg-emerald-100 text-emerald-800'
                                : ib.status === 'CANCELLED' || ib.status === 'DECLINED'
                                ? 'bg-rose-100 text-rose-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}>
                              {ib.status}
                            </span>
                          </div>
                          <strong className="text-slate-900 text-sm block truncate mt-1">{ib.vehicleName}</strong>
                          <p className="text-slate-500 mt-0.5 truncate">
                            {ib.startDate} · {ib.pickupArea}{ib.dropoffArea ? ` → ${ib.dropoffArea}` : ''}
                          </p>
                        </div>
                        <div className="text-right shrink-0">
                          <span className="text-[10px] font-bold text-slate-400 uppercase block">Fare</span>
                          <span className="text-sm font-black text-slate-900 whitespace-nowrap">PKR {formatPKR(ib.totalAmount)}</span>
                        </div>
                      </div>
                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200/70 flex-wrap">
                        <span className="text-[11px] text-slate-500 truncate">{ib.listerName}</span>
                        <div className="flex items-center gap-2">
                          {(ib.status === 'PENDING' || ib.status === 'CONFIRMED') && ib.dbId && (
                            <button
                              type="button"
                              onClick={() => void handleCancelBooking(ib.dbId, ib.bookingRef, 'city_to_city')}
                              className="h-8 px-2.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-xl font-bold text-xs transition cursor-pointer whitespace-nowrap"
                            >
                              Cancel
                            </button>
                          )}
                          {ib.listerPhone && (
                            <a
                              href={`tel:${ib.listerPhone.replace(/[^0-9+]/g, '')}`}
                              className="h-8 px-3 bg-white border border-slate-200 hover:bg-slate-50 text-slate-800 rounded-xl font-bold text-xs inline-flex items-center transition whitespace-nowrap"
                            >
                              Call
                            </a>
                          )}
                          <a
                            href={`https://wa.me/${(ib.listerPhone || '').replace(/[^0-9]/g, '')}?text=Hello%20regarding%20intercity%20booking%20${ib.bookingRef}`}
                            target="_blank"
                            rel="noreferrer"
                            className="h-8 px-3 bg-[#25D366] hover:bg-[#20bd5a] text-white rounded-xl font-bold text-xs inline-flex items-center gap-1.5 shadow-2xs transition whitespace-nowrap"
                          >
                            <WhatsAppIcon className="w-3.5 h-3.5 fill-white shrink-0" />
                            <span>WhatsApp</span>
                          </a>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="py-8 px-4 text-center bg-slate-50/70 rounded-2xl border border-slate-200/80 flex flex-col items-center gap-2.5">
                  <div className="w-11 h-11 rounded-2xl bg-emerald-50 text-[#0B6B4F] flex items-center justify-center">
                    <Navigation className="w-5 h-5" />
                  </div>
                  <h4 className="font-heading font-extrabold text-sm text-slate-900">No Intercity Trips Yet</h4>
                  <p className="text-xs text-slate-500 max-w-xs leading-relaxed">
                    Book per-seat carpool rides or private highway cars between cities across Pakistan.
                  </p>
                  <Link
                    href="/city-to-city"
                    className="mt-1 h-10 px-5 bg-[#0B6B4F] hover:bg-[#08513C] text-white rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 shadow-2xs"
                  >
                    <span>Browse City to City Routes</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              )}
            </div>
          )}

          {/* TAB 3B: PICK & DROP COMMUTER SHUTTLES (Single CTA — Zero Duplicate Buttons) */}
          {activeTab === 'shuttles' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-2xs space-y-4">
              <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
                <div className="min-w-0">
                  <h3 className="font-heading font-extrabold text-base text-slate-900">Pick &amp; Drop Shuttles</h3>
                  <p className="text-xs text-slate-500">Office, university &amp; school daily van passes.</p>
                </div>
                {shuttleBookings.length > 0 && (
                  <Link
                    href="/shuttles"
                    className="h-9 px-3.5 bg-[#0B6B4F] hover:bg-[#08513C] text-white rounded-xl text-xs font-extrabold flex items-center justify-center whitespace-nowrap shrink-0"
                  >
                    + Find Shuttle
                  </Link>
                )}
              </div>
              {shuttleBookings.length > 0 ? (
                <div className="space-y-2.5">
                  {shuttleBookings.map((sb) => (
                    <div key={sb.id} className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-2.5 text-xs">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-mono text-[10px] font-extrabold text-[#0B6B4F] bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                              {sb.bookingRef}
                            </span>
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              sb.status === 'CONFIRMED' || sb.status === 'ACTIVE' || sb.status === 'COMPLETED'
                                ? 'bg-emerald-100 text-emerald-800'
                                : sb.status === 'CANCELLED' || sb.status === 'DECLINED'
                                ? 'bg-rose-100 text-rose-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}>
                              {sb.status}
                            </span>
                          </div>
                          <strong className="text-slate-900 text-sm block truncate mt-1">{sb.vehicleName}</strong>
                          <p className="text-slate-500 mt-0.5 truncate">
                            Start: {sb.startDate} · Pickup: {sb.pickupArea}
                          </p>
                        </div>
                        <span className="text-sm font-black text-slate-900 whitespace-nowrap shrink-0">PKR {formatPKR(sb.totalAmount)}</span>
                      </div>
                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200/70 flex-wrap">
                        <span className="text-[11px] text-slate-500 truncate">{sb.listerName}</span>
                        <div className="flex items-center gap-2">
                          {(sb.status === 'PENDING' || sb.status === 'CONFIRMED') && sb.dbId && (
                            <button
                              type="button"
                              onClick={() => void handleCancelBooking(sb.dbId, sb.bookingRef, 'shuttles')}
                              className="h-8 px-2.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-xl font-bold text-xs transition cursor-pointer whitespace-nowrap"
                            >
                              Cancel
                            </button>
                          )}
                          {sb.listerPhone && (
                            <a
                              href={`tel:${sb.listerPhone.replace(/[^0-9+]/g, '')}`}
                              className="h-8 px-3 bg-white border border-slate-200 hover:bg-slate-50 text-slate-800 rounded-xl font-bold text-xs inline-flex items-center transition whitespace-nowrap"
                            >
                              Call
                            </a>
                          )}
                          <a
                            href={`https://wa.me/${(sb.listerPhone || '').replace(/[^0-9]/g, '')}?text=Hello%20regarding%20shuttle%20pass%20${sb.bookingRef}`}
                            target="_blank"
                            rel="noreferrer"
                            className="h-8 px-3 bg-[#25D366] hover:bg-[#20bd5a] text-white rounded-xl font-bold text-xs inline-flex items-center gap-1.5 shadow-2xs transition whitespace-nowrap"
                          >
                            <WhatsAppIcon className="w-3.5 h-3.5 fill-white shrink-0" />
                            <span>WhatsApp</span>
                          </a>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="py-8 px-4 text-center bg-slate-50/70 rounded-2xl border border-slate-200/80 flex flex-col items-center gap-2.5">
                  <div className="w-11 h-11 rounded-2xl bg-emerald-50 text-[#0B6B4F] flex items-center justify-center">
                    <Bus className="w-5 h-5" />
                  </div>
                  <h4 className="font-heading font-extrabold text-sm text-slate-900">No Active Shuttle Passes</h4>
                  <p className="text-xs text-slate-500 max-w-xs leading-relaxed">
                    Reserve a seat on daily office, university, or school commuter routes in your city.
                  </p>
                  <Link
                    href="/shuttles"
                    className="mt-1 h-10 px-5 bg-[#0B6B4F] hover:bg-[#08513C] text-white rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 shadow-2xs"
                  >
                    <span>Browse Pick &amp; Drop Routes</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              )}
            </div>
          )}

          {/* TAB 4: MY HIRED DRIVERS (Single CTA — Zero Duplicate Buttons) */}
          {activeTab === 'drivers' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-2xs space-y-4">
              <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
                <div className="min-w-0">
                  <h3 className="font-heading font-extrabold text-base text-slate-900">Hired Captains</h3>
                  <p className="text-xs text-slate-500">Independent drivers hired for your own vehicle.</p>
                </div>
                {driverBookings.length > 0 && (
                  <Link
                    href="/drivers"
                    className="h-9 px-3.5 bg-[#0B6B4F] hover:bg-[#08513C] text-white rounded-xl text-xs font-extrabold flex items-center justify-center whitespace-nowrap shrink-0"
                  >
                    + Hire Driver
                  </Link>
                )}
              </div>

              {driverBookings.length === 0 ? (
                <div className="py-8 px-4 text-center bg-slate-50/70 rounded-2xl border border-slate-200/80 flex flex-col items-center gap-2.5">
                  <div className="w-11 h-11 rounded-2xl bg-emerald-50 text-[#0B6B4F] flex items-center justify-center">
                    <User className="w-5 h-5" />
                  </div>
                  <h4 className="font-heading font-extrabold text-sm text-slate-900">No Captain Bookings Yet</h4>
                  <p className="text-xs text-slate-500 max-w-xs leading-relaxed">
                    Hire an experienced driver for city duty, monthly commute, or outstation family travel.
                  </p>
                  <Link
                    href="/drivers"
                    className="mt-1 h-10 px-5 bg-[#0B6B4F] hover:bg-[#08513C] text-white rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 shadow-2xs"
                  >
                    <span>Find a Driver</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              ) : (
                <div className="space-y-4">
                  {driverBookings.map((b: any) => {
                    const isConfirmed = b.status === 'CONFIRMED';
                    const isCancelled = String(b.rawStatus || b.status || '').toUpperCase() === 'CANCELLED';
                    return (
                      <div
                        key={b.id}
                        className={`p-4 rounded-2xl border transition-all ${
                          isConfirmed
                            ? 'border-emerald-200 bg-white shadow-xs'
                            : isCancelled
                            ? 'border-rose-200 bg-rose-50/20'
                            : 'border-amber-200 bg-amber-50/20'
                        }`}
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-mono text-xs font-bold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                                {b.bookingRef}
                              </span>
                              <h4 className="font-bold text-sm text-slate-900">{b.driverName}</h4>
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                  isConfirmed
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : isCancelled
                                    ? 'bg-rose-100 text-rose-800'
                                    : 'bg-amber-100 text-amber-800'
                                }`}
                              >
                                {isConfirmed
                                  ? '✓ Booking Confirmed by Driver'
                                  : isCancelled
                                  ? 'Cancelled'
                                  : '⏳ Awaiting Driver Confirmation'}
                              </span>
                            </div>
                            <p className="text-xs text-slate-500 mt-1">
                              Pickup: <strong>{b.startDate}</strong> ({b.days} days) · {b.dutyType} · {b.destination}
                            </p>
                          </div>

                          <div className="text-left sm:text-right">
                            <span className="text-[10px] uppercase font-bold text-slate-400 block">Total Fare</span>
                            <span className="text-sm font-extrabold text-[#101828]">
                              PKR {formatPKR(b.totalFare)}
                            </span>
                          </div>
                        </div>

                        {/* Driver Verified Credential Card */}
                        <div className="mt-3 p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                          <div className="flex items-center justify-between flex-wrap gap-1">
                            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                              <ShieldCheck className="w-4 h-4 text-[#0B6B4F]" />
                              <span>Driver Credentials on File</span>
                            </div>
                            {isConfirmed ? (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-100 text-emerald-800">
                                ✓ Full ID Details Unlocked
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">
                                🔒 Masked (Unlocks on Confirmation)
                              </span>
                            )}
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                            {/* CNIC */}
                            <div className="p-2.5 rounded-lg bg-white border border-slate-200 flex items-center justify-between">
                              <div>
                                <span className="text-[10px] font-bold uppercase text-slate-400 block">
                                  CNIC Number (13 Digits)
                                </span>
                                <span className="font-mono text-xs font-extrabold text-slate-900">
                                  {isConfirmed ? b.driverCnic : maskPakistaniCnic(b.driverCnic)}
                                </span>
                              </div>
                              <span className="text-[10px] font-semibold text-slate-500">
                                {isConfirmed ? 'Verified Match' : 'Masked Pattern'}
                              </span>
                            </div>

                            {/* Driving Licence */}
                            <div className="p-2.5 rounded-lg bg-white border border-slate-200 flex items-center justify-between">
                              <div>
                                <span className="text-[10px] font-bold uppercase text-slate-400 block">
                                  Driving Licence Number
                                </span>
                                <span className="font-mono text-xs font-extrabold text-slate-900">
                                  {isConfirmed ? b.driverLicense : maskPakistaniLicense(b.driverLicense)}
                                </span>
                              </div>
                              <span className="text-[10px] font-semibold text-slate-500">
                                {isConfirmed ? 'Verified Active' : 'Masked Pattern'}
                              </span>
                            </div>
                          </div>

                          {!isConfirmed && (
                            <p className="text-[11px] text-amber-800 bg-amber-50 p-2 rounded-lg leading-relaxed">
                              ℹ️ <strong>Privacy Protection:</strong> Driver ID and licence are on file. The complete unmasked numbers ({b.driverCnic.slice(0, 5)}-... & {b.driverLicense.slice(0, 4)}...) will be disclosed to you automatically once the driver reviews and confirms your booking request from their dashboard.
                            </p>
                          )}
                        </div>

                        {/* Action buttons */}
                        <div className="flex items-center justify-between gap-2 pt-3 flex-wrap">
                          <div className="flex items-center gap-2">
                            {!isCancelled && (b.rawStatus === 'PENDING' || b.rawStatus === 'CONFIRMED' || !b.rawStatus) && (b.dbId || b.id) && (
                              <button
                                type="button"
                                onClick={() => void handleCancelBooking(b.dbId || b.id, b.bookingRef, 'drivers')}
                                className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-xl text-xs font-bold transition cursor-pointer"
                              >
                                Cancel
                              </button>
                            )}
                            <a
                              href={`https://wa.me/${(b.driverPhone || '').replace(/[^0-9]/g, '')}?text=Assalam-o-Alaikum%20${encodeURIComponent(b.driverName)},%20regarding%20booking%20ref%20${b.bookingRef}`}
                              target="_blank"
                              rel="noreferrer"
                              className="px-3.5 py-1.5 bg-[#25D366] hover:bg-[#20bd5a] text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-2xs transition whitespace-nowrap shrink-0"
                            >
                              <WhatsAppIcon className="w-3.5 h-3.5 fill-white shrink-0" />
                              <span>WhatsApp</span>
                            </a>
                            {b.driverPhone && (
                              <a
                                href={`tel:${b.driverPhone}`}
                                className="px-3 py-1.5 bg-white border border-slate-200 hover:bg-slate-50 text-slate-800 rounded-xl text-xs font-bold transition"
                              >
                                Call
                              </a>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 5: HOME SHIFTING QUOTES (Single CTA — Zero Duplicate Buttons) */}
          {activeTab === 'shifting' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-2xs space-y-4">
              <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
                <div className="min-w-0">
                  <h3 className="font-heading font-extrabold text-base text-slate-900">Movers &amp; Shifting</h3>
                  <p className="text-xs text-slate-500">Home &amp; office shifting trucks and moving requests.</p>
                </div>
                {shiftingBookings.length > 0 && (
                  <Link
                    href="/movers"
                    className="h-9 px-3.5 bg-[#0B6B4F] hover:bg-[#08513C] text-white rounded-xl text-xs font-extrabold flex items-center justify-center whitespace-nowrap shrink-0"
                  >
                    + New Move
                  </Link>
                )}
              </div>

              {shiftingBookings.length > 0 ? (
                <div className="space-y-2.5">
                  {shiftingBookings.map((mb) => (
                    <div key={mb.id} className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-2.5 text-xs">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-mono text-[10px] font-extrabold text-[#0B6B4F] bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                              {mb.bookingRef}
                            </span>
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              mb.status === 'CONFIRMED' || mb.status === 'ACTIVE' || mb.status === 'COMPLETED'
                                ? 'bg-emerald-100 text-emerald-800'
                                : mb.status === 'CANCELLED' || mb.status === 'DECLINED'
                                ? 'bg-rose-100 text-rose-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}>
                              {mb.status}
                            </span>
                          </div>
                          <strong className="text-slate-900 text-sm block truncate mt-1">{mb.vehicleName}</strong>
                          <p className="text-slate-500 mt-0.5 truncate">
                            Move Date: {mb.startDate} · Pickup: {mb.pickupArea}
                          </p>
                        </div>
                        <span className="text-sm font-black text-slate-900 whitespace-nowrap shrink-0">PKR {formatPKR(mb.totalAmount)}</span>
                      </div>
                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200/70 flex-wrap">
                        <span className="text-[11px] text-slate-500 truncate">{mb.listerName}</span>
                        <div className="flex items-center gap-2">
                          {(mb.status === 'PENDING' || mb.status === 'CONFIRMED') && mb.dbId && (
                            <button
                              type="button"
                              onClick={() => void handleCancelBooking(mb.dbId, mb.bookingRef, 'shifting')}
                              className="h-8 px-2.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-xl font-bold text-xs transition cursor-pointer whitespace-nowrap"
                            >
                              Cancel
                            </button>
                          )}
                          {mb.listerPhone && (
                            <a
                              href={`tel:${mb.listerPhone.replace(/[^0-9+]/g, '')}`}
                              className="h-8 px-3 bg-white border border-slate-200 hover:bg-slate-50 text-slate-800 rounded-xl font-bold text-xs inline-flex items-center transition whitespace-nowrap"
                            >
                              Call
                            </a>
                          )}
                          <a
                            href={`https://wa.me/${(mb.listerPhone || '').replace(/[^0-9]/g, '')}?text=Hello%20regarding%20moving%20booking%20${mb.bookingRef}`}
                            target="_blank"
                            rel="noreferrer"
                            className="h-8 px-3 bg-[#25D366] hover:bg-[#20bd5a] text-white rounded-xl font-bold text-xs inline-flex items-center gap-1.5 shadow-2xs transition whitespace-nowrap"
                          >
                            <WhatsAppIcon className="w-3.5 h-3.5 fill-white shrink-0" />
                            <span>WhatsApp</span>
                          </a>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="py-8 px-4 text-center bg-slate-50/70 rounded-2xl border border-slate-200/80 flex flex-col items-center gap-2.5">
                  <div className="w-11 h-11 rounded-2xl bg-emerald-50 text-[#0B6B4F] flex items-center justify-center">
                    <Truck className="w-5 h-5" />
                  </div>
                  <h4 className="font-heading font-extrabold text-sm text-slate-900">No Moving Requests Yet</h4>
                  <p className="text-xs text-slate-500 max-w-xs leading-relaxed">
                    Book Suzuki Ravi, Shehzore, or Mazda shifting trucks with loading helpers.
                  </p>
                  <Link
                    href="/movers"
                    className="mt-1 h-10 px-5 bg-[#0B6B4F] hover:bg-[#08513C] text-white rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 shadow-2xs"
                  >
                    <span>Browse Cargo Movers</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              )}
            </div>
          )}

          {/* TAB 6: SAVED ITEMS (Only Real Listing Photos — Zero Repeated Stock Photos) */}
          {activeTab === 'wishlist' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-2xs space-y-3.5">
              <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
                <div>
                  <h3 className="font-heading font-extrabold text-base text-slate-900">Saved Listings</h3>
                  <p className="text-xs text-slate-500">Cars, drivers, shuttles &amp; routes saved to your account.</p>
                </div>
                <Link
                  href="/saved"
                  className="text-xs font-bold text-[#0B6B4F] hover:underline whitespace-nowrap"
                >
                  Open Saved →
                </Link>
              </div>
              {wishlist.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {wishlist.map((item) => (
                    <div key={item.id} className="p-3 bg-slate-50/80 rounded-2xl border border-slate-200/80 flex items-center gap-3">
                      <Link
                        href={item.href || `/listing/${item.id}`}
                        className="w-20 h-16 rounded-xl overflow-hidden bg-[#E9F3EE] border border-slate-200/70 flex items-center justify-center shrink-0"
                      >
                        {item.img ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={item.img} alt={item.title} className="w-full h-full object-cover" loading="lazy" />
                        ) : item.category?.includes('driver') ? (
                          <User className="w-6 h-6 text-[#0B6B4F]" />
                        ) : item.category?.includes('shuttle') ? (
                          <Bus className="w-6 h-6 text-[#0B6B4F]" />
                        ) : item.category?.includes('mover') ? (
                          <Truck className="w-6 h-6 text-[#0B6B4F]" />
                        ) : item.category?.includes('ride') ? (
                          <Navigation className="w-6 h-6 text-[#0B6B4F]" />
                        ) : (
                          <Car className="w-6 h-6 text-[#0B6B4F]" />
                        )}
                      </Link>

                      <div className="min-w-0 flex-1">
                        <Link
                          href={item.href || `/listing/${item.id}`}
                          className="font-heading font-extrabold text-xs sm:text-sm text-slate-900 hover:text-[#0B6B4F] truncate block"
                        >
                          {item.title}
                        </Link>
                        <p className="text-[11px] text-slate-500 truncate">
                          {item.city}{item.specs ? ` · ${item.specs}` : ''}
                        </p>
                        <div className="flex items-center justify-between gap-2 mt-1">
                          <span className="text-xs font-black text-[#0B6B4F] truncate">
                            {item.priceLabel || (item.dailyRate ? `PKR ${formatPKR(item.dailyRate)} / day` : 'View Listing')}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setWishlist((prev) => prev.filter((w) => w.id !== item.id));
                              removeWishlistItem(String(item.id));
                            }}
                            className="text-[11px] font-bold text-rose-600 hover:underline cursor-pointer shrink-0"
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="py-10 text-center flex flex-col items-center justify-center gap-2.5">
                  <div className="w-11 h-11 rounded-2xl bg-rose-50 text-rose-500 flex items-center justify-center">
                    <Heart className="w-5 h-5" />
                  </div>
                  <h4 className="font-heading font-extrabold text-sm text-slate-900">Nothing Saved Yet</h4>
                  <p className="text-xs text-slate-500 max-w-xs leading-relaxed">
                    Tap the heart icon on any vehicle, driver, or route to save it here.
                  </p>
                  <Link
                    href="/cars"
                    className="mt-1 h-9 px-4 bg-[#0B6B4F] hover:bg-[#08513C] text-white rounded-xl text-xs font-extrabold inline-flex items-center"
                  >
                    Explore Marketplace
                  </Link>
                </div>
              )}
            </div>
          )}

          {/* TAB 7: RECENTLY CONTACTED HOSTS (Clear Human Labels & Clickable Cards) */}
          {activeTab === 'leads' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-2xs space-y-3.5">
              <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
                <div>
                  <h3 className="font-heading font-extrabold text-base text-slate-900">Recently Contacted</h3>
                  <p className="text-xs text-slate-500">Vehicles, captains &amp; hosts you contacted via WhatsApp, Call, or Chat.</p>
                </div>
                <Link
                  href="/inbox"
                  className="h-8 px-3 rounded-xl bg-[#E9F3EE] text-[#0B6B4F] text-xs font-extrabold inline-flex items-center gap-1 shrink-0"
                >
                  <span>Open Chats</span>
                </Link>
              </div>

              {leadsHistory.length > 0 ? (
                <div className="space-y-2.5">
                  {leadsHistory.map((l) => {
                    const act = String(l.actionType || 'WHATSAPP').toUpperCase();
                    const actionBadge =
                      act.includes('WHATSAPP')
                        ? { text: 'WhatsApp', cls: 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200' }
                        : act.includes('CALL')
                        ? { text: 'Phone Call', cls: 'bg-sky-50 text-sky-800 ring-1 ring-sky-200' }
                        : act.includes('CHAT')
                        ? { text: 'In-App Chat', cls: 'bg-indigo-50 text-indigo-800 ring-1 ring-indigo-200' }
                        : { text: 'Booking Inquiry', cls: 'bg-amber-50 text-amber-800 ring-1 ring-amber-200' };
                    const targetHref = l.listingId
                      ? l.category?.includes('driver')
                        ? `/drivers/${l.listingId}`
                        : l.category?.includes('shuttle')
                        ? `/shuttles/${l.listingId}`
                        : l.category?.includes('mover')
                        ? `/movers/${l.listingId}`
                        : l.category?.includes('city') || l.category?.includes('ride')
                        ? `/city-to-city/${l.listingId}`
                        : `/listing/${l.listingId}`
                      : '/inbox';

                    return (
                      <Link
                        key={l.id}
                        href={targetHref}
                        className="p-3.5 bg-slate-50/80 hover:bg-slate-50 rounded-2xl border border-slate-200/80 flex items-center justify-between gap-3 transition"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-10 h-10 rounded-xl bg-[#E9F3EE] text-[#0B6B4F] flex items-center justify-center shrink-0">
                            <Car className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <h4 className="font-heading font-extrabold text-xs sm:text-sm text-slate-900 truncate">
                              {l.vehicleTitle}
                            </h4>
                            <span className="text-[11px] text-slate-500 truncate block mt-0.5">
                              {l.city} · {l.providerName}
                              {l.createdAt
                                ? ` · ${new Date(l.createdAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })}`
                                : ''}
                            </span>
                          </div>
                        </div>
                        <span className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold whitespace-nowrap shrink-0 ${actionBadge.cls}`}>
                          {actionBadge.text}
                        </span>
                      </Link>
                    );
                  })}
                </div>
              ) : (
                <div className="py-10 text-center flex flex-col items-center justify-center gap-2">
                  <div className="w-11 h-11 rounded-2xl bg-emerald-50 text-[#0B6B4F] flex items-center justify-center">
                    <MessageCircle className="w-5 h-5" />
                  </div>
                  <h4 className="font-heading font-extrabold text-sm text-slate-900">No Contacts Yet</h4>
                  <p className="text-xs text-slate-500 max-w-xs leading-relaxed">
                    Whenever you message or call a host or captain, they appear here so you can easily find them again.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* TAB 8: HELP & SUPPORT TICKETS (Live Neon DB Synced to Super Admin & Agents) */}
          {activeTab === 'complaints' && (
            <SupportTicketsHub
              audience="CUSTOMER"
              bookingRefs={[
                ...bookings.map((b) => ({ ref: b.bookingRef, title: `Car Rental: ${b.vehicleName}` })),
                ...intercityBookings.map((b) => ({ ref: b.bookingRef, title: `City to City: ${b.vehicleName}` })),
                ...shuttleBookings.map((b) => ({ ref: b.bookingRef, title: `Pick & Drop: ${b.vehicleName}` })),
                ...driverBookings.map((b) => ({ ref: b.bookingRef, title: `Hire Driver: ${b.driverName}` })),
                ...shiftingBookings.map((b) => ({ ref: b.bookingRef, title: `Movers: ${b.vehicleName}` })),
              ]}
              onTicketsChanged={(rows) => setDbCustomerTickets(rows)}
            />
          )}

          {/* TAB 9: PROFILE & DOCUMENTS (Flat Native App Layout — Zero Box-inside-Box Clutter) */}
          {activeTab === 'profile' && (
            <div className="space-y-3.5">
              {/* Card 1: Personal Profile Summary */}
              <div className="bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 shadow-2xs space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-11 h-11 rounded-2xl bg-[#0B6B4F] text-white font-heading font-extrabold text-base flex items-center justify-center shrink-0">
                      {(customerName || 'M').slice(0, 1).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-heading font-extrabold text-sm sm:text-base text-slate-900 truncate">
                        {customerName}
                      </h3>
                      <p className="text-xs text-slate-500 truncate">
                        {customerPhone || customerEmail || 'Member Account'} · {customerCity || 'Pakistan'}
                      </p>
                    </div>
                  </div>
                  <Link
                    href="/settings"
                    className="h-8 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold inline-flex items-center whitespace-nowrap shrink-0"
                  >
                    Edit Profile
                  </Link>
                </div>
              </div>

              {/* Card 2: Driving Licence & ID Vault */}
              <div className="bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 shadow-2xs space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h4 className="font-heading font-extrabold text-sm text-slate-900">
                      Driving Licence &amp; Identity
                    </h4>
                    <p className="text-xs text-slate-500">
                      Used only when you book a self-drive vehicle.
                    </p>
                  </div>
                  {(customerCnic || customerLicense) && (
                    <button
                      type="button"
                      onClick={() => setShowFullCnic(!showFullCnic)}
                      className="text-xs font-bold text-[#0B6B4F] hover:underline whitespace-nowrap cursor-pointer"
                    >
                      {showFullCnic ? 'Hide Numbers' : 'Show Numbers'}
                    </button>
                  )}
                </div>

                {licenseUploadNotice && (
                  <div className="p-2.5 rounded-xl bg-emerald-50 text-emerald-800 text-xs font-bold">
                    {licenseUploadNotice}
                  </div>
                )}

                {!licenseDocPreview ? (
                  <label className="flex items-center justify-between gap-3 p-3.5 border border-dashed border-emerald-300 hover:border-[#0B6B4F] rounded-2xl bg-emerald-50/40 cursor-pointer transition">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-white text-[#0B6B4F] ring-1 ring-emerald-200 flex items-center justify-center shrink-0">
                        <Upload className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <span className="font-heading font-extrabold text-xs text-slate-900 block">
                          Upload Driving Licence
                        </span>
                        <span className="text-[11px] text-slate-500 block truncate">
                          Photo or PDF scan for self-drive rentals
                        </span>
                      </div>
                    </div>
                    <span className="px-3 py-1.5 rounded-xl bg-[#0B6B4F] text-white text-[11px] font-extrabold shrink-0">
                      Upload
                    </span>
                    <input
                      type="file"
                      accept="image/*,.pdf"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleCustomerLicenseUpload(f);
                      }}
                    />
                  </label>
                ) : licenseScanning ? (
                  <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex items-center gap-3">
                    <div className="w-5 h-5 border-2 border-[#0B6B4F] border-t-transparent rounded-full animate-spin shrink-0" />
                    <span className="text-xs font-bold text-slate-700">Uploading Driving Licence...</span>
                  </div>
                ) : (
                  <div className="p-3 rounded-2xl bg-emerald-50/50 border border-emerald-200/80 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={licenseDocPreview}
                        alt="Driving Licence"
                        className="w-14 h-10 object-cover rounded-lg border border-emerald-200 shrink-0"
                      />
                      <div className="min-w-0">
                        <span className="font-bold text-xs text-slate-900 truncate block">
                          {licenseFileName || 'Driving Licence Uploaded'}
                        </span>
                        <span className="text-[11px] text-emerald-700 font-semibold flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          <span>On file for self-drive verification</span>
                        </span>
                      </div>
                    </div>
                    <label className="px-2.5 py-1.5 rounded-xl bg-white ring-1 ring-slate-200 text-[11px] font-bold text-slate-700 cursor-pointer shrink-0">
                      <span>Replace</span>
                      <input
                        type="file"
                        accept="image/*,.pdf"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) handleCustomerLicenseUpload(f);
                        }}
                      />
                    </label>
                  </div>
                )}

                {kycSaveNotice && (
                  <div className={`p-2.5 rounded-xl text-xs font-bold ${kycSaveNotice.tone === 'ok' ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-rose-50 text-rose-800 border border-rose-200'}`}>
                    {kycSaveNotice.text}
                  </div>
                )}

                <form onSubmit={handleSaveCustomerKycNumbers} className="space-y-3 pt-1">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/70 space-y-1.5">
                      <label className="text-[10px] text-slate-500 font-bold uppercase block">
                        National ID / CNIC Number
                      </label>
                      <input
                        type={showFullCnic ? 'text' : 'text'}
                        value={customerCnic}
                        onChange={(e) => setCustomerCnic(e.target.value)}
                        placeholder="35202-1234567-1"
                        className="w-full h-9 px-2.5 rounded-lg bg-white border border-slate-300 font-mono font-bold text-slate-900 text-xs outline-none focus:border-[#0B6B4F]"
                      />
                      {customerCnic && !showFullCnic && (
                        <span className="text-[10px] text-slate-500 font-mono block">
                          Masked preview: {maskCnic(customerCnic)}
                        </span>
                      )}
                    </div>
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/70 space-y-1.5">
                      <label className="text-[10px] text-slate-500 font-bold uppercase block">
                        Driving Licence Number
                      </label>
                      <input
                        type="text"
                        value={customerLicense}
                        onChange={(e) => setCustomerLicense(e.target.value)}
                        placeholder="e.g. LHR-2024-88219"
                        className="w-full h-9 px-2.5 rounded-lg bg-white border border-slate-300 font-mono font-bold text-slate-900 text-xs outline-none focus:border-[#0B6B4F]"
                      />
                      {customerLicense && !showFullCnic && (
                        <span className="text-[10px] text-slate-500 font-mono block">
                          Masked preview: {maskLicense(customerLicense)}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={savingKycNumbers}
                      className="h-9 px-4 rounded-xl bg-[#0B6B4F] hover:bg-[#08513C] text-white text-xs font-extrabold transition cursor-pointer disabled:opacity-50"
                    >
                      {savingKycNumbers ? 'Saving...' : 'Save CNIC & Licence Numbers'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* TAB 10: SECURITY */}
          {activeTab === 'security' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h3 className="font-extrabold text-base text-slate-900">Security &amp; Account Settings</h3>
                  <p className="text-xs text-slate-500">Manage password, session access, and privacy controls.</p>
                </div>
                <Link
                  href="/settings"
                  className="px-3.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold self-start sm:self-auto"
                >
                  Full Account Settings →
                </Link>
              </div>

              {pwMessage && (
                <div className={`p-3 rounded-xl border text-xs font-bold ${pwMessage.tone === 'ok' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-rose-50 border-rose-200 text-rose-800'}`}>
                  {pwMessage.text}
                </div>
              )}

              <div className="space-y-3 text-xs">
                <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <span className="font-bold text-slate-800 block">Change Account Password</span>
                      <span className="text-[11px] text-slate-500">Use 8+ characters with at least one letter and one number</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowChangePwForm((v) => !v)}
                      className="px-3 py-1.5 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg font-bold text-slate-700 cursor-pointer"
                    >
                      {showChangePwForm ? 'Cancel' : 'Update Password'}
                    </button>
                  </div>

                  {showChangePwForm && (
                    <form onSubmit={handleCustomerPasswordUpdate} className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2 border-t border-slate-200">
                      <input
                        type="password"
                        required
                        placeholder="Current password"
                        value={pwCurrent}
                        onChange={(e) => setPwCurrent(e.target.value)}
                        className="h-10 px-3 rounded-xl bg-white border border-slate-300 text-slate-900 text-xs outline-none focus:border-emerald-600"
                      />
                      <input
                        type="password"
                        required
                        minLength={8}
                        placeholder="New password (8+ chars)"
                        value={pwNext}
                        onChange={(e) => setPwNext(e.target.value)}
                        className="h-10 px-3 rounded-xl bg-white border border-slate-300 text-slate-900 text-xs outline-none focus:border-emerald-600"
                      />
                      <div className="flex gap-2">
                        <input
                          type="password"
                          required
                          minLength={8}
                          placeholder="Confirm new"
                          value={pwConfirm}
                          onChange={(e) => setPwConfirm(e.target.value)}
                          className="flex-1 h-10 px-3 rounded-xl bg-white border border-slate-300 text-slate-900 text-xs outline-none focus:border-emerald-600"
                        />
                        <button
                          type="submit"
                          disabled={pwSaving}
                          className="px-4 h-10 rounded-xl bg-[#0B6B4F] hover:bg-[#08513C] text-white font-bold text-xs cursor-pointer disabled:opacity-50 shrink-0"
                        >
                          {pwSaving ? 'Saving...' : 'Save'}
                        </button>
                      </div>
                    </form>
                  )}
                </div>

                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between">
                  <div>
                    <span className="font-bold text-slate-800 block">Active Authenticated Session</span>
                    <span className="text-[11px] text-slate-500">{customerPhone || customerEmail || 'Verified Rido Account'} · {customerCity || 'Pakistan'}</span>
                  </div>
                  <span className="text-[10px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                    Current Session
                  </span>
                </div>
              </div>
            </div>
          )}

          <InAppUserGuide role="CUSTOMER" />
        </main>
      </div>

      {/* MUTUAL CREDENTIALS VAULT: REAL NEON DB BOOKING & HOST HANDOVER CREDENTIALS */}
      {selectedSmartCardModal && (() => {
        const dynamicSmartCardUrl = selectedSmartCardModal.smartCardUrl || null;
        const dynamicRegNumber =
          selectedSmartCardModal.assignedVehicleReg || 'Assigned at Handover';
        const dynamicNtnUrl = selectedSmartCardModal.ntnUrl || null;
        const dynamicNtnNumber = selectedSmartCardModal.ntnNumber || null;
        const dynamicBusinessName =
          selectedSmartCardModal.listerName || 'Registered Fleet Host';
        const dynamicPhone =
          selectedSmartCardModal.listerPhone || 'Direct Host Contact';
        const dynamicBookingRef =
          selectedSmartCardModal.bookingRef || selectedSmartCardModal.id || '';
        const dynamicPickupDate =
          selectedSmartCardModal.pickupDate || selectedSmartCardModal.startDate || '';
        const dynamicReturnDate =
          selectedSmartCardModal.returnDate || selectedSmartCardModal.endDate || '';
        const dynamicAssignedDriver = selectedSmartCardModal.assignedDriver || null;

        return (
          <div
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/65 backdrop-blur-xs p-0 sm:p-4"
            onClick={() => setSelectedSmartCardModal(null)}
          >
            <div
              className="rido-app-sheet bg-white rounded-t-3xl sm:rounded-3xl sm:max-w-lg w-full p-6 space-y-4 shadow-2xl border border-slate-100 max-h-[90dvh] overflow-y-auto rido-scroll-emerald"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="w-10 h-1.5 rounded-full bg-slate-200 mx-auto -mt-2 mb-2 sm:hidden" />
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold">
                    <FileText className="w-5 h-5 text-emerald-700" />
                  </div>
                  <div>
                    <h3 className="font-extrabold text-sm text-slate-900">
                      Vehicle Documents & Host Credentials
                    </h3>
                    <span className="text-[10px] text-emerald-700 font-bold block">
                      ✓ Authentic Verified Records · Ready for Inspection
                    </span>
                  </div>
                </div>
                <button
                  onClick={() => setSelectedSmartCardModal(null)}
                  className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center cursor-pointer transition"
                  aria-label="Close"
                >
                  ✕
                </button>
              </div>

              {/* Excise Registration Smart Card Section */}
              <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-extrabold text-xs text-slate-900 flex items-center gap-1.5">
                    <Car className="w-4 h-4 text-emerald-600" />
                    <span>Excise & Taxation Vehicle Smart Card</span>
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                    Govt Verified
                  </span>
                </div>

                {dynamicSmartCardUrl ? (
                  <div className="relative rounded-2xl overflow-hidden border border-slate-200 bg-slate-900">
                    <img
                      src={dynamicSmartCardUrl}
                      alt="Excise Vehicle Smart Card"
                      className="w-full h-48 object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent flex items-end p-3 justify-between">
                      <div>
                        <span className="text-[10px] text-emerald-300 font-bold uppercase block">Official Smart Card Scan</span>
                        <span className="text-white text-xs font-mono font-bold">{dynamicRegNumber}</span>
                      </div>
                      <a
                        href={dynamicSmartCardUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="px-2.5 py-1 bg-white/90 hover:bg-white text-slate-900 rounded-lg text-[11px] font-bold shadow transition flex items-center gap-1"
                      >
                        <ExternalLink className="w-3 h-3" />
                        <span>View Full Document</span>
                      </a>
                    </div>
                  </div>
                ) : (
                  <div className="p-4 bg-gradient-to-tr from-slate-900 to-slate-800 text-white rounded-2xl shadow-inner space-y-2.5 text-xs">
                    <div className="flex items-center justify-between border-b border-slate-700 pb-1.5 text-[10px] font-mono">
                      <span className="text-emerald-400 font-bold">EXCISE & TAXATION DEPARTMENT</span>
                      <span className="text-slate-400">SMART CARD REGISTRATION</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="text-[9px] text-slate-400 block uppercase">Registration Mark</span>
                        <span className="text-base font-black tracking-widest text-white font-mono">
                          {dynamicRegNumber}
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="text-[9px] text-slate-400 block uppercase">Excise Status</span>
                        <span className="text-[11px] font-bold text-emerald-400">Verified & Active</span>
                      </div>
                    </div>
                    <p className="text-[10px] text-slate-300 leading-relaxed border-t border-slate-700/60 pt-2 font-sans">
                      Physical Original Document: The original official excise smart card will be verified and physically inspected in person during vehicle handover.
                    </p>
                  </div>
                )}
              </div>

              {/* Fleet Host FBR NTN & Business Credentials */}
              <div className="p-3.5 bg-emerald-50/70 rounded-2xl border border-emerald-200 space-y-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-extrabold text-emerald-950 flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-emerald-700" />
                    <span>Host FBR & Business Credentials</span>
                  </span>
                  <span className="text-[10px] font-bold bg-white text-emerald-900 px-2 py-0.5 rounded-full border border-emerald-300">
                    ATL Active Taxpayer
                  </span>
                </div>

                {dynamicNtnUrl && (
                  <div className="relative rounded-xl overflow-hidden border border-emerald-300 bg-white p-2 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <FileText className="w-4 h-4 text-emerald-700" />
                      <span className="text-xs font-bold text-slate-800">FBR NTN Certificate Scan</span>
                    </div>
                    <a
                      href={dynamicNtnUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs font-bold text-emerald-700 hover:text-emerald-800 flex items-center gap-1"
                    >
                      <ExternalLink className="w-3 h-3" />
                      <span>View NTN Certificate</span>
                    </a>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2 text-[11px] pt-1">
                  <div>
                    <span className="text-slate-500 block text-[10px]">Booking Reference:</span>
                    <span className="font-mono font-bold text-slate-900">{dynamicBookingRef}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[10px]">Rental Dates:</span>
                    <span className="font-bold text-slate-900">{dynamicPickupDate} → {dynamicReturnDate}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[10px]">Business / Host Name:</span>
                    <strong className="text-slate-900">{dynamicBusinessName}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[10px]">Direct Verified Contact:</span>
                    <span className="font-mono font-bold text-emerald-800">{dynamicPhone}</span>
                  </div>
                  {dynamicAssignedDriver && (
                    <div className="col-span-2">
                      <span className="text-slate-500 block text-[10px]">Assigned Captain:</span>
                      <span className="font-bold text-slate-900">
                        {dynamicAssignedDriver.name}
                        {dynamicAssignedDriver.phone ? ` (${dynamicAssignedDriver.phone})` : ''}
                      </span>
                    </div>
                  )}
                  {dynamicNtnNumber && (
                    <div>
                      <span className="text-slate-500 block text-[10px]">FBR NTN Number:</span>
                      <span className="font-mono font-bold text-slate-900">{dynamicNtnNumber}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Legal Notice */}
              <p className="text-[10px] text-slate-500 leading-tight">
                * Protected under Pakistan Electronic Crimes Act (PECA 2016) & Electronic Transactions Ordinance (ETO 2002). This credential vault is shared solely under mutual booking consent for physical vehicle handover and road safety.
              </p>

              <button
                type="button"
                onClick={() => setSelectedSmartCardModal(null)}
                className="w-full py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition cursor-pointer"
              >
                Close Documents
              </button>
            </div>
          </div>
        );
      })()}

      {/* Global Mobile Bottom Navigation Bar */}
      <MobileNavBar />
    </div>
  );
}

