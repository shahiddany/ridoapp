'use client';

import React from 'react';
import { Moon, Sun, Languages } from 'lucide-react';
import { useUiPreferences } from '@/app/context/UiPreferencesContext';

export function PortalQuickControls({
  onDark = false,
  compact = false,
}: {
  onDark?: boolean;
  compact?: boolean;
}) {
  const { isDark, toggleTheme, lang, toggleLang } = useUiPreferences();

  const pillCls = onDark
    ? 'bg-white/12 hover:bg-white/20 text-white border-white/20'
    : 'bg-[var(--card-2)] hover:bg-[var(--line)]/50 text-[var(--ink)] border-[var(--line)]';

  return (
    <div className="inline-flex items-center gap-1.5 shrink-0">
      <button
        type="button"
        onClick={toggleLang}
        title={lang === 'ur' ? 'Switch to English' : 'Roman Urdu mein dekhein'}
        aria-label={lang === 'ur' ? 'Switch language to English' : 'Switch language to Roman Urdu'}
        className={`h-8 ${compact ? 'px-2' : 'px-2.5'} rounded-xl border text-[11px] font-extrabold inline-flex items-center gap-1 transition cursor-pointer select-none ${pillCls}`}
      >
        <Languages className="w-3.5 h-3.5 shrink-0 opacity-80" />
        <span>{lang === 'ur' ? 'EN' : 'اردو'}</span>
      </button>
      <button
        type="button"
        onClick={toggleTheme}
        title={isDark ? 'Switch to Light mode' : 'Switch to Dark mode'}
        aria-label={isDark ? 'Switch to Light mode' : 'Switch to Dark mode'}
        className={`w-8 h-8 rounded-xl border inline-flex items-center justify-center transition cursor-pointer select-none ${pillCls}`}
      >
        {isDark ? <Sun className="w-3.5 h-3.5 text-amber-300" /> : <Moon className="w-3.5 h-3.5" />}
      </button>
    </div>
  );
}

/**
 * v4 4-stage visual Trip Progress Road Track:
 * Sent (PENDING) -> Confirmed (CONFIRMED) -> On Trip (ACTIVE) -> Completed (COMPLETED)
 */
export function TripProgressRoadTrack({ status }: { status?: string | null }) {
  const raw = String(status || 'PENDING').toUpperCase();
  if (raw === 'CANCELLED' || raw === 'DECLINED' || raw === 'REJECTED') {
    return (
      <div className="px-3 py-1.5 rounded-xl bg-rose-500/10 border border-rose-500/25 flex items-center justify-between text-[11px]">
        <span className="font-bold text-rose-600 dark:text-rose-300">Booking {raw === 'DECLINED' ? 'Declined' : 'Cancelled'}</span>
        <span className="text-[10px] text-[var(--muted)]">Try another available host</span>
      </div>
    );
  }

  const stages = [
    { id: 'PENDING', label: 'Sent' },
    { id: 'CONFIRMED', label: 'Confirmed' },
    { id: 'ACTIVE', label: 'On Trip' },
    { id: 'COMPLETED', label: 'Completed' },
  ];

  const activeIndex =
    raw === 'COMPLETED'
      ? 3
      : raw === 'ACTIVE' || raw === 'IN_PROGRESS'
      ? 2
      : raw === 'CONFIRMED' || raw === 'APPROVED'
      ? 1
      : 0;

  return (
    <div className="px-3 py-2 rounded-xl bg-[var(--card-2)] border border-[var(--line)]">
      <div className="grid grid-cols-4 gap-1.5 items-center">
        {stages.map((st, idx) => {
          const done = idx <= activeIndex;
          const current = idx === activeIndex;
          return (
            <div key={st.id} className="flex flex-col gap-1 min-w-0">
              <div className="flex items-center gap-1">
                <span
                  className={`w-2 h-2 rounded-full shrink-0 transition-all ${
                    current
                      ? 'bg-[var(--a)] ring-3 ring-[var(--a)]/25'
                      : done
                      ? 'bg-[var(--a)]'
                      : 'bg-[var(--line)]'
                  }`}
                />
                <span
                  className={`h-1 flex-1 rounded-full ${
                    idx < activeIndex ? 'bg-[var(--a)]' : 'bg-[var(--line)]'
                  }`}
                />
              </div>
              <span
                className={`text-[10px] leading-tight truncate ${
                  current
                    ? 'font-extrabold text-[var(--a)]'
                    : done
                    ? 'font-bold text-[var(--ink)]'
                    : 'font-medium text-[var(--muted)]'
                }`}
              >
                {st.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

