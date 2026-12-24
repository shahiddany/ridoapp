import { NextRequest, NextResponse } from 'next/server';
import { getNeonSqlClient } from '@/lib/db';
import { logAuditEvent } from '@/lib/auditLogServer';
import { getClientIp } from '@/lib/rateLimit';
import {
  NO_STORE_HEADERS,
  jsonError,
  safeApiError,
  requireRoles,
  validateCsrfOrigin,
  isValidUuid,
  hasStaffPermission,
  sanitizePlainText,
  parsePositiveNumber,
  parseIntInRange,
  parseIsoDate,
  parseEnum,
} from '@/lib/apiSecurity';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const VALID_DISCOUNT_TYPES = ['PERCENT', 'FIXED'] as const;
const VALID_APPLIES_ON = ['ON_PAY', 'ON_SIGNUP', 'BOTH'] as const;
const VALID_PROMO_ROLES = [
  'ALL',
  'LISTER',
  'DRIVER',
  'PROVIDER',
  'CITY_TO_CITY',
  'PICK_AND_DROP',
  'COMMERCIAL_CARGO',
] as const;

function normalizePromoTargetRole(raw: unknown): string {
  const s = sanitizePlainText(raw, 40).toUpperCase();
  if (!s || s === 'ALL' || s === 'ALL ROLES') return 'ALL';
  if (s === 'CAR_RENTAL' || s === 'RENT_A_CAR' || s === 'OWNER' || s === 'LISTER') return 'LISTER';
  if (s === 'DRIVER' || s === 'HIRE_DRIVER') return 'DRIVER';
  if (s === 'PICK_DROP' || s === 'PICK_AND_DROP' || s === 'SHUTTLE') return 'PICK_AND_DROP';
  if (s === 'MOVERS' || s === 'SHIFTING' || s === 'HOME_SHIFTING' || s === 'CARGO' || s === 'COMMERCIAL_CARGO') {
    return 'COMMERCIAL_CARGO';
  }
  if (s === 'CITY_TO_CITY' || s === 'INTERCITY') return 'CITY_TO_CITY';
  if ((VALID_PROMO_ROLES as readonly string[]).includes(s)) return s;
  return 'ALL';
}

async function ensurePromoColumns(sql: ReturnType<typeof getNeonSqlClient>) {
  await sql`
    ALTER TABLE promo_codes
    ADD COLUMN IF NOT EXISTS allowed_plan_ids TEXT[] DEFAULT '{}',
    ADD COLUMN IF NOT EXISTS currency TEXT DEFAULT 'PKR',
    ADD COLUMN IF NOT EXISTS target_countries TEXT[] DEFAULT ARRAY[]::TEXT[];
  `.catch(() => {});
}

export async function GET(req: NextRequest) {
  const auth = await requireRoles(req, ['SUPER_ADMIN', 'AGENT']);
  if (auth.error) return auth.error;
  const { session } = auth;

  try {
    const sql = getNeonSqlClient();
    const permitted = await hasStaffPermission(sql, session, [
      'billing.manage',
      'promo.manage',
      'website.promos.view',
      'website.promos.edit',
      'website.announcement.view',
      'website.announcement.edit',
      'reports.view_dashboard',
    ]);
    if (!permitted) {
      return jsonError('Forbidden: Staff account lacks promo viewing permission.', 403);
    }

    await ensurePromoColumns(sql);
    const promos = await sql`SELECT * FROM promo_codes ORDER BY created_at DESC LIMIT 200;`;
    return NextResponse.json({ success: true, promos, count: promos.length }, { headers: NO_STORE_HEADERS });
  } catch (error) {
    return safeApiError(error, 'Failed to fetch promo codes.');
  }
}

