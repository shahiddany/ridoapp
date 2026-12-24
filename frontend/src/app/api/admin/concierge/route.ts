import { NextRequest, NextResponse } from 'next/server';
import { getNeonSqlClient } from '@/lib/db';
import {
  syncFeaturedColumnsAndExpiry,
  validateAndSanitizeImageGallery,
  reactivateApprovedPartnerListingsOnRenewal,
} from '@/lib/featuredHelper';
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
  sanitizeSafeUrl,
  parseNonNegativeNumber,
  parsePositiveNumber,
  parseIntInRange,
} from '@/lib/apiSecurity';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export type PartnerServiceCategory =
  | 'CAR_RENTAL'
  | 'DRIVER'
  | 'CITY_TO_CITY'
  | 'PICK_AND_DROP'
  | 'SHIFTING';

function inferPartnerCategory(role: string, subtype?: string | null): PartnerServiceCategory {
  if (role === 'DRIVER') return 'DRIVER';
  if (role === 'PROVIDER') {
    if (subtype === 'CITY_TO_CITY') return 'CITY_TO_CITY';
    if (subtype === 'COMMERCIAL_CARGO') return 'SHIFTING';
    return 'PICK_AND_DROP';
  }
  return 'CAR_RENTAL';
}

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
 * GET /api/admin/concierge
 * - ?partnerId=<uuid> -> returns partner profile, active subscription, category plans, and all partner listings across all 5 tables.
 * - ?mode=all_listings -> returns unified live & paused listings across all 5 tables for Admin/Agent Listings & Featured desks.
 */
