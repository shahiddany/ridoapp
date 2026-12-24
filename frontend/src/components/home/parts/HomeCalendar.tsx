'use client';

import React, { useMemo } from 'react';

export interface CalendarCell {
  iso: string;
  dayNum: number | '';
  disabled: boolean;
  className: string;
}

export interface CalendarMonthModel {
  title: string;
  cells: CalendarCell[];
}

export function toIsoLocal(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function buildMonthGrid(params: {
  monthOffset: number;
  isRange: boolean;
  d1Iso: string;
  d2Iso: string;
  variant: 'desktop' | 'mobile';
}): CalendarMonthModel {
  const now = new Date();
  const todayIso = toIsoLocal(now);
  const firstOfMonth = new Date(now.getFullYear(), now.getMonth() + params.monthOffset, 1);
  const year = firstOfMonth.getFullYear();
  const month = firstOfMonth.getMonth();
  const mPad = (firstOfMonth.getDay() + 6) % 7; // Monday = 0 .. Sunday = 6
  const mLen = new Date(year, month + 1, 0).getDate();
  const totalSlots =
    params.variant === 'desktop' ? 42 : mPad + mLen > 35 ? 42 : 35;
  const hasRangeEnd = Boolean(params.isRange && params.d1Iso && params.d2Iso && params.d2Iso !== params.d1Iso);
  const startCls = params.variant === 'desktop' ? 'rs' : 'st';
  const endCls = params.variant === 'desktop' ? 're' : 'en';

  const cells: CalendarCell[] = Array.from({ length: totalSlots }, (_, idx) => {
    const dayNum = idx - mPad + 1;
    if (dayNum < 1 || dayNum > mLen) {
      return { iso: '', dayNum: '', disabled: true, className: 'bl' };
    }
    const cellDate = new Date(year, month, dayNum);
    const iso = toIsoLocal(cellDate);
    const isPast = iso < todayIso;
    const isToday = iso === todayIso;
    let cls = '';
    if (iso === params.d1Iso) {
      cls = hasRangeEnd ? `on ${startCls}` : 'on';
    } else if (params.isRange && iso === params.d2Iso) {
      cls = `on ${endCls}`;
    } else if (
      params.isRange &&
      params.d1Iso &&
      params.d2Iso &&
      iso > params.d1Iso &&
      iso < params.d2Iso
    ) {
      cls = 'md';
    }
    if (isToday) {
      cls = `${cls} td`.trim();
    }
    return {
      iso,
      dayNum,
      disabled: isPast,
      className: cls,
    };
  });

  return {
    title: firstOfMonth.toLocaleDateString('en-GB', {
      month: 'long',
      year: 'numeric',
    }),
    cells,
  };
}

export function DesktopTwoMonthCalendar({
  monthOffset,
  onPrevMonth,
  onNextMonth,
  isRange,
  d1Iso,
  d2Iso,
  onPickIso,
  onAnyDates,
  onDone,
  summaryText,
  anyLabel,
  doneLabel,
  t,
}: {
  monthOffset: number;
  onPrevMonth: () => void;
  onNextMonth: () => void;
  isRange: boolean;
  d1Iso: string;
  d2Iso: string;
  onPickIso: (iso: string) => void;
  onAnyDates: () => void;
  onDone: () => void;
  summaryText: string;
  anyLabel: string;
  doneLabel: string;
  t: (en: string, ur?: string) => string;
}) {
  const months = useMemo(
    () => [
      buildMonthGrid({ monthOffset, isRange, d1Iso, d2Iso, variant: 'desktop' }),
      buildMonthGrid({ monthOffset: monthOffset + 1, isRange, d1Iso, d2Iso, variant: 'desktop' }),
    ],
    [monthOffset, isRange, d1Iso, d2Iso]
  );

  return (
    <>
      <div className="mc">
        <button
          type="button"
          className="ar"
          onClick={onPrevMonth}
          disabled={monthOffset <= 0}
          aria-label={t('Month before')}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M15 5l-7 7 7 7" />
          </svg>
        </button>
        {months.map((m, mIdx) => (
          <div key={mIdx} className="mm">
            <b>{m.title}</b>
            <div className="dg">
              <small>{t('Mo')}</small>
              <small>{t('Tu')}</small>
              <small>{t('We')}</small>
              <small>{t('Th')}</small>
              <small>{t('Fr')}</small>
              <small>{t('Sa')}</small>
              <small>{t('Su')}</small>
              {m.cells.map((cell, cIdx) => (
                <button
                  key={cIdx}
                  type="button"
                  className={cell.className}
                  disabled={cell.disabled}
                  onClick={() => cell.iso && onPickIso(cell.iso)}
                >
                  {cell.dayNum}
                </button>
              ))}
            </div>
          </div>
        ))}
        <button
          type="button"
          className="ar"
          onClick={onNextMonth}
          disabled={monthOffset >= 10}
          aria-label={t('Next month')}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M9 5l7 7-7 7" />
          </svg>
        </button>
      </div>
      <div className="ms">
        <p>{summaryText}</p>
        <button type="button" className="an" onClick={onAnyDates}>
          {anyLabel}
        </button>
        <button type="button" className="dn" onClick={onDone}>
          {doneLabel}
        </button>
      </div>
    </>
  );
}

export function MobileOneMonthCalendar({
  monthOffset,
  onPrevMonth,
  onNextMonth,
  isRange,
  d1Iso,
  d2Iso,
  onPickIso,
  onAnyDates,
  onDone,
  rangeStartLabel,
  rangeEndLabel,
  rangeStartVal,
  rangeEndVal,
  pickingEnd,
  anyLabel,
  doneLabel,
  t,
}: {
  monthOffset: number;
  onPrevMonth: () => void;
  onNextMonth: () => void;
  isRange: boolean;
  d1Iso: string;
  d2Iso: string;
  onPickIso: (iso: string) => void;
  onAnyDates: () => void;
  onDone: () => void;
  rangeStartLabel: string;
  rangeEndLabel: string;
  rangeStartVal: string;
  rangeEndVal: string;
  pickingEnd: boolean;
  anyLabel: string;
  doneLabel: string;
  t: (en: string, ur?: string) => string;
}) {
  const month = useMemo(
    () => buildMonthGrid({ monthOffset, isRange, d1Iso, d2Iso, variant: 'mobile' }),
    [monthOffset, isRange, d1Iso, d2Iso]
  );

  return (
    <>
      {isRange && (
        <div className="dr">
          <div className={!pickingEnd && !d2Iso ? 'now' : ''}>
            <small>{rangeStartLabel}</small>
            <b>{rangeStartVal}</b>
          </div>
          <div className={pickingEnd ? 'now' : ''}>
            <small>{rangeEndLabel}</small>
            <b>{rangeEndVal}</b>
          </div>
        </div>
      )}
      <div className="mh">
        <b>{month.title}</b>
        <button
          type="button"
          onClick={onPrevMonth}
          disabled={monthOffset <= 0}
          aria-label={t('Month before')}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M15 5l-7 7 7 7" />
          </svg>
        </button>
        <button
          type="button"
          onClick={onNextMonth}
          disabled={monthOffset >= 11}
          aria-label={t('Next month')}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M9 5l7 7-7 7" />
          </svg>
        </button>
      </div>
      <div className="dg">
        <small>{t('Mo')}</small>
        <small>{t('Tu')}</small>
        <small>{t('We')}</small>
        <small>{t('Th')}</small>
        <small>{t('Fr')}</small>
        <small>{t('Sa')}</small>
        <small>{t('Su')}</small>
        {month.cells.map((cell, cIdx) => (
          <button
            key={cIdx}
            type="button"
            className={cell.className}
            disabled={cell.disabled}
            onClick={() => cell.iso && onPickIso(cell.iso)}
          >
            {cell.dayNum}
          </button>
        ))}
      </div>
      <div className="f2">
        <button type="button" className="go" onClick={onAnyDates}>
          {anyLabel}
        </button>
        <button type="button" className="go" onClick={onDone}>
          {doneLabel}
        </button>
      </div>
    </>
  );
}

