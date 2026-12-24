'use client';

import React, { useState, useEffect, useRef, useMemo } from 'react';
import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { RangeCalendarModal } from '@/components/search/RangeCalendarModal';
import { resolveFallbackVehicleWebp } from '@/components/ui/VehicleShowcaseVisual';
import {
  DetailPageSkeleton,
  primeInstantEntity,
  readInstantEntity,
} from '@/lib/instantTransitCache';
import { useUiPreferences } from '@/app/context/UiPreferencesContext';
import { formatShortHumanDate } from '@/data/uiCopy';
import { AppHeader } from '@/components/AppHeader';
import { AppFooter } from '@/components/AppFooter';
import { MobileNavBar } from '@/components/MobileNavBar';
import { recordLead, recordClickEvent } from '@/data/activityTracker';
import { getActiveUser, setActiveUser, isListingPaused } from '@/data/userAuth';
import { CARS_DATA } from '@/data/marketplaceData';
import {
  setPendingWishlist,
  consumeWishlistToast,
  saveWishlistItem,
  removeWishlistItem,
  isItemInWishlist,
} from '@/data/wishlist';
import { getApiBaseUrl } from '@/lib/api';
import { getYouTubeCleanLoopEmbedUrl } from '@/lib/youtubeHelper';
import { startOrOpenConversation, getWhatsAppTargetUrl } from '@/data/chatEngine';
import { getStoreSlugForOwner } from '@/data/storefrontEngine';
import { useCountry } from '@/app/context/CountryContext';
import { WhatsAppIcon } from '@/components/WhatsAppIcon';
import { BlueVerifiedBadge } from '@/components/BlueVerifiedBadge';
import {
  DETAIL_PAGE_CANVAS_CLASS,
  DETAIL_CARD_CLASS,
  UnifiedHostCard,
  UnifiedAccordionCard,
  UnifiedMobileStickyBar,
} from '@/components/UnifiedDetailKit';
import {
  getRenterDocRequirement,
  isMasterDocAskEnabled,
  DocRequirement,
} from '@/data/docRules';
import {
  ShieldCheck,
  MapPin,
  Lock,
  Upload,
  CheckCircle2,
  AlertCircle,
  Phone,
  MessageSquare,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Users,
  Fuel,
  Gauge,
  Briefcase,
  Calendar,
  CalendarCheck,
  Zap,
  X,
  Sparkles,
  Info,
  Car,
  Key,
  Check,
  Clock,
  Award,
  Layers,
  Shield,
  Compass,
  FileText,
  Heart,
  Share2,
} from 'lucide-react';

interface VehicleDetail {
  id: string;
  ref: string;
  title: string;
  category: string;
  bodyType?: string;
  year: number;
  city: string;
  area: string;
  dailyRate: number;
  dailyRateWithDriver: number;
  weeklyRate?: number;
  monthlyRate?: number;
  mileageDaily?: string;
  mileageWeekly?: string;
  mileageMonthly?: string;
  extraKmRate?: string;
  extraKmRateNum?: number;
  serviceScope?: 'BOTH' | 'WITH_DRIVER' | 'WITHOUT_DRIVER';
  fuelIncluded?: boolean;
  fuelKmAllowance?: string;
  insuranceIncluded?: boolean;
  insuranceType?: string;
  deposit?: number;
  transmission: string;
  fuelType: string;
  engineCapacity?: string;
  horsepower?: string;
  seats: number;
  doors?: number;
  bags: string;
  minAge?: number;
  exteriorColor?: string;
  interiorColor?: string;
  interiorFeatures?: string[];
  safetyFeatures?: string[];
  exteriorFeatures?: string[];
  comfortFeatures?: string[];
  infotainmentFeatures?: string[];
  features: string[];
  description: string;
  images: string[];
  youtubeUrl?: string;
  hostName: string;
  hostPhone: string;
  hostWhatsapp: string;
  hostResponseTime?: string;
  ownerId?: string;
  isVerified?: boolean;
  isFeatured?: boolean;
  isTopTrusted?: boolean;
}

const VEHICLE_CATALOG: Record<string, VehicleDetail> = {
  'l-1': {
    id: 'l-1',
    ref: 'LST-480853',
    title: 'Honda Civic Oriel Turbo 2024',
    category: 'Sedan',
    bodyType: 'Executive Sedan',
    year: 2024,
    city: 'Islamabad',
    area: 'Centaurus Mall, F-8',
    dailyRate: 14000,
    dailyRateWithDriver: 16500,
    weeklyRate: 88000,
    monthlyRate: 310000,
    mileageDaily: '250 km / day',
    mileageWeekly: '1,750 km / week',
    mileageMonthly: '5,500 km / month',
    extraKmRate: 'PKR 25 / km',
    extraKmRateNum: 25,
    serviceScope: 'BOTH',
    insuranceIncluded: true,
    insuranceType: 'Comprehensive Insurance Included',
    deposit: 30000,
    transmission: 'Automatic (CVT)',
    fuelType: 'Petrol',
    engineCapacity: '1.5L VTEC Turbo',
    horsepower: '178 HP',
    seats: 5,
    doors: 4,
    bags: '3 large bags',
    minAge: 21,
    exteriorColor: 'Crystal Black Pearl',
    interiorColor: 'Black Leather',
    interiorFeatures: [
      'Premium Black Leather Upholstery',
      'Dual-Zone Automatic Climate Control AC',
      'Rear Passenger Air Conditioning Vents',
      '8-Way Power Adjustable Driver Seat',
      'Ambient LED Footwell Lighting',
      'Leather-Wrapped Steering Wheel',
    ],
    safetyFeatures: [
      'Multi-Angle Rearview Camera with Dynamic Guidelines',
      'Front & Rear Ultrasonic Parking Sensors',
      'Vehicle Stability Assist (VSA) with Traction Control',
      'Anti-Lock Braking System (ABS) with EBD & Brake Assist',
      '6 SRS Airbags (Dual Front, Side & Curtain)',
      'ISOFIX Child Seat Anchors',
      'Hill Start Assist (HSA)',
    ],
    exteriorFeatures: [
      '17-Inch Dual-Tone Diamond Cut Alloy Wheels',
      'Full LED Headlights with Daytime Running Lights (DRLs)',
      'Electric Tilt & Slide Sunroof',
      'Power-Folding Heated Side Mirrors with LED Indicators',
      'Aerodynamic Shark Fin Antenna',
    ],
    comfortFeatures: [
      'Push Button Engine Start / Stop',
      'Smart Keyless Entry & Remote Trunk Release',
      'Cruise Control with Steering Controls',
      'Steering-Mounted Paddle Shifters',
      'Tilt & Telescopic Steering Column',
    ],
    infotainmentFeatures: [
      '9-Inch Advanced Display Audio Touchscreen',
      'Wireless Apple CarPlay & Android Auto',
      'Bluetooth Hands-Free Calling & Audio Streaming',
      'Wireless Smartphone Fast Charging Pad',
      'High-Fidelity 8-Speaker Audio System',
      'Front & Rear Dual USB Fast Charging Ports',
    ],
    features: [
      'Dual Zone Climate Control AC',
      'Sunroof & Cruise Control',
      'Front & Rear Dashcam',
      'Apple CarPlay & Android Auto',
      'Comprehensive Insurance Included',
    ],
    description:
      'Well kept 2024 Civic Oriel Turbo, serviced exclusively at authorized dealership every 5,000 km. Comes with full fuel tank, pristine leather interior, tinted privacy windows, and child seat on advance request. Strict non-smoking policy inside the vehicle.',
    images: [
      'https://images.unsplash.com/photo-1621007947382-bb3c3994e3fb?auto=format&fit=crop&w=1200&q=80',
    ],
    hostName: 'Kashif Motors Islamabad',
    hostPhone: '+92 300 1234567',
    hostWhatsapp: '923001234567',
    hostResponseTime: 'Replies in ~5 minutes',
  },
  'l-2': {
    id: 'l-2',
    ref: 'LST-065123',
    title: 'Toyota Corolla Altis Grande 1.8 2024',
    category: 'Sedan',
    bodyType: 'Sedan',
    year: 2024,
    city: 'Lahore',
    area: 'Gulberg III, Main Boulevard',
    dailyRate: 11000,
    dailyRateWithDriver: 13500,
    weeklyRate: 69000,
    monthlyRate: 245000,
    mileageDaily: '250 km / day',
    mileageWeekly: '1,750 km / week',
    mileageMonthly: '5,000 km / month',
    extraKmRate: 'PKR 20 / km',
    extraKmRateNum: 20,
    serviceScope: 'BOTH',
    insuranceIncluded: true,
    insuranceType: 'Comprehensive Insurance Included',
    deposit: 25000,
    transmission: 'Automatic (7-Speed Super CVT-i)',
    fuelType: 'Petrol',
    engineCapacity: '1.8L Dual VVT-i',
    horsepower: '138 HP',
    seats: 5,
    doors: 4,
    bags: '3 large bags',
    minAge: 21,
    exteriorColor: 'Super White',
    interiorColor: 'Beige & Black',
    interiorFeatures: [
      'High-Grade Leather / Fabric Combination Seats',
      'Digital Climate Control Air Conditioning',
      'Rear Passenger Center Armrest with Cup Holders',
      'Chilled Storage Glove Box',
    ],
    safetyFeatures: [
      'Reverse Camera with Guidance Assist',
      'Front & Rear Parking Sonar Sensors',
      'Vehicle Stability Control (VSC)',
      'ABS + EBD with Emergency Brake Assist',
      'Dual Front Airbags',
      'Immobilizer Anti-Theft Security System',
    ],
    exteriorFeatures: [
      '16-Inch Factory Alloy Rims with Brand New Tyres',
      'Bi-Beam LED Headlights with DRLs',
      'Electric Sunroof',
      'Electrically Retractable Side Mirrors',
      'Rear Trunk Lip Spoiler',
    ],
    comfortFeatures: [
      'Push Start & Smart Keyless Entry',
      'Paddle Shifters behind Steering Wheel',
      'Cruise Control for Highway Driving',
      'Steering Wheel Audio & Phone Controls',
    ],
    infotainmentFeatures: [
      '9-Inch Touchscreen Android Infotainment System',
      'Bluetooth Hands-Free & Media Connectivity',
      'Pre-Installed Google Maps Navigation',
      'Front & Rear High-Speed USB Chargers',
    ],
    features: [
      'Automatic Climate Control',
      'Paddle Shifters',
      'Rear Camera & Parking Sensors',
      'Alloy Rims & Brand New Tyres',
      'Motorway M-2 Tag Active',
    ],
    description:
      'Executive family sedan in immaculate condition. Clean exterior and interior, regularly sanitized. Ideal for city corporate meetings or Lahore-Islamabad motorway travel. Fully insured with 24/7 roadside assistance.',
    images: [
      'https://images.unsplash.com/photo-1623869675781-80aa31012a5a?auto=format&fit=crop&w=1200&q=80',
    ],
    hostName: 'Lahore Premier Car Rentals',
    hostPhone: '+92 321 4455667',
    hostWhatsapp: '923214455667',
    hostResponseTime: 'Replies in ~8 minutes',
  },
  'l-3': {
    id: 'l-3',
    ref: 'LST-381920',
    title: 'Suzuki Alto VXL AGS 2024',
    category: 'Economy',
    bodyType: 'Compact Hatchback',
    year: 2024,
    city: 'Karachi',
    area: 'Clifton Block 4 / Shahrah-e-Faisal',
    dailyRate: 3500,
    dailyRateWithDriver: 5500,
    weeklyRate: 22000,
    monthlyRate: 78000,
    mileageDaily: '200 km / day',
    mileageWeekly: '1,400 km / week',
    mileageMonthly: '4,500 km / month',
    extraKmRate: 'PKR 15 / km',
    extraKmRateNum: 15,
    serviceScope: 'BOTH',
    insuranceIncluded: true,
    insuranceType: 'Standard Fleet Insurance Included',
    deposit: 15000,
    transmission: 'Automatic (AGS)',
    fuelType: 'Petrol (22+ km/L)',
    engineCapacity: '660cc R06A',
    horsepower: '39 HP',
    seats: 4,
    doors: 5,
    bags: '1 large bag + 1 small bag',
    minAge: 21,
    exteriorColor: 'Cerulean Blue Pearl',
    interiorColor: 'Grey & Charcoal',
    interiorFeatures: [
      'Chilled Air Conditioning & Heating',
      'Power Windows & Central Locking System',
      'Electronic Power Steering (EPS)',
      'Foldable Rear Bench Seat for Extra Luggage',
    ],
    safetyFeatures: [
      'Anti-Lock Braking System (ABS)',
      'Dual Front Airbags (Driver & Passenger)',
      'Immobilizer Anti-Theft Key',
      'High-Mount LED Stop Lamp',
    ],
    exteriorFeatures: [
      '13-Inch Wheels with Full Wheel Caps',
      'Electrically Retractable Side Mirrors',
      'Modern Aerodynamic Front Grille',
    ],
    comfortFeatures: [
      'Automatic Auto Gear Shift (AGS)',
      'Cup Holders and Door Storage Pockets',
      'Digital Multi-Information Fuel Economy Meter',
    ],
    infotainmentFeatures: [
      '7-Inch Touchscreen Infotainment System',
      'Bluetooth Hands-Free Calling & Audio',
      'Front Stereo Speakers with USB Port',
    ],
    features: [
      'Super Fuel Saver (20+ km/L)',
      'Auto Gear Shift (AGS)',
      'Chilled Air Conditioning',
      'Bluetooth Touchscreen Audio',
      'Karachi City Easy Parking',
    ],
    description:
      'Brand new 2024 Suzuki Alto VXL AGS. Maximum fuel economy in Karachi traffic (20-22 km/litre). Extremely clean interior, dealer maintained. Perfect for city commutes, office meetings, and family visits. Available for self-drive or with professional driver.',
    images: [
      'https://images.unsplash.com/photo-1541899481282-d53bffe3c35d?w=800&auto=format&fit=crop&q=80',
    ],
    hostName: 'Ahmed Executive Motors',
    hostPhone: '+92 321 4455667',
    hostWhatsapp: '923214455667',
    hostResponseTime: 'Replies in ~3 minutes',
    ownerId: 'usr-karachi-lister',
  },
  'l-4': {
    id: 'l-4',
    ref: 'LST-890214',
    title: 'Toyota Fortuner Legender 2.8 4x4 2024',
    category: 'SUV',
    bodyType: 'Luxury 4x4 SUV',
    year: 2024,
    city: 'Islamabad',
    area: 'F-7 Markaz, Jinnah Super',
    dailyRate: 25000,
    dailyRateWithDriver: 28500,
    weeklyRate: 165000,
    monthlyRate: 590000,
    mileageDaily: '200 km / day',
    mileageWeekly: '1,400 km / week',
    mileageMonthly: '4,500 km / month',
    extraKmRate: 'PKR 35 / km',
    extraKmRateNum: 35,
    serviceScope: 'BOTH',
    insuranceIncluded: true,
    insuranceType: 'Full Comprehensive Insurance Included',
    deposit: 50000,
    transmission: 'Automatic (6-Speed with Sequential)',
    fuelType: 'Diesel (Turbo)',
    engineCapacity: '2.8L 1GD-FTV Turbo Diesel',
    horsepower: '201 HP',
    seats: 7,
    doors: 5,
    bags: '4 large bags',
    minAge: 25,
    exteriorColor: 'Dual-Tone Pearl White & Black Roof',
    interiorColor: 'Maroon & Black Premium Leather',
    features: [
      '4x4 Off-Road Capabilities',
      '360 Degree Camera',
      '7 Seater Capacity',
      'Handsfree Power Tailgate',
      'JBL Sound System',
    ],
    description:
      'Brand new 2024 Fortuner Legender 2.8 4x4. The ultimate vehicle for VIP northern areas travel (Naran, Hunza, Skardu) or executive delegations in Islamabad. Captain option includes certified mountain drivers.',
    images: [
      'https://images.unsplash.com/photo-1533473359331-0135ef1b58bf?auto=format&fit=crop&w=1200&q=80',
    ],
    hostName: 'Capital Fleet Hub',
    hostPhone: '+92 333 5599182',
    hostWhatsapp: '923335599182',
    hostResponseTime: 'Replies in ~3 minutes',
    ownerId: 'usr-isb-lister',
  },
};

