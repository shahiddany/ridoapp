import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import {
  resolvePartnerEditModeration,
  reactivateApprovedPartnerListingsOnRenewal,
  notifyPartnerListingModerationDecision,
} from '../src/lib/featuredHelper';

describe('Rejected/Edited Listings Re-Approval, Instant Sound Notification & Subscription-Synced Expiry Lifecycle', () => {
  it('1. resolvePartnerEditModeration sends EVERY partner edit (including previously APPROVED listings) to PENDING_APPROVAL and never direct LIVE', async () => {
    const calls: string[] = [];
    const mockSql: any = async (strings: TemplateStringsArray) => {
      const q = strings.join('?');
      calls.push(q);
      if (q.includes('SELECT id, COALESCE(moderation_status')) {
        return [{ id: '11111111-1111-4111-8111-111111111111', mod_status: 'APPROVED' }];
      }
      if (q.includes('SELECT COALESCE(listing_approval_mode')) {
        // Even if partner account had AUTO mode, editing an existing listing must go to PENDING_APPROVAL!
        return [{ listing_approval_mode: 'AUTO' }];
      }
      if (q.includes('FROM user_subscriptions s')) {
        return [{ status: 'ACTIVE', max_quota: 5 }];
      }
      if (q.includes('FROM system_settings')) {
        return [{ value: { autoApprovePaidSubscribers: true } }];
      }
      return [];
    };

    const res = await resolvePartnerEditModeration(mockSql, {
      table: 'intercity_trips',
      listingId: '11111111-1111-4111-8111-111111111111',
      userId: '22222222-2222-4222-8222-222222222222',
      userRole: 'PROVIDER',
      isContentEdit: true,
      listingTitle: 'Karachi → Hyderabad',
    });

    expect(res.ok).toBe(true);
    expect(res.shouldResubmit).toBe(true);
    expect(res.nextModerationStatus).toBe('PENDING_APPROVAL');
    expect(res.nextPaused).toBe(true);
    expect(res.resetCreatedAt).toBe(true);
    expect(calls.some((c) => c.includes('INSERT INTO notifications'))).toBe(true);
  });

  it('2. resolvePartnerEditModeration enforces package listing quota when re-submitting a REJECTED listing', async () => {
    const mockSql: any = async (strings: TemplateStringsArray) => {
      const q = strings.join('?');
      if (q.includes('SELECT id, COALESCE(moderation_status')) {
        return [{ id: '11111111-1111-4111-8111-111111111111', mod_status: 'REJECTED' }];
      }
      if (q.includes('FROM user_subscriptions s')) {
        return [{ status: 'ACTIVE', max_quota: 2 }];
      }
      if (q.includes('SELECT COUNT(*)::int AS cnt')) {
        return [{ cnt: 2 }];
      }
      return [];
    };

    const res = await resolvePartnerEditModeration(mockSql, {
      table: 'intercity_trips',
      listingId: '11111111-1111-4111-8111-111111111111',
      userId: '22222222-2222-4222-8222-222222222222',
      userRole: 'PROVIDER',
      isContentEdit: true,
      resubmitRequested: true,
    });

    expect(res.ok).toBe(false);
    expect(res.status).toBe(403);
    expect(res.error).toContain('Listing limit reached');
  });

  it('3. reactivateApprovedPartnerListingsOnRenewal immediately restores previously APPROVED listings across all 5 categories without touching PENDING_APPROVAL or REJECTED ads', async () => {
    const queries: string[] = [];
    const mockSql: any = async (strings: TemplateStringsArray) => {
      const q = strings.join('?');
      queries.push(q);
      return [{ id: 'restored-row' }];
    };

    const totalRestored = await reactivateApprovedPartnerListingsOnRenewal(
      mockSql,
      '22222222-2222-4222-8222-222222222222'
    );

    expect(totalRestored).toBe(5);
    expect(queries.some((q) => q.includes('UPDATE vehicle_listings') && q.includes("= 'APPROVED'"))).toBe(true);
    expect(queries.some((q) => q.includes('UPDATE chauffeur_profiles') && q.includes("= 'APPROVED'"))).toBe(true);
    expect(queries.some((q) => q.includes('UPDATE shuttle_routes') && q.includes("= 'APPROVED'"))).toBe(true);
    expect(queries.some((q) => q.includes('UPDATE mover_listings') && q.includes("= 'APPROVED'"))).toBe(true);
    expect(queries.some((q) => q.includes('UPDATE intercity_trips') && q.includes("= 'APPROVED'"))).toBe(true);
  });

  it('4. notifyPartnerListingModerationDecision inserts an unread AD_STATUS notification with the subscription-synced expiry date', async () => {
    let insertedTitle = '';
    let insertedMessage = '';
    const mockSql: any = async (strings: TemplateStringsArray, ...values: any[]) => {
      const q = strings.join('?');
      if (q.includes('SELECT expires_at')) {
        return [{ expires_at: '2027-01-29T00:00:00.000Z' }];
      }
      if (q.includes('INSERT INTO notifications')) {
        insertedTitle = String(values[1] || '');
        insertedMessage = String(values[2] || '');
      }
      return [];
    };

    await notifyPartnerListingModerationDecision(mockSql, {
      partnerUserId: '22222222-2222-4222-8222-222222222222',
      decision: 'APPROVED',
      listingTitle: 'Karachi → Hyderabad',
      categoryLabel: 'Intercity Route',
      linkUrl: '/intercity?tab=routes',
    });

    expect(insertedTitle).toContain('Approved & LIVE: Karachi → Hyderabad');
    expect(insertedMessage).toContain('29 Jan 2027');
  });

  it('5. all 5 backend PATCH routes fire notifyPartnerListingModerationDecision and all 4 partner dashboards render ListingLiveStatusStrip + live sync', () => {
    const apiFiles = [
      'src/app/api/intercity/route.ts',
      'src/app/api/listings/[id]/route.ts',
      'src/app/api/shuttles/route.ts',
      'src/app/api/movers/route.ts',
      'src/app/api/drivers/route.ts',
    ];
    for (const rel of apiFiles) {
      const src = fs.readFileSync(path.resolve(__dirname, '..', rel), 'utf8');
      expect(src, `${rel} must call notifyPartnerListingModerationDecision`).toContain(
        'notifyPartnerListingModerationDecision'
      );
      expect(src, `${rel} must call resolvePartnerEditModeration`).toContain('resolvePartnerEditModeration');
    }

    const portalFiles = [
      'src/app/intercity/page.tsx',
      'src/app/lister/page.tsx',
      'src/app/provider/page.tsx',
      'src/app/driver/page.tsx',
    ];
    for (const rel of portalFiles) {
      const src = fs.readFileSync(path.resolve(__dirname, '..', rel), 'utf8');
      expect(src, `${rel} must render ListingLiveStatusStrip`).toContain('ListingLiveStatusStrip');
      expect(src, `${rel} must listen to rido_partner_listings_sync`).toContain('rido_partner_listings_sync');
    }

    const bellSrc = fs.readFileSync(
      path.resolve(__dirname, '../src/components/NotificationBellButton.tsx'),
      'utf8'
    );
    expect(bellSrc).toContain('rido_partner_listings_sync');
  });
});
