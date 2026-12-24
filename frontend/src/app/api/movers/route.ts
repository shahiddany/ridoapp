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
import { checkRateLimit, getClientIp, rateLimitExceededResponse } from '@/lib/rateLimit';
import {
  jsonError,
  safeApiError,
  requireSession,
  requireRoles,
  validateCsrfOrigin,
  isValidUuid,
  sanitizePlainText,
  parsePositiveNumber,
  parseNonNegativeNumber,
  parseIntInRange,
  normalizePakistaniPhone,
} from '@/lib/apiSecurity';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, max-age=0',
  Pragma: 'no-cache',
};

/**
 * GET /api/movers - Fetch Home Shifting & Cargo movers OR scoped moving quotes
 */
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const mode = searchParams.get('mode');
    const singleId = searchParams.get('id');
    const city = searchParams.get('city') ? sanitizePlainText(searchParams.get('city'), 50) : null;
    const providerId = searchParams.get('providerId');
    const modFilter = searchParams.get('status') ? sanitizePlainText(searchParams.get('status'), 30).toUpperCase() : null;
    const requestedIncludePaused = searchParams.get('includePaused') === 'true';

    const sql = getNeonSqlClient();

    // Mode: quotes inbox (authenticated customer/provider/admin only)
    if (mode === 'quotes') {
      const auth = await requireSession(req);
      if (auth.error) return auth.error;
      const { session } = auth;
      const isStaff = session.role === 'SUPER_ADMIN' || session.role === 'AGENT';

      const quotes = isStaff
        ? await sql`SELECT * FROM moving_quotes ORDER BY created_at DESC LIMIT 200;`
        : await sql`
            SELECT * FROM moving_quotes
            WHERE provider_id = ${session.id}::uuid OR customer_id = ${session.id}::uuid
            ORDER BY created_at DESC
            LIMIT 100;
          `;

      return NextResponse.json({ success: true, quotes, count: quotes.length }, { headers: NO_STORE_HEADERS });
    }

    if (singleId && !isValidUuid(singleId)) {
      return jsonError('Invalid mover listing ID format.', 400);
    }
    if (providerId && !isValidUuid(providerId)) {
      return jsonError('Invalid providerId UUID format.', 400);
    }

    const session = await getSessionFromRequest(req);
    const isStaff = session?.role === 'SUPER_ADMIN' || session?.role === 'AGENT';
    const isOwnerQuery = Boolean(providerId && session?.id === providerId);
    const canSeePaused = isStaff || isOwnerQuery;
    const includePaused = requestedIncludePaused && canSeePaused;

    const publicCacheKey =
      !session && !providerId && !includePaused && !modFilter
        ? `movers:${singleId || 'ALL'}:${(city || 'ALL').toLowerCase()}`
        : null;
    if (publicCacheKey) {
      const cached = readPublicFeedCache<any>(publicCacheKey);
      if (cached) {
        return NextResponse.json(cached, { headers: NO_STORE_HEADERS });
      }
    }

    await syncFeaturedColumnsAndExpiry(sql, 'mover_listings');

    let rows;
    if (providerId) {
      rows = await sql`
        SELECT
          m.*,
          m.provider_id as partner_id,
          COALESCE(u.business_name, u.full_name, m.company_name) as partner_name,
          u.full_name as partner_contact_name, u.business_name,
          CASE WHEN ${isStaff} THEN u.email ELSE NULL END as partner_email,
          u.phone as owner_phone,
          COALESCE(u.phone, m.phone) as partner_phone,
          COALESCE(sub.subscription_status, 'UNSUBSCRIBED') as subscription_status,
          sub.subscription_plan_name,
          sub.subscription_expires_at,
          sub.subscription_amount_pkr,
          sub.subscription_payment_mode,
          COALESCE(sub.partner_featured_quota, 0) as partner_featured_quota,
          COALESCE(sub.partner_verified_badge, false) as partner_verified_badge,
          COALESCE(sub.is_verified_partner, false) as is_verified_partner,
          COALESCE(sub.weekly_boost_quota, 0) as weekly_boost_quota
        FROM mover_listings m
        LEFT JOIN users u ON u.id = m.provider_id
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
          WHERE s.user_id = m.provider_id
            AND COALESCE(s.purchase_type, 'SUBSCRIPTION') <> 'FEATURED_ADDON'
          ORDER BY (s.status = 'ACTIVE' AND (s.expires_at IS NULL OR s.expires_at > NOW())) DESC, (s.status = 'ACTIVE') DESC, s.expires_at DESC NULLS LAST, s.created_at DESC
          LIMIT 1
        ) sub ON true
        WHERE m.provider_id = ${providerId}::uuid
          AND (${canSeePaused} OR (m.is_paused = false AND COALESCE(m.moderation_status, 'APPROVED') = 'APPROVED' AND COALESCE(u.is_blocked, false) = false))
        ORDER BY COALESCE(m.is_top_trusted, false) DESC, COALESCE(m.is_featured, false) DESC, COALESCE(m.last_boosted_at, m.featured_activated_at) DESC NULLS LAST, m.created_at DESC;
      `;
    } else if (city && city !== 'All Cities' && city !== 'All') {
      rows = await sql`
        SELECT
          m.*,
          m.provider_id as partner_id,
          COALESCE(u.business_name, u.full_name, m.company_name) as partner_name,
          u.full_name as partner_contact_name, u.business_name,
          CASE WHEN ${isStaff} THEN u.email ELSE NULL END as partner_email,
          u.phone as owner_phone,
          COALESCE(u.phone, m.phone) as partner_phone,
          COALESCE(sub.subscription_status, 'UNSUBSCRIBED') as subscription_status,
          sub.subscription_plan_name,
          sub.subscription_expires_at,
          sub.subscription_amount_pkr,
          sub.subscription_payment_mode,
          COALESCE(sub.partner_featured_quota, 0) as partner_featured_quota,
          COALESCE(sub.partner_verified_badge, false) as partner_verified_badge,
          COALESCE(sub.is_verified_partner, false) as is_verified_partner
        FROM mover_listings m
        LEFT JOIN users u ON u.id = m.provider_id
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
          WHERE s.user_id = m.provider_id
            AND COALESCE(s.purchase_type, 'SUBSCRIPTION') <> 'FEATURED_ADDON'
          ORDER BY (s.status = 'ACTIVE' AND (s.expires_at IS NULL OR s.expires_at > NOW())) DESC, (s.status = 'ACTIVE') DESC, s.expires_at DESC NULLS LAST, s.created_at DESC
          LIMIT 1
        ) sub ON true
        WHERE (${includePaused} OR (m.is_paused = false AND COALESCE(m.moderation_status, 'APPROVED') = 'APPROVED' AND COALESCE(u.is_blocked, false) = false))
          AND (${!modFilter} OR COALESCE(m.moderation_status, 'APPROVED') = ${modFilter || ''})
          AND (${includePaused} OR (COALESCE((m.vehicle_specs->>'isShuttleFleet')::boolean, false) = false AND COALESCE(m.vehicle_specs->>'truckCategory', '') <> 'PASSENGER_SHUTTLE'))
          AND LOWER(m.city) = LOWER(${city})
        ORDER BY COALESCE(m.is_top_trusted, false) DESC, COALESCE(m.is_featured, false) DESC, COALESCE(m.last_boosted_at, m.featured_activated_at) DESC NULLS LAST, m.created_at DESC
        LIMIT 100;
      `;
    } else {
      rows = await sql`
        SELECT
          m.*,
          m.provider_id as partner_id,
          COALESCE(u.business_name, u.full_name, m.company_name) as partner_name,
          u.full_name as partner_contact_name, u.business_name,
          CASE WHEN ${isStaff} THEN u.email ELSE NULL END as partner_email,
          u.phone as owner_phone,
          COALESCE(u.phone, m.phone) as partner_phone,
          COALESCE(sub.subscription_status, 'UNSUBSCRIBED') as subscription_status,
          sub.subscription_plan_name,
          sub.subscription_expires_at,
          sub.subscription_amount_pkr,
          sub.subscription_payment_mode,
          COALESCE(sub.partner_featured_quota, 0) as partner_featured_quota,
          COALESCE(sub.partner_verified_badge, false) as partner_verified_badge,
          COALESCE(sub.is_verified_partner, false) as is_verified_partner
        FROM mover_listings m
        LEFT JOIN users u ON u.id = m.provider_id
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
          WHERE s.user_id = m.provider_id
            AND COALESCE(s.purchase_type, 'SUBSCRIPTION') <> 'FEATURED_ADDON'
          ORDER BY (s.status = 'ACTIVE' AND (s.expires_at IS NULL OR s.expires_at > NOW())) DESC, (s.status = 'ACTIVE') DESC, s.expires_at DESC NULLS LAST, s.created_at DESC
          LIMIT 1
        ) sub ON true
        WHERE (${includePaused} OR (m.is_paused = false AND COALESCE(m.moderation_status, 'APPROVED') = 'APPROVED' AND COALESCE(u.is_blocked, false) = false))
          AND (${!modFilter} OR COALESCE(m.moderation_status, 'APPROVED') = ${modFilter || ''})
          AND (${includePaused} OR (COALESCE((m.vehicle_specs->>'isShuttleFleet')::boolean, false) = false AND COALESCE(m.vehicle_specs->>'truckCategory', '') <> 'PASSENGER_SHUTTLE'))
          AND (${!singleId} OR m.id = ${singleId || '00000000-0000-0000-0000-000000000000'}::uuid)
        ORDER BY COALESCE(m.is_top_trusted, false) DESC, COALESCE(m.is_featured, false) DESC, COALESCE(m.last_boosted_at, m.featured_activated_at) DESC NULLS LAST, m.created_at DESC
        LIMIT ${singleId ? 1 : 100};
      `;
    }

    const enrichedRows = rows.map((r: any) => {
      const specs = r.vehicle_specs && typeof r.vehicle_specs === 'object' ? r.vehicle_specs : {};
      return {
        ...r,
        vehicle_specs: specs,
        reg: specs.reg || null,
        capacity_tons: specs.capacityTons ?? null,
        capacity_cubic_ft: specs.capacityCubicFt || null,
        driver_name: specs.driverName || null,
        truck_category: specs.truckCategory || null,
        is_shuttle_fleet: Boolean(specs.isShuttleFleet),
        rate_per_km_intercity: specs.ratePerKmIntercity ?? null,
        floor_surcharge_per_floor: specs.floorSurchargePerFloor ?? null,
      };
    });

    const payload = { success: true, movers: enrichedRows, count: enrichedRows.length };
    if (publicCacheKey) {
      writePublicFeedCache(publicCacheKey, payload);
    }

    return NextResponse.json(payload, { headers: NO_STORE_HEADERS });
  } catch (error) {
    return safeApiError(error, 'Failed to fetch movers.');
  }
}

