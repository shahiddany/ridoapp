'use client';

import { useEffect, useState } from 'react';
import { DEFAULT_BRANDING, getSiteBranding, SiteBranding } from '@/data/branding';

/**
 * Reactive client hook that always returns the live business/portal brand name & branding config
 * stored in Neon DB (`system_settings.site_branding`). Whenever Super Admin updates the brand
 * name, primary brand color, or logos, every subscribed component updates live with zero code changes.
 */
export function useSiteBranding(): SiteBranding {
  const [branding, setBranding] = useState<SiteBranding>(DEFAULT_BRANDING);

  useEffect(() => {
    setBranding(getSiteBranding());
    const onUpdate = (e: Event) => {
      const detail = (e as CustomEvent<SiteBranding>)?.detail;
      setBranding(detail || getSiteBranding());
    };
    window.addEventListener('safarpk_branding_changed', onUpdate);
    return () => window.removeEventListener('safarpk_branding_changed', onUpdate);
  }, []);

  return branding;
}

export function useBrandName(): string {
  const branding = useSiteBranding();
  return branding.portalName?.trim() || DEFAULT_BRANDING.portalName;
}

