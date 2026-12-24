/**
 * GoRido Unified Shopify-Style Website Management CMS Schema
 * Single normalized source of truth stored in PostgreSQL `system_settings` under key `'website_cms_config'`.
 */

export type HeaderIconKey =
  | 'compass'
  | 'calendar'
  | 'heart'
  | 'message'
  | 'car'
  | 'driver'
  | 'bus'
  | 'truck'
  | 'help'
  | 'shield'
  | 'file'
  | 'sparkles'
  | 'globe'
  | 'phone'
  | 'link';

export interface CmsNavItem {
  id: string;
  labelEn: string;
  labelUr: string;
  href: string;
  iconKey: HeaderIconKey;
  visible: boolean;
  openInNewTab?: boolean;
  requiresAuth?: boolean;
  systemKey?: 'book' | 'trips' | 'saved' | 'inbox';
}

export interface CmsHeaderConfig {
  sticky: boolean;
  desktopNavItems: CmsNavItem[];
  mobileCustomLinks: CmsNavItem[];
  ctaButton: {
    visible: boolean;
    labelEn: string;
    labelUr: string;
    href: string;
  };
  controls: {
    showCountrySelector: boolean;
    showCurrencySelector: boolean;
    showLanguageToggle: boolean;
    showThemeToggle: boolean;
    showMobilePortalsSection: boolean;
    showMobileSupportSection: boolean;
    showInstallAppPrompt: boolean;
  };
}

export interface CmsFooterLink {
  id: string;
  labelEn: string;
  labelUr: string;
  href: string;
  visible: boolean;
  openInNewTab?: boolean;
  isPwaInstallAction?: boolean;
}

export interface CmsFooterColumn {
  id: string;
  titleEn: string;
  titleUr: string;
  useDynamicBrandTitle?: boolean;
  visible: boolean;
  links: CmsFooterLink[];
}

export type SocialPlatformCode =
  | 'instagram'
  | 'facebook'
  | 'tiktok'
  | 'youtube'
  | 'x'
  | 'linkedin'
  | 'whatsapp'
  | 'threads'
  | 'telegram'
  | 'snapchat'
  | 'pinterest'
  | 'reddit'
  | 'discord'
  | 'playstore'
  | 'appstore'
  | 'custom';

export interface CmsSocialHandle {
  id: string;
  platform: SocialPlatformCode;
  label: string;
  url: string;
  visible: boolean;
  customIconUrl?: string;
}

export type PaymentBadgeCode =
  | 'visa'
  | 'mastercard'
  | 'jazzcash'
  | 'easypaisa'
  | 'raast'
  | 'sadapay'
  | 'nayapay'
  | 'bank_transfer'
  | 'stripe'
  | 'apple_pay'
  | 'google_pay'
  | 'paypak'
  | 'unionpay'
  | 'custom';

export interface CmsPaymentBadge {
  id: string;
  code: PaymentBadgeCode;
  label: string;
  visible: boolean;
  customIconUrl?: string;
}

export interface CmsFooterConfig {
  visibleOnDesktop: boolean;
  showCompactOnMobile: boolean;
  taglineLeadEn: string;
  taglineLeadUr: string;
  descriptionEn: string;
  descriptionUr: string;
  bottomLeftCopyright: string; // supports {year}, {brand}, {location}
  bottomRightNote: string; // clean editable note (never "Direct Connector Model:")
  columns: CmsFooterColumn[];
  showSocialSection: boolean;
  socialHeadingEn: string;
  socialHeadingUr: string;
  socialLinks: CmsSocialHandle[];
  showPaymentIcons: boolean;
  paymentHeadingEn: string;
  paymentHeadingUr: string;
  paymentMethods: CmsPaymentBadge[];
}

export type AnnouncementThemeCode =
  | 'EMERALD'
  | 'GOLD'
  | 'MIDNIGHT'
  | 'VIOLET'
  | 'CRIMSON'
  | 'OCEAN'
  | 'CUSTOM';

export type AnnouncementEffectCode = 'STATIC' | 'MARQUEE' | 'PULSE_GLOW';
export type AnnouncementScopeCode = 'ALL_PAGES' | 'HOME_ONLY';

export interface CmsAnnouncementBarConfig {
  enabled: boolean;
  scope: AnnouncementScopeCode;
  theme: AnnouncementThemeCode;
  customBgHex: string;
  customTextHex: string;
  effect: AnnouncementEffectCode;
  dismissible: boolean;
  badge: string;
  heading: string;
  message: string;
  linkText: string;
  linkHref: string;
  linkNewTab: boolean;
  couponCode: string;
  couponLabel: string;
  couponTargetHref: string;
  updatedAt?: string;
}

export interface CmsLegalSection {
  id: string;
  h: string;
  p: string;
}

export interface CmsLegalDocument {
  title: string;
  tabLabel: string;
  version: string;
  sections: CmsLegalSection[];
}

export interface CmsLegalDocsConfig {
  complianceFooterNote: string;
  terms: CmsLegalDocument;
  privacy: CmsLegalDocument;
  listing: CmsLegalDocument;
  safety: CmsLegalDocument;
}

