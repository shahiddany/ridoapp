import { NextRequest, NextResponse } from 'next/server';
import { getNeonSqlClient } from '@/lib/db';
import { getSessionFromRequest } from '@/lib/session';
import {
  syncFeaturedColumnsAndExpiry,
  checkPartnerFeaturedQuota,
  boostPartnerFeaturedListing,
  resolvePartnerSubmitGate,
  resolvePartnerEditModeration,
  notifyPartnerListingModerationDecision,
  validateAndSanitizeImageGallery,
} from '@/lib/featuredHelper';
import { externalizeInlineBase64Images } from '@/lib/localMediaStorage';
import {
  readPublicFeedCache,
  writePublicFeedCache,
  invalidatePublicFeedCache,
} from '@/lib/publicFeedMicroCache';
import {
  jsonError,
  safeApiError,
  requireRoles,
  validateCsrfOrigin,
  isValidUuid,
  sanitizePlainText,
  parsePositiveNumber,
  parseNonNegativeNumber,
  parseIntInRange,
} from '@/lib/apiSecurity';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, max-age=0',
  Pragma: 'no-cache',
};

function parseTimeToPg24h(raw: unknown, fallback = '07:45'): string {
  const s = String(raw ?? '').trim();
  if (!s) return fallback;
  const m12 = s.match(/^(\d{1,2}):(\d{2})(?::\d{2})?\s*(AM|PM)$/i);
  if (m12) {
    let hh = Number(m12[1]);
    const mm = Number(m12[2]);
    const mer = m12[3].toUpperCase();
    if (mer === 'PM' && hh < 12) hh += 12;
    if (mer === 'AM' && hh === 12) hh = 0;
    if (hh >= 0 && hh <= 23 && mm >= 0 && mm <= 59) {
      return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
    }
  }
  const m24 = s.match(/^(\d{1,2}):(\d{2})/);
  if (m24) {
    const hh = Number(m24[1]);
    const mm = Number(m24[2]);
    if (hh >= 0 && hh <= 23 && mm >= 0 && mm <= 59) {
      return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
    }
  }
  return fallback;
}