export async function POST(req: NextRequest) {
  const csrfErr = validateCsrfOrigin(req);
  if (csrfErr) return csrfErr;

  const auth = await requireRoles(req, ['SUPER_ADMIN', 'AGENT']);
  if (auth.error) return auth.error;
  const { session } = auth;

  try {
    const sql = getNeonSqlClient();
    const permitted = await hasStaffPermission(sql, session, ['promo.manage', 'promo.create', 'website.promos.edit']);
    if (!permitted) {
      return jsonError('Forbidden: Staff account lacks promo management permission.', 403);
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return jsonError('Invalid JSON payload.', 400);
    }

    const {
      code,
      discountType = 'PERCENT',
      discountValue,
      maxUses = 100,
      targetRole = 'ALL',
      expiresAt,
      extraDurationDays = 0,
      appliesOn = 'ON_PAY',
      isActive = true,
      allowedPlanIds = [],
      currency = 'PKR',
      targetCountries = [],
    } = body as Record<string, unknown>;

    const cleanCode = sanitizePlainText(code, 50).toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    if (cleanCode.length < 2) {
      return jsonError('Promo code (alphanumeric, min 2 chars) is required.', 400);
    }

    const cleanType = parseEnum(discountType || 'PERCENT', VALID_DISCOUNT_TYPES);
    if (!cleanType) return jsonError('Invalid discountType.', 400);

    const parsedExtraDays = parseIntInRange(extraDurationDays, 0, 3650) ?? 0;
    const maxVal = cleanType === 'PERCENT' && parsedExtraDays <= 0 ? 100 : 1_000_000;
    const parsedValue = parsePositiveNumber(discountValue, maxVal);
    if (parsedValue === null) {
      return jsonError('Valid positive discountValue is required.', 400);
    }

    const parsedMaxUses = parseIntInRange(maxUses, 1, 1_000_000) ?? 100;
    const cleanAppliesOn = parseEnum(appliesOn || 'ON_PAY', VALID_APPLIES_ON) || 'ON_PAY';
    const cleanExpires = expiresAt ? parseIsoDate(expiresAt) : null;
    if (expiresAt && !cleanExpires) {
      return jsonError('Invalid expiresAt date format.', 400);
    }

    await ensurePromoColumns(sql);

    const cleanAllowedPlanIds = Array.isArray(allowedPlanIds)
      ? allowedPlanIds.map((pid) => sanitizePlainText(pid, 60)).filter(Boolean)
      : [];
    const cleanCurrency = sanitizePlainText(currency, 10).toUpperCase() || 'PKR';
    const cleanCountries = Array.isArray(targetCountries)
      ? targetCountries.map((c) => sanitizePlainText(c, 15).toUpperCase()).filter(Boolean)
      : [];
    const cleanRole = normalizePromoTargetRole(targetRole);

    const inserted = await sql`
      INSERT INTO promo_codes (
        code, discount_type, discount_value, max_uses, used_count,
        target_role, expires_at, is_active, extra_duration_days, applies_on,
        allowed_plan_ids, currency, target_countries
      ) VALUES (
        ${cleanCode},
        ${cleanType},
        ${parsedValue},
        ${parsedMaxUses},
        0,
        ${cleanRole},
        ${cleanExpires ? new Date(cleanExpires).toISOString() : null}::timestamptz,
        ${Boolean(isActive)},
        ${parsedExtraDays},
        ${cleanAppliesOn},
        ${cleanAllowedPlanIds},
        ${cleanCurrency},
        ${cleanCountries}
      )
      RETURNING *;
    `;

    await logAuditEvent({
      actorId: session.id,
      actorRole: session.role,
      actionType: 'PROMO_CODE_CREATED',
      targetResource: 'PROMO_CODES',
      resourceId: inserted[0].id,
      ipAddress: getClientIp(req),
      stateDelta: { code: cleanCode, discountType: cleanType, discountValue: parsedValue },
    }).catch(() => {});

    return NextResponse.json({ success: true, promo: inserted[0] }, { status: 201, headers: NO_STORE_HEADERS });
  } catch (error) {
    return safeApiError(error, 'Failed to create promo code.');
  }
}