export interface CustomCmsPageSection {
  id: string;
  heading: string;
  body: string;
  highlightNote?: string;
  ctaText?: string;
  ctaHref?: string;
}

export interface CustomCmsPage {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  metaDescription: string;
  badgeText?: string;
  status: 'PUBLISHED' | 'DRAFT';
  updatedAt: string;
  sections: CustomCmsPageSection[];
}

export interface WebsiteCmsConfig {
  header: CmsHeaderConfig;
  footer: CmsFooterConfig;
  announcementBar: CmsAnnouncementBarConfig;
  legalDocs: CmsLegalDocsConfig;
  customPages: CustomCmsPage[];
  updatedAt: string;
}

export const PENDING_PROMO_STORAGE_KEY = 'gorido_pending_promo_v1';

export interface PendingPromoPayload {
  code: string;
  copiedAt: number;
  source?: string;
}

/**
 * Strips legacy brand strings ("SafarPK", "Safar PK", standalone "Rido") and "Direct Connector Model:"
 */
export function sanitizeLegacyCmsText(raw: unknown, fallback = ''): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (!trimmed) return fallback;
  if (
    /^direct\s+connector\s+model\s*:?$/i.test(trimmed) ||
    /^zero[\s-]*commission\s*[·•|-]\s*direct\s+host-to-customer\s+marketplace$/i.test(trimmed)
  ) {
    return '';
  }
  return trimmed
    .replace(/\bSafar\s*PK\b/gi, 'GoRido')
    .replace(/\bSafarPK\b/gi, 'GoRido')
    .replace(/\bGo\s+Rido\b/gi, 'GoRido')
    .replace(/(?<![A-Za-z])Rido(?![A-Za-z])/g, 'GoRido')
    .replace(/\swith\s+(?:zero|0%)\s+(?:middleman\s+)?commission/gi, '')
    .replace(/—\s*bina\s+kisi\s+middleman\s+commission\s+ke/gi, '');
}

export function cleanCmsSlug(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw
    .trim()
    .toLowerCase()
    .replace(/^\/+/, '')
    .replace(/^p\//, '')
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 80);
}

