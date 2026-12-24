'use client';

import React, { useState, useEffect } from 'react';
import { initOfflineDataCache } from '@/data/offlineCache';
import { RidoBrandLogo } from './RidoBrandLogo';

export function MobileSplashScreen() {
  const [showSplash, setShowSplash] = useState(false);
  const [isFading, setIsFading] = useState(false);

  useEffect(() => {
    initOfflineDataCache();

    if (typeof window !== 'undefined') {
      const isMobile = window.innerWidth < 768;
      // Only show splash screen when launched as an installed standalone PWA — never block mobile web browser LCP!
      const isStandalonePwa =
        (typeof window.matchMedia === 'function' &&
          window.matchMedia('(display-mode: standalone)').matches) ||
        (navigator as any).standalone === true;
      const alreadyShown = sessionStorage.getItem('safarpk_splash_shown');

      if (isMobile && isStandalonePwa && !alreadyShown) {
        setShowSplash(true);
        sessionStorage.setItem('safarpk_splash_shown', 'true');

        const fadeTimer = setTimeout(() => {
          setIsFading(true);
        }, 900);

        const hideTimer = setTimeout(() => {
          setShowSplash(false);
        }, 1250);

        return () => {
          clearTimeout(fadeTimer);
          clearTimeout(hideTimer);
        };
      }
    }
  }, []);

  if (!showSplash) return null;

  return (
    <div
      className={`fixed inset-0 z-[99999] bg-[#FFF7E8] dark:bg-[#0B1120] flex flex-col items-center justify-center gap-4 px-6 md:hidden transition-all duration-350 select-none ${
        isFading ? 'opacity-0 scale-105 pointer-events-none' : 'opacity-100 scale-100'
      }`}
    >
      <RidoBrandLogo variant="splash" imgClassName="h-40 w-40" />
    </div>
  );
}
