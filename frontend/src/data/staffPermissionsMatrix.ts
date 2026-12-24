/**
 * GoRido Granular Staff Access Matrix (Hidden / View Only / View & Edit)
 * Powers Super Admin "Create User & Access Control", Website Management Studio isolation,
 * Agent Operations Desk filtering, and strict server-side API authorization.
 */

export type AccessTier = 'NONE' | 'VIEW' | 'EDIT';
export type StaffWorkspaceMode = 'WEBSITE_ONLY' | 'OPERATIONS_ONLY' | 'HYBRID_CUSTOM';

export type WebsiteSectionId =
  | 'branding'
  | 'announcement'
  | 'header'
  | 'footer'
  | 'pages'
  | 'help'
  | 'promos'
  | 'regions'
  | 'seo';

export interface GranularSubModuleSpec {
  id: string;
  domain: 'WEBSITE' | 'OPERATIONS';
  sectionKey: string;
  title: string;
  description: string;
  viewPermissions: string[];
  editPermissions: string[];
}

export interface GranularDomainGroup {
  id: string;
  domain: 'WEBSITE' | 'OPERATIONS';
  title: string;
  subtitle: string;
  items: GranularSubModuleSpec[];
}

export const GRANULAR_ACCESS_GROUPS: GranularDomainGroup[] = [
  {
    id: 'grp-website',
    domain: 'WEBSITE',
    title: 'Website Management Studio (Shopify-Style CMS)',
    subtitle:
      'Control who can view or edit website branding, header/footer menus, announcement bar, coupons, policies, and custom pages.',
    items: [
      {
        id: 'wm-branding',
        domain: 'WEBSITE',
        sectionKey: 'branding',
        title: 'Brand Name, Theme Color & Logos',
        description: 'Business/Website name, accent color, Light & Dark logos, splash icon, and favicon.',
        viewPermissions: ['website.branding.view'],
        editPermissions: ['website.branding.view', 'website.branding.edit'],
      },
      {
        id: 'wm-announcement',
        domain: 'WEBSITE',
        sectionKey: 'announcement',
        title: 'Announcement Bar, Effects & Coupon Banner',
        description: 'Top announcement bar show/hide, themes, marquee/glow effects, CTA link, and click-to-copy coupon.',
        viewPermissions: ['website.announcement.view'],
        editPermissions: ['website.announcement.view', 'website.announcement.edit'],
      },
      {
        id: 'wm-header',
        domain: 'WEBSITE',
        sectionKey: 'header',
        title: 'Header Builder (Desktop & Mobile Navigation)',
        description: 'Desktop nav items, mobile drawer links, CTA button text/URL, and Country/Currency/Lang/Dark toggles.',
        viewPermissions: ['website.header.view'],
        editPermissions: ['website.header.view', 'website.header.edit'],
      },
      {
        id: 'wm-footer',
        domain: 'WEBSITE',
        sectionKey: 'footer',
        title: 'Footer Menus, Social Handles & Payment Icons',
        description: 'Footer columns & links, copyright note, social media URLs, and payment integration badges.',
        viewPermissions: ['website.footer.view'],
        editPermissions: ['website.footer.view', 'website.footer.edit'],
      },
      {
        id: 'wm-pages',
        domain: 'WEBSITE',
        sectionKey: 'pages',
        title: 'Custom Pages (/p/...) & Legal Policies',
        description: 'Terms of Use, Privacy Policy, Safety Guidelines, Listing Policy, and custom landing/info pages.',
        viewPermissions: ['website.pages.view'],
        editPermissions: ['website.pages.view', 'website.pages.edit'],
      },
      {
        id: 'wm-help',
        domain: 'WEBSITE',
        sectionKey: 'help',
        title: 'Help Centre & FAQs (/help)',
        description: 'Public Help topics, Q&A articles, and WhatsApp/Phone helpline cards.',
        viewPermissions: ['website.help.view'],
        editPermissions: ['website.help.view', 'website.help.edit'],
      },
      {
        id: 'wm-promos',
        domain: 'WEBSITE',
        sectionKey: 'promos',
        title: 'Promo Codes & Package Coupon Rules',
        description: 'Create and bind discount coupon codes to specific subscription packages or partner categories.',
        viewPermissions: ['website.promos.view'],
        editPermissions: ['website.promos.view', 'website.promos.edit', 'promo.manage', 'platform.promos'],
      },
      {
        id: 'wm-regions',
        domain: 'WEBSITE',
        sectionKey: 'regions',
        title: 'Active Services & Regional Switches',
        description: 'Enable/pause 5 transport service categories and regional verification rules.',
        viewPermissions: ['website.regions.view'],
        editPermissions: ['website.regions.view', 'website.regions.edit'],
      },
      {
        id: 'wm-seo',
        domain: 'WEBSITE',
        sectionKey: 'seo',
        title: 'Google SEO, Sitemaps & Analytics (GA4 / Search Console)',
        description: 'Manage Google Analytics 4, Search Console verification, Bing/IndexNow pinging, and global SEO meta tags.',
        viewPermissions: ['website.seo.view'],
        editPermissions: ['website.seo.view', 'website.seo.edit'],
      },
    ],
  },
  {
    id: 'grp-operations',
    domain: 'OPERATIONS',
    title: 'Marketplace Operations & Agent Desk',
    subtitle:
      'Assign operational duties such as lead follow-ups, listing moderation, payment verification, support tickets, and partner concierge.',
    items: [
      {
        id: 'ops-leads',
        domain: 'OPERATIONS',
        sectionKey: 'leads',
        title: 'Assigned Leads & Renewal Follow-ups',
        description: 'View delegated inquiries, unsubscribed/expiring partners, and log CRM follow-up notes.',
        viewPermissions: ['ops.leads.view'],
        editPermissions: ['ops.leads.view', 'ops.leads.edit'],
      },
      {
        id: 'ops-payments',
        domain: 'OPERATIONS',
        sectionKey: 'payments',
        title: 'Subscription Payments & TID Verification',
        description: 'Inspect bank/wallet receipts, check duplicate Transaction IDs, and approve/reject passes.',
        viewPermissions: ['payment.view', 'payment.view_proof', 'payment.history'],
        editPermissions: [
          'payment.view',
          'payment.view_proof',
          'payment.history',
          'payment.approve',
          'payment.reject',
          'subscription.approve',
        ],
      },
      {
        id: 'ops-listings',
        domain: 'OPERATIONS',
        sectionKey: 'listings',
        title: 'Listings Moderation & Featured Slots',
        description: 'Inspect new/edited vehicle & route ads across all 5 categories, approve/reject, or pause.',
        viewPermissions: ['listing.view', 'listing.search'],
        editPermissions: [
          'listing.view',
          'listing.search',
          'listing.approve',
          'listing.reject',
          'listing.edit',
          'listing.suspend',
          'listing.activate',
          'platform.featured',
        ],
      },
      {
        id: 'ops-concierge',
        domain: 'OPERATIONS',
        sectionKey: 'concierge',
        title: 'Partner Onboarding & Concierge Posting',
        description: 'Register partners and create/manage listings or packages on behalf of busy partners.',
        viewPermissions: ['ops.concierge.view'],
        editPermissions: ['ops.concierge.view', 'listing.create', 'listing.edit'],
      },
      {
        id: 'ops-users',
        domain: 'OPERATIONS',
        sectionKey: 'users',
        title: 'Customer, Partner & Driver KYC Lookup',
        description: 'Search users by phone/CNIC, inspect bookings, verify driving licences, or suspend accounts.',
        viewPermissions: [
          'customer.view',
          'customer.search',
          'customer.view_details',
          'customer.view_bookings',
          'driver.view',
          'driver.search',
          'driver.view_details',
          'booking.view',
          'booking.search',
          'booking.view_details',
        ],
        editPermissions: [
          'customer.view',
          'customer.search',
          'customer.view_details',
          'customer.view_bookings',
          'customer.edit',
          'customer.suspend',
          'driver.view',
          'driver.search',
          'driver.view_details',
          'driver.verify_docs',
          'driver.approve',
          'driver.reject',
          'driver.suspend',
          'booking.view',
          'booking.search',
          'booking.view_details',
          'booking.update_status',
          'booking.view_contact',
        ],
      },
      {
        id: 'ops-tickets',
        domain: 'OPERATIONS',
        sectionKey: 'tickets',
        title: 'Support Tickets & Issue Resolution',
        description: 'Read customer/partner complaints, view registered contact info, reply, and close with reason.',
        viewPermissions: ['complaint.view'],
        editPermissions: ['complaint.view', 'complaint.assign', 'complaint.respond', 'complaint.resolve'],
      },
      {
        id: 'ops-analytics',
        domain: 'OPERATIONS',
        sectionKey: 'analytics',
        title: 'Analytics, Traffic & Partner Sales Logs',
        description: 'View marketplace views/clicks, 0-lead partner coaching insights, and Customer Finder logs.',
        viewPermissions: ['reports.view_dashboard', 'partner.intelligence'],
        editPermissions: ['reports.view_dashboard', 'partner.intelligence', 'reports.export'],
      },
    ],
  },
];