/**
 * POST /api/movers - Create mover listing OR submit a moving quote
 */
export async function POST(req: NextRequest) {
  const csrfErr = validateCsrfOrigin(req);
  if (csrfErr) return csrfErr;

  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return jsonError('Invalid JSON payload.', 400);
    }

    const sql = getNeonSqlClient();

    // Mode 1: Customer submitting a Moving Quote request
    if (body.action === 'quote') {
      const clientIp = getClientIp(req);
      const rl = checkRateLimit(`mquote:${clientIp}`, 20, 15 * 60_000);
      if (!rl.allowed) {
        return rateLimitExceededResponse(rl.retryAfterSec);
      }

      const session = await getSessionFromRequest(req);
      const {
        providerId,
        city,
        serviceType,
        pickupAddress,
        dropoffAddress,
        estimatedDistanceKm,
        truckType,
        helpersCount,
        floorNumber,
        hasElevator,
        quotedPricePkr,
        customerPhone,
      } = body as Record<string, unknown>;

      if (providerId && !isValidUuid(providerId)) {
        return jsonError('Invalid providerId UUID.', 400);
      }

      const parsedDistance = estimatedDistanceKm !== undefined ? parsePositiveNumber(estimatedDistanceKm, 5000) : 15;
      const parsedHelpers = helpersCount !== undefined ? parseIntInRange(helpersCount, 0, 30) : 2;
      const parsedFloor = floorNumber !== undefined ? parseIntInRange(floorNumber, 0, 100) : 0;
      const parsedQuotePrice = quotedPricePkr !== undefined ? parseNonNegativeNumber(quotedPricePkr, 10_000_000) : 8300;

      if (parsedDistance === null || parsedHelpers === null || parsedFloor === null || parsedQuotePrice === null) {
        return jsonError('Invalid numeric values in moving quote.', 400);
      }

      const rawPhone = customerPhone || session?.phone || '';
      const normPhone = rawPhone ? normalizePakistaniPhone(rawPhone) : null;
      if (rawPhone && (!normPhone || !normPhone.isValid)) {
        return jsonError('Invalid customerPhone format.', 400);
      }

      const customerUuid = session?.id && isValidUuid(session.id) ? session.id : null;
      const providerUuid = providerId && isValidUuid(providerId) ? providerId : null;

      const insertedQuote = await sql`
        INSERT INTO moving_quotes (
          customer_id, provider_id, city, service_type, pickup_address, dropoff_address,
          estimated_distance_km, truck_type, helpers_count, floor_number, has_elevator,
          quoted_price_pkr, customer_phone
        ) VALUES (
          ${customerUuid}::uuid,
          ${providerUuid}::uuid,
          ${sanitizePlainText(city, 50) || 'Karachi'},
          ${sanitizePlainText(serviceType, 60) || 'Home Shifting'},
          ${sanitizePlainText(pickupAddress, 250) || 'Origin Address'},
          ${sanitizePlainText(dropoffAddress, 250) || 'Destination Address'},
          ${parsedDistance},
          ${sanitizePlainText(truckType, 80) || 'Shehzore (2.5 Ton)'},
          ${parsedHelpers},
          ${parsedFloor},
          ${Boolean(hasElevator)},
          ${parsedQuotePrice},
          ${normPhone?.waStandard || ''}
        )
        RETURNING *;
      `;

      return NextResponse.json({ success: true, quote: insertedQuote[0] }, { status: 201, headers: NO_STORE_HEADERS });
    }

    // Mode 2: Provider publishing a Mover Fleet listing
    const auth = await requireRoles(req, ['PROVIDER', 'LISTER', 'SUPER_ADMIN', 'AGENT']);
    if (auth.error) return auth.error;
    const { session } = auth;

    const {
      companyName,
      category,
      serviceScope,
      vehicleSizeTier,
      city,
      trucks,
      truckType,
      baseRatePkr,
      perKmRatePkr,
      perHelperRatePkr,
      maxHelpers,
      features,
      serviceAreas,
      phone,
      imageGallery,
      reg,
      capacityTons,
      capacityCubicFt,
      driverName,
      truckCategory,
      isShuttleFleet,
      ratePerKmIntercity,
      floorSurchargePerFloor,
      vehicleSpecs,
    } = body as Record<string, unknown>;

    const cleanCompany = sanitizePlainText(companyName, 150);

    const buildVehicleSpecs = (rawSpecs?: unknown) => {
      const specs: Record<string, unknown> =
        rawSpecs && typeof rawSpecs === 'object' && !Array.isArray(rawSpecs) ? { ...(rawSpecs as Record<string, unknown>) } : {};
      if (reg !== undefined) specs.reg = sanitizePlainText(reg, 40).toUpperCase();
      if (capacityTons !== undefined) {
        specs.capacityTons = capacityTons === null ? null : parseNonNegativeNumber(capacityTons, 100);
      }
      if (capacityCubicFt !== undefined) specs.capacityCubicFt = sanitizePlainText(capacityCubicFt, 60);
      if (driverName !== undefined) specs.driverName = sanitizePlainText(driverName, 120);
      if (truckCategory !== undefined) specs.truckCategory = sanitizePlainText(truckCategory, 40);
      if (isShuttleFleet !== undefined) specs.isShuttleFleet = Boolean(isShuttleFleet);
      if (specs.truckCategory === 'PASSENGER_SHUTTLE' && specs.isShuttleFleet === undefined) {
        specs.isShuttleFleet = true;
      }
      if (ratePerKmIntercity !== undefined) {
        const v = parseNonNegativeNumber(ratePerKmIntercity, 50_000);
        if (v !== null) specs.ratePerKmIntercity = v;
      }
      if (floorSurchargePerFloor !== undefined) {
        const v = parseNonNegativeNumber(floorSurchargePerFloor, 50_000);
        if (v !== null) specs.floorSurchargePerFloor = v;
      }
      return specs;
    };
    if (!cleanCompany) {
      return jsonError('Company name is required.', 400);
    }

    const galleryCheck = validateAndSanitizeImageGallery(imageGallery, {
      min: 1,
      max: 5,
      label: 'moving truck / vehicle picture',
    });
    if (!galleryCheck.ok) {
      return jsonError(galleryCheck.error, 400);
    }
    const cleanImages = await externalizeInlineBase64Images(galleryCheck.images, 'safarpk/vehicles');

    const parsedBase = baseRatePkr !== undefined ? parsePositiveNumber(baseRatePkr, 1_000_000) : 4500;
    const parsedPerKm = perKmRatePkr !== undefined ? parseNonNegativeNumber(perKmRatePkr, 50_000) : 120;
    const parsedPerHelper = perHelperRatePkr !== undefined ? parseNonNegativeNumber(perHelperRatePkr, 50_000) : 1000;
    const parsedMaxHelpers = maxHelpers !== undefined ? parseIntInRange(maxHelpers, 0, 50) : 6;

    if (parsedBase === null || parsedPerKm === null || parsedPerHelper === null || parsedMaxHelpers === null) {
      return jsonError('Mover rates and helper counts must be valid non-negative numbers.', 400);
    }

    const cleanFeatures = Array.isArray(features)
      ? features.map((f) => sanitizePlainText(f, 80)).filter(Boolean).slice(0, 20)
      : ['Furniture blankets included', 'Trained loaders'];
    const cleanAreas = Array.isArray(serviceAreas)
      ? serviceAreas.map((a) => sanitizePlainText(a, 60)).filter(Boolean).slice(0, 30)
      : [sanitizePlainText(city, 50) || session.city || 'Karachi'];

    await sql`ALTER TABLE mover_listings ADD COLUMN IF NOT EXISTS vehicle_specs JSONB DEFAULT '{}'::jsonb;`.catch(() => {});
    await syncFeaturedColumnsAndExpiry(sql, 'mover_listings');
    const cleanVehicleSpecs = buildVehicleSpecs(vehicleSpecs);
    const isShuttleFleetRow = Boolean(cleanVehicleSpecs.isShuttleFleet || cleanVehicleSpecs.truckCategory === 'PASSENGER_SHUTTLE');
    const gate = await resolvePartnerSubmitGate(sql, session.id, session.role);
    if (!isShuttleFleetRow && session.role !== 'SUPER_ADMIN' && session.role !== 'AGENT' && gate.hasActiveSub) {
      const cntRows = await sql`
        SELECT COUNT(*)::int AS cnt
        FROM mover_listings
        WHERE provider_id = ${session.id}::uuid
          AND COALESCE((vehicle_specs->>'isShuttleFleet')::boolean, false) = false
          AND COALESCE(vehicle_specs->>'truckCategory', '') <> 'PASSENGER_SHUTTLE'
          AND COALESCE(moderation_status, 'APPROVED') <> 'REJECTED';
      `.catch(() => [{ cnt: 0 }]);
      const used = Number(cntRows[0]?.cnt || 0);
      if (used >= gate.maxQuota) {
        return jsonError(`Listing limit reached (${used}/${gate.maxQuota}). Upgrade your subscription package to publish more mover listings.`, 403);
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

    const resolvedCategory = sanitizePlainText(category, 60) || sanitizePlainText(serviceScope, 60) || 'Home Shifting';
    const resolvedServiceScope = sanitizePlainText(serviceScope, 80) || resolvedCategory;
    const resolvedSizeTier = sanitizePlainText(vehicleSizeTier, 80) || sanitizePlainText(truckType, 80) || 'Shehzore (2.5 Ton)';

    const inserted = await sql`
      INSERT INTO mover_listings (
        provider_id, company_name, category, service_scope, vehicle_size_tier, city, trucks, truck_type,
        base_rate_pkr, per_km_rate_pkr, per_helper_rate_pkr, max_helpers,
        features, service_areas, phone, image_gallery, vehicle_specs, is_paused, moderation_status, rating,
        is_featured, featured_activated_at, featured_expires_at
      ) VALUES (
        ${session.id}::uuid,
        ${cleanCompany},
        ${resolvedCategory},
        ${resolvedServiceScope},
        ${resolvedSizeTier},
        ${sanitizePlainText(city, 50) || session.city || 'Karachi'},
        ${sanitizePlainText(trucks, 150) || 'Hyundai Shehzore & Mazda Titan'},
        ${sanitizePlainText(truckType, 80) || resolvedSizeTier},
        ${parsedBase},
        ${parsedPerKm},
        ${parsedPerHelper},
        ${parsedMaxHelpers},
        ${cleanFeatures},
        ${cleanAreas},
        ${sanitizePlainText(phone, 30) || session.phone},
        ${cleanImages},
        ${JSON.stringify(cleanVehicleSpecs)}::jsonb,
        ${isShuttleFleetRow ? false : gate.isPausedOnCreate},
        ${isShuttleFleetRow ? 'APPROVED' : gate.moderationStatus},
        4.8,
        ${isFeaturedNow},
        ${featuredActivatedAt}::timestamptz,
        ${featuredExpiresAt}::timestamptz
      )
      RETURNING *;
    `;

    invalidatePublicFeedCache('movers:');
    return NextResponse.json({ success: true, mover: inserted[0] }, { status: 201, headers: NO_STORE_HEADERS });
  } catch (error) {
    return safeApiError(error, 'Failed to process mover request.');
  }
}

