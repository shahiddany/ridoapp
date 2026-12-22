import { NextRequest, NextResponse } from 'next/server';
import { getNeonSqlClient } from '@/lib/db';
import { getSessionFromRequest } from '@/lib/session';
import { logAuditEvent } from '@/lib/auditLogServer';
import { getClientIp } from '@/lib/rateLimit';
import {
  NO_STORE_HEADERS,
  jsonError,
  safeApiError,
  requireRoles,
  validateCsrfOrigin,
  isValidUuid,
  sanitizePlainText,
  parseNonNegativeNumber,
  parseIntInRange,
  parseEnum,
} from '@/lib/apiSecurity';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const VALID_PLAN_ROLES = ['LISTER', 'DRIVER', 'PROVIDER', 'CUSTOMER'] as const;
const VALID_CYCLES = ['MONTHLY', 'QUARTERLY', 'ANNUAL', 'ONE_TIME'] as const;
let ensuredPlanCols = false;

async function ensurePlanColumns(sql: ReturnType<typeof getNeonSqlClient>) {
  if (ensuredPlanCols) return;
  await sql`
    ALTER TABLE subscription_plans
    ADD COLUMN IF NOT EXISTS duration_days INTEGER DEFAULT 30,
    ADD COLUMN IF NOT EXISTS duration_label TEXT,
    ADD COLUMN IF NOT EXISTS service_category TEXT,
    ADD COLUMN IF NOT EXISTS package_expires_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS allowed_promo_codes TEXT[] DEFAULT '{}',
    ADD COLUMN IF NOT EXISTS featured_quota INTEGER DEFAULT 0,
    ADD COLUMN IF NOT EXISTS featured_duration_days INTEGER DEFAULT 30,
    ADD COLUMN IF NOT EXISTS weekly_boost_quota INTEGER DEFAULT 0,
    ADD COLUMN IF NOT EXISTS includes_verified_badge BOOLEAN DEFAULT false;
  `.catch(() => {});
  ensuredPlanCols = true;
}

export async function GET(req: NextRequest) {
  try {
    const requestedInactive = new URL(req.url).searchParams.get('includeInactive') === 'true';
    const session = requestedInactive ? await getSessionFromRequest(req) : null;
    const isStaff = session?.role === 'SUPER_ADMIN' || session?.role === 'AGENT';
    const includeInactive = requestedInactive && isStaff;

    const sql = getNeonSqlClient();
    await ensurePlanColumns(sql);

    const plans = includeInactive
      ? await sql`SELECT * FROM subscription_plans ORDER BY display_order ASC, price_pkr ASC;`
      : await sql`
          SELECT * FROM subscription_plans
          WHERE is_active = true
            AND (package_expires_at IS NULL OR package_expires_at > NOW())
          ORDER BY display_order ASC, price_pkr ASC;
        `;

    return NextResponse.json({ success: true, plans, count: plans.length }, { headers: NO_STORE_HEADERS });
  } catch (error) {
    return safeApiError(error, 'Failed to fetch subscription plans.');
  }
}

