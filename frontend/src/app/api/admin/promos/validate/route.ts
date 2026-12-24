import { NextRequest, NextResponse } from 'next/server';
import { getNeonSqlClient } from '@/lib/db';
import { getSessionFromRequest } from '@/lib/session';
import { checkRateLimit, getClientIp, rateLimitExceededResponse } from '@/lib/rateLimit';
import {
  NO_STORE_HEADERS,
  jsonError,
  safeApiError,
  validateCsrfOrigin,
  isValidUuid,
  sanitizePlainText,
  parseNonNegativeNumber,
} from '@/lib/apiSecurity';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

function doesPromoRoleMatch(
  promoTargetRoleRaw: unknown,
  effectiveRoleRaw: unknown,
  selectedCategoryRaw: unknown
): boolean {
  const pRole = String(promoTargetRoleRaw || 'ALL').trim().toUpperCase();
  if (!pRole || pRole === 'ALL') return true;

  const effRole = String(effectiveRoleRaw || '').trim().toUpperCase();
  const cat = String(selectedCategoryRaw || '').trim().toUpperCase();

  if (pRole === 'LISTER') {
    return effRole === 'LISTER' || cat === 'CAR_RENTAL' || cat === 'RENT_A_CAR';
  }
  if (pRole === 'DRIVER') {
    return effRole === 'DRIVER' || cat === 'DRIVER';
  }
  if (pRole === 'PROVIDER') {
    return (
      effRole === 'PROVIDER' ||
      ['CITY_TO_CITY', 'PICK_AND_DROP', 'SHIFTING', 'COMMERCIAL_CARGO'].includes(cat)
    );
  }
  if (pRole === 'CITY_TO_CITY') {
    return cat === 'CITY_TO_CITY' || (!cat && effRole === 'PROVIDER');
  }
  if (pRole === 'PICK_AND_DROP') {
    return cat === 'PICK_AND_DROP' || (!cat && effRole === 'PROVIDER');
  }
  if (pRole === 'COMMERCIAL_CARGO') {
    return cat === 'SHIFTING' || cat === 'COMMERCIAL_CARGO' || (!cat && effRole === 'PROVIDER');
  }
  return effRole ? pRole === effRole : true;
}

/**
 * POST /api/admin/promos/validate - Server-side promo code validation & strict package eligibility check
 */
