'use client';

import React, { useEffect, useState, useMemo } from 'react';
import { Crown, RefreshCw, Search, X, ExternalLink, Sparkles } from 'lucide-react';
import { ConciergeTabMode } from '@/components/ConciergePartnerManagerModal';

interface CandidateListing {
  id: string;
  partner_id?: string;
  title: string;
  city: string;
  price_pkr: number | string;
  is_featured: boolean;
  is_top_trusted: boolean;
  top_trusted_pinned_at?: string | null;
  partner_name: string;
  partner_phone?: string;
}

interface CategoryPinState {
  pinnedId: string | null;
  listings: CandidateListing[];
}

type CategoryKey = 'CAR_RENTAL' | 'DRIVER' | 'CITY_TO_CITY' | 'PICK_AND_DROP' | 'SHIFTING';

const CATEGORY_META: Array<{
  key: CategoryKey;
  label: string;
  emoji: string;
  pillBg: string;
}> = [
  { key: 'CAR_RENTAL', label: 'Rent-a-Car Fleet', emoji: '🚗', pillBg: 'bg-emerald-50 text-emerald-900 border-emerald-200' },
  { key: 'DRIVER', label: 'Drivers & Captains', emoji: '👨‍✈️', pillBg: 'bg-sky-50 text-sky-900 border-sky-200' },
  { key: 'CITY_TO_CITY', label: 'City-to-City Routes', emoji: '🛣️', pillBg: 'bg-teal-50 text-teal-900 border-teal-200' },
  { key: 'PICK_AND_DROP', label: 'Pick & Drop Shuttles', emoji: '🚌', pillBg: 'bg-violet-50 text-violet-900 border-violet-200' },
  { key: 'SHIFTING', label: 'Movers & Cargo', emoji: '📦', pillBg: 'bg-orange-50 text-orange-900 border-orange-200' },
];