export async function POST(req: NextRequest) {
  const csrfErr = validateCsrfOrigin(req);
  if (csrfErr) return csrfErr;

  const auth = await requireRoles(req, ['SUPER_ADMIN']);
  if (auth.error) return auth.error;
  const { session } = auth;

  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return jsonError('Invalid JSON payload.', 400);
    }

    const {
      planName,
      planSlug,
      targetRole,
      billingCycle = 'MONTHLY',
      pricePkr,
      wasPricePkr,
      maxListingsQuota = 5,
      features = [],
      description,
      audience,
      displayOrder = 0,
      isActive = true,
      durationDays = 30,
      durationLabel,
      serviceCategory,
      packageExpiresAt,
      allowedPromoCodes = [],
      featuredQuota = 0,
      featuredDurationDays = 30,
      weeklyBoostQuota,
      includesVerifiedBadge,
    } = body as Record<string, unknown>;

    const cleanName = sanitizePlainText(planName, 100);
    const cleanRole = parseEnum(targetRole, VALID_PLAN_ROLES);
    const cleanCycle = parseEnum(billingCycle || 'MONTHLY', VALID_CYCLES);
    const parsedPrice = parseNonNegativeNumber(pricePkr, 10_000_000);
    const parsedQuota = parseIntInRange(maxListingsQuota, 0, 100_000);

    if (!cleanName || !cleanRole || !cleanCycle || parsedPrice === null || parsedQuota === null) {
      return jsonError('Valid planName, targetRole, billingCycle, pricePkr, and maxListingsQuota are required.', 400);
    }

    const cleanSlug = planSlug
      ? sanitizePlainText(planSlug, 50).toLowerCase().replace(/[^a-z0-9_-]/g, '-')
      : `${cleanRole.toLowerCase()}-${cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now().toString().slice(-4)}`;

    const cleanFeatures = Array.isArray(features)
      ? features.map((f) => sanitizePlainText(f, 150)).filter(Boolean).slice(0, 20)
      : [];
    const parsedDurationDays = parseIntInRange(durationDays, 1, 3650) ?? (cleanCycle === 'ANNUAL' ? 365 : 30);
    const cleanDurationLabel = durationLabel
      ? sanitizePlainText(durationLabel, 50)
      : parsedDurationDays >= 30 && parsedDurationDays % 30 === 0
      ? `${parsedDurationDays / 30} Month${parsedDurationDays / 30 > 1 ? 's' : ''}`
      : `${parsedDurationDays} Day${parsedDurationDays > 1 ? 's' : ''}`;
    const cleanServiceCategory = serviceCategory
      ? sanitizePlainText(serviceCategory, 40).toUpperCase()
      : cleanRole === 'DRIVER'
      ? 'DRIVER'
      : cleanRole === 'LISTER'
      ? 'CAR_RENTAL'
      : 'PICK_AND_DROP';
    const cleanPkgExpiry = packageExpiresAt ? new Date(String(packageExpiresAt)).toISOString() : null;
    const cleanAllowedPromos = Array.isArray(allowedPromoCodes)
      ? allowedPromoCodes.map((c) => sanitizePlainText(c, 50).toUpperCase()).filter(Boolean)
      : [];
    const parsedFeaturedQuota = parseIntInRange(featuredQuota, 0, 100) ?? 0;
    const parsedFeaturedDuration = parseIntInRange(featuredDurationDays, 1, 365) ?? 30;
    const parsedWeeklyBoostQuota =
      weeklyBoostQuota !== undefined
        ? (parseIntInRange(weeklyBoostQuota, 0, 50) ?? 0)
        : (parsedFeaturedQuota > 0 ? 3 : 0);
    const resolvedVerifiedBadge =
      typeof includesVerifiedBadge === 'boolean'
        ? includesVerifiedBadge
        : parsedFeaturedQuota > 0;

    const sql = getNeonSqlClient();
    await ensurePlanColumns(sql);

    const inserted = await sql`
      INSERT INTO subscription_plans (
        plan_name, plan_slug, target_role, billing_cycle, price_pkr, was_price_pkr,
        max_listings_quota, features, description, audience, display_order, is_active,
        duration_days, duration_label, service_category, package_expires_at, allowed_promo_codes,
        featured_quota, featured_duration_days, weekly_boost_quota, includes_verified_badge
      ) VALUES (
        ${cleanName},
        ${cleanSlug},
        ${cleanRole}::user_role_enum,
        ${cleanCycle},
        ${parsedPrice},
        ${wasPricePkr !== undefined && wasPricePkr !== null ? parseNonNegativeNumber(wasPricePkr, 10_000_000) : null},
        ${parsedQuota},
        ${cleanFeatures},
        ${description ? sanitizePlainText(description, 500) : null},
        ${audience ? sanitizePlainText(audience, 30) : null},
        ${parseIntInRange(displayOrder, 0, 1000) ?? 0},
        ${Boolean(isActive)},
        ${parsedDurationDays},
        ${cleanDurationLabel},
        ${cleanServiceCategory},
        ${cleanPkgExpiry}::timestamptz,
        ${cleanAllowedPromos},
        ${parsedFeaturedQuota},
        ${parsedFeaturedDuration},
        ${parsedWeeklyBoostQuota},
        ${resolvedVerifiedBadge}
      )
      RETURNING *;
    `;

    await logAuditEvent({
      actorId: session.id,
      actorRole: session.role,
      actionType: 'SUBSCRIPTION_PLAN_CREATED',
      targetResource: 'SUBSCRIPTION_PLANS',
      resourceId: inserted[0].id,
      ipAddress: getClientIp(req),
      stateDelta: { planName: cleanName, targetRole: cleanRole, pricePkr: parsedPrice },
    }).catch(() => {});

    return NextResponse.json({ success: true, plan: inserted[0] }, { status: 201, headers: NO_STORE_HEADERS });
  } catch (error) {
    return safeApiError(error, 'Failed to create subscription plan.');
  }
}