/**
 * GET /api/shuttles - Fetch Pick & Drop shuttle routes from Neon DB
 */
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const singleId = searchParams.get('id');
    const city = searchParams.get('city') ? sanitizePlainText(searchParams.get('city'), 50) : null;
    const providerId = searchParams.get('providerId');
    const modFilter = searchParams.get('status') ? sanitizePlainText(searchParams.get('status'), 30).toUpperCase() : null;
    const requestedIncludeInactive = searchParams.get('includeInactive') === 'true' || searchParams.get('includePaused') === 'true';

    if (singleId && !isValidUuid(singleId)) {
      return jsonError('Invalid shuttle route ID format.', 400);
    }
    if (providerId && !isValidUuid(providerId)) {
      return jsonError('Invalid providerId UUID format.', 400);
    }

    const session = await getSessionFromRequest(req);
    const isStaff = session?.role === 'SUPER_ADMIN' || session?.role === 'AGENT';
    const isOwnerQuery = Boolean(providerId && session?.id === providerId);
    const canSeeInactive = isStaff || isOwnerQuery;
    const includeInactive = requestedIncludeInactive && canSeeInactive;

    const publicCacheKey =
      !session && !providerId && !includeInactive && !modFilter
        ? `shuttles:${singleId || 'ALL'}:${(city || 'ALL').toLowerCase()}`
        : null;
    if (publicCacheKey) {
      const cached = readPublicFeedCache<any>(publicCacheKey);
      if (cached) {
        return NextResponse.json(cached, { headers: NO_STORE_HEADERS });
      }
    }

    const sql = getNeonSqlClient();
    await syncFeaturedColumnsAndExpiry(sql, 'shuttle_routes');

    let rows;
    if (providerId) {
      rows = await sql`
        SELECT
          s.*,
          s.provider_id as partner_id,
          COALESCE(s.operator_name, u.business_name, u.full_name, 'GoRido Shuttle') as operator,
          COALESCE(s.operator_name, u.business_name, u.full_name, 'GoRido Shuttle') as partner_name,
          u.full_name as partner_contact_name, u.business_name,
          CASE WHEN ${isStaff} THEN u.email ELSE NULL END as partner_email,
          COALESCE(s.phone, u.phone) as operator_phone,
          COALESCE(u.phone, s.phone) as partner_phone,
          COALESCE(sub.subscription_status, 'UNSUBSCRIBED') as subscription_status,
          sub.subscription_plan_name,
          sub.subscription_expires_at,
          sub.subscription_amount_pkr,
          sub.subscription_payment_mode,
          COALESCE(sub.partner_featured_quota, 0) as partner_featured_quota,
          COALESCE(sub.partner_verified_badge, false) as partner_verified_badge,
          COALESCE(sub.is_verified_partner, false) as is_verified_partner,
          COALESCE(sub.weekly_boost_quota, 0) as weekly_boost_quota
        FROM shuttle_routes s
        LEFT JOIN users u ON u.id = s.provider_id
        LEFT JOIN LATERAL (
          SELECT
            CASE
              WHEN us.status = 'ACTIVE' AND us.expires_at IS NOT NULL AND us.expires_at <= NOW() THEN 'EXPIRED'
              ELSE us.status::text
            END AS subscription_status,
            COALESCE(us.plan_name, p.plan_name) AS subscription_plan_name,
            us.expires_at AS subscription_expires_at,
            us.amount_paid_pkr AS subscription_amount_pkr,
            us.payment_mode AS subscription_payment_mode,
            GREATEST(COALESCE(us.featured_quota, 0), COALESCE(p.featured_quota, 0)) AS partner_featured_quota,
            (COALESCE(us.includes_verified_badge, false) OR COALESCE(p.includes_verified_badge, false)) AS partner_verified_badge,
            (
              us.status = 'ACTIVE'
              AND (us.expires_at IS NULL OR us.expires_at > NOW())
              AND (us.featured_entitlement_expires_at IS NULL OR us.featured_entitlement_expires_at > NOW())
              AND GREATEST(COALESCE(us.featured_quota, 0), COALESCE(p.featured_quota, 0)) > 0
              AND (
                COALESCE(us.includes_verified_badge, false) = true
                OR COALESCE(p.includes_verified_badge, false) = true
              )
            ) AS is_verified_partner,
            CASE
              WHEN us.status = 'ACTIVE'
                AND (us.expires_at IS NULL OR us.expires_at > NOW())
                AND (us.featured_entitlement_expires_at IS NULL OR us.featured_entitlement_expires_at > NOW())
                AND GREATEST(COALESCE(us.featured_quota, 0), COALESCE(p.featured_quota, 0)) > 0
              THEN
                GREATEST(COALESCE(us.weekly_boost_quota, 0), COALESCE(p.weekly_boost_quota, 0))
              ELSE 0
            END AS weekly_boost_quota
          FROM user_subscriptions us
          LEFT JOIN subscription_plans p ON p.id = us.plan_id
          WHERE us.user_id = s.provider_id
            AND COALESCE(us.purchase_type, 'SUBSCRIPTION') <> 'FEATURED_ADDON'
          ORDER BY (us.status = 'ACTIVE' AND (us.expires_at IS NULL OR us.expires_at > NOW())) DESC, (us.status = 'ACTIVE') DESC, us.expires_at DESC NULLS LAST, us.created_at DESC
          LIMIT 1
        ) sub ON true
        WHERE s.provider_id = ${providerId}::uuid
          AND (${canSeeInactive} OR (s.is_active = true AND COALESCE(s.moderation_status, 'APPROVED') = 'APPROVED' AND COALESCE(u.is_blocked, false) = false))
        ORDER BY COALESCE(s.is_top_trusted, false) DESC, COALESCE(s.is_featured, false) DESC, COALESCE(s.last_boosted_at, s.featured_activated_at) DESC NULLS LAST, s.created_at DESC;
      `;
    } else if (city && city !== 'All Cities' && city !== 'All') {
      rows = await sql`
        SELECT
          s.*,
          s.provider_id as partner_id,
          COALESCE(s.operator_name, u.business_name, u.full_name, 'GoRido Shuttle') as operator,
          COALESCE(s.operator_name, u.business_name, u.full_name, 'GoRido Shuttle') as partner_name,
          u.full_name as partner_contact_name, u.business_name,
          CASE WHEN ${isStaff} THEN u.email ELSE NULL END as partner_email,
          COALESCE(s.phone, u.phone) as operator_phone,
          COALESCE(u.phone, s.phone) as partner_phone,
          COALESCE(sub.subscription_status, 'UNSUBSCRIBED') as subscription_status,
          sub.subscription_plan_name,
          sub.subscription_expires_at,
          sub.subscription_amount_pkr,
          sub.subscription_payment_mode,
          COALESCE(sub.partner_featured_quota, 0) as partner_featured_quota,
          COALESCE(sub.partner_verified_badge, false) as partner_verified_badge,
          COALESCE(sub.is_verified_partner, false) as is_verified_partner
        FROM shuttle_routes s
        LEFT JOIN users u ON u.id = s.provider_id
        LEFT JOIN LATERAL (
          SELECT (
            us.status = 'ACTIVE'
            AND (us.expires_at IS NULL OR us.expires_at > NOW())
            AND (us.featured_entitlement_expires_at IS NULL OR us.featured_entitlement_expires_at > NOW())
            AND GREATEST(COALESCE(us.featured_quota, 0), COALESCE(p.featured_quota, 0)) > 0
            AND (
              COALESCE(us.includes_verified_badge, false) = true
              OR COALESCE(p.includes_verified_badge, false) = true
            )
          ) AS is_verified_partner,
          CASE
            WHEN us.status = 'ACTIVE' AND us.expires_at IS NOT NULL AND us.expires_at <= NOW() THEN 'EXPIRED'
            ELSE us.status::text
          END as subscription_status,
          COALESCE(us.plan_name, p.plan_name) as subscription_plan_name,
          us.expires_at as subscription_expires_at,
          us.amount_paid_pkr as subscription_amount_pkr,
          us.payment_mode as subscription_payment_mode,
          GREATEST(COALESCE(us.featured_quota, 0), COALESCE(p.featured_quota, 0)) as partner_featured_quota,
          (COALESCE(us.includes_verified_badge, false) OR COALESCE(p.includes_verified_badge, false)) as partner_verified_badge
          FROM user_subscriptions us
          LEFT JOIN subscription_plans p ON p.id = us.plan_id
          WHERE us.user_id = s.provider_id
            AND COALESCE(us.purchase_type, 'SUBSCRIPTION') <> 'FEATURED_ADDON'
          ORDER BY (us.status = 'ACTIVE' AND (us.expires_at IS NULL OR us.expires_at > NOW())) DESC, (us.status = 'ACTIVE') DESC, us.expires_at DESC NULLS LAST, us.created_at DESC
          LIMIT 1
        ) sub ON true
        WHERE (${includeInactive} OR (s.is_active = true AND COALESCE(s.moderation_status, 'APPROVED') = 'APPROVED' AND COALESCE(u.is_blocked, false) = false))
          AND (${!modFilter} OR COALESCE(s.moderation_status, 'APPROVED') = ${modFilter || ''})
          AND LOWER(s.city) = LOWER(${city})
        ORDER BY COALESCE(s.is_top_trusted, false) DESC, COALESCE(s.is_featured, false) DESC, COALESCE(s.last_boosted_at, s.featured_activated_at) DESC NULLS LAST, s.created_at DESC
        LIMIT 100;
      `;
    } else {
      rows = await sql`
        SELECT
          s.*,
          s.provider_id as partner_id,
          COALESCE(s.operator_name, u.business_name, u.full_name, 'GoRido Shuttle') as operator,
          COALESCE(s.operator_name, u.business_name, u.full_name, 'GoRido Shuttle') as partner_name,
          u.full_name as partner_contact_name, u.business_name,
          CASE WHEN ${isStaff} THEN u.email ELSE NULL END as partner_email,
          COALESCE(s.phone, u.phone) as operator_phone,
          COALESCE(u.phone, s.phone) as partner_phone,
          COALESCE(sub.subscription_status, 'UNSUBSCRIBED') as subscription_status,
          sub.subscription_plan_name,
          sub.subscription_expires_at,
          sub.subscription_amount_pkr,
          sub.subscription_payment_mode,
          COALESCE(sub.partner_featured_quota, 0) as partner_featured_quota,
          COALESCE(sub.partner_verified_badge, false) as partner_verified_badge,
          COALESCE(sub.is_verified_partner, false) as is_verified_partner
        FROM shuttle_routes s
        LEFT JOIN users u ON u.id = s.provider_id
        LEFT JOIN LATERAL (
          SELECT (
            us.status = 'ACTIVE'
            AND (us.expires_at IS NULL OR us.expires_at > NOW())
            AND (us.featured_entitlement_expires_at IS NULL OR us.featured_entitlement_expires_at > NOW())
            AND GREATEST(COALESCE(us.featured_quota, 0), COALESCE(p.featured_quota, 0)) > 0
            AND (
              COALESCE(us.includes_verified_badge, false) = true
              OR COALESCE(p.includes_verified_badge, false) = true
            )
          ) AS is_verified_partner,
          CASE
            WHEN us.status = 'ACTIVE' AND us.expires_at IS NOT NULL AND us.expires_at <= NOW() THEN 'EXPIRED'
            ELSE us.status::text
          END as subscription_status,
          COALESCE(us.plan_name, p.plan_name) as subscription_plan_name,
          us.expires_at as subscription_expires_at,
          us.amount_paid_pkr as subscription_amount_pkr,
          us.payment_mode as subscription_payment_mode,
          GREATEST(COALESCE(us.featured_quota, 0), COALESCE(p.featured_quota, 0)) as partner_featured_quota,
          (COALESCE(us.includes_verified_badge, false) OR COALESCE(p.includes_verified_badge, false)) as partner_verified_badge
          FROM user_subscriptions us
          LEFT JOIN subscription_plans p ON p.id = us.plan_id
          WHERE us.user_id = s.provider_id
            AND COALESCE(us.purchase_type, 'SUBSCRIPTION') <> 'FEATURED_ADDON'
          ORDER BY (us.status = 'ACTIVE' AND (us.expires_at IS NULL OR us.expires_at > NOW())) DESC, (us.status = 'ACTIVE') DESC, us.expires_at DESC NULLS LAST, us.created_at DESC
          LIMIT 1
        ) sub ON true
        WHERE (${includeInactive} OR (s.is_active = true AND COALESCE(s.moderation_status, 'APPROVED') = 'APPROVED' AND COALESCE(u.is_blocked, false) = false))
          AND (${!modFilter} OR COALESCE(s.moderation_status, 'APPROVED') = ${modFilter || ''})
          AND (${!singleId} OR s.id = ${singleId || '00000000-0000-0000-0000-000000000000'}::uuid)
        ORDER BY COALESCE(s.is_top_trusted, false) DESC, COALESCE(s.is_featured, false) DESC, COALESCE(s.last_boosted_at, s.featured_activated_at) DESC NULLS LAST, s.created_at DESC
        LIMIT ${singleId ? 1 : 100};
      `;
    }

    const payload = { success: true, shuttles: rows, count: rows.length };
    if (publicCacheKey) {
      writePublicFeedCache(publicCacheKey, payload);
    }

    return NextResponse.json(payload, { headers: NO_STORE_HEADERS });
  } catch (error) {
    return safeApiError(error, 'Failed to fetch shuttle routes.');
  }
}

