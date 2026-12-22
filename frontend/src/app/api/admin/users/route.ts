import { NextRequest, NextResponse } from 'next/server';
import { getNeonSqlClient } from '@/lib/db';
import { reactivateApprovedPartnerListingsOnRenewal } from '@/lib/featuredHelper';
import { hashPasswordV2 } from '@/lib/passwordServer';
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
  validatePasswordStrength,
  normalizePakistaniPhone,
  parseEnum,
  parseNonNegativeNumber,
  parseIntInRange,
} from '@/lib/apiSecurity';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const VALID_USER_ROLES = ['CUSTOMER', 'LISTER', 'DRIVER', 'PROVIDER'] as const;
const VALID_SUBTYPES = ['PICK_AND_DROP', 'COMMERCIAL_CARGO', 'CITY_TO_CITY'] as const;
const VALID_KYC_STATUSES = ['UNVERIFIED', 'PENDING_APPROVAL', 'VERIFIED', 'REJECTED'] as const;

/**
 * GET /api/admin/users - Search/list platform users with subscription & agent assignment info
 */
export async function GET(req: NextRequest) {
  const auth = await requireRoles(req, ['SUPER_ADMIN', 'AGENT']);
  if (auth.error) return auth.error;
  const { session } = auth;

  try {
    const sql = getNeonSqlClient();
    await sql`
      ALTER TABLE users
      ADD COLUMN IF NOT EXISTS default_promo_code TEXT,
      ADD COLUMN IF NOT EXISTS default_promo_expires_at TIMESTAMPTZ,
      ADD COLUMN IF NOT EXISTS staff_notes TEXT;
    `.catch(() => { });

    const permitted = await hasStaffPermission(sql, session, ['customer.view', 'customer.search']);
    if (!permitted) {
      return jsonError('Forbidden: Staff account lacks user directory permission.', 403);
    }

    const { searchParams } = new URL(req.url);
    const historyUserId = searchParams.get('historyUserId');
    if (historyUserId) {
      if (!isValidUuid(historyUserId)) {
        return jsonError('Invalid historyUserId UUID.', 400);
      }
      const userRows = await sql`
        SELECT id, phone, email, full_name, business_name, role, city, created_at, assigned_agent_id, assigned_agent_name
        FROM users WHERE id = ${historyUserId}::uuid LIMIT 1;
      `;
      if (userRows.length === 0) {
        return jsonError('User not found.', 404);
      }
      const targetUser = userRows[0];
      const userPhone = targetUser.phone || '';

      const [bookings, leads, clicks, chats, tickets] = await Promise.all([
        sql`
          SELECT id, booking_reference, service_type, pickup_location, dropoff_location, total_amount_pkr, booking_status, created_at
          FROM bookings
          WHERE customer_id = ${historyUserId}::uuid OR (${userPhone} <> '' AND customer_phone = ${userPhone})
          ORDER BY created_at DESC LIMIT 50;
        `.catch(() => []),
        sql`
          SELECT id, listing_title, category, provider_name, action_type, city, status, created_at
          FROM leads
          WHERE (${userPhone} <> '' AND customer_phone = ${userPhone})
          ORDER BY created_at DESC LIMIT 50;
        `.catch(() => []),
        sql`
          SELECT id, event_type, category AS target_type, listing_id AS target_id, listing_title, lister_name, created_at
          FROM analytics_events
          WHERE user_id = ${historyUserId}
          ORDER BY created_at DESC LIMIT 50;
        `.catch(() => []),
        sql`
          SELECT id, about AS listing_title, booking_ref, booking_status, last_message_text AS last_message, updated_at
          FROM chat_conversations
          WHERE ${historyUserId} = ANY(participant_ids)
          ORDER BY updated_at DESC LIMIT 30;
        `.catch(() => []),
        sql`
          SELECT *
          FROM support_tickets
          WHERE user_id = ${historyUserId}::uuid OR (${userPhone} <> '' AND reporter_phone = ${userPhone})
          ORDER BY created_at DESC LIMIT 50;
        `.catch(() => []),
      ]);

      return NextResponse.json(
        {
          success: true,
          user: targetUser,
          history: { bookings, leads, clicks, chats, tickets },
        },
        { headers: NO_STORE_HEADERS }
      );
    }

    const roleFilter = searchParams.get('role');
    const cleanRole = roleFilter ? parseEnum(roleFilter, VALID_USER_ROLES) : null;

    const users = cleanRole
      ? await sql`
          SELECT
            u.id, u.phone, u.phone_verified, u.email, u.full_name, u.business_name,
            u.role, u.provider_subtype, u.city, u.country_code, u.kyc_status,
            u.cnic_number, u.license_number, u.ntn_number,
            u.is_blocked, u.is_deactivated, u.assigned_agent_id, u.assigned_agent_name,
            u.account_holder_agent_id, u.account_holder_agent_name, u.account_holder_until,
            u.approved_services, COALESCE(u.listing_approval_mode, 'GLOBAL') as listing_approval_mode,
            u.default_promo_code, u.default_promo_expires_at, u.staff_notes,
            u.created_at, u.updated_at,
            (
              (SELECT COUNT(*)::int FROM vehicle_listings v WHERE v.owner_id = u.id) +
              (SELECT COUNT(*)::int FROM chauffeur_profiles c WHERE c.user_id = u.id) +
              (SELECT COUNT(*)::int FROM intercity_trips t WHERE t.provider_id = u.id) +
              (SELECT COUNT(*)::int FROM shuttle_routes sr WHERE sr.provider_id = u.id) +
              (SELECT COUNT(*)::int FROM mover_listings ml WHERE ml.provider_id = u.id)
            ) as listing_count,
            (
              SELECT COUNT(*)::int FROM leads ld
              WHERE ld.provider_id = u.id
                 OR (u.business_name IS NOT NULL AND u.business_name <> '' AND ld.provider_name = u.business_name)
                 OR (u.full_name IS NOT NULL AND u.full_name <> '' AND ld.provider_name = u.full_name)
            ) as leads_count,
            (
              SELECT COUNT(*)::int FROM analytics_events ae
              WHERE ae.lister_id = u.id::text OR ae.user_id = u.id::text
            ) as clicks_count,
            s.id as subscription_id, s.status as subscription_status, s.plan_name as subscription_plan_name,
            s.max_quota as subscription_quota, s.expires_at as subscription_expires_at,
            s.amount_paid_pkr as subscription_amount_pkr, s.payment_mode as subscription_payment_mode,
            s.payment_reference as subscription_payment_reference, s.payment_slip_url as subscription_payment_slip_url,
            COALESCE(s.featured_quota, 0) as featured_quota,
            COALESCE(s.weekly_boost_quota, 0) as weekly_boost_quota,
            COALESCE(s.includes_verified_badge, false) as includes_verified_badge,
            s.featured_entitlement_expires_at,
            (
              s.status = 'ACTIVE'
              AND (s.expires_at IS NULL OR s.expires_at > NOW())
              AND (s.featured_entitlement_expires_at IS NULL OR s.featured_entitlement_expires_at > NOW())
              AND COALESCE(s.featured_quota, 0) > 0
              AND COALESCE(s.includes_verified_badge, false) = true
            ) as is_verified_partner
          FROM users u
          LEFT JOIN LATERAL (
            SELECT
              sub.id,
              CASE
                WHEN sub.status = 'ACTIVE' AND sub.expires_at IS NOT NULL AND sub.expires_at <= NOW() THEN 'EXPIRED'
                ELSE sub.status::text
              END as status,
              COALESCE(sub.plan_name, pl.plan_name) as plan_name,
              GREATEST(COALESCE(sub.max_quota, 0), COALESCE(pl.max_listings_quota, 0)) as max_quota,
              sub.expires_at, sub.amount_paid_pkr, sub.payment_mode, sub.payment_reference, sub.payment_slip_url,
              GREATEST(COALESCE(sub.featured_quota, 0), COALESCE(pl.featured_quota, 0)) as featured_quota,
              GREATEST(COALESCE(sub.weekly_boost_quota, 0), COALESCE(pl.weekly_boost_quota, 0)) as weekly_boost_quota,
              (COALESCE(sub.includes_verified_badge, false) OR COALESCE(pl.includes_verified_badge, false)) as includes_verified_badge,
              sub.featured_entitlement_expires_at
            FROM user_subscriptions sub
            LEFT JOIN subscription_plans pl ON pl.id = sub.plan_id
            WHERE sub.user_id = u.id
              AND COALESCE(sub.purchase_type, 'SUBSCRIPTION') <> 'FEATURED_ADDON'
            ORDER BY (sub.status = 'ACTIVE' AND (sub.expires_at IS NULL OR sub.expires_at > NOW())) DESC, (sub.status = 'ACTIVE') DESC, sub.expires_at DESC NULLS LAST, sub.created_at DESC
            LIMIT 1
          ) s ON true
          WHERE u.deleted_at IS NULL AND u.role = ${cleanRole}::user_role_enum
          ORDER BY u.created_at DESC
          LIMIT 250;
        `
      : await sql`
          SELECT
            u.id, u.phone, u.phone_verified, u.email, u.full_name, u.business_name,
            u.role, u.provider_subtype, u.city, u.country_code, u.kyc_status,
            u.cnic_number, u.license_number, u.ntn_number,
            u.is_blocked, u.is_deactivated, u.assigned_agent_id, u.assigned_agent_name,
            u.account_holder_agent_id, u.account_holder_agent_name, u.account_holder_until,
            u.approved_services, COALESCE(u.listing_approval_mode, 'GLOBAL') as listing_approval_mode,
            u.default_promo_code, u.default_promo_expires_at, u.staff_notes,
            u.created_at, u.updated_at,
            (
              (SELECT COUNT(*)::int FROM vehicle_listings v WHERE v.owner_id = u.id) +
              (SELECT COUNT(*)::int FROM chauffeur_profiles c WHERE c.user_id = u.id) +
              (SELECT COUNT(*)::int FROM intercity_trips t WHERE t.provider_id = u.id) +
              (SELECT COUNT(*)::int FROM shuttle_routes sr WHERE sr.provider_id = u.id) +
              (SELECT COUNT(*)::int FROM mover_listings ml WHERE ml.provider_id = u.id)
            ) as listing_count,
            (
              SELECT COUNT(*)::int FROM leads ld
              WHERE ld.provider_id = u.id
                 OR (u.business_name IS NOT NULL AND u.business_name <> '' AND ld.provider_name = u.business_name)
                 OR (u.full_name IS NOT NULL AND u.full_name <> '' AND ld.provider_name = u.full_name)
            ) as leads_count,
            (
              SELECT COUNT(*)::int FROM analytics_events ae
              WHERE ae.lister_id = u.id::text OR ae.user_id = u.id::text
            ) as clicks_count,
            s.id as subscription_id, s.status as subscription_status, s.plan_name as subscription_plan_name,
            s.max_quota as subscription_quota, s.expires_at as subscription_expires_at,
            s.amount_paid_pkr as subscription_amount_pkr, s.payment_mode as subscription_payment_mode,
            s.payment_reference as subscription_payment_reference, s.payment_slip_url as subscription_payment_slip_url,
            COALESCE(s.featured_quota, 0) as featured_quota,
            COALESCE(s.weekly_boost_quota, 0) as weekly_boost_quota,
            COALESCE(s.includes_verified_badge, false) as includes_verified_badge,
            s.featured_entitlement_expires_at,
            (
              s.status = 'ACTIVE'
              AND (s.expires_at IS NULL OR s.expires_at > NOW())
              AND (s.featured_entitlement_expires_at IS NULL OR s.featured_entitlement_expires_at > NOW())
              AND COALESCE(s.featured_quota, 0) > 0
              AND COALESCE(s.includes_verified_badge, false) = true
            ) as is_verified_partner
          FROM users u
          LEFT JOIN LATERAL (
            SELECT
              sub.id,
              CASE
                WHEN sub.status = 'ACTIVE' AND sub.expires_at IS NOT NULL AND sub.expires_at <= NOW() THEN 'EXPIRED'
                ELSE sub.status::text
              END as status,
              COALESCE(sub.plan_name, pl.plan_name) as plan_name,
              GREATEST(COALESCE(sub.max_quota, 0), COALESCE(pl.max_listings_quota, 0)) as max_quota,
              sub.expires_at, sub.amount_paid_pkr, sub.payment_mode, sub.payment_reference, sub.payment_slip_url,
              GREATEST(COALESCE(sub.featured_quota, 0), COALESCE(pl.featured_quota, 0)) as featured_quota,
              GREATEST(COALESCE(sub.weekly_boost_quota, 0), COALESCE(pl.weekly_boost_quota, 0)) as weekly_boost_quota,
              (COALESCE(sub.includes_verified_badge, false) OR COALESCE(pl.includes_verified_badge, false)) as includes_verified_badge,
              sub.featured_entitlement_expires_at
            FROM user_subscriptions sub
            LEFT JOIN subscription_plans pl ON pl.id = sub.plan_id
            WHERE sub.user_id = u.id
              AND COALESCE(sub.purchase_type, 'SUBSCRIPTION') <> 'FEATURED_ADDON'
            ORDER BY (sub.status = 'ACTIVE' AND (sub.expires_at IS NULL OR sub.expires_at > NOW())) DESC, (sub.status = 'ACTIVE') DESC, sub.expires_at DESC NULLS LAST, sub.created_at DESC
            LIMIT 1
          ) s ON true
          WHERE u.deleted_at IS NULL
          ORDER BY u.created_at DESC
          LIMIT 250;
        `;

    return NextResponse.json({ success: true, users, count: users.length }, { headers: NO_STORE_HEADERS });
  } catch (error) {
    return safeApiError(error, 'Failed to fetch users.');
  }
}

