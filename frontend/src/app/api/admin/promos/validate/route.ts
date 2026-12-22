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

/**
 * POST /api/admin/promos/validate - Server-side promo code validation & discount calculation
 */
export async function POST(req: NextRequest) {
  const csrfErr = validateCsrfOrigin(req);
  if (csrfErr) return csrfErr;

  const clientIp = getClientIp(req);
  const rl = checkRateLimit(`promo_val:${clientIp}`, 30, 15 * 60_000);
  if (!rl.allowed) {
    return rateLimitExceededResponse(rl.retryAfterSec);
  }

  try {
    const session = await getSessionFromRequest(req);
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return jsonError('Invalid JSON payload.', 400);
    }

    const { code, planId, amountPkr, targetRole } = body as Record<string, unknown>;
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

    const effectiveRole = session?.role || (typeof targetRole === 'string' ? targetRole.toUpperCase() : null);
    if (promo.target_role && promo.target_role !== 'ALL' && effectiveRole && promo.target_role !== effectiveRole) {
      return jsonError(`This promo code is restricted to ${promo.target_role} accounts.`, 400);
    }

    if (Array.isArray(promo.allowed_plan_ids) && promo.allowed_plan_ids.length > 0 && planId) {
      if (!promo.allowed_plan_ids.includes(String(planId))) {
        return jsonError(`Promo code ${promo.code} is not active for this selected package.`, 400);
      }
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
        if (Array.isArray(pl.allowed_promo_codes) && pl.allowed_promo_codes.length > 0 && !pl.allowed_promo_codes.includes(promo.code)) {
          return jsonError(`Promo code ${promo.code} is not enabled for ${pl.plan_name}.`, 400);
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
