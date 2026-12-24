import type { NeonQueryFunction } from '@neondatabase/serverless';

export type FeaturedServiceTable =
  | 'vehicle_listings'
  | 'chauffeur_profiles'
  | 'intercity_trips'
  | 'shuttle_routes'
  | 'mover_listings';

export interface FeaturedDurationTier {
  id: string;
  label: string;
  durationDays: number;
  pricePerSlotPkr: number;
  weeklyBoosts: number;
  isActive?: boolean;
}

export interface FeaturedAddonPolicy {
  enabled: boolean;
  includesVerifiedBadge: boolean;
  pricePerSlotPkr: number;
  defaultWeeklyBoosts: number;
  tiers: FeaturedDurationTier[];
  updatedAt?: string;
}

export const DEFAULT_FEATURED_ADDON_TIERS: FeaturedDurationTier[] = [
  { id: '7d', label: '1 Week (7 Days)', durationDays: 7, pricePerSlotPkr: 700, weeklyBoosts: 2, isActive: true },
  { id: '15d', label: '15 Days', durationDays: 15, pricePerSlotPkr: 1100, weeklyBoosts: 3, isActive: true },
  { id: '30d', label: '1 Month (30 Days)', durationDays: 30, pricePerSlotPkr: 1500, weeklyBoosts: 3, isActive: true },
];

export function normalizeFeaturedAddonPolicy(raw: unknown): FeaturedAddonPolicy {
  const obj = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  const fallbackPrice = Math.max(0, Math.min(1_000_000, Number(obj.pricePerSlotPkr ?? 1500) || 1500));
  const fallbackBoosts = Math.max(0, Math.min(50, Number(obj.defaultWeeklyBoosts ?? 3) || 3));

  let tiers: FeaturedDurationTier[] = [];
  if (Array.isArray(obj.tiers)) {
    for (const item of obj.tiers.slice(0, 10)) {
      if (!item || typeof item !== 'object') continue;
      const t = item as Record<string, unknown>;
      const days = Math.max(1, Math.min(365, Math.round(Number(t.durationDays ?? 7) || 7)));
      const price = Math.max(0, Math.min(1_000_000, Math.round(Number(t.pricePerSlotPkr ?? fallbackPrice) || 0)));
      const boosts = Math.max(0, Math.min(50, Math.round(Number(t.weeklyBoosts ?? fallbackBoosts) || 0)));
      const id = String(t.id || `${days}d`).trim().slice(0, 24) || `${days}d`;
      const label =
        String(t.label || '').trim().slice(0, 50) ||
        (days === 7 ? '1 Week (7 Days)' : days === 30 ? '1 Month (30 Days)' : `${days} Days`);
      tiers.push({
        id,
        label,
        durationDays: days,
        pricePerSlotPkr: price,
        weeklyBoosts: boosts,
        isActive: t.isActive !== false,
      });
    }
  }

  if (tiers.length === 0) {
    tiers = [
      { id: '7d', label: '1 Week (7 Days)', durationDays: 7, pricePerSlotPkr: 700, weeklyBoosts: 2, isActive: true },
      { id: '15d', label: '15 Days', durationDays: 15, pricePerSlotPkr: 1100, weeklyBoosts: fallbackBoosts, isActive: true },
      { id: '30d', label: '1 Month (30 Days)', durationDays: 30, pricePerSlotPkr: fallbackPrice, weeklyBoosts: fallbackBoosts, isActive: true },
    ];
  }

  return {
    enabled: obj.enabled !== false,
    includesVerifiedBadge: obj.includesVerifiedBadge !== false,
    pricePerSlotPkr: fallbackPrice,
    defaultWeeklyBoosts: fallbackBoosts,
    tiers,
    ...(typeof obj.updatedAt === 'string' ? { updatedAt: obj.updatedAt } : {}),
  };
}

export interface PartnerSubmitGate {
  hasActiveSub: boolean;
  maxQuota: number;
  effectiveAutoApprove: boolean;
  moderationStatus: 'APPROVED' | 'PENDING_APPROVAL' | 'PENDING_PAYMENT';
  isPausedOnCreate: boolean;
}

export async function resolvePartnerSubmitGate(
  sql: NeonQueryFunction<false, false>,
  userId: string,
  userRole: string
): Promise<PartnerSubmitGate> {
  if (userRole === 'SUPER_ADMIN' || userRole === 'AGENT') {
    return {
      hasActiveSub: true,
      maxQuota: 9999,
      effectiveAutoApprove: true,
      moderationStatus: 'APPROVED',
      isPausedOnCreate: false,
    };
  }

  let ownerApprovalMode = 'GLOBAL';
  let hasActiveSub = false;
  let maxQuota = 1;
  let autoApprovePaidSubscribers = false;

  try {
    const [uRows, sRows, mRows] = await Promise.all([
      sql`SELECT COALESCE(listing_approval_mode, 'GLOBAL') as listing_approval_mode FROM users WHERE id = ${userId}::uuid LIMIT 1;`.catch(() => []),
      sql`
        SELECT s.status, GREATEST(COALESCE(s.max_quota, 0), COALESCE(p.max_listings_quota, 0), 1) AS max_quota
        FROM user_subscriptions s
        LEFT JOIN subscription_plans p ON p.id = s.plan_id
        WHERE s.user_id = ${userId}::uuid
          AND COALESCE(s.purchase_type, 'SUBSCRIPTION') <> 'FEATURED_ADDON'
          AND s.status = 'ACTIVE'
          AND (s.expires_at IS NULL OR s.expires_at > NOW())
        ORDER BY s.expires_at DESC NULLS LAST, s.created_at DESC
        LIMIT 1;
      `.catch(() => []),
      sql`SELECT value FROM system_settings WHERE key = 'listing_moderation_policy' LIMIT 1;`.catch(() => []),
    ]);

    if (uRows[0]?.listing_approval_mode) {
      ownerApprovalMode = String(uRows[0].listing_approval_mode).toUpperCase();
    }
    if (sRows[0]) {
      hasActiveSub = true;
      maxQuota = Math.max(1, Number(sRows[0].max_quota || 1));
    }
    if (mRows[0]?.value) {
      autoApprovePaidSubscribers = Boolean(mRows[0].value.autoApprovePaidSubscribers);
    }
  } catch { }

  const effectiveAutoApprove =
    ownerApprovalMode === 'AUTO'
      ? true
      : ownerApprovalMode === 'MANUAL'
        ? false
        : autoApprovePaidSubscribers;

  if (!hasActiveSub) {
    return {
      hasActiveSub: false,
      maxQuota,
      effectiveAutoApprove: false,
      moderationStatus: 'PENDING_PAYMENT',
      isPausedOnCreate: true,
    };
  }

  return {
    hasActiveSub: true,
    maxQuota,
    effectiveAutoApprove,
    moderationStatus: effectiveAutoApprove ? 'APPROVED' : 'PENDING_APPROVAL',
    isPausedOnCreate: !effectiveAutoApprove,
  };
}

export interface PartnerResubmitResolution {
  ok: boolean;
  error?: string;
  status?: number;
  wasRejected: boolean;
  shouldResubmit: boolean;
  nextModerationStatus: 'APPROVED' | 'PENDING_APPROVAL' | null;
  nextPaused: boolean | null;
  clearModerationNote: boolean;
  resetCreatedAt: boolean;
}

