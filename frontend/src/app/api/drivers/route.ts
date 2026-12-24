import { NextRequest, NextResponse } from 'next/server';
import { encryptPii, decryptPii } from '@/lib/piiCrypto';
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
  parseEnum,
  maskSensitiveDocNumber,
} from '@/lib/apiSecurity';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, max-age=0',
  Pragma: 'no-cache',
};

const VALID_DUTY_STATUSES = ['AVAILABLE', 'BUSY', 'ON_TRIP', 'OFFLINE'] as const;
let ensuredChauffeurMetaCol = false;

/**
 * GET /api/drivers - Fetch chauffeur / driver profiles from Neon DB (masks CNIC & license publicly)
 */
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const city = searchParams.get('city') ? sanitizePlainText(searchParams.get('city'), 50) : null;
    const userId = searchParams.get('userId');
    const modFilter = searchParams.get('status') ? sanitizePlainText(searchParams.get('status'), 30).toUpperCase() : null;
    const requestedIncludePaused = searchParams.get('includePaused') === 'true';

    if (userId && !isValidUuid(userId)) {
      return jsonError('Invalid userId UUID format.', 400);
    }

    const session = await getSessionFromRequest(req);
    const isStaff = session?.role === 'SUPER_ADMIN' || session?.role === 'AGENT';
    const isOwnerQuery = Boolean(userId && session?.id === userId);
    const canSeePaused = isStaff || isOwnerQuery;
    const includePaused = requestedIncludePaused && canSeePaused;

    const publicCacheKey =
      !session && !userId && !includePaused && !modFilter
        ? `drivers:${(city || 'ALL').toLowerCase()}`
        : null;
    if (publicCacheKey) {
      const cached = readPublicFeedCache<any>(publicCacheKey);
      if (cached) {
        return NextResponse.json(cached, { headers: NO_STORE_HEADERS });
      }
    }

    const sql = getNeonSqlClient();
    if (!ensuredChauffeurMetaCol) {
      await sql`ALTER TABLE chauffeur_profiles ADD COLUMN IF NOT EXISTS service_metadata JSONB DEFAULT '{}'::jsonb;`.catch(() => {});
      ensuredChauffeurMetaCol = true;
    }
    await syncFeaturedColumnsAndExpiry(sql, 'chauffeur_profiles');

    let rows;
    if (userId) {
      rows = await sql`
        SELECT
          c.id, c.user_id, c.city, c.experience_years, c.languages,
          c.hourly_rate_pkr, c.daily_12h_rate_pkr, c.outstation_daily_rate_pkr,
          c.monthly_rate_pkr, c.duty_status, c.verified_chauffeur,
          COALESCE(c.moderation_status, 'APPROVED') as moderation_status, c.moderation_note, c.approved_by_name, c.approved_by_role, c.approved_at,
          COALESCE(c.is_featured, false) as is_featured, c.featured_activated_at, c.featured_expires_at,
          c.last_boosted_at, COALESCE(c.weekly_boosts_used, 0) as weekly_boosts_used, c.boost_window_started_at,
          COALESCE(c.is_top_trusted, false) as is_top_trusted, c.top_trusted_pinned_at,
          COALESCE(c.full_name, u.full_name, 'Chauffeur') as name,
          c.full_name, COALESCE(c.phone, u.phone) as driver_phone,
          c.rating, c.vehicle_expertise, c.is_paused, c.bio,
          c.operating_cities, c.unavailable_dates,
          c.with_customer_car, c.outstation_available,
          c.cnic_number, c.license_number, c.license_category,
          COALESCE(c.service_metadata, '{}'::jsonb) as service_metadata,
          COALESCE(c.image_gallery, '{}') as image_gallery,
          c.created_at, c.updated_at, c.user_id as partner_id,
          COALESCE(u.business_name, u.full_name, c.full_name, 'Captain') as partner_name,
          u.full_name as partner_contact_name, u.business_name,
          CASE WHEN ${isStaff} THEN u.email ELSE NULL END as partner_email,
          COALESCE(u.phone, c.phone) as partner_phone,
          u.kyc_status, u.is_blocked,
          COALESCE(sub.subscription_status, 'UNSUBSCRIBED') as subscription_status,
          sub.subscription_plan_name,
          sub.subscription_expires_at,
          sub.subscription_amount_pkr,
          sub.subscription_payment_mode,
          COALESCE(sub.partner_featured_quota, 0) as partner_featured_quota,
          COALESCE(sub.partner_verified_badge, false) as partner_verified_badge,
          COALESCE(sub.is_verified_partner, false) as is_verified_partner,
          COALESCE(sub.weekly_boost_quota, 0) as weekly_boost_quota
        FROM chauffeur_profiles c
        LEFT JOIN users u ON u.id = c.user_id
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
          WHERE s.user_id = c.user_id
            AND COALESCE(s.purchase_type, 'SUBSCRIPTION') <> 'FEATURED_ADDON'
          ORDER BY (s.status = 'ACTIVE' AND (s.expires_at IS NULL OR s.expires_at > NOW())) DESC, (s.status = 'ACTIVE') DESC, s.expires_at DESC NULLS LAST, s.created_at DESC
          LIMIT 1
        ) sub ON true
        WHERE (c.user_id = ${userId}::uuid OR c.id = ${userId}::uuid)
          AND (${canSeePaused} OR (COALESCE(c.is_paused, false) = false AND COALESCE(c.moderation_status, 'APPROVED') = 'APPROVED' AND COALESCE(u.is_blocked, false) = false))
        ORDER BY COALESCE(c.is_top_trusted, false) DESC, COALESCE(c.is_featured, false) DESC, COALESCE(c.last_boosted_at, c.featured_activated_at) DESC NULLS LAST, c.created_at DESC;
      `;
    } else if (city && city !== 'All Cities' && city !== 'All') {
      rows = await sql`
        SELECT
          c.id, c.user_id, c.city, c.experience_years, c.languages,
          c.hourly_rate_pkr, c.daily_12h_rate_pkr, c.outstation_daily_rate_pkr,
          c.monthly_rate_pkr, c.duty_status, c.verified_chauffeur,
          COALESCE(c.moderation_status, 'APPROVED') as moderation_status, c.moderation_note, c.approved_by_name, c.approved_by_role, c.approved_at,
          COALESCE(c.is_featured, false) as is_featured, c.featured_activated_at, c.featured_expires_at,
          c.last_boosted_at, COALESCE(c.weekly_boosts_used, 0) as weekly_boosts_used, c.boost_window_started_at,
          COALESCE(c.is_top_trusted, false) as is_top_trusted, c.top_trusted_pinned_at,
          COALESCE(c.full_name, u.full_name, 'Chauffeur') as name,
          c.full_name, COALESCE(c.phone, u.phone) as driver_phone,
          c.rating, c.vehicle_expertise, c.is_paused, c.bio,
          c.operating_cities, c.unavailable_dates,
          c.with_customer_car, c.outstation_available,
          c.cnic_number, c.license_number, c.license_category,
          COALESCE(c.service_metadata, '{}'::jsonb) as service_metadata,
          COALESCE(c.image_gallery, '{}') as image_gallery,
          c.created_at, c.updated_at, c.user_id as partner_id,
          COALESCE(u.business_name, u.full_name, c.full_name, 'Captain') as partner_name,
          u.full_name as partner_contact_name, u.business_name,
          CASE WHEN ${isStaff} THEN u.email ELSE NULL END as partner_email,
          COALESCE(u.phone, c.phone) as partner_phone,
          u.kyc_status, u.is_blocked,
          COALESCE(sub.subscription_status, 'UNSUBSCRIBED') as subscription_status,
          sub.subscription_plan_name,
          sub.subscription_expires_at,
          sub.subscription_amount_pkr,
          sub.subscription_payment_mode,
          COALESCE(sub.partner_featured_quota, 0) as partner_featured_quota,
          COALESCE(sub.partner_verified_badge, false) as partner_verified_badge,
          COALESCE(sub.is_verified_partner, false) as is_verified_partner
        FROM chauffeur_profiles c
        LEFT JOIN users u ON u.id = c.user_id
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
          WHERE s.user_id = c.user_id
            AND COALESCE(s.purchase_type, 'SUBSCRIPTION') <> 'FEATURED_ADDON'
          ORDER BY (s.status = 'ACTIVE' AND (s.expires_at IS NULL OR s.expires_at > NOW())) DESC, (s.status = 'ACTIVE') DESC, s.expires_at DESC NULLS LAST, s.created_at DESC
          LIMIT 1
        ) sub ON true
        WHERE (${includePaused} OR (COALESCE(c.is_paused, false) = false AND COALESCE(c.moderation_status, 'APPROVED') = 'APPROVED' AND COALESCE(u.is_blocked, false) = false))
          AND (${!modFilter} OR COALESCE(c.moderation_status, 'APPROVED') = ${modFilter || ''})
          AND LOWER(c.city) = LOWER(${city})
        ORDER BY COALESCE(c.is_top_trusted, false) DESC, COALESCE(c.is_featured, false) DESC, COALESCE(c.last_boosted_at, c.featured_activated_at) DESC NULLS LAST, c.created_at DESC
        LIMIT 100;
      `;
    } else {
      rows = await sql`
        SELECT
          c.id, c.user_id, c.city, c.experience_years, c.languages,
          c.hourly_rate_pkr, c.daily_12h_rate_pkr, c.outstation_daily_rate_pkr,
          c.monthly_rate_pkr, c.duty_status, c.verified_chauffeur,
          COALESCE(c.moderation_status, 'APPROVED') as moderation_status, c.moderation_note, c.approved_by_name, c.approved_by_role, c.approved_at,
          COALESCE(c.is_featured, false) as is_featured, c.featured_activated_at, c.featured_expires_at,
          c.last_boosted_at, COALESCE(c.weekly_boosts_used, 0) as weekly_boosts_used, c.boost_window_started_at,
          COALESCE(c.is_top_trusted, false) as is_top_trusted, c.top_trusted_pinned_at,
          COALESCE(c.full_name, u.full_name, 'Chauffeur') as name,
          c.full_name, COALESCE(c.phone, u.phone) as driver_phone,
          c.rating, c.vehicle_expertise, c.is_paused, c.bio,
          c.operating_cities, c.unavailable_dates,
          c.with_customer_car, c.outstation_available,
          c.cnic_number, c.license_number, c.license_category,
          COALESCE(c.service_metadata, '{}'::jsonb) as service_metadata,
          COALESCE(c.image_gallery, '{}') as image_gallery,
          c.created_at, c.updated_at, c.user_id as partner_id,
          COALESCE(u.business_name, u.full_name, c.full_name, 'Captain') as partner_name,
          u.full_name as partner_contact_name, u.business_name,
          CASE WHEN ${isStaff} THEN u.email ELSE NULL END as partner_email,
          COALESCE(u.phone, c.phone) as partner_phone,
          u.kyc_status, u.is_blocked,
          COALESCE(sub.subscription_status, 'UNSUBSCRIBED') as subscription_status,
          sub.subscription_plan_name,
          sub.subscription_expires_at,
          sub.subscription_amount_pkr,
          sub.subscription_payment_mode,
          COALESCE(sub.partner_featured_quota, 0) as partner_featured_quota,
          COALESCE(sub.partner_verified_badge, false) as partner_verified_badge,
          COALESCE(sub.is_verified_partner, false) as is_verified_partner
        FROM chauffeur_profiles c
        LEFT JOIN users u ON u.id = c.user_id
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
          WHERE s.user_id = c.user_id
            AND COALESCE(s.purchase_type, 'SUBSCRIPTION') <> 'FEATURED_ADDON'
          ORDER BY (s.status = 'ACTIVE' AND (s.expires_at IS NULL OR s.expires_at > NOW())) DESC, (s.status = 'ACTIVE') DESC, s.expires_at DESC NULLS LAST, s.created_at DESC
          LIMIT 1
        ) sub ON true
        WHERE (${includePaused} OR (COALESCE(c.is_paused, false) = false AND COALESCE(c.moderation_status, 'APPROVED') = 'APPROVED' AND COALESCE(u.is_blocked, false) = false))
          AND (${!modFilter} OR COALESCE(c.moderation_status, 'APPROVED') = ${modFilter || ''})
        ORDER BY COALESCE(c.is_top_trusted, false) DESC, COALESCE(c.is_featured, false) DESC, COALESCE(c.last_boosted_at, c.featured_activated_at) DESC NULLS LAST, c.created_at DESC
        LIMIT 100;
      `;
    }

    // Check which drivers the authenticated booker (CUSTOMER, LISTER with driver service, or PROVIDER) has a CONFIRMED/ACTIVE/COMPLETED booking with
    const unlockedDriverIds = new Set<string>();
    let hideDriverContactForSelfDriveOnlyLister = false;

    if (session && !isStaff && isValidUuid(session.id)) {
      if (session.role === 'LISTER') {
        const driverCapableCars = await sql`
          SELECT id FROM vehicle_listings
          WHERE owner_id = ${session.id}::uuid
            AND (
              COALESCE(with_driver, false) = true
              OR COALESCE(service_scope, '') IN ('WITH_DRIVER', 'BOTH')
              OR COALESCE(with_driver_rate_pkr, 0) > 0
            )
          LIMIT 1;
        `.catch(() => []);
        if (driverCapableCars.length === 0) {
          hideDriverContactForSelfDriveOnlyLister = true;
        }
      }

      if (!hideDriverContactForSelfDriveOnlyLister && ['CUSTOMER', 'LISTER', 'PROVIDER'].includes(session.role)) {
        const bookedRows = await sql`
          SELECT DISTINCT driver_id
          FROM bookings
          WHERE customer_id = ${session.id}::uuid
            AND driver_id IS NOT NULL
            AND booking_status IN ('CONFIRMED', 'ACTIVE', 'COMPLETED');
        `.catch(() => []);
        for (const b of bookedRows) {
          if (b.driver_id) unlockedDriverIds.add(String(b.driver_id));
        }
      }
    }

    const sanitizedDrivers = rows.map((d: any) => {
      const canSeeUnmasked =
        isStaff ||
        (session?.id && d.user_id === session.id) ||
        unlockedDriverIds.has(String(d.user_id));

      const meta = d.service_metadata && typeof d.service_metadata === 'object' ? d.service_metadata : {};
      return {
        ...d,
        service_metadata: meta,
        hourly_min_hours: meta.hourlyMinHours ?? 4,
        daily_8h_rate_pkr: meta.daily8hRatePkr ?? null,
        overtime_hourly_rate_pkr: meta.overtimeHourlyRatePkr ?? null,
        night_stay_allowance_pkr: meta.nightStayAllowancePkr ?? null,
        shift_start_time: meta.shiftStartTime ?? '08:00 AM',
        shift_end_time: meta.shiftEndTime ?? '08:00 PM',
        working_days: Array.isArray(meta.workingDays) ? meta.workingDays : null,
        hire_policy: meta.hirePolicy ?? 'REQUIRED_DETAILS',
        license_expiry: meta.licenseExpiry ?? null,
        driver_phone: hideDriverContactForSelfDriveOnlyLister ? '' : d.driver_phone,
        cnic_number: hideDriverContactForSelfDriveOnlyLister
          ? null
          : canSeeUnmasked
          ? decryptPii(d.cnic_number)
          : maskSensitiveDocNumber(decryptPii(d.cnic_number)),
        license_number: hideDriverContactForSelfDriveOnlyLister
          ? null
          : canSeeUnmasked
          ? decryptPii(d.license_number)
          : maskSensitiveDocNumber(decryptPii(d.license_number)),
      };
    });

    const payload = { success: true, drivers: sanitizedDrivers, count: sanitizedDrivers.length };
    if (publicCacheKey) {
      writePublicFeedCache(publicCacheKey, payload);
    }

    return NextResponse.json(payload, { headers: NO_STORE_HEADERS });
  } catch (error) {
    return safeApiError(error, 'Failed to fetch drivers.');
  }
}

