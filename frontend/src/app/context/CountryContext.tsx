'use client';

import React, { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import {
  COUNTRIES,
  CountryInfo,
  CurrencyInfo,
  SUPPORTED_CURRENCIES,
  resolveAnyCountry,
  formatPriceWithRate,
} from '@/data/countries';

export interface TerminologyInfo {
  isPakistan: boolean;
  driverLabel: string;
  driverPlural: string;
  driverSingle: string;
  captainLabel: string;
  verifiedLabel: string;
  verifiedBadge: string;
  movingBadge: string;
  movingTitle: string;
  helpersLabel: string;
  driverServiceTab: string;
  carRentalBadge: string;
}

export function getTerminology(countryCode?: string): TerminologyInfo {
  const isPakistan = !countryCode || countryCode === 'PK';
  return {
    isPakistan,
    driverLabel: isPakistan ? 'Driver & Captain' : 'Captain',
    driverPlural: isPakistan ? 'Drivers & Captains' : 'Chauffeurs',
    driverSingle: isPakistan ? 'Driver' : 'Captain',
    captainLabel: isPakistan ? 'Captain' : 'Captain',
    verifiedLabel: isPakistan ? 'Verified' : 'Vetted',
    verifiedBadge: isPakistan ? 'Verified Licences & ID' : 'Verified Licences & Background',
    movingBadge: isPakistan ? 'Trucks with Mazdoors' : 'Moving Trucks with Helpers',
    movingTitle: isPakistan ? 'Home & Office Cargo Shifting' : 'Home & Office Moving Logistics',
    helpersLabel: isPakistan ? 'Mazdoors & Helpers' : 'Professional Helpers',
    driverServiceTab: isPakistan ? 'Hire a driver' : 'Hire a captain',
    carRentalBadge: isPakistan ? 'Self-Drive & With Driver' : 'Self-Drive & Captain',
  };
}

interface CountryContextValue {
  country: CountryInfo;
  /** Visitor's actual IP-detected country (preserved even if browsing Pakistan fleet inbound) */
  ipCountry: CountryInfo | null;
  /** Visitor's actual IP-detected city matched to GoRido city list (e.g. "Lahore", "Karachi", "Dubai") */
  detectedCity: string | null;
  setDetectedCity: (city: string | null) => void;
  setCountry: (c: CountryInfo, syncCurrency?: boolean) => void;
  currency: CurrencyInfo;
  setCurrency: (c: CurrencyInfo | string) => void;
  loading: boolean;
  formatPrice: (amount: number | string) => string;
  isCustomCurrency: boolean;
  terms: TerminologyInfo;
}

const defaultCountry = COUNTRIES[0]; // Pakistan
const defaultCurrency = SUPPORTED_CURRENCIES[0]; // PKR

const CountryContext = createContext<CountryContextValue>({
  country: defaultCountry,
  ipCountry: null,
  detectedCity: null,
  setDetectedCity: () => {},
  setCountry: () => {},
  currency: defaultCurrency,
  setCurrency: () => {},
  loading: false,
  formatPrice: (amt) => formatPriceWithRate(amt, 'PKR'),
  isCustomCurrency: false,
  terms: getTerminology('PK'),
});

export const CountryProvider = ({ children }: { children: ReactNode }) => {
  const [country, setCountryState] = useState<CountryInfo>(defaultCountry);
  const [ipCountry, setIpCountry] = useState<CountryInfo | null>(null);
  const [detectedCity, setDetectedCityState] = useState<string | null>(null);
  const [currency, setCurrencyState] = useState<CurrencyInfo>(defaultCurrency);
  const [isCustomCurrency, setIsCustomCurrency] = useState(false);
  const [loading, setLoading] = useState(true);

  const setDetectedCity = (city: string | null) => {
    setDetectedCityState(city);
    if (typeof window !== 'undefined') {
      if (city) {
        localStorage.setItem('gorido_detected_city', city);
      } else {
        localStorage.removeItem('gorido_detected_city');
      }
      window.dispatchEvent(new CustomEvent('gorido_city_detected', { detail: city }));
    }
  };

  const setCountry = (newCountry: CountryInfo, syncCurrency: boolean = true) => {
    setCountryState(newCountry);
    if (typeof window !== 'undefined') {
      localStorage.setItem('safarpk_selected_country', JSON.stringify(newCountry));
      try {
        const url = new URL(window.location.href);
        if (newCountry.code !== 'PK') {
          url.searchParams.set('country', newCountry.code);
        } else {
          url.searchParams.delete('country');
        }
        // Preserve Next.js internal history.state to prevent client-side exception on back navigation
        const currentState = window.history.state;
        window.history.replaceState(currentState, '', url.pathname + url.search + url.hash);
      } catch {}
      window.dispatchEvent(new CustomEvent('safarpk_country_changed', { detail: newCountry }));
    }

    // Auto-sync currency unless the user specifically picked a custom currency
    if (syncCurrency && !isCustomCurrency) {
      const matchingCurr = SUPPORTED_CURRENCIES.find((c) => c.code === newCountry.currency);
      if (matchingCurr) {
        setCurrencyState(matchingCurr);
        if (typeof window !== 'undefined') {
          localStorage.setItem('safarpk_selected_currency', matchingCurr.code);
        }
      }
    }
  };

  const setCurrency = (newCurrencyOrCode: CurrencyInfo | string) => {
    const code = typeof newCurrencyOrCode === 'string' ? newCurrencyOrCode : newCurrencyOrCode.code;
    const resolved = SUPPORTED_CURRENCIES.find((c) => c.code === code) || SUPPORTED_CURRENCIES[0];
    setCurrencyState(resolved);
    setIsCustomCurrency(true);
    if (typeof window !== 'undefined') {
      localStorage.setItem('safarpk_selected_currency', resolved.code);
      localStorage.setItem('safarpk_custom_currency_locked', 'true');
      window.dispatchEvent(new CustomEvent('safarpk_currency_changed', { detail: resolved }));
    }
  };

  useEffect(() => {
    if (typeof window === 'undefined') return;

    // Load cached IP city / IP country immediately if available
    try {
      const cachedCity = localStorage.getItem('gorido_detected_city');
      if (cachedCity) setDetectedCityState(cachedCity);
      const cachedIpCountry = localStorage.getItem('gorido_ip_country');
      if (cachedIpCountry) {
        const parsedIpC = JSON.parse(cachedIpCountry);
        if (parsedIpC?.code) setIpCountry(resolveAnyCountry(parsedIpC.code));
      }
    } catch {}

    // Load custom currency lock preference
    const locked = localStorage.getItem('safarpk_custom_currency_locked') === 'true';
    setIsCustomCurrency(locked);

    const savedCurrCode = localStorage.getItem('safarpk_selected_currency');
    if (savedCurrCode) {
      const match = SUPPORTED_CURRENCIES.find((c) => c.code === savedCurrCode);
      if (match) setCurrencyState(match);
    }

    // 1. Check explicit URL query param ?country=DE / ?country=FR / ?country=PK
    const params = new URLSearchParams(window.location.search);
    const paramCountry = params.get('country');
    const hasExplicitCountryParam = Boolean(paramCountry);
    if (paramCountry) {
      const resolved = resolveAnyCountry(paramCountry);
      setCountry(resolved, !locked);
      setLoading(false);
    }

    // 2. Server-side + multi-provider IP Country & City Auto-Detection (/api/geo)
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 3200);

    fetch('/api/geo', { signal: controller.signal, cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        clearTimeout(timeoutId);
        const iso2 = String(data?.countryCode || '').trim().toUpperCase();
        if (iso2 && iso2.length === 2) {
          const resolved = resolveAnyCountry(iso2);
          setIpCountry(resolved);
          try {
            localStorage.setItem('gorido_ip_country', JSON.stringify(resolved));
          } catch {}

          const cityMatch =
            typeof data?.matchedCity === 'string' && data.matchedCity.trim()
              ? data.matchedCity.trim()
              : typeof data?.city === 'string' && data.city.trim()
                ? data.city.trim()
                : null;
          if (cityMatch) {
            setDetectedCity(cityMatch);
          }

          const browsingPkInbound = Boolean(localStorage.getItem('safarpk_return_to_country'));
          if (!hasExplicitCountryParam && !browsingPkInbound) {
            setCountry(resolved, !locked);
          }
          setLoading(false);
          return;
        }
        if (!hasExplicitCountryParam) detectFallback(locked);
      })
      .catch(() => {
        clearTimeout(timeoutId);
        if (!hasExplicitCountryParam) detectFallback(locked);
      });

    function detectFallback(isLocked: boolean) {
      // Secondary check: LocalStorage cached country
      try {
        const stored = localStorage.getItem('safarpk_selected_country');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (parsed?.code) {
            setCountry(resolveAnyCountry(parsed.code), !isLocked);
            setLoading(false);
            return;
          }
        }
      } catch {}

      // Tertiary check: Browser Timezone
      try {
        const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
        let detectedCode = 'PK';
        if (
          tz.includes('Berlin') ||
          tz.includes('Busingen') ||
          tz.includes('Europe/Paris') ||
          tz.includes('Europe/Rome') ||
          tz.includes('Europe/Madrid')
        ) {
          detectedCode = 'DE';
        } else if (tz.includes('London')) {
          detectedCode = 'GB';
        } else if (tz.includes('Dubai')) {
          detectedCode = 'AE';
        } else if (tz.includes('Riyadh')) {
          detectedCode = 'SA';
        } else if (tz.includes('Istanbul')) {
          detectedCode = 'TR';
        } else if (tz.includes('New_York') || tz.includes('Chicago') || tz.includes('Los_Angeles')) {
          detectedCode = 'US';
        } else if (tz.includes('Toronto') || tz.includes('Vancouver')) {
          detectedCode = 'CA';
        }
        const resolved = resolveAnyCountry(detectedCode);
        setCountry(resolved, !isLocked);
      } catch {
        setCountry(defaultCountry, !isLocked);
      } finally {
        setLoading(false);
      }
    }
  }, []);

  const formatPrice = (amountInPkr: number | string) => {
    return formatPriceWithRate(amountInPkr, currency.code);
  };

  const terms = getTerminology(country?.code);

  return (
    <CountryContext.Provider
      value={{
        country,
        ipCountry,
        detectedCity,
        setDetectedCity,
        setCountry,
        currency,
        setCurrency,
        loading,
        formatPrice,
        isCustomCurrency,
        terms,
      }}
    >
      {children}
    </CountryContext.Provider>
  );
};

export const useCountry = () => {
  return useContext(CountryContext);
};