export interface StaffRolePresetSpec {
  id: string;
  label: string;
  badge: string;
  workspaceMode: StaffWorkspaceMode;
  description: string;
  tiers: Record<string, AccessTier>;
}

export const STAFF_ROLE_PRESETS: StaffRolePresetSpec[] = [
  {
    id: 'WEBSITE_MANAGER_ONLY',
    label: 'Website Manager (CMS Only)',
    badge: 'Website Only · Full Edit',
    workspaceMode: 'WEBSITE_ONLY',
    description:
      'Sees ONLY Website Management (Branding, Header, Footer, Socials, Payment Icons, Announcement Bar, Coupons, Pages & Help). Zero agent leads or customer operations.',
    tiers: {
      'wm-branding': 'EDIT',
      'wm-announcement': 'EDIT',
      'wm-header': 'EDIT',
      'wm-footer': 'EDIT',
      'wm-pages': 'EDIT',
      'wm-help': 'EDIT',
      'wm-promos': 'EDIT',
      'wm-regions': 'VIEW',
    },
  },
  {
    id: 'WEBSITE_VIEWER_ONLY',
    label: 'Website Content Reviewer (View Only)',
    badge: 'Website Only · Read-Only',
    workspaceMode: 'WEBSITE_ONLY',
    description:
      'Can inspect Website Management settings, menus, policies, and pages in strict View-Only mode — cannot edit or publish any change.',
    tiers: {
      'wm-branding': 'VIEW',
      'wm-announcement': 'VIEW',
      'wm-header': 'VIEW',
      'wm-footer': 'VIEW',
      'wm-pages': 'VIEW',
      'wm-help': 'VIEW',
      'wm-promos': 'VIEW',
      'wm-regions': 'VIEW',
    },
  },
  {
    id: 'OPERATIONS_AGENT',
    label: 'Operations & Support Agent',
    badge: 'Operations Only',
    workspaceMode: 'OPERATIONS_ONLY',
    description:
      'Handles leads, customer/partner lookup, listing moderation, driver KYC, and support tickets. Never sees Website Management.',
    tiers: {
      'ops-leads': 'EDIT',
      'ops-payments': 'VIEW',
      'ops-listings': 'EDIT',
      'ops-concierge': 'EDIT',
      'ops-users': 'EDIT',
      'ops-tickets': 'EDIT',
      'ops-analytics': 'VIEW',
    },
  },
  {
    id: 'BILLING_AND_APPROVALS',
    label: 'Billing & Approvals Officer',
    badge: 'Operations Only',
    workspaceMode: 'OPERATIONS_ONLY',
    description:
      'Verifies subscription payment slips & Transaction IDs, approves listings, and manages promo codes.',
    tiers: {
      'ops-payments': 'EDIT',
      'ops-listings': 'EDIT',
      'ops-leads': 'EDIT',
      'ops-users': 'VIEW',
      'wm-promos': 'EDIT',
    },
  },
  {
    id: 'READ_ONLY_AUDITOR',
    label: 'Read-Only Auditor (View Everything, Edit Nothing)',
    badge: 'Strict View-Only',
    workspaceMode: 'HYBRID_CUSTOM',
    description:
      'Can view both Website Management and Marketplace Operations data for auditing, with zero edit/approve permissions.',
    tiers: {
      'wm-branding': 'VIEW',
      'wm-announcement': 'VIEW',
      'wm-header': 'VIEW',
      'wm-footer': 'VIEW',
      'wm-pages': 'VIEW',
      'wm-help': 'VIEW',
      'wm-promos': 'VIEW',
      'wm-regions': 'VIEW',
      'ops-leads': 'VIEW',
      'ops-payments': 'VIEW',
      'ops-listings': 'VIEW',
      'ops-concierge': 'VIEW',
      'ops-users': 'VIEW',
      'ops-tickets': 'VIEW',
      'ops-analytics': 'VIEW',
    },
  },
  {
    id: 'FULL_MANAGER',
    label: 'Full Co-Manager (Website + Operations)',
    badge: 'Full Access',
    workspaceMode: 'HYBRID_CUSTOM',
    description:
      'Full View & Edit access across Website Management Studio and Operations Desk.',
    tiers: {
      'wm-branding': 'EDIT',
      'wm-announcement': 'EDIT',
      'wm-header': 'EDIT',
      'wm-footer': 'EDIT',
      'wm-pages': 'EDIT',
      'wm-help': 'EDIT',
      'wm-promos': 'EDIT',
      'wm-regions': 'EDIT',
      'ops-leads': 'EDIT',
      'ops-payments': 'EDIT',
      'ops-listings': 'EDIT',
      'ops-concierge': 'EDIT',
      'ops-users': 'EDIT',
      'ops-tickets': 'EDIT',
      'ops-analytics': 'EDIT',
    },
  },
];