export const DEFAULT_WEBSITE_CMS_CONFIG: WebsiteCmsConfig = {
  header: {
    sticky: true,
    desktopNavItems: [
      {
        id: 'nav-book',
        labelEn: 'Book',
        labelUr: 'Book',
        href: '/',
        iconKey: 'compass',
        visible: true,
        systemKey: 'book',
      },
      {
        id: 'nav-trips',
        labelEn: 'Trips',
        labelUr: 'Rides',
        href: '/customer',
        iconKey: 'calendar',
        visible: true,
        requiresAuth: true,
        systemKey: 'trips',
      },
      {
        id: 'nav-saved',
        labelEn: 'Saved',
        labelUr: 'Pasand',
        href: '/saved',
        iconKey: 'heart',
        visible: true,
        systemKey: 'saved',
      },
      {
        id: 'nav-inbox',
        labelEn: 'Inbox',
        labelUr: 'Inbox',
        href: '/inbox',
        iconKey: 'message',
        visible: true,
        requiresAuth: true,
        systemKey: 'inbox',
      },
    ],
    mobileCustomLinks: [],
    ctaButton: {
      visible: true,
      labelEn: 'Earn with GoRido',
      labelUr: 'GoRido se kamayein',
      href: '/register',
    },
    controls: {
      showCountrySelector: true,
      showCurrencySelector: true,
      showLanguageToggle: true,
      showThemeToggle: true,
      showMobilePortalsSection: true,
      showMobileSupportSection: true,
      showInstallAppPrompt: true,
    },
  },
  footer: {
    visibleOnDesktop: true,
    showCompactOnMobile: true,
    taglineLeadEn:
      'Pay cash at pickup, or transfer advance only to an official {brand} account when confirmed by {brand}.',
    taglineLeadUr:
      'Pickup par cash dein, ya advance sirf {brand} ke official account mein {brand} ki tasdeeq par bhejein.',
    descriptionEn:
      '{brand} connects registered vehicle owners, independent drivers & captains, commuter van operators, and home movers with customers across {location} and worldwide. Direct advances sent privately are at your own risk.',
    descriptionUr:
      '{brand} registered gaari malikan, drivers, pick & drop vans aur home movers ko customers se milata hai. Direct kisi ko private advance dena aap ke apne risk par hoga.',
    bottomLeftCopyright: '© {year} {brand} · {location}',
    bottomRightNote: '',
    columns: [
      {
        id: 'col-book',
        titleEn: 'Book',
        titleUr: 'Book',
        visible: true,
        links: [
          { id: 'fl-cars', labelEn: 'Rent car', labelUr: 'Rent car', href: '/cars', visible: true },
          { id: 'fl-drivers', labelEn: 'Hire a driver', labelUr: 'Driver lein', href: '/drivers', visible: true },
          { id: 'fl-intercity', labelEn: 'City to city', labelUr: 'Sheher se sheher', href: '/city-to-city', visible: true },
          { id: 'fl-shuttles', labelEn: 'Pick & drop', labelUr: 'Pick & drop', href: '/shuttles', visible: true },
          { id: 'fl-movers', labelEn: 'Movers', labelUr: 'Ghar shifting', href: '/movers', visible: true },
        ],
      },
      {
        id: 'col-earn',
        titleEn: 'Earn',
        titleUr: 'Kamayein',
        visible: true,
        links: [
          { id: 'fl-lister', labelEn: 'Post a car', labelUr: 'Gaari lagayein', href: '/lister', visible: true },
          { id: 'fl-driver-portal', labelEn: 'Driver portal', labelUr: 'Driving', href: '/driver', visible: true },
          { id: 'fl-intercity-op', labelEn: 'City to city operator', labelUr: 'City to city', href: '/intercity', visible: true },
          { id: 'fl-provider', labelEn: 'Shuttle & Movers', labelUr: 'Van aur Movers', href: '/provider', visible: true },
          { id: 'fl-plans', labelEn: 'Plans and prices', labelUr: 'Plans aur rates', href: '/subscription', visible: true },
        ],
      },
      {
        id: 'col-help',
        titleEn: 'Help',
        titleUr: 'Madad',
        visible: true,
        links: [
          { id: 'fl-help', labelEn: 'Help centre', labelUr: 'Help centre', href: '/help', visible: true },
          { id: 'fl-report', labelEn: 'Report a problem', labelUr: 'Masla batayein', href: '/report', visible: true },
          { id: 'fl-verify', labelEn: 'ID Verification', labelUr: 'Kaghzat tasdeeq', href: '/verify', visible: true },
          { id: 'fl-leads', labelEn: 'Leads & Analytics', labelUr: 'Leads aur Views', href: '/leads', visible: true },
        ],
      },
      {
        id: 'col-company',
        titleEn: 'GoRido',
        titleUr: 'GoRido',
        useDynamicBrandTitle: true,
        visible: true,
        links: [
          { id: 'fl-terms', labelEn: 'Terms', labelUr: 'Shartein', href: '/legal?doc=terms', visible: true },
          { id: 'fl-privacy', labelEn: 'Privacy', labelUr: 'Privacy', href: '/legal?doc=privacy', visible: true },
          { id: 'fl-safety', labelEn: 'Safety', labelUr: 'Hifazat', href: '/legal?doc=safety', visible: true },
          {
            id: 'fl-install',
            labelEn: 'Install the app',
            labelUr: 'App install karein',
            href: '#install-app',
            visible: true,
            isPwaInstallAction: true,
          },
        ],
      },
    ],
    showSocialSection: true,
    socialHeadingEn: 'Follow us',
    socialHeadingUr: 'Follow karein',
    socialLinks: [
      { id: 'soc-instagram', platform: 'instagram', label: 'Instagram', url: '', visible: false },
      { id: 'soc-facebook', platform: 'facebook', label: 'Facebook', url: '', visible: false },
      { id: 'soc-tiktok', platform: 'tiktok', label: 'TikTok', url: '', visible: false },
      { id: 'soc-youtube', platform: 'youtube', label: 'YouTube', url: '', visible: false },
      { id: 'soc-x', platform: 'x', label: 'X (Twitter)', url: '', visible: false },
      { id: 'soc-linkedin', platform: 'linkedin', label: 'LinkedIn', url: '', visible: false },
      { id: 'soc-whatsapp', platform: 'whatsapp', label: 'WhatsApp Channel', url: '', visible: false },
      { id: 'soc-threads', platform: 'threads', label: 'Threads', url: '', visible: false },
    ],
    showPaymentIcons: false,
    paymentHeadingEn: 'Accepted Payment Channels',
    paymentHeadingUr: 'Payment Channels',
    paymentMethods: [
      { id: 'pay-raast', code: 'raast', label: 'Raast', visible: true },
      { id: 'pay-bank', code: 'bank_transfer', label: 'Bank Transfer', visible: true },
      { id: 'pay-jazzcash', code: 'jazzcash', label: 'JazzCash', visible: true },
      { id: 'pay-easypaisa', code: 'easypaisa', label: 'Easypaisa', visible: true },
      { id: 'pay-sadapay', code: 'sadapay', label: 'SadaPay', visible: false },
      { id: 'pay-nayapay', code: 'nayapay', label: 'NayaPay', visible: false },
      { id: 'pay-visa', code: 'visa', label: 'Visa', visible: false },
      { id: 'pay-mastercard', code: 'mastercard', label: 'Mastercard', visible: false },
      { id: 'pay-paypak', code: 'paypak', label: 'PayPak', visible: false },
      { id: 'pay-stripe', code: 'stripe', label: 'Stripe', visible: false },
      { id: 'pay-apple', code: 'apple_pay', label: 'Apple Pay', visible: false },
      { id: 'pay-google', code: 'google_pay', label: 'Google Pay', visible: false },
    ],
  },
  announcementBar: {
    enabled: false,
    scope: 'ALL_PAGES',
    theme: 'EMERALD',
    customBgHex: '#14213D',
    customTextHex: '#FFFFFF',
    effect: 'STATIC',
    dismissible: true,
    badge: 'NEW',
    heading: 'Welcome to GoRido',
    message: 'List your vehicles, intercity trips, shuttles, or moving trucks and receive verified customer bookings.',
    linkText: 'View Plans',
    linkHref: '/subscription',
    linkNewTab: false,
    couponCode: '',
    couponLabel: 'Copy Code',
    couponTargetHref: '/subscription',
  },
  legalDocs: {
    complianceFooterNote:
      '{brand} operates as a direct marketplace connector in strict adherence to national and international digital commerce and document compliance standards.',
    terms: {
      title: 'Terms of Use',
      tabLabel: 'Terms of Use',
      version: 'Version 3 · Effective November 2026',
      sections: [
        {
          id: 't-1',
          h: '1. {brand} is a Direct Marketplace Connector',
          p: '{brand} provides an online technology platform connecting vehicle owners, licensed chauffeurs, intercity operators, commuter shuttles, and cargo movers directly with customers. {brand} is not an employer, broker, vehicle owner, or transport operator, and is not a party to any rental, hire, or carriage agreement.',
        },
        {
          id: 't-2',
          h: '2. Pickup Cash & Official Advance Payment Policy',
          p: 'Customers should pay cash in hand at vehicle pick-up or service handover. Any advance payment must only be transferred to an official {brand} company account when explicitly confirmed by {brand}. Direct advance payments shared privately with third parties are strictly at your own risk.',
        },
        {
          id: 't-3',
          h: '3. Identity & Document Integrity',
          p: 'All users must provide genuine, non-fraudulent identification. Official documents (National ID/CNIC, driving licence, business registration, vehicle smart card) are verified to protect both parties.',
        },
        {
          id: 't-4',
          h: '4. Vehicle Compliance & Authentic Photos',
          p: 'Every vehicle listed on {brand} must have authentic photos and valid registration papers. Unregistered, misrepresented, or unauthorized vehicles are strictly prohibited.',
        },
        {
          id: 't-5',
          h: '5. Support & Issue Mediation',
          p: 'If a platform or communication issue occurs between a customer and a partner, either party may submit a ticket via Report a Problem. Our support team reviews platform logs to assist while commercial agreements remain strictly direct between host and customer.',
        },
      ],
    },
    privacy: {
      title: 'Privacy Policy',
      tabLabel: 'Privacy Policy',
      version: 'Version 2 · Effective October 2026',
      sections: [
        {
          id: 'p-1',
          h: '1. What Information We Collect',
          p: 'We collect your name, phone number, email address, city, optional verification documents (National ID/CNIC, driving licence, registration card), booking inquiries, and anonymized listing impression analytics.',
        },
        {
          id: 'p-2',
          h: '2. How Your Data Is Used',
          p: 'To verify partner accounts, connect customers directly with partners via WhatsApp, phone, and in-app chat, prevent fraud, and provide partners with accurate lead analytics and Customer Finder records.',
        },
        {
          id: 'p-3',
          h: '3. Strict Access Controls',
          p: 'Partners only see customer details when a booking inquiry or direct log is initiated. Authorized {brand} compliance staff access account records strictly when required for verification or support resolution.',
        },
        {
          id: 'p-4',
          h: '4. Document Security & Encryption',
          p: 'Uploaded identity documents and payment receipts are stored securely with strict access controls and encrypted showroom links.',
        },
      ],
    },
    listing: {
      title: 'Vehicle & Service Listing Policy',
      tabLabel: 'Listing Policy',
      version: 'Version 4 · Effective November 2026',
      sections: [
        {
          id: 'l-1',
          h: '1. Real Vehicles & Clear Photographs',
          p: 'Every listing must include at least 1 real photograph (up to 5 photos, max 3MB each) representing the actual vehicle or service offered. Misleading stock imagery is subject to moderation rejection.',
        },
        {
          id: 'l-2',
          h: '2. Moderation & Subscription Alignment',
          p: 'New and edited listings undergo compliance review before going live. Live listings stay active throughout your active subscription pass and automatically pause upon pass expiry until renewed.',
        },
        {
          id: 'l-3',
          h: '3. Transparent Pricing',
          p: 'Listings must clearly state daily, per-seat, monthly, or shifting rates along with driver availability, fuel policy, and deposit terms. Hidden mandatory charges are not allowed.',
        },
      ],
    },
    safety: {
      title: 'Community Safety Guidelines',
      tabLabel: 'Safety Guidelines',
      version: 'Version 1 · Effective November 2026',
      sections: [
        {
          id: 's-1',
          h: '1. Physical Inspection at Handover',
          p: 'Always inspect the vehicle exterior, interior, tyres, and fuel level together at pick-up before signing any rental agreement or handing over payment.',
        },
        {
          id: 's-2',
          h: '2. Verify Original Documents',
          p: 'Partners should inspect the renter’s original National ID and valid driving licence at handover (and may log them securely in Customer Finder). Customers should verify the vehicle registration card.',
        },
        {
          id: 's-3',
          h: '3. Keep Written Confirmation in {brand} Inbox or WhatsApp',
          p: 'Confirm agreed dates, pickup points, and total fare in {brand} Inbox or WhatsApp before travel so both sides have a clear record.',
        },
      ],
    },
  },
  customPages: [
    {
      id: 'page-about-us',
      slug: 'about-us',
      title: 'About GoRido',
      subtitle: 'Trusted mobility marketplace built for vehicle owners, drivers, commuters, and families.',
      metaDescription:
        'Learn how GoRido connects customers with verified car rental owners, chauffeurs, city-to-city operators, pick & drop vans, and home movers.',
      badgeText: 'OUR MISSION',
      status: 'PUBLISHED',
      updatedAt: '2026-11-01T00:00:00.000Z',
      sections: [
        {
          id: 'ab-1',
          heading: 'Transparent Bookings & Safe Handover Payments.',
          body: 'GoRido connects customers with verified vehicle owners, drivers, shuttle operators, and movers. Pay cash at pickup, or send advance payments only to an official GoRido company account when confirmed by GoRido — private third-party advances are at your own risk.',
          highlightNote: 'Every partner gets a dedicated Encrypted Digital Showroom Link and built-in Sales Log & Customer Finder.',
        },
        {
          id: 'ab-2',
          heading: 'Five Mobility Services Under One Roof',
          body: 'From self-drive and chauffeur-driven car rentals to independent drivers, city-to-city shared or full-car rides, daily school/office pick & drop vans, and home/commercial movers — GoRido brings every transport service into one fast, app-grade experience.',
          ctaText: 'Explore Services',
          ctaHref: '/',
        },
      ],
    },
  ],
  updatedAt: '2026-11-01T00:00:00.000Z',
};

