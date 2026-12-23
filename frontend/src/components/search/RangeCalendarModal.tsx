'use client';

import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { BottomSheetOrDialog } from '@/components/ui/BottomSheetOrDialog';
import { useUiPreferences } from '@/app/context/UiPreferencesContext';
import { formatShortHumanDate } from '@/data/uiCopy';

interface RangeCalendarModalProps {
  open: boolean;
  onClose: () => void;
  mode: 'range' | 'single';
  title: string;
  startDate: string; // YYYY-MM-DD or ''
  endDate?: string;  // YYYY-MM-DD or ''
  onApply: (startIso: string, endIso: string) => void;
  allowClearAnyDates?: boolean;
}

function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function addDaysIso(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00`);
  d.setDate(d.getDate() + days);
  return toIsoDate(d);
}

function diffDaysInclusiveOrSpan(startIso: string, endIso: string): number {
  if (!startIso || !endIso) return 1;
  const a = new Date(`${startIso}T00:00:00`).getTime();
  const b = new Date(`${endIso}T00:00:00`).getTime();
  if (Number.isNaN(a) || Number.isNaN(b)) return 1;
  return Math.max(1, Math.round((b - a) / 86_400_000));
}

export function RangeCalendarModal({
  open,
  onClose,
  mode,
  title,
  startDate,
  endDate = '',
  onApply,
  allowClearAnyDates = true,
}: RangeCalendarModalProps) {
  const { t, lang } = useUiPreferences();
  const todayIso = useMemo(() => toIsoDate(new Date()), []);

  const [draftStart, setDraftStart] = useState<string>(startDate || '');
  const [draftEnd, setDraftEnd] = useState<string>(endDate || '');
  const [activeSlot, setActiveSlot] = useState<'start' | 'end'>('start');
  const [monthOffset, setMonthOffset] = useState(0);

  // Sync when reopened
  React.useEffect(() => {
    if (open) {
      setDraftStart(startDate || '');
      setDraftEnd(endDate || '');
      setActiveSlot('start');
      setMonthOffset(0);
    }
  }, [open, startDate, endDate]);

  const months = useMemo(() => {
    const base = new Date();
    base.setDate(1);
    return [0, 1].map((delta) => {
      const mDate = new Date(base.getFullYear(), base.getMonth() + monthOffset + delta, 1);
      const year = mDate.getFullYear();
      const month = mDate.getMonth();
      const monthLabel = mDate.toLocaleDateString('en-GB', {
        month: 'long',
        year: 'numeric',
      });
      // Monday-start offset: JS getDay() is 0=Sun..6=Sat -> Mon=0..Sun=6
      const firstDow = (new Date(year, month, 1).getDay() + 6) % 7;
      const daysInMonth = new Date(year, month + 1, 0).getDate();
      const cells: Array<{ iso: string; day: number; disabled: boolean } | null> = [];
      for (let i = 0; i < firstDow; i++) cells.push(null);
      for (let day = 1; day <= daysInMonth; day++) {
        const iso = toIsoDate(new Date(year, month, day));
        cells.push({
          iso,
          day,
          disabled: iso < todayIso,
        });
      }
      return { key: `${year}-${month}`, monthLabel, cells };
    });
  }, [monthOffset, todayIso]);

  const handleDayTap = (iso: string) => {
    if (mode === 'single') {
      setDraftStart(iso);
      onApply(iso, iso);
      onClose();
      return;
    }

    if (activeSlot === 'start' || !draftStart || iso < draftStart) {
      setDraftStart(iso);
      const nextEnd = draftEnd && draftEnd > iso ? draftEnd : addDaysIso(iso, 1);
      setDraftEnd(nextEnd);
      setActiveSlot('end');
    } else {
      const nextEnd = iso === draftStart ? addDaysIso(iso, 1) : iso;
      setDraftEnd(nextEnd);
      setActiveSlot('start');
    }
  };

  const dayCount = draftStart && draftEnd ? diffDaysInclusiveOrSpan(draftStart, draftEnd) : 0;

  return (
    <BottomSheetOrDialog
      open={open}
      onClose={onClose}
      title={title}
      maxWidthClass="md:max-w-[640px]"
      footer={
        mode === 'range' ? (
          <div className="flex items-center gap-2.5">
            {allowClearAnyDates && (
              <button
                type="button"
                onClick={() => {
                  onApply('', '');
                  onClose();
                }}
                className="min-h-[50px] px-4 rounded-2xl bg-[var(--mint)] text-[var(--gd)] font-heading font-bold text-sm cursor-pointer"
              >
                {t('Any dates', 'Koi bhi tareekh')}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                if (draftStart) {
                  const finalEnd = draftEnd && draftEnd >= draftStart ? draftEnd : addDaysIso(draftStart, 1);
                  onApply(draftStart, finalEnd);
                } else {
                  onApply('', '');
                }
                onClose();
              }}
              className="flex-1 min-h-[50px] px-5 rounded-2xl bg-[var(--g)] text-white font-heading font-bold text-base cursor-pointer"
            >
              {draftStart
                ? `${t('Done', 'Theek hai')}, ${dayCount} ${
                    dayCount === 1 ? t('day', 'din') : t('days', 'din')
                  }`
                : t('Done', 'Theek hai')}
            </button>
          </div>
        ) : allowClearAnyDates ? (
          <button
            type="button"
            onClick={() => {
              onApply('', '');
              onClose();
            }}
            className="w-full min-h-[48px] rounded-2xl bg-[var(--mint)] text-[var(--gd)] font-heading font-bold text-sm cursor-pointer"
          >
            {t('Any day', 'Koi bhi din')}
          </button>
        ) : undefined
      }
    >
      <div className="space-y-4">
        {/* Pick-up & Return summary pills for range mode */}
        {mode === 'range' && (
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setActiveSlot('start')}
              className={`p-3 rounded-2xl border text-left transition cursor-pointer ${
                activeSlot === 'start'
                  ? 'border-[var(--a)] bg-[var(--mint)]'
                  : 'border-[var(--line)] bg-[var(--bg)]'
              }`}
            >
              <span className="block text-xs text-[var(--mut)]">{t('Pick-up', 'Kab lena hai')}</span>
              <span className="block font-heading font-bold text-[15px] text-[var(--ink)]">
                {draftStart ? formatShortHumanDate(draftStart, lang) : t('Any dates', 'Koi bhi tareekh')}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setActiveSlot('end')}
              className={`p-3 rounded-2xl border text-left transition cursor-pointer ${
                activeSlot === 'end'
                  ? 'border-[var(--a)] bg-[var(--mint)]'
                  : 'border-[var(--line)] bg-[var(--bg)]'
              }`}
            >
              <span className="block text-xs text-[var(--mut)]">{t('Return', 'Wapsi')}</span>
              <span className="block font-heading font-bold text-[15px] text-[var(--ink)]">
                {draftEnd ? formatShortHumanDate(draftEnd, lang) : t('Any dates', 'Koi bhi tareekh')}
              </span>
            </button>
          </div>
        )}

        {/* Quick day shortcuts */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {[
              { label: t('Today', 'Aaj'), offset: 0, days: 1 },
              { label: t('Tomorrow', 'Kal'), offset: 1, days: 1 },
              ...(mode === 'range'
                ? [
                    { label: `3 ${t('days', 'din')}`, offset: 1, days: 3 },
                    { label: `7 ${t('days', 'din')}`, offset: 1, days: 7 },
                  ]
                : []),
            ].map((q) => {
              const s = addDaysIso(todayIso, q.offset);
              const e = addDaysIso(s, q.days);
              return (
                <button
                  key={q.label}
                  type="button"
                  onClick={() => {
                    if (mode === 'single') {
                      onApply(s, s);
                      onClose();
                    } else {
                      setDraftStart(s);
                      setDraftEnd(e);
                    }
                  }}
                  className="min-h-[38px] px-3.5 rounded-xl bg-[var(--bg)] hover:bg-[var(--mint)] border border-[var(--line)] text-xs font-bold text-[var(--ink)] whitespace-nowrap cursor-pointer"
                >
                  {q.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              disabled={monthOffset <= 0}
              onClick={() => setMonthOffset((m) => Math.max(0, m - 1))}
              aria-label="Previous month"
              className="w-9 h-9 rounded-xl bg-[var(--bg)] border border-[var(--line)] disabled:opacity-40 flex items-center justify-center cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setMonthOffset((m) => Math.min(10, m + 1))}
              aria-label="Next month"
              className="w-9 h-9 rounded-xl bg-[var(--bg)] border border-[var(--line)] flex items-center justify-center cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 2-Month Monday-Start Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {months.map((m) => (
            <div key={m.key} className="p-3 rounded-2xl bg-[var(--bg)] border border-[var(--line)]">
              <p className="font-heading font-bold text-sm text-[var(--ink)] px-1 pb-2">
                {m.monthLabel}
              </p>
              <div className="grid grid-cols-7 text-center text-[12px] font-semibold text-[var(--mut)] pb-1">
                {['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((d) => (
                  <span key={d}>{d}</span>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-y-1">
                {m.cells.map((cell, idx) => {
                  if (!cell) return <span key={`empty-${idx}`} />;
                  const isStart = draftStart === cell.iso;
                  const isEnd = mode === 'range' && draftEnd === cell.iso;
                  const inMiddle =
                    mode === 'range' &&
                    Boolean(draftStart && draftEnd && cell.iso > draftStart && cell.iso < draftEnd);

                  return (
                    <button
                      key={cell.iso}
                      type="button"
                      disabled={cell.disabled}
                      onClick={() => handleDayTap(cell.iso)}
                      className={`h-10 text-sm font-semibold transition cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
                        isStart || isEnd
                          ? 'bg-[var(--g)] text-white rounded-xl font-extrabold'
                          : inMiddle
                          ? 'bg-[var(--mint)] text-[var(--gd)]'
                          : 'text-[var(--ink)] hover:bg-[var(--mint)] rounded-xl'
                      }`}
                    >
                      {cell.day}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </BottomSheetOrDialog>
  );
}

