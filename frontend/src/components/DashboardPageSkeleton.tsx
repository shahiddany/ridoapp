'use client';

import React from 'react';

interface DashboardPageSkeletonProps {
  darkHeader?: boolean;
  label?: string;
}

export function DashboardPageSkeleton({ darkHeader = false }: DashboardPageSkeletonProps) {
  return (
    <div
      className="min-h-screen bg-[var(--bg)] text-[var(--ink)] flex flex-col font-sans pb-24 md:pb-8"
      aria-busy="true"
      aria-label="Loading dashboard"
    >
      {/* Top Header Skeleton */}
      <header
        className={`h-16 border-b px-4 sm:px-6 flex items-center justify-between ${
          darkHeader ? 'bg-[#101828] border-slate-800' : 'bg-[var(--card)] border-[var(--line)]'
        }`}
      >
        <div className="flex items-center gap-3 animate-pulse">
          <div className="w-9 h-9 rounded-xl bg-emerald-600/80" />
          <div className={`h-5 w-24 rounded-lg ${darkHeader ? 'bg-slate-700' : 'bg-slate-200'}`} />
          <div className={`hidden sm:block h-5 w-36 rounded-full ${darkHeader ? 'bg-slate-800' : 'bg-slate-100'}`} />
        </div>
        <div className="flex items-center gap-2.5 animate-pulse">
          <div className={`w-9 h-9 rounded-full ${darkHeader ? 'bg-slate-800' : 'bg-slate-200'}`} />
          <div className={`h-8 w-28 rounded-xl ${darkHeader ? 'bg-slate-800' : 'bg-slate-100'}`} />
          <div className={`w-9 h-9 rounded-full ${darkHeader ? 'bg-slate-700' : 'bg-slate-200'}`} />
        </div>
      </header>

      {/* Responsive Content Skeleton (App-like on mobile, 2-column sidebar on desktop) */}
      <div className="max-w-7xl w-full mx-auto px-3 sm:px-6 py-4 sm:py-6 grid grid-cols-1 lg:grid-cols-4 gap-4 sm:gap-6 flex-1">
        {/* Mobile Pill Strip Skeleton */}
        <div className="lg:hidden flex items-center gap-2 overflow-hidden animate-pulse">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-9 w-28 rounded-xl bg-white border border-slate-200 shrink-0" />
          ))}
        </div>

        {/* Desktop Sidebar Skeleton */}
        <aside className="hidden lg:flex flex-col gap-3 animate-pulse">
          <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-slate-200 shrink-0" />
              <div className="space-y-2 flex-1">
                <div className="h-4 w-3/4 bg-slate-200 rounded" />
                <div className="h-3 w-1/2 bg-slate-100 rounded" />
              </div>
            </div>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-3 space-y-2">
            {[1, 2, 3, 4, 5, 6, 7].map((i) => (
              <div key={i} className="h-9 w-full rounded-xl bg-slate-100" />
            ))}
          </div>
        </aside>

        {/* Main Panel Skeleton */}
        <main className="lg:col-span-3 space-y-4 animate-pulse">
          {/* Hero / Banner Skeleton */}
          <div className="h-36 sm:h-40 rounded-3xl bg-white border border-slate-200 p-5 flex flex-col justify-between">
            <div className="space-y-2.5">
              <div className="h-4 w-28 bg-emerald-100 rounded-full" />
              <div className="h-6 w-56 bg-slate-200 rounded-lg" />
              <div className="h-3.5 w-72 max-w-full bg-slate-100 rounded" />
            </div>
            <div className="flex gap-2">
              <div className="h-8 w-28 bg-slate-200 rounded-xl" />
              <div className="h-8 w-24 bg-slate-100 rounded-xl" />
            </div>
          </div>

          {/* KPI Stat Cards Skeleton */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[1, 2, 3, 4].map((k) => (
              <div key={k} className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2.5">
                <div className="h-3 w-20 bg-slate-100 rounded" />
                <div className="h-7 w-16 bg-slate-200 rounded-lg" />
                <div className="h-2.5 w-24 bg-slate-100 rounded" />
              </div>
            ))}
          </div>

          {/* List Items Skeleton */}
          <div className="bg-white rounded-3xl border border-slate-200 p-5 space-y-3.5">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <div className="h-5 w-44 bg-slate-200 rounded-lg" />
              <div className="h-8 w-24 bg-slate-100 rounded-xl" />
            </div>
            {[1, 2, 3].map((row) => (
              <div key={row} className="p-3.5 rounded-2xl border border-slate-100 flex items-center gap-3.5">
                <div className="w-16 h-14 rounded-xl bg-slate-200 shrink-0" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 w-48 max-w-full bg-slate-200 rounded" />
                  <div className="h-3 w-64 max-w-full bg-slate-100 rounded" />
                </div>
                <div className="hidden sm:block h-8 w-20 rounded-xl bg-slate-100 shrink-0" />
              </div>
            ))}
          </div>
        </main>
      </div>
    </div>
  );
}