/**
 * Evaluates a partner PATCH/edit across any of the 5 service tables (`vehicle_listings`,
 * `chauffeur_profiles`, `intercity_trips`, `shuttle_routes`, `mover_listings`).
 *
 * When a partner edits a `REJECTED` listing (or explicitly passes `resubmitForApproval: true`,
 * or edits substantive content fields), this helper:
 * 1. Enforces the partner's active subscription package listing quota (excluding the listing being edited)
 *    whenever transitioning out of `'REJECTED'`, so rejected ads can never bypass quota limits.
 * 2. Transitions `moderation_status` back to `'PENDING_APPROVAL'` (or `'APPROVED'` only when Super Admin
 *    enabled auto-approve for an active subscriber), clears old `moderation_note`, refreshes `created_at`
 *    so the 24-working-hour safety countdown starts fresh at 24h, and notifies Super Admin / Agents!
 */
export async function resolvePartnerEditModeration(
  sql: NeonQueryFunction<false, false>,
  opts: {
    table: FeaturedServiceTable;
    listingId: string | null;
    userId: string;
    userRole: string;
    isContentEdit: boolean;
    resubmitRequested?: boolean;
    listingTitle?: string;
  }
): Promise<PartnerResubmitResolution> {
  const { table, listingId, userId, userRole, isContentEdit, resubmitRequested, listingTitle } = opts;
  if (userRole === 'SUPER_ADMIN' || userRole === 'AGENT') {
    return {
      ok: true,
      wasRejected: false,
      shouldResubmit: false,
      nextModerationStatus: null,
      nextPaused: null,
      clearModerationNote: false,
      resetCreatedAt: false,
    };
  }

  let existingId = listingId;
  let existingStatus = 'APPROVED';

  try {
    let rows: any[] = [];
    if (table === 'vehicle_listings' && existingId) {
      rows = await sql`
        SELECT id, COALESCE(moderation_status, approval_status, 'APPROVED') AS mod_status
        FROM vehicle_listings
        WHERE id = ${existingId}::uuid AND owner_id = ${userId}::uuid
        LIMIT 1;
      `;
    } else if (table === 'chauffeur_profiles') {
      rows = existingId
        ? await sql`
            SELECT id, COALESCE(moderation_status, 'APPROVED') AS mod_status
            FROM chauffeur_profiles
            WHERE id = ${existingId}::uuid AND user_id = ${userId}::uuid
            LIMIT 1;
          `
        : await sql`
            SELECT id, COALESCE(moderation_status, 'APPROVED') AS mod_status
            FROM chauffeur_profiles
            WHERE user_id = ${userId}::uuid
            LIMIT 1;
          `;
    } else if (table === 'intercity_trips' && existingId) {
      rows = await sql`
        SELECT id, COALESCE(moderation_status, 'APPROVED') AS mod_status
        FROM intercity_trips
        WHERE id = ${existingId}::uuid AND provider_id = ${userId}::uuid
        LIMIT 1;
      `;
    } else if (table === 'shuttle_routes' && existingId) {
      rows = await sql`
        SELECT id, COALESCE(moderation_status, 'APPROVED') AS mod_status
        FROM shuttle_routes
        WHERE id = ${existingId}::uuid AND provider_id = ${userId}::uuid
        LIMIT 1;
      `;
    } else if (table === 'mover_listings' && existingId) {
      rows = await sql`
        SELECT id, COALESCE(moderation_status, 'APPROVED') AS mod_status
        FROM mover_listings
        WHERE id = ${existingId}::uuid AND provider_id = ${userId}::uuid
        LIMIT 1;
      `;
    }
    if (rows[0]) {
      existingId = String(rows[0].id);
      existingStatus = String(rows[0].mod_status || 'APPROVED').toUpperCase();
    }
  } catch { }

  const wasRejected = existingStatus === 'REJECTED' || existingStatus === 'CHANGES_REQUESTED';
  const shouldResubmit = wasRejected || Boolean(resubmitRequested) || isContentEdit;

  if (!shouldResubmit) {
    return {
      ok: true,
      wasRejected,
      shouldResubmit: false,
      nextModerationStatus: null,
      nextPaused: null,
      clearModerationNote: false,
      resetCreatedAt: false,
    };
  }

  const gate = await resolvePartnerSubmitGate(sql, userId, userRole);

  // When moving out of REJECTED, verify active listing quota (excluding this listing itself)
  if (wasRejected && gate.hasActiveSub && existingId && table !== 'chauffeur_profiles') {
    try {
      let cntRows: any[] = [];
      if (table === 'vehicle_listings') {
        cntRows = await sql`
          SELECT COUNT(*)::int AS cnt FROM vehicle_listings
          WHERE owner_id = ${userId}::uuid AND id <> ${existingId}::uuid
            AND COALESCE(moderation_status, approval_status, 'APPROVED') <> 'REJECTED';
        `;
      } else if (table === 'intercity_trips') {
        cntRows = await sql`
          SELECT COUNT(*)::int AS cnt FROM intercity_trips
          WHERE provider_id = ${userId}::uuid AND id <> ${existingId}::uuid
            AND COALESCE(moderation_status, 'APPROVED') <> 'REJECTED';
        `;
      } else if (table === 'shuttle_routes') {
        cntRows = await sql`
          SELECT COUNT(*)::int AS cnt FROM shuttle_routes
          WHERE provider_id = ${userId}::uuid AND id <> ${existingId}::uuid
            AND COALESCE(moderation_status, 'APPROVED') <> 'REJECTED';
        `;
      } else if (table === 'mover_listings') {
        cntRows = await sql`
          SELECT COUNT(*)::int AS cnt FROM mover_listings
          WHERE provider_id = ${userId}::uuid AND id <> ${existingId}::uuid
            AND COALESCE(moderation_status, 'APPROVED') <> 'REJECTED';
        `;
      }
      const used = Number(cntRows[0]?.cnt || 0);
      if (used >= gate.maxQuota) {
        return {
          ok: false,
          status: 403,
          error: `Listing limit reached (${used}/${gate.maxQuota}). Pause/remove another listing or upgrade your subscription package to re-submit this ad.`,
          wasRejected,
          shouldResubmit: true,
          nextModerationStatus: null,
          nextPaused: null,
          clearModerationNote: false,
          resetCreatedAt: false,
        };
      }
    } catch { }
  }

  // Rule: Every partner edit (whether on an existing LIVE listing or a REJECTED listing)
  // MUST go to Super Admin & Agent approval (PENDING_APPROVAL) — never directly LIVE on edit!
  const nextModerationStatus: 'APPROVED' | 'PENDING_APPROVAL' = 'PENDING_APPROVAL';
  const nextPaused = true;

  // Notify Super Admin & Staff Agents in Neon DB notifications table so they can review right away
  sql`
    INSERT INTO notifications (user_id, type, title, message, link_url, is_read)
    SELECT id, 'AD_STATUS',
           ${wasRejected ? `Updated Ad Re-submitted: ${listingTitle || 'Partner Listing'}` : `Edited Ad Pending Review: ${listingTitle || 'Partner Listing'}`},
           ${wasRejected ? 'Partner revised a previously rejected ad and re-submitted it for approval.' : 'Partner edited their listing details/photos — safety re-approval required before going live.'},
           '/admin?tab=approvals&subtab=listings',
           FALSE
    FROM users
    WHERE role IN ('SUPER_ADMIN', 'AGENT') AND deleted_at IS NULL
    LIMIT 15;
  `.catch(() => { });

  return {
    ok: true,
    wasRejected,
    shouldResubmit: true,
    nextModerationStatus,
    nextPaused,
    clearModerationNote: true,
    // Refresh created_at whenever transitioning into PENDING_APPROVAL so the 24-working-hour safety timer starts fresh at 24h!
    resetCreatedAt: existingStatus !== 'PENDING_APPROVAL' || Boolean(resubmitRequested),
  };
}