/**
 * Converts a `{ [subModuleId]: 'NONE' | 'VIEW' | 'EDIT' }` map and workspaceMode
 * into the flat `permissions: string[]` + `uiPermissions` stored in `platform_staff`.
 */
export function buildPermissionsFromTierMap(
  tiers: Record<string, AccessTier>,
  workspaceMode: StaffWorkspaceMode
): {
  permissions: string[];
  uiPermissions: {
    workspaceMode: StaffWorkspaceMode;
    tiers: Record<string, AccessTier>;
  };
} {
  const permSet = new Set<string>();
  for (const grp of GRANULAR_ACCESS_GROUPS) {
    if (workspaceMode === 'WEBSITE_ONLY' && grp.domain === 'OPERATIONS') continue;
    if (workspaceMode === 'OPERATIONS_ONLY' && grp.domain === 'WEBSITE') continue;

    for (const item of grp.items) {
      const tier = tiers[item.id] || 'NONE';
      if (tier === 'VIEW') {
        item.viewPermissions.forEach((p) => permSet.add(p));
      } else if (tier === 'EDIT') {
        item.viewPermissions.forEach((p) => permSet.add(p));
        item.editPermissions.forEach((p) => permSet.add(p));
      }
    }
  }
  return {
    permissions: Array.from(permSet),
    uiPermissions: {
      workspaceMode,
      tiers,
    },
  };
}

