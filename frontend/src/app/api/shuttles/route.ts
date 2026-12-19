import { NextRequest, NextResponse } from 'next/server';
import { getNeonSqlClient } from '@/lib/db';
import { getSessionFromRequest } from '@/lib/session';
import { syncFeaturedColumnsAndExpiry, checkPartnerFeaturedQuota } from '@/lib/featuredHelper';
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

/**
 * GET /api/shuttles - Fetch Pick & Drop shuttle routes from Neon DB
 */
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const city = searchParams.get('city') ? sanitizePlainText(searchParams.get('city'), 50) : null;
    const providerId = searchParams.get('providerId');
    const requestedIncludeInactive = searchParams.get('includeInactive') === 'true';

    if (providerId && !isValidUuid(providerId)) {
      return jsonError('Invalid providerId UUID format.', 400);
    }

    const session = await getSessionFromRequest(req);
    const isStaff = session?.role === 'SUPER_ADMIN' || session?.role === 'AGENT';
    const isOwnerQuery = Boolean(providerId && session?.id === providerId);
    const canSeeInactive = isStaff || isOwnerQuery;
    const includeInactive = requestedIncludeInactive && canSeeInactive;

    const sql = getNeonSqlClient();
    await syncFeaturedColumnsAndExpiry(sql, 'shuttle_routes');

    let rows;
    if (providerId) {
      rows = await sql`
        SELECT
          s.*,
          COALESCE(s.operator_name, u.business_name, u.full_name, 'Rido Shuttle') as operator,
          COALESCE(s.phone, u.phone) as operator_phone
        FROM shuttle_routes s
        LEFT JOIN users u ON u.id = s.provider_id
        WHERE s.provider_id = ${providerId}::uuid
          AND (${canSeeInactive} OR (s.is_active = true AND COALESCE(u.is_blocked, false) = false))
        ORDER BY COALESCE(s.is_featured, false) DESC, s.featured_activated_at DESC NULLS LAST, s.created_at DESC;
      `;
    } else if (city && city !== 'All Cities' && city !== 'All') {
      rows = await sql`
        SELECT
          s.*,
          COALESCE(s.operator_name, u.business_name, u.full_name, 'Rido Shuttle') as operator,
          COALESCE(s.phone, u.phone) as operator_phone
        FROM shuttle_routes s
        LEFT JOIN users u ON u.id = s.provider_id
        WHERE (${includeInactive} OR (s.is_active = true AND COALESCE(u.is_blocked, false) = false))
          AND LOWER(s.city) = LOWER(${city})
        ORDER BY COALESCE(s.is_featured, false) DESC, s.featured_activated_at DESC NULLS LAST, s.created_at DESC
        LIMIT 100;
      `;
    } else {
      rows = await sql`
        SELECT
          s.*,
          COALESCE(s.operator_name, u.business_name, u.full_name, 'Rido Shuttle') as operator,
          COALESCE(s.phone, u.phone) as operator_phone
        FROM shuttle_routes s
        LEFT JOIN users u ON u.id = s.provider_id
        WHERE (${includeInactive} OR (s.is_active = true AND COALESCE(u.is_blocked, false) = false))
        ORDER BY COALESCE(s.is_featured, false) DESC, s.featured_activated_at DESC NULLS LAST, s.created_at DESC
        LIMIT 100;
      `;
    }

    return NextResponse.json({ success: true, shuttles: rows, count: rows.length }, { headers: NO_STORE_HEADERS });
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
    } = body as Record<string, unknown>;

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
      : ['Destination Hub'];

    const sql = getNeonSqlClient();
    const inserted = await sql`
      INSERT INTO shuttle_routes (
        provider_id, city, route_name, vehicle_model, total_seats, available_seats,
        pickup_stops, dropoff_stops, morning_departure_time, evening_return_time,
        monthly_fare_pkr, daily_fare_pkr, ac_status, stop_timings,
        is_active, operator_name, phone, category, rating
      ) VALUES (
        ${session.id}::uuid,
        ${sanitizePlainText(city, 50) || session.city || 'Karachi'},
        ${cleanRouteName},
        ${sanitizePlainText(vehicleModel, 100) || 'Toyota Hiace AC'},
        ${parsedTotalSeats},
        ${parsedAvailSeats},
        ${cleanPickup.length ? cleanPickup : ['Main Stop']},
        ${cleanDropoff.length ? cleanDropoff : ['Destination Hub']},
        ${sanitizePlainText(morningDepartureTime, 20) || '07:45'},
        ${sanitizePlainText(eveningReturnTime, 20) || '17:30'},
        ${parsedMonthlyFare},
        ${parsedDailyFare},
        ${sanitizePlainText(acStatus, 50) || 'Chilled Dual AC'},
        ${JSON.stringify(Array.isArray(stopTimings) ? stopTimings.slice(0, 40) : [])}::jsonb,
        true,
        ${sanitizePlainText(operatorName, 150) || session.name},
        ${sanitizePlainText(phone, 30) || session.phone},
        ${sanitizePlainText(category, 80) || 'Office & Corporate'},
        4.8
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
      isFeatured,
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
    } = body as Record<string, unknown>;

    if (!isValidUuid(id)) {
      return jsonError('Valid shuttle route UUID is required.', 400);
    }

    const sql = getNeonSqlClient();
    const isAdmin = session.role === 'SUPER_ADMIN' || session.role === 'AGENT';
    await syncFeaturedColumnsAndExpiry(sql, 'shuttle_routes');

    if (typeof isFeatured === 'boolean' && !isAdmin) {
      if (isFeatured) {
        const qCheck = await checkPartnerFeaturedQuota(sql, session.id, String(id));
        if (!qCheck.ok) return jsonError(qCheck.error, qCheck.status);
        const featRows = await sql`
          UPDATE shuttle_routes
          SET is_featured = true,
              featured_activated_at = COALESCE(featured_activated_at, NOW()),
              featured_expires_at = COALESCE(featured_expires_at, NOW() + (${qCheck.featuredDurationDays} * INTERVAL '1 day')),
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

    const updated = await sql`
      UPDATE shuttle_routes
      SET
        is_active = COALESCE(${typeof isActive === 'boolean' ? isActive : null}, is_active),
        available_seats = COALESCE(${availableSeats !== undefined ? parseIntInRange(availableSeats, 0, 100) : null}, available_seats),
        total_seats = COALESCE(${totalSeats !== undefined ? parseIntInRange(totalSeats, 1, 100) : null}, total_seats),
        monthly_fare_pkr = COALESCE(${monthlyFarePkr !== undefined ? parsePositiveNumber(monthlyFarePkr, 1_000_000) : null}, monthly_fare_pkr),
        daily_fare_pkr = COALESCE(${dailyFarePkr !== undefined ? parseNonNegativeNumber(dailyFarePkr, 100_000) : null}, daily_fare_pkr),
        route_name = COALESCE(${routeName ? sanitizePlainText(routeName, 150) : null}, route_name),
        city = COALESCE(${city ? sanitizePlainText(city, 50) : null}, city),
        vehicle_model = COALESCE(${vehicleModel ? sanitizePlainText(vehicleModel, 100) : null}, vehicle_model),
        pickup_stops = COALESCE(${cleanPickup}, pickup_stops),
        dropoff_stops = COALESCE(${cleanDropoff}, dropoff_stops),
        morning_departure_time = COALESCE(${morningDepartureTime ? sanitizePlainText(morningDepartureTime, 20) : null}, morning_departure_time),
        evening_return_time = COALESCE(${eveningReturnTime ? sanitizePlainText(eveningReturnTime, 20) : null}, evening_return_time),
        ac_status = COALESCE(${acStatus ? sanitizePlainText(acStatus, 50) : null}, ac_status),
        category = COALESCE(${category ? sanitizePlainText(category, 80) : null}, category),
        stop_timings = COALESCE(${Array.isArray(stopTimings) ? JSON.stringify(stopTimings.slice(0, 40)) : null}::jsonb, stop_timings),
        updated_at = NOW()
      WHERE id = ${id}::uuid
        AND (${isAdmin} OR provider_id = ${session.id}::uuid)
      RETURNING *;
    `;

    if (updated.length === 0) {
      return jsonError('Shuttle route not found or unauthorized.', 404);
    }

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

    return NextResponse.json({ success: true, deletedId: id }, { headers: NO_STORE_HEADERS });
  } catch (error) {
    return safeApiError(error, 'Failed to delete shuttle route.');
  }
}
