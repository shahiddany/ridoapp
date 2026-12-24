'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useCountry } from '@/app/context/CountryContext';
import { useSettings } from '@/app/context/SettingsContext';
import { useUiPreferences } from '@/app/context/UiPreferencesContext';
import { getSiteBranding, DEFAULT_BRANDING, SiteBranding } from '@/data/branding';
import { getActiveUser, RegisteredUser } from '@/data/userAuth';
import { RidoBrandLogo } from '@/components/RidoBrandLogo';
import {
  CmsPaymentBadge,
  CmsSocialHandle,
  PaymentBadgeCode,
  SocialPlatformCode,
} from '@/data/websiteCmsConfig';
import {
  SEO_CAR_BRANDS,
  SEO_MOBILITY_SOLUTIONS,
  SEO_PRIMARY_CITIES,
  slugifySeoSegment,
} from '@/data/seoConfig';

export function SocialPlatformIcon({
  platform,
  className = 'w-4 h-4 shrink-0',
}: {
  platform: SocialPlatformCode;
  className?: string;
}) {
  switch (platform) {
    case 'instagram':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" className={className}>
          <rect x="2.5" y="2.5" width="19" height="19" rx="5.5" />
          <circle cx="12" cy="12" r="4.2" />
          <circle cx="17.5" cy="6.5" r="1.15" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'facebook':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
          <path d="M13.5 21v-7.8h2.6l.4-3h-3V8.3c0-.9.3-1.5 1.6-1.5h1.6V4.1c-.3 0-1.3-.1-2.4-.1-2.4 0-4 1.4-4 4.1v2.1H7.7v3h2.6V21h3.2z" />
        </svg>
      );
    case 'tiktok':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
          <path d="M16.6 5.8A4.3 4.3 0 0 1 15.3 3h-3.1v12.2a2.6 2.6 0 1 1-1.9-2.5V9.5a5.7 5.7 0 1 0 5 5.7V9a7.4 7.4 0 0 0 4.3 1.4V7.3c-1.1 0-2.2-.5-3-1.5z" />
        </svg>
      );
    case 'youtube':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
          <path d="M21.6 7.2a2.7 2.7 0 0 0-1.9-1.9C18 4.8 12 4.8 12 4.8s-6 0-7.7.5a2.7 2.7 0 0 0-1.9 1.9C2 8.9 2 12 2 12s0 3.1.4 4.8a2.7 2.7 0 0 0 1.9 1.9c1.7.5 7.7.5 7.7.5s6 0 7.7-.5a2.7 2.7 0 0 0 1.9-1.9c.4-1.7.4-4.8.4-4.8s0-3.1-.4-4.8zM10 15.3V8.7l5.7 3.3-5.7 3.3z" />
        </svg>
      );
    case 'x':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
          <path d="M18.2 3h2.9l-6.4 7.3L22.2 21h-5.9l-4.6-6-5.3 6H3.5l6.8-7.8L3.1 3h6l4.2 5.5L18.2 3zm-1 16.2h1.6L8.4 4.7H6.7l10.5 14.5z" />
        </svg>
      );
    case 'linkedin':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
          <path d="M6.9 8.5H3.8V20h3.1V8.5zM5.3 3.6a1.8 1.8 0 1 0 0 3.6 1.8 1.8 0 0 0 0-3.6zM20.2 13.4c0-3.2-1.7-4.7-4-4.7-1.8 0-2.7 1-3.1 1.7V8.5H10V20h3.1v-6.1c0-1.6.3-3.1 2.2-3.1s1.9 1.8 1.9 3.2V20h3.1v-6.6z" />
        </svg>
      );
    case 'whatsapp':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
          <path d="M12 2a9.9 9.9 0 0 0-8.5 15l-1.3 4.8 5-1.3A9.9 9.9 0 1 0 12 2zm5.5 14c-.2.7-1.3 1.2-1.9 1.3-.5.1-1.1.2-3.5-.8-2.9-1.2-4.8-4.2-4.9-4.4-.2-.2-1.2-1.6-1.2-3s.7-2.1 1-2.4c.3-.3.6-.4.8-.4h.6c.2 0 .5 0 .7.6.3.6.9 2.2 1 2.4.1.2.1.4 0 .6l-.5.6c-.2.2-.3.4-.1.7.2.3.8 1.4 1.8 2.2 1.3 1.1 2.3 1.5 2.6 1.6.3.2.5.1.7-.1.2-.2.8-.9 1-1.2.2-.3.4-.2.7-.1.3.1 1.9.9 2.2 1 .3.2.5.3.6.4.1.2.1.9-.1 1.6z" />
        </svg>
      );
    case 'threads':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" className={className}>
          <path d="M16.5 12c0-2.6-1.8-4.3-4.4-4.3-2.5 0-4.3 1.8-4.3 4.3s1.8 4.3 4.4 4.3c2.1 0 3.7-1.1 4.1-2.6" />
          <path d="M16.5 12v1.6c0 1.4.9 2.3 2.1 2.3 1.4 0 2.4-1.3 2.4-3.9 0-5-3.8-9-9-9s-9 4-9 9 4 9 9 9c2.8 0 5.3-1.1 6.9-3" />
        </svg>
      );
    case 'telegram':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
          <path d="M21.4 4.3a1.1 1.1 0 0 0-1.1-.1L3.1 10.9c-.8.3-.8 1.4 0 1.7l4.3 1.5 1.7 5.2c.2.7 1.1.9 1.6.4l2.5-2.4 4.6 3.4c.6.4 1.5.1 1.7-.7l2.5-14.5c.1-.5-.1-1-.6-1.2zM9.2 13.7l8.5-5.3-6.8 6.6-.3 2.8-1.4-4.1z" />
        </svg>
      );
    case 'snapchat':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
          <path d="M12 2.8c-3.1 0-5.2 2.2-5.2 5.4v1.7c-.5.2-1.1.2-1.6.1-.5-.1-.9.2-.9.6 0 .5.6.9 1.4 1.2-.2 1.6-1.4 2.9-3.1 3.5-.4.1-.6.5-.4.9.3.6 1.3.9 2.5 1.1.2.5.4 1.2.9 1.3.5.1 1.2-.2 2.2-.2 1.1 0 2.1.8 4.2.8s3.1-.8 4.2-.8c1 0 1.7.3 2.2.2.5-.1.7-.8.9-1.3 1.2-.2 2.2-.5 2.5-1.1.2-.4 0-.8-.4-.9-1.7-.6-2.9-1.9-3.1-3.5.8-.3 1.4-.7 1.4-1.2 0-.4-.4-.7-.9-.6-.5.1-1.1.1-1.6-.1V8.2c0-3.2-2.1-5.4-5.2-5.4z" />
        </svg>
      );
    case 'pinterest':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
          <path d="M12 2.5a9.5 9.5 0 0 0-3.5 18.3c-.1-.8-.1-2 0-2.9l1.2-5.1s-.3-.6-.3-1.5c0-1.4.8-2.5 1.9-2.5.9 0 1.3.7 1.3 1.5 0 .9-.6 2.2-.9 3.5-.2 1 .5 1.9 1.5 1.9 1.8 0 3.2-1.9 3.2-4.6 0-2.4-1.7-4.1-4.2-4.1-2.9 0-4.5 2.1-4.5 4.3 0 .9.3 1.8.8 2.3.1.1.1.2.1.3l-.3 1.2c-.1.2-.2.3-.4.2-1.3-.6-2.1-2.5-2.1-4 0-3.2 2.4-6.2 6.8-6.2 3.6 0 6.4 2.6 6.4 6 0 3.6-2.2 6.4-5.4 6.4-1.1 0-2.1-.6-2.4-1.2l-.7 2.5c-.2.9-.9 2.1-1.3 2.8.9.3 1.9.4 2.8.4a9.5 9.5 0 0 0 0-19z" />
        </svg>
      );
    case 'reddit':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
          <path d="M22 12.1c0-1.2-1-2.2-2.2-2.2-.6 0-1.1.2-1.5.6-1.5-1.1-3.5-1.8-5.8-1.9l1-4.6 3.2.7c.1.9.8 1.6 1.7 1.6 1 0 1.8-.8 1.8-1.8s-.8-1.8-1.8-1.8c-.7 0-1.3.4-1.6 1l-3.6-.8c-.3-.1-.6.1-.7.4l-1.1 5.2c-2.3.1-4.4.8-5.9 1.9-.4-.4-.9-.6-1.5-.6-1.2 0-2.2 1-2.2 2.2 0 .9.5 1.7 1.3 2-.1.4-.1.8-.1 1.2 0 3.8 4.2 6.8 9.5 6.8s9.5-3 9.5-6.8c0-.4 0-.8-.1-1.2.8-.3 1.1-1.1 1.1-2zm-13.6 1.4c0-.8.6-1.4 1.4-1.4s1.4.6 1.4 1.4-.6 1.4-1.4 1.4-1.4-.6-1.4-1.4zm7.4 4.1c-1 .9-2.7 1-3.8 1s-2.8-.1-3.8-1c-.2-.2-.2-.6 0-.8.2-.2.6-.2.8 0 .6.6 1.9.8 3 .8s2.4-.2 3-.8c.2-.2.6-.2.8 0 .2.2.2.6 0 .8zm-.2-2.7c-.8 0-1.4-.6-1.4-1.4s.6-1.4 1.4-1.4 1.4.6 1.4 1.4-.6 1.4-1.4 1.4z" />
        </svg>
      );
    case 'discord':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
          <path d="M19.5 5.3A16 16 0 0 0 15.5 4l-.5 1a14.8 14.8 0 0 0-6 0L8.5 4a16 16 0 0 0-4 1.3C2 9.1 1.3 12.8 1.6 16.5A16.3 16.3 0 0 0 6.6 19l1-1.7c-.6-.2-1.1-.5-1.6-.8l.4-.3c3.2 1.5 6.8 1.5 10 0l.4.3c-.5.3-1 .6-1.6.8l1 1.7a16.3 16.3 0 0 0 5-2.5c.4-4.2-.7-7.9-2.7-11.2zM8.7 14.2c-1 0-1.8-.9-1.8-2s.8-2 1.8-2 1.8.9 1.8 2-.8 2-1.8 2zm6.6 0c-1 0-1.8-.9-1.8-2s.8-2 1.8-2 1.8.9 1.8 2-.8 2-1.8 2z" />
        </svg>
      );
    case 'playstore':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
          <path d="M4.2 2.8c-.4.3-.7.8-.7 1.5v15.4c0 .7.3 1.2.7 1.5l8.8-9.2-8.8-9.2zm10.1 10.5l-8.2 8.5 10.4-5.9-2.2-2.6zm3.6-3.1l-2.4-1.4-2.4 2.7 2.4 2.7 2.5-1.4c.8-.5.8-2.1-.1-2.6zM6.1 2.2l8.2 8.5 2.2-2.6L6.1 2.2z" />
        </svg>
      );
    case 'appstore':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
          <path d="M16.8 12.7c0-2.1 1.7-3.2 1.8-3.2-1-1.4-2.5-1.6-3-1.7-1.3-.1-2.5.8-3.2.8-.7 0-1.7-.8-2.8-.7-1.4 0-2.8.8-3.5 2.1-1.5 2.6-.4 6.5 1.1 8.6.7 1 1.6 2.2 2.7 2.1 1.1 0 1.5-.7 2.9-.7s1.7.7 2.9.7c1.2 0 1.9-1 2.6-2.1.8-1.2 1.2-2.4 1.2-2.5-.1 0-2.7-1-2.7-3.4zm-2.2-6.3c.6-.7 1-1.7.9-2.7-.9 0-1.9.6-2.5 1.3-.5.6-1 1.6-.9 2.6 1 .1 1.9-.5 2.5-1.2z" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" className={className}>
          <circle cx="12" cy="12" r="9" />
          <path d="M3.6 9h16.8M3.6 15h16.8M12 3a14.5 14.5 0 0 1 0 18M12 3a14.5 14.5 0 0 0 0 18" />
        </svg>
      );
  }
}