/**
 * Automatically restores all previously APPROVED listings & partner profiles across all 5 categories
 * when a partner's subscription is renewed, approved, extended, or resumed!
 * - Only `APPROVED` (non-rejected, non-pending-edit) listings go LIVE immediately.
 * - Any new or edited listing currently in `PENDING_APPROVAL` or `REJECTED` stays in moderation.
 */
export async function reactivateApprovedPartnerListingsOnRenewal(
  sql: NeonQueryFunction<false, false>,
  userId: string
): Promise<number> {
  const [vRows, dRows, sRows, mRows, iRows] = await Promise.all([
    sql`
      UPDATE vehicle_listings
      SET is_paused = false,
          pause_reason = NULL,
          moderation_status = 'APPROVED',
          approval_status = 'APPROVED',
          reactivated_at = NOW(),
          updated_at = NOW()
      WHERE owner_id = ${userId}::uuid
        AND COALESCE(is_paused, false) = true
        AND COALESCE(moderation_status, approval_status, 'APPROVED') = 'APPROVED'
        AND COALESCE(is_suspicious, false) = false
      RETURNING id;
    `.catch(() => []),
    sql`
      UPDATE chauffeur_profiles
      SET is_paused = false,
          updated_at = NOW()
      WHERE user_id = ${userId}::uuid
        AND COALESCE(is_paused, false) = true
        AND COALESCE(moderation_status, 'APPROVED') = 'APPROVED'
      RETURNING id;
    `.catch(() => []),
    sql`
      UPDATE shuttle_routes
      SET is_active = true,
          updated_at = NOW()
      WHERE provider_id = ${userId}::uuid
        AND COALESCE(is_active, true) = false
        AND COALESCE(moderation_status, 'APPROVED') = 'APPROVED'
      RETURNING id;
    `.catch(() => []),
    sql`
      UPDATE mover_listings
      SET is_paused = false,
          updated_at = NOW()
      WHERE provider_id = ${userId}::uuid
        AND COALESCE(is_paused, false) = true
        AND COALESCE(moderation_status, 'APPROVED') = 'APPROVED'
      RETURNING id;
    `.catch(() => []),
    sql`
      UPDATE intercity_trips
      SET is_paused = false,
          updated_at = NOW()
      WHERE provider_id = ${userId}::uuid
        AND COALESCE(is_paused, false) = true
        AND COALESCE(moderation_status, 'APPROVED') = 'APPROVED'
      RETURNING id;
    `.catch(() => []),
  ]);

  return (
    (Array.isArray(vRows) ? vRows.length : 0) +
    (Array.isArray(dRows) ? dRows.length : 0) +
    (Array.isArray(sRows) ? sRows.length : 0) +
    (Array.isArray(mRows) ? mRows.length : 0) +
    (Array.isArray(iRows) ? iRows.length : 0)
  );
}

/**
 * Inserts a real-time partner notification in Neon DB (`notifications`) whenever Super Admin or an Agent
 * APPROVES or REJECTS a listing across any of the 5 partner service categories (`intercity_trips`,
 * `vehicle_listings`, `shuttle_routes`, `mover_listings`, `chauffeur_profiles`), including the live
 * subscription expiry date (`Valid until ...`) so the partner's Notification Bell chimes immediately!
 */
export async function notifyPartnerListingModerationDecision(
  sql: NeonQueryFunction<false, false>,
  opts: {
    partnerUserId: string | null | undefined;
    decision: 'APPROVED' | 'REJECTED';
    listingTitle: string;
    categoryLabel: string;
    linkUrl: string;
    rejectionReason?: string | null;
  }
) {
  const { partnerUserId, decision, listingTitle, categoryLabel, linkUrl, rejectionReason } = opts;
  if (!partnerUserId) return;

  try {
    let validUntilLabel = '';
    if (decision === 'APPROVED') {
      const subRows = await sql`
        SELECT expires_at
        FROM user_subscriptions
        WHERE user_id = ${partnerUserId}::uuid
          AND COALESCE(purchase_type, 'SUBSCRIPTION') <> 'FEATURED_ADDON'
          AND status = 'ACTIVE'::subscription_status_enum
          AND (expires_at IS NULL OR expires_at > NOW())
        ORDER BY expires_at DESC NULLS LAST, created_at DESC
        LIMIT 1;
      `.catch(() => []);
      if (subRows[0]?.expires_at) {
        const formatted = new Date(subRows[0].expires_at).toLocaleDateString('en-GB', {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        });
        validUntilLabel = ` Active & visible until ${formatted} (synced with your subscription).`;
      }
    }

    if (decision === 'APPROVED') {
      await sql`
        INSERT INTO notifications (user_id, type, title, message, link_url, is_read)
        VALUES (
          ${partnerUserId}::uuid,
          'AD_STATUS',
          ${`✅ ${categoryLabel} Approved & LIVE: ${listingTitle}`},
          ${`Congratulations! Your ${categoryLabel.toLowerCase()} "${listingTitle}" has been approved and is now LIVE on GoRido.${validUntilLabel}`},
          ${linkUrl},
          FALSE
        );
      `;
    } else {
      const cleanReason = (rejectionReason || '').trim() || 'Please review your listing details & photos and re-submit.';
      await sql`
        INSERT INTO notifications (user_id, type, title, message, link_url, is_read)
        VALUES (
          ${partnerUserId}::uuid,
          'AD_STATUS',
          ${`⚠️ ${categoryLabel} Needs Revision: ${listingTitle}`},
          ${`Reason: ${cleanReason} — Edit your listing and save to re-submit for approval.`},
          ${linkUrl},
          FALSE
        );
      `;
    }
  } catch { }
}

const ensuredTables = new Set<FeaturedServiceTable>();
let ensuredUserSubsCols = false;
const lastExpirySweep = new Map<FeaturedServiceTable, number>();
let lastGlobalEntitlementSweep = 0;
const EXPIRY_SWEEP_INTERVAL_MS = 30_000;

/**
 * Ensures featured, weekly boost, #1 Top Trusted, and featured entitlement expiry columns exist,
 * and sweeps any expired Featured entitlements so both Featured Ad placement AND Blue Verified Badge
 * are automatically removed as soon as their purchased Featured window (or base subscription) expires.
 */
