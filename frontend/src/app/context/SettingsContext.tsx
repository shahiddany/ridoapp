'use client';

import React, { createContext, useContext, ReactNode, useEffect, useState } from 'react';
import { saveSiteBranding, getSiteBranding } from '@/data/branding';

export type CardUploadPolicy = 'REQUIRED' | 'OPTIONAL' | 'HIDDEN';

export interface CountryVerificationRule {
  cardUploadPolicy: CardUploadPolicy; // REQUIRED, OPTIONAL, or HIDDEN
  requireNationalId: boolean;
  requireDrivingLicense: boolean;
  enabledCategories: {
    carRental: boolean;
    pickAndDrop: boolean;
    cityToCity: boolean;
    homeShifting: boolean;
    hireDriver: boolean;
  };
}

export interface PlatformSettings {
  globalCardUploadPolicy: CardUploadPolicy;
  countryRules: Record<string, CountryVerificationRule>;
  categorySwitches: {
    carRental: boolean;
    pickAndDrop: boolean;
    cityToCity: boolean;
    homeShifting: boolean;
    hireDriver: boolean;
  };
  announcement: {
    heading: string;
    message: string;
    badge: string;
    style: 'MARQUEE_TICKER' | 'BANNER_STRIP' | 'POPUP_MODAL';
    enabled: boolean;
    updatedAt?: string;
  };
}

const DEFAULT_SETTINGS: PlatformSettings = {
  globalCardUploadPolicy: 'REQUIRED',
  countryRules: {
    PK: {
      cardUploadPolicy: 'REQUIRED',
      requireNationalId: true,
      requireDrivingLicense: true,
      enabledCategories: {
        carRental: true,
        pickAndDrop: true,
        cityToCity: true,
        homeShifting: true,
        hireDriver: true,
      },
    },
    DE: {
      cardUploadPolicy: 'OPTIONAL',
      requireNationalId: true,
      requireDrivingLicense: true,
      enabledCategories: {
        carRental: true,
        pickAndDrop: true,
        cityToCity: true,
        homeShifting: false,
        hireDriver: true,
      },
    },
    AE: {
      cardUploadPolicy: 'REQUIRED',
      requireNationalId: true,
      requireDrivingLicense: true,
      enabledCategories: {
        carRental: true,
        pickAndDrop: true,
        cityToCity: true,
        homeShifting: true,
        hireDriver: true,
      },
    },
    GB: {
      cardUploadPolicy: 'REQUIRED',
      requireNationalId: true,
      requireDrivingLicense: true,
      enabledCategories: {
        carRental: true,
        pickAndDrop: true,
        cityToCity: true,
        homeShifting: true,
        hireDriver: true,
      },
    },
    US: {
      cardUploadPolicy: 'REQUIRED',
      requireNationalId: true,
      requireDrivingLicense: true,
      enabledCategories: {
        carRental: true,
        pickAndDrop: true,
        cityToCity: true,
        homeShifting: true,
        hireDriver: true,
      },
    },
    CA: {
      cardUploadPolicy: 'REQUIRED',
      requireNationalId: true,
      requireDrivingLicense: true,
      enabledCategories: {
        carRental: true,
        pickAndDrop: true,
        cityToCity: true,
        homeShifting: true,
        hireDriver: true,
      },
    },
  },
  categorySwitches: {
    carRental: true,
    pickAndDrop: true,
    cityToCity: true,
    homeShifting: true,
    hireDriver: true,
  },
  announcement: {
    heading: '🔥 GoRido Direct Transport Marketplace is Live',
    message: 'Direct connections with local fleet owners, private chauffeurs, commuter shuttles, and cargo movers. Connect directly with hosts.',
    badge: '⚡ FLASH ANNOUNCEMENT',
    style: 'MARQUEE_TICKER',
    enabled: false,
  },
};

interface SettingsContextValue {
  settings: PlatformSettings;
  getCardPolicy: (countryCode?: string) => CardUploadPolicy;
  setCardPolicy: (countryCode: string, policy: CardUploadPolicy) => void;
  isCategoryActive: (category: keyof PlatformSettings['categorySwitches'], countryCode?: string) => boolean;
  toggleCategory: (category: keyof PlatformSettings['categorySwitches']) => void;
  updateAnnouncement: (announcement: Partial<PlatformSettings['announcement']>) => void;
  getSetting: (key: string, countryCode?: string) => any;
}

const SettingsContext = createContext<SettingsContextValue>({
  settings: DEFAULT_SETTINGS,
  getCardPolicy: () => 'REQUIRED',
  setCardPolicy: () => {},
  isCategoryActive: () => true,
  toggleCategory: () => {},
  updateAnnouncement: () => {},
  getSetting: () => true,
});