/**
 * POST /api/admin/users - Super Admin manual vendor/user creation with optional activated subscription
 */
export async function POST(req: NextRequest) {
  const csrfErr = validateCsrfOrigin(req);
  if (csrfErr) return csrfErr;

const auth = await requireRoles(req, ['SUPER_ADMIN', 'AGENT']);
  if (auth.error) return auth.error;
  const { session } = auth;

  try {
    const sqlForPerm = getNeonSqlClient();
    if (session.role === 'AGENT') {
      const canCreate = await hasStaffPermission(sqlForPerm, session, ['listing.create', 'customer.create', 'customer.edit']);
      if (!canCreate) {
        return jsonError('Forbidden: Staff agent lacks manual vendor onboarding permission.', 403);
      }
    }
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return jsonError('Invalid JSON payload.', 400);
    }

    const {
      name,
      businessName,
      phone,
      email,
      password,
      city = 'Lahore',
      countryCode = 'PK',
      role,
      providerSubtype,
      planId,
      planName,
      quota = 10,
      amountPaid = 0,
      paymentMode = 'Cash / Manual Desk',
      paymentRef,
      notes,
    } = body as Record<string, unknown>;

    const cleanName = sanitizePlainText(name, 100);
    const normPhone = normalizePakistaniPhone(phone);
    if (cleanName.length < 2 || !phone || !normPhone.isValid) {
      return jsonError('Valid name and phone number are required.', 400);
    }

    const cleanRole = parseEnum(role || 'LISTER', VALID_USER_ROLES);
    if (!cleanRole) {
      return jsonError('Invalid role. Must be CUSTOMER, LISTER, DRIVER, or PROVIDER.', 400);
    }

    const cleanSubtype =
      cleanRole === 'PROVIDER' && providerSubtype ? parseEnum(providerSubtype, VALID_SUBTYPES) : null;
    if (cleanRole === 'PROVIDER' && providerSubtype && !cleanSubtype) {
      return jsonError('Invalid providerSubtype.', 400);
    }

    const pwCheck = validatePasswordStrength(password);
    if (!pwCheck.valid) {
      return jsonError(pwCheck.error || 'A strong password (min 8 chars with letter & number) is required.', 400);
    }

    const cleanEmail = email && typeof email === 'string' && email.trim() ? email.trim().toLowerCase().slice(0, 150) : null;
    const passwordHash = hashPasswordV2(password as string);

    const sql = getNeonSqlClient();
    const insertedUser = await sql`
      INSERT INTO users (
        phone, phone_verified, phone_locked, email, password_hash, full_name,
        business_name, role, provider_subtype, city, country_code, kyc_status
      ) VALUES (
        ${normPhone.waStandard},
        true,
        true,
        ${cleanEmail},
        ${passwordHash},
        ${cleanName},
        ${businessName ? sanitizePlainText(businessName, 150) : `${cleanName} Fleet`},
        ${cleanRole}::user_role_enum,
        ${cleanSubtype}::provider_subtype_enum,
        ${sanitizePlainText(city, 50) || 'Lahore'},
        ${sanitizePlainText(countryCode, 5).toUpperCase() || 'PK'},
        'VERIFIED'::kyc_status_enum
      )
      RETURNING id, phone, email, full_name, business_name, role, provider_subtype, city, kyc_status, created_at;
    `;

    const newUser = insertedUser[0];

    let subscription = null;
    if (isValidUuid(planId)) {
      const planMeta = await sql`
        SELECT plan_name, max_listings_quota, COALESCE(duration_days, 30)::int AS duration_days, billing_cycle
        FROM subscription_plans WHERE id = ${planId}::uuid LIMIT 1;
      `.catch(() => []);
      const planDurDays = planMeta[0]?.duration_days
        ? Number(planMeta[0].duration_days)
        : String(planMeta[0]?.billing_cycle || '').toUpperCase() === 'ANNUAL'
        ? 365
        : 30;
      const parsedQuota = parseIntInRange(quota, 1, 10000) ?? Number(planMeta[0]?.max_listings_quota || 10);
      const parsedAmount = parseNonNegativeNumber(amountPaid, 10_000_000) ?? 0;
      const cleanRef = sanitizePlainText(paymentRef, 100) || `MANUAL-${Date.now().toString().slice(-6)}`;
      const cleanPlanName = sanitizePlainText(planName, 150) || planMeta[0]?.plan_name || 'Manual Partner Plan';
      const cleanSlipUrl = typeof body.paymentSlipUrl === 'string' && body.paymentSlipUrl.trim()
        ? sanitizePlainText(body.paymentSlipUrl, 1000)
        : null;

      const subRows = await sql`
        INSERT INTO user_subscriptions (
          user_id, plan_id, plan_name, status, max_quota, current_used_quota,
          started_at, expires_at, amount_paid_pkr, payment_mode, payment_reference, payment_slip_url, approved_by
        ) VALUES (
          ${newUser.id}::uuid,
          ${planId}::uuid,
          ${cleanPlanName},
          'ACTIVE'::subscription_status_enum,
          ${parsedQuota},
          0,
          NOW(),
          NOW() + (${planDurDays} * INTERVAL '1 day'),
          ${parsedAmount},
          ${sanitizePlainText(paymentMode, 80) || 'Manual Desk'},
          ${cleanRef},
          ${cleanSlipUrl},
          ${session.id}::uuid
        )
        RETURNING *;
      `;
      subscription = subRows[0];

      await sql`
        INSERT INTO subscription_payments (
          user_id, subscription_id, plan_id, plan_name, amount_pkr,
          payment_mode, payment_reference, slip_url, status, recorded_by, verified_by, verified_at, notes
        ) VALUES (
          ${newUser.id}::uuid,
          ${subscription.id}::uuid,
          ${planId}::uuid,
          ${cleanPlanName},
          ${parsedAmount},
          ${sanitizePlainText(paymentMode, 80) || 'Manual Desk'},
          ${cleanRef},
          ${cleanSlipUrl},
          'CONFIRMED',
          ${session.id}::uuid,
          ${session.id}::uuid,
          NOW(),
          ${notes ? sanitizePlainText(notes, 500) : 'Manual vendor activation by Staff'}
        );
      `.catch(() => { });
    }

    await logAuditEvent({
      actorId: session.id,
      actorRole: session.role,
      actionType: 'MANUAL_USER_CREATED',
      targetResource: 'USER',
      resourceId: newUser.id,
      ipAddress: getClientIp(req),
      stateDelta: { role: cleanRole, city, withSubscription: Boolean(subscription) },
    }).catch(() => { });

    return NextResponse.json({ success: true, user: newUser, subscription }, { status: 201, headers: NO_STORE_HEADERS });
  } catch (error) {
    return safeApiError(error, 'Failed to create user.');
  }
}

