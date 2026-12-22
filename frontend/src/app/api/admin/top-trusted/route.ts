import { NextRequest, NextResponse } from 'next/server';
import { getNeonSqlClient } from '@/lib/db';
import { syncFeaturedColumnsAndExpiry } from '@/lib/featuredHelper';
import {
  NO_STORE_HEADERS,
  jsonError,
  safeApiError,
  requireRoles,
  validateCsrfOrigin,
  isValidUuid,
} from '@/lib/apiSecurity';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const VALID_CATEGORIES = ['CAR_RENTAL', 'DRIVER', 'CITY_TO_CITY', 'PICK_AND_DROP', 'SHIFTING'] as const;
type TopTrustedCategory = (typeof VALID_CATEGORIES)[number];

function isTopTrustedCategory(raw: unknown): raw is TopTrustedCategory {
  return VALID_CATEGORIES.includes(String(raw || '').toUpperCase() as TopTrustedCategory);
}

/**
 * GET /api/admin/top-trusted
 * Super Admin only: returns live approved candidate listings across all 5 categories
 * and the currently pinned #1 Top Trusted Partner listing per category.
 */
export async function GET(req: NextRequest) {
  const auth = await requireRoles(req, ['SUPER_ADMIN']);
  if (auth.error) return auth.error;

  try {
    const sql = getNeonSqlClient();
    await Promise.all([
      syncFeaturedColumnsAndExpiry(sql, 'vehicle_listings'),
      syncFeaturedColumnsAndExpiry(sql, 'chauffeur_profiles'),
      syncFeaturedColumnsAndExpiry(sql, 'intercity_trips'),
      syncFeaturedColumnsAndExpiry(sql, 'shuttle_routes'),
      syncFeaturedColumnsAndExpiry(sql, 'mover_listings'),
    ]);

    const [cars, drivers, intercity, shuttles, movers] = await Promise.all([
      sql`
        SELECT
          v.id,
          v.owner_id AS partner_id,
          v.title,
          v.city,
          v.daily_rate_pkr AS price_pkr,
          COALESCE(v.is_featured, false) AS is_featured,
          COALESCE(v.is_top_trusted, false) AS is_top_trusted,
          v.top_trusted_pinned_at,
          COALESCE(u.business_name, u.full_name, 'Partner') AS partner_name,
          u.phone AS partner_phone
        FROM vehicle_listings v
        LEFT JOIN users u ON u.id = v.owner_id
        WHERE COALESCE(v.is_paused, false) = false
          AND COALESCE(v.moderation_status, 'APPROVED') = 'APPROVED'
          AND COALESCE(u.is_blocked, false) = false
        ORDER BY COALESCE(v.is_top_trusted, false) DESC, COALESCE(v.is_featured, false) DESC, v.created_at DESC
        LIMIT 200;
      `,
      sql`
        SELECT
          c.id,
          c.user_id AS partner_id,
          COALESCE(c.full_name, u.full_name, 'Driver') AS title,
          c.city,
          c.daily_12h_rate_pkr AS price_pkr,
          COALESCE(c.is_featured, false) AS is_featured,
          COALESCE(c.is_top_trusted, false) AS is_top_trusted,
          c.top_trusted_pinned_at,
          COALESCE(u.business_name, u.full_name, 'Driver') AS partner_name,
          COALESCE(u.phone, c.phone) AS partner_phone
        FROM chauffeur_profiles c
        LEFT JOIN users u ON u.id = c.user_id
        WHERE COALESCE(c.is_paused, false) = false
          AND COALESCE(c.moderation_status, 'APPROVED') = 'APPROVED'
          AND COALESCE(u.is_blocked, false) = false
        ORDER BY COALESCE(c.is_top_trusted, false) DESC, COALESCE(c.is_featured, false) DESC, c.created_at DESC
        LIMIT 200;
      `,
      sql`
        SELECT
          t.id,
          t.provider_id AS partner_id,
          (t.origin_city || ' → ' || t.destination_city || ' (' || COALESCE(t.vehicle_type, 'Sedan') || ')') AS title,
          t.origin_city AS city,
          t.per_seat_fare_pkr AS price_pkr,
          COALESCE(t.is_featured, false) AS is_featured,
          COALESCE(t.is_top_trusted, false) AS is_top_trusted,
          t.top_trusted_pinned_at,
          COALESCE(t.operator_name, u.business_name, u.full_name, 'Operator') AS partner_name,
          COALESCE(u.phone, t.phone) AS partner_phone
        FROM intercity_trips t
        LEFT JOIN users u ON u.id = t.provider_id
        WHERE COALESCE(t.is_paused, false) = false
          AND COALESCE(t.moderation_status, 'APPROVED') = 'APPROVED'
          AND COALESCE(u.is_blocked, false) = false
        ORDER BY COALESCE(t.is_top_trusted, false) DESC, COALESCE(t.is_featured, false) DESC, t.created_at DESC
        LIMIT 200;
      `,
      sql`
        SELECT
          s.id,
          s.provider_id AS partner_id,
          s.route_name AS title,
          s.city,
          s.monthly_fare_pkr AS price_pkr,
          COALESCE(s.is_featured, false) AS is_featured,
          COALESCE(s.is_top_trusted, false) AS is_top_trusted,
          s.top_trusted_pinned_at,
          COALESCE(s.operator_name, u.business_name, u.full_name, 'Shuttle Partner') AS partner_name,
          COALESCE(u.phone, s.phone) AS partner_phone
        FROM shuttle_routes s
        LEFT JOIN users u ON u.id = s.provider_id
        WHERE COALESCE(s.is_active, true) = true
          AND COALESCE(s.moderation_status, 'APPROVED') = 'APPROVED'
          AND COALESCE(u.is_blocked, false) = false
        ORDER BY COALESCE(s.is_top_trusted, false) DESC, COALESCE(s.is_featured, false) DESC, s.created_at DESC
        LIMIT 200;
      `,
      sql`
        SELECT
          m.id,
          m.provider_id AS partner_id,
          (m.company_name || ' — ' || COALESCE(m.vehicle_size_tier, m.truck_type, 'Mover')) AS title,
          m.city,
          m.base_rate_pkr AS price_pkr,
          COALESCE(m.is_featured, false) AS is_featured,
          COALESCE(m.is_top_trusted, false) AS is_top_trusted,
          m.top_trusted_pinned_at,
          COALESCE(u.business_name, u.full_name, m.company_name) AS partner_name,
          COALESCE(u.phone, m.phone) AS partner_phone
        FROM mover_listings m
        LEFT JOIN users u ON u.id = m.provider_id
        WHERE COALESCE(m.is_paused, false) = false
          AND COALESCE(m.moderation_status, 'APPROVED') = 'APPROVED'
          AND COALESCE(u.is_blocked, false) = false
        ORDER BY COALESCE(m.is_top_trusted, false) DESC, COALESCE(m.is_featured, false) DESC, m.created_at DESC
        LIMIT 200;
      `,
    ]);

    const categories = {
      CAR_RENTAL: {
        pinnedId: cars.find((r: any) => r.is_top_trusted)?.id || null,
        listings: cars,
      },
      DRIVER: {
        pinnedId: drivers.find((r: any) => r.is_top_trusted)?.id || null,
        listings: drivers,
      },
      CITY_TO_CITY: {
        pinnedId: intercity.find((r: any) => r.is_top_trusted)?.id || null,
        listings: intercity,
      },
      PICK_AND_DROP: {
        pinnedId: shuttles.find((r: any) => r.is_top_trusted)?.id || null,
        listings: shuttles,
      },
      SHIFTING: {
        pinnedId: movers.find((r: any) => r.is_top_trusted)?.id || null,
        listings: movers,
      },
    };

    return NextResponse.json({ success: true, categories }, { headers: NO_STORE_HEADERS });
  } catch (error) {
    return safeApiError(error, 'Failed to load #1 Top Trusted Partner listings.');
  }
}

