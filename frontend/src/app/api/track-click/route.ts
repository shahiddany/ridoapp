import { NextRequest, NextResponse } from 'next/server';
import { getNeonSqlClient } from '@/lib/db';
import { getSessionFromRequest } from '@/lib/session';
import { checkRateLimit, getClientIp, rateLimitExceededResponse } from '@/lib/rateLimit';
import {
  NO_STORE_HEADERS,
  jsonError,
  safeApiError,
  validateCsrfOrigin,
  sanitizePlainText,
  parseEnum,
  isValidUuid,
} from '@/lib/apiSecurity';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export type TrackedCtaType = 'VIEW' | 'BOOK_VEHICLE' | 'WHATSAPP' | 'IN_APP_CHAT' | 'CALL';
const VALID_CTA_TYPES = ['VIEW', 'BOOK_VEHICLE', 'WHATSAPP', 'IN_APP_CHAT', 'CALL'] as const;

export interface ServerTrackedEvent {
  id: string;
  clientIp: string;
  ctaType: TrackedCtaType;
  listingId: string;
  listingTitle: string;
  listerPhone: string;
  listerName: string;
  listerId?: string;
  category?: string;
  city: string;
  userId?: string;
  userRole?: string;
  userAgent?: string;
  timestamp: string;
}

export async function GET(req: NextRequest) {
  const clientIp = getClientIp(req);
  return NextResponse.json(
    {
      success: true,
      clientIp,
      timestamp: new Date().toISOString(),
    },
    { headers: NO_STORE_HEADERS }
  );
}

/**
 * POST /api/track-click
 * Persists views, In-App Chat clicks, WhatsApp clicks, Call clicks, and Booking requests into Neon DB `analytics_events`.
 */
