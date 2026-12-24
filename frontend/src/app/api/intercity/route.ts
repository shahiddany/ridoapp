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
  NO_STORE_HEADERS,
  jsonError,
  safeApiError,
  requireRoles,
  validateCsrfOrigin,
  isValidUuid,
  sanitizePlainText,
  parsePositiveNumber,
  parseNonNegativeNumber,
  parseIntInRange,
  parseIsoDate,
  parseEnum,
} from '@/lib/apiSecurity';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const VALID_BOOKING_MODES = ['SEATS', 'SEAT_SHARING', 'FULL_CAR', 'BOTH'] as const;
const VALID_TRIP_STATUSES = ['SCHEDULED', 'BOARDING', 'DEPARTED', 'COMPLETED', 'CANCELLED'] as const;

function normalizeIntercityBookingMode(raw: unknown): 'SEATS' | 'FULL_CAR' | 'BOTH' | null {
  const parsed = parseEnum(raw, VALID_BOOKING_MODES);
  if (!parsed) return null;
  if (parsed === 'SEAT_SHARING') return 'SEATS';
  return parsed;
}

/**
 * GET /api/intercity - Search and list scheduled intercity trips (Vertical 3 - City to City)
 */
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const singleId = searchParams.get('id');
    const origin = searchParams.get('originCity') || searchParams.get('from');
    const destination = searchParams.get('destinationCity') || searchParams.get('to');
    const providerId = searchParams.get('providerId');
    const modFilter = searchParams.get('status') ? sanitizePlainText(searchParams.get('status'), 30).toUpperCase() : null;
    const requestedIncludePaused = searchParams.get('includePaused') === 'true';

    if (singleId && !isValidUuid(singleId)) {
      return jsonError('Invalid intercity trip ID format.', 400);
    }
    if (providerId && !isValidUuid(providerId)) {
      return jsonError('Invalid providerId UUID format.', 400);
    }

    const session = await getSessionFromRequest(req);
    const isStaff = session?.role === 'SUPER_ADMIN' || session?.role === 'AGENT';
    const isOwnerQuery = Boolean(providerId && session?.id === providerId);
    const canSeePaused = isStaff || isOwnerQuery;
    const includePaused = requestedIncludePaused && canSeePaused;

    const cleanOrigin = origin ? sanitizePlainText(origin, 50) : null;
    const cleanDest = destination ? sanitizePlainText(destination, 50) : null;

    const publicCacheKey =
      !session && !providerId && !includePaused && !modFilter
        ? `intercity:${singleId || 'ALL'}:${(cleanOrigin || 'ALL').toLowerCase()}:${(cleanDest || 'ALL').toLowerCase()}`
        : null;
    if (publicCacheKey) {
      const cached = readPublicFeedCache<any>(publicCacheKey);
      if (cached) {
        return NextResponse.json(cached, { headers: NO_STORE_HEADERS });
      }
    }

    const sql = getNeonSqlClient();
    await syncFeaturedColumnsAndExpiry(sql, 'intercity_trips');

    let trips;
    if (providerId) {
      trips = await sql`
        SELECT
          t.id, t.provider_id, t.provider_id as partner_id, t.origin_city, t.destination_city, t.route_via,
          t.departure_time, t.vehicle_type, t.total_seats, t.available_seats,
          t.per_seat_fare_pkr, t.full_car_fare_pkr, t.booking_mode, t.rating,
          t.pickup_point, t.drop_point, t.schedule_label, t.baggage_allowance,
          COALESCE(t.image_gallery, '{}') as image_gallery,
          t.is_paused, t.status, t.created_at,
          COALESCE(t.moderation_status, 'APPROVED') as moderation_status, t.moderation_note, t.approved_by_name, t.approved_by_role, t.approved_at,
          COALESCE(t.is_featured, false) as is_featured, t.featured_activated_at, t.featured_expires_at,
          t.last_boosted_at, COALESCE(t.weekly_boosts_used, 0) as weekly_boosts_used, t.boost_window_started_at,
          COALESCE(t.is_top_trusted, false) as is_top_trusted, t.top_trusted_pinned_at,
          COALESCE(t.operator_name, u.business_name, u.full_name) as operator_name,
          COALESCE(t.operator_name, u.business_name, u.full_name) as partner_name,
          u.full_name as partner_contact_name, u.business_name,
          CASE WHEN ${isStaff} THEN u.email ELSE NULL END as partner_email,
          COALESCE(t.phone, u.phone) as phone,
          COALESCE(u.phone, t.phone) as partner_phone,
          u.full_name as provider_name, u.phone as provider_phone,
          COALESCE(sub.subscription_status, 'UNSUBSCRIBED') as subscription_status,
          sub.subscription_plan_name,
          sub.subscription_expires_at,
          sub.subscription_amount_pkr,
          sub.subscription_payment_mode,
          COALESCE(sub.partner_featured_quota, 0) as partner_featured_quota,
          COALESCE(sub.partner_verified_badge, false) as partner_verified_badge,
          COALESCE(sub.is_verified_partner, false) as is_verified_partner,
          COALESCE(sub.weekly_boost_quota, 0) as weekly_boost_quota
        FROM intercity_trips t
        JOIN users u ON u.id = t.provider_id
        LEFT JOIN LATERAL (
          SELECT
            CASE
              WHEN s.status = 'ACTIVE' AND s.expires_at IS NOT NULL AND s.expires_at <= NOW() THEN 'EXPIRED'
              ELSE s.status::text
            END AS subscription_status,
            COALESCE(s.plan_name, p.plan_name) AS subscription_plan_name,
            s.expires_at AS subscription_expires_at,
            s.amount_paid_pkr AS subscription_amount_pkr,
            s.payment_mode AS subscription_payment_mode,
            GREATEST(COALESCE(s.featured_quota, 0), COALESCE(p.featured_quota, 0)) AS partner_featured_quota,
            (COALESCE(s.includes_verified_badge, false) OR COALESCE(p.includes_verified_badge, false)) AS partner_verified_badge,
            (
              s.status = 'ACTIVE'
              AND (s.expires_at IS NULL OR s.expires_at > NOW())
              AND (s.featured_entitlement_expires_at IS NULL OR s.featured_entitlement_expires_at > NOW())
              AND GREATEST(COALESCE(s.featured_quota, 0), COALESCE(p.featured_quota, 0)) > 0
              AND (
                COALESCE(s.includes_verified_badge, false) = true
                OR COALESCE(p.includes_verified_badge, false) = true
              )
            ) AS is_verified_partner,
            CASE
              WHEN s.status = 'ACTIVE'
                AND (s.expires_at IS NULL OR s.expires_at > NOW())
                AND (s.featured_entitlement_expires_at IS NULL OR s.featured_entitlement_expires_at > NOW())
                AND GREATEST(COALESCE(s.featured_quota, 0), COALESCE(p.featured_quota, 0)) > 0
              THEN
                GREATEST(COALESCE(s.weekly_boost_quota, 0), COALESCE(p.weekly_boost_quota, 0))
              ELSE 0
            END AS weekly_boost_quota
          FROM user_subscriptions s
          LEFT JOIN subscription_plans p ON p.id = s.plan_id
          WHERE s.user_id = t.provider_id
            AND COALESCE(s.purchase_type, 'SUBSCRIPTION') <> 'FEATURED_ADDON'
          ORDER BY (s.status = 'ACTIVE' AND (s.expires_at IS NULL OR s.expires_at > NOW())) DESC, (s.status = 'ACTIVE') DESC, s.expires_at DESC NULLS LAST, s.created_at DESC
          LIMIT 1
        ) sub ON true
        WHERE t.provider_id = ${providerId}::uuid
          AND (${canSeePaused} OR (COALESCE(t.is_paused, false) = false AND COALESCE(t.moderation_status, 'APPROVED') = 'APPROVED' AND COALESCE(u.is_blocked, false) = false))
        ORDER BY COALESCE(t.is_top_trusted, false) DESC, COALESCE(t.is_featured, false) DESC, COALESCE(t.last_boosted_at, t.featured_activated_at) DESC NULLS LAST, t.created_at DESC;
      `;
    } else if (cleanOrigin && cleanDest) {
      trips = await sql`
        SELECT
          t.id, t.provider_id, t.provider_id as partner_id, t.origin_city, t.destination_city, t.route_via,
          t.departure_time, t.vehicle_type, t.total_seats, t.available_seats,
          t.per_seat_fare_pkr, t.full_car_fare_pkr, t.booking_mode, t.rating,
          t.pickup_point, t.drop_point, t.schedule_label, t.baggage_allowance,
          COALESCE(t.image_gallery, '{}') as image_gallery,
          t.is_paused, t.status, t.created_at,
          COALESCE(t.moderation_status, 'APPROVED') as moderation_status, t.moderation_note, t.approved_by_name, t.approved_by_role, t.approved_at,
          COALESCE(t.is_featured, false) as is_featured, t.featured_activated_at, t.featured_expires_at,
          t.last_boosted_at, COALESCE(t.weekly_boosts_used, 0) as weekly_boosts_used, t.boost_window_started_at,
          COALESCE(t.is_top_trusted, false) as is_top_trusted, t.top_trusted_pinned_at,
          COALESCE(t.operator_name, u.business_name, u.full_name) as operator_name,
          COALESCE(t.operator_name, u.business_name, u.full_name) as partner_name,
          u.full_name as partner_contact_name, u.business_name,
          CASE WHEN ${isStaff} THEN u.email ELSE NULL END as partner_email,
          COALESCE(t.phone, u.phone) as phone,
          COALESCE(u.phone, t.phone) as partner_phone,
          u.full_name as provider_name, u.phone as provider_phone,
          COALESCE(sub.subscription_status, 'UNSUBSCRIBED') as subscription_status,
          sub.subscription_plan_name,
          sub.subscription_expires_at,
          sub.subscription_amount_pkr,
          sub.subscription_payment_mode,
          COALESCE(sub.partner_featured_quota, 0) as partner_featured_quota,
          COALESCE(sub.partner_verified_badge, false) as partner_verified_badge,
          COALESCE(sub.is_verified_partner, false) as is_verified_partner
        FROM intercity_trips t
        JOIN users u ON u.id = t.provider_id
        LEFT JOIN LATERAL (
          SELECT (
            s.status = 'ACTIVE'
            AND (s.expires_at IS NULL OR s.expires_at > NOW())
            AND (s.featured_entitlement_expires_at IS NULL OR s.featured_entitlement_expires_at > NOW())
            AND GREATEST(COALESCE(s.featured_quota, 0), COALESCE(p.featured_quota, 0)) > 0
            AND (
              COALESCE(s.includes_verified_badge, false) = true
              OR COALESCE(p.includes_verified_badge, false) = true
            )
          ) AS is_verified_partner,
          CASE
            WHEN s.status = 'ACTIVE' AND s.expires_at IS NOT NULL AND s.expires_at <= NOW() THEN 'EXPIRED'
            ELSE s.status::text
          END as subscription_status,
          COALESCE(s.plan_name, p.plan_name) as subscription_plan_name,
          s.expires_at as subscription_expires_at,
          s.amount_paid_pkr as subscription_amount_pkr,
          s.payment_mode as subscription_payment_mode,
          GREATEST(COALESCE(s.featured_quota, 0), COALESCE(p.featured_quota, 0)) as partner_featured_quota,
          (COALESCE(s.includes_verified_badge, false) OR COALESCE(p.includes_verified_badge, false)) as partner_verified_badge
          FROM user_subscriptions s
          LEFT JOIN subscription_plans p ON p.id = s.plan_id
          WHERE s.user_id = t.provider_id
            AND COALESCE(s.purchase_type, 'SUBSCRIPTION') <> 'FEATURED_ADDON'
          ORDER BY (s.status = 'ACTIVE' AND (s.expires_at IS NULL OR s.expires_at > NOW())) DESC, (s.status = 'ACTIVE') DESC, s.expires_at DESC NULLS LAST, s.created_at DESC
          LIMIT 1
        ) sub ON true
        WHERE LOWER(t.origin_city) = LOWER(${cleanOrigin})
          AND LOWER(t.destination_city) = LOWER(${cleanDest})
          AND t.status = 'SCHEDULED'
          AND t.available_seats > 0
          AND (${includePaused} OR (COALESCE(t.is_paused, false) = false AND COALESCE(t.moderation_status, 'APPROVED') = 'APPROVED' AND COALESCE(u.is_blocked, false) = false))
          AND (${!modFilter} OR COALESCE(t.moderation_status, 'APPROVED') = ${modFilter || ''})
        ORDER BY COALESCE(t.is_top_trusted, false) DESC, COALESCE(t.is_featured, false) DESC, COALESCE(t.last_boosted_at, t.featured_activated_at) DESC NULLS LAST, t.created_at DESC;
      `;
    } else if (cleanOrigin) {
      trips = await sql`
        SELECT
          t.id, t.provider_id, t.provider_id as partner_id, t.origin_city, t.destination_city, t.route_via,
          t.departure_time, t.vehicle_type, t.total_seats, t.available_seats,
          t.per_seat_fare_pkr, t.full_car_fare_pkr, t.booking_mode, t.rating,
          t.pickup_point, t.drop_point, t.schedule_label, t.baggage_allowance,
          COALESCE(t.image_gallery, '{}') as image_gallery,
          t.is_paused, t.status, t.created_at,
          COALESCE(t.moderation_status, 'APPROVED') as moderation_status, t.moderation_note, t.approved_by_name, t.approved_by_role, t.approved_at,
          COALESCE(t.is_featured, false) as is_featured, t.featured_activated_at, t.featured_expires_at,
          t.last_boosted_at, COALESCE(t.weekly_boosts_used, 0) as weekly_boosts_used, t.boost_window_started_at,
          COALESCE(t.is_top_trusted, false) as is_top_trusted, t.top_trusted_pinned_at,
          COALESCE(t.operator_name, u.business_name, u.full_name) as operator_name,
          COALESCE(t.operator_name, u.business_name, u.full_name) as partner_name,
          u.full_name as partner_contact_name, u.business_name,
          CASE WHEN ${isStaff} THEN u.email ELSE NULL END as partner_email,
          COALESCE(t.phone, u.phone) as phone,
          COALESCE(u.phone, t.phone) as partner_phone,
          u.full_name as provider_name, u.phone as provider_phone,
          COALESCE(sub.subscription_status, 'UNSUBSCRIBED') as subscription_status,
          sub.subscription_plan_name,
          sub.subscription_expires_at,
          sub.subscription_amount_pkr,
          sub.subscription_payment_mode,
          COALESCE(sub.partner_featured_quota, 0) as partner_featured_quota,
          COALESCE(sub.partner_verified_badge, false) as partner_verified_badge,
          COALESCE(sub.is_verified_partner, false) as is_verified_partner
        FROM intercity_trips t
        JOIN users u ON u.id = t.provider_id
        LEFT JOIN LATERAL (
          SELECT (
            s.status = 'ACTIVE'
            AND (s.expires_at IS NULL OR s.expires_at > NOW())
            AND (s.featured_entitlement_expires_at IS NULL OR s.featured_entitlement_expires_at > NOW())
            AND GREATEST(COALESCE(s.featured_quota, 0), COALESCE(p.featured_quota, 0)) > 0
            AND (
              COALESCE(s.includes_verified_badge, false) = true
              OR COALESCE(p.includes_verified_badge, false) = true
            )
          ) AS is_verified_partner,
          CASE
            WHEN s.status = 'ACTIVE' AND s.expires_at IS NOT NULL AND s.expires_at <= NOW() THEN 'EXPIRED'
            ELSE s.status::text
          END as subscription_status,
          COALESCE(s.plan_name, p.plan_name) as subscription_plan_name,
          s.expires_at as subscription_expires_at,
          s.amount_paid_pkr as subscription_amount_pkr,
          s.payment_mode as subscription_payment_mode,
          GREATEST(COALESCE(s.featured_quota, 0), COALESCE(p.featured_quota, 0)) as partner_featured_quota,
          (COALESCE(s.includes_verified_badge, false) OR COALESCE(p.includes_verified_badge, false)) as partner_verified_badge
          FROM user_subscriptions s
          LEFT JOIN subscription_plans p ON p.id = s.plan_id
          WHERE s.user_id = t.provider_id
            AND COALESCE(s.purchase_type, 'SUBSCRIPTION') <> 'FEATURED_ADDON'
          ORDER BY (s.status = 'ACTIVE' AND (s.expires_at IS NULL OR s.expires_at > NOW())) DESC, (s.status = 'ACTIVE') DESC, s.expires_at DESC NULLS LAST, s.created_at DESC
          LIMIT 1
        ) sub ON true
        WHERE LOWER(t.origin_city) = LOWER(${cleanOrigin})
          AND t.status = 'SCHEDULED'
          AND t.available_seats > 0
          AND (${includePaused} OR (COALESCE(t.is_paused, false) = false AND COALESCE(t.moderation_status, 'APPROVED') = 'APPROVED' AND COALESCE(u.is_blocked, false) = false))
          AND (${!modFilter} OR COALESCE(t.moderation_status, 'APPROVED') = ${modFilter || ''})
        ORDER BY COALESCE(t.is_top_trusted, false) DESC, COALESCE(t.is_featured, false) DESC, COALESCE(t.last_boosted_at, t.featured_activated_at) DESC NULLS LAST, t.created_at DESC;
      `;
    } else {
      trips = await sql`
        SELECT
          t.id, t.provider_id, t.provider_id as partner_id, t.origin_city, t.destination_city, t.route_via,
          t.departure_time, t.vehicle_type, t.total_seats, t.available_seats,
          t.per_seat_fare_pkr, t.full_car_fare_pkr, t.booking_mode, t.rating,
          t.pickup_point, t.drop_point, t.schedule_label, t.baggage_allowance,
          COALESCE(t.image_gallery, '{}') as image_gallery,
          t.is_paused, t.status, t.created_at,
          COALESCE(t.moderation_status, 'APPROVED') as moderation_status, t.moderation_note, t.approved_by_name, t.approved_by_role, t.approved_at,
          COALESCE(t.is_featured, false) as is_featured, t.featured_activated_at, t.featured_expires_at,
          t.last_boosted_at, COALESCE(t.weekly_boosts_used, 0) as weekly_boosts_used, t.boost_window_started_at,
          COALESCE(t.is_top_trusted, false) as is_top_trusted, t.top_trusted_pinned_at,
          COALESCE(t.operator_name, u.business_name, u.full_name) as operator_name,
          COALESCE(t.operator_name, u.business_name, u.full_name) as partner_name,
          u.full_name as partner_contact_name, u.business_name,
          CASE WHEN ${isStaff} THEN u.email ELSE NULL END as partner_email,
          COALESCE(t.phone, u.phone) as phone,
          COALESCE(u.phone, t.phone) as partner_phone,
          u.full_name as provider_name, u.phone as provider_phone,
          COALESCE(sub.subscription_status, 'UNSUBSCRIBED') as subscription_status,
          sub.subscription_plan_name,
          sub.subscription_expires_at,
          sub.subscription_amount_pkr,
          sub.subscription_payment_mode,
          COALESCE(sub.partner_featured_quota, 0) as partner_featured_quota,
          COALESCE(sub.partner_verified_badge, false) as partner_verified_badge,
          COALESCE(sub.is_verified_partner, false) as is_verified_partner
        FROM intercity_trips t
        JOIN users u ON u.id = t.provider_id
        LEFT JOIN LATERAL (
          SELECT (
            s.status = 'ACTIVE'
            AND (s.expires_at IS NULL OR s.expires_at > NOW())
            AND (s.featured_entitlement_expires_at IS NULL OR s.featured_entitlement_expires_at > NOW())
            AND GREATEST(COALESCE(s.featured_quota, 0), COALESCE(p.featured_quota, 0)) > 0
            AND (
              COALESCE(s.includes_verified_badge, false) = true
              OR COALESCE(p.includes_verified_badge, false) = true
            )
          ) AS is_verified_partner,
          CASE
            WHEN s.status = 'ACTIVE' AND s.expires_at IS NOT NULL AND s.expires_at <= NOW() THEN 'EXPIRED'
            ELSE s.status::text
          END as subscription_status,
          COALESCE(s.plan_name, p.plan_name) as subscription_plan_name,
          s.expires_at as subscription_expires_at,
          s.amount_paid_pkr as subscription_amount_pkr,
          s.payment_mode as subscription_payment_mode,
          GREATEST(COALESCE(s.featured_quota, 0), COALESCE(p.featured_quota, 0)) as partner_featured_quota,
          (COALESCE(s.includes_verified_badge, false) OR COALESCE(p.includes_verified_badge, false)) as partner_verified_badge
          FROM user_subscriptions s
          LEFT JOIN subscription_plans p ON p.id = s.plan_id
          WHERE s.user_id = t.provider_id
            AND COALESCE(s.purchase_type, 'SUBSCRIPTION') <> 'FEATURED_ADDON'
          ORDER BY (s.status = 'ACTIVE' AND (s.expires_at IS NULL OR s.expires_at > NOW())) DESC, (s.status = 'ACTIVE') DESC, s.expires_at DESC NULLS LAST, s.created_at DESC
          LIMIT 1
        ) sub ON true
        WHERE (${Boolean(singleId)} OR (t.status = 'SCHEDULED' AND t.available_seats > 0))
          AND (${includePaused} OR (COALESCE(t.is_paused, false) = false AND COALESCE(t.moderation_status, 'APPROVED') = 'APPROVED' AND COALESCE(u.is_blocked, false) = false))
          AND (${!modFilter} OR COALESCE(t.moderation_status, 'APPROVED') = ${modFilter || ''})
          AND (${!singleId} OR t.id = ${singleId || '00000000-0000-0000-0000-000000000000'}::uuid)
        ORDER BY COALESCE(t.is_top_trusted, false) DESC, COALESCE(t.is_featured, false) DESC, COALESCE(t.last_boosted_at, t.featured_activated_at) DESC NULLS LAST, t.created_at DESC
        LIMIT ${singleId ? 1 : 100};
      `;
    }

    const payload = {
      success: true,
      trips,
      count: trips.length,
    };
    if (publicCacheKey) {
      writePublicFeedCache(publicCacheKey, payload);
    }

    return NextResponse.json(payload, { headers: NO_STORE_HEADERS });
  } catch (error) {
    return safeApiError(error, 'Failed to fetch intercity trips.');
  }
}