/**
 * POST /api/shuttles - Create a Pick & Drop shuttle route in Neon DB
 */
export async function POST(req: NextRequest) {
  const csrfErr = validateCsrfOrigin(req);
  if (csrfErr) return csrfErr;

  const auth = await requireRoles(req, ['PROVIDER', 'LISTER', 'SUPER_ADMIN', 'AGENT']);
  if (auth.error) return auth.error;
  const { session } = auth;

  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return jsonError('Invalid JSON payload.', 400);
    }

    const {
      city,
      routeName,
      vehicleModel,
      totalSeats,
      availableSeats,
      pickupStops,
      dropoffStops,
      morningDepartureTime,
      eveningReturnTime,
      monthlyFarePkr,
      dailyFarePkr,
      acStatus,
      stopTimings,
      operatorName,
      phone,
      category,
      operatingDays,
      assignedDriverName,
      imageGallery,
    } = body as Record<string, unknown>;

    const galleryCheck = validateAndSanitizeImageGallery(imageGallery, {
      min: 1,
      max: 5,
      label: 'shuttle / van picture',
    });
    if (!galleryCheck.ok) {
      return jsonError(galleryCheck.error, 400);
    }
    const cleanImages = await externalizeInlineBase64Images(galleryCheck.images, 'safarpk/vehicles');

    const cleanRouteName = sanitizePlainText(routeName, 150);
    if (!cleanRouteName) {
      return jsonError('Route name is required.', 400);
    }

    const parsedTotalSeats = totalSeats !== undefined ? parseIntInRange(totalSeats, 1, 100) : 14;
    if (parsedTotalSeats === null) {
      return jsonError('totalSeats must be between 1 and 100.', 400);
    }

    const parsedAvailSeats = availableSeats !== undefined ? parseIntInRange(availableSeats, 0, parsedTotalSeats) : parsedTotalSeats;
    if (parsedAvailSeats === null) {
      return jsonError('availableSeats must be between 0 and totalSeats.', 400);
    }

    const parsedMonthlyFare = monthlyFarePkr !== undefined ? parsePositiveNumber(monthlyFarePkr, 1_000_000) : 14000;
    if (parsedMonthlyFare === null) {
      return jsonError('monthlyFarePkr must be positive.', 400);
    }

    const parsedDailyFare = dailyFarePkr !== undefined && dailyFarePkr !== null ? parseNonNegativeNumber(dailyFarePkr, 100_000) : null;

    const cleanPickup = Array.isArray(pickupStops)
      ? pickupStops.map((s) => sanitizePlainText(s, 100)).filter(Boolean).slice(0, 30)
      : ['Main Stop'];
    const cleanDropoff = Array.isArray(dropoffStops)
      ? dropoffStops.map((s) => sanitizePlainText(s, 100)).filter(Boolean).slice(0, 30)
      : [];
    const resolvedDropoff =
      cleanDropoff.length > 0
        ? cleanDropoff
        : cleanPickup.length > 1
        ? [cleanPickup[cleanPickup.length - 1]]
        : ['Destination Hub'];
    const cleanMorningLabel = sanitizePlainText(morningDepartureTime, 40) || '07:45 AM';
    const cleanEveningLabel = sanitizePlainText(eveningReturnTime, 40) || '05:30 PM';
    const pgMorningTime = parseTimeToPg24h(morningDepartureTime, '07:45');
    const pgEveningTime = parseTimeToPg24h(eveningReturnTime, '17:30');
    const cleanOperatingDays = sanitizePlainText(operatingDays, 60) || 'Mon – Fri';
    const cleanAssignedDriver = assignedDriverName ? sanitizePlainText(assignedDriverName, 120) : null;

    const sql = getNeonSqlClient();
    await syncFeaturedColumnsAndExpiry(sql, 'shuttle_routes');
    const gate = await resolvePartnerSubmitGate(sql, session.id, session.role);
    if (session.role !== 'SUPER_ADMIN' && session.role !== 'AGENT' && gate.hasActiveSub) {
      const cntRows = await sql`
        SELECT COUNT(*)::int AS cnt
        FROM shuttle_routes
        WHERE provider_id = ${session.id}::uuid
          AND COALESCE(moderation_status, 'APPROVED') <> 'REJECTED';
      `.catch(() => [{ cnt: 0 }]);
      const used = Number(cntRows[0]?.cnt || 0);
      if (used >= gate.maxQuota) {
        return jsonError(`Listing limit reached (${used}/${gate.maxQuota}). Upgrade your subscription package to publish more routes.`, 403);
      }
    }

    let isFeaturedNow = false;
    let featuredActivatedAt: string | null = null;
    let featuredExpiresAt: string | null = null;
    if (Boolean((body as Record<string, unknown>).wantFeatured)) {
      const qCheck = await checkPartnerFeaturedQuota(sql, session.id);
      if (!qCheck.ok) return jsonError(qCheck.error, qCheck.status);
      isFeaturedNow = true;
      featuredActivatedAt = new Date().toISOString();
      featuredExpiresAt = qCheck.featuredExpiresAtIso;
    }

    const inserted = await sql`
      INSERT INTO shuttle_routes (
        provider_id, city, route_name, vehicle_model, total_seats, available_seats,
        pickup_stops, dropoff_stops, morning_departure_time, evening_return_time,
        morning_time_label, evening_time_label, operating_days, assigned_driver_name,
        monthly_fare_pkr, daily_fare_pkr, ac_status, stop_timings,
        image_gallery,
        is_active, moderation_status, operator_name, phone, category, rating,
        is_featured, featured_activated_at, featured_expires_at
      ) VALUES (
        ${session.id}::uuid,
        ${sanitizePlainText(city, 50) || session.city || 'Karachi'},
        ${cleanRouteName},
        ${sanitizePlainText(vehicleModel, 100) || 'Toyota Hiace AC'},
        ${parsedTotalSeats},
        ${parsedAvailSeats},
        ${cleanPickup.length ? cleanPickup : ['Main Stop']},
        ${resolvedDropoff},
        ${pgMorningTime},
        ${pgEveningTime},
        ${cleanMorningLabel},
        ${cleanEveningLabel},
        ${cleanOperatingDays},
        ${cleanAssignedDriver},
        ${parsedMonthlyFare},
        ${parsedDailyFare},
        ${sanitizePlainText(acStatus, 50) || 'Chilled Dual AC'},
        ${JSON.stringify(Array.isArray(stopTimings) ? stopTimings.slice(0, 40) : [])}::jsonb,
        ${cleanImages},
        ${!gate.isPausedOnCreate},
        ${gate.moderationStatus},
        ${sanitizePlainText(operatorName, 150) || session.name},
        ${sanitizePlainText(phone, 30) || session.phone},
        ${sanitizePlainText(category, 80) || 'Office & Corporate'},
        4.8,
        ${isFeaturedNow},
        ${featuredActivatedAt}::timestamptz,
        ${featuredExpiresAt}::timestamptz
      )
      RETURNING *;
    `;

    return NextResponse.json({ success: true, shuttle: inserted[0] }, { status: 201, headers: NO_STORE_HEADERS });
  } catch (error) {
    return safeApiError(error, 'Failed to create shuttle route.');
  }
}

