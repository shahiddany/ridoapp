'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { ShieldCheck, Sparkles, Clock } from 'lucide-react';
import { RoleThemeTone } from '@/lib/roleTheme';

interface ListingApprovalCountdownProps {
  createdAt?: string | null;
  compact?: boolean;
  themeTone?: RoleThemeTone;
}

const REVIEW_WINDOW_MS = 24 * 60 * 60 * 1000;

interface CountdownPalette {
  roleBadge: string;
  outerCard: string;
  accentTopStrip: string;
  glowPrimary: string;
  glowSecondary: string;
  statusPill: string;
  pulsePing: string;
  pulseDot: string;
  titleText: string;
  timerShell: string;
  clockIcon: string;
  minusSign: string;
  digitPod: string;
  digitText: string;
  unitText: string;
  colonText: string;
  secPod: string;
  secDigitText: string;
  secUnitText: string;
  railBg: string;
  railFill: string;
  shieldBox: string;
  copyText: string;
  copyStrong: string;
  priorityBadge: string;
}

const COUNTDOWN_PALETTES: Record<RoleThemeTone, CountdownPalette> = {
  // Rent-a-Car Fleet Lister (#0B6B4F Emerald)
  emerald: {
    roleBadge: 'Fleet Safety Verification',
    outerCard:
      'bg-gradient-to-br from-emerald-50/95 via-white to-emerald-100/55 border-emerald-200/90 shadow-[0_8px_24px_-12px_rgba(11,107,79,0.24)]',
    accentTopStrip: 'from-[#0B6B4F] via-emerald-500 to-emerald-400',
    glowPrimary: 'bg-emerald-400/20',
    glowSecondary: 'bg-[#0B6B4F]/10',
    statusPill: 'bg-[#0B6B4F]/10 border-[#0B6B4F]/25 text-[#0B6B4F]',
    pulsePing: 'bg-[#0B6B4F]',
    pulseDot: 'bg-[#0B6B4F]',
    titleText: 'text-slate-900',
    timerShell: 'bg-white/95 border-emerald-200/90 shadow-2xs',
    clockIcon: 'text-[#0B6B4F]',
    minusSign: 'text-[#0B6B4F]',
    digitPod: 'bg-emerald-50/90 border-emerald-200/80',
    digitText: 'text-emerald-950',
    unitText: 'text-[#0B6B4F]/75',
    colonText: 'text-[#0B6B4F]/70',
    secPod: 'bg-[#0B6B4F] border-[#08513C] shadow-2xs',
    secDigitText: 'text-white',
    secUnitText: 'text-emerald-100',
    railBg: 'bg-emerald-950/10',
    railFill: 'from-[#0B6B4F] via-emerald-500 to-teal-400',
    shieldBox: 'bg-[#0B6B4F]/10 text-[#0B6B4F]',
    copyText: 'text-slate-600',
    copyStrong: 'text-[#0B6B4F]',
    priorityBadge: 'bg-[#0B6B4F] text-white border-[#08513C]',
  },

  // City-to-City Intercity Highway Operator (#0D9488 Teal)
  teal: {
    roleBadge: 'Intercity Route Verification',
    outerCard:
      'bg-gradient-to-br from-teal-50/95 via-white to-cyan-50/70 border-teal-200/95 shadow-[0_8px_24px_-12px_rgba(13,148,136,0.26)]',
    accentTopStrip: 'from-teal-600 via-teal-500 to-cyan-500',
    glowPrimary: 'bg-teal-400/20',
    glowSecondary: 'bg-cyan-400/15',
    statusPill: 'bg-teal-600/10 border-teal-500/30 text-teal-800',
    pulsePing: 'bg-teal-500',
    pulseDot: 'bg-teal-600',
    titleText: 'text-slate-900',
    timerShell: 'bg-white/95 border-teal-200/95 shadow-2xs',
    clockIcon: 'text-teal-600',
    minusSign: 'text-teal-700',
    digitPod: 'bg-teal-50/90 border-teal-200/85',
    digitText: 'text-teal-950',
    unitText: 'text-teal-700/80',
    colonText: 'text-teal-600/75',
    secPod: 'bg-teal-600 border-teal-700 shadow-2xs',
    secDigitText: 'text-white',
    secUnitText: 'text-teal-100',
    railBg: 'bg-teal-950/10',
    railFill: 'from-teal-600 via-teal-500 to-cyan-400',
    shieldBox: 'bg-teal-600/10 text-teal-700',
    copyText: 'text-slate-600',
    copyStrong: 'text-teal-800',
    priorityBadge: 'bg-teal-600 text-white border-teal-700',
  },

  // Independent Driver / Captain (#0284C7 Sky Blue)
  sky: {
    roleBadge: 'Captain Profile Verification',
    outerCard:
      'bg-gradient-to-br from-sky-50/95 via-white to-blue-50/65 border-sky-200/95 shadow-[0_8px_24px_-12px_rgba(2,132,199,0.25)]',
    accentTopStrip: 'from-sky-600 via-sky-500 to-blue-500',
    glowPrimary: 'bg-sky-400/20',
    glowSecondary: 'bg-blue-400/15',
    statusPill: 'bg-sky-600/10 border-sky-500/30 text-sky-800',
    pulsePing: 'bg-sky-500',
    pulseDot: 'bg-sky-600',
    titleText: 'text-slate-900',
    timerShell: 'bg-white/95 border-sky-200/95 shadow-2xs',
    clockIcon: 'text-sky-600',
    minusSign: 'text-sky-700',
    digitPod: 'bg-sky-50/90 border-sky-200/85',
    digitText: 'text-sky-950',
    unitText: 'text-sky-700/80',
    colonText: 'text-sky-600/75',
    secPod: 'bg-sky-600 border-sky-700 shadow-2xs',
    secDigitText: 'text-white',
    secUnitText: 'text-sky-100',
    railBg: 'bg-sky-950/10',
    railFill: 'from-sky-600 via-sky-500 to-cyan-400',
    shieldBox: 'bg-sky-600/10 text-sky-700',
    copyText: 'text-slate-600',
    copyStrong: 'text-sky-800',
    priorityBadge: 'bg-sky-600 text-white border-sky-700',
  },

  // Pick & Drop Commuter Shuttle (#7C3AED Violet)
  violet: {
    roleBadge: 'Shuttle Route Verification',
    outerCard:
      'bg-gradient-to-br from-violet-50/95 via-white to-indigo-50/65 border-violet-200/95 shadow-[0_8px_24px_-12px_rgba(124,58,237,0.24)]',
    accentTopStrip: 'from-violet-600 via-violet-500 to-indigo-500',
    glowPrimary: 'bg-violet-400/20',
    glowSecondary: 'bg-indigo-400/15',
    statusPill: 'bg-violet-600/10 border-violet-500/30 text-violet-800',
    pulsePing: 'bg-violet-500',
    pulseDot: 'bg-violet-600',
    titleText: 'text-slate-900',
    timerShell: 'bg-white/95 border-violet-200/95 shadow-2xs',
    clockIcon: 'text-violet-600',
    minusSign: 'text-violet-700',
    digitPod: 'bg-violet-50/90 border-violet-200/85',
    digitText: 'text-violet-950',
    unitText: 'text-violet-700/80',
    colonText: 'text-violet-600/75',
    secPod: 'bg-violet-600 border-violet-700 shadow-2xs',
    secDigitText: 'text-white',
    secUnitText: 'text-violet-100',
    railBg: 'bg-violet-950/10',
    railFill: 'from-violet-600 via-violet-500 to-indigo-400',
    shieldBox: 'bg-violet-600/10 text-violet-700',
    copyText: 'text-slate-600',
    copyStrong: 'text-violet-800',
    priorityBadge: 'bg-violet-600 text-white border-violet-700',
  },

  // Home Shifting & Cargo Movers (#C2410C Orange)
  orange: {
    roleBadge: 'Movers Fleet Verification',
    outerCard:
      'bg-gradient-to-br from-orange-50/95 via-white to-amber-50/65 border-orange-200/95 shadow-[0_8px_24px_-12px_rgba(194,65,12,0.24)]',
    accentTopStrip: 'from-[#C2410C] via-orange-500 to-amber-500',
    glowPrimary: 'bg-orange-400/20',
    glowSecondary: 'bg-amber-400/15',
    statusPill: 'bg-[#C2410C]/10 border-orange-400/35 text-[#9A3412]',
    pulsePing: 'bg-orange-500',
    pulseDot: 'bg-[#C2410C]',
    titleText: 'text-slate-900',
    timerShell: 'bg-white/95 border-orange-200/95 shadow-2xs',
    clockIcon: 'text-[#C2410C]',
    minusSign: 'text-[#9A3412]',
    digitPod: 'bg-orange-50/90 border-orange-200/85',
    digitText: 'text-[#7C2D12]',
    unitText: 'text-[#9A3412]/80',
    colonText: 'text-[#C2410C]/75',
    secPod: 'bg-[#C2410C] border-[#9A3412] shadow-2xs',
    secDigitText: 'text-white',
    secUnitText: 'text-orange-100',
    railBg: 'bg-orange-950/10',
    railFill: 'from-[#C2410C] via-orange-500 to-amber-400',
    shieldBox: 'bg-[#C2410C]/10 text-[#C2410C]',
    copyText: 'text-slate-600',
    copyStrong: 'text-[#9A3412]',
    priorityBadge: 'bg-[#C2410C] text-white border-[#9A3412]',
  },
  staff: {
    roleBadge: 'Staff Safety Verification',
    outerCard:
      'bg-gradient-to-br from-slate-50/95 via-white to-sky-50/55 border-slate-200/95 shadow-[0_8px_24px_-12px_rgba(42,88,117,0.22)]',
    accentTopStrip: 'from-[#1D3B50] via-[#2A5875] to-sky-500',
    glowPrimary: 'bg-sky-400/15',
    glowSecondary: 'bg-slate-400/15',
    statusPill: 'bg-[#2A5875]/10 border-[#2A5875]/30 text-[#1D3B50]',
    pulsePing: 'bg-[#2A5875]',
    pulseDot: 'bg-[#2A5875]',
    titleText: 'text-slate-900',
    timerShell: 'bg-white/95 border-slate-200/95 shadow-2xs',
    clockIcon: 'text-[#2A5875]',
    minusSign: 'text-[#1D3B50]',
    digitPod: 'bg-slate-100/90 border-slate-200/85',
    digitText: 'text-slate-950',
    unitText: 'text-slate-600',
    colonText: 'text-slate-500',
    secPod: 'bg-[#2A5875] border-[#1D3B50] shadow-2xs',
    secDigitText: 'text-white',
    secUnitText: 'text-sky-100',
    railBg: 'bg-slate-950/10',
    railFill: 'from-[#1D3B50] via-[#2A5875] to-sky-500',
    shieldBox: 'bg-[#2A5875]/10 text-[#2A5875]',
    copyText: 'text-slate-600',
    copyStrong: 'text-[#1D3B50]',
    priorityBadge: 'bg-[#2A5875] text-white border-[#1D3B50]',
  },
  admin: {
    roleBadge: 'Platform Safety Verification',
    outerCard:
      'bg-gradient-to-br from-slate-50/95 via-white to-sky-50/55 border-slate-200/95 shadow-[0_8px_24px_-12px_rgba(31,74,112,0.22)]',
    accentTopStrip: 'from-[#17324A] via-[#1F4A70] to-sky-500',
    glowPrimary: 'bg-sky-400/15',
    glowSecondary: 'bg-slate-400/15',
    statusPill: 'bg-[#1F4A70]/10 border-[#1F4A70]/30 text-[#17324A]',
    pulsePing: 'bg-[#1F4A70]',
    pulseDot: 'bg-[#1F4A70]',
    titleText: 'text-slate-900',
    timerShell: 'bg-white/95 border-slate-200/95 shadow-2xs',
    clockIcon: 'text-[#1F4A70]',
    minusSign: 'text-[#17324A]',
    digitPod: 'bg-slate-100/90 border-slate-200/85',
    digitText: 'text-slate-950',
    unitText: 'text-slate-600',
    colonText: 'text-slate-500',
    secPod: 'bg-[#1F4A70] border-[#17324A] shadow-2xs',
    secDigitText: 'text-white',
    secUnitText: 'text-sky-100',
    railBg: 'bg-slate-950/10',
    railFill: 'from-[#17324A] via-[#1F4A70] to-sky-500',
    shieldBox: 'bg-[#1F4A70]/10 text-[#1F4A70]',
    copyText: 'text-slate-600',
    copyStrong: 'text-[#17324A]',
    priorityBadge: 'bg-[#1F4A70] text-white border-[#17324A]',
  },
};