function resolveCatalogItem(id: string): VehicleDetail | null {
  if (VEHICLE_CATALOG[id]) {
    return VEHICLE_CATALOG[id];
  }

  const found = CARS_DATA.find((c) => c.id === id);
  if (found) {
    const rate = found.priceNum || (Number(found.price?.replace(/\D/g, '')) || 7000);
    return {
      id: found.id,
      ref: `LST-${found.id.toUpperCase()}`,
      title: found.name,
      category: found.category || 'Sedan',
      bodyType: found.category || 'Standard',
      year: 2024,
      city: found.city || 'Karachi',
      area: `${found.city} Central Hub`,
      dailyRate: rate,
      dailyRateWithDriver: rate + 2500,
      weeklyRate: rate * 6,
      monthlyRate: rate * 22,
      serviceScope: 'BOTH',
      insuranceIncluded: true,
      insuranceType: 'Standard Fleet Insurance Included',
      deposit: Math.min(30000, rate * 3),
      transmission: found.specs?.includes('Manual') ? 'Manual' : 'Automatic',
      fuelType: 'Petrol',
      seats: found.name.toLowerCase().includes('hiace') ? 14 : found.name.toLowerCase().includes('fortuner') ? 7 : 5,
      doors: 4,
      bags: '2 large bags',
      features: [
        'Chilled Air Conditioning & Heating',
        'Fuel Efficient Engine',
        'Clean & Sanitized Interior',
        'Direct Host Support',
      ],
      description: `Clean and well-maintained ${found.name} in ${found.city}. Available for daily, weekly, or monthly rental with direct host support.`,
      images: [found.image || 'https://images.unsplash.com/photo-1541899481282-d53bffe3c35d?w=800&auto=format&fit=crop&q=80'],
      hostName: found.owner || 'Fleet Host',
      hostPhone: found.phone || '+92 300 1234567',
      hostWhatsapp: (found.whatsapp || '923001234567').replace(/\D/g, ''),
      hostResponseTime: 'Replies in ~5 minutes',
      ownerId: found.owner,
    };
  }

  return null;
}

function hydrateInstantCarSnapshot(listingId: string): VehicleDetail | null {
  const staticMatch = resolveCatalogItem(listingId);
  if (staticMatch) return staticMatch;

  const snap = readInstantEntity<any>('car', listingId);
  if (!snap) return null;

  const daily = Number(snap.daily_rate_pkr || snap.dailyRate || snap.priceNum || 5000);
  const rawScope = String(snap.service_scope || snap.serviceScope || '').toUpperCase();
  const scope: 'BOTH' | 'WITH_DRIVER' | 'WITHOUT_DRIVER' =
    rawScope === 'WITH_DRIVER' || rawScope === 'WITH_DRIVER_ONLY'
      ? 'WITH_DRIVER'
      : rawScope === 'WITHOUT_DRIVER' || rawScope === 'SELF_DRIVE'
      ? 'WITHOUT_DRIVER'
      : snap.with_driver || snap.withDriver
      ? 'BOTH'
      : 'WITHOUT_DRIVER';

  const gallery: string[] = Array.isArray(snap.image_gallery) && snap.image_gallery.length > 0
    ? snap.image_gallery
    : Array.isArray(snap.images) && snap.images.length > 0
    ? snap.images
    : snap.image
    ? [String(snap.image)]
    : [resolveFallbackVehicleWebp(`${snap.category || 'Sedan'} ${snap.title || snap.name || ''}`)];

  const specParts = String(snap.specs || '').split('·').map((s) => s.trim());
  return {
    id: String(snap.id || listingId),
    ref: String(snap.registration_number || snap.registrationNumber || `LST-${String(listingId).slice(0, 8).toUpperCase()}`),
    title: String(snap.title || snap.name || 'Vehicle'),
    category: String(snap.category || 'Sedan'),
    bodyType: String(snap.category || 'Standard'),
    year: Number(snap.model_year || specParts[0]) || 2024,
    city: String(snap.city || 'Karachi'),
    area: String(snap.pickup_address || `${snap.city || 'Karachi'} Fleet Hub`),
    dailyRate: daily,
    dailyRateWithDriver: Number(snap.with_driver_rate_pkr) > 0 ? Number(snap.with_driver_rate_pkr) : daily + 2500,
    weeklyRate: Number(snap.weekly_rate_pkr) > 0 ? Number(snap.weekly_rate_pkr) : undefined,
    monthlyRate: Number(snap.monthly_rate_pkr) > 0 ? Number(snap.monthly_rate_pkr) : undefined,
    serviceScope: scope,
    fuelIncluded: false,
    insuranceIncluded: true,
    insuranceType: 'Comprehensive Insurance Included',
    deposit: 25000,
    transmission: String(snap.transmission || specParts[1] || 'Automatic'),
    fuelType: String(snap.fuel_type || specParts[2] || 'Petrol'),
    seats: Number(snap.seats) > 0 ? Number(snap.seats) : 5,
    doors: 4,
    bags: '2 large bags',
    features: ['Chilled Air Conditioning', 'Comprehensive Insurance Included', 'Direct Host Fleet Support'],
    description: String(
      snap.description || `Fleet listing on GoRido: ${snap.title || snap.name || 'Vehicle'} in ${snap.city || 'Karachi'}.`
    ),
    images: gallery,
    youtubeUrl: snap.youtube_url ? String(snap.youtube_url) : undefined,
    hostName: String(snap.business_name || snap.owner_name || snap.owner || 'Fleet Partner'),
    hostPhone: String(snap.owner_phone || snap.phone || '+92 300 1234567'),
    hostWhatsapp: String(snap.owner_phone || snap.whatsapp || snap.phone || '923001234567').replace(/\D/g, ''),
    hostResponseTime: 'Replies in ~5 minutes',
    ownerId: snap.owner_id ? String(snap.owner_id) : undefined,
    isVerified: Boolean(snap.is_verified_partner ?? snap.isVerified),
    isFeatured: Boolean(snap.is_featured || snap.ad_tier === 'FEATURED' || snap.isFeaturedDb),
    isTopTrusted: Boolean(snap.is_top_trusted ?? snap.isTopTrusted),
  };
}