/**
 * PATCH /api/shuttles - Update shuttle route fields or active status
 */
export async function PATCH(req: NextRequest) {
  const csrfErr = validateCsrfOrigin(req);
  if (csrfErr) return csrfErr;

  const auth = await requireRoles(req, ['PROVIDER', 'LISTER', 'SUPER_ADMIN', 'AGENT']);
  if (auth.error) return auth.error;
  const { session } = auth;

  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return jsonError('Invalid JSON payload.', 400);
    }

    const {
      id,
      isActive,
      isPaused,
      isFeatured,
      moderationStatus,
      moderationNote,
      availableSeats,
      totalSeats,
      monthlyFarePkr,
      dailyFarePkr,
      routeName,
      city,
      vehicleModel,
      pickupStops,
      dropoffStops,
      morningDepartureTime,
      eveningReturnTime,
      acStatus,
      category,
      stopTimings,
      operatingDays,
      assignedDriverName,
      phone,
      contactPhone,
      wantFeatured,
      imageGallery,
    } = body as Record<string, unknown>;

    let nextGallery: string[] | null = null;
    if (imageGallery !== undefined) {
      const gCheck = validateAndSanitizeImageGallery(imageGallery, {
        min: 1,
        max: 5,
        label: 'shuttle / van picture',
      });
      if (!gCheck.ok) {
        return jsonError(gCheck.error, 400);
      }
      nextGallery = gCheck.images;
    }

    if (!isValidUuid(id)) {
      return jsonError('Valid shuttle route UUID is required.', 400);
    }

    const sql = getNeonSqlClient();
    const isAdmin = session.role === 'SUPER_ADMIN' || session.role === 'AGENT';
    await syncFeaturedColumnsAndExpiry(sql, 'shuttle_routes');

    if ((body as Record<string, unknown>).boostAction === true) {
      const bRes = await boostPartnerFeaturedListing(sql, 'shuttle_routes', String(id), session.id);
      if (!bRes.ok) return jsonError(bRes.error, bRes.status);
      return NextResponse.json(
        {
          success: true,
          shuttle: bRes.row,
          weeklyBoostsUsed: bRes.weeklyBoostsUsed,
          weeklyBoostQuota: bRes.weeklyBoostQuota,
          remainingBoosts: bRes.remainingBoosts,
          resetsAt: bRes.resetsAt,
        },
        { headers: NO_STORE_HEADERS }
      );
    }

    if (typeof isFeatured === 'boolean' && !isAdmin && routeName === undefined && city === undefined && monthlyFarePkr === undefined && stopTimings === undefined && imageGallery === undefined) {
      if (isFeatured) {
        const qCheck = await checkPartnerFeaturedQuota(sql, session.id, String(id));
        if (!qCheck.ok) return jsonError(qCheck.error, qCheck.status);
        const featRows = await sql`
          UPDATE shuttle_routes
          SET is_featured = true,
              featured_activated_at = COALESCE(featured_activated_at, NOW()),
              featured_expires_at = ${qCheck.featuredExpiresAtIso}::timestamptz,
              updated_at = NOW()
          WHERE id = ${id}::uuid AND provider_id = ${session.id}::uuid
          RETURNING *;
        `;
        if (featRows.length === 0) return jsonError('Shuttle route not found or unauthorized.', 404);
        return NextResponse.json({ success: true, shuttle: featRows[0] }, { headers: NO_STORE_HEADERS });
      } else {
        const unfeatRows = await sql`
          UPDATE shuttle_routes SET is_featured = false, updated_at = NOW()
          WHERE id = ${id}::uuid AND provider_id = ${session.id}::uuid
          RETURNING *;
        `;
        if (unfeatRows.length === 0) return jsonError('Shuttle route not found or unauthorized.', 404);
        return NextResponse.json({ success: true, shuttle: unfeatRows[0] }, { headers: NO_STORE_HEADERS });
      }
    }

    const cleanPickup = Array.isArray(pickupStops)
      ? pickupStops.map((s) => sanitizePlainText(s, 100)).filter(Boolean).slice(0, 30)
      : null;
    const cleanDropoff = Array.isArray(dropoffStops)
      ? dropoffStops.map((s) => sanitizePlainText(s, 100)).filter(Boolean).slice(0, 30)
      : null;

    const isPartnerContentEdit =
      !isAdmin &&
      (routeName !== undefined ||
        city !== undefined ||
        vehicleModel !== undefined ||
        totalSeats !== undefined ||
        monthlyFarePkr !== undefined ||
        dailyFarePkr !== undefined ||
        pickupStops !== undefined ||
        dropoffStops !== undefined ||
        morningDepartureTime !== undefined ||
        eveningReturnTime !== undefined ||
        operatingDays !== undefined ||
        assignedDriverName !== undefined ||
        acStatus !== undefined ||
        category !== undefined ||
        stopTimings !== undefined ||
        imageGallery !== undefined);
    const resubmitRequested = Boolean((body as Record<string, unknown>).resubmitForApproval);

    const resubmit = await resolvePartnerEditModeration(sql, {
      table: 'shuttle_routes',
      listingId: String(id),
      userId: session.id,
      userRole: session.role,
      isContentEdit: isPartnerContentEdit,
      resubmitRequested,
      listingTitle: routeName ? sanitizePlainText(routeName, 120) : 'Pick & Drop Route',
    });
    if (!resubmit.ok) {
      return jsonError(resubmit.error || 'Could not re-submit shuttle route.', resubmit.status || 403);
    }

    const adminModStatus =
      isAdmin && typeof moderationStatus === 'string' && ['APPROVED', 'PENDING_APPROVAL', 'REJECTED'].includes(moderationStatus.toUpperCase())
        ? moderationStatus.toUpperCase()
        : null;
    const cleanModStatus = adminModStatus || resubmit.nextModerationStatus;
    const cleanModNote = isAdmin && moderationNote !== undefined ? sanitizePlainText(moderationNote, 500) : null;
    const clearModNote = cleanModStatus === 'APPROVED' || resubmit.clearModerationNote;
    const resolvedActive =
      cleanModStatus === 'APPROVED'
        ? true
        : cleanModStatus === 'REJECTED'
        ? false
        : resubmit.nextPaused !== null
        ? !resubmit.nextPaused
        : typeof isActive === 'boolean'
        ? isActive
        : typeof isPaused === 'boolean'
        ? !isPaused
        : null;

    if (adminModStatus === 'APPROVED' || (resolvedActive === true && !resubmit.shouldResubmit)) {
      const ownerSubCheck = await sql`
        SELECT u.role, s.status, s.expires_at
        FROM shuttle_routes sr
        LEFT JOIN users u ON u.id = sr.provider_id
        LEFT JOIN LATERAL (
          SELECT status, expires_at
          FROM user_subscriptions
          WHERE user_id = sr.provider_id
            AND COALESCE(purchase_type, 'SUBSCRIPTION') <> 'FEATURED_ADDON'
          ORDER BY (status = 'ACTIVE' AND (expires_at IS NULL OR expires_at > NOW())) DESC, (status = 'ACTIVE') DESC, expires_at DESC NULLS LAST, created_at DESC
          LIMIT 1
        ) s ON true
        WHERE sr.id = ${id}::uuid
        LIMIT 1;
      `;
      if (ownerSubCheck.length > 0) {
        const ow = ownerSubCheck[0];
        const isStaffOwner = ow.role === 'SUPER_ADMIN' || ow.role === 'AGENT';
        const hasActiveSub =
          ow.status === 'ACTIVE' && (!ow.expires_at || new Date(ow.expires_at) > new Date());
        if (!isStaffOwner && !hasActiveSub) {
          return jsonError(
            `Cannot publish or activate shuttle route: Partner subscription is ${ow.status || 'UNSUBSCRIBED'} (not ACTIVE). Activate or extend package first.`,
            403
          );
        }
      }
    }

    let nextFeaturedVal: boolean | null = null;
    let nextFeaturedExpiresAt: string | null = null;
    const requestedFeat = typeof wantFeatured === 'boolean' ? wantFeatured : typeof isFeatured === 'boolean' ? isFeatured : undefined;
    if (typeof requestedFeat === 'boolean') {
      if (requestedFeat) {
        if (isAdmin) {
          nextFeaturedVal = true;
          nextFeaturedExpiresAt = new Date(Date.now() + 30 * 86_400_000).toISOString();
        } else {
          const qCheck = await checkPartnerFeaturedQuota(sql, session.id, String(id));
          if (!qCheck.ok) return jsonError(qCheck.error, qCheck.status);
          nextFeaturedVal = true;
          nextFeaturedExpiresAt = qCheck.featuredExpiresAtIso;
        }
      } else {
        nextFeaturedVal = false;
      }
    }

    const resolvedPhone = phone !== undefined ? sanitizePlainText(phone, 30) : contactPhone !== undefined ? sanitizePlainText(contactPhone, 30) : null;

    const updated = await sql`
      UPDATE shuttle_routes
      SET
        is_active = COALESCE(${resolvedActive}, is_active),
        moderation_status = COALESCE(${cleanModStatus}, moderation_status),
        moderation_note = CASE WHEN ${clearModNote} THEN NULL ELSE COALESCE(${cleanModNote}, moderation_note) END,
        approved_by_name = CASE WHEN ${Boolean(adminModStatus)} THEN ${session.name || session.role} ELSE approved_by_name END,
        approved_by_role = CASE WHEN ${Boolean(adminModStatus)} THEN ${session.role} ELSE approved_by_role END,
        approved_at = CASE WHEN ${Boolean(adminModStatus)} THEN NOW() ELSE approved_at END,
        created_at = CASE WHEN ${resubmit.resetCreatedAt} THEN NOW() ELSE created_at END,
        available_seats = COALESCE(${availableSeats !== undefined ? parseIntInRange(availableSeats, 0, 100) : null}, available_seats),
        total_seats = COALESCE(${totalSeats !== undefined ? parseIntInRange(totalSeats, 1, 100) : null}, total_seats),
        monthly_fare_pkr = COALESCE(${monthlyFarePkr !== undefined ? parsePositiveNumber(monthlyFarePkr, 1_000_000) : null}, monthly_fare_pkr),
        daily_fare_pkr = COALESCE(${dailyFarePkr !== undefined ? parseNonNegativeNumber(dailyFarePkr, 100_000) : null}, daily_fare_pkr),
        route_name = COALESCE(${routeName ? sanitizePlainText(routeName, 150) : null}, route_name),
        city = COALESCE(${city ? sanitizePlainText(city, 50) : null}, city),
        vehicle_model = COALESCE(${vehicleModel ? sanitizePlainText(vehicleModel, 100) : null}, vehicle_model),
        pickup_stops = COALESCE(${cleanPickup}, pickup_stops),
        dropoff_stops = COALESCE(${cleanDropoff}, dropoff_stops),
        morning_departure_time = COALESCE(${morningDepartureTime ? parseTimeToPg24h(morningDepartureTime, '07:45') : null}, morning_departure_time),
        evening_return_time = COALESCE(${eveningReturnTime ? parseTimeToPg24h(eveningReturnTime, '17:30') : null}, evening_return_time),
        morning_time_label = COALESCE(${morningDepartureTime ? sanitizePlainText(morningDepartureTime, 40) : null}, morning_time_label),
        evening_time_label = COALESCE(${eveningReturnTime ? sanitizePlainText(eveningReturnTime, 40) : null}, evening_time_label),
        operating_days = COALESCE(${operatingDays !== undefined ? sanitizePlainText(operatingDays, 60) : null}, operating_days),
        assigned_driver_name = COALESCE(${assignedDriverName !== undefined ? sanitizePlainText(assignedDriverName, 120) : null}, assigned_driver_name),
        phone = COALESCE(${resolvedPhone}, phone),
        ac_status = COALESCE(${acStatus ? sanitizePlainText(acStatus, 50) : null}, ac_status),
        category = COALESCE(${category ? sanitizePlainText(category, 80) : null}, category),
        stop_timings = COALESCE(${Array.isArray(stopTimings) ? JSON.stringify(stopTimings.slice(0, 40)) : null}::jsonb, stop_timings),
        image_gallery = COALESCE(${nextGallery}::text[], image_gallery),
        is_featured = COALESCE(${nextFeaturedVal}, is_featured),
        featured_activated_at = CASE WHEN ${nextFeaturedVal === true} THEN COALESCE(featured_activated_at, NOW()) ELSE featured_activated_at END,
        featured_expires_at = CASE WHEN ${nextFeaturedVal === true && nextFeaturedExpiresAt !== null} THEN ${nextFeaturedExpiresAt}::timestamptz ELSE featured_expires_at END,
        updated_at = NOW()
      WHERE id = ${id}::uuid
        AND (${isAdmin} OR provider_id = ${session.id}::uuid)
      RETURNING *;
    `;

    if (updated.length === 0) {
      return jsonError('Shuttle route not found or unauthorized.', 404);
    }

    if (adminModStatus === 'APPROVED' || adminModStatus === 'REJECTED') {
      await notifyPartnerListingModerationDecision(sql, {
        partnerUserId: updated[0].provider_id,
        decision: adminModStatus as 'APPROVED' | 'REJECTED',
        listingTitle: updated[0].route_name || 'Pick & Drop Route',
        categoryLabel: 'Pick & Drop Route',
        linkUrl: '/provider?mode=pick_and_drop&tab=routes',
        rejectionReason: cleanModNote,
      });
    }

    invalidatePublicFeedCache('shuttles:');
    return NextResponse.json({ success: true, shuttle: updated[0] }, { headers: NO_STORE_HEADERS });
  } catch (error) {
    return safeApiError(error, 'Failed to update shuttle route.');
  }
}

/**
 * DELETE /api/shuttles?id=...
 */
export async function DELETE(req: NextRequest) {
  const csrfErr = validateCsrfOrigin(req);
  if (csrfErr) return csrfErr;

  const auth = await requireRoles(req, ['PROVIDER', 'LISTER', 'SUPER_ADMIN', 'AGENT']);
  if (auth.error) return auth.error;
  const { session } = auth;

  try {
    const id = new URL(req.url).searchParams.get('id');
    if (!isValidUuid(id)) {
      return jsonError('Valid shuttle route UUID is required.', 400);
    }

    const sql = getNeonSqlClient();
    const isAdmin = session.role === 'SUPER_ADMIN' || session.role === 'AGENT';
    const del = await sql`
      DELETE FROM shuttle_routes
      WHERE id = ${id}::uuid AND (${isAdmin} OR provider_id = ${session.id}::uuid)
      RETURNING id;
    `;

    if (del.length === 0) {
      return jsonError('Shuttle route not found or unauthorized.', 404);
    }

    invalidatePublicFeedCache('shuttles:');
    return NextResponse.json({ success: true, deletedId: id }, { headers: NO_STORE_HEADERS });
  } catch (error) {
    return safeApiError(error, 'Failed to delete shuttle route.');
  }
}
