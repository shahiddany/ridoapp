import { NextRequest, NextResponse } from 'next/server';
import { ensureLegacyUserRow } from '@/lib/legacyUserMirror';
import { getNeonSqlClient } from '@/lib/db';
import { getSessionFromRequest } from '@/lib/session';
import { logAuditEvent } from '@/lib/auditLogServer';
import { getClientIp } from '@/lib/rateLimit';
import {
  NO_STORE_HEADERS,
  jsonError,
  safeApiError,
  requireSession,
  requireRoles,
  validateCsrfOrigin,
  isValidUuid,
  hasStaffPermission,
  sanitizePlainText,
  sanitizeSafeUrl,
  parseIntInRange,
  parseEnum,
} from '@/lib/apiSecurity';
import { TID_PENDING_MARKER, isPendingTransactionRef } from '@/lib/paymentSlipOcr';
import {
  normalizeFeaturedAddonPolicy,
  reactivateApprovedPartnerListingsOnRenewal,
} from '@/lib/featuredHelper';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const VALID_SUB_ACTIONS = ['APPROVE', 'REJECT', 'EXTEND', 'PAUSE', 'RESUME', 'UPDATE_TID'] as const;

function normalizeSubmittedTid(raw: unknown): string {
  const cleaned = sanitizePlainText(raw, 180).trim().toUpperCase();
  if (!cleaned || isPendingTransactionRef(cleaned)) return '';
  return cleaned;
}

function sanitizeSlipUrlsInput(rawSingle: unknown, rawList: unknown): {
  primarySlip: string | null;
  allSlips: string[];
} {
  const urls: string[] = [];
  const pushOne = (v: unknown) => {
    if (v === undefined || v === null) return;
    const str = String(v).trim();
    if (!str) return;
    const clean = str.startsWith('data:image/') ? str : sanitizeSafeUrl(str, 1000);
    if (clean && !urls.includes(clean)) urls.push(clean);
  };
  if (Array.isArray(rawList)) {
    for (const item of rawList.slice(0, 6)) pushOne(item);
  }
  pushOne(rawSingle);
  return {
    primarySlip: urls[0] || null,
    allSlips: urls,
  };
}

/**
 * GET /api/subscriptions - Plans, payment methods, user/admin subscriptions, and staff duplicate TID check
 */
