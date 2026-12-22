'use client';

import React from 'react';
import Link from 'next/link';
import { BlueVerifiedBadge } from '@/components/BlueVerifiedBadge';
import { getRoleTheme, RoleThemeTone } from '@/lib/roleTheme';
import { Sparkles, ArrowRight, Rocket, ShieldCheck, Clock } from 'lucide-react';

interface FeaturedUpsellBannerProps {
  tone: RoleThemeTone;
  isSubscribed: boolean;
  isVerifiedPartner: boolean;
  featuredQuota: number;
  usedFeaturedCount?: number;
  weeklyBoostQuota?: number;
  subscriptionExpiresAt?: string | null;
  featuredExpiresAt?: string | null;
}

export function FeaturedUpsellBanner({
  tone,
  isSubscribed,
  isVerifiedPartner,
  featuredQuota,
  usedFeaturedCount = 0,
  weeklyBoostQuota = 0,
  subscriptionExpiresAt,
  featuredExpiresAt,
}: FeaturedUpsellBannerProps) {
  if (!isSubscribed) return null;

  const theme = getRoleTheme(tone);

  const subRemainingDays = (() => {
    if (!subscriptionExpiresAt) return null;
    const ms = new Date(subscriptionExpiresAt).getTime() - Date.now();
    if (!Number.isFinite(ms) || ms <= 0) return null;
    return Math.max(1, Math.ceil(ms / 86_400_000));
  })();

  const formattedSubEnd = subscriptionExpiresAt
    ? new Date(subscriptionExpiresAt).toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : null;

  const effectiveFeatExpiry = featuredExpiresAt || subscriptionExpiresAt || null;
  const formattedFeatEnd = effectiveFeatExpiry
    ? new Date(effectiveFeatExpiry).toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : null;

  const hasActiveFeatured = isVerifiedPartner && featuredQuota > 0;

  if (hasActiveFeatured) {
    return (
      <div className={`p-3.5 sm:p-4 rounded-2xl ${theme.softBg} border ${theme.softBorder} shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3`}>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <BlueVerifiedBadge verified={true} showText size={15} />
          <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full ${theme.badgePill} font-extrabold text-[11px]`}>
            ★ Featured Ads: {usedFeaturedCount}/{featuredQuota} Active
          </span>
          {weeklyBoostQuota > 0 && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-slate-200 text-slate-800 font-extrabold text-[11px]">
              🚀 {weeklyBoostQuota}x Weekly Boosts
            </span>
          )}
          {formattedFeatEnd && (
            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-600">
              <Clock className={`w-3.5 h-3.5 ${theme.btnText}`} />
              <span>Featured &amp; Verified active until {formattedFeatEnd}</span>
            </span>
          )}
        </div>
        <Link
          href="/subscription?mode=featured"
          className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl ${theme.btnBg} text-white font-extrabold text-xs transition shrink-0 shadow-2xs`}
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>+ Add More Featured Slots</span>
        </Link>
      </div>
    );
  }

  return (
    <div className={`p-4 sm:p-5 rounded-3xl ${theme.heroBgClass} bg-gradient-to-br ${theme.heroGradient} text-white border ${theme.navBorder} shadow-md relative overflow-hidden`}>
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-2.5 max-w-3xl">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black uppercase tracking-wider">
              ★ Featured Ads + Verified Trust Star
            </span>
            <BlueVerifiedBadge verified={true} showText size={14} />
            {subRemainingDays !== null && (
              <span className="text-[11px] font-bold text-amber-200">
                {subRemainingDays} {subRemainingDays === 1 ? 'day' : 'days'} left on your current pass
                {formattedSubEnd ? ` (till ${formattedSubEnd})` : ''}
              </span>
            )}
          </div>

          <h3 className="font-heading font-extrabold text-sm sm:text-base text-white leading-snug">
            Stand Out Above Regular Ads — Unlock the Blue Verified Badge &amp; Top-of-Search Spotlight
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-0.5 text-[11px] text-slate-200">
            <div className="p-2.5 rounded-xl bg-white/5 border border-white/10 flex items-start gap-2">
              <ShieldCheck className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
              <div>
                <strong className="text-white block">Blue Verified Badge</strong>
                <span className="text-slate-300">
                  Appears on your profile, showroom &amp; every public ad card to build instant customer trust.
                </span>
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-white/5 border border-white/10 flex items-start gap-2">
              <Sparkles className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <div>
                <strong className="text-white block">Top-of-Search Spotlight</strong>
                <span className="text-slate-300">
                  Pin your best ads to the top of Home &amp; Category results with a gold Featured card.
                </span>
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-white/5 border border-white/10 flex items-start gap-2">
              <Rocket className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <strong className="text-white block">Flexible 1-Week to 1-Month</strong>
                <span className="text-slate-300">
                  Buy standalone for 7, 15, or 30 days (active up to your pass expiry date) + weekly boosts.
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-col items-stretch sm:items-end gap-1.5 shrink-0">
          <Link
            href="/subscription?mode=featured"
            className="h-11 px-5 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-heading font-black text-xs sm:text-sm inline-flex items-center justify-center gap-2 shadow-md transition"
          >
            <span>Get Featured Ads &amp; Verified Badge</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
          <span className={`text-[10px] font-bold text-slate-400 sm:text-right`}>
            Starts from Rs. 700 / week · Your live pass stays active
          </span>
        </div>
      </div>
    </div>
  );
}