/**
 * POST /api/drivers - Create or update chauffeur profile for logged-in driver
 */
export async function POST(req: NextRequest) {
  const csrfErr = validateCsrfOrigin(req);
  if (csrfErr) return csrfErr;

  const auth = await requireRoles(req, ['DRIVER', 'SUPER_ADMIN', 'AGENT']);
  if (auth.error) return auth.error;
  const { session } = auth;

  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return jsonError('Invalid JSON payload.', 400);
    }

    const {
      fullName,
      city,
      experienceYears,
      languages,
      hourlyRatePkr,
      daily12hRatePkr,
      outstationDailyRatePkr,
      monthlyRatePkr,
      dutyStatus,
      vehicleExpertise,
      phone,
      bio,
      operatingCities,
      unavailableDates,
      withCustomerCar,
      outstationAvailable,
      cnicNumber,
      licenseNumber,
      licenseCategory,
      licenseExpiry,
      hourlyMinHours,
      daily8hRatePkr,
      overtimeHourlyRatePkr,
      nightStayAllowancePkr,
      shiftStartTime,
      shiftEndTime,
      workingDays,
      hirePolicy,
      serviceMetadata,
      imageGallery,
    } = body as Record<string, unknown>;

    const buildMetadataPatch = (existingMeta?: Record<string, unknown> | null) => {
      const base: Record<string, unknown> =
        existingMeta && typeof existingMeta === 'object' && !Array.isArray(existingMeta)
          ? { ...existingMeta }
          : {};
      if (serviceMetadata && typeof serviceMetadata === 'object' && !Array.isArray(serviceMetadata)) {
        Object.assign(base, serviceMetadata);
      }
      if (hourlyMinHours !== undefined) {
        const v = parseIntInRange(hourlyMinHours, 1, 24);
        if (v !== null) base.hourlyMinHours = v;
      }
      if (daily8hRatePkr !== undefined) {
        const v = parseNonNegativeNumber(daily8hRatePkr, 500_000);
        if (v !== null) base.daily8hRatePkr = v;
      }
      if (overtimeHourlyRatePkr !== undefined) {
        const v = parseNonNegativeNumber(overtimeHourlyRatePkr, 100_000);
        if (v !== null) base.overtimeHourlyRatePkr = v;
      }
      if (nightStayAllowancePkr !== undefined) {
        const v = parseNonNegativeNumber(nightStayAllowancePkr, 100_000);
        if (v !== null) base.nightStayAllowancePkr = v;
      }
      if (shiftStartTime !== undefined) {
        base.shiftStartTime = sanitizePlainText(shiftStartTime, 30);
      }
      if (shiftEndTime !== undefined) {
        base.shiftEndTime = sanitizePlainText(shiftEndTime, 30);
      }
      if (Array.isArray(workingDays)) {
        base.workingDays = workingDays.map((d) => sanitizePlainText(d, 20)).filter(Boolean).slice(0, 7);
      }
      if (hirePolicy !== undefined && ['REQUIRED_DETAILS', 'DIRECT_CONTACT'].includes(String(hirePolicy))) {
        base.hirePolicy = String(hirePolicy);
      }
      if (licenseExpiry !== undefined) {
        base.licenseExpiry = licenseExpiry ? sanitizePlainText(licenseExpiry, 30) : null;
      }
      return base;
    };

    const parsedExp = experienceYears !== undefined ? parseIntInRange(experienceYears, 0, 60) : 5;
    if (parsedExp === null) {
      return jsonError('experienceYears must be an integer between 0 and 60.', 400);
    }

    const parsedHourly = hourlyRatePkr !== undefined ? parsePositiveNumber(hourlyRatePkr, 100_000) : 600;
    const parsedDaily = daily12hRatePkr !== undefined ? parsePositiveNumber(daily12hRatePkr, 500_000) : 3000;
    const parsedOutstation = outstationDailyRatePkr !== undefined ? parsePositiveNumber(outstationDailyRatePkr, 500_000) : 4000;
    const parsedMonthly = monthlyRatePkr !== undefined && monthlyRatePkr !== null ? parseNonNegativeNumber(monthlyRatePkr, 5_000_000) : 45000;

    if (parsedHourly === null || parsedDaily === null || parsedOutstation === null || parsedMonthly === null) {
      return jsonError('Driver rates must be valid positive numbers.', 400);
    }

    const cleanDuty = dutyStatus ? parseEnum(dutyStatus, VALID_DUTY_STATUSES) : 'AVAILABLE';
    if (!cleanDuty) {
      return jsonError('Invalid dutyStatus.', 400);
    }

    const cleanLangs = Array.isArray(languages)
      ? languages.map((l) => sanitizePlainText(l, 30)).filter(Boolean).slice(0, 10)
      : null;
    const cleanExpertise = Array.isArray(vehicleExpertise)
      ? vehicleExpertise.map((e) => sanitizePlainText(e, 40)).filter(Boolean).slice(0, 15)
      : null;
    const cleanOpCities = Array.isArray(operatingCities)
      ? operatingCities.map((c) => sanitizePlainText(c, 50)).filter(Boolean).slice(0, 20)
      : null;
    const cleanUnavailable = Array.isArray(unavailableDates)
      ? unavailableDates.map((d) => sanitizePlainText(d, 30)).filter(Boolean).slice(0, 365)
      : null;

    const sql = getNeonSqlClient();
    await sql`ALTER TABLE chauffeur_profiles ADD COLUMN IF NOT EXISTS service_metadata JSONB DEFAULT '{}'::jsonb;`.catch(() => {});
    await syncFeaturedColumnsAndExpiry(sql, 'chauffeur_profiles');
    const existing = await sql`SELECT id, COALESCE(moderation_status, 'APPROVED') as moderation_status, COALESCE(image_gallery, '{}') as image_gallery, COALESCE(service_metadata, '{}'::jsonb) as service_metadata FROM chauffeur_profiles WHERE user_id = ${session.id}::uuid LIMIT 1`;

    if (existing.length > 0) {
      let nextGallery: string[] | null = null;
      const existingPhotos = Array.isArray(existing[0].image_gallery) ? existing[0].image_gallery.filter(Boolean) : [];
      if (imageGallery !== undefined) {
        const gCheck = validateAndSanitizeImageGallery(imageGallery, {
          min: 1,
          max: 5,
          label: 'driver / duty vehicle picture',
        });
        if (!gCheck.ok) {
          return jsonError(gCheck.error, 400);
        }
        nextGallery = await externalizeInlineBase64Images(gCheck.images, 'safarpk/vehicles');
      } else if (existingPhotos.length === 0 && hirePolicy === undefined && shiftStartTime === undefined && shiftEndTime === undefined && workingDays === undefined && cnicNumber === undefined && licenseNumber === undefined && licenseCategory === undefined && licenseExpiry === undefined) {
        return jsonError('Please upload at least 1 driver / duty vehicle picture (up to 5 pictures allowed, max 3MB each).', 400);
      }

      const mergedMeta = buildMetadataPatch(existing[0].service_metadata);

      const updated = await sql`
        UPDATE chauffeur_profiles
        SET
          full_name = COALESCE(${fullName ? sanitizePlainText(fullName, 150) : null}, full_name),
          city = COALESCE(${city ? sanitizePlainText(city, 50) : null}, city),
          experience_years = COALESCE(${experienceYears !== undefined ? parsedExp : null}, experience_years),
          languages = COALESCE(${cleanLangs}, languages),
          hourly_rate_pkr = COALESCE(${hourlyRatePkr !== undefined ? parsedHourly : null}, hourly_rate_pkr),
          daily_12h_rate_pkr = COALESCE(${daily12hRatePkr !== undefined ? parsedDaily : null}, daily_12h_rate_pkr),
          outstation_daily_rate_pkr = COALESCE(${outstationDailyRatePkr !== undefined ? parsedOutstation : null}, outstation_daily_rate_pkr),
          monthly_rate_pkr = COALESCE(${monthlyRatePkr !== undefined ? parsedMonthly : null}, monthly_rate_pkr),
          duty_status = COALESCE(${dutyStatus ? cleanDuty : null}, duty_status),
          vehicle_expertise = COALESCE(${cleanExpertise}, vehicle_expertise),
          phone = COALESCE(${phone ? sanitizePlainText(phone, 30) : null}, phone),
          bio = COALESCE(${bio !== undefined ? sanitizePlainText(bio, 1500) : null}, bio),
          operating_cities = COALESCE(${cleanOpCities}, operating_cities),
          unavailable_dates = COALESCE(${cleanUnavailable}, unavailable_dates),
          with_customer_car = COALESCE(${typeof withCustomerCar === 'boolean' ? withCustomerCar : null}, with_customer_car),
          outstation_available = COALESCE(${typeof outstationAvailable === 'boolean' ? outstationAvailable : null}, outstation_available),
          cnic_number = COALESCE(${cnicNumber ? encryptPii(sanitizePlainText(cnicNumber, 30)) : null}, cnic_number),
          license_number = COALESCE(${licenseNumber ? encryptPii(sanitizePlainText(licenseNumber, 50)) : null}, license_number),
          license_category = COALESCE(${licenseCategory ? sanitizePlainText(licenseCategory, 20) : null}, license_category),
          service_metadata = ${JSON.stringify(mergedMeta)}::jsonb,
          image_gallery = COALESCE(${nextGallery}::text[], image_gallery),
          moderation_note = CASE WHEN moderation_status = 'REJECTED' THEN NULL ELSE moderation_note END,
          created_at = CASE WHEN moderation_status = 'REJECTED' THEN NOW() ELSE created_at END,
          moderation_status = CASE WHEN moderation_status = 'REJECTED' THEN 'PENDING_APPROVAL' ELSE moderation_status END,
          updated_at = NOW()
        WHERE id = ${existing[0].id}
        RETURNING *;
      `;
      const row = updated[0];
      return NextResponse.json(
        {
          success: true,
          driver: {
            ...row,
            cnic_number: decryptPii(row.cnic_number),
            license_number: decryptPii(row.license_number),
          },
        },
        { headers: NO_STORE_HEADERS }
      );
    }

    let cleanCreateImages: string[] = [];
    if (imageGallery !== undefined) {
      const createGalleryCheck = validateAndSanitizeImageGallery(imageGallery, {
        min: 1,
        max: 5,
        label: 'driver / duty vehicle picture',
      });
      if (!createGalleryCheck.ok) {
        return jsonError(createGalleryCheck.error, 400);
      }
      cleanCreateImages = await externalizeInlineBase64Images(createGalleryCheck.images, 'safarpk/vehicles');
    } else if (hirePolicy === undefined && shiftStartTime === undefined && shiftEndTime === undefined && workingDays === undefined && cnicNumber === undefined && licenseNumber === undefined && licenseCategory === undefined && licenseExpiry === undefined) {
      return jsonError('Please upload at least 1 driver / duty vehicle picture (up to 5 pictures allowed, max 3MB each).', 400);
    }

    const gate = await resolvePartnerSubmitGate(sql, session.id, session.role);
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

    const initialMeta = buildMetadataPatch({});

    const inserted = await sql`
      INSERT INTO chauffeur_profiles (
        user_id, full_name, phone, city, experience_years, languages,
        hourly_rate_pkr, daily_12h_rate_pkr, outstation_daily_rate_pkr, monthly_rate_pkr,
        duty_status, verified_chauffeur, vehicle_expertise, bio, operating_cities,
        unavailable_dates, with_customer_car, outstation_available,
        cnic_number, license_number, license_category, service_metadata, image_gallery, rating, is_paused,
        moderation_status, is_featured, featured_activated_at, featured_expires_at
      ) VALUES (
        ${session.id}::uuid,
        ${sanitizePlainText(fullName, 150) || session.name},
        ${sanitizePlainText(phone, 30) || session.phone},
        ${sanitizePlainText(city, 50) || session.city || 'Karachi'},
        ${parsedExp},
        ${cleanLangs || ['Urdu', 'English']},
        ${parsedHourly},
        ${parsedDaily},
        ${parsedOutstation},
        ${parsedMonthly},
        ${cleanDuty},
        false,
        ${cleanExpertise || ['Sedan', 'SUV']},
        ${bio ? sanitizePlainText(bio, 1500) : null},
        ${cleanOpCities || [sanitizePlainText(city, 50) || session.city || 'Karachi']},
        ${cleanUnavailable || []},
        ${typeof withCustomerCar === 'boolean' ? withCustomerCar : true},
        ${typeof outstationAvailable === 'boolean' ? outstationAvailable : true},
        ${cnicNumber ? encryptPii(sanitizePlainText(cnicNumber, 30)) : null},
        ${licenseNumber ? encryptPii(sanitizePlainText(licenseNumber, 50)) : null},
        ${licenseCategory ? sanitizePlainText(licenseCategory, 20) : null},
        ${JSON.stringify(initialMeta)}::jsonb,
        ${cleanCreateImages},
        4.8,
        ${gate.isPausedOnCreate},
        ${gate.moderationStatus},
        ${isFeaturedNow},
        ${featuredActivatedAt}::timestamptz,
        ${featuredExpiresAt}::timestamptz
      )
      RETURNING *;
    `;

    invalidatePublicFeedCache('drivers:');
    const insRow = inserted[0];
    return NextResponse.json(
      {
        success: true,
        driver: {
          ...insRow,
          cnic_number: decryptPii(insRow.cnic_number),
          license_number: decryptPii(insRow.license_number),
        },
      },
      { status: 201, headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    return safeApiError(error, 'Failed to save driver profile.');
  }
}