/**
 * PATCH /api/movers - Update or pause mover listing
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
      companyName,
      category,
      serviceScope,
      vehicleSizeTier,
      city,
      trucks,
      truckType,
      baseRatePkr,
      perKmRatePkr,
      perHelperRatePkr,
      maxHelpers,
      features,
      serviceAreas,
      phone,
      imageGallery,
      reg,
      capacityTons,
      capacityCubicFt,
      driverName,
      truckCategory,
      isShuttleFleet,
      ratePerKmIntercity,
      floorSurchargePerFloor,
      vehicleSpecs,
    } = body as Record<string, unknown>;

    if (!isValidUuid(id)) {
      return jsonError('Valid mover listing UUID is required.', 400);
    }

    const hasSpecsPatch =
      vehicleSpecs !== undefined ||
      reg !== undefined ||
      capacityTons !== undefined ||
      capacityCubicFt !== undefined ||
      driverName !== undefined ||
      truckCategory !== undefined ||
      isShuttleFleet !== undefined ||
      ratePerKmIntercity !== undefined ||
      floorSurchargePerFloor !== undefined;

    let specsPatchJson: string | null = null;
    if (hasSpecsPatch) {
      const sp: Record<string, unknown> =
        vehicleSpecs && typeof vehicleSpecs === 'object' && !Array.isArray(vehicleSpecs)
          ? { ...(vehicleSpecs as Record<string, unknown>) }
          : {};
      if (reg !== undefined) sp.reg = sanitizePlainText(reg, 40).toUpperCase();
      if (capacityTons !== undefined) {
        sp.capacityTons = capacityTons === null ? null : parseNonNegativeNumber(capacityTons, 100);
      }
      if (capacityCubicFt !== undefined) sp.capacityCubicFt = sanitizePlainText(capacityCubicFt, 60);
      if (driverName !== undefined) sp.driverName = sanitizePlainText(driverName, 120);
      if (truckCategory !== undefined) sp.truckCategory = sanitizePlainText(truckCategory, 40);
      if (isShuttleFleet !== undefined) sp.isShuttleFleet = Boolean(isShuttleFleet);
      if (ratePerKmIntercity !== undefined) {
        const v = parseNonNegativeNumber(ratePerKmIntercity, 50_000);
        if (v !== null) sp.ratePerKmIntercity = v;
      }
      if (floorSurchargePerFloor !== undefined) {
        const v = parseNonNegativeNumber(floorSurchargePerFloor, 50_000);
        if (v !== null) sp.floorSurchargePerFloor = v;
      }
      specsPatchJson = JSON.stringify(sp);
    }

    let nextGallery: string[] | null = null;
    if (imageGallery !== undefined) {
      const gCheck = validateAndSanitizeImageGallery(imageGallery, {
        min: 1,
        max: 5,
        label: 'moving truck / vehicle picture',
      });
      if (!gCheck.ok) {
        return jsonError(gCheck.error, 400);
      }
      nextGallery = gCheck.images;
    }

    const sql = getNeonSqlClient();
    const isAdmin = session.role === 'SUPER_ADMIN' || session.role === 'AGENT';
    await sql`ALTER TABLE mover_listings ADD COLUMN IF NOT EXISTS vehicle_specs JSONB DEFAULT '{}'::jsonb;`.catch(() => {});
    await syncFeaturedColumnsAndExpiry(sql, 'mover_listings');

    if ((body as Record<string, unknown>).boostAction === true) {
      const bRes = await boostPartnerFeaturedListing(sql, 'mover_listings', String(id), session.id);
      if (!bRes.ok) return jsonError(bRes.error, bRes.status);
      return NextResponse.json(
        {
          success: true,
          mover: bRes.row,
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
          UPDATE mover_listings
          SET is_featured = true,
              featured_activated_at = COALESCE(featured_activated_at, NOW()),
              featured_expires_at = ${qCheck.featuredExpiresAtIso}::timestamptz,
              updated_at = NOW()
          WHERE id = ${id}::uuid AND provider_id = ${session.id}::uuid
          RETURNING *;
        `;
        if (featRows.length === 0) return jsonError('Mover listing not found or unauthorized.', 404);
        return NextResponse.json({ success: true, mover: featRows[0] }, { headers: NO_STORE_HEADERS });
      } else {
        const unfeatRows = await sql`
          UPDATE mover_listings SET is_featured = false, updated_at = NOW()
          WHERE id = ${id}::uuid AND provider_id = ${session.id}::uuid
          RETURNING *;
        `;
        if (unfeatRows.length === 0) return jsonError('Mover listing not found or unauthorized.', 404);
        return NextResponse.json({ success: true, mover: unfeatRows[0] }, { headers: NO_STORE_HEADERS });
      }
    }

    const cleanFeatures = Array.isArray(features)
      ? features.map((f) => sanitizePlainText(f, 80)).filter(Boolean).slice(0, 20)
      : null;
    const cleanAreas = Array.isArray(serviceAreas)
      ? serviceAreas.map((a) => sanitizePlainText(a, 60)).filter(Boolean).slice(0, 30)
      : null;

    const isPartnerContentEdit =
      !isAdmin &&
      (companyName !== undefined ||
        category !== undefined ||
        serviceScope !== undefined ||
        vehicleSizeTier !== undefined ||
        city !== undefined ||
        trucks !== undefined ||
        truckType !== undefined ||
        baseRatePkr !== undefined ||
        perKmRatePkr !== undefined ||
        perHelperRatePkr !== undefined ||
        maxHelpers !== undefined ||
        features !== undefined ||
        serviceAreas !== undefined ||
        phone !== undefined ||
        imageGallery !== undefined);
    const resubmitRequested = Boolean((body as Record<string, unknown>).resubmitForApproval);

    const resubmit = await resolvePartnerEditModeration(sql, {
      table: 'mover_listings',
      listingId: String(id),
      userId: session.id,
      userRole: session.role,
      isContentEdit: isPartnerContentEdit,
      resubmitRequested,
      listingTitle: trucks ? sanitizePlainText(trucks, 120) : companyName ? sanitizePlainText(companyName, 120) : 'Mover Listing',
    });
    if (!resubmit.ok) {
      return jsonError(resubmit.error || 'Could not re-submit mover listing.', resubmit.status || 403);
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
        FROM mover_listings m
        LEFT JOIN users u ON u.id = m.provider_id
        LEFT JOIN LATERAL (
          SELECT status, expires_at
          FROM user_subscriptions
          WHERE user_id = m.provider_id
            AND COALESCE(purchase_type, 'SUBSCRIPTION') <> 'FEATURED_ADDON'
          ORDER BY (status = 'ACTIVE' AND (expires_at IS NULL OR expires_at > NOW())) DESC, (status = 'ACTIVE') DESC, expires_at DESC NULLS LAST, created_at DESC
          LIMIT 1
        ) s ON true
        WHERE m.id = ${id}::uuid
        LIMIT 1;
      `;
      if (ownerSubCheck.length > 0) {
        const ow = ownerSubCheck[0];
        const isStaffOwner = ow.role === 'SUPER_ADMIN' || ow.role === 'AGENT';
        const hasActiveSub =
          ow.status === 'ACTIVE' && (!ow.expires_at || new Date(ow.expires_at) > new Date());
        if (!isStaffOwner && !hasActiveSub) {
          return jsonError(
            `Cannot publish or unpause mover listing: Partner subscription is ${ow.status || 'UNSUBSCRIBED'} (not ACTIVE). Activate or extend package first.`,
            403
          );
        }
      }
    }

    const updated = await sql`
      UPDATE mover_listings
      SET
        is_paused = COALESCE(${resolvedPause}, is_paused),
        moderation_status = COALESCE(${cleanModStatus}, moderation_status),
        moderation_note = CASE WHEN ${clearModNote} THEN NULL ELSE COALESCE(${cleanModNote}, moderation_note) END,
        approved_by_name = CASE WHEN ${Boolean(adminModStatus)} THEN ${session.name || session.role} ELSE approved_by_name END,
        approved_by_role = CASE WHEN ${Boolean(adminModStatus)} THEN ${session.role} ELSE approved_by_role END,
        approved_at = CASE WHEN ${Boolean(adminModStatus)} THEN NOW() ELSE approved_at END,
        created_at = CASE WHEN ${resubmit.resetCreatedAt} THEN NOW() ELSE created_at END,
        company_name = COALESCE(${companyName ? sanitizePlainText(companyName, 150) : null}, company_name),
        category = COALESCE(${category ? sanitizePlainText(category, 60) : null}, category),
        service_scope = COALESCE(${serviceScope ? sanitizePlainText(serviceScope, 80) : null}, service_scope),
        vehicle_size_tier = COALESCE(${vehicleSizeTier ? sanitizePlainText(vehicleSizeTier, 80) : null}, vehicle_size_tier),
        city = COALESCE(${city ? sanitizePlainText(city, 50) : null}, city),
        trucks = COALESCE(${trucks ? sanitizePlainText(trucks, 150) : null}, trucks),
        truck_type = COALESCE(${truckType ? sanitizePlainText(truckType, 80) : null}, truck_type),
        base_rate_pkr = COALESCE(${baseRatePkr !== undefined ? parsePositiveNumber(baseRatePkr, 1_000_000) : null}, base_rate_pkr),
        per_km_rate_pkr = COALESCE(${perKmRatePkr !== undefined ? parseNonNegativeNumber(perKmRatePkr, 50_000) : null}, per_km_rate_pkr),
        per_helper_rate_pkr = COALESCE(${perHelperRatePkr !== undefined ? parseNonNegativeNumber(perHelperRatePkr, 50_000) : null}, per_helper_rate_pkr),
        max_helpers = COALESCE(${maxHelpers !== undefined ? parseIntInRange(maxHelpers, 0, 50) : null}, max_helpers),
        features = COALESCE(${cleanFeatures}, features),
        service_areas = COALESCE(${cleanAreas}, service_areas),
        phone = COALESCE(${phone ? sanitizePlainText(phone, 30) : null}, phone),
        image_gallery = COALESCE(${nextGallery}::text[], image_gallery),
        vehicle_specs = CASE
          WHEN ${specsPatchJson !== null} THEN COALESCE(vehicle_specs, '{}'::jsonb) || ${specsPatchJson}::jsonb
          ELSE COALESCE(vehicle_specs, '{}'::jsonb)
        END,
        updated_at = NOW()
      WHERE id = ${id}::uuid
        AND (${isAdmin} OR provider_id = ${session.id}::uuid)
      RETURNING *;
    `;

    if (updated.length === 0) {
      return jsonError('Mover listing not found or unauthorized.', 404);
    }

    if (adminModStatus === 'APPROVED' || adminModStatus === 'REJECTED') {
      await notifyPartnerListingModerationDecision(sql, {
        partnerUserId: updated[0].provider_id,
        decision: adminModStatus as 'APPROVED' | 'REJECTED',
        listingTitle: updated[0].trucks || updated[0].company_name || 'Moving Truck',
        categoryLabel: 'Movers Vehicle',
        linkUrl: '/provider?mode=commercial_cargo&tab=fleet',
        rejectionReason: cleanModNote,
      });
    }

    invalidatePublicFeedCache('movers:');
    return NextResponse.json({ success: true, mover: updated[0] }, { headers: NO_STORE_HEADERS });
  } catch (error) {
    return safeApiError(error, 'Failed to update mover listing.');
  }
}

/**
 * DELETE /api/movers?id=...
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
      return jsonError('Valid mover listing UUID is required.', 400);
    }

    const sql = getNeonSqlClient();
    const isAdmin = session.role === 'SUPER_ADMIN' || session.role === 'AGENT';
    const del = await sql`
      DELETE FROM mover_listings
      WHERE id = ${id}::uuid AND (${isAdmin} OR provider_id = ${session.id}::uuid)
      RETURNING id;
    `;

    if (del.length === 0) {
      return jsonError('Mover listing not found or unauthorized.', 404);
    }

    invalidatePublicFeedCache('movers:');
    return NextResponse.json({ success: true, deletedId: id }, { headers: NO_STORE_HEADERS });
  } catch (error) {
    return safeApiError(error, 'Failed to delete mover listing.');
  }
}