const VALID_HEADER_ICONS: HeaderIconKey[] = [
  'compass',
  'calendar',
  'heart',
  'message',
  'car',
  'driver',
  'bus',
  'truck',
  'help',
  'shield',
  'file',
  'sparkles',
  'globe',
  'phone',
  'link',
];

const VALID_SOCIAL_PLATFORMS: SocialPlatformCode[] = [
  'instagram',
  'facebook',
  'tiktok',
  'youtube',
  'x',
  'linkedin',
  'whatsapp',
  'threads',
  'telegram',
  'snapchat',
  'pinterest',
  'reddit',
  'discord',
  'playstore',
  'appstore',
  'custom',
];

const VALID_PAYMENT_CODES: PaymentBadgeCode[] = [
  'visa',
  'mastercard',
  'jazzcash',
  'easypaisa',
  'raast',
  'sadapay',
  'nayapay',
  'bank_transfer',
  'stripe',
  'apple_pay',
  'google_pay',
  'paypak',
  'unionpay',
  'custom',
];

function sanitizeUrlOrHash(raw: unknown, fallback = '/'): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (!trimmed) return fallback;
  if (/^(javascript|vbscript|data):/i.test(trimmed)) return fallback;
  if (
    trimmed.startsWith('/') ||
    trimmed.startsWith('#') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('mailto:') ||
    trimmed.startsWith('tel:')
  ) {
    return trimmed.slice(0, 600);
  }
  return `/${trimmed}`.slice(0, 600);
}