/**
 * POST /api/intercity - Provider schedules a new intercity route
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
      originCity,
      destinationCity,
      routeVia,
      departureTime,
      vehicleType,
      totalSeats = 4,
      perSeatFarePkr,
      fullCarFarePkr = 0,
      bookingMode = 'BOTH',
      operatorName,
      phone,
      pickupPoint,
      dropPoint,
      scheduleLabel,
      baggageAllowance,
      imageGallery,
    } = body as Record<string, unknown>;

    const galleryCheck = validateAndSanitizeImageGallery(imageGallery, {
      min: 1,
      max: 5,
      label: 'intercity vehicle picture',
    });
    if (!galleryCheck.ok) {
      return jsonError(galleryCheck.error, 400);
    }
    const cleanImages = await externalizeInlineBase64Images(galleryCheck.images, 'safarpk/vehicles');

    const cleanOrigin = sanitizePlainText(originCity, 50);
    const cleanDest = sanitizePlainText(destinationCity, 50);
    const cleanVia = sanitizePlainText(routeVia, 120) || 'Direct Highway / Motorway';
    const parsedDep = parseIsoDate(departureTime) || new Date().toISOString();
    const cleanBookingMode = normalizeIntercityBookingMode(bookingMode || 'BOTH');
    const parsedFullCar = parseNonNegativeNumber(fullCarFarePkr, 2_000_000) ?? 0;
    const parsedFare =
      cleanBookingMode === 'FULL_CAR'
        ? parseNonNegativeNumber(perSeatFarePkr ?? 0, 500_000) ?? Math.max(500, Math.round(parsedFullCar / 4) || 1500)
        : parsePositiveNumber(perSeatFarePkr, 500_000);
    const parsedSeats = parseIntInRange(totalSeats, 1, 60);
    const cleanPickupPoint = pickupPoint ? sanitizePlainText(pickupPoint, 150) : null;
    const cleanDropPoint = dropPoint ? sanitizePlainText(dropPoint, 150) : null;
    const cleanScheduleLabel = scheduleLabel ? sanitizePlainText(scheduleLabel, 120) : null;
    const cleanBaggage = baggageAllowance ? sanitizePlainText(baggageAllowance, 120) : null;

    if (!cleanOrigin || !cleanDest || parsedFare === null) {
      return jsonError('originCity, destinationCity, and positive fare are required.', 400);
    }
    if (parsedSeats === null) {
      return jsonError('totalSeats must be an integer between 1 and 60.', 400);
    }
    if (!cleanBookingMode) {
      return jsonError('Invalid bookingMode. Expected SEATS, FULL_CAR, or BOTH.', 400);
    }

    const sql = getNeonSqlClient();
    await syncFeaturedColumnsAndExpiry(sql, 'intercity_trips');
    const gate = await resolvePartnerSubmitGate(sql, session.id, session.role);
    if (session.role !== 'SUPER_ADMIN' && session.role !== 'AGENT' && gate.hasActiveSub) {
      const cntRows = await sql`
        SELECT COUNT(*)::int AS cnt
        FROM intercity_trips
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

    const rows = await sql`
      INSERT INTO intercity_trips (
        provider_id, origin_city, destination_city, route_via, departure_time,
        vehicle_type, total_seats, available_seats, per_seat_fare_pkr,
        full_car_fare_pkr, booking_mode, operator_name, phone,
        pickup_point, drop_point, schedule_label, baggage_allowance,
        image_gallery,
        rating, is_paused,
        moderation_status, is_featured, featured_activated_at, featured_expires_at,
        status, created_at
      ) VALUES (
        ${session.id}::uuid,
        ${cleanOrigin},
        ${cleanDest},
        ${cleanVia},
        ${new Date(parsedDep).toISOString()}::timestamptz,
        ${sanitizePlainText(vehicleType, 60) || 'Executive Sedan'},
        ${parsedSeats},
        ${parsedSeats},
        ${parsedFare},
        ${parsedFullCar},
        ${cleanBookingMode},
        ${sanitizePlainText(operatorName, 150) || session.name},
        ${sanitizePlainText(phone, 30) || session.phone},
        ${cleanPickupPoint},
        ${cleanDropPoint},
        ${cleanScheduleLabel},
        ${cleanBaggage},
        ${cleanImages},
        4.8,
        ${gate.isPausedOnCreate},
        ${gate.moderationStatus},
        ${isFeaturedNow},
        ${featuredActivatedAt}::timestamptz,
        ${featuredExpiresAt}::timestamptz,
        'SCHEDULED',
        NOW()
      )
      RETURNING *;
    `;

    invalidatePublicFeedCache('intercity:');
    return NextResponse.json(
      {
        success: true,
        trip: rows[0],
        message: 'Intercity trip scheduled successfully.',
      },
      { status: 201, headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    return safeApiError(error, 'Failed to schedule intercity trip.');
  }
}

/**
 * PATCH /api/intercity - Update trip schedule, fares, seats, or pause status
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
      isPaused,
      isFeatured,
      moderationStatus,
      moderationNote,
      status,
      availableSeats,
      perSeatFarePkr,
      fullCarFarePkr,
      bookingMode,
      departureTime,
      routeVia,
      vehicleType,
      originCity,
      destinationCity,
      totalSeats,
      pickupPoint,
      dropPoint,
      scheduleLabel,
      baggageAllowance,
      imageGallery,
    } = body as Record<string, unknown>;

    let nextGallery: string[] | null = null;
    if (imageGallery !== undefined) {
      const gCheck = validateAndSanitizeImageGallery(imageGallery, {
        min: 1,
        max: 5,
        label: 'intercity vehicle picture',
      });
      if (!gCheck.ok) {
        return jsonError(gCheck.error, 400);
      }
      nextGallery = gCheck.images;
    }

    if (!isValidUuid(id)) {
      return jsonError('Valid intercity trip UUID is required.', 400);
    }

    let cleanStatus: string | null = null;
    if (status !== undefined) {
      cleanStatus = parseEnum(status, VALID_TRIP_STATUSES);
      if (!cleanStatus) return jsonError('Invalid trip status.', 400);
    }

    let cleanMode: string | null = null;
    if (bookingMode !== undefined) {
      cleanMode = normalizeIntercityBookingMode(bookingMode);
      if (!cleanMode) return jsonError('Invalid bookingMode.', 400);
    }

    const sql = getNeonSqlClient();
    const isAdmin = session.role === 'SUPER_ADMIN' || session.role === 'AGENT';
    await syncFeaturedColumnsAndExpiry(sql, 'intercity_trips');

    if ((body as Record<string, unknown>).boostAction === true) {
      const bRes = await boostPartnerFeaturedListing(sql, 'intercity_trips', String(id), session.id);
      if (!bRes.ok) return jsonError(bRes.error, bRes.status);
      return NextResponse.json(
        {
          success: true,
          trip: bRes.row,
          weeklyBoostsUsed: bRes.weeklyBoostsUsed,
          weeklyBoostQuota: bRes.weeklyBoostQuota,
          remainingBoosts: bRes.remainingBoosts,
          resetsAt: bRes.resetsAt,
        },
        { headers: NO_STORE_HEADERS }
      );
    }

    if (typeof isFeatured === 'boolean' && !isAdmin) {
      if (isFeatured) {
        const qCheck = await checkPartnerFeaturedQuota(sql, session.id, String(id));
        if (!qCheck.ok) return jsonError(qCheck.error, qCheck.status);
        const featRows = await sql`
          UPDATE intercity_trips
          SET is_featured = true,
              featured_activated_at = COALESCE(featured_activated_at, NOW()),
              featured_expires_at = ${qCheck.featuredExpiresAtIso}::timestamptz
          WHERE id = ${id}::uuid AND provider_id = ${session.id}::uuid
          RETURNING *;
        `;
        if (featRows.length === 0) return jsonError('Intercity trip not found or unauthorized.', 404);
        return NextResponse.json({ success: true, trip: featRows[0] }, { headers: NO_STORE_HEADERS });
      } else {
        const unfeatRows = await sql`
          UPDATE intercity_trips SET is_featured = false
          WHERE id = ${id}::uuid AND provider_id = ${session.id}::uuid
          RETURNING *;
        `;
        if (unfeatRows.length === 0) return jsonError('Intercity trip not found or unauthorized.', 404);
        return NextResponse.json({ success: true, trip: unfeatRows[0] }, { headers: NO_STORE_HEADERS });
      }
    }

    const isPartnerContentEdit =
      !isAdmin &&
      (originCity !== undefined ||
        destinationCity !== undefined ||
        routeVia !== undefined ||
        vehicleType !== undefined ||
        totalSeats !== undefined ||
        perSeatFarePkr !== undefined ||
        fullCarFarePkr !== undefined ||
        bookingMode !== undefined ||
        pickupPoint !== undefined ||
        dropPoint !== undefined ||
        scheduleLabel !== undefined ||
        baggageAllowance !== undefined ||
        imageGallery !== undefined);
    const resubmitRequested = Boolean((body as Record<string, unknown>).resubmitForApproval);

    const resubmit = await resolvePartnerEditModeration(sql, {
      table: 'intercity_trips',
      listingId: String(id),
      userId: session.id,
      userRole: session.role,
      isContentEdit: isPartnerContentEdit,
      resubmitRequested,
      listingTitle:
        originCity || destinationCity
          ? `${sanitizePlainText(originCity, 50) || 'Origin'} → ${sanitizePlainText(destinationCity, 50) || 'Destination'}`
          : 'Intercity Route',
    });
    if (!resubmit.ok) {
      return jsonError(resubmit.error || 'Could not re-submit intercity route.', resubmit.status || 403);
    }

    const adminModStatus =
      isAdmin && typeof moderationStatus === 'string' && ['APPROVED', 'PENDING_APPROVAL', 'REJECTED'].includes(moderationStatus.toUpperCase())
        ? moderationStatus.toUpperCase()
        : null;
    const cleanModStatus = adminModStatus || resubmit.nextModerationStatus;
    const cleanModNote = isAdmin && moderationNote !== undefined ? sanitizePlainText(moderationNote, 500) : null;
    const clearModNote = cleanModStatus === 'APPROVED' || resubmit.clearModerationNote;
    const resolvedPause =
      cleanModStatus === 'APPROVED'
        ? false
        : cleanModStatus === 'REJECTED'
        ? true
        : resubmit.nextPaused !== null
        ? resubmit.nextPaused
        : typeof isPaused === 'boolean'
        ? isPaused
        : null;

    if (adminModStatus === 'APPROVED' || (resolvedPause === false && !resubmit.shouldResubmit)) {
      const ownerSubCheck = await sql`
        SELECT u.role, s.status, s.expires_at
        FROM intercity_trips t
        LEFT JOIN users u ON u.id = t.provider_id
        LEFT JOIN LATERAL (
          SELECT status, expires_at
          FROM user_subscriptions
          WHERE user_id = t.provider_id
            AND COALESCE(purchase_type, 'SUBSCRIPTION') <> 'FEATURED_ADDON'
          ORDER BY (status = 'ACTIVE' AND (expires_at IS NULL OR expires_at > NOW())) DESC, (status = 'ACTIVE') DESC, expires_at DESC NULLS LAST, created_at DESC
          LIMIT 1
        ) s ON true
        WHERE t.id = ${id}::uuid
        LIMIT 1;
      `;
      if (ownerSubCheck.length > 0) {
        const ow = ownerSubCheck[0];
        const isStaffOwner = ow.role === 'SUPER_ADMIN' || ow.role === 'AGENT';
        const hasActiveSub =
          ow.status === 'ACTIVE' && (!ow.expires_at || new Date(ow.expires_at) > new Date());
        if (!isStaffOwner && !hasActiveSub) {
          return jsonError(
            `Cannot publish or unpause intercity route: Partner subscription is ${ow.status || 'UNSUBSCRIBED'} (not ACTIVE). Activate or extend package first.`,
            403
          );
        }
      }
    }

    const updated = await sql`
      UPDATE intercity_trips
      SET
        is_paused = COALESCE(${resolvedPause}, is_paused),
        moderation_status = COALESCE(${cleanModStatus}, moderation_status),
        moderation_note = CASE WHEN ${clearModNote} THEN NULL ELSE COALESCE(${cleanModNote}, moderation_note) END,
        approved_by_name = CASE WHEN ${Boolean(adminModStatus)} THEN ${session.name || session.role} ELSE approved_by_name END,
        approved_by_role = CASE WHEN ${Boolean(adminModStatus)} THEN ${session.role} ELSE approved_by_role END,
        approved_at = CASE WHEN ${Boolean(adminModStatus)} THEN NOW() ELSE approved_at END,
        created_at = CASE WHEN ${resubmit.resetCreatedAt} THEN NOW() ELSE created_at END,
        updated_at = NOW(),
        status = COALESCE(${cleanStatus}, status),
        available_seats = COALESCE(${availableSeats !== undefined ? parseIntInRange(availableSeats, 0, 60) : null}, available_seats),
        per_seat_fare_pkr = COALESCE(${perSeatFarePkr !== undefined ? parsePositiveNumber(perSeatFarePkr, 500_000) : null}, per_seat_fare_pkr),
        full_car_fare_pkr = COALESCE(${fullCarFarePkr !== undefined ? parseNonNegativeNumber(fullCarFarePkr, 2_000_000) : null}, full_car_fare_pkr),
        booking_mode = COALESCE(${cleanMode}, booking_mode),
        departure_time = COALESCE(${departureTime ? parseIsoDate(departureTime) : null}::timestamptz, departure_time),
        route_via = COALESCE(${routeVia ? sanitizePlainText(routeVia, 120) : null}, route_via),
        vehicle_type = COALESCE(${vehicleType ? sanitizePlainText(vehicleType, 60) : null}, vehicle_type),
        origin_city = COALESCE(${originCity ? sanitizePlainText(originCity, 50) : null}, origin_city),
        destination_city = COALESCE(${destinationCity ? sanitizePlainText(destinationCity, 50) : null}, destination_city),
        total_seats = COALESCE(${totalSeats !== undefined ? parseIntInRange(totalSeats, 1, 60) : null}, total_seats),
        pickup_point = COALESCE(${pickupPoint !== undefined ? sanitizePlainText(pickupPoint, 150) : null}, pickup_point),
        drop_point = COALESCE(${dropPoint !== undefined ? sanitizePlainText(dropPoint, 150) : null}, drop_point),
        schedule_label = COALESCE(${scheduleLabel !== undefined ? sanitizePlainText(scheduleLabel, 120) : null}, schedule_label),
        baggage_allowance = COALESCE(${baggageAllowance !== undefined ? sanitizePlainText(baggageAllowance, 120) : null}, baggage_allowance),
        image_gallery = COALESCE(${nextGallery}::text[], image_gallery)
      WHERE id = ${id}::uuid
        AND (${isAdmin} OR provider_id = ${session.id}::uuid)
      RETURNING *;
    `;

    if (updated.length === 0) {
      return jsonError('Intercity trip not found or unauthorized.', 404);
    }

    if (adminModStatus === 'APPROVED' || adminModStatus === 'REJECTED') {
      await notifyPartnerListingModerationDecision(sql, {
        partnerUserId: updated[0].provider_id,
        decision: adminModStatus as 'APPROVED' | 'REJECTED',
        listingTitle: `${updated[0].origin_city || 'Origin'} → ${updated[0].destination_city || 'Destination'}`,
        categoryLabel: 'Intercity Route',
        linkUrl: '/intercity?tab=routes',
        rejectionReason: cleanModNote,
      });
    }

    invalidatePublicFeedCache('intercity:');
    return NextResponse.json({ success: true, trip: updated[0] }, { headers: NO_STORE_HEADERS });
  } catch (error) {
    return safeApiError(error, 'Failed to update intercity trip.');
  }
}

/**
 * DELETE /api/intercity?id=...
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
      return jsonError('Valid intercity trip UUID is required.', 400);
    }

    const sql = getNeonSqlClient();
    const isAdmin = session.role === 'SUPER_ADMIN' || session.role === 'AGENT';
    const del = await sql`
      DELETE FROM intercity_trips
      WHERE id = ${id}::uuid AND (${isAdmin} OR provider_id = ${session.id}::uuid)
      RETURNING id;
    `;

    if (del.length === 0) {
      return jsonError('Intercity trip not found or unauthorized.', 404);
    }

    invalidatePublicFeedCache('intercity:');
    return NextResponse.json({ success: true, deletedId: id }, { headers: NO_STORE_HEADERS });
  } catch (error) {
    return safeApiError(error, 'Failed to delete intercity trip.');
  }
}
