import { describe, it, expect } from 'vitest';
import {
  cleanCmsSlug,
  DEFAULT_WEBSITE_CMS_CONFIG,
  normalizeWebsiteCmsConfig,
  sanitizeLegacyCmsText,
} from '../src/data/websiteCmsConfig';
import { normalizeHelpCenterConfig } from '../src/data/helpCenterConfig';
import {
  buildPermissionsFromTierMap,
  inferTierMapFromStaffRecord,
  resolveStaffAccess,
  STAFF_ROLE_PRESETS,
} from '../src/data/staffPermissionsMatrix';

describe('Website Management CMS & Granular Staff RBAC', () => {
  it('strips "Direct Connector Model:" and legacy brand names in WebsiteCmsConfig & HelpCenterConfig', () => {
    expect(sanitizeLegacyCmsText('Direct Connector Model:')).toBe('');
    expect(sanitizeLegacyCmsText('SafarPK and Rido marketplace')).toBe('GoRido and GoRido marketplace');

    const normCms = normalizeWebsiteCmsConfig({
      footer: {
        bottomRightNote: 'Direct Connector Model:',
        descriptionEn: 'Welcome to SafarPK & Rido',
      },
    });
    expect(normCms.footer.bottomRightNote).toBe('');
    expect(normCms.footer.descriptionEn).toBe('Welcome to GoRido & GoRido');

    const normHelp = normalizeHelpCenterConfig({
      footerModelTitle: 'Direct Connector Model:',
    });
    expect(normHelp.footerModelTitle).toBe('');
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