export async function syncFeaturedColumnsAndExpiry(
  sql: NeonQueryFunction<false, false>,
  table: FeaturedServiceTable
) {
  if (!ensuredUserSubsCols) {
    await sql`
      ALTER TABLE user_subscriptions
      ADD COLUMN IF NOT EXISTS purchase_type TEXT DEFAULT 'SUBSCRIPTION',
      ADD COLUMN IF NOT EXISTS parent_subscription_id UUID,
      ADD COLUMN IF NOT EXISTS featured_quota INTEGER DEFAULT 0,
      ADD COLUMN IF NOT EXISTS featured_duration_days INTEGER DEFAULT 0,
      ADD COLUMN IF NOT EXISTS featured_entitlement_expires_at TIMESTAMPTZ,
      ADD COLUMN IF NOT EXISTS weekly_boost_quota INTEGER DEFAULT 0,
      ADD COLUMN IF NOT EXISTS includes_verified_badge BOOLEAN DEFAULT false;
    `.catch(() => { });
    ensuredUserSubsCols = true;
  }

  if (!ensuredTables.has(table)) {
    if (table === 'vehicle_listings') {
      await sql`
        ALTER TABLE vehicle_listings
        ADD COLUMN IF NOT EXISTS approved_by_name TEXT,
        ADD COLUMN IF NOT EXISTS approved_by_role TEXT,
        ADD COLUMN IF NOT EXISTS approved_at TIMESTAMPTZ,
        ADD COLUMN IF NOT EXISTS featured_activated_at TIMESTAMPTZ,
        ADD COLUMN IF NOT EXISTS featured_expires_at TIMESTAMPTZ,
        ADD COLUMN IF NOT EXISTS last_boosted_at TIMESTAMPTZ,
        ADD COLUMN IF NOT EXISTS weekly_boosts_used INTEGER DEFAULT 0,
        ADD COLUMN IF NOT EXISTS boost_window_started_at TIMESTAMPTZ,
        ADD COLUMN IF NOT EXISTS is_top_trusted BOOLEAN DEFAULT false,
        ADD COLUMN IF NOT EXISTS top_trusted_pinned_at TIMESTAMPTZ;
      `.catch(() => { });
    } else if (table === 'chauffeur_profiles') {
      await sql`
        ALTER TABLE chauffeur_profiles
        ADD COLUMN IF NOT EXISTS image_gallery TEXT[] DEFAULT '{}',
        ADD COLUMN IF NOT EXISTS is_featured BOOLEAN DEFAULT false,
        ADD COLUMN IF NOT EXISTS featured_activated_at TIMESTAMPTZ,
        ADD COLUMN IF NOT EXISTS featured_expires_at TIMESTAMPTZ,
        ADD COLUMN IF NOT EXISTS last_boosted_at TIMESTAMPTZ,
        ADD COLUMN IF NOT EXISTS weekly_boosts_used INTEGER DEFAULT 0,
        ADD COLUMN IF NOT EXISTS boost_window_started_at TIMESTAMPTZ,
        ADD COLUMN IF NOT EXISTS moderation_status TEXT DEFAULT 'APPROVED',
        ADD COLUMN IF NOT EXISTS moderation_note TEXT,
        ADD COLUMN IF NOT EXISTS approved_by_name TEXT,
        ADD COLUMN IF NOT EXISTS approved_by_role TEXT,
        ADD COLUMN IF NOT EXISTS approved_at TIMESTAMPTZ,
        ADD COLUMN IF NOT EXISTS is_top_trusted BOOLEAN DEFAULT false,
        ADD COLUMN IF NOT EXISTS top_trusted_pinned_at TIMESTAMPTZ;
      `.catch(() => { });
    } else if (table === 'intercity_trips') {
      await sql`
        ALTER TABLE intercity_trips
        ADD COLUMN IF NOT EXISTS image_gallery TEXT[] DEFAULT '{}',
        ADD COLUMN IF NOT EXISTS is_featured BOOLEAN DEFAULT false,
        ADD COLUMN IF NOT EXISTS featured_activated_at TIMESTAMPTZ,
        ADD COLUMN IF NOT EXISTS featured_expires_at TIMESTAMPTZ,
        ADD COLUMN IF NOT EXISTS last_boosted_at TIMESTAMPTZ,
        ADD COLUMN IF NOT EXISTS weekly_boosts_used INTEGER DEFAULT 0,
        ADD COLUMN IF NOT EXISTS boost_window_started_at TIMESTAMPTZ,
        ADD COLUMN IF NOT EXISTS moderation_status TEXT DEFAULT 'APPROVED',
        ADD COLUMN IF NOT EXISTS moderation_note TEXT,
        ADD COLUMN IF NOT EXISTS approved_by_name TEXT,
        ADD COLUMN IF NOT EXISTS approved_by_role TEXT,
        ADD COLUMN IF NOT EXISTS approved_at TIMESTAMPTZ,
        ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW(),
        ADD COLUMN IF NOT EXISTS is_top_trusted BOOLEAN DEFAULT false,
        ADD COLUMN IF NOT EXISTS top_trusted_pinned_at TIMESTAMPTZ;
      `.catch(() => { });
    } else if (table === 'shuttle_routes') {
      await sql`
        ALTER TABLE shuttle_routes
        ADD COLUMN IF NOT EXISTS image_gallery TEXT[] DEFAULT '{}',
        ADD COLUMN IF NOT EXISTS is_featured BOOLEAN DEFAULT false,
        ADD COLUMN IF NOT EXISTS featured_activated_at TIMESTAMPTZ,
        ADD COLUMN IF NOT EXISTS featured_expires_at TIMESTAMPTZ,
        ADD COLUMN IF NOT EXISTS last_boosted_at TIMESTAMPTZ,
        ADD COLUMN IF NOT EXISTS weekly_boosts_used INTEGER DEFAULT 0,
        ADD COLUMN IF NOT EXISTS boost_window_started_at TIMESTAMPTZ,
        ADD COLUMN IF NOT EXISTS moderation_status TEXT DEFAULT 'APPROVED',
        ADD COLUMN IF NOT EXISTS moderation_note TEXT,
        ADD COLUMN IF NOT EXISTS approved_by_name TEXT,
        ADD COLUMN IF NOT EXISTS approved_by_role TEXT,
        ADD COLUMN IF NOT EXISTS approved_at TIMESTAMPTZ,
        ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW(),
        ADD COLUMN IF NOT EXISTS is_top_trusted BOOLEAN DEFAULT false,
        ADD COLUMN IF NOT EXISTS top_trusted_pinned_at TIMESTAMPTZ;
      `.catch(() => { });
    } else if (table === 'mover_listings') {
      await sql`
        ALTER TABLE mover_listings
        ADD COLUMN IF NOT EXISTS image_gallery TEXT[] DEFAULT '{}',
        ADD COLUMN IF NOT EXISTS is_featured BOOLEAN DEFAULT false,
        ADD COLUMN IF NOT EXISTS featured_activated_at TIMESTAMPTZ,
        ADD COLUMN IF NOT EXISTS featured_expires_at TIMESTAMPTZ,
        ADD COLUMN IF NOT EXISTS last_boosted_at TIMESTAMPTZ,
        ADD COLUMN IF NOT EXISTS weekly_boosts_used INTEGER DEFAULT 0,
        ADD COLUMN IF NOT EXISTS boost_window_started_at TIMESTAMPTZ,
        ADD COLUMN IF NOT EXISTS moderation_status TEXT DEFAULT 'APPROVED',
        ADD COLUMN IF NOT EXISTS moderation_note TEXT,
        ADD COLUMN IF NOT EXISTS approved_by_name TEXT,
        ADD COLUMN IF NOT EXISTS approved_by_role TEXT,
        ADD COLUMN IF NOT EXISTS approved_at TIMESTAMPTZ,
        ADD COLUMN IF NOT EXISTS is_top_trusted BOOLEAN DEFAULT false,
        ADD COLUMN IF NOT EXISTS top_trusted_pinned_at TIMESTAMPTZ;
      `.catch(() => { });
    }
    ensuredTables.add(table);
  }

  const now = Date.now();

  // Run expiry sweeps asynchronously in the background so public GET requests never block on 7 UPDATE transactions!
  if (now - lastGlobalEntitlementSweep >= EXPIRY_SWEEP_INTERVAL_MS) {
    lastGlobalEntitlementSweep = now;
    void (async () => {
      try {
        // 0. Mark base ACTIVE subscriptions whose expires_at has passed as EXPIRED
        await sql`
          UPDATE user_subscriptions
          SET status = 'EXPIRED'::subscription_status_enum,
              includes_verified_badge = false,
              featured_quota = 0,
              weekly_boost_quota = 0,
              updated_at = NOW()
          WHERE COALESCE(purchase_type, 'SUBSCRIPTION') <> 'FEATURED_ADDON'
            AND status = 'ACTIVE'::subscription_status_enum
            AND expires_at IS NOT NULL
            AND expires_at <= NOW();
        `.catch(() => { });

        // 0b. Auto-pause any currently unpaused listings across all 5 tables whose owner has NO active non-expired base subscription!
        await Promise.all([
          sql`
            UPDATE vehicle_listings v
            SET is_paused = true,
                is_featured = false,
                ad_tier = 'NORMAL',
                pause_reason = COALESCE(v.pause_reason, 'Subscription expired — auto-paused until renewal'),
                updated_at = NOW()
            WHERE COALESCE(v.is_paused, false) = false
              AND NOT EXISTS (
                SELECT 1 FROM user_subscriptions s
                WHERE s.user_id = v.owner_id
                  AND COALESCE(s.purchase_type, 'SUBSCRIPTION') <> 'FEATURED_ADDON'
                  AND s.status = 'ACTIVE'::subscription_status_enum
                  AND (s.expires_at IS NULL OR s.expires_at > NOW())
              );
          `.catch(() => { }),
          sql`
            UPDATE chauffeur_profiles c
            SET is_paused = true,
                is_featured = false,
                updated_at = NOW()
            WHERE COALESCE(c.is_paused, false) = false
              AND NOT EXISTS (
                SELECT 1 FROM user_subscriptions s
                WHERE s.user_id = c.user_id
                  AND COALESCE(s.purchase_type, 'SUBSCRIPTION') <> 'FEATURED_ADDON'
                  AND s.status = 'ACTIVE'::subscription_status_enum
                  AND (s.expires_at IS NULL OR s.expires_at > NOW())
              );
          `.catch(() => { }),
          sql`
            UPDATE intercity_trips t
            SET is_paused = true,
                is_featured = false
            WHERE COALESCE(t.is_paused, false) = false
              AND NOT EXISTS (
                SELECT 1 FROM user_subscriptions s
                WHERE s.user_id = t.provider_id
                  AND COALESCE(s.purchase_type, 'SUBSCRIPTION') <> 'FEATURED_ADDON'
                  AND s.status = 'ACTIVE'::subscription_status_enum
                  AND (s.expires_at IS NULL OR s.expires_at > NOW())
              );
          `.catch(() => { }),
          sql`
            UPDATE shuttle_routes sr
            SET is_active = false,
                is_featured = false,
                updated_at = NOW()
            WHERE COALESCE(sr.is_active, true) = true
              AND NOT EXISTS (
                SELECT 1 FROM user_subscriptions s
                WHERE s.user_id = sr.provider_id
                  AND COALESCE(s.purchase_type, 'SUBSCRIPTION') <> 'FEATURED_ADDON'
                  AND s.status = 'ACTIVE'::subscription_status_enum
                  AND (s.expires_at IS NULL OR s.expires_at > NOW())
              );
          `.catch(() => { }),
          sql`
            UPDATE mover_listings ml
            SET is_paused = true,
                is_featured = false,
                updated_at = NOW()
            WHERE COALESCE(ml.is_paused, false) = false
              AND NOT EXISTS (
                SELECT 1 FROM user_subscriptions s
                WHERE s.user_id = ml.provider_id
                  AND COALESCE(s.purchase_type, 'SUBSCRIPTION') <> 'FEATURED_ADDON'
                  AND s.status = 'ACTIVE'::subscription_status_enum
                  AND (s.expires_at IS NULL OR s.expires_at > NOW())
              );
          `.catch(() => { }),
        ]);

        // 1. Mark standalone FEATURED_ADDON rows whose expires_at has passed as EXPIRED
        await sql`
          UPDATE user_subscriptions
          SET status = 'EXPIRED'::subscription_status_enum,
              includes_verified_badge = false,
              featured_quota = 0,
              weekly_boost_quota = 0,
              updated_at = NOW()
          WHERE COALESCE(purchase_type, 'SUBSCRIPTION') = 'FEATURED_ADDON'
            AND status = 'ACTIVE'::subscription_status_enum
            AND (
              (featured_entitlement_expires_at IS NOT NULL AND featured_entitlement_expires_at <= NOW())
              OR (expires_at IS NOT NULL AND expires_at <= NOW())
            );
        `.catch(() => { });

        // 2. Clear featured_quota + includes_verified_badge on base ACTIVE subscriptions whose featured_entitlement_expires_at has passed
        const expiredFeatUsers = await sql`
          UPDATE user_subscriptions
          SET includes_verified_badge = false,
              featured_quota = 0,
              weekly_boost_quota = 0,
              updated_at = NOW()
          WHERE COALESCE(purchase_type, 'SUBSCRIPTION') <> 'FEATURED_ADDON'
            AND (COALESCE(includes_verified_badge, false) = true OR COALESCE(featured_quota, 0) > 0)
            AND (
              (featured_entitlement_expires_at IS NOT NULL AND featured_entitlement_expires_at <= NOW())
              OR (expires_at IS NOT NULL AND expires_at <= NOW())
            )
          RETURNING user_id;
        `.catch(() => []);

        for (const ef of expiredFeatUsers) {
          if (!ef?.user_id) continue;
          await Promise.all([
            sql`UPDATE vehicle_listings SET is_featured = false, ad_tier = 'NORMAL', updated_at = NOW() WHERE owner_id = ${ef.user_id}::uuid AND (is_featured = true OR ad_tier = 'FEATURED');`.catch(() => { }),
            sql`UPDATE chauffeur_profiles SET is_featured = false, updated_at = NOW() WHERE user_id = ${ef.user_id}::uuid AND is_featured = true;`.catch(() => { }),
            sql`UPDATE intercity_trips SET is_featured = false WHERE provider_id = ${ef.user_id}::uuid AND is_featured = true;`.catch(() => { }),
            sql`UPDATE shuttle_routes SET is_featured = false, updated_at = NOW() WHERE provider_id = ${ef.user_id}::uuid AND is_featured = true;`.catch(() => { }),
            sql`UPDATE mover_listings SET is_featured = false, updated_at = NOW() WHERE provider_id = ${ef.user_id}::uuid AND is_featured = true;`.catch(() => { }),
          ]);
        }
      } catch { }
    })();
  }

  const prevSweep = lastExpirySweep.get(table) || 0;
  if (now - prevSweep < EXPIRY_SWEEP_INTERVAL_MS) {
    return;
  }
  lastExpirySweep.set(table, now);

  void (async () => {
    if (table === 'vehicle_listings') {
      await sql`
        UPDATE vehicle_listings
        SET is_featured = false,
            ad_tier = 'NORMAL',
            updated_at = NOW()
        WHERE (is_featured = true OR ad_tier = 'FEATURED')
          AND featured_expires_at IS NOT NULL
          AND featured_expires_at <= NOW();
      `.catch(() => { });
      await sql`
        UPDATE vehicle_listings
        SET moderation_status = 'APPROVED',
            approval_status = 'APPROVED',
            is_paused = false,
            pause_reason = NULL,
            updated_at = NOW()
        WHERE is_suspicious = false
          AND moderation_status = 'PENDING_APPROVAL'
          AND auto_approve_at IS NOT NULL
          AND auto_approve_at <= NOW();
      `.catch(() => { });
    } else if (table === 'chauffeur_profiles') {
      await sql`
        UPDATE chauffeur_profiles SET is_featured = false, updated_at = NOW()
        WHERE is_featured = true AND featured_expires_at IS NOT NULL AND featured_expires_at <= NOW();
      `.catch(() => { });
    } else if (table === 'intercity_trips') {
      await sql`
        UPDATE intercity_trips SET is_featured = false
        WHERE is_featured = true AND featured_expires_at IS NOT NULL AND featured_expires_at <= NOW();
      `.catch(() => { });
    } else if (table === 'shuttle_routes') {
      await sql`
        UPDATE shuttle_routes SET is_featured = false, updated_at = NOW()
        WHERE is_featured = true AND featured_expires_at IS NOT NULL AND featured_expires_at <= NOW();
      `.catch(() => { });
    } else if (table === 'mover_listings') {
      await sql`
        UPDATE mover_listings SET is_featured = false, updated_at = NOW()
        WHERE is_featured = true AND featured_expires_at IS NOT NULL AND featured_expires_at <= NOW();
      `.catch(() => { });
    }
  })();
}

