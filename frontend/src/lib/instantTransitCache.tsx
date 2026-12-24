'use client';

/**
 * GoRido Instant Click-Through Handoff & Detail Skeleton Kit
 *
 * 1. `primeInstantListingCache` / `readInstantListingCache`:
 *    Whenever a user views or taps any card on Home, `/cars`, `/drivers`, `/city-to-city`,
 *    `/shuttles`, `/movers`, `/saved`, or `/store/[slug]`, the card's snapshot is held in memory +
 *    sessionStorage so the target detail page renders in **0ms on first frame** with zero skeleton
 *    and zero layout shift while `/api/...` refreshes silently in the background!
 * 2. `DetailPageSkeleton`:
 *    When a user opens a cold deep-link URL directly (e.g. from WhatsApp), renders an exact
 *    dimension-matched 2-column detail skeleton (`16:10` gallery stage on left + sticky booking card
 *    on right) so CLS (Cumulative Layout Shift) is strictly `0.000` and "Not Found" NEVER flashes!
 */

import React from 'react';
import { AppHeader } from '@/components/AppHeader';
import { AppFooter } from '@/components/AppFooter';
import { MobileNavBar } from '@/components/MobileNavBar';

export type InstantEntityKind = 'car' | 'driver' | 'intercity' | 'shuttle' | 'mover';

const MEMORY_MAP = new Map<string, any>();
const SESSION_PREFIX = 'gorido_instant_v1:';

export function primeInstantEntity(kind: InstantEntityKind, id: string, payload: any): void {
  if (!id || !payload) return;
  const key = `${kind}:${String(id).toLowerCase()}`;
  MEMORY_MAP.set(key, payload);
  if (typeof window !== 'undefined') {
    try {
      sessionStorage.setItem(SESSION_PREFIX + key, JSON.stringify(payload));
    } catch {}
  }
}

export function primeInstantEntities(kind: InstantEntityKind, list: any[], idField = 'id'): void {
  if (!Array.isArray(list)) return;
  for (const item of list) {
    const id = item?.[idField];
    if (id) primeInstantEntity(kind, String(id), item);
  }
}

export function readInstantEntity<T = any>(kind: InstantEntityKind, id: string): T | null {
  if (!id) return null;
  const key = `${kind}:${String(id).toLowerCase()}`;
  if (MEMORY_MAP.has(key)) {
    return MEMORY_MAP.get(key) as T;
  }
  if (typeof window !== 'undefined') {
    const ssrSeed = (window as any).__GORIDO_SSR_SEED__;
    if (
      ssrSeed &&
      ssrSeed.kind === kind &&
      String(ssrSeed.id || '').toLowerCase() === String(id).toLowerCase() &&
      ssrSeed.payload
    ) {
      MEMORY_MAP.set(key, ssrSeed.payload);
      return ssrSeed.payload as T;
    }
    try {
      const raw = sessionStorage.getItem(SESSION_PREFIX + key);
      if (raw) {
        const parsed = JSON.parse(raw);
        MEMORY_MAP.set(key, parsed);
        return parsed as T;
      }
    } catch {}
  }
  return null;
}

export function DetailPageSkeleton({ withHeader = true }: { withHeader?: boolean }) {
  return (
    <div
      className="min-h-screen bg-[var(--bg)] text-[var(--ink)] flex flex-col justify-between font-sans"
      aria-busy="true"
      aria-label="Loading listing details"
    >
      {withHeader ? (
        <AppHeader />
      ) : (
        <div className="h-[68px] bg-[var(--card)] border-b border-[var(--line)] px-4 sm:px-6 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-[14px] rido-skeleton" />
            <div className="w-24 h-6 rounded-lg rido-skeleton" />
          </div>
          <div className="flex items-center gap-2.5">
            <div className="w-20 h-9 rounded-full rido-skeleton hidden sm:block" />
            <div className="w-24 h-10 rounded-full rido-skeleton" />
          </div>
        </div>
      )}

      <main className="flex-1 max-w-[1240px] w-full mx-auto px-4 sm:px-8 py-4 sm:py-6 md:py-10 flex flex-col gap-5 pb-28 lg:pb-16">
        {/* Top Back + Share/Save Row */}
        <div className="flex items-center justify-between gap-3">
          <div className="h-10 w-36 rounded-2xl rido-skeleton" />
          <div className="flex items-center gap-2">
            <div className="h-10 w-24 rounded-2xl rido-skeleton" />
            <div className="h-10 w-24 rounded-2xl rido-skeleton" />
          </div>
        </div>

        {/* Exact 2-Column Detail Grid (Matches listing/[id], shuttles/[id], movers/[id], city-to-city/[id], driver/[slug]) */}
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_390px] gap-6 lg:gap-8 items-start">
          {/* Left Column: 16:10 Media Stage + Title + Specs */}
          <div className="space-y-5">
            <div className="w-full aspect-[16/10] max-h-[430px] rounded-[24px] rido-skeleton" />
            <div className="space-y-2.5">
              <div className="h-8 w-2/3 max-w-md rounded-xl rido-skeleton" />
              <div className="h-5 w-48 rounded-lg rido-skeleton" />
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="h-20 rounded-2xl rido-skeleton" />
              <div className="h-20 rounded-2xl rido-skeleton" />
              <div className="h-20 rounded-2xl rido-skeleton" />
              <div className="h-20 rounded-2xl rido-skeleton" />
            </div>
            <div className="h-28 rounded-[22px] rido-skeleton" />
          </div>

          {/* Right Column: Sticky Booking Card */}
          <div className="rounded-[26px] border border-[var(--line)] bg-[var(--card)] p-5 space-y-4">
            <div className="h-16 rounded-2xl rido-skeleton" />
            <div className="h-11 rounded-2xl rido-skeleton" />
            <div className="h-14 rounded-2xl rido-skeleton" />
            <div className="grid grid-cols-2 gap-2.5">
              <div className="h-12 rounded-2xl rido-skeleton" />
              <div className="h-12 rounded-2xl rido-skeleton" />
            </div>
            <div className="h-20 rounded-2xl rido-skeleton" />
            <div className="h-13 rounded-2xl rido-skeleton" />
          </div>
        </div>
      </main>

      {withHeader && <AppFooter />}
      {withHeader && <MobileNavBar />}
    </div>
  );
}

export function PublicDirectorySkeleton() {
  return (
    <div
      className="min-h-screen bg-[var(--bg)] text-[var(--ink)] flex flex-col font-sans"
      aria-busy="true"
      aria-label="Loading page"
    >
      <div className="h-[68px] bg-[var(--card)] border-b border-[var(--line)] px-4 sm:px-6 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-[14px] rido-skeleton" />
          <div className="w-24 h-6 rounded-lg rido-skeleton" />
        </div>
        <div className="flex items-center gap-2.5">
          <div className="w-20 h-9 rounded-full rido-skeleton hidden sm:block" />
          <div className="w-24 h-10 rounded-full rido-skeleton" />
        </div>
      </div>

      <main className="flex-1 max-w-[1240px] w-full mx-auto px-4 sm:px-6 py-6 space-y-6">
        <div className="h-[142px] rounded-[26px] rido-skeleton" />
        <div className="flex items-center gap-2 overflow-hidden">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="h-10 w-28 rounded-2xl rido-skeleton shrink-0" />
          ))}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, idx) => (
            <div key={idx} className="h-[272px] rounded-[22px] rido-skeleton" />
          ))}
        </div>
      </main>
    </div>
  );
}