/**
 * Reconstructs `{ workspaceMode, tiers }` from an existing `platform_staff` record's `permissions` & `ui_permissions`.
 */
export function inferTierMapFromStaffRecord(
  rawPermissions: unknown,
  rawUiPermissions?: unknown
): {
  workspaceMode: StaffWorkspaceMode;
  tiers: Record<string, AccessTier>;
} {
  const uiObj =
    rawUiPermissions && typeof rawUiPermissions === 'object' && !Array.isArray(rawUiPermissions)
      ? (rawUiPermissions as Record<string, any>)
      : {};

  const permList: string[] = Array.isArray(rawPermissions)
    ? rawPermissions.map(String)
    : rawPermissions && typeof rawPermissions === 'object'
    ? Object.keys(rawPermissions as Record<string, unknown>).filter((k) => Boolean((rawPermissions as any)[k]))
    : [];
  const permSet = new Set(permList);
  const hasWildcard = permSet.has('*') || permSet.has('all') || permSet.has('super_admin');

  const tiers: Record<string, AccessTier> = {};
  let hasWebsite = false;
  let hasOps = false;

  for (const grp of GRANULAR_ACCESS_GROUPS) {
    for (const item of grp.items) {
      if (uiObj.tiers && ['NONE', 'VIEW', 'EDIT'].includes(uiObj.tiers[item.id])) {
        tiers[item.id] = uiObj.tiers[item.id] as AccessTier;
      } else if (hasWildcard) {
        tiers[item.id] = 'EDIT';
      } else {
        const editOnlyKeys = item.editPermissions.filter((k) => !item.viewPermissions.includes(k));
        const hasEdit = editOnlyKeys.length > 0 && editOnlyKeys.some((k) => permSet.has(k));
        const hasView = item.viewPermissions.some((k) => permSet.has(k));
        tiers[item.id] = hasEdit ? 'EDIT' : hasView ? 'VIEW' : 'NONE';
      }

      if (tiers[item.id] !== 'NONE') {
        if (grp.domain === 'WEBSITE') hasWebsite = true;
        if (grp.domain === 'OPERATIONS') hasOps = true;
      }
    }
  }

  let workspaceMode: StaffWorkspaceMode = 'OPERATIONS_ONLY';
  if (
    uiObj.workspaceMode === 'WEBSITE_ONLY' ||
    uiObj.workspaceMode === 'OPERATIONS_ONLY' ||
    uiObj.workspaceMode === 'HYBRID_CUSTOM'
  ) {
    workspaceMode = uiObj.workspaceMode;
  } else if (hasWebsite && !hasOps) {
    workspaceMode = 'WEBSITE_ONLY';
  } else if (hasWebsite && hasOps) {
    workspaceMode = 'HYBRID_CUSTOM';
  } else {
    workspaceMode = 'OPERATIONS_ONLY';
  }

  return { workspaceMode, tiers };
}

