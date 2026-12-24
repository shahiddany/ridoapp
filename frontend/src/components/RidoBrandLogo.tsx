'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { DEFAULT_BRANDING, getSiteBranding, SiteBranding } from '@/data/branding';
import { useUiPreferences } from '@/app/context/UiPreferencesContext';

interface RidoBrandLogoProps {
  /** Viewport sizing & fallback asset slot */
  variant?: 'desktop' | 'mobile' | 'splash';
  /** Optional size scale ('sm' | 'md' | 'lg') */
  size?: 'sm' | 'md' | 'lg';
  /** Optional link target if rendered standalone outside a <Link> */
  href?: string;
  /** Force light-on-dark surface mode (e.g. inside emerald hero, dark footer, or role sidebar) */
  onDarkSurface?: boolean;
  /** Optional subtitle below brand name */
  subtitle?: string;
  /** Custom height class for uploaded image */
  imgClassName?: string;
  className?: string;
}

export function RidoBrandLogo({
  variant = 'desktop',
  size,
  href,
  onDarkSurface = false,
  subtitle,
  imgClassName,
  className = '',
}: RidoBrandLogoProps) {
  const { isDark } = useUiPreferences();
  const [branding, setBranding] = useState<SiteBranding>(DEFAULT_BRANDING);

  useEffect(() => {
    setBranding(getSiteBranding());
    const handleChange = (e: Event) => {
      const detail = (e as CustomEvent<SiteBranding>).detail;
      setBranding(detail || getSiteBranding());
    };
    window.addEventListener('safarpk_branding_changed', handleChange);
    return () => window.removeEventListener('safarpk_branding_changed', handleChange);
  }, []);

  const useDarkAsset = isDark || onDarkSurface;
  const rawBrandName = branding.portalName || 'GoRido';
  const brandName = /^(safar(pk)?|rido)$/i.test(rawBrandName.trim()) ? 'GoRido' : rawBrandName;
  const accentHex = branding.primaryColorHex || '#14213D';

  let resolvedLogoUrl = '';
  if (variant === 'splash') {
    resolvedLogoUrl = useDarkAsset
      ? branding.splashDarkLogoUrl || branding.mobileDarkLogoUrl || branding.desktopDarkLogoUrl || branding.splashLogoUrl
      : branding.splashLogoUrl || branding.mobileLogoUrl || branding.desktopLogoUrl;
  } else if (variant === 'mobile') {
    resolvedLogoUrl = useDarkAsset
      ? branding.mobileDarkLogoUrl || branding.desktopDarkLogoUrl || branding.mobileLogoUrl || branding.desktopLogoUrl
      : branding.mobileLogoUrl || branding.desktopLogoUrl;
  } else {
    resolvedLogoUrl = useDarkAsset
      ? branding.desktopDarkLogoUrl || branding.mobileDarkLogoUrl || branding.desktopLogoUrl
      : branding.desktopLogoUrl;
  }

  if (resolvedLogoUrl) {
    const defaultSizeClass =
      variant === 'splash'
        ? 'max-h-20 w-auto max-w-[210px]'
        : size === 'sm' || variant === 'mobile'
        ? 'h-8 w-auto max-w-[140px]'
        : 'h-9 w-auto max-w-[175px]';
    const imgNode = imgClassName ? (
      <img
        src={resolvedLogoUrl}
        alt={brandName}
        className={`${imgClassName} object-contain`}
      />
    ) : (
      <span className={`inline-flex items-center gap-2 ${className}`}>
        <img
          src={resolvedLogoUrl}
          alt={brandName}
          className={`${defaultSizeClass} object-contain`}
        />
      </span>
    );
    return href ? <Link href={href}>{imgNode}</Link> : imgNode;
  }

  const badgeSize =
    variant === 'splash'
      ? 'w-20 h-20 rounded-[24px] text-3xl'
      : size === 'sm' || variant === 'mobile'
      ? 'w-8 h-8 rounded-[11px] text-[13.5px]'
      : 'w-10 h-10 rounded-[14px] text-[16px]';

  const textSize =
    variant === 'splash'
      ? 'text-3xl'
      : size === 'sm' || variant === 'mobile'
      ? 'text-[19px]'
      : 'text-[23px]';

  const isGoRidoName = /^go\s*rido$/i.test(brandName.trim());
  const badgeGlyph = isGoRidoName ? 'GR' : brandName.charAt(0).toUpperCase();

  const fallbackNode = (
    <span className={`inline-flex items-center gap-2 select-none ${className}`}>
      <span
        style={
          onDarkSurface
            ? { backgroundColor: '#FFFFFF', color: accentHex }
            : { backgroundColor: accentHex, color: '#FFFFFF' }
        }
        className={`${badgeSize} keep-light inline-flex items-center justify-center font-heading font-extrabold tracking-tighter leading-none shrink-0`}
      >
        {badgeGlyph}
      </span>
      <span className="inline-flex flex-col leading-none">
        {isGoRidoName ? (
          <span
            className={`font-heading font-extrabold tracking-tight ${textSize} ${
              onDarkSurface ? 'text-white' : 'text-[var(--ink)]'
            }`}
          >
            <span className={onDarkSurface ? 'text-[#FFB020]' : 'text-[var(--a)]'}>Go</span>
            <span>Rido</span>
          </span>
        ) : (
          <span
            className={`font-heading font-extrabold tracking-tight ${textSize} ${
              onDarkSurface ? 'text-white' : 'text-[var(--ink)]'
            }`}
          >
            {brandName}
          </span>
        )}
        {subtitle && (
          <span
            className={`text-[11px] font-semibold mt-0.5 tracking-wide ${
              onDarkSurface ? 'text-white/75' : 'text-[var(--mut)]'
            }`}
          >
            {subtitle}
          </span>
        )}
      </span>
    </span>
  );
  return href ? <Link href={href}>{fallbackNode}</Link> : fallbackNode;
}
