import { NextRequest, NextResponse } from 'next/server';
import { NO_STORE_HEADERS } from '@/lib/apiSecurity';
import { getClientIp } from '@/lib/rateLimit';
import { resolveAnyCountry, getCountryCitiesList } from '@/data/countries';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

interface CachedGeoResult {
  countryCode: string;
  countryName: string;
  city: string | null;
  matchedCity: string | null;
  region: string | null;
  expiresAt: number;
}

const geoCache = new Map<string, CachedGeoResult>();
const CACHE_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours per IP

const CITY_ALIAS_MAP: Record<string, string> = {
  'karachi': 'Karachi',
  'khi': 'Karachi',
  'lahore': 'Lahore',
  'lhr': 'Lahore',
  'islamabad': 'Islamabad',
  'isb': 'Islamabad',
  'rawalpindi': 'Rawalpindi',
  'pindi': 'Rawalpindi',
  'hyderabad': 'Hyderabad',
  'faisalabad': 'Faisalabad',
  'lyallpur': 'Faisalabad',
  'multan': 'Multan',
  'peshawar': 'Peshawar',
  'quetta': 'Quetta',
  'sialkot': 'Sialkot',
  'gujranwala': 'Gujranwala',
  'abbottabad': 'Abbottabad',
  'bahawalpur': 'Bahawalpur',
  'sukkur': 'Sukkur',
  'sargodha': 'Sargodha',
  'mardan': 'Mardan',
  'gujrat': 'Gujrat',
  'sahiwal': 'Sahiwal',
  'rahim yar khan': 'Rahim Yar Khan',
  'rahimyarkhan': 'Rahim Yar Khan',
  'jhelum': 'Jhelum',
  'murree': 'Murree',
  'gilgit': 'Gilgit',
  'skardu': 'Skardu',
  'muzaffarabad': 'Muzaffarabad',
  'mirpur': 'Mirpur',
};

function matchKnownCity(rawCity: string | null | undefined, countryCode: string): string | null {
  if (!rawCity || typeof rawCity !== 'string') return null;
  const cleaned = rawCity
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\b(city|district|division|cantonment|cantt|metropolitan)\b/gi, '')
    .trim();
  if (!cleaned) return null;

  const lower = cleaned.toLowerCase();
  if (countryCode === 'PK' && CITY_ALIAS_MAP[lower]) {
    return CITY_ALIAS_MAP[lower];
  }

  const cities = getCountryCitiesList(countryCode);
  const exact = cities.find((c) => c.toLowerCase() === lower);
  if (exact) return exact;

  const partial = cities.find(
    (c) => lower.includes(c.toLowerCase()) || (c.length >= 4 && c.toLowerCase().includes(lower))
  );
  return partial || cleaned;
}

function isPrivateOrLocalIp(ip: string): boolean {
  if (!ip) return true;
  const trimmed = ip.trim().toLowerCase();
  return (
    trimmed === '127.0.0.1' ||
    trimmed === '::1' ||
    trimmed === 'localhost' ||
    trimmed === 'unknown' ||
    trimmed.startsWith('10.') ||
    trimmed.startsWith('192.168.') ||
    trimmed.startsWith('172.16.') ||
    trimmed.startsWith('172.17.') ||
    trimmed.startsWith('172.18.') ||
    trimmed.startsWith('172.19.') ||
    trimmed.startsWith('172.2') ||
    trimmed.startsWith('172.30.') ||
    trimmed.startsWith('172.31.') ||
    trimmed.startsWith('fc00:') ||
    trimmed.startsWith('fe80:')
  );
}

