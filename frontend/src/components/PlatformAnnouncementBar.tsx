'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { ArrowRight, Check, Copy, Sparkles, Tag, X } from 'lucide-react';
import { useSettings } from '@/app/context/SettingsContext';
import {
  AnnouncementThemeCode,
  PENDING_PROMO_STORAGE_KEY,
  PendingPromoPayload,
} from '@/data/websiteCmsConfig';

const THEME_STYLES: Record<
  Exclude<AnnouncementThemeCode, 'CUSTOM'>,
  { bar: string; badge: string; chip: string; link: string }
> = {
  EMERALD: {
    bar: 'bg-gradient-to-r from-gr-fill-hover via-gr-fill to-[#22345C] text-white',
    badge: 'bg-white/18 text-white border border-white/25',
    chip: 'bg-[#FFF1D6] text-[#5C4100] hover:bg-white border border-amber-300',
    link: 'bg-white/15 hover:bg-white/25 text-white border border-white/25',
  },
  GOLD: {
    bar: 'bg-gradient-to-r from-[#5C4100] via-[#8A5B00] to-[#B47800] text-white',
    badge: 'bg-[#FFF1D6] text-[#4E3500] border border-amber-200',
    chip: 'bg-white text-[#4E3500] hover:bg-[#FFF8E1] border border-amber-200',
    link: 'bg-black/25 hover:bg-black/35 text-white border border-white/25',
  },
  MIDNIGHT: {
    bar: 'bg-gradient-to-r from-[#0B1220] via-[#14213D] to-[#22345C] text-white',
    badge: 'bg-[#FFB020]/20 text-[#FFB020] border border-[#FFB020]/35',
    chip: 'bg-[#FFB020] text-[#14213D] hover:bg-[#FFE2AE] border border-[#FFB020]',
    link: 'bg-white/12 hover:bg-white/20 text-white border border-white/20',
  },
  VIOLET: {
    bar: 'bg-gradient-to-r from-[#3B1578] via-[#5B21B6] to-[#6D28D9] text-white',
    badge: 'bg-white/18 text-white border border-white/25',
    chip: 'bg-[#FDE68A] text-[#4C1D95] hover:bg-white border border-amber-200',
    link: 'bg-white/15 hover:bg-white/25 text-white border border-white/25',
  },
  CRIMSON: {
    bar: 'bg-gradient-to-r from-[#7F1D1D] via-[#B91C1C] to-[#991B1B] text-white',
    badge: 'bg-white/20 text-white border border-white/30',
    chip: 'bg-white text-[#7F1D1D] hover:bg-amber-50 border border-white',
    link: 'bg-black/25 hover:bg-black/40 text-white border border-white/25',
  },
  OCEAN: {
    bar: 'bg-gradient-to-r from-[#0C4A6E] via-[#0271A9] to-[#0369A1] text-white',
    badge: 'bg-white/18 text-white border border-white/25',
    chip: 'bg-[#E0F2FE] text-[#0C4A6E] hover:bg-white border border-sky-200',
    link: 'bg-white/15 hover:bg-white/25 text-white border border-white/25',
  },
};