export const SettingsProvider = ({ children }: { children: ReactNode }) => {
  const [settings, setSettingsState] = useState<PlatformSettings>(DEFAULT_SETTINGS);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/settings', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        const s = data?.settings;
        if (cancelled || !s) return;
        // Hydrate live branding (logos, portal name, favicon) from Neon DB
        if (s.siteBranding && typeof s.siteBranding === 'object') {
          saveSiteBranding(s.siteBranding);
        }
        setSettingsState((prev) => ({
          ...prev,
          globalCardUploadPolicy: s.countryRules?.GLOBAL?.cardUploadPolicy ?? prev.globalCardUploadPolicy,
          countryRules: s.countryRules ? { ...prev.countryRules, ...s.countryRules } : prev.countryRules,
          categorySwitches: s.moduleSwitches ? { ...prev.categorySwitches, ...s.moduleSwitches } : prev.categorySwitches,
          // Without a saved announcement in the database nothing is shown publicly.
          announcement: s.promoAnnouncement
            ? { ...prev.announcement, ...s.promoAnnouncement }
            : { ...prev.announcement, enabled: false },
        }));
      })
      .catch(() => {});

    const applyFaviconAndTitle = (brandingData: { portalName?: string; faviconUrl?: string; primaryColorHex?: string }) => {
      if (typeof document === 'undefined') return;
      const primaryColor =
        brandingData?.primaryColorHex && /^#[0-9A-Fa-f]{6}$/.test(brandingData.primaryColorHex.trim())
          ? brandingData.primaryColorHex.trim()
          : '#0B6B4F';
      document.documentElement.style.setProperty('--brand-primary', primaryColor);
      const fav = brandingData?.faviconUrl?.trim();
      if (fav) {
        let iconLink = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
        if (!iconLink) {
          iconLink = document.createElement('link');
          iconLink.rel = 'icon';
          document.head.appendChild(iconLink);
        }
        iconLink.href = fav;
        let appleLink = document.querySelector<HTMLLinkElement>('link[rel="apple-touch-icon"]');
        if (!appleLink) {
          appleLink = document.createElement('link');
          appleLink.rel = 'apple-touch-icon';
          document.head.appendChild(appleLink);
        }
        appleLink.href = fav;
      }
      if (brandingData?.portalName && document.title) {
        document.title = document.title.replace(/\bRido\b/g, brandingData.portalName);
      }
    };
    applyFaviconAndTitle(getSiteBranding());
    const onBrandChange = (e: any) => applyFaviconAndTitle(e?.detail || getSiteBranding());
    window.addEventListener('safarpk_branding_changed', onBrandChange);
    return () => {
      cancelled = true;
      window.removeEventListener('safarpk_branding_changed', onBrandChange);
    };
  }, []);

  const persistSettings = (newSettings: PlatformSettings, payload: Record<string, unknown>) => {
    setSettingsState(newSettings);
    fetch('/api/settings', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }).catch(() => {});
  };

  const saveSettings = (newSettings: PlatformSettings) => {
    persistSettings(newSettings, { countryRules: newSettings.countryRules });
  };


  const getCardPolicy = (countryCode?: string): CardUploadPolicy => {
    if (countryCode && settings.countryRules[countryCode.toUpperCase()]) {
      return settings.countryRules[countryCode.toUpperCase()].cardUploadPolicy;
    }
    return settings.globalCardUploadPolicy;
  };

  const setCardPolicy = (countryCode: string, policy: CardUploadPolicy) => {
    const code = countryCode.toUpperCase();
    const updated = { ...settings };
    if (!updated.countryRules[code]) {
      updated.countryRules[code] = {
        cardUploadPolicy: policy,
        requireNationalId: true,
        requireDrivingLicense: true,
        enabledCategories: { ...updated.categorySwitches },
      };
    } else {
      updated.countryRules[code] = {
        ...updated.countryRules[code],
        cardUploadPolicy: policy,
      };
    }
    saveSettings(updated);
  };

  const isCategoryActive = (category: keyof PlatformSettings['categorySwitches'], countryCode?: string): boolean => {
    // 1. Master global switch
    if (!settings.categorySwitches[category]) return false;
    // 2. Country-specific switch
    if (countryCode && settings.countryRules[countryCode.toUpperCase()]) {
      return settings.countryRules[countryCode.toUpperCase()].enabledCategories[category] ?? true;
    }
    return true;
  };

  const toggleCategory = (category: keyof PlatformSettings['categorySwitches']) => {
    const updated = {
      ...settings,
      categorySwitches: {
        ...settings.categorySwitches,
        [category]: !settings.categorySwitches[category],
      },
    };
    persistSettings(updated, { moduleSwitches: updated.categorySwitches });
  };

  const updateAnnouncement = (patch: Partial<PlatformSettings['announcement']>) => {
    const updated = {
      ...settings,
      announcement: {
        ...settings.announcement,
        ...patch,
      },
    };
    persistSettings(updated, { promoAnnouncement: updated.announcement });
  };

  const getSetting = (key: string, countryCode?: string): any => {
    if (key === 'showCardUpload' || key === 'cardUploadPolicy') {
      const policy = getCardPolicy(countryCode);
      return policy !== 'HIDDEN';
    }
    if (key in settings.categorySwitches) {
      return isCategoryActive(key as keyof PlatformSettings['categorySwitches'], countryCode);
    }
    return true;
  };

  return (
    <SettingsContext.Provider
      value={{
        settings,
        getCardPolicy,
        setCardPolicy,
        isCategoryActive,
        toggleCategory,
        updateAnnouncement,
        getSetting,
      }}
    >
      {children}
    </SettingsContext.Provider>
  );
};

export const useSettings = () => {
  return useContext(SettingsContext);
};