export async function PATCH(req: NextRequest) {
  const csrfErr = validateCsrfOrigin(req);
  if (csrfErr) return csrfErr;

  const auth = await requireRoles(req, ['SUPER_ADMIN']);
  if (auth.error) return auth.error;
  const { session } = auth;

  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return jsonError('Invalid JSON payload.', 400);
    }

    const {
      id,
      planName,
      pricePkr,
      wasPricePkr,
      maxListingsQuota,
      features,
      description,
      audience,
      displayOrder,
      isActive,
      durationDays,
      durationLabel,
      serviceCategory,
      packageExpiresAt,
      allowedPromoCodes,
      featuredQuota,
      featuredDurationDays,
      weeklyBoostQuota,
      includesVerifiedBadge,
    } = body as Record<string, unknown>;

    if (!isValidUuid(id)) {
      return jsonError('Valid plan UUID is required.', 400);
    }

    const cleanFeatures = Array.isArray(features)
      ? features.map((f) => sanitizePlainText(f, 150)).filter(Boolean).slice(0, 20)
      : null;
    const parsedDurationDays = durationDays !== undefined ? parseIntInRange(durationDays, 1, 3650) : null;
    const cleanDurationLabel = durationLabel !== undefined
      ? sanitizePlainText(durationLabel, 50)
      : parsedDurationDays !== null
      ? parsedDurationDays >= 30 && parsedDurationDays % 30 === 0
        ? `${parsedDurationDays / 30} Month${parsedDurationDays / 30 > 1 ? 's' : ''}`
        : `${parsedDurationDays} Day${parsedDurationDays > 1 ? 's' : ''}`
      : null;
    const cleanServiceCategory = serviceCategory !== undefined ? sanitizePlainText(serviceCategory, 40).toUpperCase() : null;
    const hasExpiryField = packageExpiresAt !== undefined;
    const cleanPkgExpiry = hasExpiryField && packageExpiresAt ? new Date(String(packageExpiresAt)).toISOString() : null;
    const cleanAllowedPromos = Array.isArray(allowedPromoCodes)
      ? allowedPromoCodes.map((c) => sanitizePlainText(c, 50).toUpperCase()).filter(Boolean)
      : null;
    const parsedFeaturedQuota = featuredQuota !== undefined ? parseIntInRange(featuredQuota, 0, 100) : null;
    const parsedFeaturedDuration = featuredDurationDays !== undefined ? parseIntInRange(featuredDurationDays, 1, 365) : null;
    const parsedWeeklyBoostQuota = weeklyBoostQuota !== undefined ? parseIntInRange(weeklyBoostQuota, 0, 50) : null;
    const parsedVerifiedBadge = typeof includesVerifiedBadge === 'boolean' ? includesVerifiedBadge : null;

    const sql = getNeonSqlClient();
    await ensurePlanColumns(sql);

    const updated = await sql`
      UPDATE subscription_plans
      SET
        plan_name = COALESCE(${planName ? sanitizePlainText(planName, 100) : null}, plan_name),
        price_pkr = COALESCE(${pricePkr !== undefined ? parseNonNegativeNumber(pricePkr, 10_000_000) : null}, price_pkr),
        was_price_pkr = COALESCE(${wasPricePkr !== undefined ? parseNonNegativeNumber(wasPricePkr, 10_000_000) : null}, was_price_pkr),
        max_listings_quota = COALESCE(${maxListingsQuota !== undefined ? parseIntInRange(maxListingsQuota, 0, 100_000) : null}, max_listings_quota),
        features = COALESCE(${cleanFeatures}, features),
        description = COALESCE(${description !== undefined ? sanitizePlainText(description, 500) : null}, description),
        audience = COALESCE(${audience !== undefined ? sanitizePlainText(audience, 30).toUpperCase() : null}, audience),
        display_order = COALESCE(${displayOrder !== undefined ? parseIntInRange(displayOrder, 0, 1000) : null}, display_order),
        is_active = COALESCE(${typeof isActive === 'boolean' ? isActive : null}, is_active),
        duration_days = COALESCE(${parsedDurationDays}, duration_days),
        duration_label = COALESCE(${cleanDurationLabel}, duration_label),
        service_category = COALESCE(${cleanServiceCategory}, service_category),
        package_expires_at = CASE WHEN ${hasExpiryField} THEN ${cleanPkgExpiry}::timestamptz ELSE package_expires_at END,
        allowed_promo_codes = COALESCE(${cleanAllowedPromos}, allowed_promo_codes),
        featured_quota = COALESCE(${parsedFeaturedQuota}, featured_quota),
        featured_duration_days = COALESCE(${parsedFeaturedDuration}, featured_duration_days),
        weekly_boost_quota = COALESCE(${parsedWeeklyBoostQuota}, weekly_boost_quota),
        includes_verified_badge = COALESCE(${parsedVerifiedBadge}, includes_verified_badge),
        updated_at = NOW()
      WHERE id = ${id}::uuid
      RETURNING *;
    `;

    if (updated.length === 0) {
      return jsonError('Subscription plan not found.', 404);
    }

    await logAuditEvent({
      actorId: session.id,
      actorRole: session.role,
      actionType: 'SUBSCRIPTION_PLAN_UPDATED',
      targetResource: 'SUBSCRIPTION_PLANS',
      resourceId: id,
      ipAddress: getClientIp(req),
      stateDelta: { isActive: updated[0].is_active, pricePkr: updated[0].price_pkr },
    }).catch(() => {});

    return NextResponse.json({ success: true, plan: updated[0] }, { headers: NO_STORE_HEADERS });
  } catch (error) {
    return safeApiError(error, 'Failed to update subscription plan.');
  }
}

