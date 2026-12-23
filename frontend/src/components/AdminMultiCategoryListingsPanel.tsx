'use client';

import React, { useState, useEffect, useMemo } from 'react';
import {
  Search,
  PlusCircle,
  RefreshCw,
  Edit3,
  Pause,
  Play,
  Trash2,
  Rocket,
  Sparkles,
  Eye,
  Crown,
  CheckCircle2,
} from 'lucide-react';
import { ConciergeTabMode } from '@/components/ConciergePartnerManagerModal';
import { ListingInspectionApprovalModal } from '@/components/ListingInspectionApprovalModal';

interface AdminMultiCategoryListingsPanelProps {
  mode: 'ALL_LISTINGS' | 'FEATURED_ONLY';
  partners: any[];
  isSuperAdmin: boolean;
  canManageListings: boolean;
  canGrantFeatured: boolean;
  canDeleteListings: boolean;
  onOpenConcierge: (partnerId: string, tab: ConciergeTabMode) => void;
  onNotice?: (msg: string) => void;
}

const CAT_BADGES: Record<string, { label: string; icon: string; pill: string }> = {
  CAR_RENTAL: { label: 'Rent-a-Car', icon: '🚗', pill: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
  DRIVER: { label: 'Driver', icon: '👨‍✈️', pill: 'bg-sky-50 text-sky-800 border-sky-200' },
  CITY_TO_CITY: { label: 'City to City', icon: '🛣️', pill: 'bg-teal-50 text-teal-800 border-teal-200' },
  PICK_AND_DROP: { label: 'Pick & Drop', icon: '🚌', pill: 'bg-violet-50 text-violet-800 border-violet-200' },
  SHIFTING: { label: 'Movers & Cargo', icon: '📦', pill: 'bg-orange-50 text-orange-800 border-orange-200' },
};

export function AdminMultiCategoryListingsPanel({
  mode,
  partners,
  isSuperAdmin,
  canManageListings,
  canGrantFeatured,
  canDeleteListings,
  onOpenConcierge,
  onNotice,
}: AdminMultiCategoryListingsPanelProps) {
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [catFilter, setCatFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'LIVE' | 'PENDING' | 'REJECTED' | 'PAUSED' | 'FEATURED'>('ALL');
  const [search, setSearch] = useState('');
  const [partnerQuickQuery, setPartnerQuickQuery] = useState('');
  const [showPartnerDropdown, setShowPartnerDropdown] = useState(false);
  const [inspectingItem, setInspectingItem] = useState<any | null>(null);
  const [lastViewedKey, setLastViewedKey] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 15;

  const loadAll = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/concierge?mode=all_listings&t=${Date.now()}`, {
        credentials: 'include',
        cache: 'no-store',
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success && Array.isArray(data.listings)) {
        setItems(data.listings);
      }
    } catch {}
    setLoading(false);
  };

  useEffect(() => {
    loadAll();
  }, [mode]);

  // Searchable Partner Combobox (scales to 100,000+ partners cleanly — never renders a huge native <select suppressHydrationWarning>)
  const matchedPartnersForQuickJump = useMemo(() => {
    const q = partnerQuickQuery.trim().toLowerCase();
    if (!q) return partners.slice(0, 12);
    const digits = q.replace(/\D/g, '');
    return partners
      .filter((p: any) => {
        const name = String(p.business_name || p.full_name || p.name || '').toLowerCase();
        const full = String(p.full_name || '').toLowerCase();
        const phone = String(p.phone || '').toLowerCase();
        const pDigits = phone.replace(/\D/g, '');
        const city = String(p.city || '').toLowerCase();
        return (
          name.includes(q) ||
          full.includes(q) ||
          phone.includes(q) ||
          city.includes(q) ||
          (digits.length >= 3 && pDigits.includes(digits))
        );
      })
      .slice(0, 15);
  }, [partners, partnerQuickQuery]);

  const baseFiltered = useMemo(() => {
    return items.filter((it) => {
      if (mode === 'FEATURED_ONLY' && !it.is_featured && !it.is_top_trusted) return false;
      if (catFilter !== 'ALL' && it.service_category !== catFilter) return false;
      const modStatus = String(it.moderation_status || 'APPROVED').toUpperCase();
      const isLive = !it.is_paused && modStatus === 'APPROVED';
      if (statusFilter === 'LIVE' && !isLive) return false;
      if (statusFilter === 'PENDING' && modStatus !== 'PENDING_APPROVAL') return false;
      if (statusFilter === 'REJECTED' && modStatus !== 'REJECTED') return false;
      if (statusFilter === 'PAUSED' && (!it.is_paused || modStatus !== 'APPROVED')) return false;
      if (statusFilter === 'FEATURED' && !it.is_featured && !it.is_top_trusted) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const mTitle = String(it.title || '').toLowerCase().includes(q);
        const mCity = String(it.city || '').toLowerCase().includes(q);
        const mPartner = String(it.partner_name || '').toLowerCase().includes(q);
        const mPhone = String(it.partner_phone || '').toLowerCase().includes(q);
        const mId = String(it.id || '').toLowerCase().includes(q);
        if (!mTitle && !mCity && !mPartner && !mPhone && !mId) return false;
      }
      return true;
    });
  }, [items, mode, catFilter, statusFilter, search]);

  useEffect(() => {
    setPage(1);
  }, [catFilter, statusFilter, search, mode]);

  const totalPages = Math.max(1, Math.ceil(baseFiltered.length / PAGE_SIZE));
  const pagedItems = baseFiltered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const runOp = async (item: any, operation: string, reason?: string) => {
    if (operation === 'DELETE' && !confirm(`Permanently delete "${item.title}" from Neon DB?`)) return;
    setBusyId(item.id);
    try {
      const res = await fetch('/api/admin/concierge', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'LISTING_STATUS',
          partnerId: item.partner_id,
          listingId: item.id,
          serviceCategory: item.service_category,
          operation,
          reason,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        onNotice?.(`⚠️ ${data?.error || `Failed to ${operation} listing.`}`);
      } else {
        onNotice?.(`✅ "${item.title}" updated (${operation}) in Neon DB.`);
        setInspectingItem(null);
        await loadAll();
      }
    } catch {
      onNotice?.('⚠️ Network error while updating listing.');
    }
    setBusyId(null);
  };

  const openInspection = (item: any) => {
    const key = `${item.service_category}-${item.id}`;
    setLastViewedKey(key);
    setInspectingItem(item);
  };

  return (
    <div className="bg-white border border-[#E4E7EC] rounded-2xl p-4 sm:p-6 shadow-xs space-y-4 text-[#101828]">
      {/* Header & Searchable Partner Quick Finder */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-slate-100">
        <div>
          <h3 className="font-extrabold text-base sm:text-lg text-[#101828] flex items-center gap-2">
            {mode === 'FEATURED_ONLY' ? (
              <>
                <Sparkles className="w-5 h-5 text-amber-500" />
                <span>Live Featured &amp; #1 Top Trusted Listings ({baseFiltered.length})</span>
              </>
            ) : (
              <span>All Marketplace Listings Across 5 Services ({baseFiltered.length})</span>
            )}
          </h3>
          <p className="text-xs text-[#475467] mt-0.5">
            {mode === 'FEATURED_ONLY'
              ? '100% live Neon DB Featured & #1 Top Trusted listings. Expired Featured durations or expired subscriptions pause automatically.'
              : 'Click "Inspect & Review" on any listing to verify photos, specs, partner identity & active subscription before approving. Inspected rows stay highlighted so you never click the wrong row.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={loading}
            onClick={loadAll}
            className="h-9 px-3 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-bold text-slate-700 flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh DB</span>
          </button>

          {/* Scalable Search-First Partner Finder (handles thousands/lakhs of partners without huge <select suppressHydrationWarning>) */}
          {(canManageListings || canGrantFeatured) && partners.length > 0 && (
            <div className="relative min-w-[260px] sm:min-w-[300px]">
              <Search className="w-3.5 h-3.5 text-[#0B6B4F] absolute left-3 top-2.5 pointer-events-none" />
              <input suppressHydrationWarning
                type="search"
                value={partnerQuickQuery}
                onFocus={() => setShowPartnerDropdown(true)}
                onBlur={() => setTimeout(() => setShowPartnerDropdown(false), 180)}
                onChange={(e) => {
                  setPartnerQuickQuery(e.target.value);
                  setShowPartnerDropdown(true);
                }}
                placeholder={
                  mode === 'FEATURED_ONLY'
                    ? 'Find partner by name/phone to Feature or Pin #1...'
                    : 'Find partner by name/phone to Post or Manage Ads...'
                }
                className="w-full h-9 pl-8 pr-3 rounded-xl border border-emerald-300 bg-emerald-50/50 focus:bg-white text-xs font-semibold text-[#101828] placeholder-[#667085] outline-none focus:ring-2 focus:ring-[#0B6B4F]"
              />
              {showPartnerDropdown && (
                <div className="absolute right-0 left-0 top-10 z-40 bg-white border border-slate-200 rounded-2xl shadow-xl max-h-64 overflow-y-auto divide-y divide-slate-100">
                  {matchedPartnersForQuickJump.length === 0 ? (
                    <div className="p-3 text-xs text-slate-500 text-center">
                      No partner matched &ldquo;{partnerQuickQuery}&rdquo;
                    </div>
                  ) : (
                    matchedPartnersForQuickJump.map((p: any) => (
                      <button
                        key={p.id}
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          setShowPartnerDropdown(false);
                          setPartnerQuickQuery('');
                          onOpenConcierge(
                            String(p.id),
                            mode === 'FEATURED_ONLY' ? 'featured' : 'listings'
                          );
                        }}
                        className="w-full px-3.5 py-2.5 text-left hover:bg-emerald-50/70 flex items-center justify-between gap-2 cursor-pointer transition"
                      >
                        <div className="min-w-0">
                          <span className="font-extrabold text-xs text-[#101828] block truncate">
                            {p.business_name || p.full_name || p.name}
                          </span>
                          <span className="text-[11px] text-slate-500 font-mono block truncate">
                            {p.phone} · {p.city || 'Pakistan'}
                          </span>
                        </div>
                        <span className="px-2 py-1 rounded-lg bg-[#0B6B4F] text-white text-[10px] font-bold shrink-0 flex items-center gap-1">
                          <PlusCircle className="w-3 h-3" />
                          <span>{mode === 'FEATURED_ONLY' ? 'Open Desk' : 'Manage Ads'}</span>
                        </span>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Category Filter Pills & Search */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            {
              id: 'ALL',
              label: `All (${
                mode === 'FEATURED_ONLY'
                  ? items.filter((x) => x.is_featured || x.is_top_trusted).length
                  : items.length
              })`,
            },
            { id: 'CAR_RENTAL', label: '🚗 Rent-a-Car' },
            { id: 'DRIVER', label: '👨‍✈️ Drivers' },
            { id: 'CITY_TO_CITY', label: '🛣️ City to City' },
            { id: 'PICK_AND_DROP', label: '🚌 Pick & Drop' },
            { id: 'SHIFTING', label: '📦 Movers' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setCatFilter(tab.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                catFilter === tab.id
                  ? 'bg-[#0B6B4F] text-white shadow-2xs'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {mode === 'ALL_LISTINGS' && (
            <select suppressHydrationWarning
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as any)}
              className="h-9 px-3 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700"
            >
              <option value="ALL">All Statuses</option>
              <option value="LIVE">Live Only</option>
              <option value="PENDING">Pending Approval</option>
              <option value="PAUSED">Paused</option>
              <option value="REJECTED">Rejected</option>
              <option value="FEATURED">★ Featured / #1 Pinned</option>
            </select>
          )}
          <div className="relative min-w-[230px] flex-1 sm:flex-initial">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
            <input suppressHydrationWarning
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search listing, city, partner, phone..."
              className="w-full h-9 pl-8 pr-3 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-xs font-semibold outline-none focus:border-[#0B6B4F]"
            />
          </div>
        </div>
      </div>

      {/* Listings Table / Cards */}
      {loading ? (
        <div className="space-y-2.5 py-4">
          {[1, 2, 3, 4].map((k) => (
            <div key={k} className="h-18 rounded-2xl bg-slate-100 animate-pulse" />
          ))}
        </div>
      ) : pagedItems.length === 0 ? (
        <div className="p-8 rounded-2xl border border-dashed border-slate-200 bg-slate-50 text-center text-xs text-slate-600">
          {mode === 'FEATURED_ONLY'
            ? 'No active Featured or #1 Top Trusted listings in Neon DB match this filter right now. Search any partner above to open their Partner Desk and activate Featured Ads or pin their listing as #1 Top Trusted.'
            : 'No listings in Neon DB match your current filter.'}
        </div>
      ) : (
        <div className="space-y-2.5">
          {pagedItems.map((item) => {
            const rowKey = `${item.service_category}-${item.id}`;
            const isHighlighted = lastViewedKey === rowKey;
            const catMeta = CAT_BADGES[item.service_category] || CAT_BADGES.CAR_RENTAL;
            const modStatus = String(item.moderation_status || 'APPROVED').toUpperCase();
            const isLive = !item.is_paused && modStatus === 'APPROVED';
            const subStatus = String(item.subscription_status || 'UNSUBSCRIBED').toUpperCase();
            const subExp = item.subscription_expires_at ? new Date(item.subscription_expires_at) : null;
            const hasValidSub = subStatus === 'ACTIVE' && (!subExp || subExp.getTime() > Date.now());
            const thumb = Array.isArray(item.image_gallery) && item.image_gallery[0] ? item.image_gallery[0] : null;

            return (
              <div
                key={rowKey}
                className={`p-3.5 rounded-2xl border flex flex-col lg:flex-row lg:items-center justify-between gap-3 transition ${
                  isHighlighted
                    ? 'border-2 border-[#0B6B4F] ring-4 ring-emerald-100 bg-emerald-50/40 shadow-sm'
                    : 'border-slate-200 hover:border-slate-300 bg-white'
                }`}
              >
                <div className="flex items-start gap-3 min-w-0">
                  {thumb ? (
                    <button
                      type="button"
                      onClick={() => openInspection(item)}
                      className="w-16 h-12 rounded-xl overflow-hidden border border-slate-200 shrink-0 cursor-pointer"
                      title="Click to inspect photos & full details"
                    >
                      <img src={thumb} alt={item.title} className="w-full h-full object-cover" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => openInspection(item)}
                      className="w-14 h-12 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center text-base shrink-0 cursor-pointer"
                      title="Click to inspect full details"
                    >
                      {catMeta.icon}
                    </button>
                  )}

                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      {isHighlighted && (
                        <span className="px-2 py-0.5 rounded-md bg-[#0B6B4F] text-white text-[10px] font-black uppercase tracking-wider">
                          ● Last Inspected
                        </span>
                      )}
                      <span className={`px-2 py-0.5 rounded-lg text-[10px] font-extrabold border ${catMeta.pill}`}>
                        {catMeta.icon} {catMeta.label}
                      </span>
                      <button
                        type="button"
                        onClick={() => openInspection(item)}
                        className="font-extrabold text-sm text-[#101828] hover:text-[#0B6B4F] text-left cursor-pointer"
                      >
                        {item.title}
                      </button>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                          isLive
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : modStatus === 'REJECTED'
                            ? 'bg-rose-50 text-rose-800 border border-rose-200'
                            : 'bg-amber-50 text-amber-800 border border-amber-200'
                        }`}
                      >
                        {isLive ? 'LIVE' : item.is_paused && modStatus === 'APPROVED' ? 'PAUSED' : modStatus}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                          hasValidSub
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : 'bg-rose-50 text-rose-800 border-rose-200'
                        }`}
                      >
                        {hasValidSub
                          ? `Plan: ${item.subscription_plan_name || 'ACTIVE'}${
                              subExp ? ` (till ${subExp.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })})` : ''
                            }`
                          : `Plan: ${subStatus}`}
                      </span>
                      {item.is_top_trusted && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-100 text-amber-950 border border-amber-400">
                          👑 #1 TOP TRUSTED
                        </span>
                      )}
                      {item.is_featured && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-50 text-amber-900 border border-amber-300">
                          ★ FEATURED
                        </span>
                      )}
                    </div>

                    <p className="text-xs text-[#475467]">
                      Partner:{' '}
                      <button
                        type="button"
                        onClick={() => item.partner_id && onOpenConcierge(String(item.partner_id), 'listings')}
                        className="font-extrabold text-[#101828] hover:text-[#0B6B4F] hover:underline cursor-pointer"
                      >
                        {item.partner_name}
                      </button>{' '}
                      {item.partner_phone && <span className="font-mono text-slate-500">({item.partner_phone})</span>} ·
                      City: <strong>{item.city || 'Pakistan'}</strong> · Rate:{' '}
                      <strong className="text-[#0B6B4F] font-mono">
                        PKR {Number(item.rate_pkr || 0).toLocaleString()}/{item.rate_unit}
                      </strong>
                      {item.is_featured && item.featured_expires_at && (
                        <span className="text-amber-800 font-semibold ml-2">
                          · Featured until{' '}
                          {new Date(item.featured_expires_at).toLocaleDateString('en-GB', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </span>
                      )}
                    </p>
                  </div>
                </div>

                {/* Action Buttons — NEVER blind approve! Always open Inspection Modal first so staff checks details + partner subscription */}
                <div className="flex items-center gap-1.5 flex-wrap shrink-0">
                  <button
                    type="button"
                    onClick={() => openInspection(item)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-extrabold flex items-center gap-1.5 cursor-pointer transition ${
                      modStatus !== 'APPROVED'
                        ? 'bg-[#0B6B4F] hover:bg-[#08513C] text-white shadow-2xs'
                        : 'bg-slate-900 hover:bg-slate-800 text-white'
                    }`}
                  >
                    {modStatus !== 'APPROVED' ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Inspect &amp; Approve</span>
                      </>
                    ) : (
                      <>
                        <Eye className="w-3.5 h-3.5" />
                        <span>Inspect Details</span>
                      </>
                    )}
                  </button>

                  {canManageListings && item.partner_id && (
                    <button
                      type="button"
                      onClick={() => {
                        setLastViewedKey(rowKey);
                        onOpenConcierge(String(item.partner_id), 'listings');
                      }}
                      className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800 text-xs font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Partner Profile &amp; Ads</span>
                    </button>
                  )}

                  {isSuperAdmin && isLive && (
                    <button
                      type="button"
                      disabled={busyId === item.id}
                      onClick={() => {
                        setLastViewedKey(rowKey);
                        runOp(item, item.is_top_trusted ? 'UNPIN_TOP_TRUSTED' : 'PIN_TOP_TRUSTED');
                      }}
                      className={`px-2.5 py-1.5 rounded-xl text-xs font-extrabold cursor-pointer border flex items-center gap-1 ${
                        item.is_top_trusted
                          ? 'bg-amber-100 border-amber-400 text-amber-950 hover:bg-amber-200'
                          : 'bg-white border-indigo-200 text-indigo-900 hover:bg-indigo-50'
                      }`}
                      title="Pin or unpin as #1 Top Trusted Partner in this category"
                    >
                      <Crown className="w-3.5 h-3.5 text-amber-600" />
                      <span>{item.is_top_trusted ? 'Unpin #1' : 'Pin #1'}</span>
                    </button>
                  )}

                  {canGrantFeatured && isLive && (
                    <button
                      type="button"
                      disabled={busyId === item.id}
                      onClick={() => {
                        setLastViewedKey(rowKey);
                        runOp(item, item.is_featured ? 'UNFEATURE' : 'FEATURE');
                      }}
                      className={`px-2.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer border ${
                        item.is_featured
                          ? 'bg-amber-100 border-amber-300 text-amber-900 hover:bg-amber-200'
                          : 'bg-white border-amber-300 text-amber-800 hover:bg-amber-50'
                      }`}
                    >
                      {item.is_featured ? '★ Unfeature' : '★ Feature'}
                    </button>
                  )}

                  {item.is_featured && canGrantFeatured && isLive && (
                    <button
                      type="button"
                      disabled={busyId === item.id}
                      onClick={() => {
                        setLastViewedKey(rowKey);
                        runOp(item, 'BOOST');
                      }}
                      className="px-2.5 py-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-900 text-xs font-bold flex items-center gap-1 cursor-pointer"
                      title="Boost to #1 among Featured listings"
                    >
                      <Rocket className="w-3.5 h-3.5" />
                      <span>Boost</span>
                    </button>
                  )}

                  {canManageListings && modStatus === 'APPROVED' && (
                    <button
                      type="button"
                      disabled={busyId === item.id}
                      onClick={() => {
                        setLastViewedKey(rowKey);
                        runOp(item, item.is_paused ? 'RESUME' : 'PAUSE');
                      }}
                      className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold flex items-center gap-1 cursor-pointer"
                    >
                      {item.is_paused ? (
                        <>
                          <Play className="w-3.5 h-3.5 text-emerald-600" />
                          <span>Resume</span>
                        </>
                      ) : (
                        <>
                          <Pause className="w-3.5 h-3.5 text-amber-600" />
                          <span>Pause</span>
                        </>
                      )}
                    </button>
                  )}

                  {canDeleteListings && (
                    <button
                      type="button"
                      disabled={busyId === item.id}
                      onClick={() => runOp(item, 'DELETE')}
                      className="p-1.5 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 cursor-pointer"
                      title="Delete Permanently"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Pagination Footer */}
      {totalPages > 1 && (
        <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
          <span>
            Showing {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, baseFiltered.length)} of{' '}
            {baseFiltered.length}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="px-3 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 font-bold disabled:opacity-40 cursor-pointer"
            >
              ← Prev
            </button>
            <span className="px-2 font-bold">
              Page {page} / {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="px-3 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 font-bold disabled:opacity-40 cursor-pointer"
            >
              Next →
            </button>
          </div>
        </div>
      )}

      {/* Full Listing Inspection & Approval Popup Modal */}
      {inspectingItem && (
        <ListingInspectionApprovalModal
          listing={inspectingItem}
          isSuperAdmin={isSuperAdmin}
          canManageListings={canManageListings}
          canGrantFeatured={canGrantFeatured}
          busy={busyId === inspectingItem.id}
          onClose={() => setInspectingItem(null)}
          onRunOperation={runOp}
          onOpenPartnerConcierge={onOpenConcierge}
        />
      )}
    </div>
  );
}