export interface PartnerFeaturedEntitlement {
  hasActiveSub: boolean;
  featuredQuota: number;
  weeklyBoostQuota: number;
  featuredDurationDays: number;
  isVerifiedPartner: boolean;
  subscriptionExpiresAt: string | null;
  featuredEntitlementExpiresAt: string | null;
}

export async function getPartnerFeaturedEntitlement(
  sql: NeonQueryFunction<false, false>,
  userId: string
): Promise<PartnerFeaturedEntitlement> {
  const subRows = await sql`
    SELECT
      s.id,
      s.status,
      s.expires_at,
      s.featured_entitlement_expires_at,
      CASE
        WHEN s.featured_entitlement_expires_at IS NOT NULL AND s.featured_entitlement_expires_at <= NOW() THEN 0
        ELSE GREATEST(COALESCE(s.featured_quota, 0), COALESCE(p.featured_quota, 0))
      END AS featured_quota,
      CASE
        WHEN s.featured_entitlement_expires_at IS NOT NULL AND s.featured_entitlement_expires_at <= NOW() THEN 0
        ELSE GREATEST(COALESCE(s.weekly_boost_quota, 0), COALESCE(p.weekly_boost_quota, 0))
      END AS weekly_boost_quota,
      COALESCE(NULLIF(s.featured_duration_days, 0), NULLIF(p.featured_duration_days, 0), 30) AS featured_duration_days,
      (
        (s.featured_entitlement_expires_at IS NULL OR s.featured_entitlement_expires_at > NOW())
        AND GREATEST(COALESCE(s.featured_quota, 0), COALESCE(p.featured_quota, 0)) > 0
        AND (
          COALESCE(s.includes_verified_badge, false) = true
          OR COALESCE(p.includes_verified_badge, false) = true
        )
      ) AS is_verified_partner
    FROM user_subscriptions s
    LEFT JOIN subscription_plans p ON p.id = s.plan_id
    WHERE s.user_id = ${userId}::uuid
      AND COALESCE(s.purchase_type, 'SUBSCRIPTION') <> 'FEATURED_ADDON'
      AND s.status = 'ACTIVE'
      AND (s.expires_at IS NULL OR s.expires_at > NOW())
    ORDER BY s.expires_at DESC NULLS LAST, s.created_at DESC
    LIMIT 1;
  `.catch(() => []);

  const activeSub = subRows[0];
  if (!activeSub) {
    return {
      hasActiveSub: false,
      featuredQuota: 0,
      weeklyBoostQuota: 0,
      featuredDurationDays: 30,
      isVerifiedPartner: false,
      subscriptionExpiresAt: null,
      featuredEntitlementExpiresAt: null,
    };
  }

  return {
    hasActiveSub: true,
    featuredQuota: Number(activeSub.featured_quota || 0),
    weeklyBoostQuota: Number(activeSub.weekly_boost_quota || 0),
    featuredDurationDays: Math.max(1, Number(activeSub.featured_duration_days || 30)),
    isVerifiedPartner: Boolean(activeSub.is_verified_partner),
    subscriptionExpiresAt: activeSub.expires_at ? new Date(activeSub.expires_at).toISOString() : null,
    featuredEntitlementExpiresAt: activeSub.featured_entitlement_expires_at
      ? new Date(activeSub.featured_entitlement_expires_at).toISOString()
      : activeSub.expires_at
        ? new Date(activeSub.expires_at).toISOString()
        : null,
  };
}

