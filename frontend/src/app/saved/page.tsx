'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  Heart,
  Car,
  User,
  Bus,
  Truck,
  Navigation,
  LogIn,
  UserPlus,
  ShieldCheck,
  RotateCcw,
} from 'lucide-react';
import { AppHeader } from '@/components/AppHeader';
import { AppFooter } from '@/components/AppFooter';
import { MobileNavBar } from '@/components/MobileNavBar';
import { resolveFallbackVehicleWebp } from '@/components/ui/VehicleShowcaseVisual';
import { useUiPreferences } from '@/app/context/UiPreferencesContext';
import { CARS_DATA } from '@/data/marketplaceData';
import { getActiveUser, RegisteredUser } from '@/data/userAuth';
import {
  getSavedWishlistItems,
  removeWishlistItem,
  saveWishlistItem,
} from '@/data/wishlist';
import { primeInstantEntities, primeInstantEntity } from '@/lib/instantTransitCache';

interface SavedItem {
  id: string;
  category: 'car' | 'driver' | 'ride' | 'shuttle' | 'mover';
  name: string;
  sub: string;
  price: string;
  image?: string;
  href: string;
  contacted?: string;
}

export default function SavedItemsPage() {
  const { t } = useUiPreferences();
  const [filterIdx, setFilterIdx] = useState<number>(0);
  const [activeUser, setActiveUser] = useState<RegisteredUser | null>(null);
  const [items, setItems] = useState<SavedItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [undoItem, setUndoItem] = useState<SavedItem | null>(null);

  const mapCategory = (cat: string): SavedItem['category'] => {
    const lower = (cat || '').toLowerCase();
    if (lower.includes('driver')) return 'driver';
    if (lower.includes('shuttle') || lower.includes('pick')) return 'shuttle';
    if (lower.includes('mover') || lower.includes('cargo') || lower.includes('shifting')) return 'mover';
    if (lower.includes('ride') || lower.includes('city') || lower.includes('intercity') || lower.includes('c2c')) return 'ride';
    return 'car';
  };

  const resolveItemHref = (cat: SavedItem['category'], id: string, customHref?: string) => {
    if (customHref && customHref.length > 1) return customHref;
    if (cat === 'ride' || id.startsWith('r-') || id.startsWith('c2c-')) return `/city-to-city/${id}`;
    if (cat === 'shuttle' || id.startsWith('s-')) return `/shuttles/${id}`;
    if (cat === 'mover' || id.startsWith('m-')) return `/movers/${id}`;
    if (cat === 'driver' || id.startsWith('d-')) return `/driver/${id}`;
    return `/listing/${id}`;
  };

  const loadSaved = () => {
    try {
      if (typeof window === 'undefined') return;
      let user = getActiveUser();
      setActiveUser(user);

      if (!user) {
        fetch('/api/auth/me')
          .then((res) => (res.ok ? res.json() : null))
          .then((data) => {
            if (data?.authenticated && data?.user) {
              setActiveUser(data.user);
              user = data.user;
              window.dispatchEvent(new CustomEvent('safarpk_auth_state_changed', { detail: data.user }));
            }
          })
          .catch(() => {});
      }

      if (!user) {
        setItems([]);
        setIsLoading(false);
        return;
      }

      Promise.all([
        fetch('/api/wishlist', { cache: 'no-store', credentials: 'include' })
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null),
        fetch('/api/listings', { cache: 'no-store' })
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null),
      ])
        .then(([dbData, listingsData]) => {
          const livePriceMap = new Map<string, string>();
          const liveImageMap = new Map<string, string>();
          for (const c of CARS_DATA) {
            if (c.id && c.priceNum) {
              livePriceMap.set(String(c.id), `Rs ${Number(c.priceNum).toLocaleString()} / day`);
            }
            if (c.id && c.image && !c.image.includes('images.unsplash.com')) {
              liveImageMap.set(String(c.id), c.image);
            }
          }
          if (listingsData?.success && Array.isArray(listingsData.listings)) {
            primeInstantEntities('car', listingsData.listings);
            for (const l of listingsData.listings) {
              if (l.id && l.daily_rate_pkr) {
                livePriceMap.set(String(l.id), `Rs ${Number(l.daily_rate_pkr).toLocaleString()} / day`);
              }
              const realPhoto =
                Array.isArray(l.image_gallery) && l.image_gallery[0]
                  ? String(l.image_gallery[0])
                  : '';
              if (l.id && realPhoto && !realPhoto.includes('images.unsplash.com')) {
                liveImageMap.set(String(l.id), realPhoto);
              }
            }
          }

          const sanitizeRealPhoto = (raw?: string): string | undefined => {
            if (!raw || typeof raw !== 'string') return undefined;
            const trimmed = raw.trim();
            if (!trimmed || trimmed.includes('images.unsplash.com')) return undefined;
            return trimmed;
          };

          if (dbData && dbData.success && Array.isArray(dbData.items) && dbData.items.length > 0) {
            const dbMapped: SavedItem[] = dbData.items.map((v: any) => {
              const cat = mapCategory(v.category);
              const livePrice = livePriceMap.get(String(v.vehicle_id)) || v.price || '';
              const realImg = liveImageMap.get(String(v.vehicle_id)) || sanitizeRealPhoto(v.image);
              return {
                id: String(v.vehicle_id),
                category: cat,
                name: v.title || 'Saved Listing',
                sub: v.specs ? `${v.specs} · ${v.city || 'Pakistan'}` : v.city || 'Pakistan',
                price: livePrice,
                image: realImg,
                href: resolveItemHref(cat, String(v.vehicle_id), v.href),
              };
            });
            setItems(dbMapped);
          } else {
            const savedList = getSavedWishlistItems();
            const mapped: SavedItem[] = savedList.map((p) => {
              const cat = mapCategory(p.category || '');
              const livePrice = livePriceMap.get(String(p.id)) || p.rate || p.price || '';
              const realImg = liveImageMap.get(String(p.id)) || sanitizeRealPhoto(p.image || p.img);
              return {
                id: String(p.id),
                category: cat,
                name: p.title || p.name || 'Saved Listing',
                sub: p.specs ? `${p.specs} · ${p.city || 'Pakistan'}` : p.sub || p.city || 'Pakistan',
                price: livePrice,
                image: realImg,
                href: resolveItemHref(cat, String(p.id), p.href),
                contacted: p.contacted,
              };
            });
            setItems(mapped);
          }
          setIsLoading(false);
        })
        .catch(() => {
          setItems([]);
          setIsLoading(false);
        });
    } catch {
      setItems([]);
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadSaved();
    window.addEventListener('safarpk_saved_updated', loadSaved);
    window.addEventListener('safarpk_favorites_updated', loadSaved);
    window.addEventListener('safarpk_auth_state_changed', loadSaved);
    window.addEventListener('storage', loadSaved);
    return () => {
      window.removeEventListener('safarpk_saved_updated', loadSaved);
      window.removeEventListener('safarpk_favorites_updated', loadSaved);
      window.removeEventListener('safarpk_auth_state_changed', loadSaved);
      window.removeEventListener('storage', loadSaved);
    };
  }, []);

  const chips = [
    t('All', 'Sab'),
    t('Cars', 'Gaariyan'),
    t('Drivers', 'Drivers'),
    t('City to city', 'Sheher se sheher'),
    t('Pick & drop', 'Pick & drop'),
    t('Movers', 'Shifting'),
  ];

  const filtered = items.filter((item) => {
    if (filterIdx === 1) return item.category === 'car';
    if (filterIdx === 2) return item.category === 'driver';
    if (filterIdx === 3) return item.category === 'ride';
    if (filterIdx === 4) return item.category === 'shuttle';
    if (filterIdx === 5) return item.category === 'mover';
    return true;
  });

  const handleRemove = (item: SavedItem) => {
    setItems((prev) => prev.filter((i) => i.id !== item.id));
    removeWishlistItem(item.id);
    setUndoItem(item);
    setTimeout(() => {
      setUndoItem((curr) => (curr?.id === item.id ? null : curr));
    }, 5000);
  };

  const handleUndo = () => {
    if (!undoItem) return;
    saveWishlistItem({
      id: undoItem.id,
      category: undoItem.category,
      title: undoItem.name,
      name: undoItem.name,
      specs: undoItem.sub,
      city: 'Pakistan',
      rate: undoItem.price,
      price: undoItem.price,
      image: undoItem.image,
      href: undoItem.href,
    });
    setItems((prev) => [undoItem, ...prev]);
    setUndoItem(null);
  };

  const renderThumb = (item: SavedItem) => {
    if (item.image) {
      return (
        <img
          src={item.image}
          alt={item.name}
          loading="lazy"
          className="w-20 h-16 rounded-2xl object-cover border border-[var(--line)] shrink-0"
        />
      );
    }
    if (item.category === 'driver') {
      return (
        <div className="w-20 h-16 rounded-2xl bg-[var(--mint)] text-[var(--a)] flex items-center justify-center shrink-0">
          <User className="w-6 h-6" />
        </div>
      );
    }
    const webp = resolveFallbackVehicleWebp(
      item.category === 'mover'
        ? 'shehzore'
        : item.category === 'shuttle'
        ? 'hiace'
        : item.name,
      item.category === 'mover' ? 'yellow' : undefined
    );
    return (
      <div className="w-20 h-16 rounded-2xl rido-vehicle-stage flex items-center justify-center shrink-0 p-1.5">
        <img src={webp} alt={item.name} className="w-full h-full object-contain" />
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--ink)] flex flex-col">
      <AppHeader />

      <main className="flex-1 max-w-[1240px] w-full mx-auto px-4 sm:px-7 py-6 md:py-9 pb-28 md:pb-16 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h1 className="font-heading font-extrabold text-[30px] sm:text-[36px] text-[var(--ink)] leading-tight">
              {t('Saved', 'Pasand')}
            </h1>
            <p className="text-xs sm:text-sm text-[var(--mut)] mt-0.5">
              {t(
                'Vehicles, drivers, and routes you saved stay synced across your account.',
                'Aap ki save ki hui gaariyan, drivers aur routes aap ke account par mehfooz hain.'
              )}
            </p>
          </div>

          {/* Filter Chips */}
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5">
            {chips.map((label, idx) => (
              <button
                key={label}
                type="button"
                aria-pressed={filterIdx === idx}
                onClick={() => setFilterIdx(idx)}
                className={`min-h-[40px] px-4 rounded-[14px] text-xs sm:text-sm font-semibold transition cursor-pointer whitespace-nowrap ${
                  filterIdx === idx
                    ? 'bg-[var(--g)] text-white'
                    : 'bg-[var(--card)] text-[var(--ink)] border border-[var(--line)] hover:border-[var(--a)]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="rido-card overflow-hidden">
                <div className="h-[168px] rido-skeleton rounded-none!" />
                <div className="p-4 space-y-2">
                  <div className="h-4 w-3/4 rounded rido-skeleton" />
                  <div className="h-3 w-1/2 rounded rido-skeleton" />
                </div>
              </div>
            ))}
          </div>
        ) : !activeUser ? (
          <div className="rido-card p-8 sm:p-12 text-center flex flex-col items-center gap-5 max-w-xl mx-auto">
            <div className="w-16 h-16 rounded-3xl bg-[var(--mint)] flex items-center justify-center text-[#C62F3B]">
              <Heart className="w-8 h-8 fill-[#C62F3B] text-[#C62F3B]" />
            </div>
            <div className="max-w-md space-y-1.5">
              <h2 className="font-heading font-extrabold text-xl sm:text-2xl text-[var(--ink)]">
                {t('Sign in to view Saved items', 'Saved cheezein dekhne ke liye sign in karein')}
              </h2>
              <p className="text-sm text-[var(--mut)] leading-relaxed">
                {t(
                  'Keep your favourite cars, drivers, and shuttle routes in one place on mobile and desktop.',
                  'Apni pasandida gaariyan, drivers aur routes mobile aur desktop dono par aik jagah rakhein.'
                )}
              </p>
            </div>
            <div className="flex flex-col sm:flex-row items-center gap-3 w-full max-w-md">
              <Link
                href="/login?returnUrl=/saved"
                className="w-full sm:flex-1 min-h-[48px] px-6 rounded-2xl bg-[var(--g)] hover:opacity-95 text-white font-heading font-bold text-sm flex items-center justify-center gap-2 transition"
              >
                <LogIn className="w-4 h-4" />
                <span>{t('Sign in', 'Sign in')}</span>
              </Link>
              <Link
                href="/register?returnUrl=/saved"
                className="w-full sm:flex-1 min-h-[48px] px-6 rounded-2xl bg-[var(--card)] border border-[var(--line)] hover:border-[var(--a)] text-[var(--ink)] font-heading font-bold text-sm flex items-center justify-center gap-2 transition"
              >
                <UserPlus className="w-4 h-4 text-[var(--a)]" />
                <span>{t('Create free account', 'Muft account banayein')}</span>
              </Link>
            </div>
          </div>
        ) : filtered.length > 0 ? (
          /* v4 4-Column Vehicle Card Grid on Desktop, Clean Cards on Mobile (matches D14-saved.jpg & 28-saved.jpg) */
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {filtered.map((item) => {
              const fallbackWebp = resolveFallbackVehicleWebp(
                item.category === 'mover'
                  ? 'shehzore'
                  : item.category === 'shuttle'
                  ? 'hiace'
                  : item.name,
                item.category === 'mover' ? 'yellow' : undefined
              );
              return (
                <div
                  key={item.id}
                  className="rido-card overflow-hidden hover:border-[var(--a)] transition flex flex-col relative group"
                >
                  <button
                    type="button"
                    aria-label={`Remove ${item.name} from saved`}
                    onClick={() => handleRemove(item)}
                    className="absolute top-2.5 right-2.5 z-10 w-10 h-10 rounded-full bg-[var(--card)]/90 backdrop-blur-xs border border-[var(--line)] flex items-center justify-center transition active:scale-90 cursor-pointer"
                    title={t('Remove from saved', 'Pasand se hatayein')}
                  >
                    <Heart className="w-5 h-5 fill-[#C62F3B] text-[#C62F3B]" />
                  </button>

                  <Link
                    href={item.href}
                    prefetch={true}
                    onClick={() => {
                      const kind = item.category === 'ride' ? 'intercity' : item.category;
                      primeInstantEntity(kind as any, item.id, {
                        id: item.id,
                        name: item.name,
                        title: item.name,
                        specs: item.sub,
                        image: item.image,
                        priceNum: Number(String(item.price || '').replace(/\D/g, '')) || undefined,
                      });
                    }}
                    className="block flex-1"
                  >
                    <div className="relative h-[168px] rido-vehicle-stage flex items-center justify-center overflow-hidden">
                      {item.image ? (
                        <img
                          src={item.image}
                          alt={item.name}
                          loading="lazy"
                          className="w-full h-full object-cover"
                        />
                      ) : item.category === 'driver' ? (
                        <span className="w-16 h-16 rounded-[22px] bg-[var(--g)] text-white font-heading font-extrabold text-xl flex items-center justify-center">
                          {item.name.slice(0, 2).toUpperCase()}
                        </span>
                      ) : (
                        <img
                          src={fallbackWebp}
                          alt={item.name}
                          loading="lazy"
                          className="w-[88%] h-[88%] object-contain"
                        />
                      )}
                    </div>

                    <div className="p-3.5 sm:p-4">
                      <b className="block font-heading font-bold text-[16px] text-[var(--ink)] truncate">
                        {item.name}
                      </b>
                      <small className="block text-[13px] text-[var(--mut)] truncate mt-0.5">
                        {item.sub}
                      </small>
                      <div className="flex items-baseline justify-between gap-2 mt-2.5">
                        <strong className="font-heading font-extrabold text-[17px] text-[var(--ink)]">
                          {item.price || t('View details', 'Tafseel dekhein')}
                        </strong>
                        <span className="text-xs font-semibold text-[var(--a)]">
                          {t('Open →', 'Kholein →')}
                        </span>
                      </div>
                    </div>
                  </Link>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="rido-card p-12 text-center flex flex-col items-center gap-3 max-w-lg mx-auto">
            <div className="w-16 h-16 rounded-3xl bg-[var(--mint)] flex items-center justify-center text-[var(--a)]">
              <Heart className="w-8 h-8" />
            </div>
            <h3 className="font-heading font-extrabold text-xl text-[var(--ink)]">
              {t('Nothing saved', 'Kuch save nahi')}
            </h3>
            <p className="text-sm text-[var(--mut)] max-w-sm">
              {t(
                'Tap the heart icon on any car, driver, or route card to keep it handy here.',
                'Kisi bhi gaari, driver ya route par dil (♥) dabayein taake yahan mehfooz ho jaye.'
              )}
            </p>
            <Link
              href="/cars"
              className="mt-2 min-h-[48px] px-6 rounded-[16px] bg-[var(--g)] hover:opacity-95 text-white font-heading font-bold text-sm flex items-center justify-center gap-2 transition"
            >
              <Car className="w-4 h-4" />
              <span>{t('Browse cars', 'Gaariyan dekhein')}</span>
            </Link>
          </div>
        )}
      </main>

      {/* Undo Toast */}
      {undoItem && (
        <div className="fixed bottom-24 md:bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-2xl bg-[#0F1B2D] text-white text-xs font-heading font-bold shadow-xl flex items-center gap-3">
          <span>
            {t('Removed', 'Hata diya')}: {undoItem.name}
          </span>
          <button
            type="button"
            onClick={handleUndo}
            className="px-2.5 py-1 rounded-lg bg-[#FFB020] text-[#1A1A1A] font-extrabold flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            <span>{t('Undo', 'Wapas layein')}</span>
          </button>
        </div>
      )}

      <AppFooter />
      <MobileNavBar />
    </div>
  );
}