export async function GET(req: NextRequest) {
  try {
    const session = await getSessionFromRequest(req);
    const sql = getNeonSqlClient();

    // Staff-only instant Transaction ID duplicate check against Neon DB (user_subscriptions + subscription_payments)
    const checkTidRaw = req.nextUrl.searchParams.get('checkTid');
    if (checkTidRaw !== null) {
      if (!session || (session.role !== 'SUPER_ADMIN' && session.role !== 'AGENT')) {
        return jsonError('Forbidden: Staff authentication required to check Transaction IDs.', 403);
      }
      const excludeSubId = req.nextUrl.searchParams.get('excludeSubId');
      const normalizedCheck = normalizeSubmittedTid(checkTidRaw);
      if (!normalizedCheck || normalizedCheck.length < 4) {
        return jsonError('Please enter at least 4 characters to check Transaction ID in database.', 400);
      }

      const individualTokens = normalizedCheck
        .split(/\s*\+\s*|\s*,\s*/)
        .map((t) => t.trim())
        .filter((t) => t && !isPendingTransactionRef(t));

      const matches: Array<{
        matchedTid: string;
        subscriptionId: string;
        status: string;
        planName: string;
        amountPkr: number;
        paymentMode: string;
        partnerName: string;
        partnerPhone: string;
        createdAt: string;
      }> = [];
      const seenSubIds = new Set<string>();

      for (const token of individualTokens) {
        const subRows = await sql`
          SELECT s.id, s.status, s.plan_name, s.amount_paid_pkr, s.payment_mode, s.payment_reference, s.created_at,
                 u.full_name, u.business_name, u.phone
          FROM user_subscriptions s
          LEFT JOIN users u ON u.id = s.user_id
          WHERE (${isValidUuid(excludeSubId) ? excludeSubId : null}::uuid IS NULL OR s.id <> ${isValidUuid(excludeSubId) ? excludeSubId : null}::uuid)
            AND s.status <> 'REJECTED'::subscription_status_enum
            AND (
              UPPER(TRIM(COALESCE(s.payment_reference, ''))) = ${token}
              OR UPPER(TRIM(COALESCE(s.payment_reference, ''))) LIKE ${token + ' +%'}
              OR UPPER(TRIM(COALESCE(s.payment_reference, ''))) LIKE ${'%+ ' + token}
              OR UPPER(TRIM(COALESCE(s.payment_reference, ''))) LIKE ${'%+ ' + token + ' +%'}
            )
          ORDER BY s.created_at DESC
          LIMIT 10;
        `.catch(() => []);

        for (const r of subRows) {
          const sid = String(r.id);
          if (seenSubIds.has(sid)) continue;
          seenSubIds.add(sid);
          matches.push({
            matchedTid: token,
            subscriptionId: sid,
            status: String(r.status || 'ACTIVE'),
            planName: String(r.plan_name || 'Subscription'),
            amountPkr: Number(r.amount_paid_pkr || 0),
            paymentMode: String(r.payment_mode || 'Bank Transfer'),
            partnerName: String(r.business_name || r.full_name || 'Partner'),
            partnerPhone: String(r.phone || 'N/A'),
            createdAt: r.created_at ? new Date(r.created_at).toISOString() : new Date().toISOString(),
          });
        }
      }

      return NextResponse.json(
        {
          success: true,
          tid: normalizedCheck,
          isDuplicate: matches.length > 0,
          matches,
        },
        { headers: NO_STORE_HEADERS }
      );
    }

    const [plans, paymentMethods] = await Promise.all([
      sql`
        SELECT * FROM subscription_plans
        WHERE is_active = true
        ORDER BY display_order ASC, price_pkr ASC;
      `,
      sql`
        SELECT id, method_key, method_type, title, account_title, account_number, iban, bank_name, instructions, is_active
        FROM payment_methods
        WHERE is_active = true
        ORDER BY title ASC;
      `.catch(() => []),
    ]);

    let subscriptions: any[] = [];
    let freeTrialPolicy: any = { enabled: false, mode: 'DISABLED', afterDays: 3, allowedUserIds: [] };
    let featuredAddonPolicy: any = normalizeFeaturedAddonPolicy(null);
    let freeTrialUsed = false;

    try {
      const policyRows = await sql`
        SELECT key, value FROM system_settings WHERE key IN ('free_trial_policy', 'featured_addon_policy');
      `;
      for (const r of policyRows) {
        if (r.key === 'free_trial_policy' && r.value) freeTrialPolicy = r.value;
        if (r.key === 'featured_addon_policy' && r.value) {
          featuredAddonPolicy = normalizeFeaturedAddonPolicy(r.value);
        }
      }
    } catch {}

    if (session && isValidUuid(session.id)) {
      const isStaff = session.role === 'SUPER_ADMIN' || session.role === 'AGENT';

      if (!isStaff) {
        await sql`
          ALTER TABLE user_subscriptions
          ADD COLUMN IF NOT EXISTS purchase_type TEXT DEFAULT 'SUBSCRIPTION',
          ADD COLUMN IF NOT EXISTS parent_subscription_id UUID,
          ADD COLUMN IF NOT EXISTS has_been_extended BOOLEAN DEFAULT false,
          ADD COLUMN IF NOT EXISTS extended_days_total INTEGER DEFAULT 0,
          ADD COLUMN IF NOT EXISTS featured_quota INTEGER DEFAULT 0,
          ADD COLUMN IF NOT EXISTS featured_duration_days INTEGER DEFAULT 0,
          ADD COLUMN IF NOT EXISTS featured_entitlement_expires_at TIMESTAMPTZ,
          ADD COLUMN IF NOT EXISTS weekly_boost_quota INTEGER DEFAULT 0,
          ADD COLUMN IF NOT EXISTS includes_verified_badge BOOLEAN DEFAULT false,
          ADD COLUMN IF NOT EXISTS payment_slip_urls TEXT[] DEFAULT '{}';
        `.catch(() => {});

        // 0. Auto-expire Featured Ads & Blue Verified Badge entitlement when featured_entitlement_expires_at passes (while keeping base subscription active!)
        const expiredFeaturedOnly = await sql`
          UPDATE user_subscriptions
          SET includes_verified_badge = false,
              featured_quota = 0,
              weekly_boost_quota = 0,
              updated_at = NOW()
          WHERE user_id = ${session.id}::uuid
            AND COALESCE(purchase_type, 'SUBSCRIPTION') <> 'FEATURED_ADDON'
            AND status = 'ACTIVE'::subscription_status_enum
            AND (COALESCE(includes_verified_badge, false) = true OR COALESCE(featured_quota, 0) > 0)
            AND featured_entitlement_expires_at IS NOT NULL
            AND featured_entitlement_expires_at <= NOW()
          RETURNING id;
        `.catch(() => []);

        await sql`
          UPDATE user_subscriptions
          SET status = 'EXPIRED'::subscription_status_enum,
              includes_verified_badge = false,
              featured_quota = 0,
              weekly_boost_quota = 0,
              updated_at = NOW()
          WHERE user_id = ${session.id}::uuid
            AND COALESCE(purchase_type, 'SUBSCRIPTION') = 'FEATURED_ADDON'
            AND status = 'ACTIVE'::subscription_status_enum
            AND (
              (featured_entitlement_expires_at IS NOT NULL AND featured_entitlement_expires_at <= NOW())
              OR (expires_at IS NOT NULL AND expires_at <= NOW())
            );
        `.catch(() => {});

        if (expiredFeaturedOnly.length > 0) {
          await Promise.all([
            sql`UPDATE vehicle_listings SET is_featured = false, ad_tier = 'NORMAL', updated_at = NOW() WHERE owner_id = ${session.id}::uuid AND (is_featured = true OR ad_tier = 'FEATURED');`.catch(() => {}),
            sql`UPDATE chauffeur_profiles SET is_featured = false, updated_at = NOW() WHERE user_id = ${session.id}::uuid AND COALESCE(is_featured, false) = true;`.catch(() => {}),
            sql`UPDATE shuttle_routes SET is_featured = false, updated_at = NOW() WHERE provider_id = ${session.id}::uuid AND COALESCE(is_featured, false) = true;`.catch(() => {}),
            sql`UPDATE mover_listings SET is_featured = false, updated_at = NOW() WHERE provider_id = ${session.id}::uuid AND COALESCE(is_featured, false) = true;`.catch(() => {}),
            sql`UPDATE intercity_trips SET is_featured = false WHERE provider_id = ${session.id}::uuid AND COALESCE(is_featured, false) = true;`.catch(() => {}),
          ]);
        }

        // 1. Auto-expire base subscriptions whose expires_at has passed & pause all partner listings/profiles
        const expiredNow = await sql`
          UPDATE user_subscriptions
          SET status = 'EXPIRED'::subscription_status_enum,
              includes_verified_badge = false,
              featured_quota = 0,
              weekly_boost_quota = 0,
              updated_at = NOW()
          WHERE user_id = ${session.id}::uuid
            AND COALESCE(purchase_type, 'SUBSCRIPTION') <> 'FEATURED_ADDON'
            AND status = 'ACTIVE'::subscription_status_enum
            AND expires_at IS NOT NULL
            AND expires_at <= NOW()
          RETURNING id, plan_name;
        `.catch(() => []);

        if (expiredNow.length > 0) {
          await Promise.all([
            sql`UPDATE vehicle_listings SET is_paused = true, pause_reason = 'Subscription Expired — Renew to Reactivate', updated_at = NOW() WHERE owner_id = ${session.id}::uuid AND is_paused = false;`.catch(() => {}),
            sql`UPDATE chauffeur_profiles SET is_paused = true, updated_at = NOW() WHERE user_id = ${session.id}::uuid AND COALESCE(is_paused, false) = false;`.catch(() => {}),
            sql`UPDATE shuttle_routes SET is_active = false, updated_at = NOW() WHERE provider_id = ${session.id}::uuid AND is_active = true;`.catch(() => {}),
            sql`UPDATE mover_listings SET is_paused = true, updated_at = NOW() WHERE provider_id = ${session.id}::uuid AND COALESCE(is_paused, false) = false;`.catch(() => {}),
            sql`UPDATE intercity_trips SET is_paused = true, updated_at = NOW() WHERE provider_id = ${session.id}::uuid AND COALESCE(is_paused, false) = false;`.catch(() => {}),
            sql`
              INSERT INTO notifications (user_id, type, title, message, link_url, is_read)
              VALUES (
                ${session.id}::uuid,
                'SUBSCRIPTION_EXPIRING',
                'Subscription Expired — Listings & Profile Paused ⚠️',
                ${`Your "${expiredNow[0].plan_name || 'Partner'}" plan has expired. Your listings and profile have been paused until you renew.`},
                '/subscription',
                FALSE
              );
            `.catch(() => {}),
          ]);
        }
      }

      if (isStaff) {
        // Global staff sweep: auto-expire overdue Featured entitlements & partner base subscriptions
        try {
          const globalExpiredFeat = await sql`
            UPDATE user_subscriptions
            SET includes_verified_badge = false,
                featured_quota = 0,
                weekly_boost_quota = 0,
                updated_at = NOW()
            WHERE COALESCE(purchase_type, 'SUBSCRIPTION') <> 'FEATURED_ADDON'
              AND status = 'ACTIVE'::subscription_status_enum
              AND (COALESCE(includes_verified_badge, false) = true OR COALESCE(featured_quota, 0) > 0)
              AND featured_entitlement_expires_at IS NOT NULL
              AND featured_entitlement_expires_at <= NOW()
            RETURNING user_id;
          `.catch(() => []);
          for (const ef of globalExpiredFeat) {
            await Promise.all([
              sql`UPDATE vehicle_listings SET is_featured = false, ad_tier = 'NORMAL', updated_at = NOW() WHERE owner_id = ${ef.user_id}::uuid AND (is_featured = true OR ad_tier = 'FEATURED');`.catch(() => {}),
              sql`UPDATE chauffeur_profiles SET is_featured = false, updated_at = NOW() WHERE user_id = ${ef.user_id}::uuid AND COALESCE(is_featured, false) = true;`.catch(() => {}),
              sql`UPDATE shuttle_routes SET is_featured = false, updated_at = NOW() WHERE provider_id = ${ef.user_id}::uuid AND COALESCE(is_featured, false) = true;`.catch(() => {}),
              sql`UPDATE mover_listings SET is_featured = false, updated_at = NOW() WHERE provider_id = ${ef.user_id}::uuid AND COALESCE(is_featured, false) = true;`.catch(() => {}),
              sql`UPDATE intercity_trips SET is_featured = false WHERE provider_id = ${ef.user_id}::uuid AND COALESCE(is_featured, false) = true;`.catch(() => {}),
            ]);
          }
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
          `.catch(() => {});

          const globalExpired = await sql`
            UPDATE user_subscriptions
            SET status = 'EXPIRED'::subscription_status_enum,
                includes_verified_badge = false,
                featured_quota = 0,
                weekly_boost_quota = 0,
                updated_at = NOW()
            WHERE COALESCE(purchase_type, 'SUBSCRIPTION') <> 'FEATURED_ADDON'
              AND status = 'ACTIVE'::subscription_status_enum
              AND expires_at IS NOT NULL
              AND expires_at <= NOW()
            RETURNING id, user_id, plan_name;
          `.catch(() => []);
          for (const exp of globalExpired) {
            await Promise.all([
              sql`UPDATE vehicle_listings SET is_paused = true, pause_reason = 'Subscription Expired — Renew to Reactivate', updated_at = NOW() WHERE owner_id = ${exp.user_id}::uuid AND is_paused = false;`.catch(() => {}),
              sql`UPDATE chauffeur_profiles SET is_paused = true, updated_at = NOW() WHERE user_id = ${exp.user_id}::uuid AND COALESCE(is_paused, false) = false;`.catch(() => {}),
              sql`UPDATE shuttle_routes SET is_active = false, updated_at = NOW() WHERE provider_id = ${exp.user_id}::uuid AND is_active = true;`.catch(() => {}),
              sql`UPDATE mover_listings SET is_paused = true, updated_at = NOW() WHERE provider_id = ${exp.user_id}::uuid AND COALESCE(is_paused, false) = false;`.catch(() => {}),
              sql`UPDATE intercity_trips SET is_paused = true, updated_at = NOW() WHERE provider_id = ${exp.user_id}::uuid AND COALESCE(is_paused, false) = false;`.catch(() => {}),
              sql`
                INSERT INTO notifications (user_id, type, title, message, link_url, is_read)
                VALUES (
                  ${exp.user_id}::uuid,
                  'SUBSCRIPTION_EXPIRING',
                  'Subscription Expired — Listings & Profile Paused ⚠️',
                  ${`Your "${exp.plan_name || 'Partner'}" plan has expired. Renew now to reactivate your listings.`},
                  '/subscription',
                  FALSE
                );
              `.catch(() => {}),
            ]);
          }

          const expiringSoonRows = await sql`
            SELECT id, user_id, plan_name, expires_at
            FROM user_subscriptions
            WHERE status = 'ACTIVE'::subscription_status_enum
              AND expires_at IS NOT NULL
              AND expires_at > NOW()
              AND expires_at <= NOW() + INTERVAL '2 days'
              AND (expiry_reminder_sent_at IS NULL OR expiry_reminder_sent_at < NOW() - INTERVAL '24 hours')
            LIMIT 50;
          `.catch(() => []);
          for (const es of expiringSoonRows) {
            const expStr = new Date(es.expires_at).toLocaleDateString('en-GB', {
              day: 'numeric',
              month: 'short',
              year: 'numeric',
            });
            await sql`
              UPDATE user_subscriptions SET expiry_reminder_sent_at = NOW() WHERE id = ${es.id}::uuid;
            `.catch(() => {});
            await sql`
              INSERT INTO notifications (user_id, type, title, message, link_url, is_read)
              VALUES (
                ${es.user_id}::uuid,
                'SUBSCRIPTION_EXPIRING',
                '⚠️ Plan Expiring Within 48 Hours',
                ${`Your subscription (${es.plan_name || 'Partner Plan'}) expires on ${expStr}. Renew early so your listings & profile stay live!`},
                '/subscription',
                FALSE
              );
            `.catch(() => {});
          }
        } catch {}
      }

      subscriptions = isStaff
        ? await sql`
            SELECT s.*, u.full_name, u.business_name, u.phone, u.role, u.provider_subtype,
                   u.account_holder_agent_id, u.account_holder_agent_name, u.account_holder_until,
                   p.plan_name as catalog_plan_name, p.price_pkr
            FROM user_subscriptions s
            LEFT JOIN users u ON u.id = s.user_id
            LEFT JOIN subscription_plans p ON p.id = s.plan_id
            ORDER BY s.created_at DESC
            LIMIT 250;
          `
        : await sql`
            SELECT
              s.*,
              COALESCE(s.purchase_type, 'SUBSCRIPTION') AS purchase_type,
              p.plan_name as catalog_plan_name,
              p.price_pkr,
              p.billing_cycle,
              p.max_listings_quota,
              CASE
                WHEN s.featured_entitlement_expires_at IS NOT NULL AND s.featured_entitlement_expires_at <= NOW() THEN 0
                ELSE GREATEST(COALESCE(s.featured_quota, 0), COALESCE(p.featured_quota, 0))
              END as featured_quota,
              CASE
                WHEN s.featured_entitlement_expires_at IS NOT NULL AND s.featured_entitlement_expires_at <= NOW() THEN 0
                ELSE GREATEST(
                  COALESCE(s.weekly_boost_quota, 0),
                  COALESCE(p.weekly_boost_quota, 0)
                )
              END as weekly_boost_quota,
              (
                (s.featured_entitlement_expires_at IS NULL OR s.featured_entitlement_expires_at > NOW())
                AND GREATEST(COALESCE(s.featured_quota, 0), COALESCE(p.featured_quota, 0)) > 0
                AND (
                  COALESCE(s.includes_verified_badge, false) = true
                  OR COALESCE(p.includes_verified_badge, false) = true
                )
              ) as includes_verified_badge
            FROM user_subscriptions s
            LEFT JOIN subscription_plans p ON p.id = s.plan_id
            WHERE s.user_id = ${session.id}::uuid
            ORDER BY
              (s.status = 'ACTIVE' AND COALESCE(s.purchase_type, 'SUBSCRIPTION') <> 'FEATURED_ADDON') DESC,
              (s.status = 'ACTIVE') DESC,
              s.expires_at DESC NULLS LAST,
              s.created_at DESC
            LIMIT 25;
          `;
      freeTrialUsed = subscriptions.some((s: any) => s.promo_code === 'FREE_TRIAL_7D');

      // 2. 2-day expiry warning notification (sent at most once per 24 hours)
      if (!isStaff) {
        const activeSub = subscriptions.find((s: any) => s.status === 'ACTIVE' && s.expires_at);
        if (activeSub) {
          const msLeft = new Date(activeSub.expires_at).getTime() - Date.now();
          if (msLeft > 0 && msLeft <= 2 * 86_400_000) {
            const recentWarn = await sql`
              SELECT id FROM notifications
              WHERE user_id = ${session.id}::uuid
                AND type = 'SUBSCRIPTION_EXPIRING'
                AND created_at >= NOW() - INTERVAL '24 hours'
              LIMIT 1;
            `.catch(() => []);
            if (recentWarn.length === 0) {
              const expFormatted = new Date(activeSub.expires_at).toLocaleDateString('en-GB', {
                day: 'numeric',
                month: 'short',
                year: 'numeric',
              });
              await sql`
                INSERT INTO notifications (user_id, type, title, message, link_url, is_read)
                VALUES (
                  ${session.id}::uuid,
                  'SUBSCRIPTION_EXPIRING',
                  '⚠️ Plan Expiring in Less Than 2 Days',
                  ${`Your subscription (${activeSub.plan_name}) expires on ${expFormatted}. Renew before expiry so your listings & profile stay live!`},
                  '/subscription',
                  FALSE
                );
              `.catch(() => {});
            }
          }
        }
      }
    }

    const activeSubForMeta = subscriptions.find(
      (s: any) =>
        s.status === 'ACTIVE' &&
        String(s.purchase_type || 'SUBSCRIPTION').toUpperCase() !== 'FEATURED_ADDON' &&
        (!s.expires_at || new Date(s.expires_at) > new Date())
    );
    const featEntValid =
      activeSubForMeta &&
      Number(activeSubForMeta.featured_quota || 0) > 0 &&
      (!activeSubForMeta.featured_entitlement_expires_at ||
        new Date(activeSubForMeta.featured_entitlement_expires_at) > new Date());
    return NextResponse.json(
      {
        success: true,
        plans,
        paymentMethods,
        subscriptions,
        freeTrialPolicy,
        featuredAddonPolicy,
        freeTrialUsed,
        hasBeenExtended: Boolean(activeSubForMeta?.has_been_extended),
        isVerifiedPartner: Boolean(featEntValid && activeSubForMeta?.includes_verified_badge),
        featuredQuota: featEntValid ? Number(activeSubForMeta?.featured_quota || 0) : 0,
        weeklyBoostQuota: featEntValid ? Number(activeSubForMeta?.weekly_boost_quota || 0) : 0,
        featuredEntitlementExpiresAt: featEntValid
          ? activeSubForMeta?.featured_entitlement_expires_at || activeSubForMeta?.expires_at || null
          : null,
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    return safeApiError(error, 'Failed to fetch subscriptions.');
  }
}

/**
 * POST /api/subscriptions - Submit subscription purchase with server-side promo calculation
 */
export async function POST(req: NextRequest) {
  const csrfErr = validateCsrfOrigin(req);
  if (csrfErr) return csrfErr;

  const auth = await requireSession(req);
  if (auth.error) return auth.error;
  const { session } = auth;
  await ensureLegacyUserRow(session).catch(() => {});

  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return jsonError('Invalid JSON payload.', 400);
    }

    const {
      purchaseType = 'SUBSCRIPTION',
      planId,
      planName,
      planPricePkr,
      planQuota,
      isFreeTrial,
      promoCode,
      paymentMode,
      paymentReference,
      paymentRef,
      paymentSlipUrl,
      paymentSlipUrls,
      slipUrl,
      slipUrls,
      featuredAddonCount = 0,
      featuredDurationDays,
      featuredTierId,
    } = body as Record<string, unknown>;

    const isStandaloneAddonPurchase = String(purchaseType || '').toUpperCase() === 'FEATURED_ADDON';

    const sql = getNeonSqlClient();

    if (isFreeTrial === true) {
      const alreadyTrial = await sql`
        SELECT id FROM user_subscriptions
        WHERE user_id = ${session.id}::uuid AND promo_code = 'FREE_TRIAL_7D'
        LIMIT 1;
      `;
      if (alreadyTrial.length > 0) {
        return jsonError('You have already availed your one-time 7-Day Free Trial.', 403);
      }
      const policyRows = await sql`
        SELECT value FROM system_settings WHERE key = 'free_trial_policy' LIMIT 1;
      `.catch(() => []);
      const policy = policyRows[0]?.value || { enabled: false };
      if (!policy.enabled) {
        return jsonError('7-Day Free Trial is currently not active for this tier.', 403);
      }
    }
    await sql`
      ALTER TABLE subscription_plans
      ADD COLUMN IF NOT EXISTS duration_days INTEGER DEFAULT 30,
      ADD COLUMN IF NOT EXISTS package_expires_at TIMESTAMPTZ,
      ADD COLUMN IF NOT EXISTS allowed_promo_codes TEXT[] DEFAULT '{}',
      ADD COLUMN IF NOT EXISTS featured_quota INTEGER DEFAULT 0,
      ADD COLUMN IF NOT EXISTS featured_duration_days INTEGER DEFAULT 30,
      ADD COLUMN IF NOT EXISTS weekly_boost_quota INTEGER DEFAULT 0,
      ADD COLUMN IF NOT EXISTS includes_verified_badge BOOLEAN DEFAULT false;
    `.catch(() => {});
    await sql`
      ALTER TABLE user_subscriptions
      ADD COLUMN IF NOT EXISTS purchase_type TEXT DEFAULT 'SUBSCRIPTION',
      ADD COLUMN IF NOT EXISTS parent_subscription_id UUID,
      ADD COLUMN IF NOT EXISTS featured_quota INTEGER DEFAULT 0,
      ADD COLUMN IF NOT EXISTS featured_duration_days INTEGER DEFAULT 0,
      ADD COLUMN IF NOT EXISTS featured_entitlement_expires_at TIMESTAMPTZ,
      ADD COLUMN IF NOT EXISTS weekly_boost_quota INTEGER DEFAULT 0,
      ADD COLUMN IF NOT EXISTS includes_verified_badge BOOLEAN DEFAULT false,
      ADD COLUMN IF NOT EXISTS payment_slip_urls TEXT[] DEFAULT '{}';
    `.catch(() => {});
    await sql`
      ALTER TABLE subscription_payments
      ADD COLUMN IF NOT EXISTS slip_urls TEXT[] DEFAULT '{}';
    `.catch(() => {});

    let addonPolicy = normalizeFeaturedAddonPolicy(null);
    try {
      const addonRows = await sql`SELECT value FROM system_settings WHERE key = 'featured_addon_policy' LIMIT 1;`;
      if (addonRows[0]?.value) {
        addonPolicy = normalizeFeaturedAddonPolicy(addonRows[0].value);
      }
    } catch {}

    const activeTiers = addonPolicy.tiers.filter((t) => t.isActive !== false);
    const requestedDurationNum = parseIntInRange(featuredDurationDays, 1, 365);
    const matchedTier =
      activeTiers.find((t) => typeof featuredTierId === 'string' && t.id === featuredTierId) ||
      (requestedDurationNum ? activeTiers.find((t) => t.durationDays === requestedDurationNum) : null) ||
      activeTiers[activeTiers.length - 1] ||
      addonPolicy.tiers[0];

    const resolvedAddonDurationDays = matchedTier ? matchedTier.durationDays : (requestedDurationNum || 30);
    const resolvedAddonUnitPrice = matchedTier
      ? Math.max(0, Number(matchedTier.pricePerSlotPkr || 0))
      : Math.max(0, Number(addonPolicy.pricePerSlotPkr ?? 1500) || 0);
    const resolvedAddonWeeklyBoosts = matchedTier
      ? Math.max(0, Number(matchedTier.weeklyBoosts || 0))
      : Math.max(0, Number(addonPolicy.defaultWeeklyBoosts ?? 3) || 0);

    // =========================================================================
    // STANDALONE FEATURED ADS & VERIFIED BADGE PURCHASE (Active Subscriber Only)
    // =========================================================================
    if (isStandaloneAddonPurchase) {
      if (!addonPolicy.enabled) {
        return jsonError('Featured Ads Add-On purchases are currently disabled.', 403);
      }
      const standaloneCount = parseIntInRange(featuredAddonCount, 1, 50);
      if (!standaloneCount || standaloneCount <= 0) {
        return jsonError('Please select at least 1 Featured Ad slot to purchase.', 400);
      }

      const baseSubRows = await sql`
        SELECT id, plan_id, plan_name, max_quota, expires_at
        FROM user_subscriptions
        WHERE user_id = ${session.id}::uuid
          AND COALESCE(purchase_type, 'SUBSCRIPTION') <> 'FEATURED_ADDON'
          AND status = 'ACTIVE'::subscription_status_enum
          AND (expires_at IS NULL OR expires_at > NOW())
        ORDER BY expires_at DESC NULLS LAST, created_at DESC
        LIMIT 1;
      `.catch(() => []);

      const baseSub = baseSubRows[0];
      if (!baseSub) {
        return jsonError(
          'An active subscription pass is required before buying standalone Featured Ads. Please choose a subscription package first.',
          400
        );
      }

      const { primarySlip: cleanSlip, allSlips: cleanSlipUrls } = sanitizeSlipUrlsInput(
        paymentSlipUrl ?? slipUrl,
        paymentSlipUrls ?? slipUrls
      );

      let addonPayable = standaloneCount * resolvedAddonUnitPrice;
      let appliedPromo: string | null = null;
      let promoIdToIncrement: string | null = null;

      if (promoCode && typeof promoCode === 'string' && promoCode.trim()) {
        const codeClean = sanitizePlainText(promoCode, 50).toUpperCase();
        const promoRows = await sql`
          SELECT id, code, discount_type, discount_value, max_uses, used_count, target_role, expires_at, is_active
          FROM promo_codes
          WHERE UPPER(code) = ${codeClean} AND is_active = true
          LIMIT 1;
        `;
        if (promoRows.length === 0) {
          return jsonError('Invalid or inactive promo code.', 400);
        }
        const promo = promoRows[0];
        if (promo.expires_at && new Date(promo.expires_at) < new Date()) {
          return jsonError('This promo code has expired.', 400);
        }
        if (promo.max_uses && promo.used_count >= promo.max_uses) {
          return jsonError('This promo code has reached its maximum usage limit.', 400);
        }
        if (promo.target_role && promo.target_role !== 'ALL' && promo.target_role !== session.role) {
          return jsonError(`Promo code ${promo.code} is not valid for your role.`, 400);
        }
        if (promo.discount_type === 'PERCENT') {
          addonPayable = Math.max(0, Math.round(addonPayable * (1 - Number(promo.discount_value || 0) / 100)));
        } else {
          addonPayable = Math.max(0, addonPayable - Number(promo.discount_value || 0));
        }
        appliedPromo = promo.code;
        promoIdToIncrement = promo.id;
      }

      const isFreeAddonWaiver = addonPayable <= 0;
      const normalizedUserTid = normalizeSubmittedTid(paymentReference ?? paymentRef);
      const cleanMode =
        sanitizePlainText(paymentMode, 80) || (isFreeAddonWaiver ? '100% Promo Waiver' : 'Bank Transfer');

      if (!isFreeAddonWaiver && !cleanSlip && !normalizedUserTid) {
        return jsonError(
          'Please upload your payment receipt screenshot or enter a valid Transaction Reference ID.',
          400
        );
      }

      if (!isFreeAddonWaiver && normalizedUserTid) {
        const individualTids = normalizedUserTid
          .split(/\s*\+\s*|\s*,\s*/)
          .map((t) => t.trim())
          .filter((t) => t && !isPendingTransactionRef(t));
        for (const singleTid of individualTids) {
          const dupRows = await sql`
            SELECT id FROM user_subscriptions
            WHERE (
              UPPER(TRIM(COALESCE(payment_reference, ''))) = ${singleTid}
              OR UPPER(TRIM(COALESCE(payment_reference, ''))) LIKE ${singleTid + ' +%'}
              OR UPPER(TRIM(COALESCE(payment_reference, ''))) LIKE ${'%+ ' + singleTid}
            )
              AND status <> 'REJECTED'::subscription_status_enum
            LIMIT 1;
          `.catch(() => []);
          if (dupRows.length > 0) {
            return jsonError(
              `Transaction Reference ID "${singleTid}" has already been used on another payment record. Please verify your receipt or leave the Transaction ID blank so our team can verify your uploaded screenshot(s).`,
              409
            );
          }
        }
      }

      if (promoIdToIncrement) {
        const incremented = await sql`
          UPDATE promo_codes
          SET used_count = used_count + 1
          WHERE id = ${promoIdToIncrement}::uuid
            AND is_active = true
            AND (expires_at IS NULL OR expires_at > NOW())
            AND (max_uses IS NULL OR used_count < max_uses)
          RETURNING id;
        `;
        if (incremented.length === 0) {
          return jsonError('This promo code is inactive, expired, or has reached its maximum usage limit.', 400);
        }
      }

      const cleanRef = isFreeAddonWaiver
        ? normalizedUserTid || `PROMO-${Date.now().toString().slice(-6)}`
        : normalizedUserTid || TID_PENDING_MARKER;

      const tierLabel = matchedTier?.label || `${resolvedAddonDurationDays} Days`;
      const addonTitle = `Featured Ads & Verified Badge (+${standaloneCount} ${standaloneCount === 1 ? 'Slot' : 'Slots'} · ${tierLabel})`;

      // Cap expiry strictly to baseSub.expires_at
      const rawAddonEndMs = Date.now() + resolvedAddonDurationDays * 86_400_000;
      const baseSubExpMs = baseSub.expires_at ? new Date(baseSub.expires_at).getTime() : rawAddonEndMs;
      const cappedFreeExpiryIso = isFreeAddonWaiver
        ? new Date(Math.min(rawAddonEndMs, baseSubExpMs)).toISOString()
        : null;

      const insertedAddon = await sql`
        INSERT INTO user_subscriptions (
          user_id, plan_id, plan_name, purchase_type, parent_subscription_id,
          status, max_quota, current_used_quota, featured_quota,
          featured_duration_days, featured_entitlement_expires_at,
          weekly_boost_quota, includes_verified_badge,
          amount_paid_pkr, promo_code, payment_mode, payment_reference, payment_slip_url, payment_slip_urls,
          started_at, expires_at
        ) VALUES (
          ${session.id}::uuid,
          ${baseSub.plan_id || null}::uuid,
          ${addonTitle},
          'FEATURED_ADDON',
          ${baseSub.id}::uuid,
          ${isFreeAddonWaiver ? 'ACTIVE' : 'PENDING_APPROVAL'}::subscription_status_enum,
          0,
          0,
          ${standaloneCount},
          ${resolvedAddonDurationDays},
          ${cappedFreeExpiryIso}::timestamptz,
          ${resolvedAddonWeeklyBoosts},
          ${addonPolicy.includesVerifiedBadge !== false},
          ${addonPayable},
          ${appliedPromo},
          ${cleanMode},
          ${cleanRef},
          ${cleanSlip},
          ${cleanSlipUrls},
          ${isFreeAddonWaiver ? new Date().toISOString() : null}::timestamptz,
          ${cappedFreeExpiryIso}::timestamptz
        )
        RETURNING *;
      `;

      const addonSub = insertedAddon[0];

      if (isFreeAddonWaiver && cappedFreeExpiryIso) {
        await sql`
          UPDATE user_subscriptions
          SET featured_quota = CASE
                WHEN featured_entitlement_expires_at IS NOT NULL AND featured_entitlement_expires_at > NOW()
                THEN COALESCE(featured_quota, 0) + ${standaloneCount}
                ELSE ${standaloneCount}
              END,
              weekly_boost_quota = GREATEST(COALESCE(weekly_boost_quota, 0), ${resolvedAddonWeeklyBoosts}),
              includes_verified_badge = ${addonPolicy.includesVerifiedBadge !== false},
              featured_duration_days = ${resolvedAddonDurationDays},
              featured_entitlement_expires_at = LEAST(
                COALESCE(expires_at, ${cappedFreeExpiryIso}::timestamptz),
                GREATEST(
                  CASE
                    WHEN featured_entitlement_expires_at IS NOT NULL AND featured_entitlement_expires_at > NOW()
                    THEN featured_entitlement_expires_at
                    ELSE ${cappedFreeExpiryIso}::timestamptz
                  END,
                  ${cappedFreeExpiryIso}::timestamptz
                )
              ),
              updated_at = NOW()
          WHERE id = ${baseSub.id}::uuid;
        `.catch(() => {});
      }

      await sql`
        INSERT INTO subscription_payments (
          user_id, subscription_id, plan_id, plan_name, amount_pkr,
          payment_mode, payment_reference, slip_url, slip_urls, promo_code, status, recorded_by
        ) VALUES (
          ${session.id}::uuid,
          ${addonSub.id}::uuid,
          ${baseSub.plan_id || null}::uuid,
          ${addonTitle},
          ${addonPayable},
          ${cleanMode},
          ${cleanRef},
          ${cleanSlip},
          ${cleanSlipUrls},
          ${appliedPromo},
          ${isFreeAddonWaiver ? 'CONFIRMED' : 'PENDING_APPROVAL'},
          ${session.id}::uuid
        );
      `.catch(() => {});

      if (!isFreeAddonWaiver) {
        const partnerDisplayName = session.name || session.email || 'Partner';
        const staffRecipients = await sql`
          SELECT id, role FROM users
          WHERE deleted_at IS NULL AND role IN ('SUPER_ADMIN', 'AGENT')
          LIMIT 30;
        `.catch(() => []);
        for (const stRow of staffRecipients) {
          if (!stRow?.id || String(stRow.id) === String(session.id)) continue;
          const isAgent = String(stRow.role).toUpperCase() === 'AGENT';
          await sql`
            INSERT INTO notifications (user_id, type, title, message, link_url, is_read)
            VALUES (
              ${stRow.id}::uuid,
              'SUBSCRIPTION_SUBMITTED',
              '★ Featured Ads & Verified Badge Payment Submitted',
              ${`${partnerDisplayName} submitted PKR ${Number(addonPayable).toLocaleString()} for "${addonTitle}" (${cleanMode}). Verify TID & receipt.`},
              ${isAgent ? '/agent?tab=payments' : '/admin?tab=approvals&subTab=subscriptions'},
              FALSE
            );
          `.catch(() => {});
        }
      }

      return NextResponse.json(
        {
          success: true,
          subscription: addonSub,
          message: isFreeAddonWaiver
            ? 'Featured Ads & Blue Verified Badge activated immediately!'
            : 'Featured Ads & Verified Badge payment submitted for verification. Your active pass and live listings remain uninterrupted!',
        },
        { status: 201, headers: NO_STORE_HEADERS }
      );
    }

    const cleanPlanName = typeof planName === 'string' ? sanitizePlainText(planName, 120) : '';
    let planRows = isValidUuid(planId)
      ? await sql`
          SELECT id, plan_name, target_role, billing_cycle, price_pkr, max_listings_quota, is_active,
                 duration_days, package_expires_at, allowed_promo_codes, featured_quota, featured_duration_days,
                 COALESCE(weekly_boost_quota, 0) as weekly_boost_quota,
                 COALESCE(includes_verified_badge, false) as includes_verified_badge
          FROM subscription_plans
          WHERE id = ${planId}::uuid AND is_active = true
          LIMIT 1;
        `
      : await sql`
          SELECT id, plan_name, target_role, billing_cycle, price_pkr, max_listings_quota, is_active,
                 duration_days, package_expires_at, allowed_promo_codes, featured_quota, featured_duration_days,
                 COALESCE(weekly_boost_quota, 0) as weekly_boost_quota,
                 COALESCE(includes_verified_badge, false) as includes_verified_badge
          FROM subscription_plans
          WHERE is_active = true
            AND (${cleanPlanName} = '' OR LOWER(plan_name) LIKE '%' || LOWER(${cleanPlanName}) || '%')
          ORDER BY display_order ASC, price_pkr ASC
          LIMIT 1;
        `;

    if (planRows.length === 0 && !isValidUuid(planId)) {
      planRows = await sql`
        SELECT id, plan_name, target_role, billing_cycle, price_pkr, max_listings_quota, is_active,
               duration_days, package_expires_at, allowed_promo_codes, featured_quota, featured_duration_days,
               COALESCE(weekly_boost_quota, 0) as weekly_boost_quota,
               COALESCE(includes_verified_badge, false) as includes_verified_badge
        FROM subscription_plans
        WHERE is_active = true AND price_pkr > 0
        ORDER BY display_order ASC, price_pkr ASC
        LIMIT 1;
      `;
    }

    if (planRows.length === 0) {
      return jsonError('Selected subscription plan was not found or is inactive.', 404);
    }

    const { primarySlip: cleanSlip, allSlips: cleanSlipUrls } = sanitizeSlipUrlsInput(
      paymentSlipUrl ?? slipUrl,
      paymentSlipUrls ?? slipUrls
    );

    const plan = planRows[0];
    const requestedPrice = Number(planPricePkr);
    const requestedQuota = Number(planQuota);
    const effectivePlanName = cleanPlanName || plan.plan_name;
    const effectiveQuota = Number.isFinite(requestedQuota) && requestedQuota > 0
      ? requestedQuota
      : Number(plan.max_listings_quota || 1);
    if (plan.package_expires_at && new Date(plan.package_expires_at) < new Date()) {
      return jsonError('This package offer has expired and is paused for new subscriptions.', 400);
    }

    let finalAmount = isFreeTrial === true
      ? 0
      : !isValidUuid(planId) && Number.isFinite(requestedPrice) && requestedPrice > 0
      ? requestedPrice
      : Number(plan.price_pkr || 0);
    let extraDays = 0;
    let appliedPromo: string | null = isFreeTrial === true ? 'FREE_TRIAL_7D' : null;
    let promoIdToIncrement: string | null = null;

    if (promoCode && typeof promoCode === 'string' && promoCode.trim()) {
      const codeClean = sanitizePlainText(promoCode, 50).toUpperCase();
      await sql`
        ALTER TABLE promo_codes
        ADD COLUMN IF NOT EXISTS allowed_plan_ids TEXT[] DEFAULT '{}';
      `.catch(() => {});
      const promoRows = await sql`
        SELECT id, code, discount_type, discount_value, max_uses, used_count, target_role, expires_at, is_active, extra_duration_days, COALESCE(allowed_plan_ids, '{}') as allowed_plan_ids
        FROM promo_codes
        WHERE UPPER(code) = ${codeClean} AND is_active = true
        LIMIT 1;
      `;
      if (promoRows.length === 0) {
        return jsonError('Invalid or inactive promo code.', 400);
      }
      const promo = promoRows[0];
      if (promo.expires_at && new Date(promo.expires_at) < new Date()) {
        return jsonError('This promo code has expired.', 400);
      }
      if (promo.max_uses && promo.used_count >= promo.max_uses) {
        return jsonError('This promo code has reached its maximum usage limit.', 400);
      }
      const allowedPlanList: string[] = Array.isArray(promo.allowed_plan_ids)
        ? promo.allowed_plan_ids.map((x: unknown) => String(x).trim()).filter(Boolean)
        : [];
      if (allowedPlanList.length > 0 && !allowedPlanList.includes(String(plan.id))) {
        return jsonError(`Promo code ${promo.code} is not active for ${plan.plan_name}.`, 400);
      }
      if (allowedPlanList.length === 0 && promo.target_role && promo.target_role !== 'ALL') {
        const pRole = String(promo.target_role).toUpperCase();
        const plRole = String(plan.target_role || session.role || '').toUpperCase();
        const roleMatches =
          pRole === plRole ||
          pRole === session.role ||
          (plRole === 'PROVIDER' && ['CITY_TO_CITY', 'PICK_AND_DROP', 'COMMERCIAL_CARGO'].includes(pRole));
        if (!roleMatches) {
          return jsonError(`Promo code ${promo.code} is not valid for ${plan.plan_name}.`, 400);
        }
      }
      if (
        Array.isArray(plan.allowed_promo_codes) &&
        plan.allowed_promo_codes.length > 0 &&
        !plan.allowed_promo_codes.map((c: unknown) => String(c).toUpperCase()).includes(promo.code)
      ) {
        return jsonError(`Promo code ${promo.code} is not enabled for ${plan.plan_name}.`, 400);
      }

      if (promo.discount_type === 'PERCENT') {
        finalAmount = Math.max(0, finalAmount * (1 - Number(promo.discount_value || 0) / 100));
      } else {
        finalAmount = Math.max(0, finalAmount - Number(promo.discount_value || 0));
      }
      extraDays = Number(promo.extra_duration_days || 0);
      appliedPromo = promo.code;
      promoIdToIncrement = promo.id;
    }

    const parsedAddonCount =
      isFreeTrial === true || addonPolicy.enabled === false
        ? 0
        : (parseIntInRange(featuredAddonCount, 0, 50) ?? 0);
    const addonUnitPricePkr = resolvedAddonUnitPrice;
    const addonTotalPkr = parsedAddonCount * addonUnitPricePkr;
    const totalPayableAmount = finalAmount + addonTotalPkr;
    const planFeatQuota = Number(plan.featured_quota || 0);
    const totalFeaturedQuota = isFreeTrial === true ? 0 : planFeatQuota + parsedAddonCount;
    const effectiveFeaturedDurationDays =
      isFreeTrial === true || totalFeaturedQuota <= 0
        ? 0
        : parsedAddonCount > 0
        ? resolvedAddonDurationDays
        : Math.max(1, Number(plan.featured_duration_days || 30));
    const totalWeeklyBoostQuota =
      isFreeTrial === true
        ? 0
        : parsedAddonCount > 0
        ? Math.max(resolvedAddonWeeklyBoosts, Number(plan.weekly_boost_quota || 0))
        : Number(plan.weekly_boost_quota || 0);
    const totalVerifiedBadge =
      isFreeTrial === true || totalFeaturedQuota <= 0
        ? false
        : Boolean(
            (planFeatQuota > 0 && plan.includes_verified_badge) ||
              (parsedAddonCount > 0 && addonPolicy.includesVerifiedBadge !== false)
          );
    const isFreeWaiver = totalPayableAmount <= 0;
    const subStatus = isFreeWaiver ? 'ACTIVE' : 'PENDING_APPROVAL';
    const baseDays = Number(plan.duration_days) > 0
      ? Number(plan.duration_days)
      : String(plan.billing_cycle || '').toUpperCase() === 'ANNUAL'
      ? 365
      : 30;
    const totalDays = baseDays + extraDays;
    const normalizedUserTid = normalizeSubmittedTid(paymentReference ?? paymentRef);
    const cleanMode = sanitizePlainText(paymentMode, 80) || (isFreeWaiver ? '100% Promo Waiver' : 'Bank Transfer');

    if (!isFreeWaiver && !cleanSlip && !normalizedUserTid) {
      return jsonError('Please upload your payment receipt screenshot or enter a valid Transaction Reference ID.', 400);
    }

    if (!isFreeWaiver && normalizedUserTid) {
      const individualTids = normalizedUserTid
        .split(/\s*\+\s*|\s*,\s*/)
        .map((t) => t.trim())
        .filter((t) => t && !isPendingTransactionRef(t));
      for (const singleTid of individualTids) {
        const dupRows = await sql`
          SELECT id, user_id, status
          FROM user_subscriptions
          WHERE (
            UPPER(TRIM(COALESCE(payment_reference, ''))) = ${singleTid}
            OR UPPER(TRIM(COALESCE(payment_reference, ''))) LIKE ${singleTid + ' +%'}
            OR UPPER(TRIM(COALESCE(payment_reference, ''))) LIKE ${'%+ ' + singleTid}
          )
            AND status <> 'REJECTED'::subscription_status_enum
          LIMIT 1;
        `.catch(() => []);
        if (dupRows.length > 0) {
          return jsonError(
            `Transaction Reference ID "${singleTid}" has already been used on another payment record. Please verify your receipt or leave the Transaction ID blank so our team can verify your uploaded screenshot(s).`,
            409
          );
        }
      }
    }

    const cleanRef = isFreeWaiver
      ? (normalizedUserTid || `PROMO-${Date.now().toString().slice(-6)}`)
      : (normalizedUserTid || TID_PENDING_MARKER);

    // Atomic conditional increment after all payload & plan checks pass
    if (promoIdToIncrement) {
      const incremented = await sql`
        UPDATE promo_codes
        SET used_count = used_count + 1
        WHERE id = ${promoIdToIncrement}::uuid
          AND is_active = true
          AND (expires_at IS NULL OR expires_at > NOW())
          AND (max_uses IS NULL OR used_count < max_uses)
        RETURNING id;
      `;
      if (incremented.length === 0) {
        return jsonError('This promo code is inactive, expired, or has reached its maximum usage limit.', 400);
      }
    }

    const startedAtVal = isFreeWaiver ? new Date().toISOString() : null;
    const effectiveTotalDays = isFreeTrial === true ? 7 : totalDays;
    const expiresAtVal = isFreeWaiver ? new Date(Date.now() + effectiveTotalDays * 86_400_000).toISOString() : null;
    const freeFeatExpiryVal =
      isFreeWaiver && totalFeaturedQuota > 0 && effectiveFeaturedDurationDays > 0
        ? new Date(
            Date.now() + Math.min(effectiveTotalDays, effectiveFeaturedDurationDays) * 86_400_000
          ).toISOString()
        : null;

    const insertedSub = await sql`
      INSERT INTO user_subscriptions (
        user_id, plan_id, plan_name, purchase_type, status, max_quota, current_used_quota, featured_quota,
        featured_duration_days, featured_entitlement_expires_at,
        weekly_boost_quota, includes_verified_badge,
        amount_paid_pkr, promo_code, payment_mode, payment_reference, payment_slip_url, payment_slip_urls,
        started_at, expires_at
      ) VALUES (
        ${session.id}::uuid,
        ${plan.id}::uuid,
        ${parsedAddonCount > 0 ? `${effectivePlanName} (+${parsedAddonCount} Featured · ${effectiveFeaturedDurationDays}d)` : effectivePlanName},
        'SUBSCRIPTION',
        ${subStatus}::subscription_status_enum,
        ${effectiveQuota},
        0,
        ${totalFeaturedQuota},
        ${effectiveFeaturedDurationDays},
        ${freeFeatExpiryVal}::timestamptz,
        ${totalWeeklyBoostQuota},
        ${totalVerifiedBadge},
        ${totalPayableAmount},
        ${appliedPromo},
        ${isFreeTrial === true ? '7-Day Free Trial' : cleanMode},
        ${isFreeTrial === true ? 'TRIAL-7D-FREE' : cleanRef},
        ${cleanSlip},
        ${cleanSlipUrls},
        ${startedAtVal}::timestamptz,
        ${expiresAtVal}::timestamptz
      )
      RETURNING *;
    `;

    const sub = insertedSub[0];

    await sql`
      INSERT INTO subscription_payments (
        user_id, subscription_id, plan_id, plan_name, amount_pkr,
        payment_mode, payment_reference, slip_url, slip_urls, promo_code, status, recorded_by
      ) VALUES (
        ${session.id}::uuid,
        ${sub.id}::uuid,
        ${plan.id}::uuid,
        ${plan.plan_name},
        ${totalPayableAmount},
        ${cleanMode},
        ${cleanRef},
        ${cleanSlip},
        ${cleanSlipUrls},
        ${appliedPromo},
        ${isFreeWaiver ? 'CONFIRMED' : 'PENDING_APPROVAL'},
        ${session.id}::uuid
      );
    `;

    // Notify Super Admin & permitted Agents in Neon DB notifications when a new payment proof arrives!
    if (!isFreeWaiver) {
      const partnerDisplayName = session.name || session.email || 'Partner';
      const staffRecipients = await sql`
        SELECT id, role FROM users
        WHERE deleted_at IS NULL AND role IN ('SUPER_ADMIN', 'AGENT')
        LIMIT 30;
      `.catch(() => []);
      for (const stRow of staffRecipients) {
        if (!stRow?.id || String(stRow.id) === String(session.id)) continue;
        const isAgent = String(stRow.role).toUpperCase() === 'AGENT';
        await sql`
          INSERT INTO notifications (user_id, type, title, message, link_url, is_read)
          VALUES (
            ${stRow.id}::uuid,
            'SUBSCRIPTION_SUBMITTED',
            '🧾 New Subscription Payment Submitted',
            ${`${partnerDisplayName} submitted PKR ${Number(totalPayableAmount).toLocaleString()} for "${sub.plan_name}" (${cleanMode}). Verify TID & receipt.`},
            ${isAgent ? '/agent?tab=payments' : '/admin?tab=approvals&subTab=subscriptions'},
            FALSE
          );
        `.catch(() => {});
      }
    }

    await logAuditEvent({
      actorId: session.id,
      actorRole: session.role,
      actionType: 'SUBSCRIPTION_SUBMITTED',
      targetResource: 'USER_SUBSCRIPTION',
      resourceId: sub.id,
      ipAddress: getClientIp(req),
      stateDelta: { planId: plan.id, finalAmount, promoCode: appliedPromo, status: subStatus },
    }).catch(() => {});

    return NextResponse.json(
      {
        success: true,
        subscription: sub,
        message: isFreeWaiver
          ? 'Promotional subscription activated immediately.'
          : 'Subscription payment submitted for verification.',
      },
      { status: 201, headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    return safeApiError(error, 'Failed to submit subscription.');
  }
}

/**
 * PATCH /api/subscriptions - Admin/Agent approves, rejects, extends, pauses, or resumes a subscription
 */
export async function PATCH(req: NextRequest) {
  const csrfErr = validateCsrfOrigin(req);
  if (csrfErr) return csrfErr;

  const body = await req.json().catch(() => null);
  if (!body || typeof body !== 'object') {
    return jsonError('Invalid JSON payload.', 400);
  }

  const { id: rawId, subscriptionId, action, rejectionReason, extendDays = 30, paymentReference, verifiedTransactionId } = body as Record<string, unknown>;
  const id = rawId ?? subscriptionId;
  const effectivePaymentRef = paymentReference ?? verifiedTransactionId;
  if (!isValidUuid(id)) {
    return jsonError('Valid subscription UUID is required.', 400);
  }

  if (action === 'CLAIM_FREE_7_DAYS') {
    const partnerAuth = await requireSession(req);
    if (partnerAuth.error) return partnerAuth.error;
    const { session: partnerSession } = partnerAuth;
    try {
      const sql = getNeonSqlClient();
      const claimed = await sql`
        UPDATE user_subscriptions
        SET status = 'ACTIVE'::subscription_status_enum,
            expires_at = NOW() + INTERVAL '7 days',
            promo_code = 'FREE_7_DAYS_CLAIMED',
            updated_at = NOW()
        WHERE id = ${id}::uuid
          AND user_id = ${partnerSession.id}::uuid
          AND status IN ('ACTIVE'::subscription_status_enum, 'EXPIRED'::subscription_status_enum)
          AND (expires_at IS NOT NULL AND expires_at <= NOW())
          AND COALESCE(promo_code, '') <> 'FREE_7_DAYS_CLAIMED'
        RETURNING *;
      `;
      if (claimed.length === 0) {
        return jsonError('7-day free bonus is already claimed or not eligible yet.', 400);
      }
      return NextResponse.json({ success: true, subscription: claimed[0] }, { headers: NO_STORE_HEADERS });
    } catch (error) {
      return safeApiError(error, 'Failed to claim 7-day free bonus.');
    }
  }

  const auth = await requireRoles(req, ['SUPER_ADMIN', 'AGENT']);
  if (auth.error) return auth.error;
  const { session } = auth;

  try {
    const cleanAction = parseEnum(action, VALID_SUB_ACTIONS);
    if (!cleanAction) {
      return jsonError('action must be APPROVE, REJECT, EXTEND, PAUSE, RESUME, or UPDATE_TID.', 400);
    }

    const sql = getNeonSqlClient();
    const permitted = await hasStaffPermission(sql, session, ['subscription.approve', 'subscription.reject', 'billing.manage']);
    if (!permitted) {
      return jsonError('Forbidden: Staff account lacks subscription management permission.', 403);
    }

    const staffProvidedTid = normalizeSubmittedTid(effectivePaymentRef);
    if (cleanAction === 'UPDATE_TID' && (!staffProvidedTid || staffProvidedTid.length < 4)) {
      return jsonError('Please enter a valid Transaction ID (at least 4 characters) from the payment receipt.', 400);
    }

    // For APPROVE on paid subscriptions, a non-pending Transaction ID is strictly mandatory + checked for duplicates!
    let effectiveTidForApproval = staffProvidedTid;
    if (cleanAction === 'APPROVE') {
      const existingSubRows = await sql`
        SELECT id, amount_paid_pkr, payment_reference, promo_code
        FROM user_subscriptions
        WHERE id = ${id}::uuid
        LIMIT 1;
      `.catch(() => []);
      if (existingSubRows.length === 0) {
        return jsonError('Subscription record not found.', 404);
      }
      const existingSub = existingSubRows[0];
      const existingStoredTid = normalizeSubmittedTid(existingSub.payment_reference);
      effectiveTidForApproval = staffProvidedTid || existingStoredTid;
      const paidAmt = Number(existingSub.amount_paid_pkr || 0);
      const isFreeOrTrial =
        paidAmt <= 0 ||
        String(existingSub.promo_code || '').toUpperCase() === 'FREE_TRIAL_7D' ||
        String(existingSub.payment_reference || '').toUpperCase().startsWith('FREE-') ||
        String(existingSub.payment_reference || '').toUpperCase().startsWith('PROMO-') ||
        String(existingSub.payment_reference || '').toUpperCase().startsWith('TRIAL-');

      if (!isFreeOrTrial && (!effectiveTidForApproval || effectiveTidForApproval.length < 4)) {
        return jsonError(
          'Transaction ID is mandatory before approving payment. Please enter or fetch the Transaction ID from the receipt and verify it against the database.',
          400
        );
      }
    }

    const tidToDupCheck = cleanAction === 'APPROVE' ? effectiveTidForApproval : staffProvidedTid;
    if (tidToDupCheck) {
      const tidParts = tidToDupCheck
        .split(/\s*\+\s*|\s*,\s*/)
        .map((t) => t.trim())
        .filter((t) => t && !isPendingTransactionRef(t));
      for (const singleTid of tidParts) {
        const dupCheck = await sql`
          SELECT s.id, s.status, s.plan_name, u.full_name, u.business_name, u.phone
          FROM user_subscriptions s
          LEFT JOIN users u ON u.id = s.user_id
          WHERE s.id <> ${id}::uuid
            AND s.status <> 'REJECTED'::subscription_status_enum
            AND (
              UPPER(TRIM(COALESCE(s.payment_reference, ''))) = ${singleTid}
              OR UPPER(TRIM(COALESCE(s.payment_reference, ''))) LIKE ${singleTid + ' +%'}
              OR UPPER(TRIM(COALESCE(s.payment_reference, ''))) LIKE ${'%+ ' + singleTid}
              OR UPPER(TRIM(COALESCE(s.payment_reference, ''))) LIKE ${'%+ ' + singleTid + ' +%'}
            )
          LIMIT 1;
        `.catch(() => []);
        if (dupCheck.length > 0) {
          const holder = dupCheck[0].business_name || dupCheck[0].full_name || 'another partner';
          const holderPhone = dupCheck[0].phone ? ` (${dupCheck[0].phone})` : '';
          return jsonError(
            `FRAUD / DUPLICATE ALERT: Transaction ID "${singleTid}" is already used on ${holder}${holderPhone} [${dupCheck[0].status}]. Approval blocked!`,
            409
          );
        }
      }
    }

    let updated: any[] = [];

    if (cleanAction === 'UPDATE_TID') {
      updated = await sql`
        UPDATE user_subscriptions
        SET payment_reference = ${staffProvidedTid},
            updated_at = NOW()
        WHERE id = ${id}::uuid
        RETURNING *;
      `;
      if (updated[0]) {
        await sql`
          UPDATE subscription_payments
          SET payment_reference = ${staffProvidedTid},
              updated_at = NOW()
          WHERE subscription_id = ${id}::uuid;
        `.catch(() => {});
        await sql`
          UPDATE partner_upsell_leads
          SET transaction_ref = ${staffProvidedTid},
              updated_at = NOW()
          WHERE user_id = ${updated[0].user_id}::uuid
            AND (
              transaction_ref IS NULL
              OR TRIM(transaction_ref) = ''
              OR UPPER(TRIM(transaction_ref)) = 'TID_PENDING'
            );
        `.catch(() => {});
      }
    } else if (cleanAction === 'APPROVE') {
      const subTarget = await sql`
        SELECT s.id, s.user_id, COALESCE(s.purchase_type, 'SUBSCRIPTION') AS purchase_type,
               s.parent_subscription_id, s.featured_quota, s.featured_duration_days,
               s.weekly_boost_quota, s.includes_verified_badge, s.plan_name,
               u.role, u.provider_subtype
        FROM user_subscriptions s
        LEFT JOIN users u ON u.id = s.user_id
        WHERE s.id = ${id}::uuid
        LIMIT 1;
      `;

      const targetRow = subTarget[0];
      if (!targetRow) {
        return jsonError('Subscription record not found.', 404);
      }

      const isAddonApproval = String(targetRow.purchase_type || 'SUBSCRIPTION').toUpperCase() === 'FEATURED_ADDON';

      if (isAddonApproval) {
        // Standalone Featured Ads & Verified Badge approval:
        // NEVER expire the partner's active base subscription! Cap expiry strictly to baseSub.expires_at!
        const activeBaseRows = await sql`
          SELECT id, expires_at, featured_quota, weekly_boost_quota, featured_entitlement_expires_at
          FROM user_subscriptions
          WHERE user_id = ${targetRow.user_id}::uuid
            AND COALESCE(purchase_type, 'SUBSCRIPTION') <> 'FEATURED_ADDON'
            AND status = 'ACTIVE'::subscription_status_enum
            AND (expires_at IS NULL OR expires_at > NOW())
          ORDER BY expires_at DESC NULLS LAST, created_at DESC
          LIMIT 1;
        `.catch(() => []);

        const baseSub = activeBaseRows[0];
        const addonDurDays = Math.max(1, Number(targetRow.featured_duration_days || 7));
        const addonSlots = Math.max(1, Number(targetRow.featured_quota || 1));
        const addonBoosts = Math.max(1, Number(targetRow.weekly_boost_quota || 3));
        const rawEndMs = Date.now() + addonDurDays * 86_400_000;
        const baseExpMs = baseSub?.expires_at ? new Date(baseSub.expires_at).getTime() : rawEndMs;
        const cappedExpiryIso = new Date(Math.min(rawEndMs, baseExpMs)).toISOString();

        updated = await sql`
          UPDATE user_subscriptions
          SET status = 'ACTIVE'::subscription_status_enum,
              approved_by = ${session.id}::uuid,
              payment_reference = COALESCE(NULLIF(${staffProvidedTid}, ''), payment_reference),
              started_at = NOW(),
              expires_at = ${cappedExpiryIso}::timestamptz,
              featured_entitlement_expires_at = ${cappedExpiryIso}::timestamptz,
              rejection_reason = NULL,
              updated_at = NOW()
          WHERE id = ${id}::uuid
          RETURNING *;
        `;

        if (baseSub) {
          await sql`
            UPDATE user_subscriptions
            SET featured_quota = CASE
                  WHEN featured_entitlement_expires_at IS NOT NULL AND featured_entitlement_expires_at > NOW()
                  THEN COALESCE(featured_quota, 0) + ${addonSlots}
                  ELSE ${addonSlots}
                END,
                weekly_boost_quota = GREATEST(COALESCE(weekly_boost_quota, 0), ${addonBoosts}),
                includes_verified_badge = true,
                featured_duration_days = ${addonDurDays},
                featured_entitlement_expires_at = LEAST(
                  COALESCE(expires_at, ${cappedExpiryIso}::timestamptz),
                  GREATEST(
                    CASE
                      WHEN featured_entitlement_expires_at IS NOT NULL AND featured_entitlement_expires_at > NOW()
                      THEN featured_entitlement_expires_at
                      ELSE ${cappedExpiryIso}::timestamptz
                    END,
                    ${cappedExpiryIso}::timestamptz
                  )
                ),
                updated_at = NOW()
            WHERE id = ${baseSub.id}::uuid;
          `.catch(() => {});
        }
      } else {
        let days = body.extendDays !== undefined ? (parseIntInRange(extendDays, 1, 1095) ?? 30) : 30;
        let planFeatDays = Math.max(0, Number(targetRow.featured_duration_days || 0));
        if (body.extendDays === undefined) {
          const subMeta = await sql`
            SELECT s.promo_code, p.duration_days, p.billing_cycle, p.featured_duration_days
            FROM user_subscriptions s
            LEFT JOIN subscription_plans p ON p.id = s.plan_id
            WHERE s.id = ${id}::uuid
            LIMIT 1;
          `.catch(() => []);
          if (subMeta[0]) {
            const baseD = Number(subMeta[0].duration_days) > 0
              ? Number(subMeta[0].duration_days)
              : String(subMeta[0].billing_cycle || '').toUpperCase() === 'ANNUAL'
              ? 365
              : 30;
            let promoExtra = 0;
            if (subMeta[0].promo_code) {
              const pRows = await sql`
                SELECT extra_duration_days FROM promo_codes WHERE UPPER(code) = ${String(subMeta[0].promo_code).toUpperCase()} LIMIT 1;
              `.catch(() => []);
              promoExtra = Number(pRows[0]?.extra_duration_days || 0);
            }
            days = Math.min(1095, Math.max(1, baseD + promoExtra));
            if (planFeatDays <= 0 && Number(targetRow.featured_quota || 0) > 0) {
              planFeatDays = Math.max(1, Number(subMeta[0].featured_duration_days || 30));
            }
          }
        }
        // Stack renewal onto any existing ACTIVE base subscription's expires_at so remaining days are never lost
        let stackBaseIso: string | null = null;
        let carryFeaturedQuota = 0;
        let carryWeeklyBoosts = 0;
        let carryFeatExpiresIso: string | null = null;
        if (targetRow.user_id) {
          const activeOthers = await sql`
            SELECT id, expires_at, featured_quota, weekly_boost_quota, includes_verified_badge, featured_entitlement_expires_at
            FROM user_subscriptions
            WHERE user_id = ${targetRow.user_id}::uuid
              AND id <> ${id}::uuid
              AND COALESCE(purchase_type, 'SUBSCRIPTION') <> 'FEATURED_ADDON'
              AND status = 'ACTIVE'::subscription_status_enum
              AND expires_at IS NOT NULL
              AND expires_at > NOW()
            ORDER BY expires_at DESC
            LIMIT 1;
          `.catch(() => []);
          if (activeOthers[0]?.expires_at) {
            stackBaseIso = new Date(activeOthers[0].expires_at).toISOString();
            const prevFeatExp = activeOthers[0].featured_entitlement_expires_at
              ? new Date(activeOthers[0].featured_entitlement_expires_at).getTime()
              : 0;
            if (
              Number(activeOthers[0].featured_quota || 0) > 0 &&
              prevFeatExp > Date.now()
            ) {
              carryFeaturedQuota = Number(activeOthers[0].featured_quota || 0);
              carryWeeklyBoosts = Number(activeOthers[0].weekly_boost_quota || 0);
              carryFeatExpiresIso = new Date(prevFeatExp).toISOString();
            }
          }
          // Mark superseded older ACTIVE base subscription rows as EXPIRED so only one active cycle row remains (keeping revenue intact)
          await sql`
            UPDATE user_subscriptions
            SET status = 'EXPIRED'::subscription_status_enum, updated_at = NOW()
            WHERE user_id = ${targetRow.user_id}::uuid
              AND id <> ${id}::uuid
              AND COALESCE(purchase_type, 'SUBSCRIPTION') <> 'FEATURED_ADDON'
              AND status = 'ACTIVE'::subscription_status_enum;
          `.catch(() => {});
        }

        const newFeatQuota = Number(targetRow.featured_quota || 0) + carryFeaturedQuota;
        const newBoostQuota = Math.max(Number(targetRow.weekly_boost_quota || 0), carryWeeklyBoosts);
        const newVerified = Boolean(
          newFeatQuota > 0 && (targetRow.includes_verified_badge || carryFeaturedQuota > 0)
        );
        const newSubEndMs =
          (stackBaseIso ? new Date(stackBaseIso).getTime() : Date.now()) + days * 86_400_000;
        let newFeatExpIso: string | null = null;
        if (Number(targetRow.featured_quota || 0) > 0) {
          const effFeatDays = planFeatDays > 0 ? planFeatDays : 30;
          const rawFeatEndMs = Date.now() + effFeatDays * 86_400_000;
          const carriedMs = carryFeatExpiresIso ? new Date(carryFeatExpiresIso).getTime() : 0;
          newFeatExpIso = new Date(Math.min(newSubEndMs, Math.max(rawFeatEndMs, carriedMs))).toISOString();
        } else if (carryFeatExpiresIso) {
          newFeatExpIso = carryFeatExpiresIso;
        }

        updated = stackBaseIso
          ? await sql`
              UPDATE user_subscriptions
              SET status = 'ACTIVE'::subscription_status_enum,
                  approved_by = ${session.id}::uuid,
                  payment_reference = COALESCE(NULLIF(${staffProvidedTid}, ''), payment_reference),
                  started_at = ${stackBaseIso}::timestamptz,
                  expires_at = ${stackBaseIso}::timestamptz + (${days} * INTERVAL '1 day'),
                  featured_quota = ${newFeatQuota},
                  weekly_boost_quota = ${newBoostQuota},
                  includes_verified_badge = ${newVerified},
                  featured_entitlement_expires_at = ${newFeatExpIso}::timestamptz,
                  has_been_extended = false,
                  extended_days_total = 0,
                  rejection_reason = NULL,
                  updated_at = NOW()
              WHERE id = ${id}::uuid
              RETURNING *;
            `
          : await sql`
              UPDATE user_subscriptions
              SET status = 'ACTIVE'::subscription_status_enum,
                  approved_by = ${session.id}::uuid,
                  payment_reference = COALESCE(NULLIF(${staffProvidedTid}, ''), payment_reference),
                  started_at = COALESCE(started_at, NOW()),
                  expires_at = NOW() + (${days} * INTERVAL '1 day'),
                  featured_quota = ${newFeatQuota},
                  weekly_boost_quota = ${newBoostQuota},
                  includes_verified_badge = ${newVerified},
                  featured_entitlement_expires_at = ${newFeatExpIso}::timestamptz,
                  has_been_extended = false,
                  extended_days_total = 0,
                  rejection_reason = NULL,
                  updated_at = NOW()
              WHERE id = ${id}::uuid
              RETURNING *;
            `;
      }
      if (updated[0]) {
        await sql`
          UPDATE subscription_payments
          SET status = 'CONFIRMED',
              payment_reference = COALESCE(NULLIF(${staffProvidedTid}, ''), payment_reference),
              verified_by = ${session.id}::uuid,
              verified_at = NOW(),
              updated_at = NOW()
          WHERE subscription_id = ${id}::uuid AND status IN ('PENDING_APPROVAL', 'CONFIRMED');
        `.catch(() => {});

        const reactivatedCount = await reactivateApprovedPartnerListingsOnRenewal(
          sql,
          String(updated[0].user_id)
        );
        const partnerRole = String(subTarget[0]?.role || '').toUpperCase();
        const partnerSubtype = String(subTarget[0]?.provider_subtype || '').toUpperCase();
        const partnerLink =
          partnerRole === 'DRIVER'
            ? '/driver?tab=subscription'
            : partnerRole === 'PROVIDER'
            ? partnerSubtype === 'CITY_TO_CITY'
              ? '/intercity?tab=billing'
              : partnerSubtype === 'COMMERCIAL_CARGO'
              ? '/provider?mode=commercial_cargo&tab=subscription'
              : '/provider?mode=pick_and_drop&tab=subscription'
            : '/lister?tab=subscription';
        await sql`
          INSERT INTO notifications (user_id, type, title, message, link_url)
          VALUES (
            ${updated[0].user_id}::uuid,
            'SUBSCRIPTION_APPROVED',
            ${isAddonApproval ? 'Featured Ads & Blue Verified Badge Activated ★' : 'Subscription Approved 🎉'},
            ${
              isAddonApproval
                ? `Your Featured Ads & Blue Verified Star Badge are now active until ${updated[0].expires_at ? new Date(updated[0].expires_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : 'your pass expiry'}! Open your listings to feature & boost them.`
                : reactivatedCount > 0
                ? `Your subscription is now Active! ${reactivatedCount} previously approved listing(s) / route(s) have been automatically reactivated.`
                : 'Your subscription is now Active! You can now publish your listings & unlock your Digital Showroom link.'
            },
            ${partnerLink}
          );
        `.catch((error: unknown) => {
          console.error('Failed to create subscription approval notification:', error);
        });

        // Credit the assigned or claiming Agent with the conversion sale & commission,
        // and assign the Account Holder Agent badge on the Partner until their next renewal/charge cycle!
        try {
          const leadRows = await sql`
            SELECT pul.assigned_agent_id, pul.assigned_agent_name, pul.converted_by_agent_id,
                   u.assigned_agent_id AS user_assigned_id, u.assigned_agent_name AS user_assigned_name,
                   u.account_holder_agent_id, u.account_holder_agent_name, u.full_name AS partner_name, u.business_name
            FROM users u
            LEFT JOIN partner_upsell_leads pul ON pul.user_id = u.id
            WHERE u.id = ${updated[0].user_id}::uuid
            LIMIT 1;
          `;
          const lInfo = leadRows[0] || {};
          const creditedAgentId =
            lInfo.assigned_agent_id ||
            lInfo.user_assigned_id ||
            (session.role === 'AGENT' ? session.id : null);
          let creditedAgentName =
            lInfo.assigned_agent_name ||
            lInfo.user_assigned_name ||
            (session.role === 'AGENT' ? (session.name || session.email || 'Agent') : null);
          let commRate = 10;

          if (creditedAgentId && isValidUuid(creditedAgentId)) {
            const staffRows = await sql`
              SELECT full_name, COALESCE(commission_rate_percent, 10)::float AS comm_rate
              FROM platform_staff
              WHERE id = ${creditedAgentId}::uuid
              LIMIT 1;
            `.catch(() => []);
            if (staffRows[0]) {
              creditedAgentName = staffRows[0].full_name || creditedAgentName;
              commRate = Number(staffRows[0].comm_rate ?? 10);
            }
          }

          if (creditedAgentId) {
            const paidAmount = Number(updated[0].amount_paid_pkr || 0);
            const commAmount = Math.round((paidAmount * commRate) / 100);
            const holdUntilIso = updated[0].expires_at
              ? new Date(updated[0].expires_at).toISOString()
              : new Date(Date.now() + 30 * 86400000).toISOString();

            await sql`
              UPDATE users
              SET assigned_agent_id = ${creditedAgentId},
                  assigned_agent_name = ${creditedAgentName},
                  account_holder_agent_id = ${creditedAgentId},
                  account_holder_agent_name = ${creditedAgentName},
                  account_holder_since = NOW(),
                  account_holder_until = ${holdUntilIso}::timestamptz,
                  updated_at = NOW()
              WHERE id = ${updated[0].user_id}::uuid;
            `.catch(() => {});

            await sql`
              INSERT INTO partner_upsell_leads (
                user_id, assigned_agent_id, assigned_agent_name, assigned_at,
                contacted_at, status, converted_by_agent_id, converted_by_agent_name,
                converted_at, converted_amount_pkr, converted_plan_name,
                payment_mode, transaction_ref, revenue_recorded,
                commission_rate_percent, commission_amount_pkr, account_holder_until, updated_at
              ) VALUES (
                ${updated[0].user_id}::uuid,
                ${creditedAgentId},
                ${creditedAgentName},
                NOW(),
                NOW(),
                'CONVERTED',
                ${creditedAgentId},
                ${creditedAgentName},
                NOW(),
                ${paidAmount},
                ${updated[0].plan_name || 'Partner Plan'},
                ${updated[0].payment_mode || 'Verified Payment'},
                ${updated[0].payment_reference || null},
                true,
                ${commRate},
                ${commAmount},
                ${holdUntilIso}::timestamptz,
                NOW()
              )
              ON CONFLICT (user_id) DO UPDATE SET
                status = 'CONVERTED',
                assigned_agent_id = COALESCE(partner_upsell_leads.assigned_agent_id, EXCLUDED.assigned_agent_id),
                assigned_agent_name = COALESCE(partner_upsell_leads.assigned_agent_name, EXCLUDED.assigned_agent_name),
                converted_by_agent_id = EXCLUDED.converted_by_agent_id,
                converted_by_agent_name = EXCLUDED.converted_by_agent_name,
                converted_at = NOW(),
                converted_amount_pkr = EXCLUDED.converted_amount_pkr,
                converted_plan_name = EXCLUDED.converted_plan_name,
                payment_mode = EXCLUDED.payment_mode,
                transaction_ref = EXCLUDED.transaction_ref,
                revenue_recorded = true,
                commission_rate_percent = EXCLUDED.commission_rate_percent,
                commission_amount_pkr = EXCLUDED.commission_amount_pkr,
                account_holder_until = EXCLUDED.account_holder_until,
                updated_at = NOW();
            `.catch(() => {});

            if (isValidUuid(creditedAgentId)) {
              const pTitle = lInfo.business_name || lInfo.partner_name || 'Partner';
              await sql`
                INSERT INTO notifications (user_id, type, title, message, link_url, is_read)
                VALUES (
                  ${creditedAgentId}::uuid,
                  'LEAD_CONVERTED',
                  '🎉 Assigned Lead Converted!',
                  ${`${pTitle} is now an Active Subscriber (${updated[0].plan_name || 'Partner Plan'}). You are assigned as Account Holder until next renewal.`},
                  '/agent?tab=followups',
                  FALSE
                );
              `.catch(() => {});
            }
          }
        } catch (convErr) {
          console.warn('Upsell conversion credit sync note:', convErr);
        }
      }
    } else if (cleanAction === 'REJECT') {
      const reason = sanitizePlainText(rejectionReason || 'Payment could not be verified.', 500);
      updated = await sql`
        UPDATE user_subscriptions
        SET status = 'REJECTED'::subscription_status_enum,
            approved_by = ${session.id}::uuid,
            rejection_reason = ${reason},
            updated_at = NOW()
        WHERE id = ${id}::uuid
        RETURNING *;
      `;
      if (updated[0]) {
        await sql`
          UPDATE subscription_payments
          SET status = 'REJECTED', verified_by = ${session.id}::uuid, verified_at = NOW(), rejection_reason = ${reason}, updated_at = NOW()
          WHERE subscription_id = ${id}::uuid AND status = 'PENDING_APPROVAL';
        `.catch(() => {});

        await sql`
          INSERT INTO notifications (user_id, type, title, message, link_url)
          VALUES (
            ${updated[0].user_id}::uuid,
            'SUBSCRIPTION_UPDATE',
            'Subscription payment rejected',
            ${`Your subscription payment was rejected: ${reason}. Please submit a valid payment proof.`},
            ${`/subscription?editId=${updated[0].id}`}
          );
        `.catch((error: unknown) => {
          console.error('Failed to create subscription rejection notification:', error);
        });
      }
    } else if (cleanAction === 'EXTEND') {
      const days = parseIntInRange(extendDays, 1, 1095);
      if (days === null) return jsonError('extendDays must be between 1 and 1095.', 400);
      await sql`
        ALTER TABLE user_subscriptions
        ADD COLUMN IF NOT EXISTS has_been_extended BOOLEAN DEFAULT false,
        ADD COLUMN IF NOT EXISTS extended_days_total INTEGER DEFAULT 0;
      `.catch(() => {});
      const extCheck = await sql`
        SELECT COALESCE(has_been_extended, false) as has_been_extended
        FROM user_subscriptions WHERE id = ${id}::uuid LIMIT 1;
      `;
      if (extCheck[0]?.has_been_extended) {
        return jsonError('This subscription has already been extended once. No double extension allowed until next purchase.', 400);
      }
      updated = await sql`
        UPDATE user_subscriptions
        SET status = 'ACTIVE'::subscription_status_enum,
            expires_at = COALESCE(GREATEST(expires_at, NOW()), NOW()) + (${days} * INTERVAL '1 day'),
            has_been_extended = true,
            extended_days_total = COALESCE(extended_days_total, 0) + ${days},
            updated_at = NOW()
        WHERE id = ${id}::uuid
        RETURNING *;
      `;
      if (updated[0]?.user_id) {
        await reactivateApprovedPartnerListingsOnRenewal(sql, String(updated[0].user_id));
      }
    } else if (cleanAction === 'PAUSE') {
      updated = await sql`
        UPDATE user_subscriptions
        SET status = 'PAUSED'::subscription_status_enum, updated_at = NOW()
        WHERE id = ${id}::uuid
        RETURNING *;
      `;
      if (updated[0]?.user_id) {
        await Promise.all([
          sql`UPDATE vehicle_listings SET is_paused = true, pause_reason = 'Subscription Paused by Admin', updated_at = NOW() WHERE owner_id = ${updated[0].user_id}::uuid AND COALESCE(is_paused, false) = false;`.catch(() => {}),
          sql`UPDATE chauffeur_profiles SET is_paused = true, updated_at = NOW() WHERE user_id = ${updated[0].user_id}::uuid AND COALESCE(is_paused, false) = false;`.catch(() => {}),
          sql`UPDATE shuttle_routes SET is_active = false, updated_at = NOW() WHERE provider_id = ${updated[0].user_id}::uuid AND is_active = true;`.catch(() => {}),
          sql`UPDATE mover_listings SET is_paused = true, updated_at = NOW() WHERE provider_id = ${updated[0].user_id}::uuid AND COALESCE(is_paused, false) = false;`.catch(() => {}),
          sql`UPDATE intercity_trips SET is_paused = true, updated_at = NOW() WHERE provider_id = ${updated[0].user_id}::uuid AND COALESCE(is_paused, false) = false;`.catch(() => {}),
        ]);
      }
    } else if (cleanAction === 'RESUME') {
      updated = await sql`
        UPDATE user_subscriptions
        SET status = 'ACTIVE'::subscription_status_enum, updated_at = NOW()
        WHERE id = ${id}::uuid
        RETURNING *;
      `;
      if (updated[0]?.user_id) {
        await reactivateApprovedPartnerListingsOnRenewal(sql, String(updated[0].user_id));
      }
    }

    if (updated.length === 0) {
      return jsonError('Subscription record not found.', 404);
    }

    const sub = updated[0];
    if (cleanAction !== 'APPROVE' && cleanAction !== 'REJECT' && cleanAction !== 'UPDATE_TID') {
      await sql`
        INSERT INTO notifications (user_id, type, title, message, link_url)
        VALUES (
          ${sub.user_id}::uuid,
          'SUBSCRIPTION_UPDATE',
          ${`Subscription ${cleanAction}`},
          ${`Your subscription (${sub.plan_name || 'Partner Plan'}) status is now ${sub.status}.`},
          '/subscription'
        );
      `.catch((error: unknown) => {
        console.error('Failed to create subscription update notification:', error);
      });
    }

    await logAuditEvent({
      actorId: session.id,
      actorRole: session.role,
      actionType: cleanAction === 'UPDATE_TID' ? 'SUBSCRIPTION_TID_UPDATED' : `SUBSCRIPTION_${cleanAction}`,
      targetResource: 'USER_SUBSCRIPTION',
      resourceId: sub.id,
      ipAddress: getClientIp(req),
      stateDelta: {
        action: cleanAction,
        newStatus: sub.status,
        ...(staffProvidedTid ? { paymentReference: staffProvidedTid } : {}),
      },
    }).catch(() => {});

    return NextResponse.json({ success: true, subscription: sub }, { headers: NO_STORE_HEADERS });
  } catch (error) {
    return safeApiError(error, 'Failed to update subscription.');
  }
}

/**
 * PUT /api/subscriptions - Partner edits their own PENDING_APPROVAL subscription request
 */
export async function PUT(req: NextRequest) {
  const csrfErr = validateCsrfOrigin(req);
  if (csrfErr) return csrfErr;

  const auth = await requireSession(req);
  if (auth.error) return auth.error;
  const { session } = auth;

  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return jsonError('Invalid JSON payload.', 400);
    }
    const { id, paymentMode, paymentReference, paymentSlipUrl, paymentSlipUrls } = body as Record<string, unknown>;
    if (!isValidUuid(id)) {
      return jsonError('Valid subscription id UUID is required.', 400);
    }

    const sql = getNeonSqlClient();
    const existing = await sql`
      SELECT id, user_id, status, payment_slip_url, COALESCE(payment_slip_urls, '{}') as payment_slip_urls FROM user_subscriptions
      WHERE id = ${id}::uuid AND user_id = ${session.id}::uuid
      LIMIT 1;
    `;
    if (existing.length === 0) {
      return jsonError('Subscription request not found.', 404);
    }
    if (existing[0].status !== 'PENDING_APPROVAL' && existing[0].status !== 'REJECTED') {
      return jsonError('Approved subscription requests cannot be edited.', 403);
    }

    const cleanMode = paymentMode ? sanitizePlainText(paymentMode, 80) : null;
    const { primarySlip: cleanSlip, allSlips: cleanSlipUrls } = sanitizeSlipUrlsInput(
      paymentSlipUrl,
      paymentSlipUrls
    );
    const hasEffectiveSlip = Boolean(cleanSlip || existing[0].payment_slip_url);
    const normalizedEditTid =
      paymentReference !== undefined ? normalizeSubmittedTid(paymentReference) : null;

    if (normalizedEditTid !== null && !normalizedEditTid && !hasEffectiveSlip) {
      return jsonError('Please upload a payment slip screenshot or enter a Transaction Reference ID.', 400);
    }

    if (normalizedEditTid) {
      const dupEdit = await sql`
        SELECT id FROM user_subscriptions
        WHERE id <> ${id}::uuid
          AND UPPER(TRIM(COALESCE(payment_reference, ''))) = ${normalizedEditTid}
          AND status <> 'REJECTED'::subscription_status_enum
        LIMIT 1;
      `.catch(() => []);
      if (dupEdit.length > 0) {
        return jsonError(
          'This Transaction Reference ID has already been used on another payment record. Please verify your receipt or leave it blank for verification.',
          409
        );
      }
    }

    const cleanRef =
      normalizedEditTid !== null ? (normalizedEditTid || TID_PENDING_MARKER) : null;

    const nextSlipUrls = cleanSlipUrls.length > 0 ? cleanSlipUrls : null;

    const updated = await sql`
      UPDATE user_subscriptions
      SET payment_mode = COALESCE(${cleanMode}, payment_mode),
          payment_reference = COALESCE(${cleanRef}, payment_reference),
          payment_slip_url = COALESCE(${cleanSlip}, payment_slip_url),
          payment_slip_urls = COALESCE(${nextSlipUrls}, payment_slip_urls),
          status = CASE WHEN status = 'REJECTED'::subscription_status_enum THEN 'PENDING_APPROVAL'::subscription_status_enum ELSE status END,
          rejection_reason = CASE WHEN status = 'REJECTED'::subscription_status_enum THEN NULL ELSE rejection_reason END,
          updated_at = NOW()
      WHERE id = ${id}::uuid AND user_id = ${session.id}::uuid AND status IN ('PENDING_APPROVAL'::subscription_status_enum, 'REJECTED'::subscription_status_enum)
      RETURNING *;
    `;

    await sql`
      UPDATE subscription_payments
      SET payment_mode = COALESCE(${cleanMode}, payment_mode),
          payment_reference = COALESCE(${cleanRef}, payment_reference),
          slip_url = COALESCE(${cleanSlip}, slip_url),
          slip_urls = COALESCE(${nextSlipUrls}, slip_urls),
          status = CASE WHEN status = 'REJECTED' THEN 'PENDING_APPROVAL' ELSE status END,
          updated_at = NOW()
      WHERE subscription_id = ${id}::uuid AND status IN ('PENDING_APPROVAL', 'REJECTED');
    `.catch(() => {});

    // Notify Super Admin & Agents when a partner updates/resubmits a payment receipt or TID
    if (updated[0]) {
      const partnerDisplayName = session.name || session.email || 'Partner';
      const staffRecipients = await sql`
        SELECT id, role FROM users
        WHERE deleted_at IS NULL AND role IN ('SUPER_ADMIN', 'AGENT')
        LIMIT 30;
      `.catch(() => []);
      for (const stRow of staffRecipients) {
        if (!stRow?.id || String(stRow.id) === String(session.id)) continue;
        const isAgent = String(stRow.role).toUpperCase() === 'AGENT';
        await sql`
          INSERT INTO notifications (user_id, type, title, message, link_url, is_read)
          VALUES (
            ${stRow.id}::uuid,
            'SUBSCRIPTION_SUBMITTED',
            '✏️ Updated Subscription Receipt Submitted',
            ${`${partnerDisplayName} updated payment proof for "${updated[0].plan_name || 'Partner Pass'}". Please verify TID.`},
            ${isAgent ? '/agent?tab=payments' : '/admin?tab=approvals&subTab=subscriptions'},
            FALSE
          );
        `.catch(() => {});
      }
    }

    return NextResponse.json({ success: true, subscription: updated[0] }, { headers: NO_STORE_HEADERS });
  } catch (error) {
    return safeApiError(error, 'Failed to edit subscription request.');
  }
}

/**
 * DELETE /api/subscriptions?id=<uuid> - Partner deletes their own PENDING_APPROVAL subscription request
 */
export async function DELETE(req: NextRequest) {
  const csrfErr = validateCsrfOrigin(req);
  if (csrfErr) return csrfErr;

  const auth = await requireSession(req);
  if (auth.error) return auth.error;
  const { session } = auth;

  try {
    const id = req.nextUrl.searchParams.get('id');
    if (!isValidUuid(id)) {
      return jsonError('Valid subscription id UUID is required.', 400);
    }

    const sql = getNeonSqlClient();
    const existing = await sql`
      SELECT id, user_id, status FROM user_subscriptions
      WHERE id = ${id}::uuid AND user_id = ${session.id}::uuid
      LIMIT 1;
    `;
    if (existing.length === 0) {
      return jsonError('Subscription request not found.', 404);
    }
    if (existing[0].status !== 'PENDING_APPROVAL') {
      return jsonError('Approved or rejected subscription requests cannot be deleted.', 403);
    }

    await sql`DELETE FROM subscription_payments WHERE subscription_id = ${id}::uuid AND status = 'PENDING_APPROVAL';`.catch(() => {});
    await sql`DELETE FROM user_subscriptions WHERE id = ${id}::uuid AND user_id = ${session.id}::uuid AND status = 'PENDING_APPROVAL'::subscription_status_enum;`;

    return NextResponse.json({ success: true, deletedId: id }, { headers: NO_STORE_HEADERS });
  } catch (error) {
    return safeApiError(error, 'Failed to delete subscription request.');
  }
}
