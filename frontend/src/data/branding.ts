export interface SiteBranding {
  portalName: string;
  primaryColorHex?: string;       // Dynamic global brand accent color (default #14213D)
  desktopLogoUrl: string;         // Light theme Desktop Header logo
  desktopDarkLogoUrl?: string;    // Dark theme / Dark Hero Desktop Header logo
  mobileLogoUrl: string;          // Light theme Mobile Top Bar logo
  mobileDarkLogoUrl?: string;     // Dark theme / Dark Hero Mobile Top Bar logo
  splashLogoUrl: string;          // Light theme Mobile Splash Screen logo
  splashDarkLogoUrl?: string;     // Dark theme Mobile Splash Screen logo
  faviconUrl: string;             // Browser Favicon / App Icon
  updatedAt: string;
}

export const DEFAULT_BRANDING: SiteBranding = {
  portalName: 'GoRido',
  primaryColorHex: '#14213D',
  desktopLogoUrl: '/brand/desktop-logo-light.png',
  desktopDarkLogoUrl: '/brand/desktop-logo-dark.png',
  mobileLogoUrl: '/brand/mobile-logo-light.png',
  mobileDarkLogoUrl: '/brand/mobile-logo-dark.png',
  splashLogoUrl: '/brand/splash-icon-light.png',
  splashDarkLogoUrl: '/brand/splash-icon-dark.png',
  faviconUrl: '/icon-192.png',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

const BRANDING_STORAGE_KEY = 'safarpk_site_branding';

export function sanitizeIncomingBranding(raw: Partial<SiteBranding>): SiteBranding {
  const cleanName =
    !raw.portalName || /^(safar(pk)?|rido)$/i.test(String(raw.portalName).trim())
      ? DEFAULT_BRANDING.portalName
      : raw.portalName;
  const cleanColor =
    typeof raw.primaryColorHex === 'string' &&
    /^#[0-9A-Fa-f]{6}$/.test(raw.primaryColorHex.trim()) &&
    raw.primaryColorHex.trim().toUpperCase() !== '#0B' + '6B4F' // old green saved before the rebrand
      ? raw.primaryColorHex.trim()
      : DEFAULT_BRANDING.primaryColorHex;
  return {
    portalName: cleanName,
    primaryColorHex: cleanColor,
    desktopLogoUrl: raw.desktopLogoUrl || DEFAULT_BRANDING.desktopLogoUrl,
    desktopDarkLogoUrl: raw.desktopDarkLogoUrl || DEFAULT_BRANDING.desktopDarkLogoUrl,
    mobileLogoUrl: raw.mobileLogoUrl || DEFAULT_BRANDING.mobileLogoUrl,
    mobileDarkLogoUrl: raw.mobileDarkLogoUrl || DEFAULT_BRANDING.mobileDarkLogoUrl,
    splashLogoUrl: raw.splashLogoUrl || DEFAULT_BRANDING.splashLogoUrl,
    splashDarkLogoUrl: raw.splashDarkLogoUrl || DEFAULT_BRANDING.splashDarkLogoUrl,
    faviconUrl: raw.faviconUrl || DEFAULT_BRANDING.faviconUrl,
    updatedAt: raw.updatedAt || DEFAULT_BRANDING.updatedAt,
  };
}

export function getSiteBranding(): SiteBranding {
  if (typeof window === 'undefined') {
    return DEFAULT_BRANDING;
  }
  try {
    const raw = localStorage.getItem(BRANDING_STORAGE_KEY);
    if (!raw) return DEFAULT_BRANDING;
    const parsed = JSON.parse(raw);
    return sanitizeIncomingBranding(parsed);
  } catch {
    return DEFAULT_BRANDING;
  }
}

export function saveSiteBranding(branding: Partial<SiteBranding>): SiteBranding {
  if (typeof window === 'undefined') return DEFAULT_BRANDING;
  const current = getSiteBranding();
  const merged = sanitizeIncomingBranding({
    ...current,
    ...branding,
  });
  const updated: SiteBranding = {
    ...merged,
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

export function getBrandName(): string {
  return getSiteBranding().portalName || DEFAULT_BRANDING.portalName;
}
