'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { getStoreSecureToken } from '@/data/storefrontEngine';
import { getActiveUser } from '@/data/userAuth';
import { ExternalLink, Copy, Check, Share2, Store, UserCheck, Lock } from 'lucide-react';
import { WhatsAppIcon } from '@/components/WhatsAppIcon';
import { getRoleTheme, RoleThemeTone } from '@/lib/roleTheme';

interface DashboardStoreWidgetProps {
  type: 'STORE' | 'DRIVER';
  identifier: string;
  userId?: string;
  subtitle?: string;
  isSubscribed?: boolean;
  themeTone?: RoleThemeTone;
}

export function DashboardStoreWidget({
  type,
  identifier,
  userId,
  subtitle,
  isSubscribed = true,
  themeTone,
}: DashboardStoreWidgetProps) {
  const theme = getRoleTheme(themeTone || (type === 'DRIVER' ? 'sky' : 'emerald'));
  const [copied, setCopied] = useState(false);
  const [liveToken, setLiveToken] = useState<string>('');
  const [liveSub, setLiveSub] = useState<boolean>(isSubscribed);
  const [displayHost, setDisplayHost] = useState<string>('rido.pk');

  useEffect(() => {
    setLiveSub(isSubscribed);
  }, [isSubscribed]);

  useEffect(() => {
    if (typeof window !== 'undefined' && window.location.host) {
      setDisplayHost(window.location.host);
    }
    const active = getActiveUser();
    const fallbackSeed = userId || active?.id || identifier;
    setLiveToken(getStoreSecureToken(fallbackSeed));

    fetch('/api/showroom?self=1', { credentials: 'include', cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.success && data?.token) {
          setLiveToken(String(data.token));
          if (typeof data.isSubscribed === 'boolean') {
            setLiveSub(data.isSubscribed);
          }
        }
      })
      .catch(() => {});
  }, [identifier, userId]);

  const resolvedToken = liveToken || getStoreSecureToken(userId || identifier);
  const publicPath = type === 'STORE' ? `/store/${resolvedToken}` : `/driver/${resolvedToken}`;

  const getFullUrl = () => {
    if (typeof window !== 'undefined') {
      return `${window.location.origin}${publicPath}`;
    }
    return `https://rido.pk${publicPath}`;
  };

  const handleCopy = () => {
    try {
      navigator.clipboard.writeText(getFullUrl());
      setCopied(true);
      setTimeout(() => setCopied(false), 2400);
    } catch {}
  };

  const handleWhatsAppShare = () => {
    const fullUrl = getFullUrl();
    const message =
      type === 'STORE'
        ? `Assalam-o-Alaikum! Browse our complete available fleet, photos, and live rates in our digital showroom here: ${fullUrl}`
        : `Assalam-o-Alaikum! View my verified captain profile, licence categories, and hire rates here: ${fullUrl}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(message)}`, '_blank');
  };

  const handleNativeShare = async () => {
    const fullUrl = getFullUrl();
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: identifier || 'GoRido Showroom',
          text:
            type === 'STORE'
              ? `View ${identifier}'s complete fleet & rates:`
              : `View ${identifier}'s captain profile & rates:`,
          url: fullUrl,
        });
        return;
      } catch {}
    }
    handleCopy();
  };

  const toneStyles: Record<
    RoleThemeTone,
    {
      cardBorder: string;
      headerStrip: string;
      badgeActive: string;
      urlBox: string;
      urlAccent: string;
      copyBtn: string;
      openBtn: string;
    }
  > = {
    emerald: {
      cardBorder: 'border-emerald-200/80',
      headerStrip: 'bg-emerald-50/70 border-b border-emerald-100',
      badgeActive: 'bg-[#0B6B4F] text-white border-[#0B6B4F]',
      urlBox: 'bg-slate-900 border-slate-800',
      urlAccent: 'text-emerald-300',
      copyBtn: 'bg-[#0B6B4F] hover:bg-[#08513C] text-white',
      openBtn: 'border-emerald-200 bg-white hover:bg-emerald-50 text-[#0B6B4F]',
    },
    teal: {
      cardBorder: 'border-teal-200/90',
      headerStrip: 'bg-teal-50/70 border-b border-teal-100',
      badgeActive: 'bg-teal-600 text-white border-teal-600',
      urlBox: 'bg-slate-900 border-slate-800',
      urlAccent: 'text-teal-300',
      copyBtn: 'bg-teal-600 hover:bg-teal-700 text-white',
      openBtn: 'border-teal-200 bg-white hover:bg-teal-50 text-teal-800',
    },
    sky: {
      cardBorder: 'border-sky-200/90',
      headerStrip: 'bg-sky-50/70 border-b border-sky-100',
      badgeActive: 'bg-sky-600 text-white border-sky-600',
      urlBox: 'bg-slate-900 border-slate-800',
      urlAccent: 'text-sky-300',
      copyBtn: 'bg-sky-600 hover:bg-sky-700 text-white',
      openBtn: 'border-sky-200 bg-white hover:bg-sky-50 text-sky-800',
    },
    violet: {
      cardBorder: 'border-violet-200/90',
      headerStrip: 'bg-violet-50/70 border-b border-violet-100',
      badgeActive: 'bg-violet-600 text-white border-violet-600',
      urlBox: 'bg-slate-900 border-slate-800',
      urlAccent: 'text-violet-300',
      copyBtn: 'bg-violet-600 hover:bg-violet-700 text-white',
      openBtn: 'border-violet-200 bg-white hover:bg-violet-50 text-violet-800',
    },
    orange: {
      cardBorder: 'border-orange-200/90',
      headerStrip: 'bg-orange-50/70 border-b border-orange-100',
      badgeActive: 'bg-[#C2410C] text-white border-[#C2410C]',
      urlBox: 'bg-slate-900 border-slate-800',
      urlAccent: 'text-orange-300',
      copyBtn: 'bg-[#C2410C] hover:bg-[#9A3412] text-white',
      openBtn: 'border-orange-200 bg-white hover:bg-orange-50 text-[#9A3412]',
    },
    staff: {
      cardBorder: 'border-slate-300/90',
      headerStrip: 'bg-slate-100/70 border-b border-slate-200',
      badgeActive: 'bg-[#2A5875] text-white border-[#2A5875]',
      urlBox: 'bg-slate-900 border-slate-800',
      urlAccent: 'text-sky-300',
      copyBtn: 'bg-[#2A5875] hover:bg-[#1D3B50] text-white',
      openBtn: 'border-slate-200 bg-white hover:bg-slate-50 text-[#1D3B50]',
    },
    admin: {
      cardBorder: 'border-slate-300/90',
      headerStrip: 'bg-slate-100/70 border-b border-slate-200',
      badgeActive: 'bg-[#1F4A70] text-white border-[#1F4A70]',
      urlBox: 'bg-slate-900 border-slate-800',
      urlAccent: 'text-sky-300',
      copyBtn: 'bg-[#1F4A70] hover:bg-[#17324A] text-white',
      openBtn: 'border-slate-200 bg-white hover:bg-slate-50 text-[#17324A]',
    },
  };

  const ts = toneStyles[theme.tone];

  return (
    <div className={`bg-white rounded-2xl border ${ts.cardBorder} shadow-sm overflow-hidden`}>
      {/* Crisp High-Contrast Top Strip */}
      <div className={`px-4 sm:px-5 py-3.5 ${ts.headerStrip} flex flex-col sm:flex-row sm:items-center justify-between gap-2.5`}>
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span
              className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider inline-flex items-center gap-1 border ${
                liveSub ? ts.badgeActive : 'bg-amber-100 text-amber-900 border-amber-300'
              }`}
            >
              {type === 'STORE' ? <Store className="w-3 h-3" /> : <UserCheck className="w-3 h-3" />}
              <span>{type === 'STORE' ? 'Digital Showroom Link' : 'Public Captain Link'}</span>
            </span>
            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-700">
              <Lock className={`w-3 h-3 ${liveSub ? 'text-emerald-600' : 'text-amber-600'}`} />
              <span>{liveSub ? 'Encrypted & Public' : 'Paused (Plan Required)'}</span>
            </span>
          </div>
          <p className="text-xs text-slate-600 mt-1 leading-relaxed">
            {subtitle ||
              (type === 'STORE'
                ? 'Send one encrypted showroom link to WhatsApp or walk-in clients so they can browse your full inventory and pricing without sending photos one by one.'
                : 'Share one encrypted captain link so clients can view your rates and hire you directly.')}
          </p>
        </div>

        <a
          href={publicPath}
          target="_blank"
          rel="noopener noreferrer"
          className={`h-8 px-3 rounded-xl border text-[11px] font-extrabold inline-flex items-center gap-1.5 self-start sm:self-center shrink-0 whitespace-nowrap transition shadow-xs ${ts.openBtn}`}
        >
          <span>Open Showroom</span>
          <ExternalLink className="w-3 h-3" />
        </a>
      </div>

      {/* Body: Encrypted Public URL Bar + High-Contrast Actions */}
      <div className="p-4 sm:px-5 sm:py-4 space-y-3 bg-white">
        <div className={`p-2.5 rounded-xl ${ts.urlBox} border flex flex-col sm:flex-row sm:items-center justify-between gap-2.5`}>
          <div className="min-w-0 flex items-center gap-2 px-1.5">
            <span className="px-2 py-0.5 rounded-md bg-white/10 text-white font-mono text-[10px] font-extrabold uppercase shrink-0 border border-white/15">
              URL
            </span>
            <span className={`font-mono text-xs sm:text-sm ${ts.urlAccent} font-bold truncate select-all`}>
              {`${displayHost}${publicPath}`}
            </span>
          </div>

          <div className="flex flex-wrap sm:flex-nowrap items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleCopy}
              className="flex-1 sm:flex-none h-9 px-3.5 rounded-xl bg-white text-slate-900 hover:bg-slate-100 text-xs font-extrabold flex items-center justify-center gap-1.5 transition cursor-pointer whitespace-nowrap shadow-xs"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                  <span className="text-emerald-700">Copied!</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-slate-700 shrink-0" />
                  <span>Copy Link</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleWhatsAppShare}
              className="flex-1 sm:flex-none h-9 px-3.5 rounded-xl bg-[#25D366] hover:bg-[#1EBE5D] text-white text-xs font-extrabold flex items-center justify-center gap-1.5 transition cursor-pointer whitespace-nowrap shadow-xs"
            >
              <WhatsAppIcon className="w-3.5 h-3.5 fill-white shrink-0" />
              <span>WhatsApp</span>
            </button>

            <button
              type="button"
              onClick={handleNativeShare}
              aria-label="Share showroom link"
              className="h-9 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 border border-slate-700 transition cursor-pointer whitespace-nowrap"
            >
              <Share2 className="w-3.5 h-3.5 shrink-0" />
              <span className="sm:hidden">Share</span>
            </button>
          </div>
        </div>

        {!liveSub && (
          <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
            <span className="text-amber-950 font-semibold">
              ⚠️ Activate a subscription package so visitors opening your showroom link can view your live inventory and contact you directly.
            </span>
            <Link
              href="/subscription"
              className="h-8 px-3.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-slate-950 font-extrabold text-[11px] inline-flex items-center justify-center whitespace-nowrap shrink-0 shadow-xs"
            >
              Activate Package
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
