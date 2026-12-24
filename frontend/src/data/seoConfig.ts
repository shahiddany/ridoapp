/**
 * GoRido Enterprise SEO, Analytics, Brand Entity & Programmatic Car/City Discovery Engine
 *
 * Designed so GoRido ranks #1 globally for "GoRido" / "Gorido" / "gorido.co" (with Google Sitelinks)
 * AND automatically builds organic search authority across:
 * 1. Brand & Sitelinks (`Organization` + `WebSite` with `SearchAction` + `SiteNavigationElement`)
 * 2. Every Live Car Brand, Make, Model, Year & City (`Toyota Corolla rent in Karachi`, `Honda Civic rent in Lahore`, etc.)
 * 3. Every Verified Partner Showroom (`AutoRental` / `LocalBusiness` JSON-LD)
 * 4. Every Chauffeur, City-to-City Route, Daily Pick & Drop Shuttle, and Home Mover Listing
 * 5. Multi-Region International Expansion (`PK` primary + global `x-default` & country landing structure)
 */

export interface SeoAnalyticsConfig {
  siteUrl: string;
  brandName: string;
  alternateBrandNames: string[];
  defaultTitle: string;
  titleTemplate: string;
  defaultDescription: string;
  defaultKeywords: string[];
  primaryCountry: string;
  targetCountries: string[];
  googleSiteVerification: string;
  bingSiteVerification: string;
  yandexVerification: string;
  ga4MeasurementId: string;
  gtmContainerId: string;
  clarityProjectId: string;
  metaPixelId: string;
  indexNowKey: string;
  indexNowAutoPing: boolean;
  allowSearchIndexing: boolean;
  socialProfiles: string[];
  updatedAt?: string;
}

export const DEFAULT_INDEXNOW_KEY = '8f4c2e91a7b34d60c5e81920f3a6b7d4';

export const DEFAULT_SEO_ANALYTICS_CONFIG: SeoAnalyticsConfig = {
  siteUrl: 'https://gorido.co',
  brandName: 'GoRido',
  alternateBrandNames: ['Go Rido', 'Gorido', 'gorido.co', 'GoRido Marketplace'],
  defaultTitle:
    'GoRido — Rent a Car, Hire Drivers, City-to-City Rides, Shuttles & Movers',
  titleTemplate: '%s | GoRido',
  defaultDescription:
    'GoRido (gorido.co) is the direct mobility & vehicle rental marketplace. Rent cars (self-drive or with driver), hire verified chauffeurs, book city-to-city rides, daily school & office pick-and-drop vans, and home shifting trucks directly from verified owners with zero commission.',
  defaultKeywords: [
    'GoRido',
    'Go Rido',
    'gorido.co',
    'rent a car Pakistan',
    'rent a car Karachi',
    'rent a car Lahore',
    'rent a car Islamabad',
    'car rental without driver',
    'car rental with driver',
    'hire a driver',
    'city to city rides',
    'pick and drop service',
    'home shifting movers',
    'Toyota Corolla for rent',
    'Honda Civic for rent',
    'Toyota Fortuner for rent',
    'Suzuki Alto for rent',
    'Kia Sportage for rent',
  ],
  primaryCountry: 'PK',
  targetCountries: ['PK', 'AE', 'SA', 'GB', 'US', 'CA', 'DE'],
  googleSiteVerification: '',
  bingSiteVerification: '',
  yandexVerification: '',
  ga4MeasurementId: '',
  gtmContainerId: '',
  clarityProjectId: '',
  metaPixelId: '',
  indexNowKey: DEFAULT_INDEXNOW_KEY,
  indexNowAutoPing: true,
  allowSearchIndexing: true,
  socialProfiles: [],
};

export interface PopularCarBrandSpec {
  slug: string;
  brand: string;
  popularModels: string[];
  headline: string;
}

