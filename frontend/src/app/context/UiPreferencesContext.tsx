'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { translateUi, UiLanguage } from '@/data/uiCopy';

export type UiTheme = 'light' | 'dark';
export type UiRoleDataAttr =
  | 'customer'
  | 'owner'
  | 'driver'
  | 'pickdrop'
  | 'movers'
  | 'intercity'
  | 'staff'
  | 'admin';

interface UiPreferencesContextValue {
  theme: UiTheme;
  isDark: boolean;
  setTheme: (theme: UiTheme) => void;
  toggleTheme: () => void;
  lang: UiLanguage;
  setLang: (lang: UiLanguage) => void;
  toggleLang: () => void;
  t: (enText: string, urOverride?: string) => string;
  roleSkin: UiRoleDataAttr;
  setRoleSkin: (role: UiRoleDataAttr) => void;
}

const THEME_STORAGE_KEY = 'rido_theme';
const LANG_STORAGE_KEY = 'rido_lang';

const UiPreferencesContext = createContext<UiPreferencesContextValue>({
  theme: 'light',
  isDark: false,
  setTheme: () => {},
  toggleTheme: () => {},
  lang: 'en',
  setLang: () => {},
  toggleLang: () => {},
  t: (en) => en,
  roleSkin: 'customer',
  setRoleSkin: () => {},
});

function applyThemeToDom(nextTheme: UiTheme) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const isDark = nextTheme === 'dark';
  root.classList.toggle('dark', isDark);
  root.dataset.theme = nextTheme;
  root.style.colorScheme = isDark ? 'dark' : 'light';
  const metaTheme = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.content = isDark ? '#0B1120' : '#14213D';
  }
}

export function resolveRoleSkinFromUser(user?: {
  role?: string | null;
  providerSubtype?: string | null;
  provider_subtype?: string | null;
  providerServices?: string[] | null;
} | null): UiRoleDataAttr {
  if (!user) return 'customer';
  const role = String(user.role || '').toUpperCase();
  if (role === 'SUPER_ADMIN') return 'admin';
  if (role === 'AGENT') return 'staff';
  if (role === 'LISTER') return 'owner';
  if (role === 'DRIVER') return 'driver';
  if (role === 'PROVIDER') {
    const sub = String(user.providerSubtype || user.provider_subtype || '').toUpperCase();
    const services = Array.isArray(user.providerServices)
      ? user.providerServices.map((s) => String(s || '').toUpperCase())
      : [];
    if (sub === 'CITY_TO_CITY' || services.includes('CITY_TO_CITY')) return 'intercity';
    if (sub === 'COMMERCIAL_CARGO' || services.includes('HOME_SHIFTING') || services.includes('COMMERCIAL_CARGO')) {
      return 'movers';
    }
    return 'pickdrop';
  }
  return 'customer';
}

export function UiPreferencesProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<UiTheme>('light');
  const [lang, setLangState] = useState<UiLanguage>('en');
  const [roleSkin, setRoleSkinState] = useState<UiRoleDataAttr>('customer');

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const storedTheme = localStorage.getItem(THEME_STORAGE_KEY);
      const initialTheme: UiTheme = storedTheme === 'dark' ? 'dark' : 'light';
      setThemeState(initialTheme);
      applyThemeToDom(initialTheme);

      const storedLang = localStorage.getItem(LANG_STORAGE_KEY);
      const initialLang: UiLanguage = storedLang === 'ur' ? 'ur' : 'en';
      setLangState(initialLang);
      document.documentElement.dataset.lang = initialLang;
    } catch {
      applyThemeToDom('light');
    }

    const onStorage = (e: StorageEvent) => {
      if (e.key === THEME_STORAGE_KEY && (e.newValue === 'dark' || e.newValue === 'light')) {
        setThemeState(e.newValue);
        applyThemeToDom(e.newValue);
      }
      if (e.key === LANG_STORAGE_KEY && (e.newValue === 'en' || e.newValue === 'ur')) {
        setLangState(e.newValue);
        document.documentElement.dataset.lang = e.newValue;
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const setTheme = useCallback((nextTheme: UiTheme) => {
    setThemeState(nextTheme);
    applyThemeToDom(nextTheme);
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(THEME_STORAGE_KEY, nextTheme);
        window.dispatchEvent(new CustomEvent('rido_theme_changed', { detail: nextTheme }));
      } catch {}
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => {
      const next: UiTheme = prev === 'dark' ? 'light' : 'dark';
      applyThemeToDom(next);
      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem(THEME_STORAGE_KEY, next);
          window.dispatchEvent(new CustomEvent('rido_theme_changed', { detail: next }));
        } catch {}
      }
      return next;
    });
  }, []);

  const setLang = useCallback((nextLang: UiLanguage) => {
    setLangState(nextLang);
    if (typeof window !== 'undefined') {
      document.documentElement.dataset.lang = nextLang;
      try {
        localStorage.setItem(LANG_STORAGE_KEY, nextLang);
        window.dispatchEvent(new CustomEvent('rido_lang_changed', { detail: nextLang }));
      } catch {}
    }
  }, []);

  const toggleLang = useCallback(() => {
    setLangState((prev) => {
      const next: UiLanguage = prev === 'en' ? 'ur' : 'en';
      if (typeof window !== 'undefined') {
        document.documentElement.dataset.lang = next;
        try {
          localStorage.setItem(LANG_STORAGE_KEY, next);
          window.dispatchEvent(new CustomEvent('rido_lang_changed', { detail: next }));
        } catch {}
      }
      return next;
    });
  }, []);

  const setRoleSkin = useCallback((nextRole: UiRoleDataAttr) => {
    setRoleSkinState(nextRole);
    if (typeof document !== 'undefined') {
      if (nextRole === 'customer' || nextRole === 'owner') {
        delete document.documentElement.dataset.role;
      } else {
        document.documentElement.dataset.role = nextRole;
      }
    }
  }, []);

  const t = useCallback(
    (enText: string, urOverride?: string) => translateUi(enText, lang, urOverride),
    [lang]
  );

  const value = useMemo<UiPreferencesContextValue>(
    () => ({
      theme,
      isDark: theme === 'dark',
      setTheme,
      toggleTheme,
      lang,
      setLang,
      toggleLang,
      t,
      roleSkin,
      setRoleSkin,
    }),
    [theme, setTheme, toggleTheme, lang, setLang, toggleLang, t, roleSkin, setRoleSkin]
  );

  return (
    <UiPreferencesContext.Provider value={value}>
      {children}
    </UiPreferencesContext.Provider>
  );
}

export function useUiPreferences() {
  return useContext(UiPreferencesContext);
}

