export interface HelpCenterTopic {
  id: string;
  label: string;
  iconKey: 'calendar' | 'car' | 'credit-card' | 'shield' | 'help' | 'phone' | 'truck' | 'navigation';
  sortOrder?: number;
}

export interface HelpCenterFaq {
  id: string;
  topic: string;
  q: string;
  a: string;
}

export interface HelpCenterConfig {
  pageTitle: string;
  pageSubtitle: string;
  searchPlaceholder: string;
  stillNeedHelpTitle: string;
  reportCardTitle: string;
  reportCardSubtitle: string;
  reportCardHref: string;
  whatsappCardTitle: string;
  whatsappNumber: string;
  whatsappSubtitle: string;
  phoneCardTitle: string;
  phoneNumber: string;
  legalLinkText: string;
  legalLinkHref: string;
  footerDescription: string;
  footerModelTitle: string;
  footerModelText: string;
  topics: HelpCenterTopic[];
  faqs: HelpCenterFaq[];
  updatedAt?: string;
}

export const DEFAULT_HELP_CENTER_CONFIG: HelpCenterConfig = {
  pageTitle: 'Help centre & FAQs',
  pageSubtitle: 'Answers for renters, vehicle owners, independent drivers, shuttles and movers.',
  searchPlaceholder: 'Search help, e.g. promo code, driving licence, approval, payment...',
  stillNeedHelpTitle: 'Still need assistance?',
  reportCardTitle: 'Report a problem',
  reportCardSubtitle: 'Submit a support ticket · Our support team responds directly',
  reportCardHref: '/report',
  whatsappCardTitle: 'WhatsApp Helpline',
  whatsappNumber: '+92 300 0723 275',
  whatsappSubtitle: 'Active 9:00 AM – 9:00 PM PKT',
  phoneCardTitle: 'Direct Phone Call',
  phoneNumber: '+92 42 111 723 275',
  legalLinkText: 'Terms, Privacy & Listing Policies ➔',
  legalLinkHref: '/legal',
  footerDescription:
    'GoRido is a direct marketplace connecting registered vehicle owners, independent drivers & captains, commuter van operators, and home movers with customers across Pakistan and worldwide.',
  footerModelTitle: 'Pay cash at pickup · Official advances via GoRido account only',
  footerModelText:
    'Pay cash at pickup, or transfer advance only to an official GoRido account when confirmed by GoRido. Direct advances sent privately are at your own risk.',
  topics: [
    { id: 'booking', label: 'Booking & Requests', iconKey: 'calendar', sortOrder: 1 },
    { id: 'listing', label: 'Listing Your Vehicle', iconKey: 'car', sortOrder: 2 },
    { id: 'plans', label: 'Plans & Promo Codes', iconKey: 'credit-card', sortOrder: 3 },
    { id: 'docs', label: 'Documents & Verification', iconKey: 'shield', sortOrder: 4 },
  ],
  faqs: [
    {
      id: 'faq-1',
      topic: 'booking',
      q: 'How does booking work on GoRido?',
      a: 'GoRido connects you with verified vehicle hosts and drivers. When you find a car or service, submit your booking request with your contact details (and licence for self-drive). Pay cash in hand at pickup, or transfer an advance only to an official GoRido account when confirmed by GoRido.',
    },
    {
      id: 'faq-2',
      topic: 'booking',
      q: 'Do I pay online or in cash?',
      a: 'Pay cash at vehicle pickup, or transfer an advance payment only to an official GoRido company account when confirmed by GoRido. Any direct advance sent privately to a third party is at your own risk.',
    },
    {
      id: 'faq-3',
      topic: 'booking',
      q: 'What documents do I need to rent self-drive?',
      a: 'For self-drive rentals in Pakistan, you need your original computerized National Identity Card (CNIC) or Passport, and a valid Pakistani driving licence (or international permit). If required by the host or country rules, upload your driving licence before sending a self-drive request so the host can pre-verify you.',
    },
    {
      id: 'faq-4',
      topic: 'listing',
      q: 'How do I list my car, intercity route, shuttle or moving truck?',
      a: 'Create a partner account as a Rent-a-Car Lister, Independent Driver, City-to-City Operator, Pick & Drop Provider, or Mover. Activate your subscription package and publish your listings with real photos and pricing.',
    },
    {
      id: 'faq-5',
      topic: 'plans',
      q: 'How do partner subscription packages & Featured boosts work?',
      a: 'Partners choose a subscription package tailored to their category and fleet quota. Packages with Featured slots unlock weekly Boost credits so you can push your listing to #1 in fair sequence, and you receive customer inquiries via phone, WhatsApp, and GoRido chat.',
    },
    {
      id: 'faq-6',
      topic: 'plans',
      q: 'How do Promo Codes work on GoRido?',
      a: 'You can apply eligible promo codes at subscription checkout for instant discounts or bonus validity days. Your order summary shows the exact package price, add-ons, and promo discount before you submit payment.',
    },
    {
      id: 'faq-7',
      topic: 'docs',
      q: 'How long does listing or payment verification take?',
      a: 'Our moderation and billing team reviews new payment slips and pending listings promptly (within 24 working hours). Once approved, your listings and Encrypted Showroom Link go live automatically.',
    },
  ],
};

