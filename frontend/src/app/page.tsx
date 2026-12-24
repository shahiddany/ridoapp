'use client';

import React from 'react';
import { AppHeader } from '@/components/AppHeader';
import { AppFooter } from '@/components/AppFooter';
import { MobileNavBar } from '@/components/MobileNavBar';
import { InternationalComingSoon } from '@/components/InternationalComingSoon';
import { resolveAnyCountry } from '@/data/countries';
import { useHomeMarketplace } from '@/hooks/useHomeMarketplace';
import { HomeDesktop } from '@/components/home/HomeDesktop';
import { HomeMobile } from '@/components/home/HomeMobile';
import { ConciergeBookingModal } from '@/components/home/parts/ConciergeBookingModal';

export default function HomePage() {
  const home = useHomeMarketplace();

  if (!home.isPakistan && home.country) {
    return (
      <div className="min-h-screen bg-[var(--bg)] text-[var(--ink)] flex flex-col">
        <AppHeader />
        <main className="flex-1">
          <InternationalComingSoon
            country={home.country}
            currency={home.currency}
            onBrowsePakistanInbound={() => {
              if (typeof window !== 'undefined') {
                localStorage.setItem('safarpk_return_to_country', home.country.code);
              }
              const pk = resolveAnyCountry('PK');
              if (pk) home.setCountry(pk);
            }}
          />
        </main>
        <AppFooter />
        <MobileNavBar />
      </div>
    );
  }

  return (
    <>
      {home.returnCountryInfo && (
        <div className="bg-[#14213D] text-white px-4 py-2 text-xs flex items-center justify-between gap-2">
          <span>
            Viewing live Pakistan fleet in your selected currency (
            {home.returnCountryInfo.flag} {home.returnCountryInfo.name})
          </span>
          <button
            type="button"
            onClick={() => {
              if (typeof window !== 'undefined') {
                localStorage.removeItem('safarpk_return_to_country');
              }
              home.setCountry(home.returnCountryInfo!, false);
            }}
            className="underline font-bold cursor-pointer"
          >
            Back to {home.returnCountryInfo.name}
          </button>
        </div>
      )}

      <div className="hidden md:block">
        <HomeDesktop home={home} />
      </div>

      <div className="md:hidden">
        <HomeMobile home={home} />
      </div>

      <ConciergeBookingModal
        preset={home.conciergePreset}
        defaultCustomerName={home.activeUser?.name || ''}
        defaultCustomerPhone={home.activeUser?.phone || ''}
        onClose={() =>
          home.setConciergePreset((prev) => ({ ...prev, open: false }))
        }
        onBrowseMatchingCars={() => {
          const desktopList = document.getElementById('list');
          if (desktopList && desktopList.offsetWidth > 0) {
            desktopList.scrollIntoView({ block: 'start', behavior: 'smooth' });
            return;
          }
          const scn = document.getElementById('scn');
          const mobList = document.getElementById('m-list');
          if (scn && mobList) {
            scn.scrollTo({
              top: Math.max(0, 392 + mobList.offsetTop - 104),
              behavior: 'smooth',
            });
          }
        }}
        onSubmitted={(msg) => {
          home.setCustomRequestDraft('');
          home.showToast(msg);
        }}
        t={home.t}
      />
    </>
  );
}