/**
 * PATCH /api/drivers - Update driver duty status, rates, or pause state
 */
export async function PATCH(req: NextRequest) {
  const csrfErr = validateCsrfOrigin(req);
  if (csrfErr) return csrfErr;

  const auth = await requireRoles(req, ['DRIVER', 'SUPER_ADMIN', 'AGENT']);
  if (auth.error) return auth.error;
  const { session } = auth;

  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return jsonError('Invalid JSON payload.', 400);
    }

    const {
      id,
      fullName,
      phone,
      city,
      operatingCities,
      cnicNumber,
      licenseNumber,
      licenseCategory,
      licenseExpiry,
      hourlyMinHours,
      daily8hRatePkr,
      overtimeHourlyRatePkr,
      nightStayAllowancePkr,
      shiftStartTime,
      shiftEndTime,
      workingDays,
      hirePolicy,
      serviceMetadata,
      dutyStatus,
      isPaused,
      isFeatured,
      verifiedChauffeur,
      moderationStatus,
      moderationNote,
      hourlyRatePkr,
      daily12hRatePkr,
      outstationDailyRatePkr,
      monthlyRatePkr,
      unavailableDates,
      bio,
      imageGallery,
    } = body as Record<string, unknown>;

    let nextPatchGallery: string[] | null = null;
    if (imageGallery !== undefined) {
      const gCheck = validateAndSanitizeImageGallery(imageGallery, {
        min: 1,
        max: 5,
        label: 'driver / duty vehicle picture',
      });
      if (!gCheck.ok) {
        return jsonError(gCheck.error, 400);
      }
      nextPatchGallery = gCheck.images;
    }

    if (id !== undefined && !isValidUuid(id)) {
      return jsonError('Invalid driver profile UUID.', 400);
    }

    let cleanDuty: string | null = null;
    if (dutyStatus !== undefined) {
      cleanDuty = parseEnum(dutyStatus, VALID_DUTY_STATUSES);
      if (!cleanDuty) {
        return jsonError('Invalid dutyStatus.', 400);
      }
    }

    const isAdmin = session.role === 'SUPER_ADMIN' || session.role === 'AGENT';
    const sql = getNeonSqlClient();
    await sql`ALTER TABLE chauffeur_profiles ADD COLUMN IF NOT EXISTS service_metadata JSONB DEFAULT '{}'::jsonb;`.catch(() => {});
    await syncFeaturedColumnsAndExpiry(sql, 'chauffeur_profiles');

    if ((body as Record<string, unknown>).boostAction === true) {
      let targetId = id ? String(id) : '';
      if (!targetId) {
        const own = await sql`SELECT id FROM chauffeur_profiles WHERE user_id = ${session.id}::uuid LIMIT 1;`;
        targetId = own[0]?.id ? String(own[0].id) : '';
      }
      if (!targetId) return jsonError('Driver profile not found.', 404);
      const bRes = await boostPartnerFeaturedListing(sql, 'chauffeur_profiles', targetId, session.id);
      if (!bRes.ok) return jsonError(bRes.error, bRes.status);
      return NextResponse.json(
        {
          success: true,
          driver: bRes.row,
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
        const qCheck = await checkPartnerFeaturedQuota(sql, session.id, id ? String(id) : undefined);
        if (!qCheck.ok) {
          return jsonError(qCheck.error, qCheck.status);
        }
        const featRows = await sql`
          UPDATE chauffeur_profiles
          SET is_featured = true,
              featured_activated_at = COALESCE(featured_activated_at, NOW()),
              featured_expires_at = ${qCheck.featuredExpiresAtIso}::timestamptz,
              updated_at = NOW()
          WHERE ((${Boolean(id)} AND id = ${id ? String(id) : null}::uuid) OR (${!id} AND user_id = ${session.id}::uuid))
            AND user_id = ${session.id}::uuid
          RETURNING *;
        `;
        if (featRows.length === 0) return jsonError('Driver profile not found or unauthorized.', 404);
        return NextResponse.json({ success: true, driver: featRows[0] }, { headers: NO_STORE_HEADERS });
      } else {
        const unfeatRows = await sql`
          UPDATE chauffeur_profiles
          SET is_featured = false, updated_at = NOW()
          WHERE ((${Boolean(id)} AND id = ${id ? String(id) : null}::uuid) OR (${!id} AND user_id = ${session.id}::uuid))
            AND user_id = ${session.id}::uuid
          RETURNING *;
        `;
        if (unfeatRows.length === 0) return jsonError('Driver profile not found or unauthorized.', 404);
        return NextResponse.json({ success: true, driver: unfeatRows[0] }, { headers: NO_STORE_HEADERS });
      }
    }

    const cleanUnavailable = Array.isArray(unavailableDates)
      ? unavailableDates.map((d) => sanitizePlainText(d, 30)).filter(Boolean).slice(0, 365)
      : null;

    const isPartnerContentEdit =
      !isAdmin &&
      (fullName !== undefined ||
        phone !== undefined ||
        city !== undefined ||
        operatingCities !== undefined ||
        cnicNumber !== undefined ||
        licenseNumber !== undefined ||
        licenseCategory !== undefined ||
        hourlyRatePkr !== undefined ||
        daily12hRatePkr !== undefined ||
        outstationDailyRatePkr !== undefined ||
        monthlyRatePkr !== undefined ||
        bio !== undefined ||
        imageGallery !== undefined);
    const resubmitRequested = Boolean((body as Record<string, unknown>).resubmitForApproval);

    const resubmit = await resolvePartnerEditModeration(sql, {
      table: 'chauffeur_profiles',
      listingId: id ? String(id) : null,
      userId: session.id,
      userRole: session.role,
      isContentEdit: isPartnerContentEdit,
      resubmitRequested,
      listingTitle: fullName ? sanitizePlainText(fullName, 120) : session.name || 'Captain Profile',
    });
    if (!resubmit.ok) {
      return jsonError(resubmit.error || 'Could not re-submit driver profile.', resubmit.status || 403);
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

    const cleanOpCities = Array.isArray(operatingCities)
      ? operatingCities.map((c) => sanitizePlainText(c, 50)).filter(Boolean)
      : null;

    if (adminModStatus === 'APPROVED' || (resolvedPause === false && !resubmit.shouldResubmit)) {
      const ownerSubCheck = await sql`
        SELECT u.role, s.status, s.expires_at
        FROM chauffeur_profiles c
        LEFT JOIN users u ON u.id = c.user_id
        LEFT JOIN LATERAL (
          SELECT status, expires_at
          FROM user_subscriptions
          WHERE user_id = c.user_id
            AND COALESCE(purchase_type, 'SUBSCRIPTION') <> 'FEATURED_ADDON'
          ORDER BY (status = 'ACTIVE' AND (expires_at IS NULL OR expires_at > NOW())) DESC, (status = 'ACTIVE') DESC, expires_at DESC NULLS LAST, created_at DESC
          LIMIT 1
        ) s ON true
        WHERE ((${Boolean(id)} AND c.id = ${id ? String(id) : null}::uuid) OR (${!id} AND c.user_id = ${session.id}::uuid))
        LIMIT 1;
      `;
      if (ownerSubCheck.length > 0) {
        const ow = ownerSubCheck[0];
        const isStaffOwner = ow.role === 'SUPER_ADMIN' || ow.role === 'AGENT';
        const hasActiveSub =
          ow.status === 'ACTIVE' && (!ow.expires_at || new Date(ow.expires_at) > new Date());
        if (!isStaffOwner && !hasActiveSub) {
          return jsonError(
            `Cannot publish or unpause driver profile: Partner subscription is ${ow.status || 'UNSUBSCRIBED'} (not ACTIVE). Activate or extend package first.`,
            403
          );
        }
      }
    }

    const hasMetaPatch =
      serviceMetadata !== undefined ||
      hourlyMinHours !== undefined ||
      daily8hRatePkr !== undefined ||
      overtimeHourlyRatePkr !== undefined ||
      nightStayAllowancePkr !== undefined ||
      shiftStartTime !== undefined ||
      shiftEndTime !== undefined ||
      workingDays !== undefined ||
      hirePolicy !== undefined ||
      licenseExpiry !== undefined;

    let metaPatchJson: string | null = null;
    if (hasMetaPatch) {
      const metaPatch: Record<string, unknown> = {};
      if (serviceMetadata && typeof serviceMetadata === 'object' && !Array.isArray(serviceMetadata)) {
        Object.assign(metaPatch, serviceMetadata);
      }
      if (hourlyMinHours !== undefined) {
        const v = parseIntInRange(hourlyMinHours, 1, 24);
        if (v !== null) metaPatch.hourlyMinHours = v;
      }
      if (daily8hRatePkr !== undefined) {
        const v = parseNonNegativeNumber(daily8hRatePkr, 500_000);
        if (v !== null) metaPatch.daily8hRatePkr = v;
      }
      if (overtimeHourlyRatePkr !== undefined) {
        const v = parseNonNegativeNumber(overtimeHourlyRatePkr, 100_000);
        if (v !== null) metaPatch.overtimeHourlyRatePkr = v;
      }
      if (nightStayAllowancePkr !== undefined) {
        const v = parseNonNegativeNumber(nightStayAllowancePkr, 100_000);
        if (v !== null) metaPatch.nightStayAllowancePkr = v;
      }
      if (shiftStartTime !== undefined) {
        metaPatch.shiftStartTime = sanitizePlainText(shiftStartTime, 30);
      }
      if (shiftEndTime !== undefined) {
        metaPatch.shiftEndTime = sanitizePlainText(shiftEndTime, 30);
      }
      if (Array.isArray(workingDays)) {
        metaPatch.workingDays = workingDays.map((d) => sanitizePlainText(d, 20)).filter(Boolean).slice(0, 7);
      }
      if (hirePolicy !== undefined && ['REQUIRED_DETAILS', 'DIRECT_CONTACT'].includes(String(hirePolicy))) {
        metaPatch.hirePolicy = String(hirePolicy);
      }
      if (licenseExpiry !== undefined) {
        metaPatch.licenseExpiry = licenseExpiry ? sanitizePlainText(licenseExpiry, 30) : null;
      }
      metaPatchJson = JSON.stringify(metaPatch);
    }

    const updated = await sql`
      UPDATE chauffeur_profiles
      SET
        full_name = COALESCE(${fullName !== undefined ? sanitizePlainText(fullName, 150) : null}, full_name),
        phone = COALESCE(${phone !== undefined ? sanitizePlainText(phone, 30) : null}, phone),
        city = COALESCE(${city !== undefined ? sanitizePlainText(city, 50) : null}, city),
        operating_cities = COALESCE(${cleanOpCities}, operating_cities),
        cnic_number = COALESCE(${cnicNumber !== undefined ? (cnicNumber ? encryptPii(sanitizePlainText(cnicNumber, 30)) : '') : null}, cnic_number),
        license_number = COALESCE(${licenseNumber !== undefined ? (licenseNumber ? encryptPii(sanitizePlainText(licenseNumber, 50)) : '') : null}, license_number),
        license_category = COALESCE(${licenseCategory !== undefined ? sanitizePlainText(licenseCategory, 20) : null}, license_category),
        service_metadata = CASE
          WHEN ${metaPatchJson !== null} THEN COALESCE(service_metadata, '{}'::jsonb) || ${metaPatchJson}::jsonb
          ELSE COALESCE(service_metadata, '{}'::jsonb)
        END,
        duty_status = COALESCE(${cleanDuty}, duty_status),
        is_paused = COALESCE(${resolvedPause}, is_paused),
        moderation_status = COALESCE(${cleanModStatus}, moderation_status),
        moderation_note = CASE WHEN ${clearModNote} THEN NULL ELSE COALESCE(${cleanModNote}, moderation_note) END,
        approved_by_name = CASE WHEN ${Boolean(adminModStatus)} THEN ${session.name || session.role} ELSE approved_by_name END,
        approved_by_role = CASE WHEN ${Boolean(adminModStatus)} THEN ${session.role} ELSE approved_by_role END,
        approved_at = CASE WHEN ${Boolean(adminModStatus)} THEN NOW() ELSE approved_at END,
        created_at = CASE WHEN ${resubmit.resetCreatedAt} THEN NOW() ELSE created_at END,
        verified_chauffeur = COALESCE(${isAdmin && typeof verifiedChauffeur === 'boolean' ? verifiedChauffeur : null}, verified_chauffeur),
        hourly_rate_pkr = COALESCE(${hourlyRatePkr !== undefined ? parsePositiveNumber(hourlyRatePkr, 100_000) : null}, hourly_rate_pkr),
        daily_12h_rate_pkr = COALESCE(${daily12hRatePkr !== undefined ? parsePositiveNumber(daily12hRatePkr, 500_000) : null}, daily_12h_rate_pkr),
        outstation_daily_rate_pkr = COALESCE(${outstationDailyRatePkr !== undefined ? parsePositiveNumber(outstationDailyRatePkr, 500_000) : null}, outstation_daily_rate_pkr),
        monthly_rate_pkr = COALESCE(${monthlyRatePkr !== undefined ? parseNonNegativeNumber(monthlyRatePkr, 5_000_000) : null}, monthly_rate_pkr),
        unavailable_dates = COALESCE(${cleanUnavailable}, unavailable_dates),
        bio = COALESCE(${bio !== undefined ? sanitizePlainText(bio, 1500) : null}, bio),
        image_gallery = COALESCE(${nextPatchGallery}::text[], image_gallery),
        updated_at = NOW()
      WHERE ((${Boolean(id)} AND id = ${id ? String(id) : null}::uuid) OR (${!id} AND user_id = ${session.id}::uuid))
        AND (${isAdmin} OR user_id = ${session.id}::uuid)
      RETURNING *;
    `;

    if (updated.length === 0) {
      return jsonError('Driver profile not found or unauthorized.', 404);
    }

    if (adminModStatus === 'APPROVED' || adminModStatus === 'REJECTED') {
      await notifyPartnerListingModerationDecision(sql, {
        partnerUserId: updated[0].user_id,
        decision: adminModStatus as 'APPROVED' | 'REJECTED',
        listingTitle: updated[0].full_name || 'Captain Profile',
        categoryLabel: 'Captain Profile',
        linkUrl: '/driver?tab=overview',
        rejectionReason: cleanModNote,
      });
    }

    invalidatePublicFeedCache('drivers:');
    const updRow = updated[0];
    return NextResponse.json(
      {
        success: true,
        driver: {
          ...updRow,
          cnic_number: decryptPii(updRow.cnic_number),
          license_number: decryptPii(updRow.license_number),
        },
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    return safeApiError(error, 'Failed to update driver profile.');
  }
}

export async function DELETE(req: NextRequest) {
  const csrfErr = validateCsrfOrigin(req);
  if (csrfErr) return csrfErr;

  const auth = await requireRoles(req, ['DRIVER', 'SUPER_ADMIN', 'AGENT']);
  if (auth.error) return auth.error;
  const { session } = auth;

  try {
    const id = new URL(req.url).searchParams.get('id');
    if (!isValidUuid(id)) {
      return jsonError('Valid driver profile UUID is required.', 400);
    }

    const sql = getNeonSqlClient();
    const isAdmin = session.role === 'SUPER_ADMIN' || session.role === 'AGENT';
    const del = await sql`
      DELETE FROM chauffeur_profiles
      WHERE id = ${id}::uuid AND (${isAdmin} OR user_id = ${session.id}::uuid)
      RETURNING id;
    `;

    if (del.length === 0) {
      return jsonError('Driver profile not found or unauthorized.', 404);
    }

    invalidatePublicFeedCache('drivers:');
    return NextResponse.json({ success: true, deletedId: id }, { headers: NO_STORE_HEADERS });
  } catch (error) {
    return safeApiError(error, 'Failed to delete driver profile.');
  }
}