function splitRemaining(msLeft: number): { hrs: string; mins: string; secs: string } {
  if (msLeft <= 0) {
    return { hrs: '00', mins: '00', secs: '00' };
  }
  const totalSec = Math.floor(msLeft / 1000);
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  return {
    hrs: String(hrs).padStart(2, '0'),
    mins: String(mins).padStart(2, '0'),
    secs: String(secs).padStart(2, '0'),
  };
}

/**
 * Role-Themed Futuristic App Countdown HUD (24 working hours safety verification window).
 * - Adapts seamlessly to each partner's signature identity color (`emerald`, `teal`, `sky`, `violet`, `orange`)
 *   so from a glance you immediately recognize which partner workspace is active and it feels native to the card.
 * - Starts ticking live immediately on post with zero page refresh and zero SSR hydration mismatch.
 */
export function ListingApprovalCountdown({
  createdAt,
  compact = false,
  themeTone = 'emerald',
}: ListingApprovalCountdownProps) {
  const [fallbackCreatedMs, setFallbackCreatedMs] = useState<number | null>(null);
  const [nowMs, setNowMs] = useState<number | null>(null);
  const p = COUNTDOWN_PALETTES[themeTone] || COUNTDOWN_PALETTES.emerald;

  const parsedCreatedMs = useMemo(() => {
    if (!createdAt) return null;
    const t = new Date(createdAt).getTime();
    return Number.isNaN(t) ? null : t;
  }, [createdAt]);

  useEffect(() => {
    const initialNow = Date.now();
    setNowMs(initialNow);
    if (parsedCreatedMs === null) {
      setFallbackCreatedMs((prev) => prev ?? initialNow);
    }
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, [parsedCreatedMs]);

  const effectiveStartMs = parsedCreatedMs ?? fallbackCreatedMs;
  const msLeft =
    nowMs === null || effectiveStartMs === null
      ? REVIEW_WINDOW_MS - 1000
      : Math.max(0, effectiveStartMs + REVIEW_WINDOW_MS - nowMs);

  const { hrs, mins, secs } = splitRemaining(msLeft);
  const elapsedRatio = Math.min(1, Math.max(0.08, (REVIEW_WINDOW_MS - msLeft) / REVIEW_WINDOW_MS));
  const progressPct = Math.round(elapsedRatio * 100);

  return (
    <div
      className={`relative overflow-hidden rounded-xl border ${p.outerCard} ${
        compact ? 'my-1.5 p-2.5' : 'my-2 p-2.5 sm:p-3'
      }`}
    >
      {/* Signature Role Top Accent Line */}
      <div
        aria-hidden="true"
        className={`absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r ${p.accentTopStrip}`}
      />

      {/* Top Row: Role-Themed Verification Pill + Live Segmented Digital Countdown */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0 space-y-0.5">
          <div
            className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border text-[9.5px] font-extrabold uppercase tracking-wider ${p.statusPill}`}
          >
            <span className="relative flex h-1.5 w-1.5 shrink-0">
              <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-70 ${p.pulsePing}`} />
              <span className={`relative inline-flex rounded-full h-1.5 w-1.5 ${p.pulseDot}`} />
            </span>
            <span>{p.roleBadge}</span>
          </div>
          <p className={`text-[11px] sm:text-xs font-extrabold leading-tight ${p.titleText}`}>
            Approval within 24 working hours
          </p>
        </div>

        {/* Sleek Role-Themed Segmented Digital Pods */}
        {msLeft > 0 ? (
          <div
            aria-label={`Time remaining: ${hrs} hours ${mins} minutes ${secs} seconds`}
            className={`inline-flex items-center gap-0.5 px-2 py-1 rounded-lg border shrink-0 ${p.timerShell}`}
          >
            <Clock className={`w-3 h-3 mr-0.5 shrink-0 ${p.clockIcon}`} />
            <span className={`text-[10px] font-black mr-0.5 ${p.minusSign}`}>−</span>

            <div className={`flex items-baseline gap-0.5 px-1.5 py-0.5 rounded-md border ${p.digitPod}`}>
              <span className={`font-mono text-[11px] font-black tabular-nums tracking-tight ${p.digitText}`}>
                {hrs}
              </span>
              <span className={`text-[8.5px] font-extrabold uppercase ${p.unitText}`}>h</span>
            </div>

            <span className={`font-mono text-[10px] font-black animate-pulse ${p.colonText}`}>:</span>

            <div className={`flex items-baseline gap-0.5 px-1.5 py-0.5 rounded-md border ${p.digitPod}`}>
              <span className={`font-mono text-[11px] font-black tabular-nums tracking-tight ${p.digitText}`}>
                {mins}
              </span>
              <span className={`text-[8.5px] font-extrabold uppercase ${p.unitText}`}>m</span>
            </div>

            <span className={`font-mono text-[10px] font-black animate-pulse ${p.colonText}`}>:</span>

            <div className={`flex items-baseline gap-0.5 px-1.5 py-0.5 rounded-md border ${p.secPod}`}>
              <span className={`font-mono text-[11px] font-black tabular-nums tracking-tight ${p.secDigitText}`}>
                {secs}
              </span>
              <span className={`text-[8.5px] font-extrabold uppercase ${p.secUnitText}`}>s</span>
            </div>
          </div>
        ) : (
          <span
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[10.5px] font-extrabold ${p.priorityBadge}`}
          >
            <Sparkles className="w-3 h-3" />
            <span>Priority Final Review</span>
          </span>
        )}
      </div>

      {/* Role-Themed Progress Rail */}
      <div className={`relative z-10 mt-2 h-1 w-full rounded-full overflow-hidden ${p.railBg}`}>
        <div
          style={{ width: `${progressPct}%` }}
          className={`h-full rounded-full bg-gradient-to-r ${p.railFill} transition-all duration-700`}
        />
      </div>

      {/* Reassuring Safety Message */}
      <div className={`relative z-10 mt-1.5 flex items-start gap-1.5 text-[10.5px] leading-snug ${p.copyText}`}>
        <span className={`w-4 h-4 rounded-md flex items-center justify-center shrink-0 mt-0.5 ${p.shieldBox}`}>
          <ShieldCheck className="w-3 h-3" />
        </span>
        <span>
          Quick safety check against fake ads — goes{' '}
          <strong className={`font-extrabold ${p.copyStrong}`}>LIVE automatically</strong> right after approval.
        </span>
      </div>
    </div>
  );
}

interface ListingLiveStatusStripProps {
  themeTone?: RoleThemeTone;
  subscriptionExpiresAt?: string | null;
  isPaused?: boolean;
  compact?: boolean;
}

const LIVE_STRIP_PALETTES: Record<
  RoleThemeTone,
  { shell: string; dot: string; ping: string; badge: string; text: string; datePill: string }
> = {
  emerald: {
    shell: 'bg-emerald-50/90 border-emerald-200/90 text-emerald-950',
    dot: 'bg-[#0B6B4F]',
    ping: 'bg-emerald-500',
    badge: 'text-[#0B6B4F]',
    text: 'text-slate-600',
    datePill: 'bg-white border-emerald-200 text-[#0B6B4F]',
  },
  teal: {
    shell: 'bg-teal-50/90 border-teal-200/90 text-teal-950',
    dot: 'bg-teal-600',
    ping: 'bg-teal-400',
    badge: 'text-teal-800',
    text: 'text-slate-600',
    datePill: 'bg-white border-teal-200 text-teal-800',
  },
  sky: {
    shell: 'bg-sky-50/90 border-sky-200/90 text-sky-950',
    dot: 'bg-sky-600',
    ping: 'bg-sky-400',
    badge: 'text-sky-800',
    text: 'text-slate-600',
    datePill: 'bg-white border-sky-200 text-sky-800',
  },
  violet: {
    shell: 'bg-violet-50/90 border-violet-200/90 text-violet-950',
    dot: 'bg-violet-600',
    ping: 'bg-violet-400',
    badge: 'text-violet-800',
    text: 'text-slate-600',
    datePill: 'bg-white border-violet-200 text-violet-800',
  },
  orange: {
    shell: 'bg-orange-50/90 border-orange-200/90 text-orange-950',
    dot: 'bg-[#C2410C]',
    ping: 'bg-orange-400',
    badge: 'text-[#9A3412]',
    text: 'text-slate-600',
    datePill: 'bg-white border-orange-200 text-[#9A3412]',
  },
  staff: {
    shell: 'bg-slate-100/90 border-slate-300/90 text-slate-950',
    dot: 'bg-[#2A5875]',
    ping: 'bg-sky-400',
    badge: 'text-[#1D3B50]',
    text: 'text-slate-600',
    datePill: 'bg-white border-slate-300 text-[#1D3B50]',
  },
  admin: {
    shell: 'bg-slate-100/90 border-slate-300/90 text-slate-950',
    dot: 'bg-[#1F4A70]',
    ping: 'bg-sky-400',
    badge: 'text-[#17324A]',
    text: 'text-slate-600',
    datePill: 'bg-white border-slate-300 text-[#17324A]',
  },
};

/**
 * Replaces the 24h approval timer as soon as a listing is APPROVED:
 * - Shows a sleek, signature-colored "Post is LIVE on Marketplace" status strip
 * - Displays the exact post expiry date synced directly from the partner's active subscription expiry date!
 * - If the subscription expired (or the partner paused it), shows a clear auto-restore / paused status.
 */
export function ListingLiveStatusStrip({
  themeTone = 'emerald',
  subscriptionExpiresAt,
  isPaused = false,
  compact = false,
}: ListingLiveStatusStripProps) {
  const s = LIVE_STRIP_PALETTES[themeTone] || LIVE_STRIP_PALETTES.emerald;

  const formattedExpiry = useMemo(() => {
    if (!subscriptionExpiresAt) return null;
    const d = new Date(subscriptionExpiresAt);
    if (Number.isNaN(d.getTime())) return null;
    return {
      isExpired: d.getTime() <= Date.now(),
      label: d.toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      }),
    };
  }, [subscriptionExpiresAt]);

  if (isPaused) {
    return (
      <div
        className={`rounded-xl border border-amber-200/90 bg-amber-50/80 flex flex-wrap items-center justify-between gap-1.5 ${
          compact ? 'my-1.5 px-2.5 py-1.5' : 'my-2 px-3 py-2'
        }`}
      >
        <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-amber-900">
          <span className="h-2 w-2 rounded-full bg-amber-500 shrink-0" />
          <span>
            {formattedExpiry?.isExpired
              ? 'Paused — Subscription Expired (Auto-goes LIVE on renewal)'
              : 'Post Approved · Currently Paused'}
          </span>
        </div>
        {formattedExpiry && !formattedExpiry.isExpired && (
          <span className="px-2 py-0.5 rounded-md bg-white border border-amber-200 text-[10px] font-bold text-amber-800 whitespace-nowrap">
            Valid till {formattedExpiry.label}
          </span>
        )}
      </div>
    );
  }

  return (
    <div
      className={`rounded-xl border ${s.shell} flex flex-wrap items-center justify-between gap-1.5 ${
        compact ? 'my-1.5 px-2.5 py-1.5' : 'my-2 px-3 py-2'
      }`}
    >
      <div className="flex items-center gap-1.5 min-w-0">
        <span className="relative flex h-2 w-2 shrink-0">
          <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${s.ping}`} />
          <span className={`relative inline-flex rounded-full h-2 w-2 ${s.dot}`} />
        </span>
        <span className={`text-[11px] font-extrabold truncate ${s.badge}`}>
          Post is LIVE on GoRido Marketplace
        </span>
      </div>
      <span
        className={`px-2 py-0.5 rounded-md border text-[10px] font-extrabold whitespace-nowrap ${s.datePill}`}
        title="Post expiry is automatically synced with your active subscription package expiry date"
      >
        {formattedExpiry ? `Active till ${formattedExpiry.label}` : 'Active with Subscription'}
      </span>
    </div>
  );
}