export const SEO_CAR_BRANDS: PopularCarBrandSpec[] = [
  {
    slug: 'toyota',
    brand: 'Toyota',
    popularModels: ['Corolla', 'Yaris', 'Fortuner', 'Prado', 'Land Cruiser', 'HiAce', 'Hilux Revo', 'Camry', 'Raize'],
    headline: 'Rent Toyota Cars — Corolla, Yaris, Fortuner, Prado & HiAce',
  },
  {
    slug: 'honda',
    brand: 'Honda',
    popularModels: ['Civic', 'City', 'BR-V', 'HR-V', 'Vezel', 'Accord'],
    headline: 'Rent Honda Cars — Civic, City, BR-V, HR-V & Vezel',
  },
  {
    slug: 'suzuki',
    brand: 'Suzuki',
    popularModels: ['Alto', 'Cultus', 'Wagon R', 'Swift', 'Bolan', 'Every', 'APV'],
    headline: 'Rent Suzuki Cars — Alto, Cultus, Swift, Wagon R & Every',
  },
  {
    slug: 'kia',
    brand: 'Kia',
    popularModels: ['Sportage', 'Picanto', 'Stonic', 'Sorento', 'Grand Carnival'],
    headline: 'Rent Kia SUVs & Cars — Sportage, Sorento, Stonic & Carnival',
  },
  {
    slug: 'hyundai',
    brand: 'Hyundai',
    popularModels: ['Tucson', 'Elantra', 'Sonata', 'Santa Fe', 'Staria'],
    headline: 'Rent Hyundai Cars & SUVs — Tucson, Elantra, Sonata & Staria',
  },
  {
    slug: 'changan',
    brand: 'Changan',
    popularModels: ['Alsvin', 'Oshan X7', 'Karvaan'],
    headline: 'Rent Changan Cars — Alsvin, Oshan X7 & Karvaan Vans',
  },
  {
    slug: 'mg',
    brand: 'MG',
    popularModels: ['HS', 'ZS', 'MG 5'],
    headline: 'Rent MG SUVs — MG HS & MG ZS Direct from Owners',
  },
  {
    slug: 'haval',
    brand: 'Haval',
    popularModels: ['H6', 'Jolion'],
    headline: 'Rent Haval H6 & Jolion Hybrid SUVs',
  },
  {
    slug: 'byd',
    brand: 'BYD',
    popularModels: ['Atto 3', 'Seal'],
    headline: 'Rent BYD Electric & Hybrid Vehicles',
  },
  {
    slug: 'audi',
    brand: 'Audi',
    popularModels: ['A4', 'A6', 'Q7', 'e-tron'],
    headline: 'Rent Luxury Audi Sedans & SUVs for Protocol & Weddings',
  },
  {
    slug: 'mercedes-benz',
    brand: 'Mercedes-Benz',
    popularModels: ['C-Class', 'E-Class', 'S-Class'],
    headline: 'Rent Mercedes-Benz Executive Cars for Events & VIP Travel',
  },
  {
    slug: 'bmw',
    brand: 'BMW',
    popularModels: ['3 Series', '5 Series', '7 Series', 'X5'],
    headline: 'Rent BMW Luxury Cars & Executive Chauffeur Vehicles',
  },
];

export const SEO_PRIMARY_CITIES: string[] = [
  'Karachi',
  'Lahore',
  'Islamabad',
  'Rawalpindi',
  'Faisalabad',
  'Multan',
  'Peshawar',
  'Quetta',
  'Sialkot',
  'Gujranwala',
  'Hyderabad',
  'Abbottabad',
  'Murree',
  'Bahawalpur',
  'Sargodha',
  'Skardu',
  'Gilgit',
  'Gwadar',
];