export async function POST(req: NextRequest) {
  const csrfErr = validateCsrfOrigin(req);
  if (csrfErr) return csrfErr;

  const clientIp = getClientIp(req);
  const rl = checkRateLimit(`promo_val:${clientIp}`, 60, 15 * 60_000);
  if (!rl.allowed) {
    return rateLimitExceededResponse(rl.retryAfterSec);
  }

  try {
    const session = await getSessionFromRequest(req);
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return jsonError('Invalid JSON payload.', 400);
    }

    const { code, planId, planName, amountPkr, targetRole, serviceCategory } = body as Record<string, unknown>;
    const cleanCode = sanitizePlainText(code, 50).toUpperCase();
    if (!cleanCode) {
      return jsonError('Promo code is required.', 400);
    }

    const sql = getNeonSqlClient();
    await sql`
      ALTER TABLE promo_codes
      ADD COLUMN IF NOT EXISTS allowed_plan_ids TEXT[] DEFAULT '{}';
    `.catch(() => {});

    const promoRows = await sql`
      SELECT id, code, discount_type, discount_value, max_uses, used_count, target_role, expires_at, is_active, extra_duration_days, applies_on, COALESCE(allowed_plan_ids, '{}') as allowed_plan_ids
      FROM promo_codes
      WHERE UPPER(code) = ${cleanCode}
      LIMIT 1;
    `;

    if (promoRows.length === 0 || !promoRows[0].is_active) {
      return jsonError('Invalid or inactive promo code.', 404);
    }

    const promo = promoRows[0];
    if (promo.expires_at && new Date(promo.expires_at) < new Date()) {
      return jsonError('This promo code has expired.', 400);
    }
    if (promo.max_uses && promo.used_count >= promo.max_uses) {
      return jsonError('This promo code has reached its usage limit.', 400);
    }

    const allowedPlanIds: string[] = Array.isArray(promo.allowed_plan_ids)
      ? promo.allowed_plan_ids.map((x: unknown) => String(x).trim()).filter(Boolean)
      : [];

    // Resolve eligible plan names when coupon is package-scoped so user gets a clear message
    let eligiblePlanNames: string[] = [];
    if (allowedPlanIds.length > 0) {
      const uuidIds = allowedPlanIds.filter((id) => isValidUuid(id));
      if (uuidIds.length > 0) {
        const eligibleRows = await sql`
          SELECT id, plan_name FROM subscription_plans WHERE id::text = ANY(${uuidIds});
        `.catch(() => []);
        eligiblePlanNames = eligibleRows.map((r: any) => String(r.plan_name || '').trim()).filter(Boolean);
      }
    }

    // Strict Package-Scoped Validation: if coupon is bound to specific packages, it MUST match the selected package!
    if (allowedPlanIds.length > 0) {
      const incomingPlanId = typeof planId === 'string' ? planId.trim() : '';
      const incomingPlanName = typeof planName === 'string' ? planName.trim().toLowerCase() : '';
      const matchesId = Boolean(incomingPlanId && allowedPlanIds.includes(incomingPlanId));
      const matchesName =
        Boolean(incomingPlanName) &&
        eligiblePlanNames.some((n) => n.toLowerCase() === incomingPlanName);

      if (!matchesId && !matchesName) {
        const pkgHint =
          eligiblePlanNames.length > 0
            ? `only valid for: ${eligiblePlanNames.join(', ')}`
            : 'only valid for its designated subscription package';
        return jsonError(
          `Coupon "${promo.code}" is ${pkgHint} and cannot be applied to this package.`,
          400,
          {
            code: 'PACKAGE_MISMATCH',
            allowedPlanIds,
            eligiblePlanNames,
          }
        );
      }
    }

    const effectiveRole =
      typeof targetRole === 'string' && targetRole.trim()
        ? targetRole.trim().toUpperCase()
        : session?.role || null;

    // Only enforce role restriction if coupon isn't already explicitly matched by allowedPlanIds
    if (
      allowedPlanIds.length === 0 &&
      !doesPromoRoleMatch(promo.target_role, effectiveRole, serviceCategory)
    ) {
      return jsonError(
        `Promo code "${promo.code}" is only valid for ${promo.target_role} partner packages.`,
        400,
        { code: 'ROLE_MISMATCH' }
      );
    }

    let baseAmount = parseNonNegativeNumber(amountPkr, 10_000_000) ?? 0;
    if (isValidUuid(planId)) {
      const planRows = await sql`
        SELECT plan_name, price_pkr, COALESCE(allowed_promo_codes, '{}') as allowed_promo_codes
        FROM subscription_plans
        WHERE id = ${planId}::uuid
        LIMIT 1;
      `;
      if (planRows.length > 0) {
        const pl = planRows[0];
        if (
          Array.isArray(pl.allowed_promo_codes) &&
          pl.allowed_promo_codes.length > 0 &&
          !pl.allowed_promo_codes.map((c: unknown) => String(c).toUpperCase()).includes(promo.code)
        ) {
          return jsonError(`Promo code ${promo.code} is not enabled for ${pl.plan_name}.`, 400, {
            code: 'PACKAGE_MISMATCH',
          });
        }
        baseAmount = Number(pl.price_pkr || 0);
      }
    }

    const discountAmount =
      promo.discount_type === 'PERCENT'
        ? Math.round((baseAmount * Number(promo.discount_value || 0)) / 100)
        : Math.min(baseAmount, Number(promo.discount_value || 0));
    const finalAmount = Math.max(0, baseAmount - discountAmount);

    return NextResponse.json(
      {
        success: true,
        valid: true,
        promo: {
          code: promo.code,
          discountType: promo.discount_type,
          discountValue: Number(promo.discount_value),
          extraDurationDays: Number(promo.extra_duration_days || 0),
          appliesOn: promo.applies_on,
          allowedPlanIds,
          eligiblePlanNames,
          targetRole: promo.target_role || 'ALL',
          originalAmount: baseAmount,
          discountAmount,
          finalAmount,
        },
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    return safeApiError(error, 'Failed to validate promo code.');
  }
}