/**
 * POST /api/admin/top-trusted
 * Body: { category: 'CAR_RENTAL' | 'DRIVER' | 'CITY_TO_CITY' | 'PICK_AND_DROP' | 'SHIFTING', listingId: string | null }
 * Pins up to 1 listing per category at Rank #1 above all Featured Ads, or unpins when listingId is null/empty.
 */
export async function POST(req: NextRequest) {
  const csrfErr = validateCsrfOrigin(req);
  if (csrfErr) return csrfErr;

  const auth = await requireRoles(req, ['SUPER_ADMIN']);
  if (auth.error) return auth.error;

  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return jsonError('Invalid JSON payload.', 400);
    }

    const { category, listingId } = body as { category?: unknown; listingId?: unknown };
    if (!isTopTrustedCategory(category)) {
      return jsonError('Invalid category. Expected CAR_RENTAL, DRIVER, CITY_TO_CITY, PICK_AND_DROP, or SHIFTING.', 400);
    }

    const targetId = listingId ? String(listingId).trim() : '';
    if (targetId && !isValidUuid(targetId)) {
      return jsonError('Invalid listingId UUID.', 400);
    }

    const sql = getNeonSqlClient();

    if (category === 'CAR_RENTAL') {
      await syncFeaturedColumnsAndExpiry(sql, 'vehicle_listings');
      await sql`UPDATE vehicle_listings SET is_top_trusted = false, top_trusted_pinned_at = NULL WHERE COALESCE(is_top_trusted, false) = true;`;
      if (targetId) {
        const res = await sql`
          UPDATE vehicle_listings
          SET is_top_trusted = true, top_trusted_pinned_at = NOW(), updated_at = NOW()
          WHERE id = ${targetId}::uuid
          RETURNING id, title;
        `;
        if (res.length === 0) return jsonError('Vehicle listing not found.', 404);
      }
    } else if (category === 'DRIVER') {
      await syncFeaturedColumnsAndExpiry(sql, 'chauffeur_profiles');
      await sql`UPDATE chauffeur_profiles SET is_top_trusted = false, top_trusted_pinned_at = NULL WHERE COALESCE(is_top_trusted, false) = true;`;
      if (targetId) {
        const res = await sql`
          UPDATE chauffeur_profiles
          SET is_top_trusted = true, top_trusted_pinned_at = NOW(), updated_at = NOW()
          WHERE id = ${targetId}::uuid
          RETURNING id;
        `;
        if (res.length === 0) return jsonError('Driver profile not found.', 404);
      }
    } else if (category === 'CITY_TO_CITY') {
      await syncFeaturedColumnsAndExpiry(sql, 'intercity_trips');
      await sql`UPDATE intercity_trips SET is_top_trusted = false, top_trusted_pinned_at = NULL WHERE COALESCE(is_top_trusted, false) = true;`;
      if (targetId) {
        const res = await sql`
          UPDATE intercity_trips
          SET is_top_trusted = true, top_trusted_pinned_at = NOW()
          WHERE id = ${targetId}::uuid
          RETURNING id;
        `;
        if (res.length === 0) return jsonError('Intercity route not found.', 404);
      }
    } else if (category === 'PICK_AND_DROP') {
      await syncFeaturedColumnsAndExpiry(sql, 'shuttle_routes');
      await sql`UPDATE shuttle_routes SET is_top_trusted = false, top_trusted_pinned_at = NULL WHERE COALESCE(is_top_trusted, false) = true;`;
      if (targetId) {
        const res = await sql`
          UPDATE shuttle_routes
          SET is_top_trusted = true, top_trusted_pinned_at = NOW(), updated_at = NOW()
          WHERE id = ${targetId}::uuid
          RETURNING id;
        `;
        if (res.length === 0) return jsonError('Shuttle route not found.', 404);
      }
    } else if (category === 'SHIFTING') {
      await syncFeaturedColumnsAndExpiry(sql, 'mover_listings');
      await sql`UPDATE mover_listings SET is_top_trusted = false, top_trusted_pinned_at = NULL WHERE COALESCE(is_top_trusted, false) = true;`;
      if (targetId) {
        const res = await sql`
          UPDATE mover_listings
          SET is_top_trusted = true, top_trusted_pinned_at = NOW(), updated_at = NOW()
          WHERE id = ${targetId}::uuid
          RETURNING id;
        `;
        if (res.length === 0) return jsonError('Mover listing not found.', 404);
      }
    }

    return NextResponse.json(
      {
        success: true,
        category,
        pinnedId: targetId || null,
        message: targetId
          ? `Pinned as #1 Top Trusted Partner in ${category}.`
          : `Cleared #1 Top Trusted pin for ${category}.`,
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    return safeApiError(error, 'Failed to update #1 Top Trusted Partner pin.');
  }
}