function cleanIdToken(val: unknown, maxLen = 120): string {
  if (typeof val !== 'string') return '';
  return val.replace(/[<>"'\s]/g, '').trim().slice(0, maxLen);
}

function cleanText(val: unknown, fallback: string, maxLen = 300): string {
  if (typeof val !== 'string' || !val.trim()) return fallback;
  return val.replace(/[<>]/g, '').trim().slice(0, maxLen);
}

export function normalizeSeoAnalyticsConfig(raw: unknown): SeoAnalyticsConfig {
  const base = DEFAULT_SEO_ANALYTICS_CONFIG;
  if (!raw || typeof raw !== 'object') {
    return {
      ...base,
      siteUrl: (process.env.NEXT_PUBLIC_APP_URL || base.siteUrl).replace(/\/+$/, ''),
    };
  }

  const obj = raw as Record<string, unknown>;
  const rawSiteUrl = cleanText(
    obj.siteUrl,
    process.env.NEXT_PUBLIC_APP_URL || base.siteUrl,
    160
  ).replace(/\/+$/, '');
  const siteUrl = /^https?:\/\//i.test(rawSiteUrl) ? rawSiteUrl : base.siteUrl;

  const keywords = Array.isArray(obj.defaultKeywords)
    ? obj.defaultKeywords
        .map((k) => cleanText(k, '', 80))
        .filter(Boolean)
        .slice(0, 50)
    : base.defaultKeywords;

  const targetCountries = Array.isArray(obj.targetCountries)
    ? obj.targetCountries
        .map((c) => cleanIdToken(c, 5).toUpperCase())
        .filter((c) => /^[A-Z]{2}$/.test(c))
    : base.targetCountries;

  const socialProfiles = Array.isArray(obj.socialProfiles)
    ? obj.socialProfiles
        .map((u) => cleanText(u, '', 240))
        .filter((u) => /^https?:\/\//i.test(u))
        .slice(0, 15)
    : base.socialProfiles;

  const indexNowKeyRaw = cleanIdToken(obj.indexNowKey, 64);
  const indexNowKey = /^[a-zA-Z0-9-]{16,64}$/.test(indexNowKeyRaw)
    ? indexNowKeyRaw
    : base.indexNowKey;

  return {
    siteUrl,
    brandName: cleanText(obj.brandName, base.brandName, 60),
    alternateBrandNames: Array.isArray(obj.alternateBrandNames)
      ? obj.alternateBrandNames.map((n) => cleanText(n, '', 60)).filter(Boolean)
      : base.alternateBrandNames,
    defaultTitle: cleanText(obj.defaultTitle, base.defaultTitle, 140),
    titleTemplate: cleanText(obj.titleTemplate, base.titleTemplate, 80),
    defaultDescription: cleanText(obj.defaultDescription, base.defaultDescription, 320),
    defaultKeywords: keywords.length > 0 ? keywords : base.defaultKeywords,
    primaryCountry: /^[A-Z]{2}$/.test(cleanIdToken(obj.primaryCountry, 4).toUpperCase())
      ? cleanIdToken(obj.primaryCountry, 4).toUpperCase()
      : base.primaryCountry,
    targetCountries: targetCountries.length > 0 ? targetCountries : base.targetCountries,
    googleSiteVerification: cleanIdToken(
      obj.googleSiteVerification || process.env.GOOGLE_SITE_VERIFICATION,
      120
    ),
    bingSiteVerification: cleanIdToken(
      obj.bingSiteVerification || process.env.BING_SITE_VERIFICATION,
      120
    ),
    yandexVerification: cleanIdToken(obj.yandexVerification, 120),
    ga4MeasurementId: cleanIdToken(
      obj.ga4MeasurementId || process.env.NEXT_PUBLIC_GA4_ID,
      40
    ),
    gtmContainerId: cleanIdToken(
      obj.gtmContainerId || process.env.NEXT_PUBLIC_GTM_ID,
      40
    ),
    clarityProjectId: cleanIdToken(
      obj.clarityProjectId || process.env.NEXT_PUBLIC_CLARITY_ID,
      40
    ),
    metaPixelId: cleanIdToken(obj.metaPixelId, 40),
    indexNowKey,
    indexNowAutoPing:
      typeof obj.indexNowAutoPing === 'boolean' ? obj.indexNowAutoPing : true,
    allowSearchIndexing:
      typeof obj.allowSearchIndexing === 'boolean' ? obj.allowSearchIndexing : true,
    socialProfiles,
    updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt : undefined,
  };
}

export function slugifySeoSegment(value: string): string {
  return String(value || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Extracts vehicle make/brand, model, year, and SEO keyword variations from a listing row
 * so even if a partner only typed "Honda Civic RS 2023 White" in `title`, GoRido automatically
 * generates rich brand/model/city search keywords and Schema.org Vehicle attributes!
 */
export function extractVehicleSeoAttributes(listing: {
  title?: string | null;
  brand?: string | null;
  model?: string | null;
  model_year?: number | string | null;
  category?: string | null;
  city?: string | null;
  daily_rate_pkr?: number | string | null;
  with_driver?: boolean | null;
  service_scope?: string | null;
  transmission?: string | null;
  fuel_type?: string | null;
  seats?: number | string | null;
  description?: string | null;
  business_name?: string | null;
  owner_name?: string | null;
}) {
  const rawTitle = String(listing.title || '').trim();
  const city = String(listing.city || 'Pakistan').trim() || 'Pakistan';
  const year = Number(listing.model_year) || (rawTitle.match(/\b(199\d|20[0-2]\d)\b/)?.[1] ? Number(rawTitle.match(/\b(199\d|20[0-2]\d)\b/)?.[1]) : undefined);

  let detectedBrand = String(listing.brand || '').trim();
  if (!detectedBrand && rawTitle) {
    const foundSpec = SEO_CAR_BRANDS.find((b) =>
      new RegExp(`\\b${b.brand.replace('-', '[\\s-]?')}\\b`, 'i').test(rawTitle)
    );
    if (foundSpec) {
      detectedBrand = foundSpec.brand;
    }
  }

  let detectedModel = String(listing.model || '').trim();
  if (!detectedModel && detectedBrand) {
    const brandSpec = SEO_CAR_BRANDS.find(
      (b) => b.brand.toLowerCase() === detectedBrand.toLowerCase()
    );
    const matchedModel = brandSpec?.popularModels.find((m) =>
      new RegExp(`\\b${m}\\b`, 'i').test(rawTitle)
    );
    if (matchedModel) {
      detectedModel = matchedModel;
    }
  }

  const displayVehicleName =
    rawTitle ||
    [detectedBrand, detectedModel, year].filter(Boolean).join(' ') ||
    'Car for Rent';

  const scope = String(listing.service_scope || '').toUpperCase();
  const driverLabel =
    scope === 'BOTH'
      ? 'Self-Drive or With Driver'
      : scope === 'WITH_DRIVER' || listing.with_driver
      ? 'With Driver'
      : 'Self-Drive';

  const rateNum = Number(listing.daily_rate_pkr || 0);
  const priceSnippet = rateNum > 0 ? `Rs ${rateNum.toLocaleString('en-PK')}/day` : 'Direct Owner Rates';
  const hostName = String(listing.business_name || listing.owner_name || 'Verified Owner').trim();

  const seoTitle = `${displayVehicleName} for Rent in ${city} (${driverLabel}) — ${priceSnippet}`;
  const seoDescription = listing.description?.trim()
    ? `${displayVehicleName} available for rent in ${city} (${driverLabel}, ${priceSnippet}) by ${hostName} on GoRido. ${String(listing.description).trim().slice(0, 150)}`
    : `Rent ${displayVehicleName} in ${city} (${driverLabel}) starting at ${priceSnippet} from ${hostName} on GoRido. Direct booking with car owner, zero middleman commission.`;

  const keywords = Array.from(
    new Set(
      [
        `rent ${displayVehicleName} in ${city}`,
        `${displayVehicleName} for rent ${city}`,
        detectedBrand ? `rent ${detectedBrand} in ${city}` : '',
        detectedBrand && detectedModel
          ? `${detectedBrand} ${detectedModel} rent a car ${city}`
          : '',
        detectedBrand && detectedModel && year
          ? `${detectedBrand} ${detectedModel} ${year} for rent`
          : '',
        `rent a car ${city}`,
        `${driverLabel.toLowerCase()} car rental ${city}`,
        `${hostName} ${city}`,
        'GoRido',
        'GoRido car rental',
      ].filter(Boolean)
    )
  );

  return {
    displayVehicleName,
    brand: detectedBrand || undefined,
    model: detectedModel || undefined,
    year,
    city,
    driverLabel,
    rateNum,
    hostName,
    seoTitle,
    seoDescription,
    keywords,
  };
}

/**
 * Builds the global Organization + WebSite + Sitelinks Searchbox + Main Navigation JSON-LD graph
 * so searching "GoRido", "Go Rido", or "gorido.co" from anywhere in the world shows GoRido #1
 * with rich sitelinks (Rent a Car, Hire a Driver, City to City, Pick & Drop, Movers).
 */
export function buildGlobalGoRidoJsonLd(cfg: SeoAnalyticsConfig) {
  const baseUrl = cfg.siteUrl.replace(/\/+$/, '');
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': `${baseUrl}/#organization`,
        name: cfg.brandName,
        alternateName: cfg.alternateBrandNames,
        url: baseUrl,
        logo: {
          '@type': 'ImageObject',
          url: `${baseUrl}/icon-512.png`,
          width: 512,
          height: 512,
        },
        description: cfg.defaultDescription,
        email: 'support@gorido.co',
        areaServed: cfg.targetCountries.map((code) => ({
          '@type': 'Country',
          name: code,
        })),
        ...(cfg.socialProfiles.length > 0 ? { sameAs: cfg.socialProfiles } : {}),
      },
      {
        '@type': 'WebSite',
        '@id': `${baseUrl}/#website`,
        url: baseUrl,
        name: cfg.brandName,
        alternateName: cfg.alternateBrandNames,
        publisher: { '@id': `${baseUrl}/#organization` },
        inLanguage: ['en', 'ur'],
        potentialAction: [
          {
            '@type': 'SearchAction',
            target: {
              '@type': 'EntryPoint',
              urlTemplate: `${baseUrl}/cars?search={search_term_string}`,
            },
            'query-input': 'required name=search_term_string',
          },
        ],
      },
      {
        '@type': 'ItemList',
        '@id': `${baseUrl}/#sitelinks`,
        name: `${cfg.brandName} Core Mobility Services`,
        itemListElement: [
          {
            '@type': 'SiteNavigationElement',
            position: 1,
            name: 'Rent a Car (Self-Drive & With Driver)',
            description: 'Rent sedans, SUVs, hatchbacks, luxury cars & HiAce vans directly from verified owners.',
            url: `${baseUrl}/cars`,
          },
          {
            '@type': 'SiteNavigationElement',
            position: 2,
            name: 'Hire a Verified Driver',
            description: 'Hire licensed daily, outstation, and monthly private chauffeurs.',
            url: `${baseUrl}/drivers`,
          },
          {
            '@type': 'SiteNavigationElement',
            position: 3,
            name: 'City-to-City Rides',
            description: 'Book shared seats or full private cars for intercity travel.',
            url: `${baseUrl}/city-to-city`,
          },
          {
            '@type': 'SiteNavigationElement',
            position: 4,
            name: 'Daily Pick & Drop Shuttles',
            description: 'Monthly school, university, and office commute vans along verified routes.',
            url: `${baseUrl}/shuttles`,
          },
          {
            '@type': 'SiteNavigationElement',
            position: 5,
            name: 'Home & Office Movers',
            description: 'Book Suzuki, Shehzore, Mazda trucks and trained loading labour for shifting.',
            url: `${baseUrl}/movers`,
          },
          {
            '@type': 'SiteNavigationElement',
            position: 6,
            name: 'List Your Vehicle & Earn with GoRido',
            description: 'Join GoRido as a rental showroom, driver, intercity operator, shuttle van, or mover.',
            url: `${baseUrl}/register`,
          },
        ],
      },
    ],
  };
}
