'use client';

import React, { useState, useMemo, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { RangeCalendarModal } from '@/components/search/RangeCalendarModal';
import { useUiPreferences } from '@/app/context/UiPreferencesContext';
import { formatShortHumanDate } from '@/data/uiCopy';
import { AppHeader } from '@/components/AppHeader';
import { AppFooter } from '@/components/AppFooter';
import { MobileNavBar } from '@/components/MobileNavBar';
import { CITY_RIDES_DATA, CityRideItem, getCustomCityRides } from '@/data/marketplaceData';
import { getStoreSlugForOwner } from '@/data/storefrontEngine';
import { recordLead, recordClickEvent } from '@/data/activityTracker';
import { getWhatsAppTargetUrl, startOrOpenConversation } from '@/data/chatEngine';
import { getActiveUser, isListingPaused } from '@/data/userAuth';
import {
  saveWishlistItem,
  removeWishlistItem,
  getSavedWishlistItems,
  setPendingWishlist,
  WishlistItem,
} from '@/data/wishlist';
import { useCountry } from '@/app/context/CountryContext';
import { WhatsAppIcon } from '@/components/WhatsAppIcon';
import { UnifiedMobileStickyBar, UnifiedPhotoGalleryViewer } from '@/components/UnifiedDetailKit';
import { BlueVerifiedBadge } from '@/components/BlueVerifiedBadge';
import {
  DetailPageSkeleton,
  primeInstantEntity,
  readInstantEntity,
} from '@/lib/instantTransitCache';
import { useSsrInstantSeed } from '@/lib/ssrInstantSeedContext';
import {
  MapPin,
  Calendar,
  Clock,
  Briefcase,
  Users,
  ShieldCheck,
  Phone,
  MessageSquare,
  ArrowRight,
  ChevronLeft,
  ChevronDown,
  CheckCircle2,
  Share2,
  Check,
  Car,
  Heart,
  Navigation,
  Sparkles,
} from 'lucide-react';

function hydrateInstantIntercitySnapshot(id: string, explicitSeed?: any): CityRideItem | null {
  if (!id) return null;
  const snap = explicitSeed || readInstantEntity<any>('intercity', id);
  if (!snap) return null;

  const seatFare = Number(snap.per_seat_fare_pkr || snap.pricePerSeat || 1500);
  const totalSeats = Number(snap.total_seats || snap.totalSeats || 4);
  const fullFare =
    Number(snap.full_car_fare_pkr || snap.one) > 0
      ? Number(snap.full_car_fare_pkr || snap.one)
      : seatFare * totalSeats;
  const images =
    Array.isArray(snap.image_gallery) && snap.image_gallery.length > 0
      ? snap.image_gallery.map(String).filter(Boolean).slice(0, 5)
      : Array.isArray(snap.images) && snap.images.length > 0
      ? snap.images.map(String).filter(Boolean).slice(0, 5)
      : snap.image
      ? [String(snap.image)]
      : [];
  const rawMode = String(snap.ride_type || snap.booking_mode || snap.rideType || 'SEAT_SHARING').toUpperCase();
  const normalizedRideType = rawMode === 'SEATS' ? 'SEAT_SHARING' : rawMode;

  return {
    id: String(snap.id || id),
    providerId: snap.provider_id || snap.providerId ? String(snap.provider_id || snap.providerId) : undefined,
    op: String(snap.op || snap.provider_name || snap.operator_name || 'Intercity Operator'),
    car: String(snap.car || snap.vehicle_type || 'AC Motorway Vehicle'),
    fromCity: String(snap.fromCity || snap.origin_city || 'Origin'),
    toCity: String(snap.toCity || snap.destination_city || 'Destination'),
    bag: String(snap.bag || snap.baggage_allowance || '1 medium bag / passenger'),
    time: String(snap.time || snap.schedule_label || snap.departure_time || 'Scheduled Departure'),
    duration: String(snap.duration || snap.via || snap.route_via || 'Direct Highway / Motorway'),
    one: fullFare,
    ret: Number(snap.ret) > 0 ? Number(snap.ret) : Math.round(fullFare * 1.8),
    ver: Boolean(snap.is_verified_partner ?? snap.isVerified ?? snap.ver),
    isFeaturedDb: Boolean(snap.is_featured ?? snap.isFeaturedDb),
    isTopTrusted: Boolean(snap.is_top_trusted ?? snap.isTopTrusted),
    tags: Array.isArray(snap.tags) && snap.tags.length > 0 ? snap.tags : ['Scheduled Route', snap.via || snap.route_via || 'Motorway'].filter(Boolean),
    category: normalizedRideType === 'FULL_CAR' ? 'Full Private Car' : 'Seat Sharing (Carpool)',
    phone: String(snap.phone || snap.provider_phone || '+92 300 1234567'),
    whatsapp: String(snap.whatsapp || snap.provider_phone || snap.phone || '923001234567').replace(/\D/g, ''),
    rideType: normalizedRideType as any,
    pricePerSeat: seatFare,
    availableSeats: Number(snap.available_seats ?? snap.availableSeats ?? 1) || 1,
    totalSeats,
    departureTime: String(snap.departureTime || snap.time || snap.schedule_label || snap.departure_time || 'Daily Schedule'),
    departureDate: snap.departureDate
      ? String(snap.departureDate)
      : snap.departure_time
      ? String(snap.departure_time).slice(0, 10)
      : 'Scheduled',
    pickupPoint: String(snap.pickupPoint || snap.pickup_point || `${snap.fromCity || snap.origin_city || 'Origin'} Main Interchange`),
    dropPoint: String(snap.dropPoint || snap.drop_point || `${snap.toCity || snap.destination_city || 'Destination'} Main Terminal`),
    image: images[0] || '',
    images,
    rating: Number(snap.rating || 4.8),
  } as any;
}

export default function CityRideDetailPage() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { t, lang } = useUiPreferences();
  const id = (params?.id as string) || '';
  const { country, formatPrice } = useCountry();
  const isPakistan = !country || country.code === 'PK';

  const staticRide = useMemo(() => {
    return (
      CITY_RIDES_DATA.find((r) => r.id === id) ||
      CITY_RIDES_DATA.find((r) => r.id.toLowerCase() === id.toLowerCase())
    );
  }, [id]);

  const [customRides, setCustomRides] = useState<CityRideItem[]>([]);
  const ssrSeed = useSsrInstantSeed('intercity', id);
  const [remoteRide, setRemoteRide] = useState<CityRideItem | null>(() =>
    hydrateInstantIntercitySnapshot(id, ssrSeed)
  );
  const [dynamicChecked, setDynamicChecked] = useState<boolean>(() =>
    Boolean(hydrateInstantIntercitySnapshot(id, ssrSeed))
  );

  React.useLayoutEffect(() => {
    const snap = hydrateInstantIntercitySnapshot(id, ssrSeed);
    if (snap) {
      setRemoteRide(snap);
      setDynamicChecked(true);
    }
  }, [id, ssrSeed]);

  useEffect(() => {
    const syncCustom = () => {
      setCustomRides(getCustomCityRides());
    };
    syncCustom();
    window.addEventListener('safarpk_city_rides_updated', syncCustom);

    const localCustom = getCustomCityRides().find(
      (r) => r.id === id || r.id.toLowerCase() === id.toLowerCase()
    );

    if (staticRide || localCustom || !id) {
      setDynamicChecked(true);
    } else {
      const snap = hydrateInstantIntercitySnapshot(id);
      if (snap) {
        setRemoteRide(snap);
        setDynamicChecked(true);
      } else {
        setDynamicChecked(false);
      }
      fetch(`/api/intercity?id=${encodeURIComponent(id)}`, { cache: 'no-store' })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (data?.success && Array.isArray(data.trips)) {
            const trip = data.trips.find(
              (t: any) => String(t.id).toLowerCase() === id.toLowerCase()
            );
            if (trip) {
              const seatFare = Number(trip.per_seat_fare_pkr) || 1500;
              const totalSeats = Number(trip.total_seats) || 4;
              const fullFare = seatFare * totalSeats;
              const hydrated = {
                id: String(trip.id),
                providerId: trip.provider_id ? String(trip.provider_id) : undefined,
                op: trip.provider_name || trip.operator_name || 'Intercity Operator',
                car: trip.vehicle_type || 'AC Motorway Vehicle',
                fromCity: trip.origin_city || 'Origin',
                toCity: trip.destination_city || 'Destination',
                bag: trip.baggage_allowance || '1 medium bag / passenger',
                time: trip.schedule_label || trip.departure_time || 'Scheduled Departure',
                duration: trip.route_via || 'Direct Highway / Motorway',
                one: Number(trip.full_car_fare_pkr) > 0 ? Number(trip.full_car_fare_pkr) : fullFare,
                ret: Math.round((Number(trip.full_car_fare_pkr) > 0 ? Number(trip.full_car_fare_pkr) : fullFare) * 1.8),
                ver: Boolean(trip.is_verified_partner),
                isFeaturedDb: Boolean(trip.is_featured),
                isTopTrusted: Boolean(trip.is_top_trusted),
                tags: ['Scheduled Route', trip.route_via || 'Motorway'].filter(Boolean),
                category: trip.ride_type === 'FULL_CAR' ? 'Full Private Car' : 'Seat Sharing (Carpool)',
                phone: trip.provider_phone || trip.phone || '+92 300 1234567',
                whatsapp: (trip.provider_phone || trip.phone || '923001234567').replace(/\D/g, ''),
                rideType: trip.ride_type === 'SEATS' ? 'SEAT_SHARING' : (trip.ride_type || 'SEAT_SHARING'),
                pricePerSeat: seatFare,
                availableSeats: Number(trip.available_seats) || 1,
                totalSeats,
                departureTime: trip.schedule_label || trip.departure_time || 'Daily Schedule',
                departureDate: trip.departure_time ? String(trip.departure_time).slice(0, 10) : 'Scheduled',
                pickupPoint: trip.pickup_point || `${trip.origin_city} Main Interchange`,
                dropPoint: trip.drop_point || `${trip.destination_city} Main Terminal`,
                image: Array.isArray(trip.image_gallery) && trip.image_gallery[0] ? String(trip.image_gallery[0]) : '',
                images: Array.isArray(trip.image_gallery) ? trip.image_gallery.map(String).filter(Boolean).slice(0, 5) : [],
                rating: 4.8,
              } as any;
              setRemoteRide(hydrated);
              primeInstantEntity('intercity', String(trip.id), hydrated);
            }
          }
        })
        .catch(() => {})
        .finally(() => {
          setDynamicChecked(true);
        });
    }

    return () => {
      window.removeEventListener('safarpk_city_rides_updated', syncCustom);
    };
  }, [id, staticRide]);

  const ride: CityRideItem | undefined = useMemo(() => {
    if (staticRide) return staticRide;
    const customMatch =
      customRides.find((r) => r.id === id) ||
      customRides.find((r) => r.id.toLowerCase() === id.toLowerCase());
    if (customMatch) return customMatch;
    return remoteRide || undefined;
  }, [id, staticRide, customRides, remoteRide]);

  const [tripType, setTripType] = useState<'oneway' | 'return'>('oneway');
  const [bookingMode, setBookingMode] = useState<'seat' | 'full_car'>('full_car');
  const [seatsRequested, setSeatsRequested] = useState<number>(1);
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [returnDate, setReturnDate] = useState('');
  const [calendarOpen, setCalendarOpen] = useState(false);

  useEffect(() => {
    const today = new Date().toISOString().split('T')[0];
    const urlFrom = searchParams?.get('from') || '';
    setSelectedDate((prev) => urlFrom || prev || today);
    const ret = new Date(Date.now() + 2 * 86400000).toISOString().split('T')[0];
    setReturnDate((prev) => prev || ret);
  }, [searchParams]);
  const [passengerCount, setPassengerCount] = useState(2);
  const [pickupAddress, setPickupAddress] = useState('');
  const [dropoffAddress, setDropoffAddress] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);
  const [bookingSuccess, setBookingSuccess] = useState(false);
  const [phoneRevealed, setPhoneRevealed] = useState(false);
  const [featuresOpen, setFeaturesOpen] = useState(false);
  const [policiesOpen, setPoliciesOpen] = useState(false);
  const [isSaved, setIsSaved] = useState(false);

  const trackedViewIdRef = useRef<string | null>(null);
  useEffect(() => {
    if (!ride?.id || trackedViewIdRef.current === ride.id) return;
    trackedViewIdRef.current = ride.id;
    fetch('/api/track-click', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      keepalive: true,
      body: JSON.stringify({
        ctaType: 'VIEW',
        listingId: ride.id,
        listingTitle: `${ride.fromCity} to ${ride.toCity} (${ride.car})`,
        listerId: (ride as any).providerId || '',
        listerPhone: ride.phone || '',
        listerName: ride.op,
        category: 'CITY_TO_CITY',
        city: ride.fromCity || 'Pakistan',
      }),
    }).catch(() => {});
  }, [ride?.id]);

  useEffect(() => {
    if (!ride) return;
    if (ride.rideType === 'SEAT_SHARING' && ride.pricePerSeat) {
      setBookingMode('seat');
      setSeatsRequested(1);
    } else if (ride.rideType === 'FULL_CAR') {
      setBookingMode('full_car');
    } else if (ride.pricePerSeat && (ride.availableSeats ?? 0) > 0) {
      setBookingMode('seat');
      setSeatsRequested(1);
    } else {
      setBookingMode('full_car');
    }
  }, [ride?.id]);

  useEffect(() => {
    if (!ride) return;
    const checkSaved = () => {
      const items = getSavedWishlistItems();
      setIsSaved(items.some((it) => it.id === ride.id));
    };
    checkSaved();
    window.addEventListener('safarpk_saved_updated', checkSaved);
    window.addEventListener('safarpk_favorites_updated', checkSaved);
    window.addEventListener('safarpk_auth_state_changed', checkSaved);
    return () => {
      window.removeEventListener('safarpk_saved_updated', checkSaved);
      window.removeEventListener('safarpk_favorites_updated', checkSaved);
      window.removeEventListener('safarpk_auth_state_changed', checkSaved);
    };
  }, [ride]);

  const supportsSeatSharing = Boolean(
    ride &&
      ride.rideType !== 'FULL_CAR' &&
      ride.pricePerSeat &&
      (ride.availableSeats === undefined || ride.availableSeats > 0)
  );
  const supportsFullCar = Boolean(ride && ride.rideType !== 'SEAT_SHARING');

  const currentFare = !ride
    ? 0
    : bookingMode === 'seat' && ride.pricePerSeat
    ? ride.pricePerSeat * (tripType === 'return' ? 2 : 1) * seatsRequested
    : tripType === 'return'
    ? ride.ret
    : ride.one;

  const handleToggleSaveRide = () => {
    if (!ride) return;
    const activeUser = getActiveUser();
    const rideItem: WishlistItem = {
      id: ride.id,
      category: 'ride',
      name: `${ride.fromCity} ➔ ${ride.toCity}`,
      title: `${ride.fromCity} ➔ ${ride.toCity} (${ride.car})`,
      sub: `${ride.car} · ${ride.duration}`,
      specs: `${ride.car} · ${ride.time}`,
      city: ride.fromCity,
      rate: `Rs. ${currentFare.toLocaleString()}`,
      price: `Rs. ${currentFare.toLocaleString()}`,
      href: `/city-to-city/${ride.id}`,
    };

    if (!activeUser) {
      setPendingWishlist(rideItem, `/city-to-city/${ride.id}`);
      router.push(`/login?pending_wishlist=1&redirect=${encodeURIComponent(`/city-to-city/${ride.id}`)}`);
      return;
    }

    if (isSaved) {
      removeWishlistItem(ride.id);
      setIsSaved(false);
    } else {
      saveWishlistItem(rideItem);
      setIsSaved(true);
    }
  };

  const scrollToBooking = () => {
    if (typeof window !== 'undefined') {
      const el = document.getElementById('city-ride-booking-section');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }
  };

  const handleCall = () => {
    if (!ride) return;
    setPhoneRevealed(true);
    const partnerUuid = (ride as any).providerId;
    recordLead({
      providerId: partnerUuid,
      listingId: ride.id,
      listingTitle: `${ride.fromCity} to ${ride.toCity} (${ride.car})`,
      targetOwnerId: partnerUuid,
      targetOwnerName: ride.op,
      targetOwnerPhone: ride.phone,
      listerPhone: ride.phone,
      customerName: 'Direct Caller',
      customerPhone: 'Phone Dial',
      customerCity: ride.fromCity,
      type: 'DIRECT_CALL',
      serviceType: 'City to City',
      notes: `Direct call for ride ${ride.fromCity} ➔ ${ride.toCity} with ${ride.op}`,
    });
    if (phoneRevealed) {
      window.location.href = `tel:${ride.phone.replace(/[^0-9+]/g, '')}`;
    }
  };

  const handleWhatsApp = () => {
    if (!ride) return;
    const partnerUuid = (ride as any).providerId;
    recordLead({
      providerId: partnerUuid,
      listingId: ride.id,
      listingTitle: `${ride.fromCity} to ${ride.toCity} (${ride.car})`,
      targetOwnerId: partnerUuid,
      targetOwnerName: ride.op,
      targetOwnerPhone: ride.phone,
      listerPhone: ride.phone,
      customerName: 'WhatsApp Inquirer',
      customerPhone: 'WhatsApp Chat',
      customerCity: ride.fromCity,
      type: 'WHATSAPP',
      serviceType: 'City to City',
      notes: `Direct WhatsApp inquiry for ride ${ride.fromCity} ➔ ${ride.toCity}`,
    });

    const bookingLabel =
      bookingMode === 'seat'
        ? `Seat Sharing (${seatsRequested} ${seatsRequested === 1 ? 'seat' : 'seats'} · ${tripType === 'return' ? 'Return' : 'One Way'})`
        : tripType === 'return'
        ? 'Full Private Car (Return Trip)'
        : 'Full Private Car (One Way)';

    const text = `Assalam-o-Alaikum ${ride.op},\n\nI am contacting you from GoRido regarding your City to City ride:\n• Route: ${ride.fromCity} ➔ ${ride.toCity}\n• Vehicle: ${ride.car}\n• Booking Option: ${bookingLabel}\n• Travel Date: ${selectedDate}\n• Fare: ${formatPrice(currentFare)}\n\nPlease confirm availability and pickup details.`;
    const waUrl = getWhatsAppTargetUrl(ride.whatsapp || ride.phone, text);
    window.open(waUrl, '_blank');
  };

  const handleDirectChat = () => {
    if (!ride) return;
    const user = getActiveUser();
    if (!user) {
      const currentPath = typeof window !== 'undefined' ? window.location.pathname : `/city-to-city/${ride.id}`;
      router.push(`/login?redirect=${encodeURIComponent(currentPath)}`);
      return;
    }

    if ((ride as any).providerId && user.id === (ride as any).providerId) {
      router.push('/inbox');
      return;
    }

    recordClickEvent({
      clickType: 'CHAT_CLICK',
      targetId: ride.id,
      targetTitle: `${ride.fromCity} to ${ride.toCity} (${ride.car})`,
      targetCategory: 'CITY_TO_CITY',
      targetOwnerId: (ride as any).providerId,
      targetOwnerName: ride.op,
      targetOwnerPhone: ride.phone,
      city: ride.fromCity,
    });

    const convId = startOrOpenConversation({
      currentUser: user,
      partnerId: (ride as any).providerId || ride.id,
      partnerName: ride.op,
      partnerRole: 'PROVIDER',
      partnerPhone: ride.whatsapp || ride.phone || '+92 300 1234567',
      about: `City to City: ${ride.fromCity} ➔ ${ride.toCity} (${ride.car})`,
      bookingMetadata: {
        category: 'city_to_city',
        customerName: user.name,
        customerPhone: user.phone,
        customerCity: user.city || ride.fromCity,
        providerName: ride.op,
        providerPhone: ride.whatsapp || ride.phone || '+92 300 1234567',
        itemName: `${ride.fromCity} to ${ride.toCity} (${ride.car})`,
        pickupDate: selectedDate,
        totalEstimate: formatPrice(currentFare),
        serviceMode:
          bookingMode === 'seat'
            ? `Carpool Seat (${seatsRequested})`
            : tripType === 'return'
            ? 'Return Trip'
            : 'One Way',
        bookingRef: `C2C-${Math.floor(10000 + Math.random() * 90000)}`,
      },
      initialGreeting: `Assalam-o-Alaikum ${ride.op}! I am interested in your City to City ride from ${ride.fromCity} to ${ride.toCity} on ${selectedDate}. Are seats/car available?`,
    });

    router.push(`/inbox?conv=${convId}`);
  };

  const handleCopyShare = () => {
    try {
      navigator.clipboard.writeText(window.location.href);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {}
  };

  const handleBookingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ride) return;
    const user = getActiveUser();
    if (!user) {
      const currentPath = typeof window !== 'undefined' ? window.location.pathname : `/city-to-city/${ride.id}`;
      router.push(`/login?redirect=${encodeURIComponent(currentPath)}`);
      return;
    }

    const isUuidTrip = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(ride.id));
    try {
      if (isUuidTrip && bookingMode === 'seat') {
        const res = await fetch('/api/intercity/book', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            tripId: ride.id,
            seatsCount: seatsRequested,
            pickupLocation: pickupAddress || ride.pickupPoint || ride.fromCity,
            dropoffLocation: dropoffAddress || ride.dropPoint || ride.toCity,
          }),
        });
        const data = await res.json().catch(() => null);
        if (!res.ok) {
          alert(data?.error || 'Could not reserve intercity seat.');
          return;
        }
      } else {
        const res = await fetch('/api/bookings', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            listerId: (ride as any).providerId,
            listingId: ride.id,
            listingTitle: `${ride.fromCity} to ${ride.toCity} (${ride.car})`,
            serviceType: 'CITY_TO_CITY',
            startDate: selectedDate,
            endDate: tripType === 'return' && returnDate ? returnDate : selectedDate,
            pickupLocation: pickupAddress || ride.pickupPoint || ride.fromCity,
            dropoffLocation: dropoffAddress || ride.dropPoint || ride.toCity,
            totalAmountPkr: currentFare,
            specialRequests: `${bookingMode === 'seat' ? `${seatsRequested} seat(s)` : 'Full Car'} · ${tripType}`,
          }),
        });
        const data = await res.json().catch(() => null);
        if (!res.ok) {
          alert(data?.error || 'Could not place intercity booking.');
          return;
        }
      }
    } catch {
      alert('Network error while placing intercity booking.');
      return;
    }

    recordLead({
      providerId: (ride as any).providerId,
      listingId: ride.id,
      listingTitle: `${ride.fromCity} to ${ride.toCity} (${ride.car})`,
      targetOwnerId: (ride as any).providerId,
      targetOwnerName: ride.op,
      targetOwnerPhone: ride.phone,
      listerPhone: ride.phone,
      customerName: user.name || 'Booking Requester',
      customerPhone: user.phone || 'Online Request',
      customerCity: ride.fromCity,
      type: 'BOOKING_REQUEST',
      serviceType: 'City to City',
      notes: `Request for ${ride.fromCity} to ${ride.toCity} on ${selectedDate} (${bookingMode === 'seat' ? `${seatsRequested} seat(s)` : 'Full Car'} · ${tripType}) · Pickup: ${pickupAddress}`,
    });
    setBookingSuccess(true);
  };

  if (!ride && !dynamicChecked) {
    return <DetailPageSkeleton withHeader={true} />;
  }

  if (!ride) {
    return (
      <div className="min-h-screen bg-[#F7F8FA] flex flex-col justify-between font-sans">
        <AppHeader />
        <main className="max-w-xl mx-auto px-4 py-20 text-center space-y-4">
          <div className="w-16 h-16 rounded-3xl bg-slate-200 text-slate-700 flex items-center justify-center mx-auto text-2xl font-bold shadow-inner">
            <Car className="w-8 h-8 text-slate-600" />
          </div>
          <h1 className="font-heading font-black text-2xl sm:text-3xl text-slate-900 tracking-tight">
            Intercity Route Not Found
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            The city-to-city route listing you requested is not available or may have been updated.
          </p>
          <div className="pt-2 flex items-center justify-center gap-3">
            <Link
              href="/city-to-city"
              className="px-6 py-3 bg-gr-fill hover:bg-gr-fill-hover text-white rounded-2xl font-heading font-extrabold text-sm transition shadow-md"
            >
              Browse All Intercity Routes
            </Link>
          </div>
        </main>
        <AppFooter />
        <MobileNavBar />
      </div>
    );
  }

  const isPaused = isListingPaused(ride.id, ride.op) || isListingPaused(ride.id, ride.phone);
  const storeSlug = getStoreSlugForOwner(ride.op);

  return (
    <div className="min-h-screen bg-[var(--bg)] font-sans text-[var(--ink)] flex flex-col justify-between">
      <AppHeader />

      <main className="flex-1 max-w-[1240px] w-full mx-auto px-4 sm:px-8 py-4 sm:py-6 md:py-10 flex flex-col gap-4 sm:gap-6 pb-24 lg:pb-16">
        {/* Paused Route Notice */}
        {isPaused && (
          <div className="p-5 sm:p-6 bg-amber-50 border-2 border-amber-400 rounded-3xl flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-sm animate-in fade-in">
            <div className="space-y-1.5 min-w-0">
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-black bg-amber-200 text-amber-900 uppercase tracking-wider">
                  ⚠️ Route Offline · Renewal Due
                </span>
                <span className="text-xs text-amber-800 font-bold">Operator Subscription Inactive</span>
              </div>
              <p className="text-xs sm:text-sm text-amber-950 leading-relaxed">
                <strong>For Passengers:</strong> This intercity route is temporarily offline due to operator subscription renewal. Please browse alternative active routes.
              </p>
              <p className="text-xs text-amber-800">
                <strong>For Route Operator:</strong> Sign in to your dashboard to renew your subscription and reactivate your live routes.
              </p>
            </div>
            <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
              <Link
                href="/login?returnUrl=/subscription"
                className="h-10 px-4 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-black text-xs transition flex items-center justify-center gap-1.5 shadow-sm"
              >
                Operator Sign In to Renew
              </Link>
              <a
                href={`https://wa.me/923001234567?text=${encodeURIComponent(`Assalam-o-Alaikum Admin, I am operator for route ${ride.fromCity} to ${ride.toCity} (${ride.id}) and need help with subscription renewal.`)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="h-10 px-3.5 rounded-xl border border-amber-400 bg-white hover:bg-amber-100 text-amber-900 font-bold text-xs transition flex items-center justify-center gap-1.5 shadow-2xs"
              >
                <WhatsAppIcon className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                <span>Admin Support</span>
              </a>
              <Link
                href="/city-to-city"
                className="h-10 px-3.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 font-bold text-xs transition flex items-center justify-center gap-1.5 shadow-2xs"
              >
                Browse All Routes
              </Link>
            </div>
          </div>
        )}
        {/* Mobile App Navigation Bar (Native App Look) */}
        <div className="md:hidden flex items-center justify-between gap-2 pb-1">
          <button
            type="button"
            onClick={() => router.back()}
            className="w-10 h-10 rounded-2xl flex items-center justify-center bg-slate-100 hover:bg-slate-200 active:scale-95 text-slate-800 transition cursor-pointer shrink-0 shadow-2xs border border-slate-200/80"
            aria-label="Back"
          >
            <ChevronLeft className="w-5 h-5 text-slate-800 stroke-[2.5]" />
          </button>

          <div className="flex-1 min-w-0 text-center px-1">
            <span className="font-heading font-black text-sm text-[#101828] truncate block">
              {ride.fromCity} ➔ {ride.toCity}
            </span>
            <span className="text-[10px] text-blue-700 font-bold block truncate">
              {ride.car} · Intercity Motorway
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleCopyShare}
              className="w-10 h-10 rounded-2xl border border-slate-200/80 bg-white text-slate-700 flex items-center justify-center hover:bg-slate-50 transition active:scale-95 shadow-2xs cursor-pointer"
              aria-label="Share route"
            >
              {copiedLink ? <Check className="w-4 h-4 text-emerald-600 stroke-[2.5]" /> : <Share2 className="w-4 h-4 text-slate-700" />}
            </button>

            <button
              type="button"
              onClick={handleToggleSaveRide}
              className={`w-10 h-10 rounded-2xl border flex items-center justify-center transition active:scale-95 shadow-2xs cursor-pointer ${
                isSaved
                  ? 'border-rose-200 bg-rose-50 text-rose-700'
                  : 'border-slate-200/80 bg-white text-slate-700 hover:bg-slate-50'
              }`}
              aria-label={isSaved ? 'Remove from wishlist' : 'Save to wishlist'}
            >
              <Heart className={`w-4 h-4 ${isSaved ? 'text-rose-600 fill-rose-600' : 'text-slate-700'}`} />
            </button>
          </div>
        </div>

        {/* Desktop Navigation Breadcrumb */}
        <div className="hidden md:flex items-center justify-between flex-wrap gap-2 text-sm text-[#667085]">
          <nav aria-label="Breadcrumb" className="flex items-center gap-2">
            <Link href="/" className="hover:text-[#101828]">
              Home
            </Link>
            <span>/</span>
            <Link href="/city-to-city" className="hover:text-[#101828]">
              City to City
            </Link>
            <span>/</span>
            <span className="text-[#101828] font-semibold">
              {ride.fromCity} to {ride.toCity}
            </span>
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopyShare}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 transition cursor-pointer"
            >
              {copiedLink ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Link Copied</span>
                </>
              ) : (
                <>
                  <Share2 className="w-3.5 h-3.5 text-slate-500" />
                  <span>Share Route</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleToggleSaveRide}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition cursor-pointer shadow-2xs ${
                isSaved
                  ? 'border-rose-200 bg-rose-50 text-rose-700'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
              aria-label={isSaved ? 'Remove from wishlist' : 'Save to wishlist'}
            >
              <Heart className={`w-3.5 h-3.5 ${isSaved ? 'text-rose-600 fill-rose-600' : 'text-slate-500'}`} />
              <span>{isSaved ? 'Saved' : 'Save'}</span>
            </button>
          </div>
        </div>

        {/* Uploaded Vehicle Photo Gallery (1 to 5 Photos) */}
        <UnifiedPhotoGalleryViewer
          images={(ride as any).images}
          title={`${ride.car} — ${ride.fromCity} to ${ride.toCity}`}
          fallbackHint={ride.car}
        />

        {/* Route Hero Card */}
        <div className="rounded-3xl bg-gradient-to-r from-blue-900 via-slate-900 to-indigo-950 text-white p-6 sm:p-10 shadow-lg relative overflow-hidden">
          <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-3">
              <div className="flex items-center gap-2 flex-wrap">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 backdrop-blur-md text-xs font-bold text-blue-200 border border-white/20">
                  {ride.rideType === 'SEAT_SHARING' ? (
                    <Users className="w-3.5 h-3.5 text-emerald-300" />
                  ) : ride.rideType === 'BOTH' ? (
                    <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                  ) : (
                    <Car className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {ride.rideType === 'SEAT_SHARING'
                      ? `Carpool Seat Sharing · ${ride.availableSeats || 1} Seat Available`
                      : ride.rideType === 'BOTH'
                      ? 'Seat Sharing & Private Car Service'
                      : 'Private Intercity Motorway Service'}
                  </span>
                </div>
                {Boolean((ride as any).isTopTrusted) && (
                  <span className="px-3 py-1 rounded-full bg-slate-950 text-amber-300 border border-amber-400/70 text-xs font-black uppercase">
                    👑 #1 Top Trusted
                  </span>
                )}
                {Boolean((ride as any).isFeaturedDb) && (
                  <span className="px-3 py-1 rounded-full bg-gradient-to-r from-amber-500 to-orange-600 text-white text-xs font-black uppercase">
                    ★ Featured
                  </span>
                )}
                <BlueVerifiedBadge verified={Boolean(ride.ver)} showText style={{ background: '#FFFFFF' }} />
              </div>
              <h1 className="font-heading font-black text-lg sm:text-2xl md:text-3xl lg:text-4xl tracking-tight leading-tight">
                {ride.fromCity} <span className="text-blue-400">➔</span> {ride.toCity}
              </h1>
              <p className="text-slate-300 text-sm sm:text-base max-w-xl">
                {ride.car} · {ride.duration} · {ride.departureTime || ride.time}
              </p>
            </div>

            <div className="flex flex-col items-start md:items-end bg-white/10 backdrop-blur-md p-4 sm:p-5 rounded-2xl border border-white/15">
              <span className="text-xs text-blue-200 font-bold uppercase tracking-wider">
                {ride.rideType === 'SEAT_SHARING' && ride.pricePerSeat
                  ? 'Per Seat Rate'
                  : 'Starting from'}
              </span>
              <div className="font-heading font-black text-2xl sm:text-3xl text-white">
                {ride.rideType === 'SEAT_SHARING' && ride.pricePerSeat
                  ? formatPrice(ride.pricePerSeat)
                  : formatPrice(ride.one)}
              </div>
              <span className="text-xs text-slate-300">
                {ride.rideType === 'SEAT_SHARING' && ride.pricePerSeat
                  ? `${ride.availableSeats || 1} of ${ride.totalSeats || 4} seats open`
                  : ride.pricePerSeat
                  ? `Private car · or ${formatPrice(ride.pricePerSeat)}/seat`
                  : 'One-way private hire'}
              </span>
            </div>
          </div>
        </div>

        {/* Quick Mobile Action Bar: Book Ride & In-App Chat */}
        <div className="lg:hidden flex items-center gap-2 p-3 rounded-2xl bg-blue-50/80 border border-blue-200 shadow-2xs">
          <button
            type="button"
            onClick={scrollToBooking}
            className="flex-1 h-11 px-4 bg-blue-700 hover:bg-blue-800 text-white rounded-xl font-heading font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-sm transition active:scale-[0.99] cursor-pointer"
          >
            <Calendar className="w-4 h-4 text-blue-200 shrink-0" />
            <span>Book Ride</span>
          </button>
          <button
            type="button"
            onClick={handleDirectChat}
            className="h-11 px-4 bg-white hover:bg-slate-50 text-blue-900 border border-blue-300 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 shadow-2xs transition active:scale-[0.99] cursor-pointer shrink-0"
            title="Chat directly on GoRido"
          >
            <MessageSquare className="w-4 h-4 text-blue-600 fill-blue-100 shrink-0" />
            <span>Chat</span>
          </button>
        </div>

        {/* Main 2-Column Content */}
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_380px] gap-8 items-start pt-2">
          {/* Left Column: Details & Operator Identity */}
          <div className="flex flex-col gap-5">
            {/* Clickable Host / Operator Identity Section */}
            <Link
              href={`/store/${storeSlug}`}
              className="p-4 sm:p-5 rounded-2xl bg-slate-50 hover:bg-slate-100/90 flex items-center gap-4 border border-slate-200/80 hover:border-slate-300 transition group cursor-pointer"
              title={`View ${ride.op}'s Public Storefront`}
            >
              <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-blue-900 text-white flex items-center justify-center font-heading font-extrabold text-lg sm:text-xl shrink-0 group-hover:scale-105 transition">
                {ride.op.slice(0, 2).toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="font-heading font-extrabold text-sm sm:text-base text-slate-900 group-hover:text-blue-700 transition truncate">
                    Operated by {ride.op}
                  </h3>
                  <BlueVerifiedBadge verified={Boolean(ride.ver)} showText />
                  <span className="px-2 py-0.5 rounded-md bg-blue-100 text-blue-800 text-[10px] font-bold">
                    Fleet Store ➔
                  </span>
                </div>
                <p className="text-xs text-slate-500 truncate mt-0.5">
                  Direct intercity transport host · {isPakistan ? 'Dedicated driver with vehicle' : 'Dedicated captain with vehicle'}
                </p>
              </div>
              <span className="hidden sm:inline-block px-3 py-1 rounded-full bg-white text-slate-700 text-xs font-bold border border-slate-200 shadow-2xs">
                Direct Host
              </span>
            </Link>

            {/* Quick Specs Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="p-3.5 border border-slate-200/80 rounded-2xl flex flex-col gap-1 bg-white">
                <Clock className="w-4 h-4 text-blue-600" />
                <span className="text-[11px] text-slate-500">Duration</span>
                <span className="font-heading font-bold text-xs sm:text-sm text-slate-900 truncate">
                  {ride.duration}
                </span>
              </div>
              <div className="p-3.5 border border-slate-200/80 rounded-2xl flex flex-col gap-1 bg-white">
                <Users className="w-4 h-4 text-blue-600" />
                <span className="text-[11px] text-slate-500">Seating</span>
                <span className="font-heading font-bold text-xs sm:text-sm text-slate-900 truncate">
                  {ride.rideType === 'SEAT_SHARING'
                    ? `${ride.availableSeats || 1} of ${ride.totalSeats || 4} Open`
                    : `Up to ${ride.totalSeats || 4} Passengers`}
                </span>
              </div>
              <div className="p-3.5 border border-slate-200/80 rounded-2xl flex flex-col gap-1 bg-white">
                <Briefcase className="w-4 h-4 text-blue-600" />
                <span className="text-[11px] text-slate-500">Luggage</span>
                <span className="font-heading font-bold text-xs sm:text-sm text-slate-900 truncate">
                  {ride.bag}
                </span>
              </div>
              <div className="p-3.5 border border-slate-200/80 rounded-2xl flex flex-col gap-1 bg-white">
                <MapPin className="w-4 h-4 text-blue-600" />
                <span className="text-[11px] text-slate-500">Pickup Point</span>
                <span className="font-heading font-bold text-xs sm:text-sm text-slate-900 truncate" title={ride.pickupPoint || `Doorstep in ${ride.fromCity}`}>
                  {ride.pickupPoint || `Doorstep in ${ride.fromCity}`}
                </span>
              </div>
            </div>

            {(ride.pickupPoint || ride.dropPoint || ride.departureTime) && (
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Boarding / Pickup</span>
                  <span className="font-bold text-slate-900">{ride.pickupPoint || `Flexible in ${ride.fromCity}`}</span>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Drop-off Terminal / Area</span>
                  <span className="font-bold text-slate-900">{ride.dropPoint || `Flexible in ${ride.toCity}`}</span>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Schedule & Timing</span>
                  <span className="font-bold text-emerald-800">{ride.departureDate || 'Daily'} · {ride.departureTime || ride.time}</span>
                </div>
              </div>
            )}

            {/* Route Highlights & Inclusions (Mobile Accordion) */}
            <div className="rounded-2xl border border-slate-200 bg-white shadow-2xs overflow-hidden transition">
              <button
                type="button"
                onClick={() => setFeaturesOpen((prev) => !prev)}
                className="w-full p-4 sm:p-5 flex items-center justify-between gap-3 text-left hover:bg-slate-50/80 transition cursor-pointer"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="font-heading font-extrabold text-sm sm:text-base text-slate-900 flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      <span>Route Highlights & Inclusions</span>
                    </h2>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-blue-50 text-blue-800 border border-blue-200">
                      Private Service
                    </span>
                  </div>
                  {/* Summary preview */}
                  <div className="flex items-center gap-1.5 flex-wrap pt-1.5 text-[11px] text-slate-600">
                    <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-slate-200/60">
                      Doorstep Pickup
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-slate-200/60">
                      Direct Dropoff
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-slate-200/60">
                      Motorway AC Sedan
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0 text-slate-400">
                  <span className="text-[11px] font-bold hidden sm:inline text-slate-500">
                    {featuresOpen ? 'Collapse' : 'View all'}
                  </span>
                  <div className={`p-1.5 rounded-lg bg-slate-100 text-slate-600 transition-transform duration-200 ${featuresOpen ? 'rotate-180' : ''}`}>
                    <ChevronDown className="w-4 h-4" />
                  </div>
                </div>
              </button>

              {featuresOpen && (
                <div className="p-4 sm:p-5 pt-0 border-t border-slate-100 space-y-3.5 animate-in fade-in">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs sm:text-sm text-slate-700">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>Doorstep pickup from anywhere in {ride.fromCity}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>Direct dropoff at your exact destination in {ride.toCity}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>Full air-conditioned comfortable private sedan</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>Comfort stop on Motorway service area as requested</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>No shared strangers — exclusive car for your group</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>Direct payment to driver upon completion</span>
                    </div>
                  </div>

                  {/* Tags */}
                  <div className="flex items-center gap-1.5 flex-wrap pt-2 border-t border-slate-100">
                    {ride.tags.map((t) => (
                      <span
                        key={t}
                        className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-700"
                      >
                        {t}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Direct Safety Notice (Mobile Accordion) */}
            <div className="rounded-2xl border border-slate-200 bg-white shadow-2xs overflow-hidden transition">
              <button
                type="button"
                onClick={() => setPoliciesOpen((prev) => !prev)}
                className="w-full p-4 sm:p-5 flex items-center justify-between gap-3 text-left hover:bg-slate-50/80 transition cursor-pointer"
              >
                <div className="min-w-0 flex-1">
                  <h2 className="font-heading font-extrabold text-sm sm:text-base text-slate-900 flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-blue-700" />
                    <span>Travel Policies & Toll Information</span>
                  </h2>
                  {!policiesOpen && (
                    <p className="text-xs text-slate-500 line-clamp-1 pt-1">
                      Direct driver settlement, motorway comfort stops & toll tax policies.
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-1 shrink-0 text-slate-400">
                  <span className="text-[11px] font-bold hidden sm:inline text-slate-500">
                    {policiesOpen ? 'Collapse' : 'Read'}
                  </span>
                  <div className={`p-1.5 rounded-lg bg-slate-100 text-slate-600 transition-transform duration-200 ${policiesOpen ? 'rotate-180' : ''}`}>
                    <ChevronDown className="w-4 h-4" />
                  </div>
                </div>
              </button>
              {policiesOpen && (
                <div className="p-4 sm:p-5 pt-0 border-t border-slate-100 text-xs text-slate-600 leading-relaxed space-y-2 animate-in fade-in">
                  <p>
                    <strong>Notice:</strong> GoRido provides a direct communication bridge between passengers and independent fleet hosts.
                  </p>
                  <p>
                    Confirm departure schedule, toll fee policy, and luggage capacity directly with the operator via phone or WhatsApp before traveling.
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Pricing & Contact Card */}
          <aside id="city-ride-booking-section" className="relative lg:sticky lg:top-24 border border-slate-200/90 rounded-3xl p-5 sm:p-6 bg-white shadow-lg space-y-5 scroll-mt-24 mb-4">
            {isPaused ? (
              <div className="space-y-4 py-2">
                <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-950 flex items-start gap-3">
                  <span className="text-xl">⚠️</span>
                  <div className="text-xs space-y-1">
                    <strong className="block font-heading font-extrabold text-sm text-amber-900">
                      Route Temporarily Offline
                    </strong>
                    <p className="text-amber-800 leading-relaxed">
                      Online seat booking is temporarily paused for this operator due to scheduled subscription renewal.
                    </p>
                  </div>
                </div>

                <div className="space-y-2 pt-1">
                  <Link
                    href="/city-to-city"
                    className="w-full h-11 rounded-xl bg-gr-fill hover:bg-gr-fill-hover text-white font-heading font-extrabold text-xs flex items-center justify-center gap-2 transition shadow cursor-pointer"
                  >
                    Browse Other Intercity Routes
                  </Link>
                  <Link
                    href="/login?returnUrl=/subscription"
                    className="w-full h-10 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-950 font-bold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
                  >
                    Operator Sign In to Renew
                  </Link>
                </div>
              </div>
            ) : (
              <>
            {/* Booking Mode Selector (Seat Sharing vs Full Private Car) */}
            {supportsSeatSharing && supportsFullCar && (
              <div className="grid grid-cols-2 gap-1.5 p-1 bg-emerald-50/70 border border-emerald-200/70 rounded-xl">
                <button
                  type="button"
                  onClick={() => setBookingMode('seat')}
                  className={`h-9 rounded-lg text-xs font-bold transition cursor-pointer flex items-center justify-center gap-1 ${
                    bookingMode === 'seat'
                      ? 'bg-gr-fill text-white shadow-xs'
                      : 'text-emerald-900 hover:bg-emerald-100/70'
                  }`}
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>Seat Sharing</span>
                </button>
                <button
                  type="button"
                  onClick={() => setBookingMode('full_car')}
                  className={`h-9 rounded-lg text-xs font-bold transition cursor-pointer flex items-center justify-center gap-1 ${
                    bookingMode === 'full_car'
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <Car className="w-3.5 h-3.5" />
                  <span>Full Car</span>
                </button>
              </div>
            )}

            {/* Seat Quantity Selector when booking shared seat */}
            {bookingMode === 'seat' && supportsSeatSharing && (
              <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-emerald-50/80 border border-emerald-200 text-xs">
                <div>
                  <span className="font-bold text-emerald-950 block">Seats Required</span>
                  <span className="text-[10px] text-emerald-700">
                    {ride.availableSeats || 1} seat(s) open at {formatPrice(ride.pricePerSeat || 1500)}/seat
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSeatsRequested((prev) => Math.max(1, prev - 1))}
                    className="w-7 h-7 rounded-lg bg-white border border-emerald-300 font-bold text-slate-800 hover:bg-emerald-100 cursor-pointer"
                  >
                    −
                  </button>
                  <span className="font-heading font-extrabold text-sm text-emerald-950 w-4 text-center">
                    {seatsRequested}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setSeatsRequested((prev) =>
                        Math.min(ride.availableSeats || 3, prev + 1)
                      )
                    }
                    className="w-7 h-7 rounded-lg bg-white border border-emerald-300 font-bold text-slate-800 hover:bg-emerald-100 cursor-pointer"
                  >
                    +
                  </button>
                </div>
              </div>
            )}

            {/* Trip Type Selector */}
            <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-xl">
              <button
                type="button"
                onClick={() => setTripType('oneway')}
                className={`h-9 rounded-lg text-xs font-bold transition cursor-pointer flex items-center justify-center ${
                  tripType === 'oneway'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                One Way
              </button>
              <button
                type="button"
                onClick={() => setTripType('return')}
                className={`h-9 rounded-lg text-xs font-bold transition cursor-pointer flex items-center justify-center ${
                  tripType === 'return'
                    ? 'bg-white text-blue-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Return Trip
              </button>
            </div>

            {/* Pricing Display */}
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100 text-center space-y-1">
              <span className="text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                {bookingMode === 'seat' && supportsSeatSharing
                  ? `${seatsRequested} ${seatsRequested === 1 ? 'Shared Seat' : 'Shared Seats'} (${tripType === 'return' ? 'Return' : 'One Way'})`
                  : tripType === 'return'
                  ? 'Round Trip Fare'
                  : 'One Way Direct Fare'}
              </span>
              <div className="font-heading font-black text-3xl text-slate-900">
                {formatPrice(currentFare)}
              </div>
              <p className="text-xs text-slate-500">
                {bookingMode === 'seat' && supportsSeatSharing
                  ? `Carpool shared rate · Verified highway vehicle`
                  : tripType === 'return'
                  ? 'Includes same day or designated return'
                  : 'Total vehicle rate for entire car'}
              </p>
            </div>

            {/* Step-wise Priority Booking & Contact Buttons:
                1) Primary: Book & Chat with Operator
                2) Secondary: WhatsApp & Call */}
            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={handleDirectChat}
                className="w-full h-11 rounded-xl bg-gr-fill hover:bg-gr-fill-hover text-white font-heading font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 transition cursor-pointer shadow-sm active:scale-[0.99]"
              >
                <MessageSquare className="w-4 h-4 text-emerald-200" />
                <span>Book &amp; Chat with Operator</span>
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleWhatsApp}
                  className="h-10 rounded-xl bg-[#25D366]/15 hover:bg-[#25D366]/25 border border-[#25D366]/40 text-[#075E54] font-bold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer active:scale-[0.99]"
                >
                  <WhatsAppIcon className="w-4 h-4 text-[#25D366] shrink-0" />
                  <span>WhatsApp</span>
                </button>

                <button
                  type="button"
                  onClick={handleCall}
                  className="h-10 rounded-xl border border-purple-200 bg-purple-50/70 hover:bg-purple-100 text-purple-900 font-bold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer active:scale-[0.99]"
                  title={phoneRevealed ? `Call host directly: ${ride.phone}` : 'Click to show phone number'}
                >
                  <Phone className="w-3.5 h-3.5 text-purple-600 shrink-0" />
                  <span className="truncate">{phoneRevealed ? ride.phone : 'Call Host'}</span>
                </button>
              </div>
            </div>

            {/* Booking Inquiry Form */}
            {bookingSuccess ? (
              <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-center space-y-2">
                <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto" />
                <h4 className="font-heading font-bold text-sm text-emerald-900">
                  Request Dispatched!
                </h4>
                <p className="text-xs text-emerald-700">
                  {ride.op} has been notified. They will call or message you shortly.
                </p>
              </div>
            ) : (
              <form suppressHydrationWarning onSubmit={handleBookingSubmit} className="space-y-3 pt-2 border-t border-slate-100">
                <span className="text-xs font-bold text-slate-700 block">
                  Or Send Booking Request
                </span>

                <div className="space-y-1">
                  <span className="text-[11px] font-semibold text-[var(--mut)] block">
                    {t('Travel date', 'Jane ki tareekh')}
                  </span>
                  <button
                    type="button"
                    onClick={() => setCalendarOpen(true)}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-[var(--line)] bg-[var(--bg)] hover:border-[var(--a)] flex items-center justify-between text-xs font-heading font-bold text-[var(--ink)] cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <Calendar className="w-3.5 h-3.5 text-[var(--a)]" />
                      <span>
                        {selectedDate
                          ? formatShortHumanDate(selectedDate, lang)
                          : t('Pick date', 'Tareekh')}
                      </span>
                    </span>
                    <span className="text-[var(--a)]">{t('Change', 'Badlein')}</span>
                  </button>
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-slate-500">Pickup Area in {ride.fromCity}</label>
                  <input suppressHydrationWarning
                    type="text"
                    placeholder="e.g. DHA Phase 5 or Gulberg"
                    value={pickupAddress}
                    onChange={(e) => setPickupAddress(e.target.value)}
                    className="w-full h-9 px-2.5 rounded-lg border border-slate-200 text-xs text-slate-900 outline-none focus:border-blue-500"
                    required
                  />
                </div>

                <button
                  type="submit"
                  className="w-full h-11 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs sm:text-sm transition cursor-pointer shadow-md active:scale-[0.99] flex items-center justify-center gap-2"
                >
                  <Calendar className="w-4 h-4 text-emerald-400" />
                  <span>Submit Intercity Ride Inquiry</span>
                </button>
                <p className="text-[11px] text-slate-500 text-center font-medium pt-1">
                  Direct operator booking · Instant WhatsApp confirmation
                </p>
              </form>
            )}
            </>
            )}
          </aside>
        </div>
      </main>

      {/* Mobile App Sticky Action Bar (Direct, Elevated, Never Hidden Behind Menu) */}
      {isPaused ? (
        <div className="lg:hidden fixed bottom-0 left-0 right-0 p-3 bg-amber-50/95 backdrop-blur-md border-t-2 border-amber-300 shadow-2xl flex items-center justify-between z-50">
          <div className="min-w-0 pr-2">
            <span className="text-xs font-black text-amber-900 block truncate">Route Offline</span>
            <span className="text-[10px] text-amber-700 block truncate">Operator renewal due</span>
          </div>
          <Link
            href="/city-to-city"
            className="h-10 px-4 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-extrabold text-xs flex items-center gap-1 shadow-md"
          >
            Browse Routes
          </Link>
        </div>
      ) : (
        <UnifiedMobileStickyBar
          priceText={formatPrice(currentFare)}
          unitText={bookingMode === 'seat' && supportsSeatSharing ? '/seat' : '/car'}
          subText={`${ride.fromCity} → ${ride.toCity}`}
          onCall={handleCall}
          onChat={handleDirectChat}
          onWhatsApp={handleWhatsApp}
          onBook={handleDirectChat}
          bookLabel="Book"
          phoneTitle={phoneRevealed ? ride.phone : 'Click to show phone number'}
        />
      )}

      <RangeCalendarModal
        open={calendarOpen}
        onClose={() => setCalendarOpen(false)}
        mode="single"
        startDate={selectedDate}
        endDate=""
        title={t('Pick travel date', 'Jane ki tareekh chunein')}
        onApply={(d) => setSelectedDate(d)}
      />

      <div className="hidden md:block">
        <AppFooter />
      </div>
    </div>
  );
}