export function normalizeHelpCenterConfig(raw: unknown): HelpCenterConfig {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return DEFAULT_HELP_CENTER_CONFIG;
  }
  const obj = raw as Partial<HelpCenterConfig>;
  const topics: HelpCenterTopic[] =
    Array.isArray(obj.topics) && obj.topics.length > 0
      ? obj.topics
          .filter((t) => t && typeof t === 'object' && String(t.id || '').trim() && String(t.label || '').trim())
          .map((t, i) => ({
            id: String(t.id).trim(),
            label: String(t.label).trim(),
            iconKey: (['calendar', 'car', 'credit-card', 'shield', 'help', 'phone', 'truck', 'navigation'].includes(
              String(t.iconKey)
            )
              ? t.iconKey
              : 'help') as HelpCenterTopic['iconKey'],
            sortOrder: typeof t.sortOrder === 'number' ? t.sortOrder : i + 1,
          }))
      : DEFAULT_HELP_CENTER_CONFIG.topics;

  const validTopicIds = new Set(topics.map((t) => t.id));
  const fallbackTopic = topics[0]?.id || 'booking';

  const faqs: HelpCenterFaq[] =
    Array.isArray(obj.faqs)
      ? obj.faqs
          .filter((f) => f && typeof f === 'object' && String(f.q || '').trim() && String(f.a || '').trim())
          .map((f, idx) => ({
            id: String(f.id || `faq-${idx + 1}`).trim(),
            topic: validTopicIds.has(String(f.topic || '').trim()) ? String(f.topic).trim() : fallbackTopic,
            q: String(f.q).trim(),
            a: String(f.a)
              .replace(/\bwith\s+(?:zero|0%)\s+commission\b/gi, '')
              .replace(/\b(?:zero|0%)\s+commission\b/gi, '')
              .trim(),
          }))
      : DEFAULT_HELP_CENTER_CONFIG.faqs;

  return {
    pageTitle: String(obj.pageTitle ?? DEFAULT_HELP_CENTER_CONFIG.pageTitle).trim() || DEFAULT_HELP_CENTER_CONFIG.pageTitle,
    pageSubtitle: String(obj.pageSubtitle ?? DEFAULT_HELP_CENTER_CONFIG.pageSubtitle).trim(),
    searchPlaceholder:
      String(obj.searchPlaceholder ?? DEFAULT_HELP_CENTER_CONFIG.searchPlaceholder).trim() ||
      DEFAULT_HELP_CENTER_CONFIG.searchPlaceholder,
    stillNeedHelpTitle:
      String(obj.stillNeedHelpTitle ?? DEFAULT_HELP_CENTER_CONFIG.stillNeedHelpTitle).trim() ||
      DEFAULT_HELP_CENTER_CONFIG.stillNeedHelpTitle,
    reportCardTitle:
      String(obj.reportCardTitle ?? DEFAULT_HELP_CENTER_CONFIG.reportCardTitle).trim() ||
      DEFAULT_HELP_CENTER_CONFIG.reportCardTitle,
    reportCardSubtitle: String(obj.reportCardSubtitle ?? DEFAULT_HELP_CENTER_CONFIG.reportCardSubtitle).trim(),
    reportCardHref: String(obj.reportCardHref || '/report').trim(),
    whatsappCardTitle:
      String(obj.whatsappCardTitle ?? DEFAULT_HELP_CENTER_CONFIG.whatsappCardTitle).trim() ||
      DEFAULT_HELP_CENTER_CONFIG.whatsappCardTitle,
    whatsappNumber: String(obj.whatsappNumber ?? DEFAULT_HELP_CENTER_CONFIG.whatsappNumber).trim(),
    whatsappSubtitle: String(obj.whatsappSubtitle ?? DEFAULT_HELP_CENTER_CONFIG.whatsappSubtitle).trim(),
    phoneCardTitle:
      String(obj.phoneCardTitle ?? DEFAULT_HELP_CENTER_CONFIG.phoneCardTitle).trim() ||
      DEFAULT_HELP_CENTER_CONFIG.phoneCardTitle,
    phoneNumber: String(obj.phoneNumber ?? DEFAULT_HELP_CENTER_CONFIG.phoneNumber).trim(),
    legalLinkText:
      String(obj.legalLinkText ?? DEFAULT_HELP_CENTER_CONFIG.legalLinkText).trim() ||
      DEFAULT_HELP_CENTER_CONFIG.legalLinkText,
    legalLinkHref: String(obj.legalLinkHref || '/legal').trim(),
    footerDescription:
      String(obj.footerDescription ?? DEFAULT_HELP_CENTER_CONFIG.footerDescription).trim() ||
      DEFAULT_HELP_CENTER_CONFIG.footerDescription,
    footerModelTitle:
      /^(direct\s+connector\s+model\s*:?|.*(?:zero|0%)\s+commission.*)$/i.test(String(obj.footerModelTitle ?? '').trim())
        ? DEFAULT_HELP_CENTER_CONFIG.footerModelTitle
        : String(obj.footerModelTitle ?? DEFAULT_HELP_CENTER_CONFIG.footerModelTitle).trim(),
    footerModelText:
      /(?:zero|0%)\s+commission/i.test(String(obj.footerModelText ?? ''))
        ? DEFAULT_HELP_CENTER_CONFIG.footerModelText
        : String(obj.footerModelText ?? DEFAULT_HELP_CENTER_CONFIG.footerModelText).trim() ||
          DEFAULT_HELP_CENTER_CONFIG.footerModelText,
    topics,
    faqs,
    updatedAt: obj.updatedAt,
  };
}