export async function DELETE(req: NextRequest) {
  const csrfErr = validateCsrfOrigin(req);
  if (csrfErr) return csrfErr;

  const auth = await requireRoles(req, ['SUPER_ADMIN']);
  if (auth.error) return auth.error;
  const { session } = auth;

  try {
    const id = new URL(req.url).searchParams.get('id');
    if (!isValidUuid(id)) {
      return jsonError('Valid plan UUID is required.', 400);
    }

    const sql = getNeonSqlClient();
    // Soft-deactivate if referenced by user_subscriptions, else delete
    const refs = await sql`SELECT id FROM user_subscriptions WHERE plan_id = ${id}::uuid LIMIT 1;`;
    if (refs.length > 0) {
      const deactivated = await sql`
        UPDATE subscription_plans SET is_active = false, updated_at = NOW()
        WHERE id = ${id}::uuid RETURNING id;
      `;
      if (deactivated.length === 0) return jsonError('Plan not found.', 404);
      return NextResponse.json({ success: true, archivedId: id }, { headers: NO_STORE_HEADERS });
    }

    const del = await sql`DELETE FROM subscription_plans WHERE id = ${id}::uuid RETURNING id;`;
    if (del.length === 0) return jsonError('Plan not found.', 404);

    await logAuditEvent({
      actorId: session.id,
      actorRole: session.role,
      actionType: 'SUBSCRIPTION_PLAN_DELETED',
      targetResource: 'SUBSCRIPTION_PLANS',
      resourceId: id,
      ipAddress: getClientIp(req),
    }).catch(() => {});

    return NextResponse.json({ success: true, deletedId: id }, { headers: NO_STORE_HEADERS });
  } catch (error) {
    return safeApiError(error, 'Failed to delete subscription plan.');
  }
}
