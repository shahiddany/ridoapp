export interface SiteBranding {
  portalName: string;
  primaryColorHex?: string;       // Dynamic global brand accent color (default #0B6B4F)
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
  primaryColorHex: '#0B6B4F',
  desktopLogoUrl: '',
  desktopDarkLogoUrl: '',
  mobileLogoUrl: '',
  mobileDarkLogoUrl: '',
  splashLogoUrl: '',
  splashDarkLogoUrl: '',
  faviconUrl: '',
  updatedAt: '2026-01-01T00:00:00.000Z',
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
      !parsed.portalName || /^(safar(pk)?|rido)$/i.test(String(parsed.portalName).trim())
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
      desktopDarkLogoUrl: parsed.desktopDarkLogoUrl || '',
      mobileLogoUrl: parsed.mobileLogoUrl || '',
      mobileDarkLogoUrl: parsed.mobileDarkLogoUrl || '',
      splashLogoUrl: parsed.splashLogoUrl || '',
      splashDarkLogoUrl: parsed.splashDarkLogoUrl || '',
      faviconUrl: parsed.faviconUrl || '',
      updatedAt: parsed.updatedAt || DEFAULT_BRANDING.updatedAt,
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

export function getBrandName(): string {
  return getSiteBranding().portalName || DEFAULT_BRANDING.portalName;
}