export interface ResolvedStaffAccess {
  isSuperAdmin: boolean;
  workspaceMode: StaffWorkspaceMode;
  isWebsiteOnly: boolean;
  hasAnyWebsiteAccess: boolean;
  hasAnyOperationsAccess: boolean;
  canViewWebsiteSection: (section: WebsiteSectionId) => boolean;
  canEditWebsiteSection: (section: WebsiteSectionId) => boolean;
  canViewOpsSection: (sectionKey: string) => boolean;
  canEditOpsSection: (sectionKey: string) => boolean;
  permissionsSet: Set<string>;
}

export function resolveStaffAccess(user: {
  role?: string;
  permissions?: unknown;
  uiPermissions?: unknown;
} | null | undefined): ResolvedStaffAccess {
  const isSuperAdmin = String(user?.role || '').toUpperCase() === 'SUPER_ADMIN';
  if (isSuperAdmin) {
    return {
      isSuperAdmin: true,
      workspaceMode: 'HYBRID_CUSTOM',
      isWebsiteOnly: false,
      hasAnyWebsiteAccess: true,
      hasAnyOperationsAccess: true,
      canViewWebsiteSection: () => true,
      canEditWebsiteSection: () => true,
      canViewOpsSection: () => true,
      canEditOpsSection: () => true,
      permissionsSet: new Set(['*']),
    };
  }

  const { workspaceMode, tiers } = inferTierMapFromStaffRecord(user?.permissions, user?.uiPermissions);
  const built = buildPermissionsFromTierMap(tiers, workspaceMode);
  const rawList: string[] = Array.isArray(user?.permissions) ? (user!.permissions as unknown[]).map(String) : [];
  const permissionsSet = new Set<string>([
    ...built.permissions,
    ...(workspaceMode === 'WEBSITE_ONLY'
      ? rawList.filter((p) => p.startsWith('website.') || p === 'promo.manage' || p === 'platform.promos')
      : rawList),
  ]);

  const websiteGroup = GRANULAR_ACCESS_GROUPS.find((g) => g.domain === 'WEBSITE')!;
  const opsGroup = GRANULAR_ACCESS_GROUPS.find((g) => g.domain === 'OPERATIONS')!;

  const canViewWebsiteSection = (section: WebsiteSectionId): boolean => {
    if (workspaceMode === 'OPERATIONS_ONLY') return false;
    const spec = websiteGroup.items.find((i) => i.sectionKey === section);
    if (!spec) return false;
    const t = tiers[spec.id];
    return t === 'VIEW' || t === 'EDIT';
  };

  const canEditWebsiteSection = (section: WebsiteSectionId): boolean => {
    if (workspaceMode === 'OPERATIONS_ONLY') return false;
    const spec = websiteGroup.items.find((i) => i.sectionKey === section);
    if (!spec) return false;
    return tiers[spec.id] === 'EDIT';
  };

  const canViewOpsSection = (sectionKey: string): boolean => {
    if (workspaceMode === 'WEBSITE_ONLY') return false;
    const spec = opsGroup.items.find((i) => i.sectionKey === sectionKey);
    if (!spec) return false;
    const t = tiers[spec.id];
    return t === 'VIEW' || t === 'EDIT';
  };

  const canEditOpsSection = (sectionKey: string): boolean => {
    if (workspaceMode === 'WEBSITE_ONLY') return false;
    const spec = opsGroup.items.find((i) => i.sectionKey === sectionKey);
    if (!spec) return false;
    return tiers[spec.id] === 'EDIT';
  };

  const hasAnyWebsiteAccess = websiteGroup.items.some((i) => canViewWebsiteSection(i.sectionKey as WebsiteSectionId));
  const hasAnyOperationsAccess =
    workspaceMode !== 'WEBSITE_ONLY' &&
    (opsGroup.items.some((i) => canViewOpsSection(i.sectionKey)) ||
      rawList.some((p) => !p.startsWith('website.')));

  return {
    isSuperAdmin: false,
    workspaceMode,
    isWebsiteOnly: workspaceMode === 'WEBSITE_ONLY' || (hasAnyWebsiteAccess && !hasAnyOperationsAccess),
    hasAnyWebsiteAccess,
    hasAnyOperationsAccess,
    canViewWebsiteSection,
    canEditWebsiteSection,
    canViewOpsSection,
    canEditOpsSection,
    permissionsSet,
  };
}