export async function PATCH(req: NextRequest) {
  const csrfErr = validateCsrfOrigin(req);
  if (csrfErr) return csrfErr;

  const auth = await requireRoles(req, ['SUPER_ADMIN', 'AGENT']);
  if (auth.error) return auth.error;
  const { session } = auth;

  try {
    const sql = getNeonSqlClient();
    const permitted = await hasStaffPermission(sql, session, ['promo.manage', 'promo.create', 'website.promos.edit']);
    if (!permitted) {
      return jsonError('Forbidden: Staff account lacks promo management permission.', 403);
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return jsonError('Invalid JSON payload.', 400);
    }

    const {
      id,
      isActive,
      discountType,
      discountValue,
      maxUses,
      targetRole,
      expiresAt,
      extraDurationDays,
      appliesOn,
      allowedPlanIds,
      currency,
      targetCountries,
    } = body as Record<string, unknown>;

    if (!isValidUuid(id)) {
      return jsonError('Valid promo UUID is required.', 400);
    }

    const cleanType = discountType ? parseEnum(discountType, VALID_DISCOUNT_TYPES) : null;
    if (discountType && !cleanType) return jsonError('Invalid discountType.', 400);

    await ensurePromoColumns(sql);

    const cleanAllowedPlanIds = Array.isArray(allowedPlanIds)
      ? allowedPlanIds.map((pid) => sanitizePlainText(pid, 60)).filter(Boolean)
      : null;
    const cleanCurrency = currency !== undefined ? (sanitizePlainText(currency, 10).toUpperCase() || 'PKR') : null;
    const cleanCountries = Array.isArray(targetCountries)
      ? targetCountries.map((c) => sanitizePlainText(c, 15).toUpperCase()).filter(Boolean)
      : null;
    const cleanRole = targetRole !== undefined ? normalizePromoTargetRole(targetRole) : null;

    const updated = await sql`
      UPDATE promo_codes
      SET
        is_active = COALESCE(${typeof isActive === 'boolean' ? isActive : null}, is_active),
        discount_type = COALESCE(${cleanType}, discount_type),
        discount_value = COALESCE(${discountValue !== undefined ? parsePositiveNumber(discountValue, 1_000_000) : null}, discount_value),
        max_uses = COALESCE(${maxUses !== undefined ? parseIntInRange(maxUses, 1, 1_000_000) : null}, max_uses),
        target_role = COALESCE(${cleanRole}, target_role),
        expires_at = COALESCE(${expiresAt ? parseIsoDate(expiresAt) : null}::timestamptz, expires_at),
        extra_duration_days = COALESCE(${extraDurationDays !== undefined ? parseIntInRange(extraDurationDays, 0, 3650) : null}, extra_duration_days),
        applies_on = COALESCE(${appliesOn ? parseEnum(appliesOn, VALID_APPLIES_ON) : null}, applies_on),
        allowed_plan_ids = COALESCE(${cleanAllowedPlanIds}, allowed_plan_ids),
        currency = COALESCE(${cleanCurrency}, currency),
        target_countries = COALESCE(${cleanCountries}, target_countries)
      WHERE id = ${id}::uuid
      RETURNING *;
    `;

    if (updated.length === 0) {
      return jsonError('Promo code not found.', 404);
    }

    await logAuditEvent({
      actorId: session.id,
      actorRole: session.role,
      actionType: 'PROMO_CODE_UPDATED',
      targetResource: 'PROMO_CODES',
      resourceId: id,
      ipAddress: getClientIp(req),
      stateDelta: { isActive: updated[0].is_active },
    }).catch(() => {});

    return NextResponse.json({ success: true, promo: updated[0] }, { headers: NO_STORE_HEADERS });
  } catch (error) {
    return safeApiError(error, 'Failed to update promo code.');
  }
}

export async function DELETE(req: NextRequest) {
  const csrfErr = validateCsrfOrigin(req);
  if (csrfErr) return csrfErr;

  const auth = await requireRoles(req, ['SUPER_ADMIN', 'AGENT']);
  if (auth.error) return auth.error;
  const { session } = auth;

  try {
    const sql = getNeonSqlClient();
    const permitted = await hasStaffPermission(sql, session, ['promo.manage', 'promo.create', 'website.promos.edit']);
    if (!permitted) {
      return jsonError('Forbidden: Staff account lacks promo management permission.', 403);
    }

    const id = new URL(req.url).searchParams.get('id');
    if (!isValidUuid(id)) {
      return jsonError('Valid promo UUID is required.', 400);
    }

    const del = await sql`DELETE FROM promo_codes WHERE id = ${id}::uuid RETURNING id;`;
    if (del.length === 0) {
      return jsonError('Promo code not found.', 404);
    }

    await logAuditEvent({
      actorId: session.id,
      actorRole: session.role,
      actionType: 'PROMO_CODE_DELETED',
      targetResource: 'PROMO_CODES',
      resourceId: id,
      ipAddress: getClientIp(req),
    }).catch(() => {});

    return NextResponse.json({ success: true, deletedId: id }, { headers: NO_STORE_HEADERS });
  } catch (error) {
    return safeApiError(error, 'Failed to delete promo code.');
  }
}