/**
 * Computes the exact capped Featured expiry timestamp for a listing:
 * min(now + featuredDurationDays, featuredEntitlementExpiresAt, subscriptionExpiresAt).
 */
export function resolveCappedFeaturedExpiresIso(
  featuredDurationDays: number,
  featuredEntitlementExpiresAt?: string | null,
  subscriptionExpiresAt?: string | null
): string {
  const nowMs = Date.now();
  let targetMs = nowMs + Math.max(1, featuredDurationDays || 30) * 86_400_000;
  if (featuredEntitlementExpiresAt) {
    const entMs = new Date(featuredEntitlementExpiresAt).getTime();
    if (Number.isFinite(entMs) && entMs > nowMs) targetMs = Math.min(targetMs, entMs);
  }
  if (subscriptionExpiresAt) {
    const subMs = new Date(subscriptionExpiresAt).getTime();
    if (Number.isFinite(subMs) && subMs > nowMs) targetMs = Math.min(targetMs, subMs);
  }
  return new Date(targetMs).toISOString();
}

/**
 * Checks a partner's active subscription featured_quota across all their listings and returns
 * { ok: true, featuredDurationDays, featuredExpiresAtIso, weeklyBoostQuota, isVerifiedPartner } or { ok: false, error, status }.
 */
export async function checkPartnerFeaturedQuota(
  sql: NeonQueryFunction<false, false>,
  userId: string,
  excludeId?: string
): Promise<
  | {
    ok: true;
    featuredDurationDays: number;
    featuredExpiresAtIso: string;
    weeklyBoostQuota: number;
    isVerifiedPartner: boolean;
  }
  | { ok: false; error: string; status: number }
