import { NextRequest, NextResponse } from 'next/server';
import { getNeonSqlClient } from '@/lib/db';
import { reactivateApprovedPartnerListingsOnRenewal } from '@/lib/featuredHelper';
import { logAuditEvent } from '@/lib/auditLogServer';
import { getClientIp } from '@/lib/rateLimit';
import {
  jsonError,
  safeApiError,
  requireRoles,
  validateCsrfOrigin,
  isValidUuid,
  hasStaffPermission,
  parseEnum,
  parsePositiveNumber,
  sanitizePlainText,
} from '@/lib/apiSecurity';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, max-age=0',
  Pragma: 'no-cache',
};

const VALID_KYC_STATUSES = ['UNVERIFIED', 'PENDING_APPROVAL', 'VERIFIED', 'REJECTED'] as const;
const VALID_DISCOUNT_TYPES = ['PERCENT', 'FIXED'] as const;

const ACTION_PERMISSION_MAP: Record<string, string[]> = {
  update_kyc: ['customer.verify_kyc', 'driver.verify_docs', 'listing.approve'],
  toggle_block_user: ['customer.suspend', 'customer.block'],
  toggle_pause_vehicle: ['listing.suspend', 'listing.activate', 'listing.pause'],
  toggle_pause_driver: ['driver.suspend', 'driver.activate'],
  toggle_pause_shuttle: ['listing.suspend', 'listing.activate'],
  toggle_pause_mover: ['listing.suspend', 'listing.activate'],
  update_subscription: ['subscription.approve', 'subscription.reject', 'billing.manage'],
  create_promo: ['promo.manage', 'promo.create'],
};

/**
 * GET /api/admin/overview - Unified Neon DB telemetry, users, listings, subscriptions, KYC, and audit logs
 */