export function PlatformAnnouncementBar() {
  const pathname = usePathname();
  const router = useRouter();
  const { websiteCms } = useSettings();
  const bar = websiteCms.announcementBar;

  const [dismissedKey, setDismissedKey] = useState<string | null>(null);
  const [copiedToast, setCopiedToast] = useState(false);

  const versionKey = `${bar.updatedAt || ''}:${bar.heading}:${bar.couponCode}`;

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const saved = sessionStorage.getItem('gorido_dismissed_announcement_key');
    if (saved) setDismissedKey(saved);
  }, []);

  if (
    !bar.enabled ||
    pathname === '/' ||
    pathname?.startsWith('/inbox') ||
    pathname?.startsWith('/admin') ||
    pathname?.startsWith('/agent') ||
    (bar.scope === 'HOME_ONLY' && pathname !== '/') ||
    !(bar.heading || bar.message || bar.couponCode) ||
    (bar.dismissible && dismissedKey === versionKey)
  ) {
    return null;
  }

  const preset = bar.theme !== 'CUSTOM' ? THEME_STYLES[bar.theme] || THEME_STYLES.EMERALD : null;

  const handleCopyAndQueueCoupon = async () => {
    const clean = (bar.couponCode || '').trim().toUpperCase();
    if (!clean) return;
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(clean);
      }
    } catch {}
    try {
      const payload: PendingPromoPayload = {
        code: clean,
        copiedAt: Date.now(),
        source: 'announcement_bar',
      };
      localStorage.setItem(PENDING_PROMO_STORAGE_KEY, JSON.stringify(payload));
      window.dispatchEvent(new CustomEvent('gorido_pending_promo_copied', { detail: payload }));
    } catch {}
    setCopiedToast(true);
    setTimeout(() => setCopiedToast(false), 3800);

    // If user is not already on the coupon target page and target is /subscription, navigate smoothly if clicked twice or let them see toast
    if (bar.couponTargetHref && pathname !== bar.couponTargetHref && bar.couponTargetHref.startsWith('/')) {
      setTimeout(() => {
        router.push(bar.couponTargetHref);
      }, 650);
    }
  };

  const handleDismiss = () => {
    setDismissedKey(versionKey);
    try {
      sessionStorage.setItem('gorido_dismissed_announcement_key', versionKey);
    } catch {}
  };

  return (
    <div
      role="region"
      aria-label="Platform announcement"
      style={
        bar.theme === 'CUSTOM'
          ? { backgroundColor: bar.customBgHex || '#14213D', color: bar.customTextHex || '#FFFFFF' }
          : undefined
      }
      className={`relative z-[1001] text-xs sm:text-[13px] border-b border-black/10 ${
        preset ? preset.bar : ''
      } ${bar.effect === 'PULSE_GLOW' ? 'shadow-[0_0_22px_rgba(16,185,129,0.38)]' : ''}`}
    >
      <div className="max-w-[1240px] mx-auto px-3 sm:px-6 py-2 flex items-center justify-between gap-2.5">
        {/* Left & Center Content */}
        <div className="flex items-center gap-2 min-w-0 flex-1 overflow-hidden">
          {bar.badge && (
            <span
              className={`shrink-0 text-[10px] sm:text-[11px] font-heading font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full inline-flex items-center gap-1 ${
                preset ? preset.badge : 'bg-white/20 border border-white/30'
              } ${bar.effect === 'PULSE_GLOW' ? 'animate-pulse' : ''}`}
            >
              <Sparkles className="w-3 h-3" />
              <span>{bar.badge}</span>
            </span>
          )}

          {bar.effect === 'MARQUEE' ? (
            <div className="min-w-0 flex-1 overflow-hidden whitespace-nowrap">
              <div className="inline-block animate-[marquee_22s_linear_infinite] hover:[animation-play-state:paused]">
                <span className="font-heading font-bold">{bar.heading}</span>
                {bar.heading && bar.message ? ' — ' : ''}
                <span className="opacity-95">{bar.message}</span>
                <span className="mx-10 opacity-40">•</span>
                <span className="font-heading font-bold">{bar.heading}</span>
                {bar.heading && bar.message ? ' — ' : ''}
                <span className="opacity-95">{bar.message}</span>
              </div>
            </div>
          ) : (
            <p className="min-w-0 truncate leading-snug">
              {bar.heading && <span className="font-heading font-bold">{bar.heading}</span>}
              {bar.heading && bar.message ? <span className="opacity-75"> — </span> : null}
              {bar.message && <span className="opacity-95">{bar.message}</span>}
            </p>
          )}
        </div>

        {/* Right Actions: Click-to-Copy Coupon Chip + CTA Link + Dismiss */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {bar.couponCode && (
            <button
              type="button"
              onClick={handleCopyAndQueueCoupon}
              title="Click to copy coupon code & auto-apply on eligible package"
              className={`keep-light h-7 px-2.5 rounded-full font-heading font-extrabold text-[11px] inline-flex items-center gap-1.5 transition cursor-pointer shadow-2xs active:scale-95 ${
                preset ? preset.chip : 'bg-white text-slate-900'
              }`}
            >
              {copiedToast ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-700" />
                  <span>{bar.couponCode} Copied!</span>
                </>
              ) : (
                <>
                  <Tag className="w-3 h-3" />
                  <span className="font-mono tracking-wide">{bar.couponCode}</span>
                  <span className="hidden md:inline opacity-80">· {bar.couponLabel || 'Copy'}</span>
                  <Copy className="w-3 h-3 opacity-80" />
                </>
              )}
            </button>
          )}

          {bar.linkText && bar.linkHref && (
            bar.linkNewTab || /^https?:\/\//i.test(bar.linkHref) ? (
              <a
                href={bar.linkHref}
                target={bar.linkNewTab ? '_blank' : undefined}
                rel={bar.linkNewTab ? 'noopener noreferrer' : undefined}
                className={`h-7 px-2.5 rounded-full font-heading font-bold text-[11px] inline-flex items-center gap-1 transition whitespace-nowrap ${
                  preset ? preset.link : 'bg-white/15 hover:bg-white/25'
                }`}
              >
                <span>{bar.linkText}</span>
                <ArrowRight className="w-3 h-3" />
              </a>
            ) : (
              <Link
                href={bar.linkHref}
                className={`h-7 px-2.5 rounded-full font-heading font-bold text-[11px] inline-flex items-center gap-1 transition whitespace-nowrap ${
                  preset ? preset.link : 'bg-white/15 hover:bg-white/25'
                }`}
              >
                <span>{bar.linkText}</span>
                <ArrowRight className="w-3 h-3" />
              </Link>
            )
          )}

          {bar.dismissible && (
            <button
              type="button"
              onClick={handleDismiss}
              aria-label="Dismiss announcement"
              className="w-6 h-6 rounded-full hover:bg-black/15 flex items-center justify-center opacity-80 hover:opacity-100 transition cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