export function PaymentBadgePill({ item }: { item: CmsPaymentBadge }) {
  const accentMap: Record<PaymentBadgeCode, { dot: string; bg: string; text: string }> = {
    visa: { dot: '#1A1F71', bg: 'bg-white text-[#1A1F71]', text: 'VISA' },
    mastercard: { dot: '#EB001B', bg: 'bg-white text-[#191919]', text: 'Mastercard' },
    jazzcash: { dot: '#D71920', bg: 'bg-white/12 text-white border-white/20', text: 'JazzCash' },
    easypaisa: { dot: '#00A859', bg: 'bg-white/12 text-white border-white/20', text: 'easypaisa' },
    raast: { dot: '#16A34A', bg: 'bg-white/12 text-white border-white/20', text: 'Raast' },
    sadapay: { dot: '#FF6B4A', bg: 'bg-white/12 text-white border-white/20', text: 'SadaPay' },
    nayapay: { dot: '#F97316', bg: 'bg-white/12 text-white border-white/20', text: 'NayaPay' },
    bank_transfer: { dot: '#38BDF8', bg: 'bg-white/12 text-white border-white/20', text: 'Bank IBFT' },
    stripe: { dot: '#635BFF', bg: 'bg-white text-[#635BFF]', text: 'Stripe' },
    apple_pay: { dot: '#111827', bg: 'bg-white text-[#111827]', text: 'Apple Pay' },
    google_pay: { dot: '#4285F4', bg: 'bg-white text-[#111827]', text: 'G Pay' },
    paypak: { dot: '#0E7490', bg: 'bg-white/12 text-white border-white/20', text: 'PayPak' },
    unionpay: { dot: '#007B84', bg: 'bg-white/12 text-white border-white/20', text: 'UnionPay' },
    custom: { dot: '#10B981', bg: 'bg-white/12 text-white border-white/20', text: item.label },
  };
  const style = accentMap[item.code] || accentMap.custom;

  if (item.customIconUrl) {
    return (
      <span
        title={item.label}
        className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-lg bg-white/12 border border-white/15 text-xs font-bold text-white"
      >
        <img src={item.customIconUrl} alt={item.label} className="h-4 w-auto max-w-[56px] object-contain" />
        <span>{item.label}</span>
      </span>
    );
  }

  return (
    <span
      title={item.label}
      className={`keep-light inline-flex items-center gap-1.5 h-7 px-2.5 rounded-lg border border-white/15 text-[11px] font-heading font-extrabold tracking-tight ${style.bg}`}
    >
      {item.code === 'mastercard' ? (
        <span className="inline-flex items-center -space-x-1">
          <span className="w-2.5 h-2.5 rounded-full bg-[#EB001B]" />
          <span className="w-2.5 h-2.5 rounded-full bg-[#F79E1B] opacity-90" />
        </span>
      ) : (
        <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: style.dot }} />
      )}
      <span>{item.label || style.text}</span>
    </span>
  );
}