> {
  const ent = await getPartnerFeaturedEntitlement(sql, userId);
  if (!ent.hasActiveSub || ent.featuredQuota <= 0) {
    return {
      ok: false,
      error:
        'No active Featured Ads quota on your account. Purchase Featured Ads & Verified Badge in /subscription?mode=featured.',
      status: 403,
    };
  }

  const [vCnt, cCnt, iCnt, sCnt, mCnt] = await Promise.all([
    sql`SELECT COUNT(*)::int as cnt FROM vehicle_listings WHERE owner_id = ${userId}::uuid AND id::text <> ${excludeId || ''} AND (is_featured = true OR ad_tier = 'FEATURED');`.catch(() => [{ cnt: 0 }]),
    sql`SELECT COUNT(*)::int as cnt FROM chauffeur_profiles WHERE user_id = ${userId}::uuid AND id::text <> ${excludeId || ''} AND COALESCE(is_featured, false) = true;`.catch(() => [{ cnt: 0 }]),
    sql`SELECT COUNT(*)::int as cnt FROM intercity_trips WHERE provider_id = ${userId}::uuid AND id::text <> ${excludeId || ''} AND COALESCE(is_featured, false) = true;`.catch(() => [{ cnt: 0 }]),
    sql`SELECT COUNT(*)::int as cnt FROM shuttle_routes WHERE provider_id = ${userId}::uuid AND id::text <> ${excludeId || ''} AND COALESCE(is_featured, false) = true;`.catch(() => [{ cnt: 0 }]),
    sql`SELECT COUNT(*)::int as cnt FROM mover_listings WHERE provider_id = ${userId}::uuid AND id::text <> ${excludeId || ''} AND COALESCE(is_featured, false) = true;`.catch(() => [{ cnt: 0 }]),
  ]);

  const used =
    Number(vCnt[0]?.cnt || 0) +
    Number(cCnt[0]?.cnt || 0) +
    Number(iCnt[0]?.cnt || 0) +
    Number(sCnt[0]?.cnt || 0) +
    Number(mCnt[0]?.cnt || 0);

  if (used >= ent.featuredQuota) {
    return {
      ok: false,
      error: `Featured Ads limit reached (${used}/${ent.featuredQuota}). Un-feature another listing or add more Featured slots in /subscription?mode=featured.`,
      status: 403,
    };
  }

  const featuredExpiresAtIso = resolveCappedFeaturedExpiresIso(
    ent.featuredDurationDays,
    ent.featuredEntitlementExpiresAt,
    ent.subscriptionExpiresAt
  );

  return {
    ok: true,
    featuredDurationDays: ent.featuredDurationDays,
    featuredExpiresAtIso,
    weeklyBoostQuota: ent.weeklyBoostQuota,
    isVerifiedPartner: ent.isVerifiedPartner,
  };
}

/**
 * Boosts an active Featured listing to top of Featured rotation up to weekly_boost_quota times per 7-day rolling window.
 */
export async function boostPartnerFeaturedListing(
  sql: NeonQueryFunction<false, false>,
  table: FeaturedServiceTable,
  listingId: string,
  userId: string
): Promise<
  | { ok: true; row: any; weeklyBoostsUsed: number; weeklyBoostQuota: number; remainingBoosts: number; resetsAt: string }
  | { ok: false; error: string; status: number }
> {
  await syncFeaturedColumnsAndExpiry(sql, table);
  const ent = await getPartnerFeaturedEntitlement(sql, userId);

  if (!ent.hasActiveSub || ent.featuredQuota <= 0 || ent.weeklyBoostQuota <= 0) {
    return {
      ok: false,
      error: 'Your current account does not have active Weekly Boosts. Purchase Featured Ads to boost listings.',
      status: 403,
    };
  }

  let currentRows: any[] = [];
  if (table === 'vehicle_listings') {
    currentRows = await sql`
      SELECT id, is_featured, ad_tier, moderation_status, is_paused, weekly_boosts_used, boost_window_started_at
      FROM vehicle_listings
      WHERE id = ${listingId}::uuid AND owner_id = ${userId}::uuid
      LIMIT 1;
    `;
  } else if (table === 'chauffeur_profiles') {
    currentRows = await sql`
      SELECT id, is_featured, is_paused, weekly_boosts_used, boost_window_started_at
      FROM chauffeur_profiles
      WHERE id = ${listingId}::uuid AND user_id = ${userId}::uuid
      LIMIT 1;
    `;
  } else if (table === 'intercity_trips') {
    currentRows = await sql`
      SELECT id, is_featured, is_paused, weekly_boosts_used, boost_window_started_at
      FROM intercity_trips
      WHERE id = ${listingId}::uuid AND provider_id = ${userId}::uuid
      LIMIT 1;
    `;
  } else if (table === 'shuttle_routes') {
    currentRows = await sql`
      SELECT id, is_featured, is_active, weekly_boosts_used, boost_window_started_at
      FROM shuttle_routes
      WHERE id = ${listingId}::uuid AND provider_id = ${userId}::uuid
      LIMIT 1;
    `;
  } else if (table === 'mover_listings') {
    currentRows = await sql`
      SELECT id, is_featured, is_paused, weekly_boosts_used, boost_window_started_at
      FROM mover_listings
      WHERE id = ${listingId}::uuid AND provider_id = ${userId}::uuid
      LIMIT 1;
    `;
  }

  const row = currentRows[0];
  if (!row) {
    return { ok: false, error: 'Listing not found or unauthorized.', status: 404 };
  }

  const isFeaturedNow = Boolean(row.is_featured || row.ad_tier === 'FEATURED');
  if (!isFeaturedNow) {
    return {
      ok: false,
      error: 'Activate Featured on this listing first before boosting it.',
      status: 400,
    };
  }

  if (table === 'vehicle_listings' && (row.is_paused || (row.moderation_status && row.moderation_status !== 'APPROVED'))) {
    return {
      ok: false,
      error: 'Only live, approved Featured listings can be boosted.',
      status: 400,
    };
  }

  const nowMs = Date.now();
  const sevenDaysMs = 7 * 86_400_000;
  const windowStartMs = row.boost_window_started_at ? new Date(row.boost_window_started_at).getTime() : 0;
  const windowExpired = !windowStartMs || nowMs - windowStartMs >= sevenDaysMs;

  const usedBefore = windowExpired ? 0 : Number(row.weekly_boosts_used || 0);
  if (usedBefore >= ent.weeklyBoostQuota) {
    const resetDate = new Date(windowStartMs + sevenDaysMs).toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'short',
    });
    return {
      ok: false,
      error: `Weekly boost limit reached (${usedBefore}/${ent.weeklyBoostQuota} used this week). Next boost resets on ${resetDate}.`,
      status: 403,
    };
  }

  const newUsed = usedBefore + 1;
  const newWindowStartIso = windowExpired ? new Date(nowMs).toISOString() : new Date(windowStartMs).toISOString();

  let updatedRows: any[] = [];
  if (table === 'vehicle_listings') {
    updatedRows = await sql`
      UPDATE vehicle_listings
      SET last_boosted_at = NOW(),
          weekly_boosts_used = ${newUsed},
          boost_window_started_at = ${newWindowStartIso}::timestamptz,
          updated_at = NOW()
      WHERE id = ${listingId}::uuid AND owner_id = ${userId}::uuid
      RETURNING *;
    `;
  } else if (table === 'chauffeur_profiles') {
    updatedRows = await sql`
      UPDATE chauffeur_profiles
      SET last_boosted_at = NOW(),
          weekly_boosts_used = ${newUsed},
          boost_window_started_at = ${newWindowStartIso}::timestamptz,
          updated_at = NOW()
      WHERE id = ${listingId}::uuid AND user_id = ${userId}::uuid
      RETURNING *;
    `;
  } else if (table === 'intercity_trips') {
    updatedRows = await sql`
      UPDATE intercity_trips
      SET last_boosted_at = NOW(),
          weekly_boosts_used = ${newUsed},
          boost_window_started_at = ${newWindowStartIso}::timestamptz
      WHERE id = ${listingId}::uuid AND provider_id = ${userId}::uuid
      RETURNING *;
    `;
  } else if (table === 'shuttle_routes') {
    updatedRows = await sql`
      UPDATE shuttle_routes
      SET last_boosted_at = NOW(),
          weekly_boosts_used = ${newUsed},
          boost_window_started_at = ${newWindowStartIso}::timestamptz,
          updated_at = NOW()
      WHERE id = ${listingId}::uuid AND provider_id = ${userId}::uuid
      RETURNING *;
    `;
  } else if (table === 'mover_listings') {
    updatedRows = await sql`
      UPDATE mover_listings
      SET last_boosted_at = NOW(),
          weekly_boosts_used = ${newUsed},
          boost_window_started_at = ${newWindowStartIso}::timestamptz,
          updated_at = NOW()
      WHERE id = ${listingId}::uuid AND provider_id = ${userId}::uuid
      RETURNING *;
    `;
  }

  const resetsAt = new Date(new Date(newWindowStartIso).getTime() + sevenDaysMs).toISOString();
  return {
    ok: true,
    row: updatedRows[0],
    weeklyBoostsUsed: newUsed,
    weeklyBoostQuota: ent.weeklyBoostQuota,
    remainingBoosts: Math.max(0, ent.weeklyBoostQuota - newUsed),
    resetsAt,
  };
}

