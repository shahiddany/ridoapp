export interface SiteBranding {
  portalName: string;
  primaryColorHex?: string; // Dynamic global brand accent color (default #0B6B4F)
  desktopLogoUrl: string; // Base64 data URL or external URL
  mobileLogoUrl: string;  // Base64 data URL or external URL
  splashLogoUrl: string;  // Base64 data URL or external URL for Mobile Splash Screen
  faviconUrl: string;     // Base64 data URL or external URL for Browser Favicon / App Icon
  updatedAt: string;
}

export const DEFAULT_BRANDING: SiteBranding = {
  portalName: 'Rido',
  primaryColorHex: '#0B6B4F',
  desktopLogoUrl: '',
  mobileLogoUrl: '',
  splashLogoUrl: '',
  faviconUrl: '',
  updatedAt: new Date().toISOString(),
};

const BRANDING_STORAGE_KEY = 'safarpk_site_branding';

export function getSiteBranding(): SiteBranding {
  if (typeof window === 'undefined') {
    return DEFAULT_BRANDING;
  }
  try {
    const raw = localStorage.getItem(BRANDING_STORAGE_KEY);
    if (!raw) return DEFAULT_BRANDING;
    const parsed = JSON.parse(raw);
    const cleanName =
      !parsed.portalName || /^safar(pk)?$/i.test(String(parsed.portalName).trim())
        ? DEFAULT_BRANDING.portalName
        : parsed.portalName;
    const cleanColor =
      typeof parsed.primaryColorHex === 'string' && /^#[0-9A-Fa-f]{6}$/.test(parsed.primaryColorHex.trim())
        ? parsed.primaryColorHex.trim()
        : DEFAULT_BRANDING.primaryColorHex;
    return {
      portalName: cleanName,
      primaryColorHex: cleanColor,
      desktopLogoUrl: parsed.desktopLogoUrl || '',
      mobileLogoUrl: parsed.mobileLogoUrl || '',
      splashLogoUrl: parsed.splashLogoUrl || '',
      faviconUrl: parsed.faviconUrl || '',
      updatedAt: parsed.updatedAt || new Date().toISOString(),
    };
  } catch {
    return DEFAULT_BRANDING;
  }
}

export function saveSiteBranding(branding: Partial<SiteBranding>): SiteBranding {
  if (typeof window === 'undefined') return DEFAULT_BRANDING;
  const current = getSiteBranding();
  const updated: SiteBranding = {
    ...current,
    ...branding,
    updatedAt: new Date().toISOString(),
  };
  try {
    localStorage.setItem(BRANDING_STORAGE_KEY, JSON.stringify(updated));
    window.dispatchEvent(new CustomEvent('safarpk_branding_changed', { detail: updated }));
  } catch (err) {
    console.error('Failed to save branding:', err);
  }
  return updated;
}

export function resetSiteBranding(): SiteBranding {
  if (typeof window !== 'undefined') {
    try {
      localStorage.removeItem(BRANDING_STORAGE_KEY);
      window.dispatchEvent(new CustomEvent('safarpk_branding_changed', { detail: DEFAULT_BRANDING }));
    } catch (err) {
      console.error('Failed to reset branding:', err);
    }
  }
  return DEFAULT_BRANDING;
}

/**
 * Returns the live business brand name (e.g. "Rido", or whatever Super Admin saves in Branding & Logos).
 * Safe to call anywhere on client or server.
 */
export function getBrandName(): string {
  return getSiteBranding().portalName || DEFAULT_BRANDING.portalName;
}
