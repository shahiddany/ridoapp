'use client';

import React from 'react';
import { ChevronRight } from 'lucide-react';
import { resolveFallbackVehicleWebp } from '@/components/ui/VehicleShowcaseVisual';
import { useUiPreferences } from '@/app/context/UiPreferencesContext';

/**
 * v4 iOS/App-style Accessible Switch (.v4-sw)
 */
export function V4Switch({
  checked,
  onChange,
  label,
  disabled = false,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label?: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={(e) => {
        e.stopPropagation();
        if (!disabled) onChange(!checked);
      }}
      className={`v4-sw ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
    />
  );
}

/**
 * v4 Grouped Surface (.v4-grp)
 */
export function V4Group({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <div className={`v4-grp ${className}`}>{children}</div>;
}

/**
 * v4 Interactive or Static Row (.v4-row)
 */
export function V4Row({
  icon,
  avatarText,
  title,
  subtitle,
  rightText,
  badge,
  onClick,
  showChevron = false,
  danger = false,
  active = false,
  children,
  className = '',
}: {
  icon?: React.ReactNode;
  avatarText?: string;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  rightText?: React.ReactNode;
  badge?: React.ReactNode;
  onClick?: () => void;
  showChevron?: boolean;
  danger?: boolean;
  active?: boolean;
  children?: React.ReactNode;
  className?: string;
}) {
  const inner = (
    <>
      {avatarText ? (
        <span className="w-11 h-11 rounded-[15px] bg-[var(--mint)] text-[var(--a)] font-heading font-bold text-sm flex items-center justify-center shrink-0">
          {avatarText}
        </span>
      ) : icon ? (
        <span
          className={`w-10 h-10 rounded-[14px] flex items-center justify-center shrink-0 ${
            danger
              ? 'bg-[#FBE4E6] text-[#C62F3B] dark:bg-[#3A151B] dark:text-[#FCA5A5]'
              : 'bg-[var(--mint)] text-[var(--a)]'
          }`}
        >
          {icon}
        </span>
      ) : null}
      <span className="flex-1 min-w-0">
        <span
          className={`block font-semibold text-[15px] leading-snug truncate ${
            danger ? 'text-[#C62F3B] dark:text-[#FCA5A5]' : 'text-[var(--ink)]'
          }`}
        >
          {title}
        </span>
        {subtitle ? (
          <span className="block text-[13px] text-[var(--mut)] leading-snug mt-0.5 truncate">
            {subtitle}
          </span>
        ) : null}
      </span>
      {badge}
      {rightText ? (
        <span className="text-[13.5px] font-semibold text-[var(--mut)] shrink-0">
          {rightText}
        </span>
      ) : null}
      {children}
      {showChevron && <ChevronRight className="w-4 h-4 text-[var(--mut)] shrink-0" />}
    </>
  );

  const activeStyle = active ? 'bg-[var(--mint)]!' : '';

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className={`v4-row cursor-pointer ${activeStyle} ${className}`}
      >
        {inner}
      </button>
    );
  }

  return <div className={`v4-row ${activeStyle} ${className}`}>{inner}</div>;
}

/**
 * v4 Key-Value Row (.v4-kv)
 */
export function V4KeyValue({
  label,
  value,
  total = false,
}: {
  label: React.ReactNode;
  value: React.ReactNode;
  total?: boolean;
}) {
  return (
    <div className="v4-kv">
      <span className="text-[var(--mut)]">{label}</span>
      <b
        className={`text-right text-[var(--ink)] ${
          total ? 'font-heading font-extrabold text-[19px]' : 'font-semibold'
        }`}
      >
        {value}
      </b>
    </div>
  );
}

/**
 * v4 3-Tile KPI Strip (.kp / .n3)
 */
export function V4KpiTriple({
  items,
}: {
  items: Array<{
    value: React.ReactNode;
    label: string;
    onClick?: () => void;
  }>;
}) {
  return (
    <div className="grid grid-cols-3 gap-2.5 lg:gap-4 mb-4">
      {items.map((it, idx) => {
        const content = (
          <>
            <strong className="block font-heading font-extrabold text-[22px] lg:text-[30px] leading-tight text-[var(--ink)] truncate">
              {it.value}
            </strong>
            <span className="block text-[12.5px] lg:text-[13.5px] text-[var(--mut)] mt-0.5 truncate">
              {it.label}
            </span>
          </>
        );
        if (it.onClick) {
          return (
            <button
              key={idx}
              type="button"
              onClick={it.onClick}
              className="bg-[var(--card)] border border-[var(--line)] hover:border-[var(--a)] rounded-[20px] lg:rounded-[24px] p-3.5 lg:p-5 text-left transition cursor-pointer"
            >
              {content}
            </button>
          );
        }
        return (
          <div
            key={idx}
            className="bg-[var(--card)] border border-[var(--line)] rounded-[20px] lg:rounded-[24px] p-3.5 lg:p-5 text-left"
          >
            {content}
          </div>
        );
      })}
    </div>
  );
}

/**
 * v4 7-Day Vertical Bar Chart (.bars.k)
 */
export function V4WeeklyBars({
  values,
  labels,
  title,
}: {
  values: number[];
  labels?: string[];
  title?: string;
}) {
  const safeValues =
    Array.isArray(values) && values.length === 7
      ? values
      : [0, 0, 0, 0, 0, 0, 0];
  const maxVal = Math.max(1, ...safeValues);

  const dayLabels =
    labels && labels.length === 7
      ? labels
      : Array.from({ length: 7 }, (_, idx) => {
          const d = new Date();
          d.setDate(d.getDate() - (6 - idx));
          return d.toLocaleDateString('en-GB', { weekday: 'short' });
        });

  return (
    <div className="bg-[var(--card)] border border-[var(--line)] rounded-[20px] lg:rounded-[26px] p-4 lg:p-5 mb-4">
      {title && (
        <p className="text-xs font-bold uppercase tracking-wider text-[var(--mut)] mb-2">
          {title}
        </p>
      )}
      <div
        role="img"
        aria-label={`7-day activity: ${safeValues.join(', ')}`}
        className="flex items-end gap-2 lg:gap-3 h-[116px] lg:h-[158px]"
      >
        {safeValues.map((val, idx) => {
          const isToday = idx === safeValues.length - 1;
          const pct = Math.max(10, Math.round((val / maxVal) * 72));
          return (
            <div
              key={idx}
              className="flex-1 flex flex-col justify-end items-center h-full gap-1.5 text-[12px]"
            >
              <span className="font-bold text-[var(--ink)]">{val}</span>
              <span
                style={{ height: `${pct}%` }}
                className={`w-full rounded-[9px] transition-all duration-500 ${
                  isToday ? 'bg-[var(--a)]' : 'bg-[var(--mint)]'
                }`}
              />
              <span
                className={`text-[11.5px] ${
                  isToday ? 'font-bold text-[var(--a)]' : 'text-[var(--mut)]'
                }`}
              >
                {dayLabels[idx]}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/**
 * v4 Incoming Request Decision Card (.v4-dec) — matches D30-owner-home.jpg & 50-owner-home.jpg
 */
export function V4DecisionCard({
  customerName,
  subtitle,
  whenLabel,
  amountLabel,
  extraMeta,
  imageUrl,
  vehicleHint,
  onAccept,
  onDecline,
  busy = false,
  acceptLabel,
  declineLabel,
}: {
  customerName: string;
  subtitle: string;
  whenLabel: string;
  amountLabel: string;
  extraMeta?: string;
  imageUrl?: string | null;
  vehicleHint?: string;
  onAccept: () => void;
  onDecline: () => void;
  busy?: boolean;
  acceptLabel?: string;
  declineLabel?: string;
}) {
  const { t } = useUiPreferences();
  const fallbackImg = resolveFallbackVehicleWebp(vehicleHint || subtitle);

  return (
    <div className="v4-dec mb-4">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-lg bg-[#FFF0C2] text-[#5C4100] text-xs font-bold mb-2">
            {t('Needs your reply', 'Aap ke jawab ka intezar')}
          </span>
          <h2 className="font-heading font-extrabold text-[22px] lg:text-[26px] text-[var(--ink)] leading-tight">
            {customerName}
          </h2>
          <p className="text-[14.5px] text-[var(--mut)] mt-0.5">{subtitle}</p>
        </div>
        <img
          src={imageUrl || fallbackImg}
          alt=""
          className={`w-[108px] lg:w-[168px] h-[72px] lg:h-[96px] shrink-0 ${
            imageUrl ? 'object-cover rounded-2xl border border-[var(--line)]' : 'object-contain'
          }`}
        />
      </div>

      <div className="v4-slip space-y-1.5">
        <div className="flex items-center justify-between gap-3 text-[14px]">
          <span className="text-[var(--mut)]">{t('When', 'Kab')}</span>
          <b className="text-[var(--ink)] font-semibold text-right">{whenLabel}</b>
        </div>
        {extraMeta ? (
          <div className="flex items-center justify-between gap-3 text-[14px]">
            <span className="text-[var(--mut)]">{t('Details', 'Tafseel')}</span>
            <b className="text-[var(--ink)] font-semibold text-right">{extraMeta}</b>
          </div>
        ) : null}
        <div className="flex items-center justify-between gap-3 text-[14.5px] pt-1 border-t border-[var(--line)]/70">
          <span className="text-[var(--mut)]">{t('You get', 'Aap ko milenge')}</span>
          <b className="font-heading font-extrabold text-[18px] text-[var(--ink)]">
            {amountLabel}
          </b>
        </div>
      </div>

      <div className="flex items-center gap-2.5 mt-4">
        <button
          type="button"
          disabled={busy}
          onClick={onDecline}
          className="min-h-[54px] px-6 rounded-[18px] bg-[var(--seg)] hover:opacity-90 text-[var(--ink)] font-heading font-bold text-[16px] flex-[0.6] transition cursor-pointer disabled:opacity-50"
        >
          {declineLabel || t('No', 'Nahi')}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={onAccept}
          className="min-h-[54px] px-6 rounded-[18px] bg-[var(--g)] hover:opacity-95 text-white font-heading font-bold text-[16px] flex-1 transition cursor-pointer disabled:opacity-50"
        >
          {busy ? t('Updating...', 'Ho raha hai...') : acceptLabel || t('Accept', 'Manzoor karein')}
        </button>
      </div>
    </div>
  );
}

/**
 * v4 Signature 4-Stage Moving-Vehicle Road Track (.v4-trk4) — matches D13-trips.jpg & 25-trip-confirmed.jpg
 */
export function V4VehicleRoadTrack({
  status,
  vehicleHint,
}: {
  status?: string | null;
  vehicleHint?: string | null;
}) {
  const { t } = useUiPreferences();
  const raw = String(status || 'PENDING').toUpperCase();

  if (raw === 'CANCELLED' || raw === 'DECLINED' || raw === 'REJECTED') {
    return (
      <div className="p-4 rounded-[20px] bg-[#FBE4E6] text-[#9C1F2A] dark:bg-[#3A151B] dark:text-[#FCA5A5] font-semibold text-sm mb-4">
        {raw === 'DECLINED'
          ? t('The host could not take this request. You can pick another option.', 'Host ye booking nahi le sake. Koi doosri gaari chunein.')
          : t('This trip was cancelled.', 'Ye safar cancel ho chuka hai.')}
      </div>
    );
  }

  const stageIdx =
    raw === 'COMPLETED' || raw === 'DONE'
      ? 3
      : raw === 'ACTIVE' || raw === 'IN_PROGRESS' || raw === 'ON_TRIP'
      ? 2
      : raw === 'CONFIRMED' || raw === 'APPROVED' || raw === 'ACCEPTED'
      ? 1
      : 0;

  // Fill width & car horizontal offset across the 6%..94% road track
  const fillWidths = ['8%', '36%', '64%', '88%'];
  const carLefts = ['14%', '42%', '70%', '88%'];

  const labels = [
    t('Sent', 'Bheji'),
    t('Confirmed', 'Pakki'),
    t('Going', 'Chalti'),
    t('Done', 'Mukammal'),
  ];

  return (
    <div className="v4-trk4">
      <div className="v4-trk4-fill" style={{ width: fillWidths[stageIdx] }} />
      <img
        src={resolveFallbackVehicleWebp(vehicleHint || 'sedan')}
        alt=""
        className="v4-trk4-car"
        style={{ left: carLefts[stageIdx] }}
      />
      <div className="absolute left-0 right-0 -bottom-2 flex justify-between text-[13px] text-[var(--mut)] px-1">
        {labels.map((lb, idx) => (
          <span
            key={lb}
            className={
              idx === stageIdx
                ? 'font-extrabold text-[var(--a)]'
                : idx < stageIdx
                ? 'font-semibold text-[var(--ink)]'
                : ''
            }
          >
            {lb}
          </span>
        ))}
      </div>
    </div>
  );
}