function normalizeNavItems(raw: unknown, fallback: CmsNavItem[]): CmsNavItem[] {
  if (!Array.isArray(raw)) return fallback;
  const out: CmsNavItem[] = [];
  for (let i = 0; i < Math.min(raw.length, 20); i++) {
    const item = raw[i];
    if (!item || typeof item !== 'object') continue;
    const obj = item as Partial<CmsNavItem>;
    const labelEn = sanitizeLegacyCmsText(obj.labelEn, '').slice(0, 50);
    if (!labelEn) continue;
    const iconKey = VALID_HEADER_ICONS.includes(obj.iconKey as HeaderIconKey)
      ? (obj.iconKey as HeaderIconKey)
      : 'link';
    const sysKey =
      obj.systemKey && ['book', 'trips', 'saved', 'inbox'].includes(obj.systemKey)
        ? obj.systemKey
        : undefined;
    out.push({
      id: String(obj.id || `nav-${i + 1}`).slice(0, 60),
      labelEn,
      labelUr: sanitizeLegacyCmsText(obj.labelUr, labelEn).slice(0, 50),
      href: sanitizeUrlOrHash(obj.href, '/'),
      iconKey,
      visible: obj.visible !== false,
      openInNewTab: Boolean(obj.openInNewTab),
      requiresAuth: Boolean(obj.requiresAuth),
      ...(sysKey ? { systemKey: sysKey } : {}),
    });
  }
  return out;
}

function normalizeLegalDoc(raw: unknown, fallback: CmsLegalDocument): CmsLegalDocument {
  if (!raw || typeof raw !== 'object') return fallback;
  const obj = raw as Partial<CmsLegalDocument>;
  const sections: CmsLegalSection[] = Array.isArray(obj.sections)
    ? obj.sections
        .filter((s) => s && typeof s === 'object' && String((s as any).h || '').trim())
        .slice(0, 40)
        .map((s, idx) => ({
          id: String((s as any).id || `sec-${idx + 1}`).slice(0, 40),
          h: sanitizeLegacyCmsText((s as any).h, `Section ${idx + 1}`).slice(0, 200),
          p: sanitizeLegacyCmsText((s as any).p, '').slice(0, 5000),
        }))
    : fallback.sections;
  return {
    title: sanitizeLegacyCmsText(obj.title, fallback.title).slice(0, 140),
    tabLabel: sanitizeLegacyCmsText(obj.tabLabel, fallback.tabLabel).slice(0, 60),
    version: sanitizeLegacyCmsText(obj.version, fallback.version).slice(0, 120),
    sections: sections.length > 0 ? sections : fallback.sections,
  };
}