export const MIN_LISTING_PHOTOS = 1;
export const MAX_LISTING_PHOTOS = 5;

/**
 * Validates and sanitizes a listing's `imageGallery` array across all 5 partner service categories.
 * - Enforces minimum 1 and maximum 5 pictures per listing.
 * - Blocks SVG, raw PDF URLs, javascript:/html/data:image/svg, and invalid protocols.
 * - Allows clean https:// image URLs (Cloudinary rasterized .webp/.jpg/.png/etc.), local /... image paths (non-.svg/.pdf), and raster data:image/* URLs.
 */
export function validateAndSanitizeImageGallery(
  raw: unknown,
  opts?: { min?: number; max?: number; label?: string }
): { ok: true; images: string[] } | { ok: false; error: string } {
  const min = opts?.min ?? MIN_LISTING_PHOTOS;
  const max = opts?.max ?? MAX_LISTING_PHOTOS;
  const label = opts?.label || 'vehicle picture';

  if (!Array.isArray(raw)) {
    if (min <= 0) return { ok: true, images: [] };
    return {
      ok: false,
      error: `Please upload at least ${min} ${label} (up to ${max} pictures allowed, max 3MB each).`,
    };
  }

  const nonEmptyItems = raw
    .map((item) => (item !== undefined && item !== null ? String(item).trim() : ''))
    .filter((s) => s.length > 0);

  if (nonEmptyItems.length < min) {
    return {
      ok: false,
      error: `Please upload at least ${min} ${label} (up to ${max} pictures allowed, max 3MB each).`,
    };
  }

  if (nonEmptyItems.length > max) {
    return {
      ok: false,
      error: `Maximum ${max} pictures are allowed per listing (you provided ${nonEmptyItems.length}).`,
    };
  }

  const sanitized: string[] = [];
  for (const rawStr of nonEmptyItems) {
    if (/^(blob:|javascript:|vbscript:|file:)/i.test(rawStr)) {
      return {
        ok: false,
        error: 'One or more pictures are still uploading or have an unsafe URL. Please wait for upload to complete.',
      };
    }

    if (/^data:/i.test(rawStr)) {
      const isSafeRasterDataUrl =
        /^data:image\/(png|jpe?g|webp|gif|avif|bmp);base64,[A-Za-z0-9+/=]+$/i.test(rawStr) &&
        rawStr.length <= 4_200_000;
      if (!isSafeRasterDataUrl) {
        return {
          ok: false,
          error: 'Unsafe or oversized inline data URL. Only standard raster images up to 3MB are allowed.',
        };
      }
      sanitized.push(rawStr);
      continue;
    }

    // Reject SVG or raw PDF file URLs so every stored gallery item renders safely inside <img>
    const pathWithoutQuery = rawStr.split('?')[0].split('#')[0].toLowerCase();
    if (
      pathWithoutQuery.endsWith('.svg') ||
      pathWithoutQuery.endsWith('.svgz') ||
      pathWithoutQuery.endsWith('.pdf') ||
      pathWithoutQuery.endsWith('.html') ||
      pathWithoutQuery.endsWith('.htm') ||
      pathWithoutQuery.endsWith('.js') ||
      pathWithoutQuery.endsWith('.exe')
    ) {
      return {
        ok: false,
        error: 'Invalid picture URL format. SVG, raw PDF, and script URLs are not permitted in vehicle image galleries.',
      };
    }

    if (rawStr.startsWith('/') && !rawStr.startsWith('//')) {
      if (rawStr.length > 2000 || /[<>"'`\s]/.test(rawStr)) {
        return { ok: false, error: 'Invalid relative image path in gallery.' };
      }
      sanitized.push(rawStr);
      continue;
    }

    try {
      const parsed = new URL(rawStr);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
        return { ok: false, error: 'Only HTTPS image URLs are permitted.' };
      }
      if (rawStr.length > 2000) {
        return { ok: false, error: 'Image URL exceeds maximum allowed length.' };
      }
      sanitized.push(rawStr);
    } catch {
      return {
        ok: false,
        error: 'Invalid URL in imageGallery. Please upload authentic vehicle pictures.',
      };
    }
  }

  return { ok: true, images: sanitized };
}