export async function GET(req: NextRequest) {
  const auth = await requireRoles(req, ['SUPER_ADMIN', 'AGENT']);
  if (auth.error) return auth.error;
  const { session } = auth;

  try {
    const sql = getNeonSqlClient();
    const canView = await hasStaffPermission(sql, session, [
      'customer.view',
      'listing.view',
      'payment.view',
      'platform.featured',
    ]);
    if (!canView) {
      return jsonError('Forbidden: Staff account lacks concierge view permissions.', 403);
    }

    await Promise.all([
      syncFeaturedColumnsAndExpiry(sql, 'vehicle_listings'),
      syncFeaturedColumnsAndExpiry(sql, 'chauffeur_profiles'),
      syncFeaturedColumnsAndExpiry(sql, 'intercity_trips'),
      syncFeaturedColumnsAndExpiry(sql, 'shuttle_routes'),
      syncFeaturedColumnsAndExpiry(sql, 'mover_listings'),
    ]);

    const { searchParams } = new URL(req.url);
    const mode = searchParams.get('mode');
    const partnerId = searchParams.get('partnerId');

    if (mode === 'all_listings') {
      const [cars, drivers, intercity, shuttles, movers] = await Promise.all([
        sql`
          SELECT
            v.id, v.owner_id AS partner_id, 'CAR_RENTAL' AS service_category,
            v.title, v.city, v.category AS sub_type, v.daily_rate_pkr AS rate_pkr,
            'day' AS rate_unit, COALESCE(v.is_paused, false) AS is_paused,
            COALESCE(v.moderation_status, v.approval_status, 'APPROVED') AS moderation_status,
            v.moderation_note, v.pause_reason, v.registration_number, v.seats, v.color,
            v.description, v.youtube_url, v.with_driver, v.with_driver_rate_pkr,
            COALESCE(v.is_featured, false) AS is_featured, v.featured_expires_at,
            v.last_boosted_at, COALESCE(v.is_top_trusted, false) AS is_top_trusted,
            v.image_gallery, v.brand, v.model, v.model_year, v.transmission, v.fuel_type,
            v.service_scope, v.pickup_address, v.weekly_rate_pkr, v.monthly_rate_pkr,
            v.approved_by_name, v.approved_by_role, v.approved_at, v.created_at,
            COALESCE(u.business_name, u.full_name, 'Partner') AS partner_name,
            u.full_name AS partner_contact_name, u.email AS partner_email,
            u.phone AS partner_phone, u.role AS partner_role, u.provider_subtype, u.city AS partner_city,
            sub.status AS subscription_status, sub.plan_name AS subscription_plan_name,
            sub.expires_at AS subscription_expires_at, sub.max_quota AS subscription_quota,
            sub.amount_paid_pkr AS subscription_amount_pkr, sub.payment_mode AS subscription_payment_mode,
            sub.featured_quota AS partner_featured_quota, sub.includes_verified_badge AS partner_verified_badge
          FROM vehicle_listings v
          LEFT JOIN users u ON u.id = v.owner_id
          LEFT JOIN LATERAL (
            SELECT
              CASE
                WHEN s.status = 'ACTIVE' AND s.expires_at IS NOT NULL AND s.expires_at <= NOW() THEN 'EXPIRED'
                ELSE s.status::text
              END AS status,
              COALESCE(s.plan_name, p.plan_name) AS plan_name, s.expires_at,
              GREATEST(COALESCE(s.max_quota, 0), COALESCE(p.max_listings_quota, 0)) AS max_quota,
              s.amount_paid_pkr, s.payment_mode,
              GREATEST(COALESCE(s.featured_quota, 0), COALESCE(p.featured_quota, 0)) AS featured_quota,
              (COALESCE(s.includes_verified_badge, false) OR COALESCE(p.includes_verified_badge, false)) AS includes_verified_badge
            FROM user_subscriptions s
            LEFT JOIN subscription_plans p ON p.id = s.plan_id
            WHERE s.user_id = v.owner_id
              AND COALESCE(s.purchase_type, 'SUBSCRIPTION') <> 'FEATURED_ADDON'
            ORDER BY (s.status = 'ACTIVE' AND (s.expires_at IS NULL OR s.expires_at > NOW())) DESC, (s.status = 'ACTIVE') DESC, s.expires_at DESC NULLS LAST, s.created_at DESC
            LIMIT 1
          ) sub ON true
          WHERE u.deleted_at IS NULL
          ORDER BY COALESCE(v.is_top_trusted, false) DESC, COALESCE(v.is_featured, false) DESC, v.created_at DESC
          LIMIT 400;
        `,
        sql`
          SELECT
            c.id, c.user_id AS partner_id, 'DRIVER' AS service_category,
            COALESCE(c.full_name, u.full_name, 'Captain Profile') AS title,
            c.city, COALESCE(c.duty_status, 'AVAILABLE') AS sub_type,
            c.daily_12h_rate_pkr AS rate_pkr, '12h day' AS rate_unit,
            COALESCE(c.is_paused, false) AS is_paused,
            COALESCE(c.moderation_status, 'APPROVED') AS moderation_status,
            c.moderation_note,
            COALESCE(c.is_featured, false) AS is_featured, c.featured_expires_at,
            c.last_boosted_at, COALESCE(c.is_top_trusted, false) AS is_top_trusted,
            c.experience_years, c.hourly_rate_pkr, c.outstation_daily_rate_pkr, c.monthly_rate_pkr,
            c.languages, c.vehicle_expertise, c.license_category, c.bio,
            COALESCE(c.image_gallery, '{}') AS image_gallery,
            c.approved_by_name, c.approved_by_role, c.approved_at, c.created_at,
            COALESCE(u.business_name, u.full_name, c.full_name, 'Captain') AS partner_name,
            u.full_name AS partner_contact_name, u.email AS partner_email,
            COALESCE(u.phone, c.phone) AS partner_phone, u.role AS partner_role, u.provider_subtype, u.city AS partner_city,
            sub.status AS subscription_status, sub.plan_name AS subscription_plan_name,
            sub.expires_at AS subscription_expires_at, sub.max_quota AS subscription_quota,
            sub.amount_paid_pkr AS subscription_amount_pkr, sub.payment_mode AS subscription_payment_mode,
            sub.featured_quota AS partner_featured_quota, sub.includes_verified_badge AS partner_verified_badge
          FROM chauffeur_profiles c
          LEFT JOIN users u ON u.id = c.user_id
          LEFT JOIN LATERAL (
            SELECT
              CASE
                WHEN s.status = 'ACTIVE' AND s.expires_at IS NOT NULL AND s.expires_at <= NOW() THEN 'EXPIRED'
                ELSE s.status::text
              END AS status,
              COALESCE(s.plan_name, p.plan_name) AS plan_name, s.expires_at,
              GREATEST(COALESCE(s.max_quota, 0), COALESCE(p.max_listings_quota, 0)) AS max_quota,
              s.amount_paid_pkr, s.payment_mode,
              GREATEST(COALESCE(s.featured_quota, 0), COALESCE(p.featured_quota, 0)) AS featured_quota,
              (COALESCE(s.includes_verified_badge, false) OR COALESCE(p.includes_verified_badge, false)) AS includes_verified_badge
            FROM user_subscriptions s
            LEFT JOIN subscription_plans p ON p.id = s.plan_id
            WHERE s.user_id = c.user_id
              AND COALESCE(s.purchase_type, 'SUBSCRIPTION') <> 'FEATURED_ADDON'
            ORDER BY (s.status = 'ACTIVE' AND (s.expires_at IS NULL OR s.expires_at > NOW())) DESC, (s.status = 'ACTIVE') DESC, s.expires_at DESC NULLS LAST, s.created_at DESC
            LIMIT 1
          ) sub ON true
          WHERE u.deleted_at IS NULL
          ORDER BY COALESCE(c.is_top_trusted, false) DESC, COALESCE(c.is_featured, false) DESC, c.created_at DESC
          LIMIT 300;
        `,
        sql`
          SELECT
            t.id, t.provider_id AS partner_id, 'CITY_TO_CITY' AS service_category,
            (t.origin_city || ' → ' || t.destination_city) AS title,
            t.origin_city AS city, COALESCE(t.vehicle_type, 'Sedan') AS sub_type,
            t.per_seat_fare_pkr AS rate_pkr, 'seat' AS rate_unit,
            COALESCE(t.is_paused, false) AS is_paused,
            COALESCE(t.moderation_status, 'APPROVED') AS moderation_status,
            t.moderation_note,
            COALESCE(t.is_featured, false) AS is_featured, t.featured_expires_at,
            t.last_boosted_at, COALESCE(t.is_top_trusted, false) AS is_top_trusted,
            t.origin_city, t.destination_city, t.route_via, t.full_car_fare_pkr,
            t.booking_mode, t.total_seats, t.available_seats, t.pickup_point, t.drop_point, t.schedule_label,
            COALESCE(t.image_gallery, '{}') AS image_gallery,
            t.approved_by_name, t.approved_by_role, t.approved_at, t.created_at,
            COALESCE(t.operator_name, u.business_name, u.full_name, 'Intercity Operator') AS partner_name,
            u.full_name AS partner_contact_name, u.email AS partner_email,
            COALESCE(u.phone, t.phone) AS partner_phone, u.role AS partner_role, u.provider_subtype, u.city AS partner_city,
            sub.status AS subscription_status, sub.plan_name AS subscription_plan_name,
            sub.expires_at AS subscription_expires_at, sub.max_quota AS subscription_quota,
            sub.amount_paid_pkr AS subscription_amount_pkr, sub.payment_mode AS subscription_payment_mode,
            sub.featured_quota AS partner_featured_quota, sub.includes_verified_badge AS partner_verified_badge
          FROM intercity_trips t
          LEFT JOIN users u ON u.id = t.provider_id
          LEFT JOIN LATERAL (
            SELECT
              CASE
                WHEN s.status = 'ACTIVE' AND s.expires_at IS NOT NULL AND s.expires_at <= NOW() THEN 'EXPIRED'
                ELSE s.status::text
              END AS status,
              COALESCE(s.plan_name, p.plan_name) AS plan_name, s.expires_at,
              GREATEST(COALESCE(s.max_quota, 0), COALESCE(p.max_listings_quota, 0)) AS max_quota,
              s.amount_paid_pkr, s.payment_mode,
              GREATEST(COALESCE(s.featured_quota, 0), COALESCE(p.featured_quota, 0)) AS featured_quota,
              (COALESCE(s.includes_verified_badge, false) OR COALESCE(p.includes_verified_badge, false)) AS includes_verified_badge
            FROM user_subscriptions s
            LEFT JOIN subscription_plans p ON p.id = s.plan_id
            WHERE s.user_id = t.provider_id
              AND COALESCE(s.purchase_type, 'SUBSCRIPTION') <> 'FEATURED_ADDON'
            ORDER BY (s.status = 'ACTIVE' AND (s.expires_at IS NULL OR s.expires_at > NOW())) DESC, (s.status = 'ACTIVE') DESC, s.expires_at DESC NULLS LAST, s.created_at DESC
            LIMIT 1
          ) sub ON true
          WHERE u.deleted_at IS NULL
          ORDER BY COALESCE(t.is_top_trusted, false) DESC, COALESCE(t.is_featured, false) DESC, t.created_at DESC
          LIMIT 300;
        `,
        sql`
          SELECT
            s.id, s.provider_id AS partner_id, 'PICK_AND_DROP' AS service_category,
            s.route_name AS title, s.city, COALESCE(s.vehicle_model, 'Hiace Van') AS sub_type,
            s.monthly_fare_pkr AS rate_pkr, 'month' AS rate_unit,
            (NOT COALESCE(s.is_active, true)) AS is_paused,
            COALESCE(s.moderation_status, 'APPROVED') AS moderation_status,
            s.moderation_note,
            COALESCE(s.is_featured, false) AS is_featured, s.featured_expires_at,
            s.last_boosted_at, COALESCE(s.is_top_trusted, false) AS is_top_trusted,
            s.pickup_stops, s.dropoff_stops, s.total_seats, s.available_seats,
            s.morning_time_label, s.evening_time_label, s.operating_days, s.daily_fare_pkr, s.category,
            COALESCE(s.image_gallery, '{}') AS image_gallery,
            s.approved_by_name, s.approved_by_role, s.approved_at, s.created_at,
            COALESCE(s.operator_name, u.business_name, u.full_name, 'Shuttle Partner') AS partner_name,
            u.full_name AS partner_contact_name, u.email AS partner_email,
            COALESCE(u.phone, s.phone) AS partner_phone, u.role AS partner_role, u.provider_subtype, u.city AS partner_city,
            sub.status AS subscription_status, sub.plan_name AS subscription_plan_name,
            sub.expires_at AS subscription_expires_at, sub.max_quota AS subscription_quota,
            sub.amount_paid_pkr AS subscription_amount_pkr, sub.payment_mode AS subscription_payment_mode,
            sub.featured_quota AS partner_featured_quota, sub.includes_verified_badge AS partner_verified_badge
          FROM shuttle_routes s
          LEFT JOIN users u ON u.id = s.provider_id
          LEFT JOIN LATERAL (
            SELECT
              CASE
                WHEN us.status = 'ACTIVE' AND us.expires_at IS NOT NULL AND us.expires_at <= NOW() THEN 'EXPIRED'
                ELSE us.status::text
              END AS status,
              COALESCE(us.plan_name, p.plan_name) AS plan_name, us.expires_at,
              GREATEST(COALESCE(us.max_quota, 0), COALESCE(p.max_listings_quota, 0)) AS max_quota,
              us.amount_paid_pkr, us.payment_mode,
              GREATEST(COALESCE(us.featured_quota, 0), COALESCE(p.featured_quota, 0)) AS featured_quota,
              (COALESCE(us.includes_verified_badge, false) OR COALESCE(p.includes_verified_badge, false)) AS includes_verified_badge
            FROM user_subscriptions us
            LEFT JOIN subscription_plans p ON p.id = us.plan_id
            WHERE us.user_id = s.provider_id
              AND COALESCE(us.purchase_type, 'SUBSCRIPTION') <> 'FEATURED_ADDON'
            ORDER BY (us.status = 'ACTIVE' AND (us.expires_at IS NULL OR us.expires_at > NOW())) DESC, (us.status = 'ACTIVE') DESC, us.expires_at DESC NULLS LAST, us.created_at DESC
            LIMIT 1
          ) sub ON true
          WHERE u.deleted_at IS NULL
          ORDER BY COALESCE(s.is_top_trusted, false) DESC, COALESCE(s.is_featured, false) DESC, s.created_at DESC
          LIMIT 300;
        `,
        sql`
          SELECT
            m.id, m.provider_id AS partner_id, 'SHIFTING' AS service_category,
            m.company_name AS title, m.city, COALESCE(m.vehicle_size_tier, m.truck_type, 'Shehzore') AS sub_type,
            m.base_rate_pkr AS rate_pkr, 'base trip' AS rate_unit,
            COALESCE(m.is_paused, false) AS is_paused,
            COALESCE(m.moderation_status, 'APPROVED') AS moderation_status,
            m.moderation_note,
            COALESCE(m.is_featured, false) AS is_featured, m.featured_expires_at,
            m.last_boosted_at, COALESCE(m.is_top_trusted, false) AS is_top_trusted,
            m.per_km_rate_pkr, m.per_helper_rate_pkr, m.max_helpers, m.trucks, m.service_scope,
            COALESCE(m.image_gallery, '{}') AS image_gallery,
            m.approved_by_name, m.approved_by_role, m.approved_at, m.created_at,
            COALESCE(u.business_name, u.full_name, m.company_name) AS partner_name,
            u.full_name AS partner_contact_name, u.email AS partner_email,
            COALESCE(u.phone, m.phone) AS partner_phone, u.role AS partner_role, u.provider_subtype, u.city AS partner_city,
            sub.status AS subscription_status, sub.plan_name AS subscription_plan_name,
            sub.expires_at AS subscription_expires_at, sub.max_quota AS subscription_quota,
            sub.amount_paid_pkr AS subscription_amount_pkr, sub.payment_mode AS subscription_payment_mode,
            sub.featured_quota AS partner_featured_quota, sub.includes_verified_badge AS partner_verified_badge
          FROM mover_listings m
          LEFT JOIN users u ON u.id = m.provider_id
          LEFT JOIN LATERAL (
            SELECT
              CASE
                WHEN s.status = 'ACTIVE' AND s.expires_at IS NOT NULL AND s.expires_at <= NOW() THEN 'EXPIRED'
                ELSE s.status::text
              END AS status,
              COALESCE(s.plan_name, p.plan_name) AS plan_name, s.expires_at,
              GREATEST(COALESCE(s.max_quota, 0), COALESCE(p.max_listings_quota, 0)) AS max_quota,
              s.amount_paid_pkr, s.payment_mode,
              GREATEST(COALESCE(s.featured_quota, 0), COALESCE(p.featured_quota, 0)) AS featured_quota,
              (COALESCE(s.includes_verified_badge, false) OR COALESCE(p.includes_verified_badge, false)) AS includes_verified_badge
            FROM user_subscriptions s
            LEFT JOIN subscription_plans p ON p.id = s.plan_id
            WHERE s.user_id = m.provider_id
              AND COALESCE(s.purchase_type, 'SUBSCRIPTION') <> 'FEATURED_ADDON'
            ORDER BY (s.status = 'ACTIVE' AND (s.expires_at IS NULL OR s.expires_at > NOW())) DESC, (s.status = 'ACTIVE') DESC, s.expires_at DESC NULLS LAST, s.created_at DESC
            LIMIT 1
          ) sub ON true
          WHERE u.deleted_at IS NULL
          ORDER BY COALESCE(m.is_top_trusted, false) DESC, COALESCE(m.is_featured, false) DESC, m.created_at DESC
          LIMIT 300;
        `,
      ]);

      const combined = [...cars, ...drivers, ...intercity, ...shuttles, ...movers];
      return NextResponse.json(
        {
          success: true,
          listings: combined,
          counts: {
            total: combined.length,
            CAR_RENTAL: cars.length,
            DRIVER: drivers.length,
            CITY_TO_CITY: intercity.length,
            PICK_AND_DROP: shuttles.length,
            SHIFTING: movers.length,
            featured: combined.filter((x: any) => x.is_featured).length,
            topTrusted: combined.filter((x: any) => x.is_top_trusted).length,
          },
        },
        { headers: NO_STORE_HEADERS }
      );
    }

    if (!isValidUuid(partnerId)) {
      return jsonError('Valid partnerId UUID is required.', 400);
    }

    const userRows = await sql`
      SELECT
        id, phone, email, full_name, business_name, role, provider_subtype, city,
        kyc_status, is_blocked, is_deactivated, assigned_agent_id, assigned_agent_name,
        COALESCE(listing_approval_mode, 'GLOBAL') AS listing_approval_mode, created_at
      FROM users
      WHERE id = ${partnerId}::uuid AND deleted_at IS NULL
      LIMIT 1;
    `;
    if (userRows.length === 0) {
      return jsonError('Partner account not found.', 404);
    }
    const partner = userRows[0];
    const partnerCategory = inferPartnerCategory(partner.role, partner.provider_subtype);

    const [subRows, plansRows, cars, drivers, intercity, shuttles, movers] = await Promise.all([
      sql`
        SELECT
          s.*,
          CASE
            WHEN s.status = 'ACTIVE' AND s.expires_at IS NOT NULL AND s.expires_at <= NOW() THEN 'EXPIRED'
            ELSE s.status::text
          END AS effective_status,
          COALESCE(s.plan_name, p.plan_name) AS effective_plan_name,
          GREATEST(COALESCE(s.max_quota, 0), COALESCE(p.max_listings_quota, 0)) AS effective_max_quota,
          GREATEST(COALESCE(s.featured_quota, 0), COALESCE(p.featured_quota, 0)) AS effective_featured_quota,
          GREATEST(COALESCE(s.weekly_boost_quota, 0), COALESCE(p.weekly_boost_quota, 0)) AS effective_weekly_boost_quota,
          (
            s.status = 'ACTIVE'
            AND (s.expires_at IS NULL OR s.expires_at > NOW())
            AND (s.featured_entitlement_expires_at IS NULL OR s.featured_entitlement_expires_at > NOW())
            AND GREATEST(COALESCE(s.featured_quota, 0), COALESCE(p.featured_quota, 0)) > 0
            AND (COALESCE(s.includes_verified_badge, false) OR COALESCE(p.includes_verified_badge, false))
          ) AS effective_verified_badge
        FROM user_subscriptions s
        LEFT JOIN subscription_plans p ON p.id = s.plan_id
        WHERE s.user_id = ${partnerId}::uuid
          AND COALESCE(s.purchase_type, 'SUBSCRIPTION') <> 'FEATURED_ADDON'
        ORDER BY (s.status = 'ACTIVE' AND (s.expires_at IS NULL OR s.expires_at > NOW())) DESC, (s.status = 'ACTIVE') DESC, s.expires_at DESC NULLS LAST, s.created_at DESC
        LIMIT 1;
      `,
      sql`
        SELECT *
        FROM subscription_plans
        WHERE COALESCE(is_active, true) = true
        ORDER BY display_order ASC NULLS LAST, price_pkr ASC;
      `,
      sql`
        SELECT id, title, city, category AS sub_type, daily_rate_pkr AS rate_pkr, 'day' AS rate_unit,
               COALESCE(is_paused, false) AS is_paused,
               COALESCE(moderation_status, approval_status, 'APPROVED') AS moderation_status,
               COALESCE(is_featured, false) AS is_featured, featured_expires_at,
               COALESCE(is_top_trusted, false) AS is_top_trusted,
               brand, model, model_year, transmission, fuel_type, service_scope, pickup_address,
               weekly_rate_pkr, monthly_rate_pkr, image_gallery, created_at
        FROM vehicle_listings WHERE owner_id = ${partnerId}::uuid ORDER BY created_at DESC;
      `,
      sql`
        SELECT id, COALESCE(full_name, 'Captain Profile') AS title, city, COALESCE(duty_status, 'AVAILABLE') AS sub_type,
               daily_12h_rate_pkr AS rate_pkr, '12h day' AS rate_unit,
               COALESCE(is_paused, false) AS is_paused,
               COALESCE(moderation_status, 'APPROVED') AS moderation_status,
               COALESCE(is_featured, false) AS is_featured, featured_expires_at,
               COALESCE(is_top_trusted, false) AS is_top_trusted,
               experience_years, hourly_rate_pkr, outstation_daily_rate_pkr, monthly_rate_pkr,
               languages, vehicle_expertise, license_category, bio, COALESCE(image_gallery, '{}') AS image_gallery, created_at
        FROM chauffeur_profiles WHERE user_id = ${partnerId}::uuid ORDER BY created_at DESC;
      `,
      sql`
        SELECT id, (origin_city || ' → ' || destination_city) AS title, origin_city AS city,
               COALESCE(vehicle_type, 'Sedan') AS sub_type, per_seat_fare_pkr AS rate_pkr, 'seat' AS rate_unit,
               COALESCE(is_paused, false) AS is_paused,
               COALESCE(moderation_status, 'APPROVED') AS moderation_status,
               COALESCE(is_featured, false) AS is_featured, featured_expires_at,
               COALESCE(is_top_trusted, false) AS is_top_trusted,
               origin_city, destination_city, route_via, full_car_fare_pkr, booking_mode,
               total_seats, available_seats, pickup_point, drop_point, schedule_label, COALESCE(image_gallery, '{}') AS image_gallery, created_at
        FROM intercity_trips WHERE provider_id = ${partnerId}::uuid ORDER BY created_at DESC;
      `,
      sql`
        SELECT id, route_name AS title, city, COALESCE(vehicle_model, 'Hiace Van') AS sub_type,
               monthly_fare_pkr AS rate_pkr, 'month' AS rate_unit,
               (NOT COALESCE(is_active, true)) AS is_paused,
               COALESCE(moderation_status, 'APPROVED') AS moderation_status,
               COALESCE(is_featured, false) AS is_featured, featured_expires_at,
               COALESCE(is_top_trusted, false) AS is_top_trusted,
               pickup_stops, dropoff_stops, total_seats, available_seats,
               morning_time_label, evening_time_label, operating_days, daily_fare_pkr, category, COALESCE(image_gallery, '{}') AS image_gallery, created_at
        FROM shuttle_routes WHERE provider_id = ${partnerId}::uuid ORDER BY created_at DESC;
      `,
      sql`
        SELECT id, company_name AS title, city, COALESCE(vehicle_size_tier, truck_type, 'Shehzore') AS sub_type,
               base_rate_pkr AS rate_pkr, 'base trip' AS rate_unit,
               COALESCE(is_paused, false) AS is_paused,
               COALESCE(moderation_status, 'APPROVED') AS moderation_status,
               COALESCE(is_featured, false) AS is_featured, featured_expires_at,
               COALESCE(is_top_trusted, false) AS is_top_trusted,
               per_km_rate_pkr, per_helper_rate_pkr, max_helpers, trucks, service_scope, COALESCE(image_gallery, '{}') AS image_gallery, created_at
        FROM mover_listings WHERE provider_id = ${partnerId}::uuid ORDER BY created_at DESC;
      `,
    ]);

    const partnerListings = [
      ...cars.map((r: any) => ({ ...r, service_category: 'CAR_RENTAL' })),
      ...drivers.map((r: any) => ({ ...r, service_category: 'DRIVER' })),
      ...intercity.map((r: any) => ({ ...r, service_category: 'CITY_TO_CITY' })),
      ...shuttles.map((r: any) => ({ ...r, service_category: 'PICK_AND_DROP' })),
      ...movers.map((r: any) => ({ ...r, service_category: 'SHIFTING' })),
    ];

    const matchingPlans = plansRows.filter((pl: any) => {
      const tr = String(pl.target_role || 'CAR_RENTAL').toUpperCase();
      if (partnerCategory === 'CAR_RENTAL') return tr === 'CAR_RENTAL' || tr === 'LISTER' || tr === 'ALL';
      if (partnerCategory === 'DRIVER') return tr === 'DRIVER' || tr === 'ALL';
      if (partnerCategory === 'CITY_TO_CITY') return tr === 'CITY_TO_CITY' || tr === 'ALL';
      if (partnerCategory === 'PICK_AND_DROP') return tr === 'PICK_AND_DROP' || tr === 'PICK_DROP' || tr === 'PROVIDER' || tr === 'ALL';
      if (partnerCategory === 'SHIFTING') return tr === 'SHIFTING' || tr === 'MOVERS' || tr === 'COMMERCIAL_CARGO' || tr === 'PROVIDER' || tr === 'ALL';
      return true;
    });

    return NextResponse.json(
      {
        success: true,
        partner: { ...partner, partner_category: partnerCategory },
        activeSubscription: subRows[0] || null,
        availablePlans: matchingPlans.length > 0 ? matchingPlans : plansRows,
        allPlans: plansRows,
        listings: partnerListings,
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    return safeApiError(error, 'Failed to load partner concierge data.');
  }
}

/**
 * POST /api/admin/concierge
 * White-glove actions performed by Super Admin or permitted Staff Agent on behalf of any partner:
 * - action: 'ASSIGN_PACKAGE'
 * - action: 'GRANT_FEATURED_VERIFIED'
 * - action: 'SAVE_LISTING' (create or edit listing across any of the 5 partner service tables)
 * - action: 'LISTING_STATUS' (approve, pause/resume, feature/unfeature, boost, delete)
 */
export async function POST(req: NextRequest) {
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

    const action = String(body.action || '').trim().toUpperCase();
    const partnerId = body.partnerId ? String(body.partnerId).trim() : '';
    const sql = getNeonSqlClient();

    await Promise.all([
      syncFeaturedColumnsAndExpiry(sql, 'vehicle_listings'),
      syncFeaturedColumnsAndExpiry(sql, 'chauffeur_profiles'),
      syncFeaturedColumnsAndExpiry(sql, 'intercity_trips'),
      syncFeaturedColumnsAndExpiry(sql, 'shuttle_routes'),
      syncFeaturedColumnsAndExpiry(sql, 'mover_listings'),
    ]);

    // -------------------------------------------------------------------------
    // ACTION 1: ASSIGN_PACKAGE (Select package, record payment or waiver, activate/stack)
    // -------------------------------------------------------------------------
    if (action === 'ASSIGN_PACKAGE') {
      if (!isValidUuid(partnerId)) return jsonError('Valid partnerId UUID is required.', 400);
      const allowed = await hasStaffPermission(sql, session, [
        'payment.approve',
        'subscription.approve',
        'billing.manage',
      ]);
      if (!allowed) {
        return jsonError('Forbidden: Your staff account does not have permission to activate partner packages.', 403);
      }

      const partnerRows = await sql`
        SELECT id, full_name, business_name, role, provider_subtype
        FROM users WHERE id = ${partnerId}::uuid AND deleted_at IS NULL LIMIT 1;
      `;
      if (partnerRows.length === 0) return jsonError('Partner not found.', 404);
      if (partnerRows[0].role === 'CUSTOMER') {
        return jsonError('Customers do not require partner subscriptions.', 400);
      }

      const planId = isValidUuid(body.planId) ? String(body.planId) : null;
      let planRow: any = null;
      if (planId) {
        const pRows = await sql`SELECT * FROM subscription_plans WHERE id = ${planId}::uuid LIMIT 1;`;
        planRow = pRows[0] || null;
      }

      const isFreeWaiver = Boolean(body.isFreeWaiver);
      if (isFreeWaiver && session.role !== 'SUPER_ADMIN') {
        return jsonError('Only Super Admin can issue 100% complimentary free waivers. Agents must record verified payment.', 403);
      }

      const durationDays =
        parseIntInRange(body.durationDays ?? planRow?.duration_days ?? 30, 1, 1825) ?? 30;
      const maxQuota =
        parseIntInRange(body.maxQuota ?? planRow?.max_listings_quota ?? 10, 1, 5000) ?? 10;
      const amountPaidPkr = isFreeWaiver
        ? 0
        : parseNonNegativeNumber(body.amountPaidPkr ?? planRow?.price_pkr ?? 0, 50_000_000) ?? 0;
      const paymentMode = isFreeWaiver
        ? '100% Promotional Waiver'
        : sanitizePlainText(body.paymentMode, 80) || 'Company Bank / Direct Transfer';
      const rawRef = sanitizePlainText(body.paymentReference, 120).toUpperCase();

      if (!isFreeWaiver && amountPaidPkr > 0 && rawRef.length < 4) {
        return jsonError(
          'Transaction ID / Receipt Reference (min 4 characters) is mandatory when recording a paid subscription.',
          400
        );
      }

      const finalRef = isFreeWaiver
        ? rawRef || `WAIVER-${Date.now().toString().slice(-6)}`
        : rawRef || `FREE-${Date.now().toString().slice(-6)}`;

      // Duplicate Transaction ID fraud check on paid entries
      if (!isFreeWaiver && amountPaidPkr > 0) {
        const dupSub = await sql`
          SELECT s.id, u.full_name, u.business_name
          FROM user_subscriptions s
          LEFT JOIN users u ON u.id = s.user_id
          WHERE UPPER(TRIM(COALESCE(s.payment_reference, ''))) = ${finalRef}
            AND s.status IN ('ACTIVE', 'PENDING_APPROVAL')
          LIMIT 1;
        `;
        if (dupSub.length > 0) {
          const holder = dupSub[0].business_name || dupSub[0].full_name || 'another account';
          return jsonError(
            `Duplicate Transaction ID detected! Reference "${finalRef}" is already recorded on ${holder}.`,
            409
          );
        }
      }

      const planName =
        sanitizePlainText(body.planName, 150) ||
        planRow?.plan_name ||
        'GoRido Partner Subscription Pass';

      const planFeaturedQuota = Math.max(
        0,
        Number(body.featuredQuota ?? planRow?.featured_quota ?? 0) || 0
      );
      const planFeaturedDays = Math.max(
        1,
        Number(body.featuredDurationDays ?? planRow?.featured_duration_days ?? durationDays) || durationDays
      );
      const planWeeklyBoosts =
        planFeaturedQuota > 0
          ? Math.max(1, Number(body.weeklyBoostQuota ?? planRow?.weekly_boost_quota ?? 3) || 3)
          : 0;
      const planVerified =
        planFeaturedQuota > 0
          ? Boolean(body.includesVerifiedBadge ?? planRow?.includes_verified_badge ?? true)
          : false;

      // Stack onto existing active base subscription expiry if still valid
      const existingActive = await sql`
        SELECT id, expires_at, featured_quota, featured_entitlement_expires_at
        FROM user_subscriptions
        WHERE user_id = ${partnerId}::uuid
          AND COALESCE(purchase_type, 'SUBSCRIPTION') <> 'FEATURED_ADDON'
          AND status = 'ACTIVE'
          AND expires_at > NOW()
        ORDER BY expires_at DESC LIMIT 1;
      `;

      const baseStartMs =
        existingActive.length > 0 && existingActive[0].expires_at
          ? Math.max(Date.now(), new Date(existingActive[0].expires_at).getTime())
          : Date.now();
      const newExpiresIso = new Date(baseStartMs + durationDays * 86_400_000).toISOString();

      let featuredExpIso: string | null = null;
      if (planFeaturedQuota > 0) {
        const rawFeatMs = Date.now() + planFeaturedDays * 86_400_000;
        const cappedFeatMs = Math.min(rawFeatMs, new Date(newExpiresIso).getTime());
        featuredExpIso = new Date(cappedFeatMs).toISOString();
      }

      const insertedSub = await sql`
        INSERT INTO user_subscriptions (
          user_id, plan_id, plan_name, status, purchase_type, max_quota, current_used_quota,
          started_at, expires_at, amount_paid_pkr, payment_mode, payment_reference,
          approved_by, featured_quota, featured_duration_days, weekly_boost_quota,
          includes_verified_badge, featured_entitlement_expires_at, has_been_extended, extended_days_total
        ) VALUES (
          ${partnerId}::uuid,
          ${planId}::uuid,
          ${planName},
          'ACTIVE'::subscription_status_enum,
          'SUBSCRIPTION',
          ${maxQuota},
          0,
          NOW(),
          ${newExpiresIso}::timestamptz,
          ${amountPaidPkr},
          ${paymentMode},
          ${finalRef},
          ${isValidUuid(session.id) ? session.id : null}::uuid,
          ${planFeaturedQuota},
          ${planFeaturedDays},
          ${planWeeklyBoosts},
          ${planVerified},
          ${featuredExpIso}::timestamptz,
          false,
          0
        )
        RETURNING *;
      `;
      const newSub = insertedSub[0];

      await sql`
        INSERT INTO subscription_payments (
          user_id, subscription_id, plan_id, plan_name, amount_pkr,
          payment_mode, payment_reference, status, recorded_by, verified_by, verified_at, notes
        ) VALUES (
          ${partnerId}::uuid,
          ${newSub.id}::uuid,
          ${planId}::uuid,
          ${planName},
          ${amountPaidPkr},
          ${paymentMode},
          ${finalRef},
          'CONFIRMED',
          ${isValidUuid(session.id) ? session.id : null}::uuid,
          ${isValidUuid(session.id) ? session.id : null}::uuid,
          NOW(),
          ${sanitizePlainText(body.notes, 300) || 'Activated directly via Concierge Desk'}
        );
      `.catch(() => {});

      // Unpause previously approved listings for this partner
      await reactivateApprovedPartnerListingsOnRenewal(sql, String(partnerId));

      await sql`
        INSERT INTO notifications (user_id, type, title, message, link_url, is_read)
        VALUES (
          ${partnerId}::uuid,
          'SUBSCRIPTION_APPROVED',
          ${`🎉 Your ${planName} Is Now Active!`},
          ${`Your package (${planName}) has been activated until ${new Date(newExpiresIso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}${planFeaturedQuota > 0 ? ` with ${planFeaturedQuota} Featured Ad slot(s) and Blue Verified Star!` : '.'}`},
          '/subscription',
          FALSE
        );
      `.catch(() => {});

      await logAuditEvent({
        actorId: session.id,
        actorRole: session.role,
        actionType: 'CONCIERGE_PACKAGE_ACTIVATED',
        targetResource: 'SUBSCRIPTION',
        resourceId: newSub.id,
        ipAddress: getClientIp(req),
        stateDelta: { partnerId, planName, amountPaidPkr, paymentMode, finalRef, durationDays },
      }).catch(() => {});

      return NextResponse.json(
        { success: true, subscription: newSub, expiresAt: newExpiresIso },
        { headers: NO_STORE_HEADERS }
      );
    }

    // -------------------------------------------------------------------------
    // ACTION 2: GRANT_FEATURED_VERIFIED (Activate Paid Featured Ads + Blue Verified Badge)
    // -------------------------------------------------------------------------
    if (action === 'GRANT_FEATURED_VERIFIED') {
      if (!isValidUuid(partnerId)) return jsonError('Valid partnerId UUID is required.', 400);
      const allowed = await hasStaffPermission(sql, session, [
        'platform.featured',
        'payment.approve',
        'subscription.approve',
      ]);
      if (!allowed) {
        return jsonError('Forbidden: Your staff account lacks permission to activate Featured Ads & Verified Badges.', 403);
      }

      const activeSubs = await sql`
        SELECT id, plan_id, plan_name, status, expires_at, featured_quota, weekly_boost_quota, featured_entitlement_expires_at
        FROM user_subscriptions
        WHERE user_id = ${partnerId}::uuid
          AND COALESCE(purchase_type, 'SUBSCRIPTION') <> 'FEATURED_ADDON'
          AND status = 'ACTIVE'
          AND (expires_at IS NULL OR expires_at > NOW())
        ORDER BY expires_at DESC NULLS LAST, created_at DESC
        LIMIT 1;
      `;
      if (activeSubs.length === 0) {
        return jsonError(
          'This partner does not have an active subscription pass yet. Please activate or extend their base subscription package first.',
          400
        );
      }
      const baseSub = activeSubs[0];

      const featuredSlots = parseIntInRange(body.featuredSlots ?? 1, 1, 50) ?? 1;
      const featuredDurationDays = parseIntInRange(body.featuredDurationDays ?? 30, 1, 365) ?? 30;
      const weeklyBoostQuota = parseIntInRange(body.weeklyBoostQuota ?? 3, 0, 30) ?? 3;
      const isComplimentary = Boolean(body.isComplimentary);

      if (isComplimentary && session.role !== 'SUPER_ADMIN') {
        return jsonError('Only Super Admin can grant complimentary Featured & Verified status without payment.', 403);
      }

      const amountPaidPkr = isComplimentary
        ? 0
        : parseNonNegativeNumber(body.amountPaidPkr ?? 0, 10_000_000) ?? 0;
      const paymentMode = isComplimentary
        ? 'Complimentary Featured Grant'
        : sanitizePlainText(body.paymentMode, 80) || 'Company Bank / Direct Transfer';
      const rawRef = sanitizePlainText(body.paymentReference, 120).toUpperCase();

      if (!isComplimentary && amountPaidPkr > 0 && rawRef.length < 4) {
        return jsonError(
          'Transaction ID / Receipt Reference (min 4 characters) is mandatory when recording a paid Featured Ads upgrade.',
          400
        );
      }
      const finalRef = isComplimentary
        ? rawRef || `FEAT-GRANT-${Date.now().toString().slice(-6)}`
        : rawRef || `FEAT-${Date.now().toString().slice(-6)}`;

      if (!isComplimentary && amountPaidPkr > 0) {
        const dup = await sql`
          SELECT id FROM user_subscriptions
          WHERE UPPER(TRIM(COALESCE(payment_reference, ''))) = ${finalRef}
            AND status IN ('ACTIVE', 'PENDING_APPROVAL')
          LIMIT 1;
        `;
        if (dup.length > 0) {
          return jsonError(`Duplicate Transaction ID "${finalRef}" already exists in database.`, 409);
        }
      }

      // Strictly cap Featured & Verified expiry to min(now + featuredDurationDays, baseSub.expires_at)
      const nowMs = Date.now();
      const rawFeatEndMs = nowMs + featuredDurationDays * 86_400_000;
      const subExpMs = baseSub.expires_at ? new Date(baseSub.expires_at).getTime() : rawFeatEndMs;
      const cappedEndMs = Math.min(rawFeatEndMs, subExpMs);
      const cappedIso = new Date(cappedEndMs).toISOString();

      const replaceMode = body.mode === 'SET';
      const prevStillValid =
        baseSub.featured_entitlement_expires_at &&
        new Date(baseSub.featured_entitlement_expires_at).getTime() > nowMs;
      const nextQuota = replaceMode
        ? featuredSlots
        : (prevStillValid ? Number(baseSub.featured_quota || 0) : 0) + featuredSlots;

      const updatedBase = await sql`
        UPDATE user_subscriptions
        SET
          featured_quota = ${nextQuota},
          featured_duration_days = ${featuredDurationDays},
          weekly_boost_quota = GREATEST(COALESCE(weekly_boost_quota, 0), ${weeklyBoostQuota}),
          includes_verified_badge = true,
          featured_entitlement_expires_at = ${cappedIso}::timestamptz,
          updated_at = NOW()
        WHERE id = ${baseSub.id}::uuid
        RETURNING *;
      `;

      // Record standalone FEATURED_ADDON payment row so Revenue Analytics reflects exact money collected
      if (!isComplimentary && amountPaidPkr > 0) {
        const addonRows = await sql`
          INSERT INTO user_subscriptions (
            user_id, plan_id, plan_name, status, purchase_type, max_quota, current_used_quota,
            started_at, expires_at, amount_paid_pkr, payment_mode, payment_reference,
            approved_by, featured_quota, featured_duration_days, weekly_boost_quota,
            includes_verified_badge, featured_entitlement_expires_at
          ) VALUES (
            ${partnerId}::uuid,
            ${baseSub.plan_id || null}::uuid,
            ${`Featured Ads & Verified Star (+${featuredSlots} Slot${featuredSlots > 1 ? 's' : ''} · ${featuredDurationDays}d)`},
            'ACTIVE'::subscription_status_enum,
            'FEATURED_ADDON',
            0,
            0,
            NOW(),
            ${cappedIso}::timestamptz,
            ${amountPaidPkr},
            ${paymentMode},
            ${finalRef},
            ${isValidUuid(session.id) ? session.id : null}::uuid,
            ${featuredSlots},
            ${featuredDurationDays},
            ${weeklyBoostQuota},
            true,
            ${cappedIso}::timestamptz
          )
          RETURNING id;
        `;

        if (addonRows[0]?.id) {
          await sql`
            INSERT INTO subscription_payments (
              user_id, subscription_id, plan_id, plan_name, amount_pkr,
              payment_mode, payment_reference, status, recorded_by, verified_by, verified_at, notes
            ) VALUES (
              ${partnerId}::uuid,
              ${addonRows[0].id}::uuid,
              ${baseSub.plan_id || null}::uuid,
              ${`Featured Ads & Verified Star (+${featuredSlots} Slots)`},
              ${amountPaidPkr},
              ${paymentMode},
              ${finalRef},
              'CONFIRMED',
              ${isValidUuid(session.id) ? session.id : null}::uuid,
              ${isValidUuid(session.id) ? session.id : null}::uuid,
              NOW(),
              'Activated via Concierge Desk'
            );
          `.catch(() => {});
        }
      }

      // Optionally mark selected partner listings as Featured immediately (up to nextQuota)
      const featureListingIds: string[] = Array.isArray(body.featureListingIds)
        ? body.featureListingIds.filter((id: unknown) => isValidUuid(id)).slice(0, nextQuota)
        : [];

      for (const lid of featureListingIds) {
        await Promise.all([
          sql`UPDATE vehicle_listings SET is_featured = true, ad_tier = 'FEATURED', featured_activated_at = NOW(), featured_expires_at = ${cappedIso}::timestamptz, updated_at = NOW() WHERE id = ${lid}::uuid AND owner_id = ${partnerId}::uuid;`.catch(() => {}),
          sql`UPDATE chauffeur_profiles SET is_featured = true, featured_activated_at = NOW(), featured_expires_at = ${cappedIso}::timestamptz, updated_at = NOW() WHERE id = ${lid}::uuid AND user_id = ${partnerId}::uuid;`.catch(() => {}),
          sql`UPDATE intercity_trips SET is_featured = true, featured_activated_at = NOW(), featured_expires_at = ${cappedIso}::timestamptz WHERE id = ${lid}::uuid AND provider_id = ${partnerId}::uuid;`.catch(() => {}),
          sql`UPDATE shuttle_routes SET is_featured = true, featured_activated_at = NOW(), featured_expires_at = ${cappedIso}::timestamptz, updated_at = NOW() WHERE id = ${lid}::uuid AND provider_id = ${partnerId}::uuid;`.catch(() => {}),
          sql`UPDATE mover_listings SET is_featured = true, featured_activated_at = NOW(), featured_expires_at = ${cappedIso}::timestamptz, updated_at = NOW() WHERE id = ${lid}::uuid AND provider_id = ${partnerId}::uuid;`.catch(() => {}),
        ]);
      }

      await sql`
        INSERT INTO notifications (user_id, type, title, message, link_url, is_read)
        VALUES (
          ${partnerId}::uuid,
          'SUBSCRIPTION_APPROVED',
          '★ Blue Verified Badge & Featured Ads Activated!',
          ${`Your account now has ${nextQuota} Featured Ad slot(s), ${weeklyBoostQuota}x weekly boosts, and the Blue Verified Star until ${new Date(cappedIso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}.`},
          '/subscription',
          FALSE
        );
      `.catch(() => {});

      await logAuditEvent({
        actorId: session.id,
        actorRole: session.role,
        actionType: 'CONCIERGE_FEATURED_GRANTED',
        targetResource: 'SUBSCRIPTION',
        resourceId: baseSub.id,
        ipAddress: getClientIp(req),
        stateDelta: { partnerId, nextQuota, featuredDurationDays, cappedIso, amountPaidPkr, finalRef },
      }).catch(() => {});

      return NextResponse.json(
        {
          success: true,
          subscription: updatedBase[0],
          featuredQuota: nextQuota,
          featuredExpiresAt: cappedIso,
        },
        { headers: NO_STORE_HEADERS }
      );
    }

    // -------------------------------------------------------------------------
    // ACTION 3: SAVE_LISTING (Create or Edit listing on behalf of ANY partner across all 5 categories)
    // -------------------------------------------------------------------------
    if (action === 'SAVE_LISTING') {
      if (!isValidUuid(partnerId)) return jsonError('Valid partnerId UUID is required.', 400);
      const listingId = body.listingId && isValidUuid(body.listingId) ? String(body.listingId) : null;
      const permNeeded = listingId ? ['listing.edit', 'listing.create'] : ['listing.create', 'listing.edit'];
      const allowed = await hasStaffPermission(sql, session, permNeeded);
      if (!allowed) {
        return jsonError('Forbidden: Your staff account lacks permission to publish/edit listings on behalf of partners.', 403);
      }

      const partnerRows = await sql`
        SELECT id, full_name, business_name, phone, city, role, provider_subtype
        FROM users WHERE id = ${partnerId}::uuid AND deleted_at IS NULL LIMIT 1;
      `;
      if (partnerRows.length === 0) return jsonError('Target partner not found.', 404);
      const partner = partnerRows[0];

      const category: PartnerServiceCategory =
        (['CAR_RENTAL', 'DRIVER', 'CITY_TO_CITY', 'PICK_AND_DROP', 'SHIFTING'].includes(
          String(body.serviceCategory || '').toUpperCase()
        )
          ? (String(body.serviceCategory).toUpperCase() as PartnerServiceCategory)
          : inferPartnerCategory(partner.role, partner.provider_subtype));

      // Check partner's active subscription so listing goes live immediately if subscribed
      const subRows = await sql`
        SELECT id, status, expires_at,
               GREATEST(COALESCE(featured_quota, 0), 0) AS featured_quota,
               featured_entitlement_expires_at
        FROM user_subscriptions
        WHERE user_id = ${partnerId}::uuid
          AND COALESCE(purchase_type, 'SUBSCRIPTION') <> 'FEATURED_ADDON'
          AND status = 'ACTIVE'
          AND (expires_at IS NULL OR expires_at > NOW())
        ORDER BY expires_at DESC NULLS LAST LIMIT 1;
      `;
      const hasActiveSub = subRows.length > 0;
      const modStatus = hasActiveSub ? 'APPROVED' : 'PENDING_PAYMENT';
      const isPaused = !hasActiveSub;

      const wantFeatured = Boolean(body.isFeatured);
      let canFeature = false;
      let featExpIso: string | null = null;
      if (wantFeatured && hasActiveSub && Number(subRows[0].featured_quota || 0) > 0) {
        const expCandidate = subRows[0].featured_entitlement_expires_at || subRows[0].expires_at;
        if (!expCandidate || new Date(expCandidate).getTime() > Date.now()) {
          canFeature = true;
          featExpIso = expCandidate ? new Date(expCandidate).toISOString() : null;
        }
      }

      const city = sanitizePlainText(body.city, 60) || partner.city || 'Lahore';
      const staffName = sanitizePlainText(session.name || 'GoRido Operations', 100);
      const conciergeGalleryCheck = validateAndSanitizeImageGallery(body.imageGallery, {
        min: 1,
        max: 5,
        label: 'vehicle / service picture',
      });
      if (!conciergeGalleryCheck.ok) {
        return jsonError(conciergeGalleryCheck.error, 400);
      }
      const cleanImages = conciergeGalleryCheck.images;
      let savedRecord: any = null;

      if (category === 'CAR_RENTAL') {
        const title = sanitizePlainText(body.title, 150);
        const brand = sanitizePlainText(body.brand, 50) || title.split(' ')[0] || 'Toyota';
        const model = sanitizePlainText(body.model, 60) || title;
        const modelYear = parseIntInRange(body.modelYear ?? 2024, 1990, 2030) ?? 2024;
        const vehicleCat = sanitizePlainText(body.subType || body.category, 50) || 'Sedan';
        const dailyRate = parsePositiveNumber(body.dailyRatePkr ?? body.ratePkr, 5_000_000);
        if (!title || dailyRate === null) {
          return jsonError('Vehicle title and positive daily rate (PKR) are required.', 400);
        }
        const weeklyRate = parseNonNegativeNumber(body.weeklyRatePkr ?? dailyRate * 6, 30_000_000);
        const monthlyRate = parseNonNegativeNumber(body.monthlyRatePkr ?? dailyRate * 24, 90_000_000);
        const transmission = sanitizePlainText(body.transmission, 30) || 'Automatic';
        const fuelType = sanitizePlainText(body.fuelType, 30) || 'Petrol';
        const serviceScope = ['WITH_DRIVER', 'WITHOUT_DRIVER', 'BOTH'].includes(String(body.serviceScope || '').toUpperCase())
          ? String(body.serviceScope).toUpperCase()
          : 'BOTH';
        const withDriver = serviceScope !== 'WITHOUT_DRIVER';
        const pickupAddress = sanitizePlainText(body.pickupAddress, 200) || city;

        if (listingId) {
          const rows = await sql`
            UPDATE vehicle_listings
            SET
              title = ${title},
              brand = ${brand},
              model = ${model},
              model_year = ${modelYear},
              category = ${vehicleCat},
              city = ${city},
              pickup_address = ${pickupAddress},
              daily_rate_pkr = ${dailyRate},
              weekly_rate_pkr = ${weeklyRate},
              monthly_rate_pkr = ${monthlyRate},
              transmission = ${transmission},
              fuel_type = ${fuelType},
              with_driver = ${withDriver},
              service_scope = ${serviceScope},
              image_gallery = ${cleanImages},
              is_featured = CASE WHEN ${wantFeatured} THEN ${canFeature} ELSE false END,
              ad_tier = CASE WHEN ${wantFeatured && canFeature} THEN 'FEATURED' ELSE 'NORMAL' END,
              featured_activated_at = CASE WHEN ${wantFeatured && canFeature} THEN COALESCE(featured_activated_at, NOW()) ELSE NULL END,
              featured_expires_at = CASE WHEN ${wantFeatured && canFeature} THEN ${featExpIso}::timestamptz ELSE NULL END,
              updated_at = NOW()
            WHERE id = ${listingId}::uuid
            RETURNING *;
          `;
          savedRecord = rows[0];
        } else {
          const rows = await sql`
            INSERT INTO vehicle_listings (
              owner_id, title, brand, model, model_year, category, city, pickup_address,
              daily_rate_pkr, weekly_rate_pkr, monthly_rate_pkr, transmission, fuel_type,
              seats, with_driver, service_scope, image_gallery,
              is_paused, approval_status, moderation_status, approved_by_name, approved_by_role, approved_at,
              is_featured, ad_tier, featured_activated_at, featured_expires_at, published_at
            ) VALUES (
              ${partnerId}::uuid, ${title}, ${brand}, ${model}, ${modelYear}, ${vehicleCat}, ${city}, ${pickupAddress},
              ${dailyRate}, ${weeklyRate}, ${monthlyRate}, ${transmission}, ${fuelType},
              5, ${withDriver}, ${serviceScope}, ${cleanImages},
              ${isPaused}, ${hasActiveSub ? 'APPROVED' : 'PENDING'}, ${modStatus}, ${staffName}, ${session.role}, NOW(),
              ${canFeature}, ${canFeature ? 'FEATURED' : 'NORMAL'},
              ${canFeature ? new Date().toISOString() : null}::timestamptz,
              ${featExpIso}::timestamptz,
              NOW()
            )
            RETURNING *;
          `;
          savedRecord = rows[0];
        }
      } else if (category === 'DRIVER') {
        const fullName = sanitizePlainText(body.title || body.fullName || partner.full_name, 120) || 'Captain';
        const daily12h = parsePositiveNumber(body.ratePkr ?? body.daily12hRatePkr ?? 3000, 500_000) ?? 3000;
        const hourlyRate = parsePositiveNumber(body.hourlyRatePkr ?? 600, 100_000) ?? 600;
        const outstationRate = parsePositiveNumber(body.outstationDailyRatePkr ?? 4500, 500_000) ?? 4500;
        const monthlyRate = parseNonNegativeNumber(body.monthlyRatePkr ?? 45000, 5_000_000) ?? 45000;
        const expYears = parseIntInRange(body.experienceYears ?? 5, 0, 50) ?? 5;
        const licenseCat = sanitizePlainText(body.licenseCategory, 40) || 'LTV / Motorcar';
        const bio = sanitizePlainText(body.bio, 800) || `Experienced chauffeur in ${city}.`;

        const existingDriver = listingId
          ? [{ id: listingId }]
          : await sql`SELECT id FROM chauffeur_profiles WHERE user_id = ${partnerId}::uuid LIMIT 1;`;

        if (existingDriver.length > 0) {
          const rows = await sql`
            UPDATE chauffeur_profiles
            SET
              full_name = ${fullName},
              city = ${city},
              experience_years = ${expYears},
              hourly_rate_pkr = ${hourlyRate},
              daily_12h_rate_pkr = ${daily12h},
              outstation_daily_rate_pkr = ${outstationRate},
              monthly_rate_pkr = ${monthlyRate},
              license_category = ${licenseCat},
              bio = ${bio},
              image_gallery = ${cleanImages},
              moderation_status = ${modStatus},
              is_paused = ${isPaused},
              is_featured = ${canFeature},
              featured_activated_at = CASE WHEN ${canFeature} THEN COALESCE(featured_activated_at, NOW()) ELSE NULL END,
              featured_expires_at = CASE WHEN ${canFeature} THEN ${featExpIso}::timestamptz ELSE NULL END,
              updated_at = NOW()
            WHERE id = ${existingDriver[0].id}::uuid
            RETURNING *;
          `;
          savedRecord = rows[0];
        } else {
          const rows = await sql`
            INSERT INTO chauffeur_profiles (
              user_id, full_name, phone, city, experience_years, hourly_rate_pkr,
              daily_12h_rate_pkr, outstation_daily_rate_pkr, monthly_rate_pkr,
              duty_status, license_category, bio, languages, vehicle_expertise, image_gallery,
              verified_chauffeur, is_paused, moderation_status, approved_by_name, approved_by_role, approved_at,
              is_featured, featured_activated_at, featured_expires_at
            ) VALUES (
              ${partnerId}::uuid, ${fullName}, ${partner.phone}, ${city}, ${expYears}, ${hourlyRate},
              ${daily12h}, ${outstationRate}, ${monthlyRate},
              'AVAILABLE', ${licenseCat}, ${bio}, ${['Urdu', 'English']}, ${['Automatic', 'Manual', 'SUV']}, ${cleanImages},
              true, ${isPaused}, ${modStatus}, ${staffName}, ${session.role}, NOW(),
              ${canFeature}, ${canFeature ? new Date().toISOString() : null}::timestamptz, ${featExpIso}::timestamptz
            )
            RETURNING *;
          `;
          savedRecord = rows[0];
        }
      } else if (category === 'CITY_TO_CITY') {
        const originCity = sanitizePlainText(body.originCity || city, 60);
        const destinationCity = sanitizePlainText(body.destinationCity, 60);
        const perSeat = parsePositiveNumber(body.ratePkr ?? body.perSeatFarePkr, 500_000);
        if (!originCity || !destinationCity || perSeat === null) {
          return jsonError('Origin city, destination city, and positive per-seat fare are required.', 400);
        }
        const fullCar = parseNonNegativeNumber(body.fullCarFarePkr ?? perSeat * 4, 2_000_000) ?? perSeat * 4;
        const vehicleType = sanitizePlainText(body.vehicleType || body.subType, 80) || 'Honda Civic / Sedan AC';
        const bookingMode = ['SEATS', 'FULL_CAR', 'BOTH'].includes(String(body.bookingMode || '').toUpperCase())
          ? String(body.bookingMode).toUpperCase()
          : 'BOTH';
        const totalSeats = parseIntInRange(body.totalSeats ?? 4, 1, 50) ?? 4;
        const routeVia = sanitizePlainText(body.routeVia, 100) || 'Motorway Direct';
        const scheduleLabel = sanitizePlainText(body.scheduleLabel, 100) || 'Daily Flexible Departures';
        const operatorName = partner.business_name || partner.full_name || 'Intercity Operator';

        if (listingId) {
          const rows = await sql`
            UPDATE intercity_trips
            SET
              origin_city = ${originCity},
              destination_city = ${destinationCity},
              route_via = ${routeVia},
              vehicle_type = ${vehicleType},
              booking_mode = ${bookingMode},
              total_seats = ${totalSeats},
              available_seats = ${totalSeats},
              per_seat_fare_pkr = ${perSeat},
              full_car_fare_pkr = ${fullCar},
              schedule_label = ${scheduleLabel},
              image_gallery = ${cleanImages},
              is_featured = ${canFeature},
              featured_activated_at = CASE WHEN ${canFeature} THEN COALESCE(featured_activated_at, NOW()) ELSE NULL END,
              featured_expires_at = CASE WHEN ${canFeature} THEN ${featExpIso}::timestamptz ELSE NULL END
            WHERE id = ${listingId}::uuid
            RETURNING *;
          `;
          savedRecord = rows[0];
        } else {
          const rows = await sql`
            INSERT INTO intercity_trips (
              provider_id, origin_city, destination_city, route_via, departure_time,
              vehicle_type, total_seats, available_seats, per_seat_fare_pkr, full_car_fare_pkr,
              booking_mode, operator_name, phone, schedule_label, image_gallery, rating,
              is_paused, moderation_status, approved_by_name, approved_by_role, approved_at,
              is_featured, featured_activated_at, featured_expires_at, status
            ) VALUES (
              ${partnerId}::uuid, ${originCity}, ${destinationCity}, ${routeVia}, NOW() + INTERVAL '2 hours',
              ${vehicleType}, ${totalSeats}, ${totalSeats}, ${perSeat}, ${fullCar},
              ${bookingMode}, ${operatorName}, ${partner.phone}, ${scheduleLabel}, ${cleanImages}, 4.9,
              ${isPaused}, ${modStatus}, ${staffName}, ${session.role}, NOW(),
              ${canFeature}, ${canFeature ? new Date().toISOString() : null}::timestamptz, ${featExpIso}::timestamptz, 'SCHEDULED'
            )
            RETURNING *;
          `;
          savedRecord = rows[0];
        }
      } else if (category === 'PICK_AND_DROP') {
        const routeName = sanitizePlainText(body.title || body.routeName, 150);
        const monthlyFare = parsePositiveNumber(body.ratePkr ?? body.monthlyFarePkr, 1_000_000);
        if (!routeName || monthlyFare === null) {
          return jsonError('Shuttle route name and positive monthly fare (PKR) are required.', 400);
        }
        const vehicleModel = sanitizePlainText(body.vehicleModel || body.subType, 80) || 'Toyota Hiace AC';
        const totalSeats = parseIntInRange(body.totalSeats ?? 14, 1, 80) ?? 14;
        const pickupStops = Array.isArray(body.pickupStops)
          ? body.pickupStops.map((s: unknown) => sanitizePlainText(s, 80)).filter(Boolean)
          : String(body.pickupStopsText || '')
              .split(',')
              .map((s) => sanitizePlainText(s, 80))
              .filter(Boolean);
        const dropoffStops = Array.isArray(body.dropoffStops)
          ? body.dropoffStops.map((s: unknown) => sanitizePlainText(s, 80)).filter(Boolean)
          : String(body.dropoffStopsText || '')
              .split(',')
              .map((s) => sanitizePlainText(s, 80))
              .filter(Boolean);
        const morningLabel = sanitizePlainText(body.morningTimeLabel, 40) || '07:45 AM';
        const eveningLabel = sanitizePlainText(body.eveningTimeLabel, 40) || '05:30 PM';
        const operatingDays = sanitizePlainText(body.operatingDays, 60) || 'Mon – Fri';
        const operatorName = partner.business_name || partner.full_name || 'Shuttle Operator';

        if (listingId) {
          const rows = await sql`
            UPDATE shuttle_routes
            SET
              route_name = ${routeName},
              city = ${city},
              vehicle_model = ${vehicleModel},
              total_seats = ${totalSeats},
              available_seats = ${totalSeats},
              pickup_stops = ${pickupStops.length > 0 ? pickupStops : [city]},
              dropoff_stops = ${dropoffStops.length > 0 ? dropoffStops : ['Main Office Hub']},
              morning_departure_time = ${parseTimeToPg24h(morningLabel, '07:45')},
              evening_return_time = ${parseTimeToPg24h(eveningLabel, '17:30')},
              morning_time_label = ${morningLabel},
              evening_time_label = ${eveningLabel},
              operating_days = ${operatingDays},
              monthly_fare_pkr = ${monthlyFare},
              image_gallery = ${cleanImages},
              is_featured = ${canFeature},
              featured_activated_at = CASE WHEN ${canFeature} THEN COALESCE(featured_activated_at, NOW()) ELSE NULL END,
              featured_expires_at = CASE WHEN ${canFeature} THEN ${featExpIso}::timestamptz ELSE NULL END,
              updated_at = NOW()
            WHERE id = ${listingId}::uuid
            RETURNING *;
          `;
          savedRecord = rows[0];
        } else {
          const rows = await sql`
            INSERT INTO shuttle_routes (
              provider_id, city, route_name, vehicle_model, total_seats, available_seats,
              pickup_stops, dropoff_stops, morning_departure_time, evening_return_time,
              morning_time_label, evening_time_label, operating_days,
              monthly_fare_pkr, ac_status, stop_timings, image_gallery,
              is_active, moderation_status, approved_by_name, approved_by_role, approved_at,
              operator_name, phone, category, rating,
              is_featured, featured_activated_at, featured_expires_at
            ) VALUES (
              ${partnerId}::uuid, ${city}, ${routeName}, ${vehicleModel}, ${totalSeats}, ${totalSeats},
              ${pickupStops.length > 0 ? pickupStops : [city]},
              ${dropoffStops.length > 0 ? dropoffStops : ['Main Office Hub']},
              ${parseTimeToPg24h(morningLabel, '07:45')}, ${parseTimeToPg24h(eveningLabel, '17:30')},
              ${morningLabel}, ${eveningLabel}, ${operatingDays},
              ${monthlyFare}, 'Dual AC', '[]'::jsonb, ${cleanImages},
              ${!isPaused}, ${modStatus}, ${staffName}, ${session.role}, NOW(),
              ${operatorName}, ${partner.phone}, 'Office & School Commute', 4.8,
              ${canFeature}, ${canFeature ? new Date().toISOString() : null}::timestamptz, ${featExpIso}::timestamptz
            )
            RETURNING *;
          `;
          savedRecord = rows[0];
        }
      } else if (category === 'SHIFTING') {
        const companyName =
          sanitizePlainText(body.title || body.companyName || partner.business_name || partner.full_name, 150) ||
          'Movers & Shifting';
        const baseRate = parsePositiveNumber(body.ratePkr ?? body.baseRatePkr, 2_000_000);
        if (baseRate === null) {
          return jsonError('Positive base shifting rate (PKR) is required.', 400);
        }
        const perKm = parseNonNegativeNumber(body.perKmRatePkr ?? 120, 50_000) ?? 120;
        const perHelper = parseNonNegativeNumber(body.perHelperRatePkr ?? 1000, 50_000) ?? 1000;
        const maxHelpers = parseIntInRange(body.maxHelpers ?? 6, 0, 40) ?? 6;
        const sizeTier = sanitizePlainText(body.vehicleSizeTier || body.subType, 80) || 'Shehzore (2.5 Ton)';
        const serviceScope = sanitizePlainText(body.serviceScope, 80) || 'Home & Office Shifting';

        if (listingId) {
          const rows = await sql`
            UPDATE mover_listings
            SET
              company_name = ${companyName},
              city = ${city},
              vehicle_size_tier = ${sizeTier},
              truck_type = ${sizeTier},
              service_scope = ${serviceScope},
              base_rate_pkr = ${baseRate},
              per_km_rate_pkr = ${perKm},
              per_helper_rate_pkr = ${perHelper},
              max_helpers = ${maxHelpers},
              image_gallery = ${cleanImages},
              is_featured = ${canFeature},
              featured_activated_at = CASE WHEN ${canFeature} THEN COALESCE(featured_activated_at, NOW()) ELSE NULL END,
              featured_expires_at = CASE WHEN ${canFeature} THEN ${featExpIso}::timestamptz ELSE NULL END,
              updated_at = NOW()
            WHERE id = ${listingId}::uuid
            RETURNING *;
          `;
          savedRecord = rows[0];
        } else {
          const rows = await sql`
            INSERT INTO mover_listings (
              provider_id, company_name, category, service_scope, vehicle_size_tier,
              city, trucks, truck_type, base_rate_pkr, per_km_rate_pkr, per_helper_rate_pkr, max_helpers,
              features, service_areas, phone, image_gallery,
              is_paused, moderation_status, approved_by_name, approved_by_role, approved_at, rating,
              is_featured, featured_activated_at, featured_expires_at
            ) VALUES (
              ${partnerId}::uuid, ${companyName}, ${serviceScope}, ${serviceScope}, ${sizeTier},
              ${city}, ${sizeTier}, ${sizeTier}, ${baseRate}, ${perKm}, ${perHelper}, ${maxHelpers},
              ${['Trained Loading Crew', 'Protective Blankets']}, ${[city]}, ${partner.phone}, ${cleanImages},
              ${isPaused}, ${modStatus}, ${staffName}, ${session.role}, NOW(), 4.8,
              ${canFeature}, ${canFeature ? new Date().toISOString() : null}::timestamptz, ${featExpIso}::timestamptz
            )
            RETURNING *;
          `;
          savedRecord = rows[0];
        }
      }

      await sql`
        INSERT INTO notifications (user_id, type, title, message, link_url, is_read)
        VALUES (
          ${partnerId}::uuid,
          'LISTING_APPROVED',
          ${listingId ? '✏️ Your Listing Was Updated' : '🚀 New Listing Published on Your Account'},
          ${hasActiveSub ? 'Your listing is now LIVE on the GoRido marketplace!' : 'Your listing draft is saved and will go LIVE as soon as your subscription is active.'},
          '/subscription',
          FALSE
        );
      `.catch(() => {});

      await logAuditEvent({
        actorId: session.id,
        actorRole: session.role,
        actionType: listingId ? 'CONCIERGE_LISTING_EDITED' : 'CONCIERGE_LISTING_CREATED',
        targetResource: category,
        resourceId: savedRecord?.id || listingId,
        ipAddress: getClientIp(req),
        stateDelta: { partnerId, category, listingId },
      }).catch(() => {});

      return NextResponse.json(
        { success: true, listing: savedRecord, serviceCategory: category },
        { status: listingId ? 200 : 201, headers: NO_STORE_HEADERS }
      );
    }

    // -------------------------------------------------------------------------
      // ACTION 4: LISTING_STATUS (Approve, Reject, Pause/Resume, Feature/Unfeature, Boost, PinTopTrusted/UnpinTopTrusted, Delete across all 5 tables)
    // -------------------------------------------------------------------------
    if (action === 'LISTING_STATUS') {
      const listingId = body.listingId && isValidUuid(body.listingId) ? String(body.listingId) : null;
      if (!listingId) return jsonError('Valid listingId UUID is required.', 400);
      const category = String(body.serviceCategory || 'CAR_RENTAL').toUpperCase() as PartnerServiceCategory;
      const op = String(body.operation || '').toUpperCase(); // APPROVE | REJECT | PAUSE | RESUME | FEATURE | UNFEATURE | BOOST | PIN_TOP_TRUSTED | UNPIN_TOP_TRUSTED | DELETE
      const rejectReason = sanitizePlainText(body.reason || 'Listing requires changes before publishing.', 400);

      if ((op === 'DELETE' || op === 'PIN_TOP_TRUSTED' || op === 'UNPIN_TOP_TRUSTED') && session.role !== 'SUPER_ADMIN') {
        return jsonError('Only Super Admin has authority for this action.', 403);
      }

      const permMap: Record<string, string[]> = {
        APPROVE: ['listing.approve', 'listing.edit'],
        REJECT: ['listing.reject', 'listing.approve', 'listing.edit'],
        PAUSE: ['listing.suspend', 'listing.edit'],
        RESUME: ['listing.activate', 'listing.edit'],
        FEATURE: ['platform.featured'],
        UNFEATURE: ['platform.featured'],
        BOOST: ['platform.featured'],
        PIN_TOP_TRUSTED: ['platform.featured'],
        UNPIN_TOP_TRUSTED: ['platform.featured'],
        DELETE: ['listing.delete'],
      };
      const allowed = await hasStaffPermission(sql, session, permMap[op] || ['listing.edit']);
      if (!allowed) {
        return jsonError(`Forbidden: Staff account lacks permission for ${op}.`, 403);
      }

      // Resolve owner & verify active subscription before making a listing LIVE (APPROVE / RESUME / PIN_TOP_TRUSTED)
      let ownerId: string | null = partnerId && isValidUuid(partnerId) ? partnerId : null;
      if (!ownerId) {
        const ownerLookup =
          category === 'CAR_RENTAL'
            ? await sql`SELECT owner_id AS uid FROM vehicle_listings WHERE id = ${listingId}::uuid LIMIT 1;`
            : category === 'DRIVER'
            ? await sql`SELECT user_id AS uid FROM chauffeur_profiles WHERE id = ${listingId}::uuid LIMIT 1;`
            : category === 'CITY_TO_CITY'
            ? await sql`SELECT provider_id AS uid FROM intercity_trips WHERE id = ${listingId}::uuid LIMIT 1;`
            : category === 'PICK_AND_DROP'
            ? await sql`SELECT provider_id AS uid FROM shuttle_routes WHERE id = ${listingId}::uuid LIMIT 1;`
            : await sql`SELECT provider_id AS uid FROM mover_listings WHERE id = ${listingId}::uuid LIMIT 1;`;
        ownerId = ownerLookup[0]?.uid || null;
      }

      if ((op === 'APPROVE' || op === 'RESUME' || op === 'PIN_TOP_TRUSTED')) {
        if (!ownerId) {
          return jsonError(
            'Cannot publish or unpause an unowned listing without an active subscribed partner account.',
            400
          );
        }
        const activeBaseSub = await sql`
          SELECT id, status, plan_name, expires_at
          FROM user_subscriptions
          WHERE user_id = ${ownerId}::uuid
            AND COALESCE(purchase_type, 'SUBSCRIPTION') <> 'FEATURED_ADDON'
            AND status = 'ACTIVE'::subscription_status_enum
            AND (expires_at IS NULL OR expires_at > NOW())
          ORDER BY expires_at DESC NULLS LAST LIMIT 1;
        `;
        if (activeBaseSub.length === 0) {
          return jsonError(
            'Cannot publish or unpause this listing because the partner does not have an ACTIVE subscription (expired or unsubscribed). Activate or extend the partner’s package first.',
            400
          );
        }
      }

      let featExpIso: string | null = null;
      if (op === 'FEATURE' && ownerId) {
        const subCheck = await sql`
          SELECT
            s.expires_at,
            s.featured_entitlement_expires_at,
            GREATEST(COALESCE(s.featured_quota, 0), COALESCE(p.featured_quota, 0)) AS fq
          FROM user_subscriptions s
          LEFT JOIN subscription_plans p ON p.id = s.plan_id
          WHERE s.user_id = ${ownerId}::uuid
            AND COALESCE(s.purchase_type, 'SUBSCRIPTION') <> 'FEATURED_ADDON'
            AND s.status = 'ACTIVE'
            AND (s.expires_at IS NULL OR s.expires_at > NOW())
          ORDER BY s.expires_at DESC NULLS LAST LIMIT 1;
        `;
        if (subCheck.length === 0 || Number(subCheck[0].fq || 0) <= 0) {
          return jsonError(
            'This partner does not have an active Featured Ads entitlement yet. Use "Grant Featured & Verified" to activate Featured slots on their subscription first.',
            400
          );
        }
        const exp = subCheck[0].featured_entitlement_expires_at || subCheck[0].expires_at;
        if (exp && new Date(exp).getTime() <= Date.now()) {
          return jsonError('This partner’s Featured Ads duration has expired. Grant or renew Featured Ads first.', 400);
        }
        featExpIso = exp ? new Date(exp).toISOString() : null;
      }

      const staffName = sanitizePlainText(session.name || 'GoRido Staff', 100);

      if (category === 'CAR_RENTAL') {
        if (op === 'DELETE') await sql`DELETE FROM vehicle_listings WHERE id = ${listingId}::uuid;`;
        else if (op === 'APPROVE') await sql`UPDATE vehicle_listings SET moderation_status = 'APPROVED', approval_status = 'APPROVED', is_paused = false, pause_reason = NULL, moderation_note = NULL, approved_by_name = ${staffName}, approved_by_role = ${session.role}, approved_at = NOW(), published_at = NOW(), updated_at = NOW() WHERE id = ${listingId}::uuid;`;
        else if (op === 'REJECT') await sql`UPDATE vehicle_listings SET moderation_status = 'REJECTED', approval_status = 'REJECTED', is_paused = true, is_top_trusted = false, is_featured = false, ad_tier = 'NORMAL', moderation_note = ${rejectReason}, pause_reason = ${rejectReason}, approved_by_name = ${staffName}, approved_by_role = ${session.role}, approved_at = NOW(), updated_at = NOW() WHERE id = ${listingId}::uuid;`;
        else if (op === 'PAUSE') await sql`UPDATE vehicle_listings SET is_paused = true, updated_at = NOW() WHERE id = ${listingId}::uuid;`;
        else if (op === 'RESUME') await sql`UPDATE vehicle_listings SET is_paused = false, pause_reason = NULL, updated_at = NOW() WHERE id = ${listingId}::uuid;`;
        else if (op === 'FEATURE') await sql`UPDATE vehicle_listings SET is_featured = true, ad_tier = 'FEATURED', featured_activated_at = NOW(), featured_expires_at = ${featExpIso}::timestamptz, updated_at = NOW() WHERE id = ${listingId}::uuid;`;
        else if (op === 'UNFEATURE') await sql`UPDATE vehicle_listings SET is_featured = false, ad_tier = 'NORMAL', featured_expires_at = NULL, updated_at = NOW() WHERE id = ${listingId}::uuid;`;
        else if (op === 'BOOST') await sql`UPDATE vehicle_listings SET last_boosted_at = NOW(), updated_at = NOW() WHERE id = ${listingId}::uuid;`;
        else if (op === 'PIN_TOP_TRUSTED') {
          await sql`UPDATE vehicle_listings SET is_top_trusted = false, top_trusted_pinned_at = NULL WHERE COALESCE(is_top_trusted, false) = true;`;
          await sql`UPDATE vehicle_listings SET is_top_trusted = true, top_trusted_pinned_at = NOW(), moderation_status = 'APPROVED', approval_status = 'APPROVED', is_paused = false, updated_at = NOW() WHERE id = ${listingId}::uuid;`;
        } else if (op === 'UNPIN_TOP_TRUSTED') {
          await sql`UPDATE vehicle_listings SET is_top_trusted = false, top_trusted_pinned_at = NULL, updated_at = NOW() WHERE id = ${listingId}::uuid;`;
        }
      } else if (category === 'DRIVER') {
        if (op === 'DELETE') await sql`DELETE FROM chauffeur_profiles WHERE id = ${listingId}::uuid;`;
        else if (op === 'APPROVE') await sql`UPDATE chauffeur_profiles SET moderation_status = 'APPROVED', is_paused = false, moderation_note = NULL, approved_by_name = ${staffName}, approved_by_role = ${session.role}, approved_at = NOW(), updated_at = NOW() WHERE id = ${listingId}::uuid;`;
        else if (op === 'REJECT') await sql`UPDATE chauffeur_profiles SET moderation_status = 'REJECTED', is_paused = true, is_top_trusted = false, is_featured = false, moderation_note = ${rejectReason}, approved_by_name = ${staffName}, approved_by_role = ${session.role}, approved_at = NOW(), updated_at = NOW() WHERE id = ${listingId}::uuid;`;
        else if (op === 'PAUSE') await sql`UPDATE chauffeur_profiles SET is_paused = true, updated_at = NOW() WHERE id = ${listingId}::uuid;`;
        else if (op === 'RESUME') await sql`UPDATE chauffeur_profiles SET is_paused = false, updated_at = NOW() WHERE id = ${listingId}::uuid;`;
        else if (op === 'FEATURE') await sql`UPDATE chauffeur_profiles SET is_featured = true, featured_activated_at = NOW(), featured_expires_at = ${featExpIso}::timestamptz, updated_at = NOW() WHERE id = ${listingId}::uuid;`;
        else if (op === 'UNFEATURE') await sql`UPDATE chauffeur_profiles SET is_featured = false, featured_expires_at = NULL, updated_at = NOW() WHERE id = ${listingId}::uuid;`;
        else if (op === 'BOOST') await sql`UPDATE chauffeur_profiles SET last_boosted_at = NOW(), updated_at = NOW() WHERE id = ${listingId}::uuid;`;
        else if (op === 'PIN_TOP_TRUSTED') {
          await sql`UPDATE chauffeur_profiles SET is_top_trusted = false, top_trusted_pinned_at = NULL WHERE COALESCE(is_top_trusted, false) = true;`;
          await sql`UPDATE chauffeur_profiles SET is_top_trusted = true, top_trusted_pinned_at = NOW(), moderation_status = 'APPROVED', is_paused = false, updated_at = NOW() WHERE id = ${listingId}::uuid;`;
        } else if (op === 'UNPIN_TOP_TRUSTED') {
          await sql`UPDATE chauffeur_profiles SET is_top_trusted = false, top_trusted_pinned_at = NULL, updated_at = NOW() WHERE id = ${listingId}::uuid;`;
        }
      } else if (category === 'CITY_TO_CITY') {
        if (op === 'DELETE') await sql`DELETE FROM intercity_trips WHERE id = ${listingId}::uuid;`;
        else if (op === 'APPROVE') await sql`UPDATE intercity_trips SET moderation_status = 'APPROVED', is_paused = false, moderation_note = NULL, approved_by_name = ${staffName}, approved_by_role = ${session.role}, approved_at = NOW() WHERE id = ${listingId}::uuid;`;
        else if (op === 'REJECT') await sql`UPDATE intercity_trips SET moderation_status = 'REJECTED', is_paused = true, is_top_trusted = false, is_featured = false, moderation_note = ${rejectReason}, approved_by_name = ${staffName}, approved_by_role = ${session.role}, approved_at = NOW() WHERE id = ${listingId}::uuid;`;
        else if (op === 'PAUSE') await sql`UPDATE intercity_trips SET is_paused = true WHERE id = ${listingId}::uuid;`;
        else if (op === 'RESUME') await sql`UPDATE intercity_trips SET is_paused = false WHERE id = ${listingId}::uuid;`;
        else if (op === 'FEATURE') await sql`UPDATE intercity_trips SET is_featured = true, featured_activated_at = NOW(), featured_expires_at = ${featExpIso}::timestamptz WHERE id = ${listingId}::uuid;`;
        else if (op === 'UNFEATURE') await sql`UPDATE intercity_trips SET is_featured = false, featured_expires_at = NULL WHERE id = ${listingId}::uuid;`;
        else if (op === 'BOOST') await sql`UPDATE intercity_trips SET last_boosted_at = NOW() WHERE id = ${listingId}::uuid;`;
        else if (op === 'PIN_TOP_TRUSTED') {
          await sql`UPDATE intercity_trips SET is_top_trusted = false, top_trusted_pinned_at = NULL WHERE COALESCE(is_top_trusted, false) = true;`;
          await sql`UPDATE intercity_trips SET is_top_trusted = true, top_trusted_pinned_at = NOW(), moderation_status = 'APPROVED', is_paused = false WHERE id = ${listingId}::uuid;`;
        } else if (op === 'UNPIN_TOP_TRUSTED') {
          await sql`UPDATE intercity_trips SET is_top_trusted = false, top_trusted_pinned_at = NULL WHERE id = ${listingId}::uuid;`;
        }
      } else if (category === 'PICK_AND_DROP') {
        if (op === 'DELETE') await sql`DELETE FROM shuttle_routes WHERE id = ${listingId}::uuid;`;
        else if (op === 'APPROVE') await sql`UPDATE shuttle_routes SET moderation_status = 'APPROVED', is_active = true, moderation_note = NULL, approved_by_name = ${staffName}, approved_by_role = ${session.role}, approved_at = NOW(), updated_at = NOW() WHERE id = ${listingId}::uuid;`;
        else if (op === 'REJECT') await sql`UPDATE shuttle_routes SET moderation_status = 'REJECTED', is_active = false, is_top_trusted = false, is_featured = false, moderation_note = ${rejectReason}, approved_by_name = ${staffName}, approved_by_role = ${session.role}, approved_at = NOW(), updated_at = NOW() WHERE id = ${listingId}::uuid;`;
        else if (op === 'PAUSE') await sql`UPDATE shuttle_routes SET is_active = false, updated_at = NOW() WHERE id = ${listingId}::uuid;`;
        else if (op === 'RESUME') await sql`UPDATE shuttle_routes SET is_active = true, updated_at = NOW() WHERE id = ${listingId}::uuid;`;
        else if (op === 'FEATURE') await sql`UPDATE shuttle_routes SET is_featured = true, featured_activated_at = NOW(), featured_expires_at = ${featExpIso}::timestamptz, updated_at = NOW() WHERE id = ${listingId}::uuid;`;
        else if (op === 'UNFEATURE') await sql`UPDATE shuttle_routes SET is_featured = false, featured_expires_at = NULL, updated_at = NOW() WHERE id = ${listingId}::uuid;`;
        else if (op === 'BOOST') await sql`UPDATE shuttle_routes SET last_boosted_at = NOW(), updated_at = NOW() WHERE id = ${listingId}::uuid;`;
        else if (op === 'PIN_TOP_TRUSTED') {
          await sql`UPDATE shuttle_routes SET is_top_trusted = false, top_trusted_pinned_at = NULL WHERE COALESCE(is_top_trusted, false) = true;`;
          await sql`UPDATE shuttle_routes SET is_top_trusted = true, top_trusted_pinned_at = NOW(), moderation_status = 'APPROVED', is_active = true, updated_at = NOW() WHERE id = ${listingId}::uuid;`;
        } else if (op === 'UNPIN_TOP_TRUSTED') {
          await sql`UPDATE shuttle_routes SET is_top_trusted = false, top_trusted_pinned_at = NULL, updated_at = NOW() WHERE id = ${listingId}::uuid;`;
        }
      } else if (category === 'SHIFTING') {
        if (op === 'DELETE') await sql`DELETE FROM mover_listings WHERE id = ${listingId}::uuid;`;
        else if (op === 'APPROVE') await sql`UPDATE mover_listings SET moderation_status = 'APPROVED', is_paused = false, moderation_note = NULL, approved_by_name = ${staffName}, approved_by_role = ${session.role}, approved_at = NOW(), updated_at = NOW() WHERE id = ${listingId}::uuid;`;
        else if (op === 'REJECT') await sql`UPDATE mover_listings SET moderation_status = 'REJECTED', is_paused = true, is_top_trusted = false, is_featured = false, moderation_note = ${rejectReason}, approved_by_name = ${staffName}, approved_by_role = ${session.role}, approved_at = NOW(), updated_at = NOW() WHERE id = ${listingId}::uuid;`;
        else if (op === 'PAUSE') await sql`UPDATE mover_listings SET is_paused = true, updated_at = NOW() WHERE id = ${listingId}::uuid;`;
        else if (op === 'RESUME') await sql`UPDATE mover_listings SET is_paused = false, updated_at = NOW() WHERE id = ${listingId}::uuid;`;
        else if (op === 'FEATURE') await sql`UPDATE mover_listings SET is_featured = true, featured_activated_at = NOW(), featured_expires_at = ${featExpIso}::timestamptz, updated_at = NOW() WHERE id = ${listingId}::uuid;`;
        else if (op === 'UNFEATURE') await sql`UPDATE mover_listings SET is_featured = false, featured_expires_at = NULL, updated_at = NOW() WHERE id = ${listingId}::uuid;`;
        else if (op === 'BOOST') await sql`UPDATE mover_listings SET last_boosted_at = NOW(), updated_at = NOW() WHERE id = ${listingId}::uuid;`;
        else if (op === 'PIN_TOP_TRUSTED') {
          await sql`UPDATE mover_listings SET is_top_trusted = false, top_trusted_pinned_at = NULL WHERE COALESCE(is_top_trusted, false) = true;`;
          await sql`UPDATE mover_listings SET is_top_trusted = true, top_trusted_pinned_at = NOW(), moderation_status = 'APPROVED', is_paused = false, updated_at = NOW() WHERE id = ${listingId}::uuid;`;
        } else if (op === 'UNPIN_TOP_TRUSTED') {
          await sql`UPDATE mover_listings SET is_top_trusted = false, top_trusted_pinned_at = NULL, updated_at = NOW() WHERE id = ${listingId}::uuid;`;
        }
      }

      await logAuditEvent({
        actorId: session.id,
        actorRole: session.role,
        actionType: `CONCIERGE_LISTING_${op}`,
        targetResource: category,
        resourceId: listingId,
        ipAddress: getClientIp(req),
        stateDelta: { listingId, category, op, ownerId },
      }).catch(() => {});

      return NextResponse.json({ success: true, listingId, operation: op }, { headers: NO_STORE_HEADERS });
    }

    return jsonError('Unsupported concierge action.', 400);
  } catch (error) {
    return safeApiError(error, 'Concierge operation failed.');
  }
}

