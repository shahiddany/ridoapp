import { describe, it, expect } from 'vitest';
import {
  cleanCmsSlug,
  DEFAULT_WEBSITE_CMS_CONFIG,
  normalizeWebsiteCmsConfig,
  sanitizeLegacyCmsText,
} from '../src/data/websiteCmsConfig';
import { normalizeHelpCenterConfig } from '../src/data/helpCenterConfig';
import { DEFAULT_BRANDING, sanitizeIncomingBranding } from '../src/data/branding';
import {
  buildPermissionsFromTierMap,
  inferTierMapFromStaffRecord,
  resolveStaffAccess,
  STAFF_ROLE_PRESETS,
} from '../src/data/staffPermissionsMatrix';

describe('Website Management CMS & Granular Staff RBAC', () => {
  it('strips "Direct Connector Model:", legacy "Zero commission" claims, and legacy brand names in WebsiteCmsConfig & HelpCenterConfig', () => {
    expect(sanitizeLegacyCmsText('Direct Connector Model:')).toBe('');
    expect(sanitizeLegacyCmsText('Zero commission · Direct host-to-customer marketplace')).toBe('');
    expect(sanitizeLegacyCmsText('SafarPK and Rido marketplace')).toBe('GoRido and GoRido marketplace');

    const normCms = normalizeWebsiteCmsConfig({
      footer: {
        bottomRightNote: 'Zero commission · Direct host-to-customer marketplace',
        descriptionEn: 'Welcome to SafarPK & Rido with zero middleman commission',
      },
    });
    expect(normCms.footer.bottomRightNote).toBe('');
    expect(normCms.footer.descriptionEn).toBe('Welcome to GoRido & GoRido');

    const normHelp = normalizeHelpCenterConfig({
      footerModelTitle: 'Zero commission · Direct host-to-customer marketplace',
      footerModelText: 'Keep 100% with zero commission.',
      faqs: [
        {
          id: 'faq-5',
          topic: 'plans',
          q: 'How do plans work?',
          a: 'Activate your fleet with zero commission.',
        },
      ],
    });
    expect(normHelp.footerModelTitle).toBe('Pay cash at pickup · Official advances via GoRido account only');
    expect(normHelp.footerModelText).not.toMatch(/zero commission/i);
    expect(normHelp.faqs[0].a).not.toMatch(/zero commission/i);
  });

  it('supports all 16 official social media platforms cleanly in WebsiteCmsConfig', () => {
    const allPlatforms = [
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
    ] as const;

    const norm = normalizeWebsiteCmsConfig({
      footer: {
        socialLinks: allPlatforms.map((platform, idx) => ({
          id: `soc-${idx}`,
          platform,
          label: platform.toUpperCase(),
          url: `https://example.com/${platform}`,
          visible: true,
        })),
      },
    });

    expect(norm.footer.socialLinks).toHaveLength(16);
    expect(norm.footer.socialLinks.map((s) => s.platform)).toEqual([...allPlatforms]);
  });

  it('uses PNG light & dark logos by default, strips old #0B6B4F green, and preserves custom Admin branding overrides', () => {
    expect(DEFAULT_BRANDING.primaryColorHex).toBe('#14213D');
    expect(DEFAULT_BRANDING.desktopLogoUrl).toBe('/brand/desktop-logo-light.png');
    expect(DEFAULT_BRANDING.desktopDarkLogoUrl).toBe('/brand/desktop-logo-dark.png');
    expect(DEFAULT_BRANDING.mobileLogoUrl).toBe('/brand/mobile-logo-light.png');
    expect(DEFAULT_BRANDING.mobileDarkLogoUrl).toBe('/brand/mobile-logo-dark.png');
    expect(DEFAULT_BRANDING.splashLogoUrl).toBe('/brand/splash-icon-light.png');
    expect(DEFAULT_BRANDING.splashDarkLogoUrl).toBe('/brand/splash-icon-dark.png');

    // Old pre-rebrand DB record with empty URLs & old green falls back to Midnight + PNG defaults
    const migrated = sanitizeIncomingBranding({
      portalName: 'SafarPK',
      primaryColorHex: '#0B6B4F',
      desktopLogoUrl: '',
      desktopDarkLogoUrl: '',
      mobileLogoUrl: '',
      mobileDarkLogoUrl: '',
      splashLogoUrl: '',
      splashDarkLogoUrl: '',
    });
    expect(migrated.portalName).toBe('GoRido');
    expect(migrated.primaryColorHex).toBe('#14213D');
    expect(migrated.desktopLogoUrl).toBe('/brand/desktop-logo-light.png');
    expect(migrated.desktopDarkLogoUrl).toBe('/brand/desktop-logo-dark.png');
    expect(migrated.splashDarkLogoUrl).toBe('/brand/splash-icon-dark.png');

    // Custom admin uploads win over defaults
    const custom = sanitizeIncomingBranding({
      portalName: 'GoRido Global',
      primaryColorHex: '#1E293B',
      desktopLogoUrl: '/uploads/my-light.png',
      desktopDarkLogoUrl: '/uploads/my-dark.png',
    });
    expect(custom.portalName).toBe('GoRido Global');
    expect(custom.primaryColorHex).toBe('#1E293B');
    expect(custom.desktopLogoUrl).toBe('/uploads/my-light.png');
    expect(custom.desktopDarkLogoUrl).toBe('/uploads/my-dark.png');
  });

  it('normalizes custom pages slugs, social handles, payment badges, and announcement coupons', () => {
    expect(cleanCmsSlug('/p/About Us & Refund Policy!!')).toBe('about-us-refund-policy');

    const norm = normalizeWebsiteCmsConfig({
      announcementBar: {
        enabled: true,
        theme: 'GOLD',
        effect: 'MARQUEE',
        couponCode: '  fleet50 ',
      },
      customPages: [
        {
          slug: '/p/Refund Policy',
          title: 'Refund Policy',
          status: 'PUBLISHED',
          sections: [{ heading: 'Overview', body: 'Direct dealing terms.' }],
        },
      ],
    });
    expect(norm.announcementBar.enabled).toBe(true);
    expect(norm.announcementBar.theme).toBe('GOLD');
    expect(norm.announcementBar.effect).toBe('MARQUEE');
    expect(norm.announcementBar.couponCode).toBe('FLEET50');
    expect(norm.customPages[0].slug).toBe('refund-policy');
    expect(DEFAULT_WEBSITE_CMS_CONFIG.footer.paymentMethods.length).toBeGreaterThanOrEqual(8);
  });

  it('isolates WEBSITE_ONLY staff users so they never see Operations tabs and distinguishes View-Only vs Edit', () => {
    const viewerPreset = STAFF_ROLE_PRESETS.find((p) => p.id === 'WEBSITE_VIEWER_ONLY')!;
    const builtViewer = buildPermissionsFromTierMap(viewerPreset.tiers, viewerPreset.workspaceMode);

    const viewerAccess = resolveStaffAccess({
      role: 'AGENT',
      permissions: builtViewer.permissions,
      uiPermissions: builtViewer.uiPermissions,
    });

    expect(viewerAccess.isWebsiteOnly).toBe(true);
    expect(viewerAccess.hasAnyOperationsAccess).toBe(false);
    expect(viewerAccess.canViewWebsiteSection('footer')).toBe(true);
    expect(viewerAccess.canEditWebsiteSection('footer')).toBe(false);
    expect(viewerAccess.canViewOpsSection('leads')).toBe(false);

    const editorPreset = STAFF_ROLE_PRESETS.find((p) => p.id === 'WEBSITE_MANAGER_ONLY')!;
    const builtEditor = buildPermissionsFromTierMap(editorPreset.tiers, editorPreset.workspaceMode);
    const editorAccess = resolveStaffAccess({
      role: 'AGENT',
      permissions: builtEditor.permissions,
      uiPermissions: builtEditor.uiPermissions,
    });

    expect(editorAccess.isWebsiteOnly).toBe(true);
    expect(editorAccess.canEditWebsiteSection('header')).toBe(true);
    expect(editorAccess.canEditWebsiteSection('footer')).toBe(true);
    expect(editorAccess.canEditWebsiteSection('announcement')).toBe(true);
    expect(editorAccess.canEditWebsiteSection('regions')).toBe(false); // regions is VIEW in preset

    const opsPreset = STAFF_ROLE_PRESETS.find((p) => p.id === 'OPERATIONS_AGENT')!;
    const builtOps = buildPermissionsFromTierMap(opsPreset.tiers, opsPreset.workspaceMode);
    const inferredOps = inferTierMapFromStaffRecord(builtOps.permissions, builtOps.uiPermissions);
    expect(inferredOps.workspaceMode).toBe('OPERATIONS_ONLY');
    const opsAccess = resolveStaffAccess({
      role: 'AGENT',
      permissions: builtOps.permissions,
      uiPermissions: builtOps.uiPermissions,
    });
    expect(opsAccess.hasAnyWebsiteAccess).toBe(false);
    expect(opsAccess.isWebsiteOnly).toBe(false);
    expect(opsAccess.canEditOpsSection('leads')).toBe(true);
  });
});