export async function POST(req: NextRequest) {
  const csrfErr = validateCsrfOrigin(req);
  if (csrfErr) return csrfErr;

  const clientIp = getClientIp(req);
  const rl = checkRateLimit(`track:${clientIp}`, 60, 60_000);
  if (!rl.allowed) {
    return rateLimitExceededResponse(rl.retryAfterSec);
  }

  try {
    const session = await getSessionFromRequest(req);
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return jsonError('Invalid JSON payload.', 400);
    }

    const rawCta = body.ctaType;
    if (rawCta !== undefined && rawCta !== null && !parseEnum(rawCta, VALID_CTA_TYPES)) {
      return jsonError('Invalid ctaType.', 400);
    }

    const normalizedCta: TrackedCtaType = parseEnum(rawCta || 'WHATSAPP', VALID_CTA_TYPES) || 'WHATSAPP';
    const listingId = sanitizePlainText(body.listingId || 'unknown-listing', 100) || 'unknown-listing';
    let listingTitle = sanitizePlainText(body.listingTitle || 'Marketplace Listing', 150) || 'Marketplace Listing';
    const listerPhone = sanitizePlainText(body.listerPhone || '', 30);
    const listerName = sanitizePlainText(body.listerName || 'Verified Host', 100) || 'Verified Host';
    let listerId = sanitizePlainText(body.listerId || '', 100);
    const category = sanitizePlainText(body.category || 'CAR_RENTAL', 50) || 'CAR_RENTAL';
    const city = sanitizePlainText(body.city || 'Pakistan', 50) || 'Pakistan';

    // Always derive actor identity from verified session cookie (never trust client body)
    const userId = session?.id || '';
    const userRole = session?.role || 'GUEST';

    const sql = getNeonSqlClient();
    let verifiedListing: {
      owner_id: string;
      title: string;
      owner_role: string | null;
      owner_subtype: string | null;
      resolved_category: string | null;
    } | null = null;

    if (isValidUuid(listingId)) {
      const listingRows = await sql`
        WITH all_assets AS (
          SELECT v.id::text AS asset_id, v.owner_id, v.title, 'CAR_RENTAL' AS resolved_category
          FROM vehicle_listings v
          UNION ALL
          SELECT d.id::text AS asset_id, d.user_id AS owner_id, COALESCE(d.full_name, 'Verified Captain') AS title, 'DRIVER_PROFILE' AS resolved_category
          FROM chauffeur_profiles d
          UNION ALL
          SELECT ic.id::text AS asset_id, ic.provider_id AS owner_id, (ic.origin_city || ' to ' || ic.destination_city) AS title, 'CITY_TO_CITY' AS resolved_category
          FROM intercity_trips ic
          UNION ALL
          SELECT sh.id::text AS asset_id, sh.provider_id AS owner_id, COALESCE(sh.route_name, 'Pick & Drop Shuttle') AS title, 'PICK_AND_DROP' AS resolved_category
          FROM shuttle_routes sh
          UNION ALL
          SELECT mv.id::text AS asset_id, mv.provider_id AS owner_id, COALESCE(mv.company_name, 'Home Shifting & Cargo') AS title, 'HOME_SHIFTING' AS resolved_category
          FROM mover_listings mv
          UNION ALL
          SELECT u2.id::text AS asset_id, u2.id AS owner_id, COALESCE(u2.business_name, u2.full_name, 'Digital Showroom') AS title, 'STOREFRONT' AS resolved_category
          FROM users u2
          WHERE u2.role IN ('LISTER', 'DRIVER', 'PROVIDER') AND u2.deleted_at IS NULL
        )
        SELECT a.owner_id, a.title, a.resolved_category, u.role AS owner_role, u.provider_subtype AS owner_subtype
        FROM all_assets a
        LEFT JOIN users u ON u.id = a.owner_id
        WHERE a.asset_id = ${listingId}
        LIMIT 1;
      `.catch(() => []);
      if (listingRows[0]) {
        verifiedListing = listingRows[0] as {
          owner_id: string;
          title: string;
          owner_role: string | null;
          owner_subtype: string | null;
          resolved_category: string | null;
        };
        listerId = verifiedListing.owner_id;
        if (!body.listingTitle || body.listingTitle === 'Marketplace Listing' || body.listingTitle === 'Listing') {
          listingTitle = sanitizePlainText(verifiedListing.title, 150) || listingTitle;
        }
      }
    } else if (isValidUuid(listerId)) {
      const ownerRows = await sql`
        SELECT id AS owner_id, COALESCE(business_name, full_name, 'Verified Host') AS title, role AS owner_role, provider_subtype AS owner_subtype
        FROM users
        WHERE id = ${listerId}::uuid AND deleted_at IS NULL
        LIMIT 1;
      `.catch(() => []);
      if (ownerRows[0]) {
        verifiedListing = {
          ...(ownerRows[0] as { owner_id: string; title: string; owner_role: string | null; owner_subtype: string | null }),
          resolved_category: category,
        };
      }
    }

    const effectiveCategory =
      category === 'LISTER' && verifiedListing?.resolved_category
        ? verifiedListing.resolved_category
        : category;

    // Server-side 5-second burst deduplication so duplicate client calls on a single tap never inflate analytics
    const recentDup = await sql`
      SELECT id, created_at
      FROM analytics_events
      WHERE client_ip = ${clientIp}
        AND listing_id = ${listingId}
        AND event_type = ${normalizedCta}
        AND created_at >= NOW() - INTERVAL '5 seconds'
      ORDER BY created_at DESC
      LIMIT 1;
    `.catch(() => []);

    if (recentDup.length > 0) {
      return NextResponse.json(
        {
          success: true,
          deduplicated: true,
          event: {
            id: recentDup[0].id,
            ctaType: normalizedCta,
            listingId,
            listingTitle,
            timestamp: recentDup[0].created_at,
          },
          clientIp,
        },
        { headers: NO_STORE_HEADERS }
      );
    }

    const inserted = await sql`
      INSERT INTO analytics_events (
        event_type, listing_id, listing_title, category,
        lister_id, lister_name, lister_phone, city,
        user_id, user_role, client_ip
      ) VALUES (
        ${normalizedCta},
        ${listingId},
        ${listingTitle},
        ${effectiveCategory},
        ${listerId},
        ${listerName},
        ${listerPhone},
        ${city},
        ${userId},
        ${userRole},
        ${clientIp}
      )
      RETURNING id, created_at;
    `;

    if (userRole === 'CUSTOMER' && verifiedListing?.owner_id && verifiedListing.owner_id !== userId) {
      const dashboardPath = verifiedListing.owner_role === 'DRIVER'
        ? '/driver'
        : verifiedListing.owner_role === 'PROVIDER'
          ? String(verifiedListing.owner_subtype || '').toUpperCase() === 'CITY_TO_CITY'
            ? '/intercity'
            : '/provider'
          : '/lister';
      const alertTitle = `Customer activity: ${listingTitle}`;
      const activity = normalizedCta === 'VIEW' ? 'viewed this listing' : `selected ${normalizedCta.replaceAll('_', ' ').toLowerCase()}`;
      await sql`
        INSERT INTO notifications (user_id, type, title, message, link_url, is_read)
        SELECT
          ${verifiedListing.owner_id}::uuid,
          'ANALYTICS_ACTIVITY',
          ${alertTitle},
          ${`A registered customer ${activity}. Open analytics to review listing activity.`},
          ${`${dashboardPath}?tab=analytics&listingId=${encodeURIComponent(listingId)}`},
          FALSE
        WHERE NOT EXISTS (
          SELECT 1 FROM notifications
          WHERE user_id = ${verifiedListing.owner_id}::uuid
            AND type = 'ANALYTICS_ACTIVITY'
            AND title = ${alertTitle}
            AND created_at >= NOW() - INTERVAL '1 hour'
        );
      `.catch((error: unknown) => {
        console.error('Failed to create listing activity notification:', error);
      });
    }

    return NextResponse.json(
      {
        success: true,
        event: {
          id: inserted[0]?.id,
          ctaType: normalizedCta,
          listingId,
          listingTitle,
          timestamp: inserted[0]?.created_at || new Date().toISOString(),
        },
        clientIp,
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (err) {
    return safeApiError(err, 'Failed to log click event.');
  }
}