export function AdminTopTrustedPinningPanel({
  partners = [],
  onOpenConcierge,
  onNotice,
}: {
  partners?: any[];
  onOpenConcierge?: (partnerId: string, tab: ConciergeTabMode) => void;
  onNotice?: (msg: string) => void;
}) {
  const [data, setData] = useState<Record<CategoryKey, CategoryPinState> | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyCategory, setBusyCategory] = useState<CategoryKey | null>(null);
  const [partnerQuery, setPartnerQuery] = useState('');
  const [showSearchResults, setShowSearchResults] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/top-trusted?t=${Date.now()}`, {
        credentials: 'include',
        cache: 'no-store',
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success && json.categories) {
        setData(json.categories);
      }
    } catch {}
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleUnpin = async (category: CategoryKey) => {
    setBusyCategory(category);
    try {
      const res = await fetch('/api/admin/top-trusted', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ category, listingId: null }),
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) {
        onNotice?.(`✅ ${json.message || 'Cleared #1 Top Trusted pin.'}`);
        await loadData();
      } else {
        onNotice?.(`⚠️ ${json?.error || 'Could not unpin #1 Top Trusted listing.'}`);
      }
    } catch {
      onNotice?.('⚠️ Network error while updating #1 Top Trusted pin.');
    }
    setBusyCategory(null);
  };

  const matchedPartners = useMemo(() => {
    const q = partnerQuery.trim().toLowerCase();
    if (!q) return partners.slice(0, 10);
    const qDigits = q.replace(/\D/g, '');
    return partners
      .filter((p: any) => {
        const biz = String(p.business_name || '').toLowerCase();
        const full = String(p.full_name || p.name || '').toLowerCase();
        const phone = String(p.phone || '').toLowerCase();
        const pDigits = phone.replace(/\D/g, '');
        const city = String(p.city || '').toLowerCase();
        return (
          biz.includes(q) ||
          full.includes(q) ||
          phone.includes(q) ||
          city.includes(q) ||
          (qDigits.length >= 3 && pDigits.includes(qDigits))
        );
      })
      .slice(0, 15);
  }, [partners, partnerQuery]);

  return (
    <div className="bg-white border border-[#E4E7EC] rounded-2xl p-4 sm:p-6 shadow-xs space-y-5 text-[#101828]">
      {/* High-Contrast Clean Header + Partner-First Search Finder */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-100">
        <div className="space-y-1 max-w-2xl">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="w-7 h-7 rounded-lg bg-amber-100 border border-amber-300 text-amber-800 flex items-center justify-center shrink-0">
              <Crown className="w-4 h-4" />
            </span>
            <h3 className="font-extrabold text-base sm:text-lg text-[#101828]">
              #1 Top Trusted Partner Slots (1 Pinned Listing Per Category)
            </h3>
          </div>
          <p className="text-xs text-[#475467] leading-relaxed">
            Built for thousands of listings: search any partner by <strong>name, business, phone, or city</strong> to open their profile and pin the exact listing you want at <strong>Rank #1</strong> for their category. Every new or boosted Featured Ad appears after (#2+) the pinned listing.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {onOpenConcierge && (
            <div className="relative min-w-[270px] sm:min-w-[320px]">
              <Search className="w-4 h-4 text-[#0B6B4F] absolute left-3 top-2.5 pointer-events-none" />
              <input suppressHydrationWarning
                type="search"
                value={partnerQuery}
                onFocus={() => setShowSearchResults(true)}
                onBlur={() => setTimeout(() => setShowSearchResults(false), 180)}
                onChange={(e) => {
                  setPartnerQuery(e.target.value);
                  setShowSearchResults(true);
                }}
                placeholder="Search partner (name, phone, city) to pin #1..."
                className="w-full h-9 pl-9 pr-3 rounded-xl border-2 border-[#0B6B4F]/40 bg-emerald-50/40 focus:bg-white text-xs font-semibold text-[#101828] placeholder-[#667085] outline-none focus:border-[#0B6B4F]"
              />
              {showSearchResults && (
                <div className="absolute left-0 right-0 top-10 z-40 bg-white border border-slate-200 rounded-2xl shadow-2xl max-h-72 overflow-y-auto divide-y divide-slate-100">
                  {matchedPartners.length === 0 ? (
                    <div className="p-3.5 text-xs text-slate-500 text-center">
                      No partner matched &ldquo;{partnerQuery}&rdquo;
                    </div>
                  ) : (
                    matchedPartners.map((p: any) => (
                      <button
                        key={p.id}
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          setShowSearchResults(false);
                          setPartnerQuery('');
                          onOpenConcierge(String(p.id), 'listings');
                        }}
                        className="w-full px-3.5 py-2.5 text-left hover:bg-amber-50/70 flex items-center justify-between gap-2 cursor-pointer transition"
                      >
                        <div className="min-w-0">
                          <span className="font-extrabold text-xs text-[#101828] block truncate">
                            {p.business_name || p.full_name || p.name}
                          </span>
                          <span className="text-[11px] text-slate-500 font-mono block truncate">
                            {p.phone} · {p.city || 'Pakistan'} · {p.listing_count ?? p.activeListingsCount ?? 0} ad(s)
                          </span>
                        </div>
                        <span className="px-2.5 py-1 rounded-lg bg-amber-100 text-amber-950 border border-amber-300 text-[10px] font-extrabold shrink-0">
                          👑 Choose Ad to Pin
                        </span>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={loadData}
            disabled={loading}
            className="h-9 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-200 text-[#101828] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* 5 Clean Light-Theme Category Status Cards (Zero giant unsearchable dropdowns!) */}
      {loading && !data ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 rounded-2xl bg-slate-100 animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 text-xs">
          {CATEGORY_META.map((cat) => {
            const catState = data?.[cat.key] || { pinnedId: null, listings: [] };
            const currentPinned =
              catState.listings.find((l) => l.id === catState.pinnedId || l.is_top_trusted) || null;
            const isBusy = busyCategory === cat.key;

            return (
              <div
                key={cat.key}
                className={`p-4 rounded-2xl border transition flex flex-col justify-between gap-3 ${
                  currentPinned
                    ? 'bg-amber-50/60 border-2 border-amber-400 shadow-xs'
                    : 'bg-slate-50/80 border-slate-200'
                }`}
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className={`px-2.5 py-1 rounded-lg border text-xs font-extrabold inline-flex items-center gap-1.5 ${cat.pillBg}`}>
                      <span>{cat.emoji}</span>
                      <span>{cat.label}</span>
                    </span>
                    {currentPinned ? (
                      <span className="px-2.5 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black">
                        👑 RANK #1 ACTIVE
                      </span>
                    ) : (
                      <span className="px-2.5 py-0.5 rounded-full bg-white border border-slate-200 text-slate-600 text-[10px] font-bold">
                        Open Slot
                      </span>
                    )}
                  </div>

                  {currentPinned ? (
                    <div className="p-3 rounded-xl bg-white border border-amber-200 space-y-1">
                      <strong className="text-sm font-extrabold text-[#101828] block truncate">
                        {currentPinned.title}
                      </strong>
                      <p className="text-[11px] text-[#475467] truncate">
                        Partner: <strong className="text-[#101828]">{currentPinned.partner_name}</strong>
                        {currentPinned.partner_phone ? ` (${currentPinned.partner_phone})` : ''} · {currentPinned.city}
                      </p>
                      <p className="text-[11px] font-mono font-bold text-[#0B6B4F]">
                        PKR {Number(currentPinned.price_pkr || 0).toLocaleString()}
                      </p>
                    </div>
                  ) : (
                    <div className="p-3 rounded-xl bg-white border border-dashed border-slate-200 text-[11px] text-slate-500 leading-relaxed">
                      No #1 Top Trusted listing pinned in <strong>{cat.label}</strong>. Search a partner above and click{' '}
                      <strong>👑 Pin #1</strong> on any live listing inside their profile.
                    </div>
                  )}
                </div>

                {currentPinned ? (
                  <div className="flex items-center justify-between gap-2 pt-1">
                    {onOpenConcierge && currentPinned.partner_id ? (
                      <button
                        type="button"
                        onClick={() => onOpenConcierge(String(currentPinned.partner_id), 'listings')}
                        className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-[#101828] font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <ExternalLink className="w-3 h-3" />
                        <span>View Partner Profile</span>
                      </button>
                    ) : (
                      <span />
                    )}
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleUnpin(cat.key)}
                      className="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      <X className="w-3 h-3" />
                      <span>{isBusy ? 'Unpinning...' : 'Unpin #1'}</span>
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 pt-1">
                    <Sparkles className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                    <span>Standard Featured Ads rotation is currently #1</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