async function fetchJsonWithTimeout(url: string, timeoutMs = 2200): Promise<any | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json', 'User-Agent': 'GoRido-GeoResolver/1.0' },
      cache: 'no-store',
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function GET(req: NextRequest) {
  try {
    // 1. Fast edge/CDN headers (Vercel / Cloudflare / Nginx GeoIP)
    const headerCountry = (
      req.headers.get('x-vercel-ip-country') ||
      req.headers.get('cf-ipcountry') ||
      req.headers.get('x-country-code') ||
      ''
    )
      .trim()
      .toUpperCase();

    const rawHeaderCity =
      req.headers.get('x-vercel-ip-city') ||
      req.headers.get('cf-ipcity') ||
      req.headers.get('x-city') ||
      '';
    const headerCity = rawHeaderCity ? decodeURIComponent(rawHeaderCity).trim() : '';

    if (headerCountry && headerCountry.length === 2 && headerCountry !== 'XX') {
      const countryInfo = resolveAnyCountry(headerCountry);
      const matchedCity = matchKnownCity(headerCity, countryInfo.code);
      return NextResponse.json(
        {
          success: true,
          source: 'edge-headers',
          countryCode: countryInfo.code,
          countryName: countryInfo.name,
          city: headerCity || null,
          matchedCity,
        },
        { headers: NO_STORE_HEADERS }
      );
    }

    // 2. Client IP inspection (Nginx X-Real-IP / X-Forwarded-For on Hostinger VPS)
    const clientIp = getClientIp(req);
    const cacheKey = isPrivateOrLocalIp(clientIp) ? '__SELF__' : clientIp;

    const cached = geoCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return NextResponse.json(
        {
          success: true,
          source: 'cache',
          countryCode: cached.countryCode,
          countryName: cached.countryName,
          city: cached.city,
          matchedCity: cached.matchedCity,
          region: cached.region,
        },
        { headers: NO_STORE_HEADERS }
      );
    }

    const ipSegment = cacheKey === '__SELF__' ? '' : encodeURIComponent(clientIp);

    // Provider A: ipwho.is (fast, free, returns country_code + country + city + region)
    let iso2 = '';
    let rawCity = '';
    let rawRegion = '';

    const who = await fetchJsonWithTimeout(`https://ipwho.is/${ipSegment}`, 2200);
    if (who && who.success !== false && typeof who.country_code === 'string' && who.country_code.length === 2) {
      iso2 = who.country_code.toUpperCase();
      rawCity = typeof who.city === 'string' ? who.city.trim() : '';
      rawRegion = typeof who.region === 'string' ? who.region.trim() : '';
    }

    // Provider B fallback: freeipapi.com
    if (!iso2) {
      const freeIp = await fetchJsonWithTimeout(
        ipSegment ? `https://freeipapi.com/api/json/${ipSegment}` : 'https://freeipapi.com/api/json',
        2200
      );
      if (freeIp && typeof freeIp.countryCode === 'string' && freeIp.countryCode.length === 2) {
        iso2 = freeIp.countryCode.toUpperCase();
        rawCity = typeof freeIp.cityName === 'string' ? freeIp.cityName.trim() : '';
        rawRegion = typeof freeIp.regionName === 'string' ? freeIp.regionName.trim() : '';
      }
    }

    // Provider C fallback: api.country.is (country-only fallback)
    if (!iso2) {
      const cIs = await fetchJsonWithTimeout(
        ipSegment ? `https://api.country.is/${ipSegment}` : 'https://api.country.is/',
        2000
      );
      const code = (cIs?.country?.iso2 || cIs?.country || '').toString().toUpperCase();
      if (code.length === 2) {
        iso2 = code;
      }
    }

    if (!iso2) {
      return NextResponse.json(
        {
          success: false,
          countryCode: null,
          countryName: null,
          city: null,
          matchedCity: null,
        },
        { headers: NO_STORE_HEADERS }
      );
    }

    const countryInfo = resolveAnyCountry(iso2);
    const matchedCity = matchKnownCity(rawCity, countryInfo.code);

    const record: CachedGeoResult = {
      countryCode: countryInfo.code,
      countryName: countryInfo.name,
      city: rawCity || null,
      matchedCity,
      region: rawRegion || null,
      expiresAt: Date.now() + CACHE_TTL_MS,
    };
    if (geoCache.size > 2000) {
      const firstKey = geoCache.keys().next().value;
      if (firstKey) geoCache.delete(firstKey);
    }
    geoCache.set(cacheKey, record);

    return NextResponse.json(
      {
        success: true,
        source: 'ip-lookup',
        countryCode: record.countryCode,
        countryName: record.countryName,
        city: record.city,
        matchedCity: record.matchedCity,
        region: record.region,
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch {
    return NextResponse.json(
      {
        success: false,
        countryCode: null,
        countryName: null,
        city: null,
        matchedCity: null,
      },
      { headers: NO_STORE_HEADERS }
    );
  }
}

