'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import Clarity from '@microsoft/clarity';

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
    clarity?: (...args: unknown[]) => void;
  }
}

export function ClarityAnalyticsBoot({
  clarityId,
  ga4Id,
}: {
  clarityId?: string;
  ga4Id?: string;
}) {
  const pathname = usePathname();
  const initializedRef = useRef(false);

  useEffect(() => {
    if (!clarityId || initializedRef.current) return;
    initializedRef.current = true;
    try {
      Clarity.init(clarityId);
    } catch {
      // ignore client tracker blocker errors
    }
  }, [clarityId]);

  useEffect(() => {
    if (!pathname) return;
    if (clarityId && typeof window !== 'undefined' && typeof window.clarity === 'function') {
      try {
        Clarity.setTag('route', pathname);
      } catch {}
    }
    if (ga4Id && typeof window !== 'undefined' && typeof window.gtag === 'function') {
      try {
        window.gtag('config', ga4Id, {
          page_path: pathname,
        });
      } catch {}
    }
  }, [pathname, clarityId, ga4Id]);

  return null;
}