export function normalizeWebsiteCmsConfig(
  raw: unknown,
  legacyAnnouncement?: Record<string, unknown> | null
): WebsiteCmsConfig {
  const base = DEFAULT_WEBSITE_CMS_CONFIG;
  const obj = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, any>) : {};

  // 1. Header
  const hRaw = obj.header && typeof obj.header === 'object' ? obj.header : {};
  const desktopNavItems = Array.isArray(hRaw.desktopNavItems)
    ? normalizeNavItems(hRaw.desktopNavItems, base.header.desktopNavItems)
    : base.header.desktopNavItems;
  const mobileCustomLinks = Array.isArray(hRaw.mobileCustomLinks)
    ? normalizeNavItems(hRaw.mobileCustomLinks, [])
    : [];
  const ctaRaw = hRaw.ctaButton && typeof hRaw.ctaButton === 'object' ? hRaw.ctaButton : {};
  const ctrlRaw = hRaw.controls && typeof hRaw.controls === 'object' ? hRaw.controls : {};

  const header: CmsHeaderConfig = {
    sticky: hRaw.sticky !== false,
    desktopNavItems: desktopNavItems.length > 0 ? desktopNavItems : base.header.desktopNavItems,
    mobileCustomLinks,
    ctaButton: {
      visible: ctaRaw.visible !== false,
      labelEn: sanitizeLegacyCmsText(ctaRaw.labelEn, base.header.ctaButton.labelEn).slice(0, 50),
      labelUr: sanitizeLegacyCmsText(ctaRaw.labelUr, base.header.ctaButton.labelUr).slice(0, 50),
      href: sanitizeUrlOrHash(ctaRaw.href, base.header.ctaButton.href),
    },
    controls: {
      showCountrySelector: ctrlRaw.showCountrySelector !== false,
      showCurrencySelector: ctrlRaw.showCurrencySelector !== false,
      showLanguageToggle: ctrlRaw.showLanguageToggle !== false,
      showThemeToggle: ctrlRaw.showThemeToggle !== false,
      showMobilePortalsSection: ctrlRaw.showMobilePortalsSection !== false,
      showMobileSupportSection: ctrlRaw.showMobileSupportSection !== false,
      showInstallAppPrompt: ctrlRaw.showInstallAppPrompt !== false,
    },
  };

  // 2. Footer
  const fRaw = obj.footer && typeof obj.footer === 'object' ? obj.footer : {};
  const columns: CmsFooterColumn[] = Array.isArray(fRaw.columns)
    ? fRaw.columns
        .filter((c: any) => c && typeof c === 'object' && String(c.titleEn || '').trim())
        .slice(0, 6)
        .map((c: any, idx: number) => {
          const links: CmsFooterLink[] = Array.isArray(c.links)
            ? c.links
                .filter((l: any) => l && typeof l === 'object' && String(l.labelEn || '').trim())
                .slice(0, 20)
                .map((l: any, lIdx: number) => ({
                  id: String(l.id || `fl-${idx}-${lIdx}`).slice(0, 60),
                  labelEn: sanitizeLegacyCmsText(l.labelEn, 'Link').slice(0, 60),
                  labelUr: sanitizeLegacyCmsText(l.labelUr, sanitizeLegacyCmsText(l.labelEn, 'Link')).slice(0, 60),
                  href: sanitizeUrlOrHash(l.href, '/'),
                  visible: l.visible !== false,
                  openInNewTab: Boolean(l.openInNewTab),
                  isPwaInstallAction: Boolean(l.isPwaInstallAction || l.href === '#install-app'),
                }))
            : [];
          return {
            id: String(c.id || `col-${idx + 1}`).slice(0, 60),
            titleEn: sanitizeLegacyCmsText(c.titleEn, `Column ${idx + 1}`).slice(0, 60),
            titleUr: sanitizeLegacyCmsText(c.titleUr, sanitizeLegacyCmsText(c.titleEn, `Column ${idx + 1}`)).slice(0, 60),
            useDynamicBrandTitle: Boolean(c.useDynamicBrandTitle),
            visible: c.visible !== false,
            links,
          };
        })
    : base.footer.columns;

  const socialLinks: CmsSocialHandle[] = Array.isArray(fRaw.socialLinks)
    ? fRaw.socialLinks
        .filter((s: any) => s && typeof s === 'object')
        .slice(0, 16)
        .map((s: any, idx: number) => {
          const platform = VALID_SOCIAL_PLATFORMS.includes(s.platform) ? s.platform : 'custom';
          return {
            id: String(s.id || `soc-${platform}-${idx}`).slice(0, 60),
            platform,
            label: sanitizeLegacyCmsText(s.label, platform).slice(0, 50),
            url: typeof s.url === 'string' && s.url.trim() ? sanitizeUrlOrHash(s.url, '') : '',
            visible: Boolean(s.visible),
            customIconUrl:
              typeof s.customIconUrl === 'string' && s.customIconUrl.trim()
                ? sanitizeUrlOrHash(s.customIconUrl, '')
                : undefined,
          };
        })
    : base.footer.socialLinks;

  const paymentMethods: CmsPaymentBadge[] = Array.isArray(fRaw.paymentMethods)
    ? fRaw.paymentMethods
        .filter((p: any) => p && typeof p === 'object')
        .slice(0, 24)
        .map((p: any, idx: number) => {
          const code = VALID_PAYMENT_CODES.includes(p.code) ? p.code : 'custom';
          return {
            id: String(p.id || `pay-${code}-${idx}`).slice(0, 60),
            code,
            label: sanitizeLegacyCmsText(p.label, code).slice(0, 50),
            visible: Boolean(p.visible),
            customIconUrl:
              typeof p.customIconUrl === 'string' && p.customIconUrl.trim()
                ? sanitizeUrlOrHash(p.customIconUrl, '')
                : undefined,
          };
        })
    : base.footer.paymentMethods;

  const rawBottomRight =
    fRaw.bottomRightNote !== undefined ? String(fRaw.bottomRightNote || '') : base.footer.bottomRightNote;
  const cleanedBottomRight =
    /^direct\s+connector\s+model\s*:?$/i.test(rawBottomRight.trim()) ||
    /zero[\s-]*commission|0%\s*commission/i.test(rawBottomRight.trim())
      ? ''
      : sanitizeLegacyCmsText(rawBottomRight, '').slice(0, 180);

  const footer: CmsFooterConfig = {
    visibleOnDesktop: fRaw.visibleOnDesktop !== false,
    showCompactOnMobile: fRaw.showCompactOnMobile !== false,
    taglineLeadEn:
      fRaw.taglineLeadEn !== undefined
        ? sanitizeLegacyCmsText(fRaw.taglineLeadEn, '').slice(0, 220)
        : base.footer.taglineLeadEn,
    taglineLeadUr:
      fRaw.taglineLeadUr !== undefined
        ? sanitizeLegacyCmsText(fRaw.taglineLeadUr, '').slice(0, 220)
        : base.footer.taglineLeadUr,
    descriptionEn:
      fRaw.descriptionEn !== undefined
        ? sanitizeLegacyCmsText(fRaw.descriptionEn, '').slice(0, 600)
        : base.footer.descriptionEn,
    descriptionUr:
      fRaw.descriptionUr !== undefined
        ? sanitizeLegacyCmsText(fRaw.descriptionUr, '').slice(0, 600)
        : base.footer.descriptionUr,
    bottomLeftCopyright:
      typeof fRaw.bottomLeftCopyright === 'string' && fRaw.bottomLeftCopyright.trim()
        ? sanitizeLegacyCmsText(fRaw.bottomLeftCopyright, base.footer.bottomLeftCopyright).slice(0, 180)
        : base.footer.bottomLeftCopyright,
    bottomRightNote: cleanedBottomRight,
    columns: columns.length > 0 ? columns : base.footer.columns,
    showSocialSection: fRaw.showSocialSection !== false,
    socialHeadingEn: sanitizeLegacyCmsText(fRaw.socialHeadingEn, base.footer.socialHeadingEn).slice(0, 60),
    socialHeadingUr: sanitizeLegacyCmsText(fRaw.socialHeadingUr, base.footer.socialHeadingUr).slice(0, 60),
    socialLinks,
    showPaymentIcons: Boolean(fRaw.showPaymentIcons),
    paymentHeadingEn: sanitizeLegacyCmsText(fRaw.paymentHeadingEn, base.footer.paymentHeadingEn).slice(0, 60),
    paymentHeadingUr: sanitizeLegacyCmsText(fRaw.paymentHeadingUr, base.footer.paymentHeadingUr).slice(0, 60),
    paymentMethods,
  };

  // 3. Announcement Bar (seamlessly inherits legacy `promo_announcement` if `website_cms_config.announcementBar` not yet saved)
  const aRaw =
    obj.announcementBar && typeof obj.announcementBar === 'object'
      ? obj.announcementBar
      : legacyAnnouncement && typeof legacyAnnouncement === 'object'
      ? {
          enabled: Boolean(legacyAnnouncement.enabled),
          badge: legacyAnnouncement.badge,
          heading: legacyAnnouncement.heading,
          message: legacyAnnouncement.message,
          effect: legacyAnnouncement.style === 'MARQUEE_TICKER' ? 'MARQUEE' : 'STATIC',
          updatedAt: legacyAnnouncement.updatedAt,
        }
      : {};

  const validThemes: AnnouncementThemeCode[] = [
    'EMERALD',
    'GOLD',
    'MIDNIGHT',
    'VIOLET',
    'CRIMSON',
    'OCEAN',
    'CUSTOM',
  ];
  const validEffects: AnnouncementEffectCode[] = ['STATIC', 'MARQUEE', 'PULSE_GLOW'];
  const validScopes: AnnouncementScopeCode[] = ['ALL_PAGES', 'HOME_ONLY'];

  const announcementBar: CmsAnnouncementBarConfig = {
    enabled: Boolean(aRaw.enabled),
    scope: validScopes.includes(aRaw.scope) ? aRaw.scope : 'ALL_PAGES',
    theme: validThemes.includes(aRaw.theme) ? aRaw.theme : 'EMERALD',
    customBgHex:
      typeof aRaw.customBgHex === 'string' && /^#[0-9A-Fa-f]{6}$/.test(aRaw.customBgHex.trim())
        ? aRaw.customBgHex.trim()
        : '#14213D',
    customTextHex:
      typeof aRaw.customTextHex === 'string' && /^#[0-9A-Fa-f]{6}$/.test(aRaw.customTextHex.trim())
        ? aRaw.customTextHex.trim()
        : '#FFFFFF',
    effect: validEffects.includes(aRaw.effect) ? aRaw.effect : 'STATIC',
    dismissible: aRaw.dismissible !== false,
    badge: sanitizeLegacyCmsText(aRaw.badge ?? base.announcementBar.badge, '').slice(0, 50),
    heading: sanitizeLegacyCmsText(aRaw.heading ?? base.announcementBar.heading, '').slice(0, 160),
    message: sanitizeLegacyCmsText(aRaw.message ?? base.announcementBar.message, '').slice(0, 380),
    linkText: sanitizeLegacyCmsText(aRaw.linkText ?? '', '').slice(0, 50),
    linkHref: typeof aRaw.linkHref === 'string' && aRaw.linkHref.trim() ? sanitizeUrlOrHash(aRaw.linkHref, '') : '',
    linkNewTab: Boolean(aRaw.linkNewTab),
    couponCode:
      typeof aRaw.couponCode === 'string'
        ? aRaw.couponCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 40)
        : '',
    couponLabel: sanitizeLegacyCmsText(aRaw.couponLabel, 'Copy Code').slice(0, 40) || 'Copy Code',
    couponTargetHref: sanitizeUrlOrHash(aRaw.couponTargetHref, '/subscription'),
    updatedAt: typeof aRaw.updatedAt === 'string' ? aRaw.updatedAt : undefined,
  };

  // 4. Legal Documents
  const lRaw = obj.legalDocs && typeof obj.legalDocs === 'object' ? obj.legalDocs : {};
  const legalDocs: CmsLegalDocsConfig = {
    complianceFooterNote: sanitizeLegacyCmsText(
      lRaw.complianceFooterNote,
      base.legalDocs.complianceFooterNote
    ).slice(0, 500),
    terms: normalizeLegalDoc(lRaw.terms, base.legalDocs.terms),
    privacy: normalizeLegalDoc(lRaw.privacy, base.legalDocs.privacy),
    listing: normalizeLegalDoc(lRaw.listing, base.legalDocs.listing),
    safety: normalizeLegalDoc(lRaw.safety, base.legalDocs.safety),
  };

  // 5. Custom Pages (/p/[slug])
  const customPages: CustomCmsPage[] = Array.isArray(obj.customPages)
    ? obj.customPages
        .filter((p: any) => p && typeof p === 'object' && cleanCmsSlug(p.slug))
        .slice(0, 100)
        .map((p: any, idx: number) => {
          const slug = cleanCmsSlug(p.slug);
          const sections: CustomCmsPageSection[] = Array.isArray(p.sections)
            ? p.sections
                .filter(
                  (s: any) =>
                    s &&
                    typeof s === 'object' &&
                    (String(s.heading || '').trim() || String(s.body || '').trim())
                )
                .slice(0, 30)
                .map((s: any, sIdx: number) => ({
                  id: String(s.id || `psec-${idx}-${sIdx}`).slice(0, 50),
                  heading: sanitizeLegacyCmsText(s.heading, '').slice(0, 200),
                  body: sanitizeLegacyCmsText(s.body, '').slice(0, 8000),
                  highlightNote: s.highlightNote
                    ? sanitizeLegacyCmsText(s.highlightNote, '').slice(0, 600)
                    : undefined,
                  ctaText: s.ctaText ? sanitizeLegacyCmsText(s.ctaText, '').slice(0, 60) : undefined,
                  ctaHref: s.ctaHref ? sanitizeUrlOrHash(s.ctaHref, '/') : undefined,
                }))
            : [];
          return {
            id: String(p.id || `page-${slug}`).slice(0, 60),
            slug,
            title: sanitizeLegacyCmsText(p.title, slug).slice(0, 160),
            subtitle: sanitizeLegacyCmsText(p.subtitle, '').slice(0, 400),
            metaDescription: sanitizeLegacyCmsText(p.metaDescription, '').slice(0, 320),
            badgeText: p.badgeText ? sanitizeLegacyCmsText(p.badgeText, '').slice(0, 50) : undefined,
            status: p.status === 'DRAFT' ? 'DRAFT' : 'PUBLISHED',
            updatedAt: typeof p.updatedAt === 'string' ? p.updatedAt : new Date().toISOString(),
            sections,
          };
        })
    : base.customPages;

  return {
    header,
    footer,
    announcementBar,
    legalDocs,
    customPages,
    updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt : base.updatedAt,
  };
}