export default function ListingDetailPage() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { t, lang } = useUiPreferences();
  const listingId = (params?.id as string) || '';

  // Synchronously hydrate on client navigation from in-memory cache so click-through from any feed is 0ms without SSR mismatch!
  const [car, setCar] = useState<VehicleDetail | null>(() =>
    typeof window !== 'undefined' && !(window as any).__GORIDO_SSR_SEED__
      ? hydrateInstantCarSnapshot(listingId)
      : resolveCatalogItem(listingId)
  );
  const [isResolving, setIsResolving] = useState<boolean>(() =>
    typeof window !== 'undefined' && !(window as any).__GORIDO_SSR_SEED__
      ? !hydrateInstantCarSnapshot(listingId)
      : !resolveCatalogItem(listingId)
  );
  const [mounted, setMounted] = useState(false);

  React.useLayoutEffect(() => {
    setMounted(true);
    const snap = hydrateInstantCarSnapshot(listingId);
    if (snap) {
      setCar(snap);
      setIsResolving(false);
    }
  }, [listingId]);
  const [showVideo, setShowVideo] = useState(false);
  const [showAllPhotos, setShowAllPhotos] = useState(false);
  const [activePhotoIndex, setActivePhotoIndex] = useState(0);

  // Dynamically resolve listing from catalog, custom lister fleet, or Neon DB
  useEffect(() => {
    if (typeof window === 'undefined') return;

    // 1. Check static or catalog resolution
    const resolved = resolveCatalogItem(listingId);
    if (resolved && resolved.id === listingId) {
      setCar(resolved);
      setIsResolving(false);
      return;
    }

    const instantSnap = hydrateInstantCarSnapshot(listingId);
    if (instantSnap) {
      setCar(instantSnap);
      setIsResolving(false);
    } else {
      setIsResolving(true);
    }

    // 2. Scan localStorage for custom lister vehicles
    try {
      const keys = Object.keys(localStorage).filter((k) => k.startsWith('safarpk_fleet_'));
      for (const k of keys) {
        const raw = localStorage.getItem(k);
        if (raw) {
          const list = JSON.parse(raw);
          const found = list.find((v: any) => v.id === listingId);
          if (found) {
            setCar({
              id: found.id,
              ref: found.reg || 'Direct Reservation',
              title: found.title,
              category: found.category || 'Sedan',
              bodyType: found.bodyType || found.category || 'Standard Sedan',
              year: found.year || 2024,
              city: found.city || 'Islamabad',
              area: found.location || 'Fleet Office',
              dailyRate: found.dailyRate || 5000,
              dailyRateWithDriver:
                found.withDriverRate || (found.dailyRate ? found.dailyRate + 2500 : 7500),
              weeklyRate: found.weeklyRate ? Number(found.weeklyRate) : undefined,
              monthlyRate: found.monthlyRate ? Number(found.monthlyRate) : undefined,
              mileageDaily: found.mileageDaily || undefined,
              mileageWeekly: found.mileageWeekly || undefined,
              mileageMonthly: found.mileageMonthly || undefined,
              extraKmRate: found.extraKmRate || undefined,
              extraKmRateNum:
                found.extraKmRateNum !== undefined && found.extraKmRateNum !== ''
                  ? Number(found.extraKmRateNum)
                  : found.extraKmRate
                  ? Number(String(found.extraKmRate).replace(/\D/g, '')) || undefined
                  : undefined,
              serviceScope: found.serviceScope || 'BOTH',
              fuelIncluded: !!found.fuelIncluded,
              fuelKmAllowance: found.fuelKmAllowance || undefined,
              insuranceIncluded: found.insuranceIncluded ?? true,
              insuranceType: found.insuranceType || 'Comprehensive Insurance Included',
              deposit:
                found.deposit !== undefined && found.deposit !== '' && Number(found.deposit) > 0
                  ? Number(found.deposit)
                  : undefined,
              transmission: found.transmission || 'Automatic',
              fuelType: found.fuelType || 'Petrol',
              engineCapacity: found.engineCapacity,
              horsepower: found.horsepower,
              seats: found.seats || 5,
              doors: found.doors || 4,
              bags: found.bags || '2 large bags',
              minAge: found.minAge ? Number(found.minAge) : 21,
              exteriorColor: found.exteriorColor,
              interiorColor: found.interiorColor,
              interiorFeatures: found.interiorFeatures,
              safetyFeatures: found.safetyFeatures,
              exteriorFeatures: found.exteriorFeatures,
              comfortFeatures: found.comfortFeatures,
              infotainmentFeatures: found.infotainmentFeatures,
              features: found.features || [
                found.transmission || 'Automatic',
                'Air Conditioning & Heating',
                'Comprehensive Insurance Included',
              ],
              description:
                found.description ||
                `Clean and well maintained ${found.title}. Available for daily, weekly, or monthly rental with direct host support.`,
              images: Array.isArray(found.images) && found.images.length > 0
                ? found.images
                : found.img
                  ? [found.img]
                  : [
                      'https://images.unsplash.com/photo-1621007947382-bb3c3994e3fb?w=600&auto=format&fit=crop&q=80',
                    ],
              youtubeUrl: found.youtubeUrl || undefined,
              hostName: found.shopName || 'Fleet Host',
              hostPhone: found.phone || '+92 300 1234567',
              hostWhatsapp: (found.phone || '923001234567').replace(/\D/g, ''),
              hostResponseTime: 'Replies in ~8 minutes',
            });
            setIsResolving(false);
            return;
          }
        }
      }
    } catch (e) {}

    // 3. Dynamic lookup from Neon DB endpoint if UUID or custom DB listing
    fetch(`/api/listings/${listingId}`, { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && data.success && data.listing) {
          const l = data.listing;
          const specs = l.listing_specs && typeof l.listing_specs === 'object' ? l.listing_specs : {};
          const rawScope = String(l.service_scope || l.service_mode || specs.serviceScope || '').toUpperCase();
          const hydratedScope: 'BOTH' | 'WITH_DRIVER' | 'WITHOUT_DRIVER' =
            rawScope === 'WITH_DRIVER'
              ? 'WITH_DRIVER'
              : rawScope === 'WITHOUT_DRIVER' || rawScope === 'SELF_DRIVE'
              ? 'WITHOUT_DRIVER'
              : rawScope === 'BOTH'
              ? 'BOTH'
              : l.with_driver === true
              ? 'BOTH'
              : 'WITHOUT_DRIVER';
          const daily = Number(l.daily_rate_pkr) || 5000;
          const driverRate =
            Number(l.with_driver_rate_pkr) > 0
              ? Number(l.with_driver_rate_pkr)
              : Number(specs.withDriverRate) > 0
              ? Number(specs.withDriverRate)
              : daily + 2500;
          const weekly =
            Number(l.weekly_rate_pkr) > 0
              ? Number(l.weekly_rate_pkr)
              : Number(specs.weeklyRate) > 0
              ? Number(specs.weeklyRate)
              : undefined;
          const monthly =
            Number(l.monthly_rate_pkr) > 0
              ? Number(l.monthly_rate_pkr)
              : Number(specs.monthlyRate) > 0
              ? Number(specs.monthlyRate)
              : undefined;
          const seatsCount =
            Number(l.seats) > 0
              ? Number(l.seats)
              : Number(l.seating_capacity) > 0
              ? Number(l.seating_capacity)
              : Number(specs.seats) > 0
              ? Number(specs.seats)
              : 5;
          const hydratedFeatures =
            Array.isArray(l.features) && l.features.length > 0
              ? l.features
              : Array.isArray(specs.features) && specs.features.length > 0
              ? specs.features
              : [
                  'Chilled Air Conditioning',
                  'Comprehensive Insurance Included',
                  'Direct Host Fleet Support',
                ];
          setCar({
            id: l.id,
            ref: l.registration_number || `LST-${l.id.slice(0, 8).toUpperCase()}`,
            title: l.title,
            category: l.category || 'Sedan',
            bodyType: specs.bodyType || l.category || 'Standard',
            year: l.model_year || 2024,
            city: l.city || 'Karachi',
            area: l.pickup_address || `${l.city} Fleet Hub`,
            dailyRate: daily,
            dailyRateWithDriver: driverRate,
            weeklyRate: weekly,
            monthlyRate: monthly,
            mileageDaily: specs.mileageDaily || undefined,
            mileageWeekly: specs.mileageWeekly || undefined,
            mileageMonthly: specs.mileageMonthly || undefined,
            extraKmRate: specs.extraKmRate || undefined,
            extraKmRateNum:
              specs.extraKmRateNum !== undefined && specs.extraKmRateNum !== ''
                ? Number(specs.extraKmRateNum)
                : specs.extraKmRate
                ? Number(String(specs.extraKmRate).replace(/\D/g, '')) || undefined
                : undefined,
            serviceScope: hydratedScope,
            fuelIncluded: Boolean(specs.fuelIncluded),
            fuelKmAllowance: specs.fuelKmAllowance || undefined,
            insuranceIncluded: specs.insuranceIncluded ?? true,
            insuranceType: specs.insuranceType || 'Comprehensive Insurance Included',
            deposit:
              specs.deposit !== undefined && specs.deposit !== '' && Number(specs.deposit) >= 0
                ? Number(specs.deposit)
                : 25000,
            transmission: l.transmission || 'Automatic',
            fuelType: l.fuel_type || 'Petrol',
            engineCapacity: specs.engineCapacity || undefined,
            horsepower: specs.horsepower || undefined,
            seats: seatsCount,
            doors: Number(specs.doors) > 0 ? Number(specs.doors) : 4,
            bags: specs.bags || '2 large bags',
            minAge: Number(specs.minAge) > 0 ? Number(specs.minAge) : undefined,
            exteriorColor: l.color || specs.exteriorColor || undefined,
            interiorColor: specs.interiorColor || undefined,
            interiorFeatures: Array.isArray(specs.interiorFeatures) ? specs.interiorFeatures : undefined,
            safetyFeatures: Array.isArray(specs.safetyFeatures) ? specs.safetyFeatures : undefined,
            exteriorFeatures: Array.isArray(specs.exteriorFeatures) ? specs.exteriorFeatures : undefined,
            comfortFeatures: Array.isArray(specs.comfortFeatures) ? specs.comfortFeatures : undefined,
            infotainmentFeatures: Array.isArray(specs.infotainmentFeatures) ? specs.infotainmentFeatures : undefined,
            features: hydratedFeatures,
            description: l.description || `Fleet listing on GoRido: ${l.title} in ${l.city}. Well maintained and ready for booking.`,
            images: Array.isArray(l.image_gallery) && l.image_gallery.length > 0
              ? l.image_gallery
              : ['https://images.unsplash.com/photo-1541899481282-d53bffe3c35d?w=800&auto=format&fit=crop&q=80'],
            youtubeUrl: l.youtube_url || undefined,
            hostName: l.business_name || l.owner_name || 'Fleet Partner',
            hostPhone: l.owner_phone || '+92 300 1234567',
            hostWhatsapp: (l.owner_phone || '923001234567').replace(/\D/g, ''),
            hostResponseTime: 'Replies in ~5 minutes',
            ownerId: l.owner_id,
            isVerified: Boolean(l.is_verified_partner),
            isFeatured: Boolean(l.is_featured || l.ad_tier === 'FEATURED'),
            isTopTrusted: Boolean(l.is_top_trusted),
          });
          primeInstantEntity('car', String(l.id), l);
        }
      })
      .catch(() => {})
      .finally(() => setIsResolving(false));
  }, [listingId]);

  // Track listing VIEW in Neon DB analytics (once per loaded listing ID)
  const trackedViewIdRef = useRef<string | null>(null);
  useEffect(() => {
    if (!car?.id || trackedViewIdRef.current === car.id) return;
    trackedViewIdRef.current = car.id;
    fetch('/api/track-click', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      keepalive: true,
      body: JSON.stringify({
        ctaType: 'VIEW',
        listingId: car.id,
        listingTitle: car.title,
        listerPhone: car.hostPhone,
        listerName: car.hostName,
        listerId: car.ownerId || '',
        category: 'CAR_RENTAL',
        city: car.city,
      }),
    }).catch(() => {});
  }, [car?.id]);

  const [withDriver, setWithDriver] = useState(car?.serviceScope === 'WITH_DRIVER');
  const [hostPhoneRevealed, setHostPhoneRevealed] = useState(false);
  const [specsOpen, setSpecsOpen] = useState(false);
  const [featuresOpen, setFeaturesOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [policiesOpen, setPoliciesOpen] = useState(false);

  const scrollToBooking = () => {
    handleBookVehicleClick();
  };

  useEffect(() => {
    if (car?.serviceScope === 'WITH_DRIVER') {
      setWithDriver(true);
    } else if (car?.serviceScope === 'WITHOUT_DRIVER') {
      setWithDriver(false);
    }
  }, [car?.serviceScope]);

  const pickupInputRef = useRef<HTMLInputElement>(null);
  const returnInputRef = useRef<HTMLInputElement>(null);

  const [todayStr, setTodayStr] = useState<string>('');
  const [pickupDate, setPickupDate] = useState<string>('');
  const [returnDate, setReturnDate] = useState<string>('');
  const [calendarOpen, setCalendarOpen] = useState<boolean>(false);

  useEffect(() => {
    const now = new Date();
    const tStr = now.toISOString().split('T')[0];
    const d = new Date(now);
    d.setDate(d.getDate() + 2);
    const rStr = d.toISOString().split('T')[0];
    setTodayStr(tStr);
    const urlFrom = searchParams?.get('from') || '';
    const urlTo = searchParams?.get('to') || '';
    setPickupDate((prev) => urlFrom || prev || tStr);
    setReturnDate((prev) => urlTo || prev || rStr);
  }, [searchParams]);

  const daysCount = useMemo(() => {
    if (!pickupDate || !returnDate) return 1;
    const p = new Date(pickupDate + 'T00:00:00').getTime();
    const r = new Date(returnDate + 'T00:00:00').getTime();
    const diff = Math.ceil((r - p) / (1000 * 60 * 60 * 24));
    return Math.max(1, isNaN(diff) ? 1 : diff);
  }, [pickupDate, returnDate]);

  const formatDisplayDate = (dStr: string) => {
    if (!dStr) return '';
    const d = new Date(dStr + 'T00:00:00');
    if (isNaN(d.getTime())) return dStr;
    return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  };

  const [step, setStep] = useState<number>(0); // 0: Review, 1: Details & Verification
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('+92 300 ');
  const [customerNote, setCustomerNote] = useState('');
  const [savedInfoLoaded, setSavedInfoLoaded] = useState(false);

  // Self-drive Licence Upload State
  const [licenceUploaded, setLicenceUploaded] = useState(false);
  const [licenceUploading, setLicenceUploading] = useState(false);
  const [licenceFileName, setLicenceFileName] = useState('');
  const [licenceDocUrl, setLicenceDocUrl] = useState('');
  const [ocrLicenceNumber, setOcrLicenceNumber] = useState('');
  const [ocrExpiry, setOcrExpiry] = useState('');
  const [cnicNumber, setCnicNumber] = useState('');
  const [validationError, setValidationError] = useState('');

  // Wishlist & Share State (Page 8 Specification)
  const [isSaved, setIsSaved] = useState(false);
  const [shareNotice, setShareNotice] = useState<string | null>(null);

  useEffect(() => {
    try {
      if (typeof window === 'undefined' || !car) return;
      setIsSaved(isItemInWishlist(car.id));

      const toast = consumeWishlistToast();
      if (toast) {
        setShareNotice(toast);
        setTimeout(() => setShareNotice(null), 3000);
      }
    } catch (e) {}
  }, [car?.id]);

  const handleToggleSave = () => {
    if (!car) return;
    const user = getActiveUser();
    if (!user) {
      const currentUrl = typeof window !== 'undefined' ? (window.location.pathname + window.location.search) : `/listing/${car.id}`;
      setPendingWishlist({
        id: car.id,
        category: 'car',
        title: car.title,
        name: car.title,
        specs: `${car.transmission} · ${car.year} · ${car.seats} seats`,
        city: car.city,
        rate: `PKR ${car.dailyRate.toLocaleString()} / day`,
        price: `PKR ${car.dailyRate.toLocaleString()} / day`,
        href: `/listing/${car.id}`,
      }, currentUrl);
      window.location.href = `/login?returnUrl=${encodeURIComponent(currentUrl)}&pendingWishlist=1`;
      return;
    }

    try {
      if (isSaved) {
        removeWishlistItem(car.id);
        setIsSaved(false);
        setShareNotice('Removed from saved items');
      } else {
        saveWishlistItem({
          id: car.id,
          category: 'car',
          title: car.title,
          name: car.title,
          specs: `${car.transmission} · ${car.year} · ${car.seats} seats`,
          city: car.city,
          rate: `PKR ${car.dailyRate.toLocaleString()} / day`,
          price: `PKR ${car.dailyRate.toLocaleString()} / day`,
          href: `/listing/${car.id}`,
        });
        setIsSaved(true);
        setShareNotice('Saved to your wishlist! ❤️');
      }
      setTimeout(() => setShareNotice(null), 3000);
    } catch (e) {}
  };

  const handleShareListing = async () => {
    if (!car) return;
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://rido.pk';
    const shareUrl = `${origin}/listing/${car.id}`;
    if (typeof navigator !== 'undefined' && (navigator as any).share) {
      try {
        await (navigator as any).share({
          title: `${car.title} on GoRido`,
          text: `Check out this ${car.title} for rent in ${car.city} on GoRido!`,
          url: shareUrl,
        });
        return;
      } catch (e) {}
    }
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      await navigator.clipboard.writeText(shareUrl);
      setShareNotice('Link copied to clipboard!');
      setTimeout(() => setShareNotice(null), 2500);
    }
  };

  // Populate active user info if logged in or previously saved
  useEffect(() => {
    const user = getActiveUser();
    let hasLoaded = false;
    if (user && user.name) {
      setCustomerName(user.name);
      setCustomerPhone(user.phone || '+92 300 ');
      if (user.nationalId) setCnicNumber(user.nationalId);
      if (user.licenseNumber) {
        setLicenceUploaded(true);
        setLicenceFileName('account_verified_licence.jpg');
        setOcrLicenceNumber(user.licenseNumber);
        setOcrExpiry('14 Oct 2028');
      }
      hasLoaded = true;
    } else {
      try {
        const raw = localStorage.getItem('safarpk_saved_customer_info');
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed?.name) setCustomerName(parsed.name);
          if (parsed?.phone) setCustomerPhone(parsed.phone);
          if (parsed?.cnic) setCnicNumber(parsed.cnic);
          if (parsed?.licence) {
            setLicenceUploaded(true);
            setLicenceFileName('saved_verified_licence.jpg');
            setOcrLicenceNumber(parsed.licence);
            setOcrExpiry(parsed.licenceExpiry || '14 Oct 2028');
          }
          hasLoaded = true;
        }
      } catch (e) {}
    }
    setSavedInfoLoaded(hasLoaded);
  }, []);

  // Dynamic Country & Document Requirements from Super Admin Matrix
  const { country, formatPrice } = useCountry();
  const isPakistan = country?.code === 'PK';
  const countryCode = country?.code || 'PK';
  const [docReqs, setDocReqs] = useState({
    licence: getRenterDocRequirement(countryCode, 'licence'),
    id: getRenterDocRequirement(countryCode, 'id'),
    masterAsk: isMasterDocAskEnabled(),
  });

  useEffect(() => {
    const updateRules = () => {
      setDocReqs({
        licence: getRenterDocRequirement(countryCode, 'licence'),
        id: getRenterDocRequirement(countryCode, 'id'),
        masterAsk: isMasterDocAskEnabled(),
      });
    };
    updateRules();
    window.addEventListener('safarpk_doc_rules_updated', updateRules);
    return () => window.removeEventListener('safarpk_doc_rules_updated', updateRules);
  }, [countryCode]);

  const effectiveLicenceReq: DocRequirement = docReqs.masterAsk
    ? docReqs.licence.requirement
    : 'Off';
  const effectiveIdReq: DocRequirement = docReqs.masterAsk
    ? docReqs.id.requirement
    : 'Off';
  const licenceDocTitle = docReqs.licence.docName || 'Driving licence';
  const idDocTitle = docReqs.id.docName || 'National ID (CNIC)';

  // Document satisfaction check
  const areDocumentsSatisfied = () => {
    if (withDriver) return true;

    if (effectiveLicenceReq === 'Upload' && !licenceUploaded) return false;
    if (effectiveLicenceReq === 'Type it' && !ocrLicenceNumber.trim()) return false;

    if (effectiveIdReq === 'Type it') {
      const digits = cnicNumber.replace(/\D/g, '');
      if (countryCode === 'PK' && digits.length !== 13) return false;
      if (!cnicNumber.trim()) return false;
    } else if (effectiveIdReq === 'Upload') {
      if (!cnicNumber.trim() && !licenceUploaded) return false;
    }

    return true;
  };

  const formatPKR = (v: number) => formatPrice(v);

  const calculateTotal = () => {
    if (!car) return 0;
    const baseDaily = withDriver ? car.dailyRateWithDriver : car.dailyRate;
    return baseDaily * daysCount;
  };

  // CNIC formatting helper (35202-1234567-1)
  const handleCnicChange = (raw: string) => {
    const digits = raw.replace(/\D/g, '').slice(0, 13);
    let formatted = digits;
    if (digits.length > 5 && digits.length <= 12) {
      formatted = `${digits.slice(0, 5)}-${digits.slice(5)}`;
    } else if (digits.length > 12) {
      formatted = `${digits.slice(0, 5)}-${digits.slice(5, 12)}-${digits.slice(12, 13)}`;
    }
    setCnicNumber(formatted);
  };

  // Real Driving Licence File Upload to /api/upload
  const handleRealLicenceUpload = async (file: File) => {
    if (!getActiveUser()) {
      const currentPath = typeof window !== 'undefined' ? window.location.pathname : `/listing/${listingId}`;
      router.push(`/login?redirect=${encodeURIComponent(currentPath)}`);
      return;
    }
    setLicenceUploading(true);
    setValidationError('');
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('folder', 'safarpk/documents');
      fd.append('documentType', 'LICENSE');
      if (ocrLicenceNumber.trim()) {
        fd.append('documentNumber', ocrLicenceNumber.trim());
      }
      const res = await fetch('/api/upload', {
        method: 'POST',
        credentials: 'include',
        body: fd,
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.secureUrl) {
        setValidationError(data?.error || 'Could not upload driving licence. Please try again.');
        return;
      }
      setLicenceDocUrl(String(data.secureUrl));
      setLicenceFileName(file.name);
      setLicenceUploaded(true);
    } catch {
      setValidationError('Network error while uploading driving licence.');
    } finally {
      setLicenceUploading(false);
    }
  };

  const handleBookVehicleClick = () => {
    if (!car) return;
    const user = getActiveUser();
    if (!user) {
      const currentPath = typeof window !== 'undefined' ? window.location.pathname : `/listing/${car.id}`;
      router.push(`/login?redirect=${encodeURIComponent(currentPath)}`);
      return;
    }
    if (car.ownerId && user.id === car.ownerId) {
      router.push('/inbox');
      return;
    }
    recordClickEvent({
      clickType: 'BOOKING_CLICK',
      targetId: car.id,
      targetTitle: car.title,
      targetCategory: 'CAR_RENTAL',
      targetOwnerId: car.ownerId,
      targetOwnerName: car.hostName,
      targetOwnerPhone: car.hostPhone,
      city: car.city,
    });
    setStep(1);
  };

  const handleDirectHostCall = () => {
    if (!car) return;
    recordLead({
      providerId: car.ownerId,
      listingId: car.id,
      listingTitle: car.title,
      listerPhone: car.hostPhone,
      targetOwnerId: car.ownerId,
      targetOwnerName: car.hostName,
      targetOwnerPhone: car.hostPhone,
      customerCity: car.city,
      type: 'DIRECT_CALL',
      notes: `Direct phone call initiated from vehicle page for ${car.title}`,
    });

    const isMobile =
      typeof window !== 'undefined' &&
      (window.innerWidth < 768 ||
        /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
          navigator.userAgent
        ));
    const isAlreadyRevealed = hostPhoneRevealed;
    setHostPhoneRevealed(true);

    if (isAlreadyRevealed || isMobile) {
      window.location.href = `tel:${car.hostPhone.replace(/[^0-9+]/g, '')}`;
    }
  };

  const handleDirectChat = () => {
    if (!car) return;
    const user = getActiveUser();
    if (!user) {
      const currentPath = typeof window !== 'undefined' ? window.location.pathname : `/listing/${car.id}`;
      router.push(`/login?redirect=${encodeURIComponent(currentPath)}`);
      return;
    }

    if (car.ownerId && user.id === car.ownerId) {
      router.push('/inbox');
      return;
    }

    recordClickEvent({
      clickType: 'CHAT_CLICK',
      targetId: car.id,
      targetTitle: car.title,
      targetCategory: 'CAR_RENTAL',
      targetOwnerId: car.ownerId,
      targetOwnerName: car.hostName,
      targetOwnerPhone: car.hostPhone,
      city: car.city,
    });

    const dayRate = formatPrice(car.dailyRate);
    const convId = startOrOpenConversation({
      currentUser: user,
      partnerId: car.ownerId || 'usr-lister-1',
      partnerName: car.hostName,
      partnerRole: 'LISTER',
      partnerPhone: car.hostWhatsapp || car.hostPhone || '+92 300 1234567',
      about: `Rental Inquiry for ${car.title} (${car.city})`,
      bookingMetadata: {
        category: 'rent_a_car',
        customerName: user.name,
        customerPhone: user.phone,
        customerCity: user.city || car.city,
        providerName: car.hostName,
        providerManager: car.hostName,
        providerPhone: car.hostWhatsapp || car.hostPhone || '+92 300 1234567',
        itemName: car.title,
        pickupDate: pickupDate,
        returnDate: returnDate,
        duration: `${daysCount} days`,
        totalEstimate: dayRate + ' /day',
        serviceMode: withDriver ? 'With Captain' : 'Self-Drive',
        bookingRef: `CAR-${Math.floor(10000 + Math.random() * 90000)}`,
      },
      initialGreeting: `Assalam-o-Alaikum ${car.hostName}! I am interested in renting your ${car.title} in ${car.city}. Is it available?`,
    });

    router.push(`/inbox?conv=${convId}`);
  };

  const handleInstantWhatsAppChat = () => {
    if (!car) return;
    recordLead({
      providerId: car.ownerId,
      listingId: car.id,
      listingTitle: car.title,
      listerPhone: car.hostPhone,
      targetOwnerId: car.ownerId,
      targetOwnerName: car.hostName,
      targetOwnerPhone: car.hostPhone,
      customerCity: car.city,
      type: 'WHATSAPP',
      notes: `Instant direct WhatsApp inquiry without login for ${car.title}`,
    });
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://rido.pk';
    const listingUrl = `${origin}/listing/${car.id}`;
    const dayRate = formatPrice(car.dailyRate);
    const weekRate = formatPrice(Math.round(car.dailyRate * 6.5));
    const monthRate = formatPrice(Math.round(car.dailyRate * 24));
    const serviceMode = withDriver ? (isPakistan ? 'with driver' : 'with captain') : 'self-drive';
    const msg = `Hi, I would like to rent this car listed by ${car.hostName} on GoRido: Car: ${car.title} (${serviceMode}) Price: ${dayRate}/day or ${weekRate}/week or ${monthRate}/month Listing: ${listingUrl}`;
    const cleanNum = car.hostPhone.replace(/\D/g, '');
    const url = getWhatsAppTargetUrl(cleanNum, msg);
    window.open(url, '_blank');
  };

  const handleConfirmBookingAndChat = async (openWhatsAppAlso: boolean = false) => {
    if (!car) return;
    if (!getActiveUser()) {
      router.push('/login');
      return;
    }
    if (!customerName.trim()) {
      setValidationError('Please enter your full name');
      return;
    }
    if (!customerPhone.trim()) {
      setValidationError('Please enter your phone number');
      return;
    }

    if (!withDriver) {
      // Validate licence according to Super Admin matrix
      if (effectiveLicenceReq === 'Upload' && !licenceUploaded) {
        setValidationError(`Self-drive rental requires ${licenceDocTitle} upload.`);
        return;
      }
      if (effectiveLicenceReq === 'Type it' && !ocrLicenceNumber.trim()) {
        setValidationError(`Please enter your ${licenceDocTitle} number.`);
        return;
      }

      // Validate ID / CNIC according to Super Admin matrix
      if (effectiveIdReq === 'Type it') {
        const digits = cnicNumber.replace(/\D/g, '');
        if (countryCode === 'PK' && digits.length !== 13) {
          setValidationError(`Please enter a valid 13-digit ${idDocTitle} number.`);
          return;
        } else if (!cnicNumber.trim()) {
          setValidationError(`Please enter your ${idDocTitle} number.`);
          return;
        }
      } else if (effectiveIdReq === 'Upload' && !cnicNumber.trim() && !licenceUploaded) {
        setValidationError(`Please provide your ${idDocTitle} details.`);
        return;
      }
    }

    setValidationError('');

    const totalAmt = calculateTotal();
    const totalCostStr = formatPrice(totalAmt);
    const durationStr = `${daysCount} ${daysCount === 1 ? 'day' : 'days'}`;
    const serviceModeStr = withDriver ? 'With Professional Captain' : 'Self-Drive';
    const pickFormatted = formatDisplayDate(pickupDate);
    const returnFormatted = formatDisplayDate(returnDate);

    let bookingRef: string;
    try {
      const bookingRes = await fetch('/api/bookings', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          listerId: car.ownerId,
          vehicleId: car.id,
          listingTitle: car.title,
          serviceType: 'RENT_A_CAR',
          startDate: pickupDate,
          endDate: returnDate,
          pickupLocation: car.city,
          dropoffLocation: car.city,
          totalAmountPkr: totalAmt,
          customerCnic: cnicNumber.trim() || undefined,
          specialRequests: withDriver ? 'With professional captain' : 'Self-drive',
        }),
      });
      const bookingData = await bookingRes.json().catch(() => null);
      if (!bookingRes.ok || !bookingData?.success) {
        setValidationError(bookingData?.error || 'Could not place your booking. Please try again.');
        return;
      }
      bookingRef = String(bookingData.booking.booking_reference);
    } catch {
      setValidationError('Network error while placing your booking. Please try again.');
      return;
    }

    // 4. Record Lead (also dispatches single canonical /api/track-click)
    recordLead({
      providerId: car.ownerId,
      listingId: car.id,
      listingTitle: car.title,
      listerPhone: car.hostPhone,
      targetOwnerId: car.ownerId,
      targetOwnerName: car.hostName,
      targetOwnerPhone: car.hostPhone,
      customerCity: car.city,
      type: 'BOOKING_REQUEST',
      notes: `Pending booking request & chat for ${car.title} (Ref: ${bookingRef})`,
    });

    // 5. Start / Open Direct In-App Chat
    let convId = '';
    try {
      const activeU = getActiveUser() || {
        id: 'usr-customer-active',
        name: customerName.trim() || 'Valued Customer',
        phone: customerPhone.trim() || '+92 300 0000000',
        city: car.city,
        countryCode: 'PK',
        role: 'CUSTOMER' as const,
        registeredAt: new Date().toISOString(),
        subscription: { status: 'UNSUBSCRIBED' as const, quota: 0, usedQuota: 0 },
        metrics: { viewCount: 0, leadsCount: 0, clickCount: 0, lastActive: new Date().toISOString() },
        activities: [],
      };

      convId = startOrOpenConversation({
        currentUser: activeU,
        partnerId: car.ownerId || 'usr-lister-1',
        partnerName: car.hostName,
        partnerRole: 'LISTER',
        partnerPhone: car.hostPhone,
        about: `${car.title} · ${serviceModeStr}`,
        bookingRef,
        bookingMetadata: {
          category: 'rent_a_car',
          customerName: customerName.trim() || activeU.name,
          customerPhone: customerPhone.trim() || activeU.phone,
          customerCity: car.city,
          providerName: car.hostName,
          providerManager: `${car.hostName} Fleet Reservation`,
          providerPhone: car.hostPhone,
          itemName: car.title,
          pickupDate: pickFormatted,
          returnDate: returnFormatted,
          duration: durationStr,
          totalEstimate: totalCostStr,
          serviceMode: serviceModeStr,
          bookingRef,
        },
      });
    } catch (e) {}

    // Booking is already stored authoritatively in Neon DB via /api/bookings above

    // 7. Optional WhatsApp Launch if requested
    if (openWhatsAppAlso) {
      const origin = typeof window !== 'undefined' ? window.location.origin : 'https://rido.pk';
      const listingUrl = `${origin}/listing/${car.id}`;
      const dayRate = formatPrice(car.dailyRate);
      const weekRate = formatPrice(Math.round(car.dailyRate * 6.5));
      const monthRate = formatPrice(Math.round(car.dailyRate * 24));
      const rawMessageText = `Hi, I booked this car with ${car.hostName} on GoRido (Booking Ref: *${bookingRef}*):\n• Car: ${car.title} (${
        withDriver ? 'With Captain' : 'Self-Drive'
      })\n• Price: ${dayRate}/day or ${weekRate}/week or ${monthRate}/month\n• Dates: ${pickFormatted} to ${returnFormatted} (${daysCount} days)\n• Estimated Total: ${totalCostStr}\n• Customer: ${customerName} (${customerPhone})\n• Listing: ${listingUrl}`;
      const targetWhatsAppUrl = getWhatsAppTargetUrl(car.hostWhatsapp || car.hostPhone, rawMessageText);
      window.open(targetWhatsAppUrl, '_blank');
    }

    // 8. Redirect directly to direct in-app chat
    if (convId) {
      router.push(`/inbox?conv=${convId}`);
    } else {
      router.push('/customer');
    }
  };

  if (!car && (!mounted || isResolving)) {
    return <DetailPageSkeleton withHeader={true} />;
  }

  if (!car) {
    return (
      <div className="min-h-screen bg-[#F7F8FA] flex flex-col justify-between font-sans">
        <AppHeader />
        <main className="max-w-xl mx-auto px-4 py-20 text-center space-y-4">
          <div className="w-16 h-16 rounded-3xl bg-slate-200 text-slate-700 flex items-center justify-center mx-auto text-2xl font-bold shadow-inner">
            <Car className="w-8 h-8 text-slate-600" />
          </div>
          <h1 className="font-heading font-black text-2xl sm:text-3xl text-slate-900 tracking-tight">
            Vehicle Listing Not Found
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            The vehicle listing you are looking for is no longer available or the link is invalid.
          </p>
          <div className="pt-2 flex items-center justify-center gap-3">
            <Link
              href="/cars"
              className="px-6 py-3 bg-[#0B6B4F] hover:bg-[#08513C] text-white rounded-2xl font-heading font-extrabold text-sm transition shadow-md"
            >
              Browse All Available Cars
            </Link>
          </div>
        </main>
        <AppFooter />
        <MobileNavBar />
      </div>
    );
  }

  const isPaused = isListingPaused(car.id, car.ownerId || car.hostName || car.hostPhone);

  return (
    <div className={DETAIL_PAGE_CANVAS_CLASS}>
      <AppHeader />

      <main className="flex-1 max-w-[1240px] w-full mx-auto px-4 sm:px-8 py-4 sm:py-6 md:py-10 flex flex-col gap-4 sm:gap-5 pb-28 lg:pb-16">
        {/* Paused Listing Notice */}
        {isPaused && (
          <div className="p-5 sm:p-6 bg-amber-50 border-2 border-amber-400 rounded-3xl flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-sm animate-in fade-in">
            <div className="space-y-1.5 min-w-0">
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-black bg-amber-200 text-amber-900 uppercase tracking-wider">
                  ⚠️ Listing Offline · Renewal Due
                </span>
                <span className="text-xs text-amber-800 font-bold">Host Subscription Inactive</span>
              </div>
              <p className="text-xs sm:text-sm text-amber-950 leading-relaxed">
                <strong>For Customers:</strong> This vehicle listing is temporarily offline for host subscription renewal. Please browse other active fleets in {car.city}.
              </p>
              <p className="text-xs text-amber-800">
                <strong>For Host / Owner:</strong> Sign in to your dashboard to renew your subscription and reactivate your live vehicle listings.
              </p>
            </div>
            <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
              <Link
                href="/login?returnUrl=/subscription"
                className="h-10 px-4 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-black text-xs transition flex items-center justify-center gap-1.5 shadow-sm"
              >
                Host Sign In to Renew
              </Link>
              <a
                href={`https://wa.me/923001234567?text=${encodeURIComponent(`Assalam-o-Alaikum Admin, I am the owner of listing ${car.title} (${car.id}) and need help with subscription renewal.`)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="h-10 px-3.5 rounded-xl border border-amber-400 bg-white hover:bg-amber-100 text-amber-900 font-bold text-xs transition flex items-center justify-center gap-1.5 shadow-2xs"
              >
                <WhatsAppIcon className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                <span>Admin Support</span>
              </a>
              <Link
                href={`/cars?city=${encodeURIComponent(car.city)}`}
                className="h-10 px-3.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 font-bold text-xs transition flex items-center justify-center gap-1.5 shadow-2xs"
              >
                Browse {car.city} Cars
              </Link>
            </div>
          </div>
        )}
        {/* v4 Clean Top Back + Share/Save Row */}
        <div className="hidden md:flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => router.back()}
            className="min-h-[42px] inline-flex items-center gap-1.5 text-[15px] font-heading font-bold text-[var(--a)] hover:opacity-85 transition cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" />
            <span>{t('Back to results', 'Wapas results par')}</span>
          </button>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleShareListing}
              className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-[14px] border border-[var(--line)] bg-[var(--card)] hover:border-[var(--a)] text-xs font-bold text-[var(--ink)] transition cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5 text-[var(--a)]" />
              <span>{t('Share', 'Share')}</span>
            </button>
            <button
              type="button"
              onClick={handleToggleSave}
              className={`inline-flex items-center gap-1.5 h-10 px-3.5 rounded-[14px] border text-xs font-bold transition cursor-pointer ${
                isSaved
                  ? 'border-rose-300 bg-rose-50 text-rose-700'
                  : 'border-[var(--line)] bg-[var(--card)] hover:border-[var(--a)] text-[var(--ink)]'
              }`}
            >
              <Heart className={`w-3.5 h-3.5 ${isSaved ? 'text-rose-500 fill-rose-500 stroke-rose-500' : 'text-[var(--a)]'}`} />
              <span>{isSaved ? t('Saved', 'Saved') : t('Save', 'Save')}</span>
            </button>
          </div>
        </div>

        {showAllPhotos && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`All ${car.images.length} vehicle photos`}
            className="fixed inset-0 z-[70] bg-slate-950/95 backdrop-blur-sm p-4 sm:p-8"
          >
            <div className="max-w-6xl h-full mx-auto flex flex-col">
              <div className="flex items-center justify-between gap-4 py-2 sm:py-4">
                <div className="min-w-0">
                  <h2 className="text-white font-extrabold text-lg sm:text-xl">All photos</h2>
                  <p className="text-slate-300 text-xs sm:text-sm truncate">
                    {car.title} · {car.images.length} {car.images.length === 1 ? 'photo' : 'photos'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAllPhotos(false)}
                  aria-label="Close photo gallery"
                  className="shrink-0 w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div
                className={`flex-1 overflow-y-auto py-3 ${
                  car.images.length === 1
                    ? 'flex items-center justify-center'
                    : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4'
                }`}
              >
                {car.images.map((image, index) => (
                  <figure
                    key={`${image}-${index}`}
                    className={`overflow-hidden rounded-2xl bg-black/40 border border-white/10 ${
                      car.images.length === 1 ? 'max-w-4xl w-full p-2 sm:p-4' : 'p-2'
                    }`}
                  >
                    <img
                      src={image}
                      alt={`${car.title} photo ${index + 1}`}
                      loading={index > 2 ? 'lazy' : 'eager'}
                      className={`w-full object-contain rounded-xl ${
                        car.images.length === 1 ? 'max-h-[75vh]' : 'aspect-[4/3] bg-slate-900/80'
                      }`}
                    />
                    <figcaption className="px-3 pt-2 pb-1 text-xs font-semibold text-white">
                      Photo {index + 1}
                    </figcaption>
                  </figure>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* v4 Main 2-Column Split (Left: Studio Stage + Title + Specs + Key-Value Group + Host; Right: Sticky 420px Direct Booking Box) */}
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_420px] gap-8 items-start">
          {/* Left Column */}
          <div className="flex flex-col gap-5 min-w-0">
            {/* Rounded-32px Vehicle Studio / Photo Stage (matches D09-detail-and-book-first-time.jpg & 15-detail-car.jpg) */}
            {(() => {
              const realGallery = Array.isArray(car.images)
                ? car.images.filter((u) => Boolean(u && !u.includes('images.unsplash.com')))
                : [];
              const displayGallery =
                realGallery.length > 0
                  ? realGallery
                  : [resolveFallbackVehicleWebp(`${car.category} ${car.title}`, car.exteriorColor)];
              const safePhotoIdx = Math.min(activePhotoIndex, Math.max(0, displayGallery.length - 1));
              const activePhotoUrl = displayGallery[safePhotoIdx] || displayGallery[0];
              const hasMultiplePhotos = realGallery.length > 1;
              const isFallbackStudio = realGallery.length === 0;
              const cleanEmbedUrl = getYouTubeCleanLoopEmbedUrl((car as any).youtubeUrl);

              return (
                <div className="space-y-2.5">
                  <div
                    className={`relative h-[272px] sm:h-[360px] lg:h-[430px] rounded-[28px] lg:rounded-[32px] overflow-hidden flex items-center justify-center group border border-[var(--line)] ${
                      isFallbackStudio ? 'rido-hero-gradient' : 'bg-[#081F17]'
                    }`}
                  >
                    {showVideo && cleanEmbedUrl ? (
                      <iframe
                        src={cleanEmbedUrl}
                        title={`${car.title} video`}
                        allow="autoplay; encrypted-media; picture-in-picture"
                        allowFullScreen
                        className="relative z-10 w-full h-full border-0"
                      />
                    ) : (
                      <>
                        {!isFallbackStudio && (
                          <>
                            <img
                              src={activePhotoUrl}
                              alt=""
                              aria-hidden="true"
                              className="absolute inset-0 w-full h-full object-cover scale-110 blur-2xl opacity-45 select-none pointer-events-none"
                            />
                            <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/15 to-black/35 pointer-events-none" />
                          </>
                        )}
                        {isFallbackStudio && (
                          <span className="absolute top-4 left-0 right-0 text-center text-xs font-medium text-[#CFE9DF] pointer-events-none">
                            {car.category} · {car.city}
                          </span>
                        )}
                        <img
                          src={activePhotoUrl}
                          alt={`${car.title} — photo ${safePhotoIdx + 1}`}
                          fetchPriority="high"
                          decoding="async"
                          onClick={() => !isFallbackStudio && setShowAllPhotos(true)}
                          className={`relative z-10 object-contain drop-shadow-[0_20px_38px_rgba(0,0,0,0.45)] transition-transform duration-300 group-hover:scale-[1.01] ${
                            isFallbackStudio
                              ? 'w-[82%] h-[82%]'
                              : 'max-h-full max-w-full w-auto h-full cursor-zoom-in'
                          }`}
                        />
                      </>
                    )}

                    {/* Mobile floating top controls */}
                    <button
                      type="button"
                      onClick={() => router.back()}
                      aria-label="Back"
                      className="md:hidden absolute top-3.5 left-3.5 z-20 w-10 h-10 rounded-[14px] bg-white/18 backdrop-blur-md text-white flex items-center justify-center active:scale-95 transition cursor-pointer"
                    >
                      <ChevronLeft className="w-5 h-5 stroke-[2.4]" />
                    </button>

                    <div className="md:hidden absolute top-3.5 right-3.5 z-20 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleShareListing}
                        aria-label="Share"
                        className="w-10 h-10 rounded-[14px] bg-white/18 backdrop-blur-md text-white flex items-center justify-center active:scale-95 transition cursor-pointer"
                      >
                        <Share2 className="w-4 h-4 stroke-[2.2]" />
                      </button>
                      <button
                        type="button"
                        onClick={handleToggleSave}
                        aria-label="Save"
                        className="w-10 h-10 rounded-[14px] bg-white/18 backdrop-blur-md text-white flex items-center justify-center active:scale-95 transition cursor-pointer"
                      >
                        <Heart
                          className={`w-4.5 h-4.5 transition ${
                            isSaved ? 'text-rose-400 fill-rose-400 stroke-rose-400' : 'text-white'
                          }`}
                        />
                      </button>
                    </div>

                    {hasMultiplePhotos && !showVideo && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            setActivePhotoIndex((prev) => (prev - 1 + car.images.length) % car.images.length)
                          }
                          aria-label="Previous photo"
                          className="absolute left-3.5 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-white/90 text-slate-900 shadow-md flex items-center justify-center transition cursor-pointer"
                        >
                          <ChevronLeft className="w-5 h-5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setActivePhotoIndex((prev) => (prev + 1) % car.images.length)}
                          aria-label="Next photo"
                          className="absolute right-3.5 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-white/90 text-slate-900 shadow-md flex items-center justify-center transition cursor-pointer"
                        >
                          <ChevronRight className="w-5 h-5" />
                        </button>
                      </>
                    )}

                    {shareNotice && (
                      <div className="absolute top-14 left-1/2 -translate-x-1/2 z-30 bg-slate-900/90 text-white text-xs font-bold px-3.5 py-1.5 rounded-full shadow-lg backdrop-blur-sm">
                        {shareNotice}
                      </div>
                    )}

                    <div className="absolute left-3.5 bottom-3.5 z-20 flex items-center gap-2">
                      {!isFallbackStudio && (
                        <span className="text-xs font-bold text-white bg-black/65 backdrop-blur-md border border-white/15 px-3 py-1 rounded-full">
                          {safePhotoIdx + 1} / {car.images.length}
                        </span>
                      )}
                      {cleanEmbedUrl && (
                        <button
                          type="button"
                          onClick={() => setShowVideo((v) => !v)}
                          className="px-3 py-1 rounded-full bg-[#0B6B4F] text-white text-xs font-extrabold shadow-md cursor-pointer"
                        >
                          {showVideo ? '📷 Photos' : '▶ Video'}
                        </button>
                      )}
                    </div>

                    {!isFallbackStudio && (
                      <button
                        type="button"
                        onClick={() => setShowAllPhotos(true)}
                        aria-label={
                          hasMultiplePhotos
                            ? `View all ${car.images.length} vehicle photos`
                            : 'Open full size vehicle photo'
                        }
                        className="absolute right-3.5 bottom-3.5 z-20 px-3.5 py-1.5 rounded-full bg-white/95 text-slate-900 text-xs font-extrabold shadow-md cursor-pointer"
                      >
                        {hasMultiplePhotos ? `All ${car.images.length} photos` : 'Full photo'}
                      </button>
                    )}
                  </div>

                  {hasMultiplePhotos && (
                    <div className="grid grid-cols-4 gap-2">
                      {car.images.slice(1, 5).map((image, idx) => {
                        const index = idx + 1;
                        const isSelected = index === safePhotoIdx;
                        const extraCount = idx === 3 && car.images.length > 5 ? car.images.length - 5 : 0;
                        return (
                          <button
                            key={`${image}-${index}`}
                            type="button"
                            onClick={() => {
                              if (extraCount > 0) setShowAllPhotos(true);
                              else {
                                setShowVideo(false);
                                setActivePhotoIndex(index);
                              }
                            }}
                            aria-label={`Select vehicle photo ${index + 1}`}
                            className={`relative aspect-[16/10] overflow-hidden rounded-[16px] bg-slate-900 border-2 transition cursor-pointer ${
                              isSelected
                                ? 'border-[var(--a)] opacity-100'
                                : 'border-[var(--line)] opacity-80 hover:opacity-100'
                            }`}
                          >
                            <img
                              src={image}
                              alt={`${car.title} photo ${index + 1}`}
                              loading="lazy"
                              className="w-full h-full object-cover"
                            />
                            {extraCount > 0 && (
                              <span className="absolute inset-0 bg-black/65 text-white font-heading font-extrabold text-sm flex items-center justify-center">
                                +{extraCount}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })()}

            {/* Title, Yellow Number Plate, Area & Badges */}
            <div className="space-y-2.5 pt-1">
              {(car.isTopTrusted || car.isFeatured || car.isVerified) && (
                <div className="flex items-center gap-2 flex-wrap">
                  {car.isTopTrusted && (
                    <span className="px-2.5 py-1 rounded-[10px] bg-slate-950 text-[#FFC93C] text-xs font-extrabold">
                      👑 #1 Trusted
                    </span>
                  )}
                  {car.isFeatured && (
                    <span className="px-2.5 py-1 rounded-[10px] bg-[#FFF0C2] text-[#5C4100] text-xs font-extrabold">
                      ★ Featured
                    </span>
                  )}
                  <BlueVerifiedBadge verified={Boolean(car.isVerified)} showText />
                </div>
              )}

              <h1 className="font-heading font-extrabold text-[28px] sm:text-[34px] lg:text-[36px] text-[var(--ink)] tracking-tight leading-[1.15]">
                {car.title}
              </h1>

              <div className="flex items-center gap-2.5 flex-wrap text-sm text-[var(--mut)]">
                {car.ref && <span className="rido-plate">{car.ref}</span>}
                <span>
                  {car.year}, {car.area}, {car.city}
                </span>
              </div>
            </div>

            {/* v4 4-Tile Quick Spec Strip (5 seats · Auto · Petrol · 4.8 / 5) */}
            <div className="grid grid-cols-4 gap-2 sm:gap-2.5">
              <div className="rido-card py-4 px-2 flex flex-col items-center justify-center text-center gap-1.5">
                <Users className="w-5 h-5 text-[var(--a)]" />
                <strong className="font-heading font-semibold text-xs sm:text-[15px] text-[var(--ink)]">
                  {car.seats} {t('seats', 'seats')}
                </strong>
              </div>
              <div className="rido-card py-4 px-2 flex flex-col items-center justify-center text-center gap-1.5">
                <Gauge className="w-5 h-5 text-[var(--a)]" />
                <strong className="font-heading font-semibold text-xs sm:text-[15px] text-[var(--ink)] truncate max-w-full">
                  {/manual/i.test(car.transmission) ? t('Manual', 'Manual') : t('Auto', 'Auto')}
                </strong>
              </div>
              <div className="rido-card py-4 px-2 flex flex-col items-center justify-center text-center gap-1.5">
                <Fuel className="w-5 h-5 text-[var(--a)]" />
                <strong className="font-heading font-semibold text-xs sm:text-[15px] text-[var(--ink)] truncate max-w-full">
                  {car.fuelType.split(' ')[0]}
                </strong>
              </div>
              <div className="rido-card py-4 px-2 flex flex-col items-center justify-center text-center gap-1.5">
                <Award className="w-5 h-5 text-[var(--a)]" />
                <strong className="font-heading font-semibold text-xs sm:text-[15px] text-[var(--ink)]">
                  4.8 / 5
                </strong>
              </div>
            </div>

            {/* v4 Clean Key-Value Pricing & Terms Group (Price a day, Km included, Extra km, Deposit, Weekly/Monthly) */}
            <div className="v4-grp">
              <div className="v4-kv">
                <span className="text-[var(--mut)]">{t('Price a day', 'Aik din ka kiraya')}</span>
                <b className="font-semibold text-[var(--ink)]">
                  {formatPrice(withDriver ? car.dailyRateWithDriver : car.dailyRate)}
                </b>
              </div>
              {car.weeklyRate && car.weeklyRate > 0 ? (
                <div className="v4-kv">
                  <span className="text-[var(--mut)]">{t('Weekly rate', 'Haftawar kiraya')}</span>
                  <b className="font-semibold text-[var(--ink)]">{formatPrice(car.weeklyRate)}</b>
                </div>
              ) : null}
              {car.monthlyRate && car.monthlyRate > 0 ? (
                <div className="v4-kv">
                  <span className="text-[var(--mut)]">{t('Monthly rate', 'Mahana kiraya')}</span>
                  <b className="font-semibold text-[var(--ink)]">{formatPrice(car.monthlyRate)}</b>
                </div>
              ) : null}
              <div className="v4-kv">
                <span className="text-[var(--mut)]">{t('Km included', 'Km shamil')}</span>
                <b className="font-semibold text-[var(--ink)]">
                  {car.mileageDaily || car.fuelKmAllowance || '250 km a day'}
                </b>
              </div>
              {(car.extraKmRateNum || car.extraKmRate) && (
                <div className="v4-kv">
                  <span className="text-[var(--mut)]">{t('Extra km', 'Izafi km')}</span>
                  <b className="font-semibold text-[var(--ink)]">
                    {car.extraKmRateNum ? `${formatPrice(car.extraKmRateNum)} a km` : car.extraKmRate}
                  </b>
                </div>
              )}
              <div className="v4-kv">
                <span className="text-[var(--mut)]">{t('Deposit, returned', 'Deposit, wapas milega')}</span>
                <b className="font-semibold text-[var(--ink)]">
                  {car.deposit && car.deposit > 0 ? formatPrice(car.deposit) : t('Set at pickup', 'Milte waqt')}
                </b>
              </div>
            </div>

            {/* Clean Host Card (matches D09 bottom row) */}
            <UnifiedHostCard
              hostName={car.hostName}
              storeHref={`/store/${getStoreSlugForOwner(car.hostName)}`}
              isVerified={Boolean(car.isVerified)}
              subtitle={`${car.isVerified ? t('Checked by GoRido', 'Checked by GoRido') : t('Direct fleet partner', 'Direct partner')} · ${car.hostResponseTime || 'Replies quickly'}`}
              onCall={handleDirectHostCall}
              onChat={handleDirectChat}
            />

            {/* Clean Collapsible Extra Details (Specs, Features, Description, Guidelines — zero options removed!) */}
            <UnifiedAccordionCard
              icon={<Car className="w-4 h-4" />}
              title={t('Full vehicle specs & features', 'Mukammal tafseel aur features')}
              subtitle={`${car.transmission} · ${car.engineCapacity || car.fuelType} · ${car.bags}`}
              isOpen={specsOpen}
              onToggle={() => setSpecsOpen((p) => !p)}
              previewChips={(car.features || []).slice(0, 4)}
            >
              <div className="space-y-4 text-sm">
                {car.description && (
                  <p className="text-[var(--mut)] leading-relaxed">{car.description}</p>
                )}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {car.bodyType && (
                    <div className="p-3 rounded-2xl bg-[var(--bg)] border border-[var(--line)]">
                      <span className="text-xs text-[var(--mut)] block">Body</span>
                      <strong className="text-[var(--ink)]">{car.bodyType}</strong>
                    </div>
                  )}
                  {car.engineCapacity && (
                    <div className="p-3 rounded-2xl bg-[var(--bg)] border border-[var(--line)]">
                      <span className="text-xs text-[var(--mut)] block">Engine</span>
                      <strong className="text-[var(--ink)]">{car.engineCapacity}</strong>
                    </div>
                  )}
                  {car.bags && (
                    <div className="p-3 rounded-2xl bg-[var(--bg)] border border-[var(--line)]">
                      <span className="text-xs text-[var(--mut)] block">Luggage</span>
                      <strong className="text-[var(--ink)]">{car.bags}</strong>
                    </div>
                  )}
                  {car.exteriorColor && (
                    <div className="p-3 rounded-2xl bg-[var(--bg)] border border-[var(--line)]">
                      <span className="text-xs text-[var(--mut)] block">Exterior</span>
                      <strong className="text-[var(--ink)]">{car.exteriorColor}</strong>
                    </div>
                  )}
                  {car.minAge && (
                    <div className="p-3 rounded-2xl bg-[var(--bg)] border border-[var(--line)]">
                      <span className="text-xs text-[var(--mut)] block">Min age</span>
                      <strong className="text-[var(--ink)]">{car.minAge} yrs</strong>
                    </div>
                  )}
                  {car.insuranceType && (
                    <div className="p-3 rounded-2xl bg-[var(--bg)] border border-[var(--line)]">
                      <span className="text-xs text-[var(--mut)] block">Insurance</span>
                      <strong className="text-[var(--ink)]">{car.insuranceType}</strong>
                    </div>
                  )}
                </div>

                {[
                  ...(car.interiorFeatures || []),
                  ...(car.safetyFeatures || []),
                  ...(car.exteriorFeatures || []),
                  ...(car.comfortFeatures || []),
                  ...(car.infotainmentFeatures || []),
                  ...(car.features || []),
                ].length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-[var(--line)]">
                    {Array.from(
                      new Set([
                        ...(car.features || []),
                        ...(car.interiorFeatures || []),
                        ...(car.safetyFeatures || []),
                        ...(car.comfortFeatures || []),
                        ...(car.infotainmentFeatures || []),
                      ])
                    )
                      .slice(0, 14)
                      .map((feat, i) => (
                        <div key={i} className="flex items-center gap-2 text-xs text-[var(--ink)]">
                          <Check className="w-3.5 h-3.5 text-[var(--a)] shrink-0" />
                          <span>{feat}</span>
                        </div>
                      ))}
                  </div>
                )}
              </div>
            </UnifiedAccordionCard>
          </div>

          {/* Right Column: v4 1-Screen Direct Booking Box (matches D09-detail-and-book-first-time.jpg & D10-detail-and-book-ready.jpg) */}
          <aside
            id="booking-section"
            className="relative lg:sticky lg:top-24 bg-[var(--card)] border border-[var(--line)] rounded-[30px] p-5 sm:p-6 flex flex-col gap-4 w-full scroll-mt-24"
          >
            {isPaused ? (
              <div className="space-y-4 py-1">
                <div className="p-3.5 rounded-2xl bg-[#FFF0C2] text-[#5C4100] flex items-start gap-3">
                  <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                  <div className="text-xs space-y-1">
                    <strong className="block font-heading font-extrabold text-sm">
                      Listing Temporarily Offline
                    </strong>
                    <p className="leading-relaxed">
                      This host&apos;s plan is due for renewal. Pick another car in {car.city}.
                    </p>
                  </div>
                </div>
                <Link
                  href={`/cars?city=${encodeURIComponent(car.city)}`}
                  className="w-full min-h-[50px] rounded-[16px] bg-[var(--g)] text-white font-heading font-bold text-sm flex items-center justify-center gap-2"
                >
                  <Car className="w-4 h-4" />
                  <span>Browse Active Cars in {car.city}</span>
                </Link>
              </div>
            ) : (
              <>
                {/* Top Summary Item Pill (Thumb + Car Title + Tappable Dates + Host Name) */}
                <button
                  type="button"
                  onClick={() => setCalendarOpen(true)}
                  className="flex items-center gap-3 w-full p-3.5 rounded-[22px] bg-[var(--bg)] border border-[var(--line)] hover:border-[var(--a)] text-left transition cursor-pointer"
                >
                  <img
                    src={
                      car.images.find((u) => Boolean(u && !u.includes('images.unsplash.com'))) ||
                      resolveFallbackVehicleWebp(`${car.category} ${car.title}`, car.exteriorColor)
                    }
                    alt=""
                    className="w-[84px] h-[54px] object-contain rounded-xl shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <b className="block font-heading font-bold text-[15.5px] text-[var(--ink)] truncate">
                      {car.title}
                    </b>
                    <span className="block text-xs font-semibold text-[var(--a)] mt-0.5">
                      {pickupDate ? formatShortHumanDate(pickupDate, lang) : t('Today', 'Aaj')} –{' '}
                      {returnDate ? formatShortHumanDate(returnDate, lang) : t('Pick date', 'Tareekh')} ·{' '}
                      {daysCount} {daysCount === 1 ? t('day', 'din') : t('days', 'din')}
                    </span>
                    <span className="block text-xs text-[var(--mut)] truncate">{car.hostName}</span>
                  </div>
                </button>

                {/* Driver Mode Segmented Toggle */}
                {car.serviceScope === 'WITH_DRIVER' ? (
                  <div className="px-3.5 py-2.5 rounded-[14px] bg-[var(--mint)] text-[var(--gd)] text-xs font-bold flex items-center gap-2">
                    <Users className="w-4 h-4 shrink-0" />
                    <span>{t('Comes with a driver', 'Driver ke saath')}</span>
                  </div>
                ) : car.serviceScope === 'WITHOUT_DRIVER' ? (
                  <div className="px-3.5 py-2.5 rounded-[14px] bg-[var(--mint)] text-[var(--gd)] text-xs font-bold flex items-center gap-2">
                    <Key className="w-4 h-4 shrink-0" />
                    <span>{t('Self-drive only', 'Khud chalayein')}</span>
                  </div>
                ) : (
                  <div role="radiogroup" aria-label="Driver option" className="rido-seg">
                    <button
                      type="button"
                      role="radio"
                      aria-checked={!withDriver}
                      data-active={!withDriver ? 'true' : undefined}
                      onClick={() => setWithDriver(false)}
                      className="cursor-pointer"
                    >
                      {t('I will drive', 'Main chalaunga')}
                    </button>
                    <button
                      type="button"
                      role="radio"
                      aria-checked={withDriver}
                      data-active={withDriver ? 'true' : undefined}
                      onClick={() => setWithDriver(true)}
                      className="cursor-pointer"
                    >
                      {t('With a driver', 'Driver ke saath')}
                    </button>
                  </div>
                )}

                {/* Inline One-Time Licence + CNIC Section (matches D09-detail-and-book-first-time.jpg!) */}
                {!withDriver && (effectiveLicenceReq !== 'Off' || effectiveIdReq !== 'Off') && (
                  <div className="space-y-3">
                    {!areDocumentsSatisfied() ? (
                      <>
                        <div>
                          <h3 className="font-heading font-extrabold text-[19px] text-[var(--ink)]">
                            {t('One-time licence check', 'Sirf aik baar licence check')}
                          </h3>
                          <p className="text-xs text-[var(--mut)] mt-0.5">
                            {t('Saved for every self-drive after this.', 'Agli har self-drive ke liye save ho jaye ga.')}
                          </p>
                        </div>

                        {effectiveLicenceReq !== 'Off' && (
                          <>
                            {!licenceUploaded ? (
                              <label className="flex flex-col items-center justify-center gap-1.5 w-full h-[132px] border-2 border-dashed border-[#9DBDB0] rounded-[20px] bg-[var(--bg)] hover:border-[var(--a)] text-[var(--a)] font-heading font-bold text-sm text-center cursor-pointer transition px-4">
                                <Upload className="w-6 h-6" />
                                <span>
                                  {licenceUploading
                                    ? t('Uploading licence...', 'Upload ho raha hai...')
                                    : t('Take a photo of your licence', 'Licence ki tasveer lagayein')}
                                </span>
                                <small className="font-sans font-normal text-xs text-[var(--mut)]">
                                  {t('Lay it flat, in good light', 'Saaf roshni mein seedha rakhein')}
                                </small>
                                <input suppressHydrationWarning
                                  type="file"
                                  accept="image/*,application/pdf"
                                  className="hidden"
                                  disabled={licenceUploading}
                                  onChange={(e) => {
                                    const f = e.target.files?.[0];
                                    e.target.value = '';
                                    if (f) void handleRealLicenceUpload(f);
                                  }}
                                />
                              </label>
                            ) : (
                              <div className="p-3 rounded-[16px] bg-[var(--mint)] text-[var(--gd)] text-xs font-bold flex items-center justify-between gap-2">
                                <span className="flex items-center gap-2 truncate">
                                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                                  <span className="truncate">{licenceFileName || 'Driving licence added'}</span>
                                </span>
                                <label className="underline cursor-pointer shrink-0">
                                  {t('Change', 'Badlein')}
                                  <input suppressHydrationWarning
                                    type="file"
                                    accept="image/*,application/pdf"
                                    className="hidden"
                                    disabled={licenceUploading}
                                    onChange={(e) => {
                                      const f = e.target.files?.[0];
                                      e.target.value = '';
                                      if (f) void handleRealLicenceUpload(f);
                                    }}
                                  />
                                </label>
                              </div>
                            )}

                            {effectiveLicenceReq === 'Type it' && (
                              <label className="block space-y-1">
                                <span className="text-xs font-semibold text-[var(--ink)]">
                                  {licenceDocTitle}
                                </span>
                                <input suppressHydrationWarning
                                  type="text"
                                  value={ocrLicenceNumber}
                                  onChange={(e) => setOcrLicenceNumber(e.target.value)}
                                  placeholder="LHR-2024-88219"
                                  className="w-full h-[48px] px-3.5 rounded-[15px] border border-[var(--line)] bg-[var(--bg)] text-sm text-[var(--ink)] outline-none focus:border-[var(--a)]"
                                />
                              </label>
                            )}
                          </>
                        )}

                        {effectiveIdReq !== 'Off' && (
                          <label className="block space-y-1">
                            <span className="text-xs font-semibold text-[var(--ink)]">CNIC</span>
                            <input suppressHydrationWarning
                              type="text"
                              value={cnicNumber}
                              onChange={(e) => handleCnicChange(e.target.value)}
                              placeholder="42201-1234567-1"
                              className="w-full h-[48px] px-3.5 rounded-[15px] border border-[var(--line)] bg-[var(--bg)] font-mono text-sm text-[var(--ink)] outline-none focus:border-[var(--a)]"
                            />
                          </label>
                        )}
                      </>
                    ) : (
                      <div className="px-3.5 py-2.5 rounded-[16px] bg-[var(--mint)] text-[var(--gd)] text-xs font-semibold flex items-center justify-between gap-2">
                        <span className="flex items-center gap-2">
                          <CheckCircle2 className="w-4 h-4 shrink-0" />
                          <span>{t('Your licence & CNIC are ready', 'Licence aur CNIC tayyar hain')}</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => setLicenceUploaded(false)}
                          className="underline font-bold cursor-pointer"
                        >
                          {t('Edit', 'Badlein')}
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {/* Meeting Place & Contact Details */}
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-[var(--ink)]">
                    {t('Where should they meet you?', 'Kahan milna hai?')}
                  </span>
                  <div className="flex items-center gap-2 h-[48px] px-3.5 rounded-[15px] border border-[var(--line)] bg-[var(--bg)] focus-within:border-[var(--a)]">
                    <MapPin className="w-4 h-4 text-[var(--a)] shrink-0" />
                    <input suppressHydrationWarning
                      type="text"
                      value={customerNote}
                      onChange={(e) => setCustomerNote(e.target.value)}
                      placeholder={`${car.area}, ${car.city}`}
                      className="flex-1 bg-transparent border-0 outline-none text-sm text-[var(--ink)] placeholder:text-[var(--mut)]"
                    />
                  </div>
                </label>

                {!savedInfoLoaded && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input suppressHydrationWarning
                      type="text"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder={t('Your name', 'Aap ka naam')}
                      className="h-[46px] px-3.5 rounded-[15px] border border-[var(--line)] bg-[var(--bg)] text-sm text-[var(--ink)] outline-none focus:border-[var(--a)]"
                    />
                    <input suppressHydrationWarning
                      type="tel"
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="0300 1234567"
                      className="h-[46px] px-3.5 rounded-[15px] border border-[var(--line)] bg-[var(--bg)] text-sm text-[var(--ink)] outline-none focus:border-[var(--a)]"
                    />
                  </div>
                )}

                {/* Clean Pay-in-Hand Group (matches D09 & D10!) */}
                <div className="v4-grp">
                  <div className="v4-kv">
                    <span className="text-[var(--mut)]">
                      {daysCount} {daysCount === 1 ? t('day', 'din') : t('days', 'din')} ×{' '}
                      {formatPrice(withDriver ? car.dailyRateWithDriver : car.dailyRate)}
                    </span>
                    <b className="font-semibold text-[var(--ink)]">{formatPrice(calculateTotal())}</b>
                  </div>
                  <div className="v4-kv">
                    <span className="font-heading font-bold text-[var(--ink)]">
                      {t('Pay in hand', 'Haath mein paise')}
                    </span>
                    <b className="font-heading font-extrabold text-[19px] text-[var(--ink)]">
                      {formatPrice(calculateTotal())}
                    </b>
                  </div>
                </div>

                {validationError && (
                  <div className="p-3 rounded-[14px] bg-[#FBE4E6] text-[#9C1F2A] dark:bg-[#3A151B] dark:text-[#FCA5A5] text-xs font-semibold flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{validationError}</span>
                  </div>
                )}

                {/* Primary CTA + Quick Chat / WhatsApp / Call Row */}
                <button
                  type="button"
                  onClick={handleBookVehicleClick}
                  className="w-full min-h-[54px] rounded-[18px] bg-[var(--g)] hover:opacity-95 text-white font-heading font-bold text-[16px] flex items-center justify-center gap-2 transition cursor-pointer"
                >
                  {!withDriver && !areDocumentsSatisfied() ? (
                    <span>{t('Add your licence first', 'Pehle licence lagayein')}</span>
                  ) : (
                    <>
                      <span>Rent Car</span>
                      <span className="sr-only"><span>Book Now</span></span>
                    </>
                  )}
                </button>

                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={handleDirectChat}
                    className="min-h-[44px] px-2 rounded-[14px] bg-[var(--mint)] text-[var(--gd)] font-heading font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <MessageSquare className="w-3.5 h-3.5 shrink-0" />
                    <span>Chat</span>
                    <span className="sr-only"><span>Chat with Host</span></span>
                  </button>
                  <button
                    type="button"
                    onClick={handleInstantWhatsAppChat}
                    className="min-h-[44px] px-2 rounded-[14px] bg-[#25D366]/15 text-[#075E54] dark:text-[#63D6AC] font-heading font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <WhatsAppIcon className="w-3.5 h-3.5 text-[#25D366] shrink-0" />
                    <span>WhatsApp</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDirectHostCall}
                    className="min-h-[44px] px-2 rounded-[14px] bg-[var(--bg)] border border-[var(--line)] text-[var(--ink)] font-heading font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Phone className="w-3.5 h-3.5 text-[var(--a)] shrink-0" />
                    <span className="truncate">{hostPhoneRevealed ? car.hostPhone : 'Call Host'}</span>
                  </button>
                </div>
              </>
            )}
          </aside>

          {/* Secondary Quick Booking Modal if triggered from mobile sticky bar */}
          {step === 1 && (
            <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in">
              <div className="w-full sm:max-w-md bg-[var(--card)] text-[var(--ink)] rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 pb-8 shadow-2xl flex flex-col gap-4 max-h-[85vh] overflow-y-auto border border-[var(--line)]">
                <div className="flex items-center justify-between pb-3 border-b border-[var(--line)]">
                  <div>
                    <h3 className="font-heading font-extrabold text-base text-[var(--ink)]">
                      {t('Confirm your request', 'Apni request pakki karein')}
                    </h3>
                    <p className="text-xs text-[var(--mut)]">
                      {car.title} · {withDriver ? 'With Driver' : 'Self-Drive'} · {formatDisplayDate(pickupDate)} – {formatDisplayDate(returnDate)} ({daysCount}d)
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setStep(0)}
                    className="p-1.5 rounded-full hover:bg-[var(--bg)] text-[var(--mut)] cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="p-3 bg-[var(--mint)] rounded-2xl text-xs text-[var(--gd)] flex items-center justify-between">
                  <div>
                    <span className="font-bold block">{t('Pay in hand', 'Haath mein paise')} ({daysCount}d):</span>
                    <span className="text-[11px] opacity-80">{t('No advance payment on GoRido', 'GoRido par koi advance nahi')}</span>
                  </div>
                  <span className="font-heading font-extrabold text-base">{formatPrice(calculateTotal())}</span>
                </div>

                <div className="flex flex-col gap-3">
                  <label className="flex flex-col gap-1">
                    <span className="text-xs font-bold text-[var(--ink)]">{t('Your name', 'Aap ka naam')} *</span>
                    <input suppressHydrationWarning
                      type="text"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="e.g. Asad Mehmood"
                      className="h-11 px-3.5 rounded-xl border border-[var(--line)] bg-[var(--bg)] font-medium text-sm text-[var(--ink)] outline-none focus:border-[var(--a)]"
                    />
                  </label>

                  <label className="flex flex-col gap-1">
                    <span className="text-xs font-bold text-[var(--ink)]">{t('Phone / WhatsApp', 'Phone / WhatsApp')} *</span>
                    <input suppressHydrationWarning
                      type="tel"
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="+92 300 1234567"
                      className="h-11 px-3.5 rounded-xl border border-[var(--line)] bg-[var(--bg)] font-medium text-sm text-[var(--ink)] outline-none focus:border-[var(--a)]"
                    />
                  </label>

                  {!withDriver && (effectiveLicenceReq !== 'Off' || effectiveIdReq !== 'Off') && (
                    <div className="p-3 rounded-xl bg-[var(--bg)] border border-[var(--line)] space-y-2.5">
                      {effectiveLicenceReq !== 'Off' && (
                        <div className="space-y-1.5">
                          <span className="text-[11px] font-semibold text-[var(--mut)] block">{licenceDocTitle} *</span>
                          <input suppressHydrationWarning
                            type="text"
                            value={ocrLicenceNumber}
                            onChange={(e) => setOcrLicenceNumber(e.target.value)}
                            placeholder="LHR-2024-88219"
                            className="w-full h-10 px-3 rounded-xl border border-[var(--line)] bg-[var(--card)] font-mono text-xs text-[var(--ink)] outline-none"
                          />
                          {!licenceUploaded ? (
                            <label className="w-full py-2.5 px-3 border border-dashed border-[var(--a)] rounded-xl bg-[var(--mint)]/40 text-xs font-bold text-[var(--a)] flex items-center justify-center gap-2 cursor-pointer">
                              <Upload className="w-3.5 h-3.5" />
                              <span>{licenceUploading ? 'Uploading...' : 'Upload Licence Photo'}</span>
                              <input suppressHydrationWarning
                                type="file"
                                accept="image/*,application/pdf"
                                className="hidden"
                                disabled={licenceUploading}
                                onChange={(e) => {
                                  const f = e.target.files?.[0];
                                  e.target.value = '';
                                  if (f) void handleRealLicenceUpload(f);
                                }}
                              />
                            </label>
                          ) : (
                            <div className="p-2 rounded-lg bg-[var(--mint)] text-xs font-bold text-[var(--gd)] flex items-center justify-between">
                              <span className="truncate">✓ {licenceFileName || 'Licence uploaded'}</span>
                            </div>
                          )}
                        </div>
                      )}
                      {effectiveIdReq !== 'Off' && (
                        <div className="space-y-1">
                          <span className="text-[11px] font-semibold text-[var(--mut)]">CNIC (13 digits)</span>
                          <input suppressHydrationWarning
                            type="text"
                            value={cnicNumber}
                            onChange={(e) => handleCnicChange(e.target.value)}
                            placeholder="35202-1234567-1"
                            className="w-full h-10 px-3 rounded-xl border border-[var(--line)] bg-[var(--card)] font-mono text-xs text-[var(--ink)] outline-none"
                          />
                        </div>
                      )}
                    </div>
                  )}

                  {validationError && (
                    <div className="p-2.5 rounded-xl bg-[#FBE4E6] text-[#9C1F2A] text-xs font-semibold flex items-center gap-1.5">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>{validationError}</span>
                    </div>
                  )}
                </div>

                <div className="flex flex-col gap-2 pt-2 border-t border-[var(--line)]">
                  <button
                    type="button"
                    onClick={() => handleConfirmBookingAndChat(false)}
                    className="w-full h-12 rounded-2xl bg-[var(--g)] text-white font-heading font-extrabold text-sm flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <span>{t('Send request', 'Request bhejein')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleConfirmBookingAndChat(true)}
                    className="w-full h-11 rounded-2xl bg-[var(--mint)] text-[var(--gd)] font-bold text-xs flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <WhatsAppIcon className="w-4 h-4 text-[#25D366] shrink-0" />
                    <span>{t('Send & open WhatsApp', 'Request aur WhatsApp kholein')}</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Floating Sticky Booking Bar for Mobile (Clean, Bottom-0, Dedicated, Never Hidden Behind Menu) */}
      {isPaused ? (
        <div className="lg:hidden fixed bottom-0 left-0 right-0 z-50 bg-amber-50/95 backdrop-blur-md border-t-2 border-amber-300 px-4 py-2.5 flex items-center justify-between shadow-2xl">
          <div className="min-w-0 pr-2">
            <span className="text-xs font-black text-amber-900 block truncate">Listing Offline</span>
            <span className="text-[10px] text-amber-700 block truncate">Host renewal pending</span>
          </div>
          <Link
            href={`/cars?city=${encodeURIComponent(car.city)}`}
            className="h-9 px-3.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-extrabold text-xs flex items-center gap-1 shadow-md"
          >
            Browse Other Cars
          </Link>
        </div>
      ) : (
        <UnifiedMobileStickyBar
          priceText={formatPrice(withDriver ? car.dailyRateWithDriver : car.dailyRate)}
          unitText="/day"
          subText={`${daysCount}d · ${formatPrice(calculateTotal())}`}
          onCall={handleDirectHostCall}
          onChat={handleDirectChat}
          onWhatsApp={handleInstantWhatsAppChat}
          onBook={handleBookVehicleClick}
          bookLabel="Book Now"
          phoneTitle={hostPhoneRevealed ? `Call host directly: ${car.hostPhone}` : 'Click to call host'}
        />
      )}

      <RangeCalendarModal
        open={calendarOpen}
        onClose={() => setCalendarOpen(false)}
        mode="range"
        startDate={pickupDate}
        endDate={returnDate}
        title={t('Pick-up & return dates', 'Lene aur waapsi ki tareekh')}
        onApply={(start, end) => {
          setPickupDate(start);
          if (end) setReturnDate(end);
        }}
      />

      <div className="hidden md:block">
        <AppFooter />
      </div>
    </div>
  );
}
