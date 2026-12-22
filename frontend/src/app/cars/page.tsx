'use client';

import React, { useState, useMemo, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Car,
  Search,
  MapPin,
  ChevronDown,
  Filter,
  ArrowLeft,
  Phone,
  Heart,
  ShieldCheck,
  Check,
  SlidersHorizontal,
  X,
  Sparkles,
  ArrowRight,
} from 'lucide-react';
import { AppHeader } from '@/components/AppHeader';
import { MobileNavBar } from '@/components/MobileNavBar';
import { WhatsAppIcon } from '@/components/WhatsAppIcon';
import { BlueVerifiedBadge } from '@/components/BlueVerifiedBadge';
import { CARS_DATA, VehicleCardItem } from '@/data/marketplaceData';
import { isListingPaused, getActiveUser } from '@/data/userAuth';
import {
  setPendingWishlist,
  consumeWishlistToast,
  saveWishlistItem,
  removeWishlistItem,
  getSavedWishlistItems,
} from '@/data/wishlist';
import { formatPKR } from '@/lib/api';

const PAK_CITIES = [
  'All Cities',
  'Karachi',
  'Hyderabad',
  'Lahore',
  'Islamabad',
  'Multan',
  'Faisalabad',
  'Peshawar',
  'Rawalpindi',
  'Quetta',
  'Sialkot',
  'Gujranwala',
];

const CAR_CATEGORIES = [
  'All Cars',
  'Sedans',
  'SUVs & 4x4',
  'Economy',
  'Luxury',
  'Vans & Hiace',
];

function CarsDirectoryContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  // Initial params
  const paramCity = searchParams?.get('city') || '';
  const paramSearch = searchParams?.get('search') || '';
  const paramCat = searchParams?.get('category') || '';
  const paramTrans = searchParams?.get('transmission') || '';

  // State (Default to All Cities so all approved listings appear immediately)
  const [selectedCity, setSelectedCity] = useState(paramCity || 'All Cities');
  const [searchQuery, setSearchQuery] = useState(paramSearch || '');
  const [selectedCategory, setSelectedCategory] = useState(paramCat || 'All Cars');
  const [selectedTransmission, setSelectedTransmission] = useState(paramTrans || 'All');
  const [sortBy, setSortBy] = useState<'recommended' | 'price_low' | 'price_high' | 'rating'>('recommended');
  const [savedCarIds, setSavedCarIds] = useState<string[]>([]);
  const [dbCars, setDbCars] = useState<VehicleCardItem[]>([]);
  const [loadingDbCars, setLoadingDbCars] = useState<boolean>(true);
  const [carsLoadError, setCarsLoadError] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [cityDropdownOpen, setCityDropdownOpen] = useState(false);

  // Sync with params if they change
  useEffect(() => {
    if (paramCity && paramCity !== selectedCity) setSelectedCity(paramCity);
    if (paramSearch && paramSearch !== searchQuery) setSearchQuery(paramSearch);
  }, [paramCity, paramSearch]);

  // Load saved vehicles from storage & pending wishlist toast
  useEffect(() => {
    const syncSaved = () => {
      try {
        const saved = getSavedWishlistItems();
        setSavedCarIds(saved.map((c) => c.id));
      } catch {}
    };
    syncSaved();
    window.addEventListener('safarpk_saved_updated', syncSaved);
    window.addEventListener('safarpk_favorites_updated', syncSaved);
    window.addEventListener('safarpk_auth_state_changed', syncSaved);
    window.addEventListener('storage', syncSaved);
    const toast = consumeWishlistToast();
    if (toast) showToast(toast);

    // Fetch live Neon DB vehicle listings
    fetch('/api/listings', { cache: 'no-store' })
      .then((r) => {
        if (!r.ok) throw new Error(`Listings request failed (${r.status})`);
        return r.json();
      })
      .then((data) => {
        if (data?.success && Array.isArray(data.listings)) {
          const mapped: VehicleCardItem[] = data.listings.map((l: any) => {
            const rate = Number(l.daily_rate_pkr || 6500);
            const img = Array.isArray(l.image_gallery) && l.image_gallery[0] ? l.image_gallery[0] : '';
            return {
              id: l.id,
              name: l.title,
              category: l.category || 'Sedan',
              specs: `${l.transmission || 'Automatic'} · ${l.fuel_type || 'Petrol'} · ${l.model_year || 2024}`,
              city: l.city || 'Karachi',
              price: `PKR ${rate.toLocaleString()}`,
              priceNum: rate,
              rating: 4.8,
              owner: l.business_name || l.owner_name || 'Fleet Host',
              phone: l.owner_phone || '+92 300 1234567',
              whatsapp: (l.owner_phone || '923001234567').replace(/\D/g, ''),
              image: img,
              img,
              tint: '#DCEBE3',
              isFeaturedDb: Boolean(l.is_featured === true || l.ad_tier === 'FEATURED'),
              isVerified: Boolean(l.is_verified_partner),
              isTopTrusted: Boolean(l.is_top_trusted),
            } as any;
          });
          setDbCars(mapped);
        } else {
          throw new Error('Listings response was invalid');
        }
      })
      .catch((error) => {
        console.error('Unable to load vehicle listings:', error);
        setCarsLoadError(true);
      })
      .finally(() => setLoadingDbCars(false));

    return () => {
      window.removeEventListener('safarpk_saved_updated', syncSaved);
      window.removeEventListener('safarpk_favorites_updated', syncSaved);
      window.removeEventListener('safarpk_auth_state_changed', syncSaved);
      window.removeEventListener('storage', syncSaved);
    };
  }, []);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const toggleSaveCar = (carId: string, carName: string) => {
    const user = getActiveUser();
    const foundCar = filteredCars.find((c) => c.id === carId) || CARS_DATA.find((c) => c.id === carId);

    if (!user) {
      const currentUrl = typeof window !== 'undefined' ? (window.location.pathname + window.location.search) : '/cars';
      setPendingWishlist({
        id: carId,
        category: 'car',
        title: foundCar?.name || carName,
        name: foundCar?.name || carName,
        specs: foundCar?.specs || 'Verified Car Rental',
        city: foundCar?.city || selectedCity || 'Karachi',
        rate: foundCar?.price || 'PKR 12,000 / day',
        price: foundCar?.price || 'PKR 12,000 / day',
        href: `/listing/${carId}`,
      }, currentUrl);
      window.location.href = `/login?returnUrl=${encodeURIComponent(currentUrl)}&pendingWishlist=1`;
      return;
    }

    if (savedCarIds.includes(carId)) {
      removeWishlistItem(carId);
      setSavedCarIds((prev) => prev.filter((id) => id !== carId));
      showToast(`Removed "${carName}" from wishlist`);
    } else {
      saveWishlistItem({
        id: carId,
        category: 'car',
        title: foundCar?.name || carName,
        name: foundCar?.name || carName,
        specs: foundCar?.specs || 'Verified Car Rental',
        city: foundCar?.city || selectedCity || 'Karachi',
        rate: foundCar?.price || 'PKR 12,000 / day',
        price: foundCar?.price || 'PKR 12,000 / day',
        href: `/listing/${carId}`,
      });
      setSavedCarIds((prev) => [...prev, carId]);
      showToast(`Added "${carName}" to wishlist ❤️`);
    }
  };

  // Live Neon DB Cars only (NO dummy fallback)
  const allCars = useMemo(() => {
    return dbCars;
  }, [dbCars]);

  const filteredCars = useMemo(() => {
    return allCars.filter((car) => {
      // Exclude paused listings or inactive host subscriptions
      if (isListingPaused(car.id, car.owner)) return false;

      // City filter
      if (selectedCity && selectedCity !== 'All Cities') {
        if (car.city.toLowerCase() !== selectedCity.toLowerCase()) {
          return false;
        }
      }

      // Category filter
      if (selectedCategory && selectedCategory !== 'All Cars') {
        if (selectedCategory === 'Economy') {
          if (car.category !== 'Economy' && !car.specs.toLowerCase().includes('fuel') && car.priceNum > 5000) {
            return false;
          }
        } else if (car.category.toLowerCase() !== selectedCategory.toLowerCase()) {
          return false;
        }
      }

      // Transmission filter
      if (selectedTransmission !== 'All') {
        const isAuto = car.specs.toLowerCase().includes('auto') || car.specs.toLowerCase().includes('cvt') || car.specs.toLowerCase().includes('ags');
        if (selectedTransmission === 'Automatic' && !isAuto) return false;
        if (selectedTransmission === 'Manual' && isAuto) return false;
      }

      // Keyword query filter
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const matchesName = car.name.toLowerCase().includes(q);
        const matchesOwner = car.owner.toLowerCase().includes(q);
        const matchesSpecs = car.specs.toLowerCase().includes(q);
        const matchesCity = car.city.toLowerCase().includes(q);
        if (!matchesName && !matchesOwner && !matchesSpecs && !matchesCity) {
          return false;
        }
      }

      return true;
    }).sort((a, b) => {
      if (sortBy === 'price_low') return a.priceNum - b.priceNum;
      if (sortBy === 'price_high') return b.priceNum - a.priceNum;
      if (sortBy === 'rating') return (b.rating || 4.5) - (a.rating || 4.5);
      const aTop = Boolean((a as any).isTopTrusted);
      const bTop = Boolean((b as any).isTopTrusted);
      if (aTop !== bTop) return aTop ? -1 : 1;
      const aFeat = Boolean((a as any).isFeaturedDb);
      const bFeat = Boolean((b as any).isFeaturedDb);
      if (aFeat !== bFeat) return aFeat ? -1 : 1;
      return 0; // recommended default
    });
  }, [allCars, selectedCity, selectedCategory, selectedTransmission, searchQuery, sortBy]);

  return (
    <div className="min-h-screen bg-[#F7F8FA] text-[#101828] font-sans flex flex-col antialiased">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 bg-[#101828] text-white px-4 py-2.5 rounded-2xl shadow-xl font-bold text-xs flex items-center gap-2 animate-fade-in border border-slate-700">
          <Check className="w-4 h-4 text-emerald-400 stroke-[2.4]" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Desktop Header */}
      <div className="hidden md:block">
        <AppHeader />
      </div>

      {/* Mobile Top Header (App Look) */}
      <div className="md:hidden sticky top-0 z-40 bg-white border-b border-[#EEF0F2] px-3.5 pt-2.5 pb-2.5 flex flex-col gap-2 shadow-2xs">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => router.push('/')}
            className="w-9 h-9 rounded-xl flex items-center justify-center bg-slate-100 hover:bg-slate-200 active:scale-95 text-slate-800 transition cursor-pointer shrink-0"
            aria-label="Back to home"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>

          {/* Search Box in Header */}
          <div className="flex-1 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search Corolla, Civic, Yaris, Prado..."
              className="w-full h-10 pl-9 pr-8 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-900 focus:bg-white focus:border-emerald-600 outline-none transition"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="w-5 h-5 rounded-full bg-slate-200 text-slate-600 flex items-center justify-center absolute right-2.5 top-1/2 -translate-y-1/2 text-xs"
              >
                ✕
              </button>
            )}
          </div>

          {/* City Selector Pill */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setCityDropdownOpen(!cityDropdownOpen)}
              className="flex items-center gap-1 h-10 px-2.5 rounded-xl bg-[#E9F3EE] text-[#08513C] font-bold text-xs shrink-0 border border-[#D0E5DA] cursor-pointer"
            >
              <MapPin className="w-3.5 h-3.5 text-[#0B6B4F]" />
              <span className="max-w-[70px] truncate">{selectedCity === 'All Cities' ? 'Pakistan' : selectedCity}</span>
              <ChevronDown className="w-3 h-3 text-slate-500" />
            </button>

            {cityDropdownOpen && (
              <div className="absolute right-0 top-12 w-44 bg-white rounded-2xl shadow-xl border border-slate-200 py-1.5 z-50 max-h-60 overflow-y-auto">
                {PAK_CITIES.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => {
                      setSelectedCity(c);
                      setCityDropdownOpen(false);
                    }}
                    className={`w-full text-left px-3.5 py-2 text-xs font-bold transition flex items-center justify-between ${
                      selectedCity === c ? 'bg-emerald-50 text-[#0B6B4F]' : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span>{c}</span>
                    {selectedCity === c && <Check className="w-3.5 h-3.5 text-emerald-600" />}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Quick Filter Horizontal Scroll */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
          {CAR_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-3 py-1.5 rounded-full text-xs font-bold shrink-0 transition cursor-pointer ${
                selectedCategory === cat
                  ? 'bg-[#101828] text-white shadow-xs'
                  : 'bg-white border border-[#E4E7EC] text-slate-700 hover:bg-slate-50'
              }`}
            >
              {cat}
            </button>
          ))}
          <span className="w-px h-5 bg-slate-200 shrink-0 mx-1" />
          {['All', 'Automatic', 'Manual'].map((tr) => (
            <button
              key={tr}
              type="button"
              onClick={() => setSelectedTransmission(tr)}
              className={`px-3 py-1.5 rounded-full text-xs font-bold shrink-0 transition cursor-pointer ${
                selectedTransmission === tr
                  ? 'bg-emerald-700 text-white shadow-xs'
                  : 'bg-white border border-[#E4E7EC] text-slate-700 hover:bg-slate-50'
              }`}
            >
              {tr}
            </button>
          ))}
        </div>
      </div>

      {/* Main Content Area */}
      <main className="max-w-[1240px] w-full mx-auto px-4 sm:px-8 py-4 sm:py-8 flex-1 flex flex-col gap-5 pb-32 sm:pb-12">
        {/* Desktop Breadcrumb & Heading */}
        <div className="hidden md:flex flex-col gap-2">
          <div className="flex items-center gap-2 text-xs text-[#667085] font-semibold">
            <Link href="/" className="hover:text-[#0B6B4F]">Home</Link>
            <span>/</span>
            <span className="text-[#101828]">Rent a Car</span>
            {selectedCity !== 'All Cities' && (
              <>
                <span>/</span>
                <span className="text-emerald-700 font-bold">{selectedCity}</span>
              </>
            )}
          </div>
          <div className="flex items-center justify-between">
            <div>
              <h1 className="font-heading font-black text-2xl sm:text-3xl text-[#101828]">
                {selectedCity === 'All Cities' ? 'Car Rentals in Pakistan' : `Rent a Car in ${selectedCity}`}
              </h1>
              <p className="text-xs sm:text-sm text-[#475467] mt-1">
                Browse direct fleet rentals with instant WhatsApp &amp; phone contact with owners.
              </p>
            </div>
          </div>
        </div>

        {/* Sort Bar (listing count hidden) */}
        <div className="flex items-center justify-end gap-3 text-xs">
          <div className="flex items-center gap-2">
            <span className="text-slate-500 font-semibold hidden sm:inline">Sort by:</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="px-2.5 py-1.5 rounded-xl bg-white border border-slate-200 font-bold text-xs text-slate-800 outline-none cursor-pointer shadow-2xs"
            >
              <option value="recommended">Recommended</option>
              <option value="price_low">Price: Low to High</option>
              <option value="price_high">Price: High to Low</option>
              <option value="rating">Top Rated (4.8+)</option>
            </select>
          </div>
        </div>

        {/* CARS GRID / LISTING CARDS */}
        {loadingDbCars ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4">
            {Array.from({ length: 6 }).map((_, sIdx) => (
              <div key={sIdx} className="flex flex-col gap-3 bg-white rounded-3xl p-3 border border-slate-200 shadow-2xs animate-pulse">
                <div className="aspect-[4/3] rounded-2xl bg-slate-200" />
                <div className="space-y-2">
                  <div className="h-4 w-2/3 bg-slate-200 rounded-md" />
                  <div className="h-3 w-1/2 bg-slate-100 rounded-md" />
                  <div className="grid grid-cols-3 gap-2 pt-2">
                    <div className="h-8 bg-slate-100 rounded-xl" />
                    <div className="h-8 bg-slate-100 rounded-xl" />
                    <div className="h-8 bg-slate-100 rounded-xl" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : carsLoadError ? (
          <div role="alert" className="p-8 text-center bg-white rounded-3xl border border-rose-200 space-y-3">
            <h3 className="font-bold text-slate-900">Vehicle listings are temporarily unavailable</h3>
            <p className="text-sm text-slate-600">We could not load listings. Please try again shortly.</p>
            <button type="button" onClick={() => window.location.reload()} className="px-4 py-2 rounded-xl bg-[#0B6B4F] text-white font-bold text-sm">
              Try again
            </button>
          </div>
        ) : filteredCars.length === 0 ? (
          <div className="p-12 text-center bg-white rounded-3xl border border-slate-200 shadow-2xs space-y-4 my-8">
            <div className="w-16 h-16 rounded-3xl bg-slate-100 flex items-center justify-center text-3xl mx-auto">
              🚗
            </div>
            <div className="space-y-1">
              <h3 className="font-heading font-black text-lg text-slate-900">
                No vehicles matched your search
              </h3>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                No cars found in {selectedCity} for &ldquo;{searchQuery || selectedCategory}&rdquo;. Try clearing filters or exploring other major cities.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setSelectedCity('All Cities');
                setSelectedCategory('All Cars');
                setSelectedTransmission('All');
                setSearchQuery('');
              }}
              className="px-5 py-2.5 rounded-xl bg-[#0B6B4F] hover:bg-[#08513C] text-white font-bold text-xs transition shadow-xs cursor-pointer inline-flex items-center gap-1.5"
            >
              <span>Reset Filters & View All Pakistan</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4">
            {filteredCars.map((car) => {
              const isSaved = savedCarIds.includes(car.id);
              const cleanPhone = (car.phone || '').replace(/[^0-9]/g, '');
              const waMessage = encodeURIComponent(
                `Hello ${car.owner}, I found your ${car.name} (${car.city}) on Rido. Is it available for rent?`
              );

              const isTopTrusted = Boolean((car as any).isTopTrusted);
              const isFeatured = Boolean((car as any).isFeaturedDb);
              const isVerified = Boolean((car as any).isVerified);

              return (
                <div
                  key={car.id}
                  className={`bg-white rounded-[20px] p-3 flex flex-col gap-3 transition group ${
                    isTopTrusted
                      ? 'border-2 border-amber-500 ring-2 ring-amber-300/60 shadow-md bg-gradient-to-b from-amber-50/70 to-white'
                      : isFeatured
                      ? 'border-2 border-amber-400 ring-2 ring-amber-200/40 shadow-md bg-gradient-to-b from-amber-50/40 to-white'
                      : 'border border-[#EEF0F2] shadow-2xs hover:shadow-md hover:border-emerald-300'
                  }`}
                >
                  {/* Image & Badges */}
                  <div className="relative w-full h-44 rounded-2xl bg-slate-100 overflow-hidden shrink-0">
                    <Link href={`/listing/${car.id}`} className="block w-full h-full">
                      {car.image ? (
                        <img
                          src={car.image}
                          alt={car.name}
                          className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                          loading="lazy"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-4xl">
                          🚗
                        </div>
                      )}
                    </Link>

                    {/* City Badge */}
                    <span className="absolute left-2.5 bottom-2.5 px-2.5 py-1 rounded-full bg-white/95 text-[11px] font-bold text-[#101828] shadow-xs backdrop-blur-xs">
                      {car.city}
                    </span>

                    {/* Category, Top Trusted & Featured Badges */}
                    <div className="absolute left-2.5 top-2.5 flex items-center gap-1.5 flex-wrap">
                      {isTopTrusted && (
                        <span className="px-2 py-0.5 rounded-full bg-slate-950 text-amber-300 border border-amber-400/70 text-[10px] font-black uppercase shadow-xs">
                          👑 #1 Top Trusted
                        </span>
                      )}
                      {isFeatured && (
                        <span className="px-2 py-0.5 rounded-full bg-gradient-to-r from-amber-500 to-orange-600 text-[10px] font-black uppercase text-white shadow-xs">
                          ★ Featured
                        </span>
                      )}
                      <span className="px-2 py-0.5 rounded-lg bg-black/60 text-[10px] font-bold text-white shadow-xs backdrop-blur-xs">
                        {car.category}
                      </span>
                    </div>

                    {/* Wishlist Heart Button */}
                    <button
                      type="button"
                      onClick={() => toggleSaveCar(car.id, car.name)}
                      className="absolute right-2.5 top-2.5 w-8 h-8 rounded-full bg-white/90 hover:bg-white text-slate-500 hover:text-rose-600 flex items-center justify-center shadow-xs transition active:scale-90 cursor-pointer"
                      title={isSaved ? 'Remove from wishlist' : 'Save to wishlist'}
                    >
                      <Heart
                        className={`w-4 h-4 ${
                          isSaved ? 'text-rose-600 fill-rose-600' : 'text-slate-400'
                        }`}
                      />
                    </button>
                  </div>

                  {/* Info Column */}
                  <div className="flex-1 flex flex-col justify-between gap-2.5">
                    <div>
                      <Link href={`/listing/${car.id}`}>
                        <h3 className="font-heading font-extrabold text-base text-[#101828] group-hover:text-emerald-700 transition leading-snug">
                          {car.name}
                        </h3>
                        <p className="text-xs text-[#667085] mt-0.5">{car.specs}</p>
                      </Link>

                      {/* Host & Rating */}
                      <div className="flex items-center gap-1.5 mt-2 text-xs flex-wrap">
                        <span className="flex items-center gap-1 font-bold text-amber-500">
                          ★ {car.rating || 4.8}
                        </span>
                        <span className="text-slate-300">•</span>
                        <span className="font-semibold text-emerald-800 truncate">
                          {car.owner}
                        </span>
                        <BlueVerifiedBadge verified={isVerified} showText size={14} />
                      </div>
                    </div>

                    {/* Rate & Direct Action Buttons */}
                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                      <div>
                        <span className="text-[10px] text-slate-400 font-semibold uppercase block">Daily Rent</span>
                        <span className="font-heading font-black text-base text-[#101828]">
                          PKR {formatPKR(car.priceNum)}
                          <span className="text-xs font-normal text-slate-500"> /day</span>
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        {/* Call Button */}
                        <a
                          href={`tel:${cleanPhone}`}
                          className="w-10 h-10 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 flex items-center justify-center transition active:scale-95 cursor-pointer"
                          title={`Call ${car.owner}`}
                        >
                          <Phone className="w-4 h-4" />
                        </a>

                        {/* Direct WhatsApp Button */}
                        <a
                          href={`https://wa.me/${cleanPhone}?text=${waMessage}`}
                          target="_blank"
                          rel="noreferrer"
                          className="w-10 h-10 rounded-xl bg-[#25D366]/15 hover:bg-[#25D366]/25 text-[#075E54] flex items-center justify-center transition active:scale-95 cursor-pointer border border-[#25D366]/30"
                          title="WhatsApp Owner directly"
                        >
                          <WhatsAppIcon className="w-5 h-5 text-[#25D366]" />
                        </a>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* Mobile App Bottom Nav Bar (No footer on mobile) */}
      <div className="md:hidden">
        <MobileNavBar />
      </div>
    </div>
  );
}

export default function CarsDirectoryPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-white flex items-center justify-center text-xs font-bold text-slate-400">
          Loading Rido Cars Directory...
        </div>
      }
    >
      <CarsDirectoryContent />
    </Suspense>
  );
}
