'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  FileText,
  MapPin,
  Phone,
  Plus,
  Receipt,
  RefreshCw,
  Search,
  ShieldCheck,
  Upload,
  User,
  UserSearch,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { WhatsAppIcon } from '@/components/WhatsAppIcon';
import { getRoleTheme, RoleThemeTone } from '@/lib/roleTheme';
import { getActiveUser } from '@/data/userAuth';

export interface LedgerListingOption {
  id: string;
  title: string;
  regNumber?: string;
  ratePkr?: number;
  fullRatePkr?: number;
  perSeatRatePkr?: number;
  dailyRatePkr?: number;
  originCity?: string;
  destinationCity?: string;
}

export interface PartnerLedgerRow {
  id: string;
  record_ref: string;
  partner_id: string;
  partner_role?: string | null;
  partner_name: string | null;
  partner_business_name: string | null;
  partner_phone: string | null;
  service_category: string;
  listing_id: string | null;
  listing_title: string;
  vehicle_reg_number: string | null;
  booking_source: string;
  customer_name: string;
  customer_phone: string;
  customer_cnic: string | null;
  customer_license: string | null;
  customer_address: string | null;
  cnic_front_url: string | null;
  cnic_back_url: string | null;
  license_doc_url: string | null;
  extra_photo_url?: string | null;
  trip_type?: string | null;
  seats_count?: number | null;
  origin_location?: string | null;
  destination_location?: string | null;
  service_details?: Record<string, any> | null;
  handover_at: string;
  return_at: string;
  actual_returned_at: string | null;
  agreed_amount_pkr: number | string;
  advance_paid_pkr: number | string;
  security_deposit_pkr: number | string;
  payment_method: string;
  payment_status: string;
  rental_status: string;
  notes: string | null;
  created_at: string;
}

interface ServiceCopyConfig {
  heading: string;
  subHeading: string;
  addButtonLabel: string;
  formHeading: string;
  formSubHeading: string;
  inventorySelectLabel: string;
  itemFieldLabel: string;
  itemPlaceholder: string;
  plateLabel: string;
  platePlaceholder: string;
  startTimeLabel: string;
  endTimeLabel: string;
  customerSectionTitle: string;
  customerNameLabel: string;
  amountLabel: string;
  activeStatusLabel: string;
  completedStatusLabel: string;
  completeActionLabel: string;
  activeKpiLabel: string;
  finderTitle: string;
  finderTimeLabel: string;
  emptyRecordsTitle: string;
  emptyRecordsHint: string;
  requireLicense: boolean;
  extraUploadLabel: string;
  tripModes: { value: string; label: string }[];
  showSeatsField: boolean;
  seatsLabel: string;
  showRouteFields: boolean;
  originLabel: string;
  originPlaceholder: string;
  destLabel: string;
  destPlaceholder: string;
  showDepositField: boolean;
  notesPlaceholder: string;
}

function getServiceConfig(rawCategory: string): ServiceCopyConfig {
  const cat = String(rawCategory || 'RENT_A_CAR').toUpperCase();

  if (cat === 'CITY_TO_CITY' || cat === 'INTERCITY') {
    return {
      heading: 'Intercity Trip Sales & Passenger Records',
      subHeading:
        'Track direct shared-seat & full-vehicle intercity trips, monthly revenue, and passenger records in one place.',
      addButtonLabel: 'Log Intercity Trip',
      formHeading: 'Log Direct Intercity Trip',
      formSubHeading:
        'Record a shared-seat passenger or full-vehicle city-to-city booking with route, schedule, fare, and optional ID / ticket photo.',
      inventorySelectLabel: 'Select Published Route (Optional)',
      itemFieldLabel: 'Route / Vehicle Name',
      itemPlaceholder: 'e.g. Lahore → Islamabad · Honda Civic',
      plateLabel: 'Vehicle Plate # (Optional)',
      platePlaceholder: 'e.g. LEA-24-4410',
      startTimeLabel: 'Departure Date & Time',
      endTimeLabel: 'Estimated Arrival Date & Time',
      customerSectionTitle: 'Passenger Details & ID Attachment',
      customerNameLabel: 'Passenger Full Name',
      amountLabel: 'Total Trip Fare',
      activeStatusLabel: 'On Trip / Scheduled',
      completedStatusLabel: 'Trip Completed',
      completeActionLabel: 'Mark Completed',
      activeKpiLabel: 'Active Trips',
      finderTitle: 'Customer & Passenger Finder (By Date, Time, Route or Vehicle)',
      finderTimeLabel: 'Trip Date & Time',
      emptyRecordsTitle: 'No intercity trip records logged for this period.',
      emptyRecordsHint:
        'Use "Log Intercity Trip" whenever you book a direct passenger on shared seats or full car booking outside the website.',
      requireLicense: false,
      extraUploadLabel: 'Ticket / Receipt / Luggage Photo',
      tripModes: [
        { value: 'SHARED_SEATS', label: 'Shared Seats / Carpool' },
        { value: 'FULL_PRIVATE_VEHICLE', label: 'Full Private Vehicle' },
        { value: 'ROUND_TRIP_CHARTER', label: 'Two-Way Round Trip' },
      ],
      showSeatsField: true,
      seatsLabel: 'Seats Booked',
      showRouteFields: true,
      originLabel: 'Departure City / Pickup Point',
      originPlaceholder: 'e.g. Lahore (Thokar / Kalma Chowk)',
      destLabel: 'Arrival City / Drop-off Point',
      destPlaceholder: 'e.g. Islamabad (F-8 / Blue Area)',
      showDepositField: false,
      notesPlaceholder: 'e.g. 2 seats front/back, 1 suitcase, pickup from DHA Gate',
    };
  }

  if (cat === 'PICK_AND_DROP' || cat === 'SHUTTLE') {
    return {
      heading: 'Commuter Passes & Passenger Records',
      subHeading:
        'Manage direct monthly/daily shuttle subscribers, seat payments, pickup stops, and passenger contact records.',
      addButtonLabel: 'Log Commuter Pass',
      formHeading: 'Log Direct Commuter / Shuttle Pass',
      formSubHeading:
        'Save direct office, school, or university pick & drop members with route timing, monthly/daily fee, and ID scan.',
      inventorySelectLabel: 'Select Shuttle Route (Optional)',
      itemFieldLabel: 'Shuttle Route / Van',
      itemPlaceholder: 'e.g. Johar Town → Gulberg Morning Shift',
      plateLabel: 'Van / Coaster Plate #',
      platePlaceholder: 'e.g. LES-22-8120',
      startTimeLabel: 'Pass Start Date & Time',
      endTimeLabel: 'Pass End / Renewal Date',
      customerSectionTitle: 'Passenger / Guardian Information & ID',
      customerNameLabel: 'Passenger Full Name',
      amountLabel: 'Agreed Pass Fee',
      activeStatusLabel: 'Active Member',
      completedStatusLabel: 'Pass Completed',
      completeActionLabel: 'Mark Completed',
      activeKpiLabel: 'Active Passes',
      finderTitle: 'Customer & Passenger Finder (By Date, Route or Van)',
      finderTimeLabel: 'Active Date & Time',
      emptyRecordsTitle: 'No direct commuter passes logged for this month.',
      emptyRecordsHint:
        'Use "Log Commuter Pass" to record direct monthly or daily riders so your revenue and seat records stay accurate.',
      requireLicense: false,
      extraUploadLabel: 'Office / Student Card or Slip',
      tripModes: [
        { value: 'MONTHLY_BOTH_WAYS', label: 'Monthly Pass (Two-Way)' },
        { value: 'MONTHLY_ONE_WAY', label: 'Monthly Pass (One-Way)' },
        { value: 'WEEKLY_PASS', label: 'Weekly Commuter Pass' },
        { value: 'DAILY_RIDE', label: 'Single / Daily Ride' },
      ],
      showSeatsField: true,
      seatsLabel: 'Seats Reserved',
      showRouteFields: true,
      originLabel: 'Home / Pickup Stop',
      originPlaceholder: 'e.g. Block H, DHA Phase 5',
      destLabel: 'Office / Campus Drop Stop',
      destPlaceholder: 'e.g. Main Boulevard Gulberg',
      showDepositField: false,
      notesPlaceholder: 'e.g. Morning 8:15 AM pickup, return 5:30 PM',
    };
  }

  if (cat === 'HOME_SHIFTING' || cat === 'COMMERCIAL_CARGO' || cat === 'MOVERS') {
    return {
      heading: 'Moving Jobs & Client Records',
      subHeading:
        'Record direct home shifting & cargo deliveries, labour/truck charges, client IDs, and cargo photos.',
      addButtonLabel: 'Log Moving Job',
      formHeading: 'Log Direct Moving / Cargo Job',
      formSubHeading:
        'Save direct shifting or cargo bookings with pickup & delivery addresses, truck plate, agreed quote, and cargo/ID photos.',
      inventorySelectLabel: 'Select Truck / Package (Optional)',
      itemFieldLabel: 'Truck / Shifting Service',
      itemPlaceholder: 'e.g. Mazda T-3500 Covered + 3 Loaders',
      plateLabel: 'Truck Plate #',
      platePlaceholder: 'e.g. TKA-9921',
      startTimeLabel: 'Loading / Dispatch Date & Time',
      endTimeLabel: 'Delivery Completion Date & Time',
      customerSectionTitle: 'Client Information & Cargo / ID Photos',
      customerNameLabel: 'Client Full Name',
      amountLabel: 'Total Job Quote',
      activeStatusLabel: 'In Transit',
      completedStatusLabel: 'Delivered',
      completeActionLabel: 'Mark Delivered',
      activeKpiLabel: 'Active Jobs',
      finderTitle: 'Client & Shipment Finder (By Date, Truck or Client)',
      finderTimeLabel: 'Dispatch / Transit Date & Time',
      emptyRecordsTitle: 'No moving or cargo jobs logged for this period.',
      emptyRecordsHint:
        'Use "Log Moving Job" whenever you book a direct client via call or WhatsApp to track revenue and delivery proof.',
      requireLicense: false,
      extraUploadLabel: 'Cargo / Packing / Bilty Photo',
      tripModes: [
        { value: 'HOME_SHIFTING_FULL', label: 'Full Home Shifting (With Labour)' },
        { value: 'OFFICE_RELOCATION', label: 'Office / Commercial Move' },
        { value: 'TRUCK_ONLY_CARGO', label: 'Truck / Vehicle Only' },
        { value: 'INTERCITY_CARGO', label: 'City-to-City Cargo Shipment' },
      ],
      showSeatsField: false,
      seatsLabel: 'Loaders / Helpers',
      showRouteFields: true,
      originLabel: 'Loading / Pickup Address',
      originPlaceholder: 'e.g. Clifton Block 4, 2nd Floor',
      destLabel: 'Unloading / Delivery Address',
      destPlaceholder: 'e.g. Bahria Town Precinct 12',
      showDepositField: false,
      notesPlaceholder: 'e.g. 2-bed apartment items, fragile glass table, 3 loaders included',
    };
  }

  if (cat === 'HIRE_A_DRIVER' || cat === 'DRIVER') {
    return {
      heading: 'Driver Duties & Client Records',
      subHeading:
        'Track direct chauffeur duties, outstation trips, client vehicle details, and monthly earnings.',
      addButtonLabel: 'Log Driver Duty',
      formHeading: 'Log Direct Chauffeur / Driving Duty',
      formSubHeading:
        'Record direct walk-in or phone duties with duty schedule, client vehicle details, agreed payout, and ID photo.',
      inventorySelectLabel: 'Select Duty Package (Optional)',
      itemFieldLabel: 'Duty Type / Client Car',
      itemPlaceholder: 'e.g. Outstation Duty · Client Toyota Fortuner',
      plateLabel: 'Client Vehicle Plate # (Optional)',
      platePlaceholder: 'e.g. ICT-AK-402',
      startTimeLabel: 'Duty Start Date & Time',
      endTimeLabel: 'Duty End Date & Time',
      customerSectionTitle: 'Client Information & Verification',
      customerNameLabel: 'Client Full Name',
      amountLabel: 'Total Duty Fee',
      activeStatusLabel: 'On Duty',
      completedStatusLabel: 'Duty Completed',
      completeActionLabel: 'Complete Duty',
      activeKpiLabel: 'Active Duties',
      finderTitle: 'Client & Duty Finder (By Date, Time or Client Vehicle)',
      finderTimeLabel: 'Duty Date & Time',
      emptyRecordsTitle: 'No direct driving duties logged for this month.',
      emptyRecordsHint:
        'Use "Log Driver Duty" to keep an accurate record of direct client trips and monthly driver income.',
      requireLicense: false,
      extraUploadLabel: 'Client Car / Odometer Photo',
      tripModes: [
        { value: 'FULL_DAY_CITY', label: 'Full-Day City Duty (12 Hrs)' },
        { value: 'HOURLY_DUTY', label: 'Hourly Chauffeur Duty' },
        { value: 'OUTSTATION_TRIP', label: 'Outstation / Multi-Day Trip' },
        { value: 'MONTHLY_CONTRACT', label: 'Monthly Retainer Contract' },
      ],
      showSeatsField: false,
      seatsLabel: 'Days',
      showRouteFields: true,
      originLabel: 'Reporting / Pickup Location',
      originPlaceholder: 'e.g. Model Town Link Road',
      destLabel: 'Destination / Duty Area',
      destPlaceholder: 'e.g. Murree / Islamabad Round Trip',
      showDepositField: false,
      notesPlaceholder: 'e.g. Food & overnight allowance extra, automatic SUV',
    };
  }

  // Default: RENT_A_CAR
  return {
    heading: 'Sales Log & Customer Finder',
    subHeading:
      'Log direct walk-in, showroom, or WhatsApp rentals with customer ID & licence photos, monthly revenue, and instant date/time vehicle lookup.',
    addButtonLabel: 'Log Direct Rental',
    formHeading: 'Log Direct Vehicle Rental',
    formSubHeading:
      'Save handover & return timestamps, customer ID / driving licence scans, vehicle condition photo, and rental payment to database.',
    inventorySelectLabel: 'Select Vehicle From Your Fleet',
    itemFieldLabel: 'Vehicle Name',
    itemPlaceholder: 'e.g. Toyota Corolla Altis 1.6 2024',
    plateLabel: 'Registration Plate #',
    platePlaceholder: 'e.g. LEA-24-9988',
    startTimeLabel: 'Handover Date & Time',
    endTimeLabel: 'Expected / Return Date & Time',
    customerSectionTitle: 'Customer Details & ID / Licence Uploads',
    customerNameLabel: 'Customer Full Name',
    amountLabel: 'Total Rental Amount',
    activeStatusLabel: 'Vehicle Out',
    completedStatusLabel: 'Returned',
    completeActionLabel: 'Mark Returned',
    activeKpiLabel: 'Currently Out',
    finderTitle: 'Customer Finder (Check Who Had Which Vehicle at Any Date & Time)',
    finderTimeLabel: 'Exact Date & Time Lookup',
    emptyRecordsTitle: 'No rental records logged for this period.',
    emptyRecordsHint:
      'Tap "Log Direct Rental" whenever you hand over a vehicle to a direct client so monthly revenue and customer lookup stay complete.',
    requireLicense: true,
    extraUploadLabel: 'Vehicle Handover / Meter Photo',
    tripModes: [
      { value: 'SELF_DRIVE', label: 'Self-Drive Rental' },
      { value: 'WITH_DRIVER', label: 'With Chauffeur / Driver' },
      { value: 'WEEKLY_MONTHLY', label: 'Weekly / Monthly Corporate' },
    ],
    showSeatsField: false,
    seatsLabel: 'Days',
    showRouteFields: false,
    originLabel: 'Pickup Branch / Location',
    originPlaceholder: 'e.g. Showroom / Airport',
    destLabel: 'Allowed City / Destination',
    destPlaceholder: 'e.g. Within City / Nationwide',
    showDepositField: true,
    notesPlaceholder: 'e.g. Odometer 42,100 km, full fuel tank, security guarantee received',
  };
}