/**
 * PATCH /api/admin/users - Block, deactivate, assign agent, update KYC or approvedServices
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

    const {
      id,
      userId,
      isBlocked,
      isDeactivated,
      kycStatus,
      assignedAgentId,
      assignedAgentName,
      approvedServices,
      listingApprovalMode,
      defaultPromoCode,
      defaultPromoExpiresAt,
      extendDays,
      extendReason,
      forceAdminGrant,
      staffNote,
      notes: userNotesInput,
    } = body as Record<string, unknown>;

    const targetId = isValidUuid(id) ? id : isValidUuid(userId) ? userId : null;
    if (!targetId) {
      return jsonError('Valid user UUID is required.', 400);
    }

    const sql = getNeonSqlClient();

    // Enforce strict action-specific RBAC (NEVER allow 'customer.view' to pass mutation checks!)
    const wantsBlockOrDeactivate = typeof isBlocked === 'boolean' || typeof isDeactivated === 'boolean';
    const wantsKycUpdate = kycStatus !== undefined;
    const wantsExtendSub = extendDays !== undefined;
    const wantsAgentOrNotes =
      assignedAgentId !== undefined ||
      staffNote !== undefined ||
      userNotesInput !== undefined;
    const wantsAdminOnlyMutation =
      approvedServices !== undefined ||
      listingApprovalMode !== undefined ||
      defaultPromoCode !== undefined;

    if (
      !wantsBlockOrDeactivate &&
      !wantsKycUpdate &&
      !wantsExtendSub &&
      !wantsAgentOrNotes &&
      !wantsAdminOnlyMutation
    ) {
      return jsonError('No valid user update fields provided.', 400);
    }

    if (wantsAdminOnlyMutation && session.role !== 'SUPER_ADMIN') {
      return jsonError('Forbidden: Only Super Admin can modify approved services, approval policy, or default promo.', 403);
    }
    if (wantsBlockOrDeactivate) {
      const canSuspend = await hasStaffPermission(sql, session, ['customer.suspend']);
      if (!canSuspend) {
        return jsonError('Forbidden: Staff account lacks customer.suspend permission to block or deactivate users.', 403);
      }
    }
    if (wantsKycUpdate) {
      const canVerifyKyc = await hasStaffPermission(sql, session, ['customer.verify_kyc', 'driver.verify_docs']);
      if (!canVerifyKyc) {
        return jsonError('Forbidden: Staff account lacks KYC/document verification permission.', 403);
      }
    }
    if (wantsExtendSub) {
      const canExtend = await hasStaffPermission(sql, session, ['subscription.approve', 'billing.manage']);
      if (!canExtend) {
        return jsonError('Forbidden: Staff account lacks subscription approval or billing management permission.', 403);
      }
    }
    if (wantsAgentOrNotes) {
      const canEditOrAssign = await hasStaffPermission(sql, session, ['customer.edit', 'complaint.assign']);
      if (!canEditOrAssign) {
        return jsonError('Forbidden: Staff account lacks customer.edit or complaint.assign permission.', 403);
      }
    }

    let cleanKyc: string | null = null;
    if (kycStatus !== undefined) {
      cleanKyc = parseEnum(kycStatus, VALID_KYC_STATUSES);
      if (!cleanKyc) return jsonError('Invalid kycStatus.', 400);
    }

    if (assignedAgentId && !isValidUuid(assignedAgentId)) {
      return jsonError('Invalid assignedAgentId UUID.', 400);
    }

    const cleanServices = Array.isArray(approvedServices)
      ? approvedServices.map((s) => sanitizePlainText(s, 40)).filter(Boolean).slice(0, 10)
      : null;

    const cleanApprovalMode =
      session.role === 'SUPER_ADMIN' &&
        typeof listingApprovalMode === 'string' &&
        ['GLOBAL', 'MANUAL', 'AUTO'].includes(listingApprovalMode.toUpperCase())
        ? listingApprovalMode.toUpperCase()
        : null;

    await sql`
      ALTER TABLE users
      ADD COLUMN IF NOT EXISTS safety_warning_note TEXT,
      ADD COLUMN IF NOT EXISTS default_promo_code TEXT,
      ADD COLUMN IF NOT EXISTS default_promo_expires_at TIMESTAMPTZ,
      ADD COLUMN IF NOT EXISTS staff_notes TEXT;
    `.catch(() => { });

    const rawNoteVal = staffNote !== undefined ? staffNote : userNotesInput;
    const hasStaffNote = rawNoteVal !== undefined;
    const cleanStaffNote = hasStaffNote ? sanitizePlainText(rawNoteVal, 2000) : null;

    const hasPromoUpdate = session.role === 'SUPER_ADMIN' && defaultPromoCode !== undefined;
    const cleanDefaultPromo = hasPromoUpdate
      ? (String(defaultPromoCode || '').trim().toUpperCase() || null)
      : null;
    const cleanPromoExpiry = hasPromoUpdate && defaultPromoExpiresAt
      ? String(defaultPromoExpiresAt).trim()
      : null;

    const hasAgentAssign = assignedAgentId !== undefined;
    const cleanAssignedAgentId = hasAgentAssign
      ? (assignedAgentId ? String(assignedAgentId).trim() : null)
      : null;
    const cleanAssignedAgentName = hasAgentAssign
      ? (assignedAgentName ? sanitizePlainText(assignedAgentName, 100) : null)
      : null;

    const updated = await sql`
      UPDATE users
      SET
        is_blocked = COALESCE(${typeof isBlocked === 'boolean' ? isBlocked : null}, is_blocked),
        is_deactivated = COALESCE(${typeof isDeactivated === 'boolean' ? isDeactivated : null}, is_deactivated),
        kyc_status = COALESCE(${cleanKyc}::kyc_status_enum, kyc_status),
        assigned_agent_id = CASE WHEN ${hasAgentAssign} THEN ${cleanAssignedAgentId} ELSE assigned_agent_id END,
        assigned_agent_name = CASE WHEN ${hasAgentAssign} THEN ${cleanAssignedAgentName} ELSE assigned_agent_name END,
        approved_services = COALESCE(${cleanServices}, approved_services),
        listing_approval_mode = COALESCE(${cleanApprovalMode}, listing_approval_mode),
        safety_warning_note = CASE WHEN ${cleanApprovalMode === 'AUTO'} THEN NULL ELSE safety_warning_note END,
        default_promo_code = CASE WHEN ${hasPromoUpdate} THEN ${cleanDefaultPromo} ELSE default_promo_code END,
        default_promo_expires_at = CASE WHEN ${hasPromoUpdate} THEN ${cleanPromoExpiry}::timestamptz ELSE default_promo_expires_at END,
        staff_notes = CASE
          WHEN ${hasStaffNote} THEN
            CASE
              WHEN staff_notes IS NULL OR staff_notes = '' THEN ${cleanStaffNote}
              ELSE staff_notes || E'\n' || ${cleanStaffNote}
            END
          ELSE staff_notes
        END,
        updated_at = NOW()
      WHERE id = ${targetId}::uuid
      RETURNING id, phone, email, full_name, business_name, role, provider_subtype, city, kyc_status, is_blocked, is_deactivated, assigned_agent_id, assigned_agent_name, account_holder_agent_id, account_holder_agent_name, account_holder_until, approved_services, listing_approval_mode, safety_warning_note, default_promo_code, default_promo_expires_at, staff_notes, updated_at;
    `;

    if (updated.length === 0) {
      return jsonError('User not found.', 404);
    }

    if (hasAgentAssign && cleanAssignedAgentId && isValidUuid(cleanAssignedAgentId)) {
      const pName = updated[0].business_name || updated[0].full_name || 'User';
      const agentUserExists = await sql`
        SELECT id FROM users WHERE id = ${cleanAssignedAgentId}::uuid AND deleted_at IS NULL LIMIT 1;
      `.catch(() => []);
      if (agentUserExists.length > 0) {
        await sql`
          INSERT INTO notifications (user_id, type, title, message, link_url, is_read)
          VALUES (
            ${cleanAssignedAgentId}::uuid,
            'LEAD_ASSIGNED',
            '👤 Account Assigned to Your Desk',
            ${`Super Admin assigned ${pName} (${updated[0].role}) to you for follow-up & support.`},
            '/agent?tab=lookup',
            FALSE
          );
        `.catch(() => {});
      }
    }

    let extendedSubscription = null;
    if (extendDays !== undefined) {
      const days = parseIntInRange(extendDays, 1, 1095);
      if (days === null) {
        return jsonError('extendDays must be between 1 and 1095.', 400);
      }
      if (updated[0].role === 'CUSTOMER') {
        return jsonError('Cannot extend subscription for a CUSTOMER account.', 400);
      }
      const cleanReason = sanitizePlainText(extendReason || 'Complimentary Bonus Extension', 200);
      await sql`
        ALTER TABLE user_subscriptions
        ADD COLUMN IF NOT EXISTS has_been_extended BOOLEAN DEFAULT false,
        ADD COLUMN IF NOT EXISTS extended_days_total INTEGER DEFAULT 0;
      `.catch(() => { });

      const existingSub = await sql`
        SELECT id, plan_name, status, COALESCE(has_been_extended, false) as has_been_extended
        FROM user_subscriptions
        WHERE user_id = ${targetId}::uuid
        ORDER BY created_at DESC LIMIT 1;
      `;
      const isSuperAdminExplicitGrant = session.role === 'SUPER_ADMIN' && Boolean(forceAdminGrant);
      if (
        !isSuperAdminExplicitGrant &&
        existingSub.length > 0 &&
        existingSub[0].has_been_extended &&
        existingSub[0].status === 'ACTIVE'
      ) {
        return jsonError(
          'This subscription has already received an extension. No double extension is allowed until the partner purchases a new subscription.',
          400
        );
      }
      if (existingSub.length > 0) {
        const subRows = await sql`
          UPDATE user_subscriptions
          SET
            status = 'ACTIVE'::subscription_status_enum,
            expires_at = COALESCE(GREATEST(expires_at, NOW()), NOW()) + (${days} * INTERVAL '1 day'),
            started_at = COALESCE(started_at, NOW()),
            approved_by = COALESCE(approved_by, ${isValidUuid(session.id) ? session.id : null}::uuid),
            has_been_extended = true,
            extended_days_total = COALESCE(extended_days_total, 0) + ${days},
            updated_at = NOW()
          WHERE id = ${existingSub[0].id}::uuid
          RETURNING *;
        `;
        extendedSubscription = subRows[0] || null;
      } else {
        const defaultQuota = updated[0].role === 'DRIVER' ? 2 : 10;
        const fallbackPlanRows = await sql`
          SELECT id FROM subscription_plans ORDER BY price_pkr ASC LIMIT 1;
        `.catch(() => []);
        const fallbackPlanId = fallbackPlanRows[0]?.id || null;
        const subRows = await sql`
          INSERT INTO user_subscriptions (
            user_id, plan_id, plan_name, max_quota, current_used_quota, amount_paid_pkr, payment_mode,
            payment_reference, status, started_at, expires_at, approved_by, has_been_extended, extended_days_total
          ) VALUES (
            ${targetId}::uuid,
            ${fallbackPlanId}::uuid,
            'Complimentary Extended Pass',
            ${defaultQuota},
            0,
            0,
            'Complimentary Extension',
            ${`EXT-${Date.now().toString().slice(-6)}`},
            'ACTIVE'::subscription_status_enum,
            NOW(),
            NOW() + (${days} * INTERVAL '1 day'),
            ${isValidUuid(session.id) ? session.id : null}::uuid,
            true,
            ${days}
          )
          RETURNING *;
        `;
        extendedSubscription = subRows[0] || null;
      }

      if (extendedSubscription && targetId) {
        await reactivateApprovedPartnerListingsOnRenewal(sql, String(targetId));
      }

      await sql`
        INSERT INTO notifications (user_id, type, title, message, link_url, is_read)
        VALUES (
          ${targetId}::uuid,
          'SUBSCRIPTION_EXTENDED',
          ${`🎉 Congratulations! +${days} Free Days Extended`},
          ${`Great news! Your subscription plan has been extended by +${days} free days (${cleanReason}). Enjoy uninterrupted listings!`},
          '/subscription',
          FALSE
        );
      `.catch(() => { });
    }

    await logAuditEvent({
      actorId: session.id,
      actorRole: session.role,
      actionType: 'ADMIN_USER_UPDATED',
      targetResource: 'USER',
      resourceId: targetId,
      ipAddress: getClientIp(req),
      stateDelta: { isBlocked, isDeactivated, kycStatus: cleanKyc, extendDays },
    }).catch(() => { });

    return NextResponse.json({ success: true, user: updated[0], subscription: extendedSubscription }, { headers: NO_STORE_HEADERS });
  } catch (error: any) {
    if (session.role === 'SUPER_ADMIN') {
      return jsonError(`Failed to update user: ${error?.message ? String(error.message).slice(0, 200) : 'DB error'}`, 500);
    }
    return safeApiError(error, 'Failed to update user.');
  }
}
