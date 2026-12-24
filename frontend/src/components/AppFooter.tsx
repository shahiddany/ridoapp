'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useCountry } from '@/app/context/CountryContext';
import { useUiPreferences } from '@/app/context/UiPreferencesContext';
import { getSiteBranding, DEFAULT_BRANDING, SiteBranding } from '@/data/branding';
import { DEFAULT_HELP_CENTER_CONFIG } from '@/data/helpCenterConfig';
import { getActiveUser, RegisteredUser } from '@/data/userAuth';
import { RidoBrandLogo } from '@/components/RidoBrandLogo';

export function AppFooter() {
  const { country, ipCountry, detectedCity } = useCountry();
  const { t } = useUiPreferences();
  const [branding, setBranding] = useState<SiteBranding>(DEFAULT_BRANDING);
  const [activeUser, setActiveUser] = useState<RegisteredUser | null>(null);
  const [footerCopy, setFooterCopy] = useState({
    description: DEFAULT_HELP_CENTER_CONFIG.footerDescription,
    modelTitle: DEFAULT_HELP_CENTER_CONFIG.footerModelTitle,
    modelText: DEFAULT_HELP_CENTER_CONFIG.footerModelText,
  });

  useEffect(() => {
    setBranding(getSiteBranding());
    setActiveUser(getActiveUser());
    const onBrandUpdate = () => setBranding(getSiteBranding());
    const onAuthUpdate = () => setActiveUser(getActiveUser());
    window.addEventListener('rido_branding_updated', onBrandUpdate);
    window.addEventListener('safarpk_branding_changed', onBrandUpdate);
    window.addEventListener('safarpk_auth_state_changed', onAuthUpdate);

    fetch('/api/settings', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.settings?.siteBranding) {
          const sb = { ...d.settings.siteBranding };
          if (!sb.portalName || /^(safar(pk)?|rido)$/i.test(String(sb.portalName).trim())) {
            sb.portalName = 'GoRido';
          }
          setBranding((prev) => ({ ...prev, ...sb }));
        }
        if (d?.settings?.helpCenterConfig) {
          const hc = d.settings.helpCenterConfig;
          setFooterCopy({
            description: hc.footerDescription || DEFAULT_HELP_CENTER_CONFIG.footerDescription,
            modelTitle: hc.footerModelTitle || DEFAULT_HELP_CENTER_CONFIG.footerModelTitle,
            modelText: hc.footerModelText || DEFAULT_HELP_CENTER_CONFIG.footerModelText,
          });
        }
      })
      .catch(() => {});

    return () => {
      window.removeEventListener('rido_branding_updated', onBrandUpdate);
      window.removeEventListener('safarpk_branding_changed', onBrandUpdate);
      window.removeEventListener('safarpk_auth_state_changed', onAuthUpdate);
    };
  }, []);

  const rawBrandTitle = branding.portalName || 'GoRido';
  const brandTitle = /^(safar(pk)?|rido)$/i.test(rawBrandTitle.trim()) ? 'GoRido' : rawBrandTitle;
  const isStaffUser = activeUser?.role === 'SUPER_ADMIN' || activeUser?.role === 'AGENT';
  const footerCountryName = ipCountry?.name || country?.name || 'Pakistan';
  const footerLocationLabel =
    detectedCity && detectedCity.toLowerCase() !== footerCountryName.toLowerCase()
      ? `${detectedCity}, ${footerCountryName}`
      : footerCountryName;
  const dynamicDescription = footerCopy.description
    .replace(/\bSafarPK\b|\bSafar\s*PK\b|\bRido\b/gi, brandTitle)
    .replace(/\bPakistan\b/g, footerCountryName);

  return (
    <footer className="hidden md:block bg-[var(--st2)] text-[#CFE9DF] font-sans pt-12 pb-10 mt-14 border-t border-white/10">
      <div className="max-w-[1240px] mx-auto px-6">
        <div className="grid grid-cols-1 md:grid-cols-[1.45fr_1fr_1fr_1fr_1fr] gap-8 pb-10">
          {/* Column 1: Brand & Direct Dealing Note */}
          <div className="space-y-3.5">
            <Link href="/" className="inline-block">
              <RidoBrandLogo variant="desktop" onDarkSurface />
            </Link>
            <p className="text-sm leading-relaxed text-[#CFE9DF]/90 max-w-sm">
              {t(
                'You deal with the owner directly and pay in hand.',
                'Aap malik se direct baat karte hain aur haath mein paise dete hain.'
              )}{' '}
              {dynamicDescription}
            </p>
          </div>

          {/* Column 2: Book */}
          <div>
            <h4 className="font-heading font-bold text-white text-base mb-3">
              {t('Book', 'Book')}
            </h4>
            <ul className="space-y-2 text-sm">
              <li>
                <Link href="/cars" className="hover:text-white transition inline-block py-0.5">
                  {t('Rent car', 'Rent car')}
                </Link>
              </li>
              <li>
                <Link href="/drivers" className="hover:text-white transition inline-block py-0.5">
                  {t('Hire a driver', 'Driver lein')}
                </Link>
              </li>
              <li>
                <Link href="/city-to-city" className="hover:text-white transition inline-block py-0.5">
                  {t('City to city', 'Sheher se sheher')}
                </Link>
              </li>
              <li>
                <Link href="/shuttles" className="hover:text-white transition inline-block py-0.5">
                  {t('Pick & drop', 'Pick & drop')}
                </Link>
              </li>
              <li>
                <Link href="/movers" className="hover:text-white transition inline-block py-0.5">
                  {t('Movers', 'Ghar shifting')}
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 3: Earn */}
          <div>
            <h4 className="font-heading font-bold text-white text-base mb-3">
              {t('Earn', 'Kamayein')}
            </h4>
            <ul className="space-y-2 text-sm">
              <li>
                <Link href="/lister" className="hover:text-white transition inline-block py-0.5">
                  {t('Post a car', 'Gaari lagayein')}
                </Link>
              </li>
              <li>
                <Link href="/driver" className="hover:text-white transition inline-block py-0.5">
                  {t('Driver portal', 'Driving')}
                </Link>
              </li>
              <li>
                <Link href="/intercity" className="hover:text-white transition inline-block py-0.5">
                  {t('City to city operator', 'City to city')}
                </Link>
              </li>
              <li>
                <Link href="/provider" className="hover:text-white transition inline-block py-0.5">
                  {t('Shuttle & Movers', 'Van aur Movers')}
                </Link>
              </li>
              <li>
                <Link href="/subscription" className="hover:text-white transition inline-block py-0.5">
                  {t('Plans and prices', 'Plans aur rates')}
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 4: Help */}
          <div>
            <h4 className="font-heading font-bold text-white text-base mb-3">
              {t('Help', 'Madad')}
            </h4>
            <ul className="space-y-2 text-sm">
              <li>
                <Link href="/help" className="hover:text-white transition inline-block py-0.5">
                  {t('Help centre', 'Help centre')}
                </Link>
              </li>
              <li>
                <Link href="/report" className="hover:text-white transition inline-block py-0.5">
                  {t('Report a problem', 'Masla batayein')}
                </Link>
              </li>
              <li>
                <Link href="/verify" className="hover:text-white transition inline-block py-0.5">
                  {t('ID Verification', 'Kaghzat tasdeeq')}
                </Link>
              </li>
              <li>
                <Link href="/leads" className="hover:text-white transition inline-block py-0.5">
                  {t('Leads & Analytics', 'Leads aur Views')}
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 5: Company & Legal */}
          <div>
            <h4 className="font-heading font-bold text-white text-base mb-3">{brandTitle}</h4>
            <ul className="space-y-2 text-sm">
              <li>
                <Link href="/legal" className="hover:text-white transition inline-block py-0.5">
                  {t('Terms', 'Shartein')}
                </Link>
              </li>
              <li>
                <Link href="/legal#privacy" className="hover:text-white transition inline-block py-0.5">
                  {t('Privacy', 'Privacy')}
                </Link>
              </li>
              <li>
                <Link href="/legal#safety" className="hover:text-white transition inline-block py-0.5">
                  {t('Safety', 'Hifazat')}
                </Link>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => {
                    if (typeof window !== 'undefined') {
                      window.dispatchEvent(new Event('safarpk_trigger_pwa_install'));
                    }
                  }}
                  className="hover:text-white transition inline-block py-0.5 cursor-pointer text-left"
                >
                  {t('Install the app', 'App install karein')}
                </button>
              </li>
              {isStaffUser && (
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
        </div>

        <div className="pt-6 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#CFE9DF]/75">
          <p>
            © {new Date().getFullYear()} {brandTitle} · {footerLocationLabel}
          </p>
          <p>{footerCopy.modelTitle}</p>
        </div>
      </div>
    </footer>
  );
}