function toLocalDateTimeInputValue(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return d.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function categoryBadgeLabel(catRaw: string): string {
  const c = String(catRaw || '').toUpperCase();
  if (c === 'CITY_TO_CITY' || c === 'INTERCITY') return 'Intercity Trip';
  if (c === 'PICK_AND_DROP' || c === 'SHUTTLE') return 'Commuter Shuttle';
  if (c === 'HOME_SHIFTING' || c === 'COMMERCIAL_CARGO') return 'Moving / Cargo';
  if (c === 'HIRE_A_DRIVER' || c === 'DRIVER') return 'Driver Duty';
  return 'Vehicle Rental';
}

export function PartnerRentalLedgerHub({
  serviceCategory = 'RENT_A_CAR',
  themeTone,
  listings = [],
  itemLabel,
  showRegField = true,
  isStaffView = false,
  partnerIdFilter,
  partnerDisplayName,
}: {
  serviceCategory?: string;
  themeTone?: RoleThemeTone;
  listings?: LedgerListingOption[];
  itemLabel?: string;
  showRegField?: boolean;
  isStaffView?: boolean;
  partnerIdFilter?: string;
  partnerDisplayName?: string;
}) {
  const currentMonth = new Date().toISOString().slice(0, 7);
  const cfg = useMemo(() => getServiceConfig(serviceCategory), [serviceCategory]);
  const resolvedItemLabel = itemLabel || cfg.itemFieldLabel;
  const resolvedTone: RoleThemeTone =
    themeTone ||
    (serviceCategory === 'CITY_TO_CITY'
      ? 'teal'
      : serviceCategory === 'HIRE_A_DRIVER'
      ? 'sky'
      : serviceCategory === 'PICK_AND_DROP'
      ? 'violet'
      : serviceCategory === 'HOME_SHIFTING' || serviceCategory === 'COMMERCIAL_CARGO'
      ? 'orange'
      : 'emerald');
  const theme = getRoleTheme(resolvedTone);

  const [records, setRecords] = useState<PartnerLedgerRow[]>([]);
  const [summary, setSummary] = useState({
    totalRecords: 0,
    activeOutCount: 0,
    totalRevenuePkr: 0,
    totalCollectedPkr: 0,
    pendingBalancePkr: 0,
  });
  const [loading, setLoading] = useState(true);

  // Clean inline page/view switcher — NO full-screen blocking popup!
  const [viewMode, setViewMode] = useState<'RECORDS' | 'FINDER' | 'ADD_FORM'>('RECORDS');
  const [editingRecordId, setEditingRecordId] = useState<string | null>(null);
  const [previewPhoto, setPreviewPhoto] = useState<{ label: string; url: string } | null>(null);
  const [inspectRecord, setInspectRecord] = useState<PartnerLedgerRow | null>(null);

  // Filters & Customer Finder Point-in-Time Lookup
  // Default to All-Time ('') so any newly saved log or confirmed online booking (regardless of past/future trip date) appears immediately and permanently!
  const [searchQuery, setSearchQuery] = useState('');
  const [monthFilter, setMonthFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [staffCategoryFilter, setStaffCategoryFilter] = useState('ALL');
  const [incidentAtInput, setIncidentAtInput] = useState('');
  const [incidentRegInput, setIncidentRegInput] = useState('');

  // Form State (Tailored per Partner Service Category)
  const [selectedListingId, setSelectedListingId] = useState('');
  const [customListingTitle, setCustomListingTitle] = useState('');
  const [vehicleRegNumber, setVehicleRegNumber] = useState('');
  const [tripType, setTripType] = useState(cfg.tripModes[0]?.value || 'STANDARD');
  const [seatsCount, setSeatsCount] = useState('1');
  const [originLocation, setOriginLocation] = useState('');
  const [destinationLocation, setDestinationLocation] = useState('');
  const [bookingSource, setBookingSource] = useState('WALK_IN_DIRECT');

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerCnic, setCustomerCnic] = useState('');
  const [customerLicense, setCustomerLicense] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');

  const [cnicFrontUrl, setCnicFrontUrl] = useState('');
  const [cnicBackUrl, setCnicBackUrl] = useState('');
  const [licenseDocUrl, setLicenseDocUrl] = useState('');
  const [extraPhotoUrl, setExtraPhotoUrl] = useState('');
  const [stagedFileMeta, setStagedFileMeta] = useState<
    Partial<Record<'CNIC_FRONT' | 'CNIC_BACK' | 'LICENSE' | 'EXTRA', { name: string; mimeType: string }>>
  >({});
  const [uploadingSlot, setUploadingSlot] = useState<
    'CNIC_FRONT' | 'CNIC_BACK' | 'LICENSE' | 'EXTRA' | null
  >(null);

  const draftStorageKey = useMemo(() => {
    const uid =
      (isStaffView && partnerIdFilter) ||
      (typeof window !== 'undefined' ? getActiveUser()?.id : '') ||
      'partner';
    return `rido_ledger_staged_draft_${uid}_${String(serviceCategory || 'RENT_A_CAR').toUpperCase()}`;
  }, [isStaffView, partnerIdFilter, serviceCategory]);

  const clearStagedDraftFromLocalStorage = useCallback(() => {
    if (typeof window === 'undefined') return;
    try {
      localStorage.removeItem(draftStorageKey);
    } catch {}
  }, [draftStorageKey]);

  const [handoverAt, setHandoverAt] = useState<string>('');
  const [returnAt, setReturnAt] = useState<string>('');

  useEffect(() => {
    setHandoverAt(toLocalDateTimeInputValue(new Date()));
    setReturnAt(
      toLocalDateTimeInputValue(
        new Date(
          Date.now() +
            (serviceCategory === 'CITY_TO_CITY' || serviceCategory === 'HOME_SHIFTING'
              ? 6 * 3600 * 1000
              : 24 * 3600 * 1000)
        )
      )
    );
  }, [serviceCategory]);
  const [agreedAmountPkr, setAgreedAmountPkr] = useState('');
  const [advancePaidPkr, setAdvancePaidPkr] = useState('');
  const [securityDepositPkr, setSecurityDepositPkr] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('CASH');
  const [paymentStatus, setPaymentStatus] = useState<'PAID' | 'PARTIAL' | 'UNPAID'>('PAID');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    setTripType(cfg.tripModes[0]?.value || 'STANDARD');
  }, [cfg]);

  const fetchLedger = useCallback(async () => {
    if (viewMode === 'ADD_FORM') return;
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (partnerIdFilter) params.set('partnerId', partnerIdFilter);
      if (isStaffView) {
        if (staffCategoryFilter !== 'ALL') {
          params.set('category', staffCategoryFilter);
        }
      } else if (serviceCategory) {
        params.set('category', serviceCategory);
      }
      if (searchQuery.trim()) params.set('q', searchQuery.trim());
      if (statusFilter !== 'ALL') params.set('status', statusFilter);

      if (viewMode === 'FINDER') {
        if (incidentAtInput) {
          const dt = new Date(incidentAtInput);
          if (!Number.isNaN(dt.getTime())) params.set('incidentAt', dt.toISOString());
        }
        if (incidentRegInput.trim()) params.set('vehicleReg', incidentRegInput.trim());
      } else if (monthFilter) {
        params.set('month', monthFilter);
      }

      const res = await fetch(`/api/rental-ledger?${params.toString()}`, {
        credentials: 'include',
        cache: 'no-store',
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success) {
        setRecords(Array.isArray(data.records) ? data.records : []);
        if (data.summary) setSummary(data.summary);
      }
    } catch {
      // Preserve loaded records on transient network glitch
    } finally {
      setLoading(false);
    }
  }, [
    viewMode,
    partnerIdFilter,
    isStaffView,
    staffCategoryFilter,
    searchQuery,
    statusFilter,
    incidentAtInput,
    incidentRegInput,
    monthFilter,
    serviceCategory,
  ]);

  useEffect(() => {
    void fetchLedger();
  }, [fetchLedger]);

  // Restore any unsaved log draft & locally-staged photos from localStorage (only when creating a new log)
  const draftRestoredRef = React.useRef(false);
  useEffect(() => {
    if (typeof window === 'undefined' || draftRestoredRef.current) return;
    draftRestoredRef.current = true;
    try {
      const raw = localStorage.getItem(draftStorageKey);
      if (!raw) return;
      const d = JSON.parse(raw);
      if (!d || typeof d !== 'object') return;
      if (d.selectedListingId) setSelectedListingId(String(d.selectedListingId));
      if (d.customListingTitle) setCustomListingTitle(String(d.customListingTitle));
      if (d.vehicleRegNumber) setVehicleRegNumber(String(d.vehicleRegNumber));
      if (d.tripType) setTripType(String(d.tripType));
      if (d.seatsCount) setSeatsCount(String(d.seatsCount));
      if (d.originLocation) setOriginLocation(String(d.originLocation));
      if (d.destinationLocation) setDestinationLocation(String(d.destinationLocation));
      if (d.bookingSource) setBookingSource(String(d.bookingSource));
      if (d.customerName) setCustomerName(String(d.customerName));
      if (d.customerPhone) setCustomerPhone(String(d.customerPhone));
      if (d.customerCnic) setCustomerCnic(String(d.customerCnic));
      if (d.customerLicense) setCustomerLicense(String(d.customerLicense));
      if (d.customerAddress) setCustomerAddress(String(d.customerAddress));
      if (d.cnicFrontUrl) setCnicFrontUrl(String(d.cnicFrontUrl));
      if (d.cnicBackUrl) setCnicBackUrl(String(d.cnicBackUrl));
      if (d.licenseDocUrl) setLicenseDocUrl(String(d.licenseDocUrl));
      if (d.extraPhotoUrl) setExtraPhotoUrl(String(d.extraPhotoUrl));
      if (d.stagedFileMeta && typeof d.stagedFileMeta === 'object') setStagedFileMeta(d.stagedFileMeta);
      if (d.agreedAmountPkr) setAgreedAmountPkr(String(d.agreedAmountPkr));
      if (d.advancePaidPkr) setAdvancePaidPkr(String(d.advancePaidPkr));
      if (d.securityDepositPkr) setSecurityDepositPkr(String(d.securityDepositPkr));
      if (d.paymentMethod) setPaymentMethod(String(d.paymentMethod));
      if (d.paymentStatus) setPaymentStatus(d.paymentStatus);
      if (d.notes) setNotes(String(d.notes));
    } catch {}
  }, [draftStorageKey]);

  // Persist staged photos & draft fields locally in localStorage until the partner presses Save (zero premature DB writes!)
  useEffect(() => {
    if (typeof window === 'undefined' || !draftRestoredRef.current || editingRecordId) return;
    if (viewMode !== 'ADD_FORM') return;
    try {
      const hasAnyInput =
        Boolean(customListingTitle.trim()) ||
        Boolean(customerName.trim()) ||
        Boolean(customerPhone.trim()) ||
        Boolean(cnicFrontUrl) ||
        Boolean(cnicBackUrl) ||
        Boolean(licenseDocUrl) ||
        Boolean(extraPhotoUrl);
      if (!hasAnyInput) return;
      const payload = {
        selectedListingId,
        customListingTitle,
        vehicleRegNumber,
        tripType,
        seatsCount,
        originLocation,
        destinationLocation,
        bookingSource,
        customerName,
        customerPhone,
        customerCnic,
        customerLicense,
        customerAddress,
        cnicFrontUrl,
        cnicBackUrl,
        licenseDocUrl,
        extraPhotoUrl,
        stagedFileMeta,
        agreedAmountPkr,
        advancePaidPkr,
        securityDepositPkr,
        paymentMethod,
        paymentStatus,
        notes,
        savedAt: Date.now(),
      };
      localStorage.setItem(draftStorageKey, JSON.stringify(payload));
    } catch {
      try {
        localStorage.setItem(
          draftStorageKey,
          JSON.stringify({
            selectedListingId,
            customListingTitle,
            vehicleRegNumber,
            tripType,
            seatsCount,
            originLocation,
            destinationLocation,
            bookingSource,
            customerName,
            customerPhone,
            customerCnic,
            customerLicense,
            customerAddress,
            agreedAmountPkr,
            paymentMethod,
            paymentStatus,
            notes,
            savedAt: Date.now(),
          })
        );
      } catch {}
    }
  }, [
    viewMode,
    editingRecordId,
    draftStorageKey,
    selectedListingId,
    customListingTitle,
    vehicleRegNumber,
    tripType,
    seatsCount,
    originLocation,
    destinationLocation,
    bookingSource,
    customerName,
    customerPhone,
    customerCnic,
    customerLicense,
    customerAddress,
    cnicFrontUrl,
    cnicBackUrl,
    licenseDocUrl,
    extraPhotoUrl,
    stagedFileMeta,
    agreedAmountPkr,
    advancePaidPkr,
    securityDepositPkr,
    paymentMethod,
    paymentStatus,
    notes,
  ]);

  const compressImageToWebpOrDataUrl = async (
    file: File
  ): Promise<{ blob: Blob; filename: string; dataUrl: string } | null> => {
    return new Promise((resolve) => {
      if (typeof window === 'undefined' || !file.type.startsWith('image/')) {
        resolve(null);
        return;
      }
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(url);
        try {
          const maxDim = 1600;
          let { width, height } = img;
          if (width > maxDim || height > maxDim) {
            const ratio = Math.min(maxDim / width, maxDim / height);
            width = Math.max(1, Math.round(width * ratio));
            height = Math.max(1, Math.round(height * ratio));
          }
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(null);
            return;
          }
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, width, height);
          ctx.drawImage(img, 0, 0, width, height);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.84);
          canvas.toBlob(
            (b) => {
              if (!b) {
                resolve(null);
                return;
              }
              const baseName = (file.name || 'document').replace(/\.[^/.]+$/, '');
              resolve({ blob: b, filename: `${baseName}.jpg`, dataUrl });
            },
            'image/jpeg',
            0.85
          );
        } catch {
          resolve(null);
        }
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        resolve(null);
      };
      img.src = url;
    });
  };

  const resetFormFields = () => {
    setEditingRecordId(null);
    setSelectedListingId('');
    setCustomListingTitle('');
    setVehicleRegNumber('');
    setTripType(cfg.tripModes[0]?.value || 'STANDARD');
    setSeatsCount('1');
    setOriginLocation('');
    setDestinationLocation('');
    setBookingSource('WALK_IN_DIRECT');
    setCustomerName('');
    setCustomerPhone('');
    setCustomerCnic('');
    setCustomerLicense('');
    setCustomerAddress('');
    setCnicFrontUrl('');
    setCnicBackUrl('');
    setLicenseDocUrl('');
    setExtraPhotoUrl('');
    setStagedFileMeta({});
    setAgreedAmountPkr('');
    setAdvancePaidPkr('');
    setSecurityDepositPkr('');
    setPaymentMethod('CASH');
    setPaymentStatus('PAID');
    setNotes('');
    setHandoverAt(toLocalDateTimeInputValue(new Date()));
    setReturnAt(
      toLocalDateTimeInputValue(
        new Date(
          Date.now() +
            (serviceCategory === 'CITY_TO_CITY' || serviceCategory === 'HOME_SHIFTING'
              ? 6 * 3600 * 1000
              : 24 * 3600 * 1000)
        )
      )
    );
  };

  const handleOpenEditRecord = (row: PartnerLedgerRow) => {
    setNotice(null);
    setEditingRecordId(row.id);
    setSelectedListingId(row.listing_id || '');
    setCustomListingTitle(row.listing_title || '');
    setVehicleRegNumber(row.vehicle_reg_number || '');
    setTripType(row.trip_type || cfg.tripModes[0]?.value || 'STANDARD');
    setSeatsCount(String(row.seats_count || 1));
    setOriginLocation(row.origin_location || '');
    setDestinationLocation(row.destination_location || '');
    setBookingSource(row.booking_source || 'WALK_IN_DIRECT');
    setCustomerName(row.customer_name || '');
    setCustomerPhone(row.customer_phone || '');
    setCustomerCnic(row.customer_cnic || '');
    setCustomerLicense(row.customer_license || '');
    setCustomerAddress(row.customer_address || '');
    setCnicFrontUrl(row.cnic_front_url || '');
    setCnicBackUrl(row.cnic_back_url || '');
    setLicenseDocUrl(row.license_doc_url || '');
    setExtraPhotoUrl(row.extra_photo_url || '');
    setHandoverAt(row.handover_at ? toLocalDateTimeInputValue(new Date(row.handover_at)) : toLocalDateTimeInputValue(new Date()));
    setReturnAt(row.return_at ? toLocalDateTimeInputValue(new Date(row.return_at)) : toLocalDateTimeInputValue(new Date()));
    setAgreedAmountPkr(String(Number(row.agreed_amount_pkr || 0)));
    setAdvancePaidPkr(String(Number(row.advance_paid_pkr || 0)));
    setSecurityDepositPkr(String(Number(row.security_deposit_pkr || 0)));
    setPaymentMethod(row.payment_method || 'CASH');
    setPaymentStatus((row.payment_status as 'PAID' | 'PARTIAL' | 'UNPAID') || 'PAID');
    setNotes(row.notes || '');
    setViewMode('ADD_FORM');
  };

  const readFileAsDataUrl = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
      reader.onerror = () => reject(new Error('Failed to read file'));
      reader.readAsDataURL(file);
    });

  const dataUrlToBlob = (dataUrl: string): { blob: Blob; mimeType: string } | null => {
    try {
      const commaIdx = dataUrl.indexOf(',');
      if (commaIdx === -1) return null;
      const meta = dataUrl.slice(0, commaIdx);
      const b64 = dataUrl.slice(commaIdx + 1);
      const mimeMatch = meta.match(/^data:([^;]+);base64$/i);
      const mimeType = mimeMatch ? mimeMatch[1] : 'image/jpeg';
      const bin = atob(b64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return { blob: new Blob([bytes], { type: mimeType }), mimeType };
    } catch {
      return null;
    }
  };

  /**
   * Stage selected picture/PDF in localStorage & component state ONLY (do NOT send to DB/cloud until Save is pressed!).
   */
  const handleUploadDoc = async (
    slot: 'CNIC_FRONT' | 'CNIC_BACK' | 'LICENSE' | 'EXTRA',
    file: File
  ) => {
    setUploadingSlot(slot);
    setNotice(null);
    try {
      const lowerName = (file.name || '').toLowerCase();
      if (
        lowerName.endsWith('.svg') ||
        lowerName.endsWith('.svgz') ||
        lowerName.endsWith('.html') ||
        lowerName.endsWith('.js') ||
        lowerName.endsWith('.exe') ||
        (file.type && file.type.toLowerCase().includes('svg'))
      ) {
        setNotice({
          tone: 'err',
          text: 'SVG and script files are blocked for security. Please select an image (JPG, PNG, WebP, iPhone HEIC) or PDF.',
        });
        return;
      }

      if (file.size > 3 * 1024 * 1024) {
        setNotice({
          tone: 'err',
          text: 'Image size is large — max 3MB image for upload is allowed.',
        });
        return;
      }

      // Compress standard decodable camera images to compact JPEG dataURL so localStorage holds all 4 slots cleanly;
      // for iPhone HEIC or PDF, store the raw base64 dataURL locally and rasterize to WebP via /api/upload when Save is clicked!
      const converted = await compressImageToWebpOrDataUrl(file);
      const stagedDataUrl = converted?.dataUrl || (await readFileAsDataUrl(file));
      if (!stagedDataUrl) {
        setNotice({ tone: 'err', text: 'Could not read selected picture.' });
        return;
      }

      const stagedName = converted?.filename || file.name || `${slot.toLowerCase()}.jpg`;
      const stagedMime = converted ? 'image/jpeg' : file.type || 'application/octet-stream';

      if (slot === 'CNIC_FRONT') setCnicFrontUrl(stagedDataUrl);
      if (slot === 'CNIC_BACK') setCnicBackUrl(stagedDataUrl);
      if (slot === 'LICENSE') setLicenseDocUrl(stagedDataUrl);
      if (slot === 'EXTRA') setExtraPhotoUrl(stagedDataUrl);
      setStagedFileMeta((prev) => ({
        ...prev,
        [slot]: { name: stagedName, mimeType: stagedMime },
      }));
    } catch {
      setNotice({ tone: 'err', text: 'Could not stage selected photo locally.' });
    } finally {
      setUploadingSlot(null);
    }
  };

  /**
   * Called strictly inside `handleCreateRecord` when the partner clicks Save:
   * promotes any locally-staged `data:` image/PDF to Cloudinary WebP URL (with safe raster data-URL fallback)
   * before persisting the complete log row to Neon PostgreSQL.
   */
  const commitStagedPhotoOnSave = async (
    slot: 'CNIC_FRONT' | 'CNIC_BACK' | 'LICENSE' | 'EXTRA',
    currentVal: string
  ): Promise<string> => {
    if (!currentVal) return '';
    if (!currentVal.startsWith('data:')) return currentVal;

    const parsed = dataUrlToBlob(currentVal);
    if (!parsed) return '';

    const meta = stagedFileMeta[slot];
    const ext =
      parsed.mimeType === 'application/pdf'
        ? 'pdf'
        : parsed.mimeType.includes('heic')
        ? 'heic'
        : parsed.mimeType.includes('png')
        ? 'png'
        : parsed.mimeType.includes('webp')
        ? 'webp'
        : 'jpg';
    const fileName = meta?.name || `${slot.toLowerCase()}.${ext}`;

    try {
      const fd = new FormData();
      fd.append('file', parsed.blob, fileName);
      fd.append('folder', 'rido/ledger-kyc');
      const res = await fetch('/api/upload', {
        method: 'POST',
        credentials: 'include',
        body: fd,
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.secureUrl) {
        return String(data.secureUrl);
      }
    } catch {}

    if (/^data:image\/(png|jpe?g|webp|gif|avif|bmp);base64,/i.test(currentVal) && currentVal.length <= 4_000_000) {
      return currentVal;
    }
    return '';
  };

  const computeSuggestedRate = (
    item: LedgerListingOption | undefined,
    mode: string,
    seatsVal: string
  ): number | null => {
    if (!item) return null;
    const seatsNum = Math.max(1, Number(seatsVal || 1) || 1);
    if (serviceCategory === 'CITY_TO_CITY') {
      if (mode === 'FULL_PRIVATE_VEHICLE') {
        return Number(item.fullRatePkr || item.ratePkr || 0) || null;
      }
      if (mode === 'ROUND_TRIP_CHARTER') {
        const baseFull = Number(item.fullRatePkr || item.ratePkr || 0);
        return baseFull > 0 ? Math.round(baseFull * 1.85) : null;
      }
      const perSeat = Number(item.perSeatRatePkr || item.ratePkr || 0);
      return perSeat > 0 ? perSeat * seatsNum : null;
    }
    if (serviceCategory === 'PICK_AND_DROP') {
      if (mode === 'DAILY_RIDE' && item.dailyRatePkr) {
        return Number(item.dailyRatePkr) * seatsNum;
      }
      const monthly = Number(item.ratePkr || 0);
      return monthly > 0 ? monthly * seatsNum : null;
    }
    return Number(item.ratePkr || 0) || null;
  };

  const handleSelectListing = (id: string) => {
    setSelectedListingId(id);
    const found = listings.find((l) => String(l.id) === String(id));
    if (found) {
      setCustomListingTitle(found.title);
      if (found.regNumber) setVehicleRegNumber(found.regNumber);
      if (found.originCity) setOriginLocation(found.originCity);
      if (found.destinationCity) setDestinationLocation(found.destinationCity);
      const suggested = computeSuggestedRate(found, tripType, seatsCount);
      if (suggested) setAgreedAmountPkr(String(suggested));
    }
  };

  const handleCreateRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    const resolvedTitle = customListingTitle.trim();
    if (!resolvedTitle || !customerName.trim() || !customerPhone.trim()) {
      setNotice({
        tone: 'err',
        text: `Please enter ${resolvedItemLabel}, ${cfg.customerNameLabel.toLowerCase()}, and phone number.`,
      });
      return;
    }

    setSaving(true);
    setNotice(null);
    try {
      const isEditing = Boolean(editingRecordId);

      // Step 1: Commit any localStorage-staged images/PDFs to permanent cloud/DB URLs right now on Save
      const [finalCnicFront, finalCnicBack, finalLicenseDoc, finalExtraPhoto] = await Promise.all([
        commitStagedPhotoOnSave('CNIC_FRONT', cnicFrontUrl),
        commitStagedPhotoOnSave('CNIC_BACK', cnicBackUrl),
        commitStagedPhotoOnSave('LICENSE', licenseDocUrl),
        commitStagedPhotoOnSave('EXTRA', extraPhotoUrl),
      ]);

      const res = await fetch('/api/rental-ledger', {
        method: isEditing ? 'PATCH' : 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...(isEditing ? { id: editingRecordId } : {}),
          targetPartnerId: isStaffView && partnerIdFilter ? partnerIdFilter : undefined,
          serviceCategory,
          listingId: selectedListingId || undefined,
          listingTitle: resolvedTitle,
          vehicleRegNumber: vehicleRegNumber.trim() || '',
          bookingSource,
          tripType,
          seatsCount: cfg.showSeatsField ? Number(seatsCount || 1) : undefined,
          originLocation: originLocation.trim() || '',
          destinationLocation: destinationLocation.trim() || '',
          customerName: customerName.trim(),
          customerPhone: customerPhone.trim(),
          customerCnic: customerCnic.trim() || '',
          customerLicense: customerLicense.trim() || '',
          customerAddress: customerAddress.trim() || '',
          cnicFrontUrl: finalCnicFront || '',
          cnicBackUrl: finalCnicBack || '',
          licenseDocUrl: finalLicenseDoc || '',
          extraPhotoUrl: finalExtraPhoto || '',
          handoverAt: new Date(handoverAt).toISOString(),
          returnAt: new Date(returnAt).toISOString(),
          agreedAmountPkr: Number(agreedAmountPkr || 0),
          advancePaidPkr:
            paymentStatus === 'PAID'
              ? Number(agreedAmountPkr || 0)
              : paymentStatus === 'UNPAID'
              ? 0
              : Number(advancePaidPkr || 0),
          securityDepositPkr: cfg.showDepositField ? Number(securityDepositPkr || 0) : 0,
          paymentMethod,
          paymentStatus,
          ...(isEditing ? {} : { rentalStatus: 'ACTIVE' }),
          notes: notes.trim() || '',
        }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success) {
        const savedRecord: PartnerLedgerRow | null = data.record || null;
        clearStagedDraftFromLocalStorage();
        resetFormFields();

        if (savedRecord) {
          if (monthFilter) {
            const recHandoverMonth = savedRecord.handover_at
              ? new Date(savedRecord.handover_at).toISOString().slice(0, 7)
              : '';
            const recCreatedMonth = savedRecord.created_at
              ? new Date(savedRecord.created_at).toISOString().slice(0, 7)
              : '';
            if (monthFilter !== recHandoverMonth && monthFilter !== recCreatedMonth) {
              setMonthFilter('');
            }
          }
          setStatusFilter('ALL');
          setSearchQuery('');
          setRecords((prev) => {
            const filtered = prev.filter((item) => item.id !== savedRecord.id);
            return [savedRecord, ...filtered];
          });
          if (!isEditing) {
            const agreed = Number(savedRecord.agreed_amount_pkr || 0);
            const paid =
              savedRecord.payment_status === 'PAID'
                ? agreed
                : Number(savedRecord.advance_paid_pkr || 0);
            setSummary((prev) => ({
              totalRecords: prev.totalRecords + 1,
              activeOutCount:
                savedRecord.rental_status === 'ACTIVE' || savedRecord.rental_status === 'OVERDUE'
                  ? prev.activeOutCount + 1
                  : prev.activeOutCount,
              totalRevenuePkr: prev.totalRevenuePkr + agreed,
              totalCollectedPkr: prev.totalCollectedPkr + paid,
              pendingBalancePkr: prev.pendingBalancePkr + Math.max(0, agreed - paid),
            }));
          }
        }

        setNotice({
          tone: 'ok',
          text: isEditing
            ? `Record ${data.record?.record_ref || ''} updated permanently in Neon database.`
            : `Record ${data.record?.record_ref || ''} saved permanently to Neon database and added to your Sales & Records.`,
        });
        setViewMode('RECORDS');
      } else {
        setNotice({ tone: 'err', text: data?.error || 'Could not save record.' });
      }
    } catch {
      setNotice({ tone: 'err', text: 'Network error while saving record.' });
    } finally {
      setSaving(false);
    }
  };

  const handleMarkCompleted = async (row: PartnerLedgerRow) => {
    try {
      const res = await fetch('/api/rental-ledger', {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: row.id,
          rentalStatus: 'RETURNED',
          paymentStatus: 'PAID',
        }),
      });
      if (res.ok) await fetchLedger();
    } catch {}
  };

  const handleExportCsv = () => {
    if (records.length === 0) return;
    const headers = [
      'Reference',
      'Category',
      'Service / Vehicle',
      'Trip Mode',
      'Seats',
      'From',
      'To',
      'Plate #',
      'Customer Name',
      'Customer Phone',
      'ID Number',
      'Driving Licence',
      'Start Date/Time',
      'End Date/Time',
      'Total Amount',
      'Paid Amount',
      'Payment Status',
      'Status',
      'Source',
    ];
    const lines = records.map((r) =>
      [
        r.record_ref,
        r.service_category,
        r.listing_title,
        r.trip_type || '',
        r.seats_count ?? '',
        r.origin_location || '',
        r.destination_location || '',
        r.vehicle_reg_number || '',
        r.customer_name,
        r.customer_phone,
        r.customer_cnic || '',
        r.customer_license || '',
        formatDateTime(r.handover_at),
        formatDateTime(r.actual_returned_at || r.return_at),
        r.agreed_amount_pkr,
        r.advance_paid_pkr,
        r.payment_status,
        r.rental_status,
        r.booking_source,
      ]
        .map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`)
        .join(',')
    );
    const blob = new Blob([[headers.join(','), ...lines].join('\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rido-sales-records-${monthFilter || 'all'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const uploadSlots = useMemo(() => {
    const base: {
      key: 'CNIC_FRONT' | 'CNIC_BACK' | 'LICENSE' | 'EXTRA';
      label: string;
      url: string;
    }[] = [
      { key: 'CNIC_FRONT', label: 'ID Front Photo', url: cnicFrontUrl },
      { key: 'CNIC_BACK', label: 'ID Back Photo', url: cnicBackUrl },
    ];
    if (cfg.requireLicense) {
      base.push({ key: 'LICENSE', label: 'Driving Licence', url: licenseDocUrl });
    }
    base.push({ key: 'EXTRA', label: cfg.extraUploadLabel, url: extraPhotoUrl });
    return base;
  }, [cfg, cnicFrontUrl, cnicBackUrl, licenseDocUrl, extraPhotoUrl]);

  return (
    <div className="font-sans space-y-4">
      {/* Main Card Container — Sleek Mobile App & Clean Desktop Web Layout */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-6 shadow-2xs space-y-4">
        {/* Top Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <span className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${theme.iconBox}`}>
              <Receipt className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <h3 className="font-heading font-bold text-base sm:text-lg text-slate-900 leading-snug">
                {isStaffView
                  ? partnerDisplayName
                    ? `${partnerDisplayName} — Sales Log & Customer Finder`
                    : 'All Partners Sales Log & Customer Finder'
                  : cfg.heading}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                {isStaffView
                  ? 'Inspect partner direct bookings, uploaded customer IDs/photos, monthly sales, or find who had any vehicle/trip by date & time.'
                  : cfg.subHeading}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto shrink-0">
            {viewMode === 'ADD_FORM' ? (
              <button
                type="button"
                onClick={() => setViewMode('RECORDS')}
                className="w-full sm:w-auto h-10 px-4 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to Records</span>
              </button>
            ) : (
              <>
                {(!isStaffView || Boolean(partnerIdFilter)) && (
                  <button
                    type="button"
                    onClick={() => {
                      resetFormFields();
                      setNotice(null);
                      setViewMode('ADD_FORM');
                    }}
                    className={`flex-1 sm:flex-none h-10 px-4 rounded-xl ${theme.btnBg} text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 shadow-2xs cursor-pointer whitespace-nowrap transition`}
                  >
                    <Plus className="w-4 h-4 shrink-0" />
                    <span>{cfg.addButtonLabel}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleExportCsv}
                  disabled={records.length === 0}
                  className="h-10 px-3.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 text-slate-700 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap transition shrink-0"
                >
                  <Download className="w-3.5 h-3.5 shrink-0" />
                  <span>CSV</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* Clean 2-Option Native App Segmented Switcher — Zero Text Cropping on Any Mobile Screen */}
        {viewMode !== 'ADD_FORM' && (
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100/90 border border-slate-200/70">
            <button
              type="button"
              onClick={() => setViewMode('RECORDS')}
              className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap transition cursor-pointer ${
                viewMode === 'RECORDS'
                  ? `bg-white ${theme.btnText} shadow-2xs font-bold`
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Wallet className="w-3.5 h-3.5 shrink-0" />
              <span>Sales &amp; Records</span>
            </button>

            <button
              type="button"
              onClick={() => setViewMode('FINDER')}
              className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap transition cursor-pointer ${
                viewMode === 'FINDER'
                  ? `bg-white ${theme.btnText} shadow-2xs font-bold`
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <UserSearch className="w-3.5 h-3.5 shrink-0" />
              <span>Customer Finder</span>
            </button>
          </div>
        )}

        {/* Feedback Banner */}
        {notice && (
          <div
            className={`p-3 rounded-xl text-xs font-medium flex items-center justify-between gap-2 ${
              notice.tone === 'ok'
                ? 'bg-emerald-50 text-emerald-900 border border-emerald-200'
                : 'bg-rose-50 text-rose-900 border border-rose-200'
            }`}
          >
            <span>{notice.text}</span>
            <button
              type="button"
              onClick={() => setNotice(null)}
              className="opacity-60 hover:opacity-100 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* =================================================================== */}
        {/* INLINE PAGE VIEW: ADD NEW SERVICE-SPECIFIC RECORD (NO FULL POPUP!)  */}
        {/* =================================================================== */}
        {viewMode === 'ADD_FORM' ? (
          <form suppressHydrationWarning
            onSubmit={handleCreateRecord}
            className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4 sm:p-6 space-y-5"
          >
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-200/80">
              <div>
                <h4 className="font-heading font-bold text-sm sm:text-base text-slate-900">
                  {editingRecordId ? `Edit ${cfg.addButtonLabel.replace(/^Log\s+/i, '')} Record` : cfg.formHeading}
                </h4>
                <p className="text-xs text-slate-500 mt-0.5">{cfg.formSubHeading}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  resetFormFields();
                  setViewMode('RECORDS');
                }}
                className="h-8 px-2.5 rounded-lg bg-white border border-slate-200 text-slate-600 hover:text-slate-900 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
                <span>Cancel</span>
              </button>
            </div>

            {/* Section 1: Service / Route / Vehicle */}
            <div className="bg-white rounded-xl border border-slate-200/90 p-4 space-y-3.5">
              <span className="text-xs font-bold text-slate-900 block">
                1. Service &amp; Schedule Details
              </span>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {listings.length > 0 && (
                  <div className="sm:col-span-2 lg:col-span-3">
                    <label className="text-xs font-medium text-slate-600 block mb-1">
                      {cfg.inventorySelectLabel}
                    </label>
                    <select suppressHydrationWarning
                      value={selectedListingId}
                      onChange={(e) => handleSelectListing(e.target.value)}
                      className="w-full h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-slate-900 outline-none focus:bg-white ${theme.ringFocus}"
                    >
                      <option value="">Choose from your published listings or enter custom below</option>
                      {listings.map((l) => (
                        <option key={l.id} value={l.id}>
                          {l.title} {l.regNumber ? `(${l.regNumber})` : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="sm:col-span-2 lg:col-span-1">
                  <label className="text-xs font-medium text-slate-700 block mb-1">
                    {resolvedItemLabel} *
                  </label>
                  <input suppressHydrationWarning
                    type="text"
                    required
                    value={customListingTitle}
                    onChange={(e) => setCustomListingTitle(e.target.value)}
                    placeholder={cfg.itemPlaceholder}
                    className="w-full h-10 px-3 rounded-xl bg-white border border-slate-200 text-xs text-slate-900 outline-none ${theme.ringFocus}"
                  />
                </div>

                <div>
                  <label className="text-xs font-medium text-slate-700 block mb-1">
                    Booking / Service Type
                  </label>
                  <select suppressHydrationWarning
                    value={tripType}
                    onChange={(e) => {
                      const nextMode = e.target.value;
                      setTripType(nextMode);
                      if (selectedListingId && !editingRecordId) {
                        const found = listings.find((l) => String(l.id) === String(selectedListingId));
                        const suggested = computeSuggestedRate(found, nextMode, seatsCount);
                        if (suggested) setAgreedAmountPkr(String(suggested));
                      }
                    }}
                    className="w-full h-10 px-3 rounded-xl bg-white border border-slate-200 text-xs font-medium text-slate-900 outline-none ${theme.ringFocus}"
                  >
                    {cfg.tripModes.map((m) => (
                      <option key={m.value} value={m.value}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>

                {cfg.showSeatsField ? (
                  <div>
                    <label className="text-xs font-medium text-slate-700 block mb-1">
                      {cfg.seatsLabel}
                    </label>
                    <input suppressHydrationWarning
                      type="number"
                      min={1}
                      max={100}
                      value={seatsCount}
                      onChange={(e) => {
                        const nextSeats = e.target.value;
                        setSeatsCount(nextSeats);
                        if (selectedListingId && !editingRecordId) {
                          const found = listings.find((l) => String(l.id) === String(selectedListingId));
                          const suggested = computeSuggestedRate(found, tripType, nextSeats);
                          if (suggested) setAgreedAmountPkr(String(suggested));
                        }
                      }}
                      className="w-full h-10 px-3 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-900 outline-none ${theme.ringFocus}"
                    />
                  </div>
                ) : showRegField ? (
                  <div>
                    <label className="text-xs font-medium text-slate-700 block mb-1">
                      {cfg.plateLabel}
                    </label>
                    <input suppressHydrationWarning
                      type="text"
                      value={vehicleRegNumber}
                      onChange={(e) => setVehicleRegNumber(e.target.value.toUpperCase())}
                      placeholder={cfg.platePlaceholder}
                      className="w-full h-10 px-3 rounded-xl bg-white border border-slate-200 text-xs font-mono text-slate-900 outline-none ${theme.ringFocus}"
                    />
                  </div>
                ) : null}

                {cfg.showSeatsField && showRegField && (
                  <div>
                    <label className="text-xs font-medium text-slate-700 block mb-1">
                      {cfg.plateLabel}
                    </label>
                    <input suppressHydrationWarning
                      type="text"
                      value={vehicleRegNumber}
                      onChange={(e) => setVehicleRegNumber(e.target.value.toUpperCase())}
                      placeholder={cfg.platePlaceholder}
                      className="w-full h-10 px-3 rounded-xl bg-white border border-slate-200 text-xs font-mono text-slate-900 outline-none ${theme.ringFocus}"
                    />
                  </div>
                )}

                {cfg.showRouteFields && (
                  <>
                    <div>
                      <label className="text-xs font-medium text-slate-700 block mb-1">
                        {cfg.originLabel}
                      </label>
                      <input suppressHydrationWarning
                        type="text"
                        value={originLocation}
                        onChange={(e) => setOriginLocation(e.target.value)}
                        placeholder={cfg.originPlaceholder}
                        className="w-full h-10 px-3 rounded-xl bg-white border border-slate-200 text-xs text-slate-900 outline-none ${theme.ringFocus}"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-medium text-slate-700 block mb-1">
                        {cfg.destLabel}
                      </label>
                      <input suppressHydrationWarning
                        type="text"
                        value={destinationLocation}
                        onChange={(e) => setDestinationLocation(e.target.value)}
                        placeholder={cfg.destPlaceholder}
                        className="w-full h-10 px-3 rounded-xl bg-white border border-slate-200 text-xs text-slate-900 outline-none ${theme.ringFocus}"
                      />
                    </div>
                  </>
                )}

                <div>
                  <label className="text-xs font-medium text-slate-700 block mb-1">
                    {cfg.startTimeLabel} *
                  </label>
                  <input suppressHydrationWarning
                    type="datetime-local"
                    required
                    value={handoverAt}
                    onChange={(e) => setHandoverAt(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-white border border-slate-200 text-xs text-slate-900 outline-none ${theme.ringFocus}"
                  />
                </div>

                <div>
                  <label className="text-xs font-medium text-slate-700 block mb-1">
                    {cfg.endTimeLabel} *
                  </label>
                  <input suppressHydrationWarning
                    type="datetime-local"
                    required
                    value={returnAt}
                    onChange={(e) => setReturnAt(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-white border border-slate-200 text-xs text-slate-900 outline-none ${theme.ringFocus}"
                  />
                </div>

                <div>
                  <label className="text-xs font-medium text-slate-700 block mb-1">
                    Booking Channel
                  </label>
                  <select suppressHydrationWarning
                    value={bookingSource}
                    onChange={(e) => setBookingSource(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-white border border-slate-200 text-xs font-medium text-slate-900 outline-none ${theme.ringFocus}"
                  >
                    <option value="WALK_IN_DIRECT">Direct / Walk-In</option>
                    <option value="WHATSAPP_DIRECT">WhatsApp Booking</option>
                    <option value="SHOWROOM_LINK">Public Showroom Link</option>
                    <option value="PHONE_CALL">Direct Phone Call</option>
                    <option value="REPEAT_CLIENT">Repeat Client</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Section 2: Customer / Passenger Details & Database Photo Uploads */}
            <div className="bg-white rounded-xl border border-slate-200/90 p-4 space-y-3.5">
              <span className="text-xs font-bold text-slate-900 block">
                2. {cfg.customerSectionTitle}
              </span>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <div>
                  <label className="text-xs font-medium text-slate-700 block mb-1">
                    {cfg.customerNameLabel} *
                  </label>
                  <input suppressHydrationWarning
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Full name"
                    className="w-full h-10 px-3 rounded-xl bg-white border border-slate-200 text-xs text-slate-900 outline-none ${theme.ringFocus}"
                  />
                </div>

                <div>
                  <label className="text-xs font-medium text-slate-700 block mb-1">
                    Mobile / WhatsApp Number *
                  </label>
                  <input suppressHydrationWarning
                    type="tel"
                    required
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="e.g. +92 300 1234567"
                    className="w-full h-10 px-3 rounded-xl bg-white border border-slate-200 text-xs text-slate-900 outline-none ${theme.ringFocus}"
                  />
                </div>

                <div>
                  <label className="text-xs font-medium text-slate-700 block mb-1">
                    National ID / Passport # <span className="text-slate-400">(Optional)</span>
                  </label>
                  <input suppressHydrationWarning
                    type="text"
                    value={customerCnic}
                    onChange={(e) => setCustomerCnic(e.target.value)}
                    placeholder="ID or Passport number"
                    className="w-full h-10 px-3 rounded-xl bg-white border border-slate-200 text-xs text-slate-900 outline-none ${theme.ringFocus}"
                  />
                </div>

                {cfg.requireLicense && (
                  <div>
                    <label className="text-xs font-medium text-slate-700 block mb-1">
                      Driving Licence # <span className="text-slate-400">(Optional)</span>
                    </label>
                    <input suppressHydrationWarning
                      type="text"
                      value={customerLicense}
                      onChange={(e) => setCustomerLicense(e.target.value)}
                      placeholder="Driving licence number"
                      className="w-full h-10 px-3 rounded-xl bg-white border border-slate-200 text-xs text-slate-900 outline-none ${theme.ringFocus}"
                    />
                  </div>
                )}

                <div className={cfg.requireLicense ? 'sm:col-span-2' : 'sm:col-span-2 lg:col-span-3'}>
                  <label className="text-xs font-medium text-slate-700 block mb-1">
                    Address / Notes on Customer <span className="text-slate-400">(Optional)</span>
                  </label>
                  <input suppressHydrationWarning
                    type="text"
                    value={customerAddress}
                    onChange={(e) => setCustomerAddress(e.target.value)}
                    placeholder="Street, area, city, or reference contact"
                    className="w-full h-10 px-3 rounded-xl bg-white border border-slate-200 text-xs text-slate-900 outline-none ${theme.ringFocus}"
                  />
                </div>
              </div>

              {/* Document & Proof Uploads (Staged in localStorage first, committed to Neon DB on Save!) */}
              <div className="pt-1">
                <span className="text-[11px] font-medium text-slate-500 block mb-2">
                  Optional Photo Attachments (Staged locally on selection &amp; saved permanently to database when you press Save · Max 3MB · Images, iPhone HEIC &amp; PDF)
                </span>
                <div
                  className={`grid grid-cols-1 ${
                    uploadSlots.length === 4 ? 'sm:grid-cols-2 lg:grid-cols-4' : 'sm:grid-cols-3'
                  } gap-2.5`}
                >
                  {uploadSlots.map((slot) => (
                    <div
                      key={slot.key}
                      className={`p-2.5 rounded-xl border transition flex items-center justify-between gap-2 ${
                        slot.url
                          ? theme.uploadedSlot
                          : `bg-slate-50/70 border-dashed border-slate-300 ${theme.hoverBorder} text-slate-700`
                      }`}
                    >
                      <label className="flex items-center gap-2 min-w-0 flex-1 cursor-pointer">
                        <Upload className={`w-4 h-4 ${theme.btnText} shrink-0`} />
                        <span className="text-xs font-medium truncate">
                          {uploadingSlot === slot.key
                            ? 'Staging locally...'
                            : slot.url
                            ? slot.url.startsWith('data:')
                              ? `✓ Ready (${slot.label})`
                              : `✓ ${slot.label}`
                            : slot.label}
                        </span>
                        <input suppressHydrationWarning
                          type="file"
                          accept="image/jpeg,image/png,image/webp,image/gif,image/avif,image/heic,image/heif,image/bmp,image/tiff,.heic,.heif,.avif,.bmp,.tif,.tiff,.pdf,application/pdf"
                          className="hidden"
                          disabled={uploadingSlot !== null}
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            e.target.value = '';
                            if (f) void handleUploadDoc(slot.key, f);
                          }}
                        />
                      </label>
                      {slot.url && (
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              setPreviewPhoto({
                                label: slot.label,
                                url: slot.url,
                              })
                            }
                            className={`w-7 h-7 rounded-lg overflow-hidden border ${theme.softBorder} bg-white shrink-0 cursor-pointer flex items-center justify-center`}
                            title="Preview staged photo"
                          >
                            {slot.url.startsWith('data:application/pdf') ? (
                              <FileText className={`w-3.5 h-3.5 ${theme.btnText}`} />
                            ) : (
                              <img src={slot.url} alt={slot.label} className="w-full h-full object-cover" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (slot.key === 'CNIC_FRONT') setCnicFrontUrl('');
                              if (slot.key === 'CNIC_BACK') setCnicBackUrl('');
                              if (slot.key === 'LICENSE') setLicenseDocUrl('');
                              if (slot.key === 'EXTRA') setExtraPhotoUrl('');
                              setStagedFileMeta((prev) => {
                                const next = { ...prev };
                                delete next[slot.key];
                                return next;
                              });
                            }}
                            className="text-slate-400 hover:text-rose-600 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Section 3: Payment & Notes */}
            <div className="bg-white rounded-xl border border-slate-200/90 p-4 space-y-3.5">
              <span className="text-xs font-bold text-slate-900 block">
                3. Pricing &amp; Payment Summary
              </span>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="text-xs font-medium text-slate-700 block mb-1">
                    {cfg.amountLabel} (PKR) *
                  </label>
                  <input suppressHydrationWarning
                    type="number"
                    min={0}
                    required
                    value={agreedAmountPkr}
                    onChange={(e) => setAgreedAmountPkr(e.target.value)}
                    placeholder="e.g. 5000"
                    className="w-full h-10 px-3 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-900 outline-none ${theme.ringFocus}"
                  />
                </div>

                <div>
                  <label className="text-xs font-medium text-slate-700 block mb-1">
                    Payment Status
                  </label>
                  <select suppressHydrationWarning
                    value={paymentStatus}
                    onChange={(e) => setPaymentStatus(e.target.value as any)}
                    className="w-full h-10 px-3 rounded-xl bg-white border border-slate-200 text-xs font-medium text-slate-900 outline-none ${theme.ringFocus}"
                  >
                    <option value="PAID">Paid in Full</option>
                    <option value="PARTIAL">Advance / Partial Paid</option>
                    <option value="UNPAID">Unpaid / Pay Later</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs font-medium text-slate-700 block mb-1">
                    Payment Method
                  </label>
                  <select suppressHydrationWarning
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-white border border-slate-200 text-xs font-medium text-slate-900 outline-none ${theme.ringFocus}"
                  >
                    <option value="CASH">Cash</option>
                    <option value="BANK_TRANSFER">Bank Transfer</option>
                    <option value="CARD">Card / Online</option>
                    <option value="EASYPAISA">Easypaisa</option>
                    <option value="JAZZCASH">JazzCash</option>
                  </select>
                </div>

                {paymentStatus === 'PARTIAL' && (
                  <div>
                    <label className="text-xs font-medium text-slate-700 block mb-1">
                      Advance Received (PKR)
                    </label>
                    <input suppressHydrationWarning
                      type="number"
                      min={0}
                      value={advancePaidPkr}
                      onChange={(e) => setAdvancePaidPkr(e.target.value)}
                      placeholder="e.g. 2000"
                      className="w-full h-10 px-3 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-900 outline-none ${theme.ringFocus}"
                    />
                  </div>
                )}

                {cfg.showDepositField && (
                  <div>
                    <label className="text-xs font-medium text-slate-700 block mb-1">
                      Security Deposit <span className="text-slate-400">(Optional)</span>
                    </label>
                    <input suppressHydrationWarning
                      type="number"
                      min={0}
                      value={securityDepositPkr}
                      onChange={(e) => setSecurityDepositPkr(e.target.value)}
                      placeholder="e.g. 10000"
                      className="w-full h-10 px-3 rounded-xl bg-white border border-slate-200 text-xs text-slate-900 outline-none ${theme.ringFocus}"
                    />
                  </div>
                )}

                <div className="sm:col-span-2 lg:col-span-4">
                  <label className="text-xs font-medium text-slate-700 block mb-1">
                    Remarks / Extra Notes <span className="text-slate-400">(Optional)</span>
                  </label>
                  <input suppressHydrationWarning
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder={cfg.notesPlaceholder}
                    className="w-full h-10 px-3 rounded-xl bg-white border border-slate-200 text-xs text-slate-900 outline-none ${theme.ringFocus}"
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  resetFormFields();
                  setViewMode('RECORDS');
                }}
                className="h-10 px-4 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving || uploadingSlot !== null}
                className={`h-10 px-6 rounded-xl ${theme.btnBg} disabled:opacity-50 text-white text-xs font-bold inline-flex items-center justify-center gap-2 shadow-2xs cursor-pointer transition`}
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>
                  {saving
                    ? 'Saving to Database...'
                    : editingRecordId
                    ? `Update ${cfg.addButtonLabel.replace(/^Log\s+/i, '')}`
                    : `Save ${cfg.addButtonLabel.replace(/^Log\s+/i, '')}`}
                </span>
              </button>
            </div>
          </form>
        ) : (
          <>
            {/* Monthly Accounting KPI Strip */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
              <div className={`p-3.5 rounded-xl ${theme.kpiCard}`}>
                <span className={`text-[11px] font-medium ${theme.kpiLabel} block`}>Total Revenue</span>
                <span className={`text-base sm:text-lg font-bold ${theme.btnText} mt-0.5 block`}>
                  PKR {Number(summary.totalRevenuePkr || 0).toLocaleString()}
                </span>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
                <span className="text-[11px] font-medium text-slate-500 block">Received</span>
                <span className="text-base sm:text-lg font-bold text-slate-900 mt-0.5 block">
                  PKR {Number(summary.totalCollectedPkr || 0).toLocaleString()}
                </span>
              </div>
              <div className="p-3.5 rounded-xl bg-amber-50/60 border border-amber-200/70">
                <span className="text-[11px] font-medium text-amber-800 block">Pending Balance</span>
                <span className="text-base sm:text-lg font-bold text-amber-900 mt-0.5 block">
                  PKR {Number(summary.pendingBalancePkr || 0).toLocaleString()}
                </span>
              </div>
              <div className="p-3.5 rounded-xl bg-sky-50/60 border border-sky-200/70">
                <span className="text-[11px] font-medium text-sky-800 block">
                  {isStaffView ? 'Active Records' : cfg.activeKpiLabel}
                </span>
                <span className="text-base sm:text-lg font-bold text-sky-900 mt-0.5 block">
                  {summary.activeOutCount} Active
                </span>
              </div>
            </div>

            {/* Search & Customer Finder Filters */}
            {viewMode === 'FINDER' ? (
              <div className="p-4 rounded-2xl bg-slate-900 text-white space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className={`text-xs font-semibold ${theme.darkAccentText} flex items-center gap-1.5`}>
                    <UserSearch className="w-4 h-4" />
                    <span>{cfg.finderTitle}</span>
                  </span>
                  {(incidentAtInput || incidentRegInput || searchQuery) && (
                    <button
                      type="button"
                      onClick={() => {
                        setIncidentAtInput('');
                        setIncidentRegInput('');
                        setSearchQuery('');
                      }}
                      className="text-xs font-medium text-slate-300 hover:text-white underline cursor-pointer"
                    >
                      Reset Filters
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div>
                    <label className="text-[11px] font-medium text-slate-300 block mb-1">
                      {cfg.finderTimeLabel}
                    </label>
                    <input suppressHydrationWarning
                      type="datetime-local"
                      value={incidentAtInput}
                      onChange={(e) => setIncidentAtInput(e.target.value)}
                      className="w-full h-10 px-3 rounded-xl bg-white text-slate-900 text-xs outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-medium text-slate-300 block mb-1">
                      Vehicle / Route / Plate #
                    </label>
                    <input suppressHydrationWarning
                      type="text"
                      value={incidentRegInput}
                      onChange={(e) => setIncidentRegInput(e.target.value)}
                      placeholder="Plate #, vehicle, or route..."
                      className="w-full h-10 px-3 rounded-xl bg-white text-slate-900 text-xs outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-medium text-slate-300 block mb-1">
                      Customer Name / Phone / ID
                    </label>
                    <input suppressHydrationWarning
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search customer, phone, or ID..."
                      className="w-full h-10 px-3 rounded-xl bg-white text-slate-900 text-xs outline-none"
                    />
                  </div>
                </div>
              </div>
            ) : (
              <div
                className={`grid grid-cols-1 ${
                  isStaffView ? 'sm:grid-cols-5' : 'sm:grid-cols-4'
                } gap-2`}
              >
                <div className="sm:col-span-2 relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-3.5" />
                  <input suppressHydrationWarning
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search customer, phone, ID, route, or plate..."
                    className="w-full h-10 pl-8 pr-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 outline-none ${theme.ringFocus} focus:bg-white"
                  />
                </div>

                {isStaffView && (
                  <select suppressHydrationWarning
                    value={staffCategoryFilter}
                    onChange={(e) => setStaffCategoryFilter(e.target.value)}
                    className="h-10 px-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-slate-800 outline-none ${theme.ringFocus}"
                  >
                    <option value="ALL">All Service Types</option>
                    <option value="RENT_A_CAR">Vehicle Rentals</option>
                    <option value="CITY_TO_CITY">Intercity Trips</option>
                    <option value="PICK_AND_DROP">Commuter Shuttles</option>
                    <option value="HOME_SHIFTING">Moving &amp; Cargo</option>
                    <option value="HIRE_A_DRIVER">Driver Duties</option>
                  </select>
                )}

                <div className="flex items-center gap-1">
                  <input suppressHydrationWarning
                    type="month"
                    value={monthFilter}
                    onChange={(e) => setMonthFilter(e.target.value)}
                    title={monthFilter ? `Filtering month ${monthFilter}` : 'Showing All Lifetime Records'}
                    className="flex-1 min-w-0 h-10 px-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-slate-800 outline-none"
                  />
                  {monthFilter ? (
                    <button
                      type="button"
                      onClick={() => setMonthFilter('')}
                      title="Show All-Time Lifetime Records"
                      className="h-10 px-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-[11px] font-bold text-slate-700 shrink-0 cursor-pointer"
                    >
                      All Time
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setMonthFilter(currentMonth)}
                      title="Filter to This Month"
                      className="h-10 px-2.5 rounded-xl border border-emerald-200 bg-emerald-50/70 hover:bg-emerald-100 text-[10px] font-bold text-emerald-800 shrink-0 cursor-pointer whitespace-nowrap"
                    >
                      All Time ✓
                    </button>
                  )}
                </div>

                <div className="flex gap-1.5">
                  <select suppressHydrationWarning
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className="flex-1 h-10 px-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-slate-800 outline-none"
                  >
                    <option value="ALL">All Records &amp; Bookings</option>
                    <option value="ONLINE_CONFIRMED">Online Confirmed Bookings</option>
                    <option value="ACTIVE">{cfg.activeStatusLabel}</option>
                    <option value="RETURNED">{cfg.completedStatusLabel}</option>
                    <option value="OVERDUE">Overdue</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => void fetchLedger()}
                    aria-label="Refresh records"
                    className="w-10 h-10 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-600 flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                  </button>
                </div>
              </div>
            )}

            {/* Records List */}
            {loading && records.length === 0 ? (
              <div className="space-y-2.5">
                {[1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="p-4 rounded-2xl border border-slate-200 animate-pulse space-y-2"
                  >
                    <div className="flex justify-between">
                      <div className="h-4 w-44 bg-slate-200 rounded" />
                      <div className="h-4 w-20 bg-slate-200 rounded" />
                    </div>
                    <div className="h-3 w-64 bg-slate-100 rounded" />
                  </div>
                ))}
              </div>
            ) : records.length === 0 ? (
              <div className="py-9 px-4 text-center rounded-2xl bg-slate-50/70 border border-dashed border-slate-200 space-y-2.5">
                <p className="text-xs font-semibold text-slate-800">
                  {viewMode === 'FINDER'
                    ? 'No matching customer record found for the selected date, time, or search filter.'
                    : cfg.emptyRecordsTitle}
                </p>
                {(!isStaffView || Boolean(partnerIdFilter)) && (
                  <>
                    <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
                      {cfg.emptyRecordsHint}
                    </p>
                    <div className="pt-1">
                      <button
                        type="button"
                        onClick={() => setViewMode('ADD_FORM')}
                        className={`h-9 px-4 rounded-xl ${theme.btnBg} text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer`}
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>{cfg.addButtonLabel}</span>
                      </button>
                    </div>
                  </>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                {records.map((r) => {
                  const rowCfg = getServiceConfig(r.service_category || serviceCategory);
                  const agreed = Number(r.agreed_amount_pkr || 0);
                  const paid =
                    r.payment_status === 'PAID' ? agreed : Number(r.advance_paid_pkr || 0);
                  const due = Math.max(0, agreed - paid);
                  const isCompleted = r.rental_status === 'RETURNED';

                  return (
                    <div
                      key={r.id}
                      className="p-4 rounded-2xl border border-slate-200/90 bg-white hover:border-slate-300 transition space-y-3 text-xs shadow-2xs"
                    >
                      <div className="flex items-start justify-between gap-2.5">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-mono text-[10px] font-semibold px-2 py-0.5 rounded-md bg-slate-100 text-slate-700">
                              {r.record_ref}
                            </span>
                            {r.booking_source === 'MARKETPLACE' ? (
                              <span className="px-2 py-0.5 rounded-md bg-emerald-600 text-white text-[10px] font-bold inline-flex items-center gap-1">
                                <ShieldCheck className="w-3 h-3" />
                                <span>Online Confirmed Booking</span>
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[10px] font-semibold">
                                {String(r.booking_source || 'DIRECT').replace(/_/g, ' ')}
                              </span>
                            )}
                            {isStaffView && (
                              <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-[#0B6B4F] text-[10px] font-semibold">
                                {categoryBadgeLabel(r.service_category)}
                              </span>
                            )}
                            {r.trip_type && (
                              <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[10px] font-medium">
                                {String(r.trip_type).replace(/_/g, ' ')}
                              </span>
                            )}
                            {r.seats_count && (
                              <span className="px-2 py-0.5 rounded-md bg-sky-50 text-sky-800 text-[10px] font-semibold inline-flex items-center gap-1">
                                <Users className="w-3 h-3" />
                                <span>{r.seats_count} Seats</span>
                              </span>
                            )}
                            {r.vehicle_reg_number && (
                              <span className="font-mono text-[10px] font-semibold px-2 py-0.5 rounded-md bg-slate-900 text-white">
                                {r.vehicle_reg_number}
                              </span>
                            )}
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                                isCompleted
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-sky-100 text-sky-800'
                              }`}
                            >
                              {isCompleted ? rowCfg.completedStatusLabel : rowCfg.activeStatusLabel}
                            </span>
                            {isStaffView && (
                              <span className="px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-800 text-[10px] font-semibold">
                                Partner: {r.partner_business_name || r.partner_name || 'Partner'}
                              </span>
                            )}
                          </div>

                          <h4 className="font-heading font-bold text-sm text-slate-900 mt-1.5">
                            {r.listing_title}
                          </h4>

                          {(r.origin_location || r.destination_location) && (
                            <p className="text-xs text-slate-600 mt-0.5 flex items-center gap-1 flex-wrap">
                              <MapPin className={`w-3.5 h-3.5 ${theme.btnText} shrink-0`} />
                              <span>
                                {r.origin_location || 'Origin'} → {r.destination_location || 'Destination'}
                              </span>
                            </p>
                          )}
                        </div>

                        <div className="text-right shrink-0">
                          <span className={`font-heading font-bold text-sm sm:text-base ${theme.btnText} block`}>
                            PKR {agreed.toLocaleString()}
                          </span>
                          <span
                            className={`text-[11px] font-semibold ${
                              due > 0 ? 'text-amber-700' : 'text-emerald-700'
                            }`}
                          >
                            {due > 0
                              ? `Balance: PKR ${due.toLocaleString()}`
                              : `${r.payment_method} · Paid`}
                          </span>
                        </div>
                      </div>

                      {/* Customer Details & Schedule Grid */}
                      <div className="p-3 rounded-xl bg-slate-50/80 border border-slate-200/70 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div className="space-y-0.5">
                          <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400 block">
                            Customer / Passenger
                          </span>
                          <div className="font-semibold text-slate-900 flex items-center gap-1.5 flex-wrap">
                            <User className={`w-3.5 h-3.5 ${theme.btnText}`} />
                            <span>{r.customer_name}</span>
                            <span className="font-mono text-slate-600">({r.customer_phone})</span>
                          </div>
                          {(r.customer_cnic || r.customer_license) && (
                            <div className="text-[11px] text-slate-500 font-mono">
                              {r.customer_cnic ? `ID: ${r.customer_cnic}` : ''}
                              {r.customer_cnic && r.customer_license ? ' · ' : ''}
                              {r.customer_license ? `Licence: ${r.customer_license}` : ''}
                            </div>
                          )}
                          {r.customer_address && (
                            <p className="text-[11px] text-slate-500 truncate">{r.customer_address}</p>
                          )}
                        </div>

                        <div className="space-y-0.5">
                          <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400 block">
                            Schedule &amp; Notes
                          </span>
                          <p className="text-[11px] text-slate-700 flex items-center gap-1">
                            <Clock className="w-3 h-3 text-emerald-600 shrink-0" />
                            <span>
                              <strong>Start:</strong> {formatDateTime(r.handover_at)}
                            </span>
                          </p>
                          <p className="text-[11px] text-slate-700 flex items-center gap-1">
                            <Calendar className="w-3 h-3 text-sky-600 shrink-0" />
                            <span>
                              <strong>End:</strong> {formatDateTime(r.actual_returned_at || r.return_at)}
                            </span>
                          </p>
                          <p className="text-[10px] text-slate-400">
                            {r.booking_source === 'MARKETPLACE' && r.service_details?.confirmedAt
                              ? `Confirmed: ${formatDateTime(r.service_details.confirmedAt)}`
                              : `Logged: ${formatDateTime(r.created_at)}`}
                          </p>
                          {r.notes && (
                            <p className="text-[11px] text-slate-500 truncate">Note: {r.notes}</p>
                          )}
                        </div>
                      </div>

                      {/* Uploaded Photos & Actions */}
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {r.cnic_front_url && (
                            <button
                              type="button"
                              onClick={() => setPreviewPhoto({ label: `${r.customer_name} — ID Front`, url: r.cnic_front_url! })}
                              className="h-7 px-2.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-[11px] font-medium inline-flex items-center gap-1 transition cursor-pointer"
                            >
                              <Eye className={`w-3 h-3 ${theme.btnText}`} />
                              <span>ID Front</span>
                            </button>
                          )}
                          {r.cnic_back_url && (
                            <button
                              type="button"
                              onClick={() => setPreviewPhoto({ label: `${r.customer_name} — ID Back`, url: r.cnic_back_url! })}
                              className="h-7 px-2.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-[11px] font-medium inline-flex items-center gap-1 transition cursor-pointer"
                            >
                              <Eye className={`w-3 h-3 ${theme.btnText}`} />
                              <span>ID Back</span>
                            </button>
                          )}
                          {r.license_doc_url && (
                            <button
                              type="button"
                              onClick={() => setPreviewPhoto({ label: `${r.customer_name} — Driving Licence`, url: r.license_doc_url! })}
                              className={`h-7 px-2.5 rounded-lg ${theme.badgePill} text-[11px] font-medium inline-flex items-center gap-1 transition cursor-pointer`}
                            >
                              <Eye className="w-3 h-3" />
                              <span>Licence</span>
                            </button>
                          )}
                          {r.extra_photo_url && (
                            <button
                              type="button"
                              onClick={() => setPreviewPhoto({ label: `${r.customer_name} — ${rowCfg.extraUploadLabel}`, url: r.extra_photo_url! })}
                              className="h-7 px-2.5 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-800 text-[11px] font-medium inline-flex items-center gap-1 transition cursor-pointer"
                            >
                              <Eye className="w-3 h-3" />
                              <span>{rowCfg.extraUploadLabel.split('/')[0].trim() || 'Proof'}</span>
                            </button>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5 flex-wrap ml-auto">
                          <button
                            type="button"
                            onClick={() => setInspectRecord(r)}
                            className={`h-8 px-2.5 rounded-lg border ${theme.softBorder} ${theme.badgePill} font-semibold text-[11px] inline-flex items-center gap-1 cursor-pointer`}
                          >
                            <Eye className="w-3 h-3" />
                            <span>View Full Log</span>
                          </button>
                          <a
                            href={`tel:${r.customer_phone}`}
                            className="h-8 px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-[11px] inline-flex items-center gap-1"
                          >
                            <Phone className={`w-3 h-3 ${theme.btnText}`} />
                            <span>Call</span>
                          </a>
                          <a
                            href={`https://wa.me/${r.customer_phone.replace(/\D/g, '')}`}
                            target="_blank"
                            rel="noreferrer"
                            className="h-8 px-2.5 rounded-lg bg-[#25D366] hover:bg-[#1EBE5D] text-white font-semibold text-[11px] inline-flex items-center gap-1"
                          >
                            <WhatsAppIcon className="w-3 h-3 fill-white" />
                            <span>WhatsApp</span>
                          </a>
                          <button
                            type="button"
                            onClick={() => handleOpenEditRecord(r)}
                            className="h-8 px-2.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800 font-semibold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Edit3 className="w-3 h-3" />
                            <span>Edit</span>
                          </button>
                          {!isCompleted && (
                            <button
                              type="button"
                              onClick={() => void handleMarkCompleted(r)}
                              className={`h-8 px-2.5 rounded-lg ${theme.btnBg} text-white font-semibold text-[11px] inline-flex items-center gap-1 cursor-pointer`}
                            >
                              <CheckCircle2 className="w-3 h-3" />
                              <span>{rowCfg.completeActionLabel}</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>

      {/* Full Permanent Record & Photo Gallery Detail Modal */}
      {inspectRecord && (
        <div
          className="fixed inset-0 z-[75] flex items-end sm:items-center justify-center bg-slate-950/75 backdrop-blur-xs p-0 sm:p-4"
          onClick={() => setInspectRecord(null)}
        >
          <div
            className="rido-app-sheet bg-white rounded-t-3xl sm:rounded-3xl border border-slate-200 shadow-2xl w-full sm:max-w-2xl max-h-[90dvh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 bg-slate-900 text-white flex items-start justify-between gap-3 shrink-0">
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded bg-white/15 text-white">
                    {inspectRecord.record_ref}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-[10px] font-bold uppercase">
                    {inspectRecord.booking_source === 'MARKETPLACE'
                      ? 'Online Confirmed Booking'
                      : 'Lifetime Partner Log'}
                  </span>
                </div>
                <h4 className="font-heading font-extrabold text-base text-white truncate">
                  {inspectRecord.listing_title}
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setInspectRecord(null)}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 sm:p-5 overflow-y-auto space-y-4 text-xs text-slate-800">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-50 p-3.5 rounded-2xl border border-slate-200/80">
                <div className="space-y-1">
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Customer / Passenger</span>
                  <p className="font-bold text-sm text-slate-900">{inspectRecord.customer_name}</p>
                  <p className="font-mono text-slate-700">{inspectRecord.customer_phone}</p>
                  {inspectRecord.customer_cnic && <p className="font-mono text-slate-600">ID / CNIC: {inspectRecord.customer_cnic}</p>}
                  {inspectRecord.customer_license && <p className="font-mono text-slate-600">Licence: {inspectRecord.customer_license}</p>}
                  {inspectRecord.customer_address && <p className="text-slate-600">Address: {inspectRecord.customer_address}</p>}
                </div>
                <div className="space-y-1">
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Schedule &amp; Payment</span>
                  <p><strong>Start:</strong> {formatDateTime(inspectRecord.handover_at)}</p>
                  <p><strong>End:</strong> {formatDateTime(inspectRecord.actual_returned_at || inspectRecord.return_at)}</p>
                  <p><strong>Logged / Confirmed:</strong> {formatDateTime(inspectRecord.service_details?.confirmedAt || inspectRecord.created_at)}</p>
                  {inspectRecord.vehicle_reg_number && <p><strong>Plate #:</strong> <span className="font-mono">{inspectRecord.vehicle_reg_number}</span></p>}
                  {(inspectRecord.origin_location || inspectRecord.destination_location) && (
                    <p><strong>Route:</strong> {inspectRecord.origin_location || '—'} → {inspectRecord.destination_location || '—'}</p>
                  )}
                  <p className="pt-1 font-bold text-slate-900">
                    Total: PKR {Number(inspectRecord.agreed_amount_pkr || 0).toLocaleString()} ({inspectRecord.payment_status} · {inspectRecord.payment_method})
                  </p>
                </div>
              </div>

              {inspectRecord.notes && (
                <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200/80 text-slate-800">
                  <span className="text-[10px] font-bold uppercase text-amber-800 block mb-0.5">Notes &amp; Booking Remarks</span>
                  <p>{inspectRecord.notes}</p>
                </div>
              )}

              {/* Embedded Photo Gallery */}
              {(() => {
                const rowCfg = getServiceConfig(inspectRecord.service_category || serviceCategory);
                const docs = [
                  inspectRecord.cnic_front_url ? { label: 'ID Front Photo', url: inspectRecord.cnic_front_url } : null,
                  inspectRecord.cnic_back_url ? { label: 'ID Back Photo', url: inspectRecord.cnic_back_url } : null,
                  inspectRecord.license_doc_url ? { label: 'Driving Licence', url: inspectRecord.license_doc_url } : null,
                  inspectRecord.extra_photo_url ? { label: rowCfg.extraUploadLabel, url: inspectRecord.extra_photo_url } : null,
                ].filter(Boolean) as { label: string; url: string }[];

                return docs.length > 0 ? (
                  <div className="space-y-2">
                    <span className="text-[10px] font-bold uppercase text-slate-500 block">
                      Attached Photos &amp; Documents ({docs.length})
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {docs.map((doc) => (
                        <div
                          key={doc.label}
                          onClick={() => setPreviewPhoto({ label: `${inspectRecord.customer_name} — ${doc.label}`, url: doc.url })}
                          className="rounded-2xl border border-slate-200 overflow-hidden bg-slate-100 cursor-pointer group"
                        >
                          <div className="aspect-[16/10] bg-slate-100 overflow-hidden flex items-center justify-center">
                            <img
                              src={doc.url}
                              alt={doc.label}
                              className="w-full h-full object-cover group-hover:scale-105 transition duration-200"
                            />
                          </div>
                          <div className="px-3 py-2 bg-white flex items-center justify-between text-[11px] font-bold text-slate-800">
                            <span>{doc.label}</span>
                            <span className={theme.btnText}>Tap to Enlarge</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="p-3 rounded-xl bg-slate-50 border border-dashed border-slate-200 text-center text-slate-500">
                    No optional ID/proof photos were attached to this record. (You can tap Edit anytime to attach photos.)
                  </div>
                );
              })()}
            </div>

            <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-2 shrink-0">
              <span className="text-[11px] text-slate-500 font-medium">
                🔒 Lifetime archived record — permanently stored in database
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const target = inspectRecord;
                    setInspectRecord(null);
                    handleOpenEditRecord(target);
                  }}
                  className="h-9 px-3.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-800 text-xs font-bold cursor-pointer"
                >
                  Edit / Add Photos
                </button>
                <button
                  type="button"
                  onClick={() => setInspectRecord(null)}
                  className={`h-9 px-4 rounded-xl ${theme.btnBg} text-white text-xs font-bold cursor-pointer`}
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Compact In-App Photo Attachment Viewer */}
      {previewPhoto && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/75 backdrop-blur-xs p-4"
          onClick={() => setPreviewPhoto(null)}
        >
          <div
            className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-lg overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 bg-slate-900 text-white flex items-center justify-between gap-2">
              <span className="text-xs font-bold truncate">{previewPhoto.label}</span>
              <div className="flex items-center gap-2 shrink-0">
                {!previewPhoto.url.startsWith('data:') && (
                  <a
                    href={previewPhoto.url}
                    target="_blank"
                    rel="noreferrer"
                    className={`text-[11px] font-semibold ${theme.darkAccentText} hover:underline inline-flex items-center gap-1`}
                  >
                    <span>Open Original</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => setPreviewPhoto(null)}
                  className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
            <div className="p-3 bg-slate-100 flex items-center justify-center max-h-[75vh] overflow-auto">
              <img
                src={previewPhoto.url}
                alt={previewPhoto.label}
                className="max-h-[68vh] w-auto rounded-xl object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