export async function GET(req: NextRequest) {
  const auth = await requireRoles(req, ['SUPER_ADMIN', 'AGENT']);
  if (auth.error) return auth.error;
  const { session } = auth;

  try {
    const sql = getNeonSqlClient();
    const canView = await hasStaffPermission(sql, session, [
      'reports.view_dashboard',
      'customer.view',
      'listing.view',
      'booking.view',
      'driver.view',
    ]);
    if (!canView) {
      return jsonError('Forbidden: Staff account lacks dashboard permissions or is inactive.', 403);
    }

    const [
      users,
      vehicles,
      drivers,
      intercity,
      shuttles,
      movers,
      bookings,
      leads,
      subscriptions,
      plans,
      auditLogs,
      promoCodes,
    ] = await Promise.all([
      sql`SELECT id, phone, email, full_name, business_name, role, provider_subtype, city, kyc_status, is_blocked, is_deactivated, phone_verified, assigned_agent_id, assigned_agent_name, approved_services, created_at FROM users WHERE deleted_at IS NULL ORDER BY created_at DESC LIMIT 250`,
      sql`SELECT v.id, v.owner_id, v.title, v.category, v.city, v.daily_rate_pkr, v.is_paused, v.pause_reason, v.is_featured, v.featured_expires_at, COALESCE(v.is_top_trusted, false) as is_top_trusted, v.approval_status, COALESCE(v.moderation_status, v.approval_status, 'APPROVED') as moderation_status, v.created_at, COALESCE(u.business_name, u.full_name, 'Partner') as owner_name, u.phone as owner_phone FROM vehicle_listings v LEFT JOIN users u ON u.id = v.owner_id ORDER BY v.created_at DESC LIMIT 200`,
      sql`SELECT c.id, c.user_id, COALESCE(c.full_name, u.full_name, 'Driver') as full_name, c.city, c.daily_12h_rate_pkr, c.duty_status, c.verified_chauffeur, COALESCE(c.is_paused, false) as is_paused, COALESCE(c.is_featured, false) as is_featured, c.featured_expires_at, COALESCE(c.is_top_trusted, false) as is_top_trusted, COALESCE(c.moderation_status, 'APPROVED') as moderation_status, c.created_at, COALESCE(u.phone, c.phone) as owner_phone FROM chauffeur_profiles c LEFT JOIN users u ON u.id = c.user_id ORDER BY c.created_at DESC LIMIT 200`,
      sql`SELECT t.id, t.provider_id, t.origin_city, t.destination_city, t.vehicle_type, t.per_seat_fare_pkr, t.full_car_fare_pkr, t.booking_mode, t.available_seats, t.status, COALESCE(t.is_paused, false) as is_paused, COALESCE(t.is_featured, false) as is_featured, t.featured_expires_at, COALESCE(t.is_top_trusted, false) as is_top_trusted, COALESCE(t.moderation_status, 'APPROVED') as moderation_status, t.created_at, COALESCE(t.operator_name, u.business_name, u.full_name, 'Intercity Operator') as operator_name, COALESCE(t.phone, u.phone) as owner_phone FROM intercity_trips t LEFT JOIN users u ON u.id = t.provider_id ORDER BY t.created_at DESC LIMIT 200`,
      sql`SELECT s.id, s.provider_id, s.route_name, s.city, s.monthly_fare_pkr, s.available_seats, s.is_active, COALESCE(s.is_featured, false) as is_featured, s.featured_expires_at, COALESCE(s.is_top_trusted, false) as is_top_trusted, COALESCE(s.moderation_status, 'APPROVED') as moderation_status, s.created_at, COALESCE(s.operator_name, u.business_name, u.full_name, 'Shuttle Partner') as operator_name, COALESCE(s.phone, u.phone) as owner_phone FROM shuttle_routes s LEFT JOIN users u ON u.id = s.provider_id ORDER BY s.created_at DESC LIMIT 200`,
      sql`SELECT m.id, m.provider_id, m.company_name, m.city, m.vehicle_size_tier, m.truck_type, m.base_rate_pkr, m.per_km_rate_pkr, m.is_paused, COALESCE(m.is_featured, false) as is_featured, m.featured_expires_at, COALESCE(m.is_top_trusted, false) as is_top_trusted, COALESCE(m.moderation_status, 'APPROVED') as moderation_status, m.created_at, COALESCE(u.phone, m.phone) as owner_phone FROM mover_listings m LEFT JOIN users u ON u.id = m.provider_id ORDER BY m.created_at DESC LIMIT 200`,
      sql`SELECT id, booking_reference, service_type, pickup_location, total_amount_pkr, booking_status, created_at FROM bookings ORDER BY created_at DESC LIMIT 100`,
      sql`SELECT id, listing_title, category, provider_name, customer_name, customer_phone, action_type, city, status, assigned_agent_id, assigned_agent_name, created_at FROM leads ORDER BY created_at DESC LIMIT 100`,
            sql`SELECT s.*, u.full_name, u.phone, u.role, p.plan_name, p.price_pkr FROM user_subscriptions s INNER JOIN users u ON u.id = s.user_id AND u.deleted_at IS NULL LEFT JOIN subscription_plans p ON p.id = s.plan_id ORDER BY s.created_at DESC LIMIT 100`,
      sql`SELECT * FROM subscription_plans ORDER BY display_order ASC, price_pkr ASC`,
      sql`SELECT id, actor_id, actor_role, action_type, target_resource, resource_id, created_at FROM audit_logs ORDER BY created_at DESC LIMIT 50`,
      sql`SELECT * FROM promo_codes ORDER BY created_at DESC LIMIT 50`,
    ]);

    return NextResponse.json(
      {
        success: true,
        stats: {
          totalUsers: users.length,
          totalVehicles: vehicles.length,
          totalDrivers: drivers.length,
          totalIntercity: intercity.length,
          totalShuttles: shuttles.length,
          totalMovers: movers.length,
          totalBookings: bookings.length,
          totalLeads: leads.length,
          pendingKyc: users.filter((u: any) => u.kyc_status !== 'VERIFIED' && u.role !== 'CUSTOMER').length,
          pendingSubscriptions: subscriptions.filter((s: any) => s.status === 'PENDING_APPROVAL').length,
        },
        users,
        vehicles,
        drivers,
        intercity,
        shuttles,
        movers,
        bookings,
        leads,
        subscriptions,
        plans,
        auditLogs,
        promoCodes,
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    return safeApiError(error, 'Failed to load admin overview.');
  }
}

/**
 * PATCH /api/admin/overview - Perform permission-checked Neon DB admin actions with audit logging
 */
export async function PATCH(req: NextRequest) {
  const csrfErr = validateCsrfOrigin(req);
  if (csrfErr) return csrfErr;

  const auth = await requireRoles(req, ['SUPER_ADMIN', 'AGENT']);
  if (auth.error) return auth.error;
  const { session } = auth;

  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return jsonError('Invalid JSON payload.', 400);
    }

    const { action, targetId, value } = body as Record<string, unknown>;
    if (!action || typeof action !== 'string' || !ACTION_PERMISSION_MAP[action]) {
      return jsonError('Unsupported admin action.', 400);
    }

    const sql = getNeonSqlClient();
    const permitted = await hasStaffPermission(sql, session, ACTION_PERMISSION_MAP[action]);
    if (!permitted) {
      return jsonError(`Forbidden: Staff account lacks permission for ${action}.`, 403);
    }

    if (action !== 'create_promo' && !isValidUuid(targetId)) {
      return jsonError('Valid targetId UUID is required.', 400);
    }

    let updatedCount = 0;

    if (action === 'update_kyc') {
      const cleanKyc = parseEnum(value || 'VERIFIED', VALID_KYC_STATUSES);
      if (!cleanKyc) return jsonError('Invalid KYC status.', 400);
      const res = await sql`
        UPDATE users SET kyc_status = ${cleanKyc}::kyc_status_enum, updated_at = NOW()
        WHERE id = ${targetId as string}::uuid
        RETURNING id;
      `;
      updatedCount = res.length;
    } else if (action === 'toggle_block_user') {
      const res = await sql`
        UPDATE users SET is_blocked = ${Boolean(value)}, updated_at = NOW()
        WHERE id = ${targetId as string}::uuid
        RETURNING id;
      `;
      updatedCount = res.length;
    } else if (action === 'toggle_pause_vehicle') {
      const res = await sql`
        UPDATE vehicle_listings SET is_paused = ${Boolean(value)}, updated_at = NOW()
        WHERE id = ${targetId as string}::uuid
        RETURNING id;
      `;
      updatedCount = res.length;
    } else if (action === 'toggle_pause_driver') {
      const res = await sql`
        UPDATE chauffeur_profiles SET is_paused = ${Boolean(value)}, updated_at = NOW()
        WHERE id = ${targetId as string}::uuid
        RETURNING id;
      `;
      updatedCount = res.length;
    } else if (action === 'toggle_pause_shuttle') {
      const res = await sql`
        UPDATE shuttle_routes SET is_active = ${!Boolean(value)}, updated_at = NOW()
        WHERE id = ${targetId as string}::uuid
        RETURNING id;
      `;
      updatedCount = res.length;
    } else if (action === 'toggle_pause_mover') {
      const res = await sql`
        UPDATE mover_listings SET is_paused = ${Boolean(value)}, updated_at = NOW()
        WHERE id = ${targetId as string}::uuid
        RETURNING id;
      `;
      updatedCount = res.length;
    } else if (action === 'update_subscription') {
      const isApprove = value === 'APPROVE';
      const status = isApprove ? 'ACTIVE' : 'REJECTED';
      const subRows = await sql`
        SELECT s.*, p.duration_days, p.billing_cycle, p.plan_name AS catalog_plan_name, p.price_pkr AS catalog_price_pkr
        FROM user_subscriptions s
        LEFT JOIN subscription_plans p ON p.id = s.plan_id
        WHERE s.id = ${targetId as string}::uuid
        LIMIT 1;
      `;
      if (subRows.length === 0) {
        return jsonError('Target subscription record not found.', 404);
      }
      const targetSub = subRows[0];

      if (!isApprove) {
        const rejectionReason = sanitizePlainText(body.rejectionReason || 'Payment could not be verified.', 300);
        const rejRes = await sql`
          UPDATE user_subscriptions
          SET status = 'REJECTED'::subscription_status_enum,
              approved_by = ${session.id}::uuid,
              rejection_reason = ${rejectionReason},
              updated_at = NOW()
          WHERE id = ${targetId as string}::uuid
          RETURNING id;
        `;
        updatedCount = rejRes.length;
        await sql`
          UPDATE subscription_payments
          SET status = 'REJECTED', verified_by = ${session.id}::uuid, verified_at = NOW(), rejection_reason = ${rejectionReason}, updated_at = NOW()
          WHERE subscription_id = ${targetId as string}::uuid AND status = 'PENDING_APPROVAL';
        `.catch(() => {});
      } else {
        const rawProvidedTid = sanitizePlainText(body.paymentReference, 120).toUpperCase();
        const existingTid = sanitizePlainText(targetSub.payment_reference, 120).toUpperCase();
        const effectiveTid = rawProvidedTid || (existingTid && existingTid !== 'TID_PENDING' ? existingTid : '');
        const paidAmt = Number(targetSub.amount_paid_pkr ?? targetSub.catalog_price_pkr ?? 0);
        if (paidAmt > 0 && (!effectiveTid || effectiveTid.length < 4 || effectiveTid === 'TID_PENDING')) {
          return jsonError(
            'A verified Transaction ID (min 4 characters) is required before approving a paid subscription.',
            400
          );
        }

        let planDays = Number(targetSub.duration_days) > 0
          ? Number(targetSub.duration_days)
          : String(targetSub.billing_cycle || '').toUpperCase() === 'ANNUAL'
          ? 365
          : 30;
        if (targetSub.promo_code) {
          const promoExtraRows = await sql`
            SELECT COALESCE(extra_duration_days, 0)::int AS extra_days
            FROM promo_codes
            WHERE UPPER(code) = ${String(targetSub.promo_code).toUpperCase()}
            LIMIT 1;
          `.catch(() => []);
          planDays += Number(promoExtraRows[0]?.extra_days || 0);
        }
        planDays = Math.min(1095, Math.max(1, planDays));

        // Stack onto existing active base subscription so remaining days are never lost
        let stackBaseIso: string | null = null;
        if (targetSub.user_id) {
          const activeOthers = await sql`
            SELECT id, expires_at
            FROM user_subscriptions
            WHERE user_id = ${targetSub.user_id}::uuid
              AND id <> ${targetId as string}::uuid
              AND COALESCE(purchase_type, 'SUBSCRIPTION') <> 'FEATURED_ADDON'
              AND status = 'ACTIVE'::subscription_status_enum
              AND expires_at IS NOT NULL
              AND expires_at > NOW()
            ORDER BY expires_at DESC
            LIMIT 1;
          `.catch(() => []);
          if (activeOthers[0]?.expires_at) {
            stackBaseIso = new Date(activeOthers[0].expires_at).toISOString();
          }
          // Supersede older ACTIVE base rows to EXPIRED (preserving historical paid revenue!)
          await sql`
            UPDATE user_subscriptions
            SET status = 'EXPIRED'::subscription_status_enum, updated_at = NOW()
            WHERE user_id = ${targetSub.user_id}::uuid
              AND id <> ${targetId as string}::uuid
              AND COALESCE(purchase_type, 'SUBSCRIPTION') <> 'FEATURED_ADDON'
              AND status = 'ACTIVE'::subscription_status_enum;
          `.catch(() => {});
        }

        const res = stackBaseIso
          ? await sql`
              UPDATE user_subscriptions
              SET status = 'ACTIVE'::subscription_status_enum,
                  approved_by = ${session.id}::uuid,
                  payment_reference = COALESCE(NULLIF(${effectiveTid}, ''), payment_reference),
                  started_at = ${stackBaseIso}::timestamptz,
                  expires_at = ${stackBaseIso}::timestamptz + (${planDays} * INTERVAL '1 day'),
                  rejection_reason = NULL,
                  updated_at = NOW()
              WHERE id = ${targetId as string}::uuid
              RETURNING id, user_id, plan_id, plan_name, amount_paid_pkr, payment_mode, payment_reference;
            `
          : await sql`
              UPDATE user_subscriptions
              SET status = 'ACTIVE'::subscription_status_enum,
                  approved_by = ${session.id}::uuid,
                  payment_reference = COALESCE(NULLIF(${effectiveTid}, ''), payment_reference),
                  started_at = COALESCE(started_at, NOW()),
                  expires_at = NOW() + (${planDays} * INTERVAL '1 day'),
                  rejection_reason = NULL,
                  updated_at = NOW()
              WHERE id = ${targetId as string}::uuid
              RETURNING id, user_id, plan_id, plan_name, amount_paid_pkr, payment_mode, payment_reference;
            `;
        updatedCount = res.length;

        if (res[0]) {
          const updatedPayment = await sql`
            UPDATE subscription_payments
            SET status = 'CONFIRMED',
                payment_reference = COALESCE(NULLIF(${effectiveTid}, ''), payment_reference),
                verified_by = ${session.id}::uuid,
                verified_at = NOW(),
                updated_at = NOW()
            WHERE subscription_id = ${targetId as string}::uuid
              AND status IN ('PENDING_APPROVAL', 'CONFIRMED')
            RETURNING id;
          `.catch(() => []);

          if (updatedPayment.length === 0) {
            await sql`
              INSERT INTO subscription_payments (
                user_id, subscription_id, plan_id, plan_name, amount_pkr,
                payment_mode, payment_reference, status, recorded_by, verified_by, verified_at, notes
              ) VALUES (
                ${res[0].user_id}::uuid,
                ${res[0].id}::uuid,
                ${res[0].plan_id || null}::uuid,
                ${res[0].plan_name || targetSub.catalog_plan_name || 'Partner Plan'},
                ${paidAmt},
                ${res[0].payment_mode || 'Verified Transfer'},
                ${effectiveTid || res[0].payment_reference || `APPROVED-${Date.now().toString().slice(-6)}`},
                'CONFIRMED',
                ${session.id}::uuid,
                ${session.id}::uuid,
                NOW(),
                'Approved via Admin System Control Center'
              );
            `.catch(() => {});
          }

          if (res[0].user_id) {
            await reactivateApprovedPartnerListingsOnRenewal(sql, String(res[0].user_id));
          }
        }
      }
    } else if (action === 'create_promo') {
      const cleanCode = sanitizePlainText(body.code, 50).toUpperCase().replace(/[^A-Z0-9_-]/g, '');
      if (!cleanCode) return jsonError('Valid promo code is required.', 400);
      const discountType = parseEnum(body.discountType || 'PERCENT', VALID_DISCOUNT_TYPES);
      if (!discountType) return jsonError('Invalid discountType.', 400);
      const discountValue = parsePositiveNumber(body.discountValue ?? 100, discountType === 'PERCENT' ? 100 : 1_000_000);
      if (discountValue === null) return jsonError('Invalid discountValue.', 400);

      await sql`
        INSERT INTO promo_codes (code, discount_type, discount_value, target_role, is_active)
        VALUES (${cleanCode}, ${discountType}, ${discountValue}, ${sanitizePlainText(body.targetRole, 30) || 'ALL'}, true)
        ON CONFLICT (code) DO UPDATE SET discount_value = EXCLUDED.discount_value, discount_type = EXCLUDED.discount_type, is_active = true;
      `;
      updatedCount = 1;
    }

    if (updatedCount === 0) {
      return jsonError('Target record not found.', 404);
    }

    await logAuditEvent({
      actorId: session.id,
      actorRole: session.role,
      actionType: `ADMIN_${action.toUpperCase()}`,
      targetResource: 'ADMIN_OVERVIEW',
      resourceId: typeof targetId === 'string' ? targetId : null,
      ipAddress: getClientIp(req),
      userAgent: req.headers.get('user-agent') || null,
      stateDelta: { action, value: value ?? null },
    }).catch(() => {});

    return NextResponse.json({ success: true, action, targetId }, { headers: NO_STORE_HEADERS });
  } catch (error) {
    return safeApiError(error, 'Admin action failed.');
  }
}
