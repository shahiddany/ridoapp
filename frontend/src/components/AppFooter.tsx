'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ShieldCheck, PhoneCall, MessageSquare, ExternalLink } from 'lucide-react';
import { useCountry } from '@/app/context/CountryContext';
import { getSiteBranding, DEFAULT_BRANDING, SiteBranding } from '@/data/branding';
import { DEFAULT_HELP_CENTER_CONFIG } from '@/data/helpCenterConfig';
import { getActiveUser, RegisteredUser } from '@/data/userAuth';

export function AppFooter() {
  const { country } = useCountry();
  const isPakistan = !country || country.code === 'PK';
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
          setBranding((prev) => ({ ...prev, ...d.settings.siteBranding }));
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

  const brandTitle = branding.portalName || 'Rido';
  const brandInitial = brandTitle.charAt(0).toUpperCase() || 'R';
  const isStaffUser = activeUser?.role === 'SUPER_ADMIN' || activeUser?.role === 'AGENT';
  const dynamicDescription = footerCopy.description.replace(/\bRido\b/g, brandTitle);

  return (
    <footer className="hidden md:block bg-white border-t border-[#EEF0F2] text-[#475467] font-sans pt-8 md:pt-12 pb-24 md:pb-12">
      <div className="max-w-[1240px] mx-auto px-4 sm:px-8">
        {/* MOBILE FOOTER: Sleek, compact 2-column quick links instead of 800px stack */}
        <div className="md:hidden flex flex-col gap-6 mb-8">
          <div className="space-y-2">
            <Link href="/" className="flex items-center gap-2">
              {branding.mobileLogoUrl || branding.desktopLogoUrl ? (
                <img
                  src={branding.mobileLogoUrl || branding.desktopLogoUrl || ''}
                  alt={brandTitle}
                  className="h-8 w-auto object-contain rounded-lg"
                />
              ) : (
                <span className="w-8 h-8 rounded-lg bg-[#0B6B4F] text-white flex items-center justify-center font-extrabold text-base">
                  {brandInitial}
                </span>
              )}
              <span className="font-heading font-extrabold text-xl tracking-tight text-[#101828]">
                {brandTitle}
              </span>
            </Link>
            <p className="text-xs text-[#667085] leading-relaxed">
              Direct marketplace connecting vehicle hosts, verified drivers, and transport operators across {country?.name || 'Pakistan'}. Zero middleman fees.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4 text-xs">
            <div className="space-y-2">
              <h4 className="font-extrabold text-[#101828] uppercase text-[11px] tracking-wider">
                Services
              </h4>
              <ul className="space-y-1.5 text-slate-600">
                <li><Link href="/" className="hover:text-[#0B6B4F]">Rent a car</Link></li>
                <li><Link href="/drivers" className="hover:text-[#0B6B4F]">{isPakistan ? 'Hire a driver' : 'Hire captain'}</Link></li>
                <li><Link href="/city-to-city" className="hover:text-[#0B6B4F]">City to city</Link></li>
                <li><Link href="/shuttles" className="hover:text-[#0B6B4F]">Pick & drop</Link></li>
                <li><Link href="/movers" className="hover:text-[#0B6B4F]">{isPakistan ? 'Home shifting' : 'Cargo movers'}</Link></li>
              </ul>
            </div>

            <div className="space-y-2">
              <h4 className="font-extrabold text-[#101828] uppercase text-[11px] tracking-wider">
                Partners & Help
              </h4>
              <ul className="space-y-1.5 text-slate-600">
                <li><Link href="/post-ad" className="text-[#0B6B4F] font-bold">+ List Vehicle</Link></li>
                <li><Link href="/lister" className="hover:text-[#0B6B4F]">Partner Portal</Link></li>
                <li><Link href="/help" className="hover:text-[#0B6B4F]">Help & FAQ</Link></li>
                <li><Link href="/legal" className="hover:text-[#0B6B4F]">Terms & Privacy</Link></li>
                <li><Link href="/verify" className="hover:text-[#0B6B4F]">Verification</Link></li>
              </ul>
            </div>
          </div>
        </div>

        {/* DESKTOP FOOTER: Full 4 Columns */}
        <div className="hidden md:grid grid-cols-1 md:grid-cols-4 gap-8 mb-12">
          {/* Col 1: Brand & Model */}
          <div className="space-y-4">
            <Link href="/" className="flex items-center gap-2.5">
              {branding.desktopLogoUrl ? (
                <img
                  src={branding.desktopLogoUrl}
                  alt={brandTitle}
                  className="h-9 w-auto object-contain rounded-[10px]"
                />
              ) : (
                <span className="w-9 h-9 rounded-[10px] bg-[#0B6B4F] text-white flex items-center justify-center font-extrabold text-lg">
                  {brandInitial}
                </span>
              )}
              <span className="font-heading font-extrabold text-[22px] tracking-tight text-[#101828]">
                {brandTitle}
              </span>
            </Link>
            <p className="text-sm leading-relaxed text-[#475467]">
              {dynamicDescription}
            </p>
            <div className="p-3 bg-[#F7F8FA] rounded-xl border border-[#EEF0F2] text-xs text-[#344054] leading-relaxed">
              <strong className="text-[#101828] block mb-0.5">{footerCopy.modelTitle}</strong>
              {footerCopy.modelText}
            </div>
          </div>

          {/* Col 2: Services */}
          <div>
            <h4 className="text-sm font-bold text-[#101828] uppercase tracking-wider mb-4">
              Marketplace Services
            </h4>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link href="/" className="hover:text-[#0B6B4F] transition">
                  Rent a car {isPakistan ? '(Self-drive & Driver)' : '(Self-drive & Captain)'}
                </Link>
              </li>
              <li>
                <Link href="/drivers" className="hover:text-[#0B6B4F] transition">
                  {isPakistan ? 'Hire a verified driver' : 'Hire a captain'}
                </Link>
              </li>
              <li>
                <Link href="/city-to-city" className="hover:text-[#0B6B4F] transition">
                  City to city private rides
                </Link>
              </li>
              <li>
                <Link href="/shuttles" className="hover:text-[#0B6B4F] transition">
                  Pick & drop commuter shuttles
                </Link>
              </li>
              <li>
                <Link href="/movers" className="hover:text-[#0B6B4F] transition">
                  {isPakistan ? 'Home shifting & cargo trucks' : 'Moving & cargo trucks'}
                </Link>
              </li>
              <li>
                <Link href="/post-ad" className="text-[#0B6B4F] font-semibold hover:underline">
                  + List your vehicle / fleet
                </Link>
              </li>
            </ul>
          </div>

          {/* Col 3: Lister & Driver Portals */}
          <div>
            <h4 className="text-sm font-bold text-[#101828] uppercase tracking-wider mb-4">
              Partner Portals
            </h4>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link href="/lister" className="hover:text-[#0B6B4F] transition">
                  Fleet Owner Dashboard
                </Link>
              </li>
              <li>
                <Link href="/driver" className="hover:text-[#0B6B4F] transition">
                  {isPakistan ? 'Driver & Captain Dashboard' : 'Driver / Captain Dashboard'}
                </Link>
              </li>
              <li>
                <Link href="/intercity" className="hover:text-[#0B6B4F] transition">
                  Intercity Highway Operator
                </Link>
              </li>
              <li>
                <Link href="/provider" className="hover:text-[#0B6B4F] transition">
                  Shuttle & Movers Operations
                </Link>
              </li>
              <li>
                <Link href="/subscription" className="hover:text-[#0B6B4F] transition">
                  Subscription Plans & Promos
                </Link>
              </li>
              <li>
                <Link href="/verify" className="hover:text-[#0B6B4F] transition">
                  ID & Business Verification
                </Link>
              </li>
              <li>
                <Link href="/leads" className="hover:text-[#0B6B4F] transition">
                  Leads & Ad Performance
                </Link>
              </li>
            </ul>
          </div>

          {/* Col 4: Trust & Help */}
          <div>
            <h4 className="text-sm font-bold text-[#101828] uppercase tracking-wider mb-4">
              Trust & Support
            </h4>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link href="/help" className="hover:text-[#0B6B4F] transition">
                  Help Centre & FAQ
                </Link>
              </li>
              <li>
                <Link href="/report" className="hover:text-[#0B6B4F] transition">
                  Report a Problem / Ticket
                </Link>
              </li>
              <li>
                <Link href="/legal" className="hover:text-[#0B6B4F] transition">
                  Terms of Service
                </Link>
              </li>
              <li>
                <Link href="/legal#privacy" className="hover:text-[#0B6B4F] transition">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link href="/legal#safety" className="hover:text-[#0B6B4F] transition">
                  Safety & Fraud Protection
                </Link>
              </li>
              {isStaffUser && (
                <li className="pt-2">
                  <Link
                    href={activeUser?.role === 'SUPER_ADMIN' ? '/admin' : '/agent'}
                    className="text-xs px-2.5 py-1 rounded-md bg-slate-100 text-slate-700 hover:bg-slate-200 transition font-mono font-medium inline-block"
                  >
                    {activeUser?.role === 'SUPER_ADMIN' ? `${brandTitle} Command Desk` : `${brandTitle} Operations Desk`}
                  </Link>
                </li>
              )}
            </ul>
          </div>
        </div>

        <div className="pt-8 border-t border-[#EEF0F2] flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#667085]">
          <p>© {new Date().getFullYear()} {brandTitle} Technologies (Pvt) Ltd. All rights reserved.</p>
          <div className="flex items-center gap-4">
            <span>Direct Marketplace</span>
            <span>•</span>
            <span>24h Lead Tracking</span>
            <span>•</span>
            <span>Direct WhatsApp Booking</span>
          </div>
        </div>
      </div>
    </footer>
  );
}