export function AppFooter() {
  const { country, ipCountry, detectedCity } = useCountry();
  const { websiteCms } = useSettings();
  const { t, lang } = useUiPreferences();
  const [branding, setBranding] = useState<SiteBranding>(DEFAULT_BRANDING);
  const [activeUser, setActiveUser] = useState<RegisteredUser | null>(null);

  useEffect(() => {
    setBranding(getSiteBranding());
    setActiveUser(getActiveUser());
    const onBrandUpdate = () => setBranding(getSiteBranding());
    const onAuthUpdate = () => setActiveUser(getActiveUser());
    window.addEventListener('rido_branding_updated', onBrandUpdate);
    window.addEventListener('safarpk_branding_changed', onBrandUpdate);
    window.addEventListener('safarpk_auth_state_changed', onAuthUpdate);
    return () => {
      window.removeEventListener('rido_branding_updated', onBrandUpdate);
      window.removeEventListener('safarpk_branding_changed', onBrandUpdate);
      window.removeEventListener('safarpk_auth_state_changed', onAuthUpdate);
    };
  }, []);

  const footerCfg = websiteCms.footer;
  if (!footerCfg.visibleOnDesktop && !footerCfg.showCompactOnMobile) {
    return null;
  }

  const rawBrandTitle = branding.portalName || 'GoRido';
  const brandTitle = /^(safar(pk)?|rido)$/i.test(rawBrandTitle.trim()) ? 'GoRido' : rawBrandTitle;
  const isStaffUser = activeUser?.role === 'SUPER_ADMIN' || activeUser?.role === 'AGENT';
  const footerCountryName = ipCountry?.name || country?.name || 'Pakistan';
  const footerLocationLabel =
    detectedCity && detectedCity.toLowerCase() !== footerCountryName.toLowerCase()
      ? `${detectedCity}, ${footerCountryName}`
      : footerCountryName;

  const interpolate = (template: string) =>
    String(template || '')
      .replace(/\{year\}/gi, String(new Date().getFullYear()))
      .replace(/\{brand\}/gi, brandTitle)
      .replace(/\{location\}/gi, footerLocationLabel)
      .replace(/\{country\}/gi, footerCountryName)
      .replace(/\bSafar\s*PK\b|\bSafarPK\b/gi, brandTitle)
      .replace(/(?<![A-Za-z])Rido(?![A-Za-z])/g, brandTitle)
      .replace(/\bPakistan\b/g, footerCountryName);

  const leadText = interpolate(lang === 'ur' ? footerCfg.taglineLeadUr : footerCfg.taglineLeadEn);
  const descText = interpolate(lang === 'ur' ? footerCfg.descriptionUr : footerCfg.descriptionEn);
  const visibleColumns = footerCfg.columns.filter((col) => col.visible);
  const visibleSocials: CmsSocialHandle[] = footerCfg.showSocialSection
    ? footerCfg.socialLinks.filter((s) => s.visible && Boolean(s.url && s.url.trim()))
    : [];
  const visiblePayments: CmsPaymentBadge[] = footerCfg.showPaymentIcons
    ? footerCfg.paymentMethods.filter((p) => p.visible)
    : [];

  const bottomLeft = interpolate(footerCfg.bottomLeftCopyright || '© {year} {brand} · {location}');
  const rawBottomRight = (footerCfg.bottomRightNote || '').trim();
  const bottomRight =
    /^direct\s+connector\s+model\s*:?$/i.test(rawBottomRight) ||
    /zero[\s-]*commission|0%\s*commission/i.test(rawBottomRight)
      ? ''
      : interpolate(rawBottomRight);

  const gridColsClass =
    visibleColumns.length >= 4
      ? 'md:grid-cols-[1.45fr_1fr_1fr_1fr_1fr]'
      : visibleColumns.length === 3
      ? 'md:grid-cols-[1.5fr_1fr_1fr_1fr]'
      : visibleColumns.length === 2
      ? 'md:grid-cols-[1.6fr_1fr_1fr]'
      : 'md:grid-cols-[1.6fr_1fr]';

  return (
    <footer
      className={`${
        footerCfg.visibleOnDesktop
          ? footerCfg.showCompactOnMobile
            ? 'block'
            : 'hidden md:block'
          : 'md:hidden'
      } bg-[var(--st2)] text-[#DDE3EF] font-sans pt-10 md:pt-12 pb-24 md:pb-10 mt-10 md:mt-14 border-t border-white/10`}
    >
      <div className="max-w-[1240px] mx-auto px-4 sm:px-6">
        {/* Desktop Full Columns + Brand Bio */}
        <div className={`hidden md:grid grid-cols-1 ${gridColsClass} gap-8 pb-9`}>
          {/* Column 1: Brand, Payment Safety Guidance & Social Handles */}
          <div className="space-y-4">
            <Link href="/" className="inline-block">
              <RidoBrandLogo variant="desktop" onDarkSurface />
            </Link>
            {(leadText || descText) && (
              <p className="text-sm leading-relaxed text-[#DDE3EF]/90 max-w-sm">
                {leadText ? <span className="font-semibold text-white">{leadText} </span> : null}
                {descText}
              </p>
            )}

            {/* Social Media Handles Strip */}
            {visibleSocials.length > 0 && (
              <div className="pt-1 space-y-2">
                <p className="text-[11px] uppercase tracking-wider font-bold text-[#DDE3EF]/70">
                  {t(footerCfg.socialHeadingEn || 'Follow us', footerCfg.socialHeadingUr || 'Follow karein')}
                </p>
                <div className="flex items-center flex-wrap gap-2">
                  {visibleSocials.map((soc) => (
                    <a
                      key={soc.id}
                      href={soc.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={soc.label}
                      title={soc.label}
                      className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 border border-white/12 text-white flex items-center justify-center transition hover:-translate-y-0.5"
                    >
                      {soc.customIconUrl ? (
                        <img src={soc.customIconUrl} alt={soc.label} className="w-4 h-4 object-contain" />
                      ) : (
                        <SocialPlatformIcon platform={soc.platform} />
                      )}
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Dynamic Shopify-Style Footer Menu Columns */}
          {visibleColumns.map((col, colIdx) => {
            const colTitle = col.useDynamicBrandTitle
              ? brandTitle
              : interpolate(t(col.titleEn, col.titleUr || col.titleEn));
            const colLinks = col.links.filter((l) => l.visible);
            const isLastCol = colIdx === visibleColumns.length - 1;

            return (
              <div key={col.id}>
                <h4 className="font-heading font-bold text-white text-base mb-3">{colTitle}</h4>
                <ul className="space-y-2 text-sm">
                  {colLinks.map((lnk) => {
                    const label = interpolate(t(lnk.labelEn, lnk.labelUr || lnk.labelEn));
                    if (lnk.isPwaInstallAction || lnk.href === '#install-app') {
                      return (
                        <li key={lnk.id}>
                          <button
                            type="button"
                            onClick={() => {
                              if (typeof window !== 'undefined') {
                                window.dispatchEvent(new Event('safarpk_trigger_pwa_install'));
                              }
                            }}
                            className="hover:text-white transition inline-block py-0.5 cursor-pointer text-left"
                          >
                            {label}
                          </button>
                        </li>
                      );
                    }
                    const isExternal = /^https?:\/\//i.test(lnk.href);
                    return (
                      <li key={lnk.id}>
                        {isExternal || lnk.openInNewTab ? (
                          <a
                            href={lnk.href}
                            target={lnk.openInNewTab || isExternal ? '_blank' : undefined}
                            rel={lnk.openInNewTab || isExternal ? 'noopener noreferrer' : undefined}
                            className="hover:text-white transition inline-block py-0.5"
                          >
                            {label}
                          </a>
                        ) : (
                          <Link href={lnk.href} className="hover:text-white transition inline-block py-0.5">
                            {label}
                          </Link>
                        )}
                      </li>
                    );
                  })}

                  {isLastCol && isStaffUser && (
                    <li className="pt-1">
                      <Link
                        href={activeUser?.role === 'SUPER_ADMIN' ? '/admin' : '/agent'}
                        className="text-xs px-2.5 py-1 rounded-lg bg-white/15 text-white hover:bg-white/25 transition font-semibold inline-block"
                      >
                        {activeUser?.role === 'SUPER_ADMIN' ? `${brandTitle} Console` : `${brandTitle} Desk`}
                      </Link>
                    </li>
                  )}
                </ul>
              </div>
            );
          })}
        </div>

        {/* Mobile Compact App-Style Footer Strip (Socials & Quick Policy Links) */}
        {footerCfg.showCompactOnMobile && (
          <div className="md:hidden space-y-4 pb-5">
            <div className="flex items-center justify-between gap-3">
              <Link href="/" className="inline-block">
                <RidoBrandLogo variant="mobile" onDarkSurface />
              </Link>
              {visibleSocials.length > 0 && (
                <div className="flex items-center gap-1.5 flex-wrap justify-end">
                  {visibleSocials.map((soc) => (
                    <a
                      key={soc.id}
                      href={soc.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={soc.label}
                      title={soc.label}
                      className="w-8 h-8 rounded-xl bg-white/10 border border-white/15 text-white flex items-center justify-center"
                    >
                      {soc.customIconUrl ? (
                        <img src={soc.customIconUrl} alt={soc.label} className="w-4 h-4 object-contain" />
                      ) : (
                        <SocialPlatformIcon platform={soc.platform} />
                      )}
                    </a>
                  ))}
                </div>
              )}
            </div>

            {leadText && (
              <p className="text-[11.5px] leading-relaxed text-[#DDE3EF]/85">
                {leadText}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[#DDE3EF]/85">
              <Link href="/help" className="hover:text-white font-medium">
                {t('Help centre', 'Help centre')}
              </Link>
              <Link href="/p/about-us" className="hover:text-white font-medium">
                {t('About', 'Taaruf')}
              </Link>
              <Link href="/legal?doc=terms" className="hover:text-white font-medium">
                {t('Terms', 'Shartein')}
              </Link>
              <Link href="/legal?doc=privacy" className="hover:text-white font-medium">
                {t('Privacy', 'Privacy')}
              </Link>
              <Link href="/report" className="hover:text-white font-medium">
                {t('Support', 'Support')}
              </Link>
            </div>
          </div>
        )}

        {/* Popular Services, Car Brands & Cities Crawl Strip (Internal Link Equity for Google & AI Search) */}
        <div className="hidden md:flex flex-col gap-2 py-4 border-t border-white/10 text-[11px] text-[#DDE3EF]/70">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-bold text-white/85">Popular Services:</span>
            {SEO_MOBILITY_SOLUTIONS.map((sol) => (
              <Link
                key={sol.slug}
                href={`/services/${sol.slug}`}
                className="hover:text-white transition"
              >
                {sol.shortLabel}
              </Link>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-bold text-white/85">Popular Car Brands:</span>
            {SEO_CAR_BRANDS.slice(0, 12).map((b) => (
              <Link
                key={b.slug}
                href={`/cars/brand/${b.slug}`}
                className="hover:text-white transition"
              >
                Rent {b.brand}
              </Link>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-bold text-white/85">Top Cities:</span>
            {SEO_PRIMARY_CITIES.slice(0, 15).map((city) => (
              <Link
                key={city}
                href={`/cars/city/${slugifySeoSegment(city)}`}
                className="hover:text-white transition"
              >
                Rent a Car in {city}
              </Link>
            ))}
          </div>
        </div>

        {/* Bottom Copyright Bar + Right-Side Payment Integration Icons (replaces removed zero-commission line) */}
        <div className="pt-5 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#DDE3EF]/75">
          <p>{bottomLeft}</p>
          <div className="flex items-center flex-wrap justify-center sm:justify-end gap-2">
            {visiblePayments.map((pm) => (
              <PaymentBadgePill key={pm.id} item={pm} />
            ))}
            {bottomRight ? <p>{bottomRight}</p> : null}
          </div>
        </div>
      </div>
    </footer>
  );
}
