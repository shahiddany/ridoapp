import { NextRequest, NextResponse } from 'next/server';
import { getNeonSqlClient } from '@/lib/db';
import {
  NO_STORE_HEADERS,
  jsonError,
  safeApiError,
  requireRoles,
  parseIsoDate,
  parseEnum,
  sanitizePlainText,
} from '@/lib/apiSecurity';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const VALID_RANGES = ['TODAY', '7D', '30D', 'MONTH', 'YEAR', 'ALL', 'CUSTOM'] as const;

/**
 * GET /api/analytics?range=TODAY|7D|30D|MONTH|YEAR|ALL|CUSTOM&startDate=YYYY-MM-DD&endDate=YYYY-MM-DD
 * Protected RBAC analytics:
 * - CUSTOMER -> 403
 * - LISTER / DRIVER / PROVIDER -> strictly scoped to own listings/phone
 * - SUPER_ADMIN / AGENT -> full view with optional filters
 */
export async function GET(req: NextRequest) {
  const auth = await requireRoles(req, ['SUPER_ADMIN', 'AGENT', 'LISTER', 'DRIVER', 'PROVIDER']);
  if (auth.error) return auth.error;
  const { session } = auth;

  try {
    const { searchParams } = new URL(req.url);
    const rawRange = (searchParams.get('range') || '30D').toUpperCase();
    const range = parseEnum(rawRange, VALID_RANGES);
    if (!range) {
      return jsonError('Invalid range parameter.', 400);
    }

    const startDateParam = searchParams.get('startDate');
    const endDateParam = searchParams.get('endDate');
    const category = searchParams.get('category') ? sanitizePlainText(searchParams.get('category'), 50) : null;
    const requestedListerPhone = searchParams.get('listerPhone')
      ? sanitizePlainText(searchParams.get('listerPhone'), 80)
      : null;

    const now = new Date();
    let startDate: Date;
    let endDate: Date = new Date(now.getTime() + 24 * 60 * 60 * 1000);

    if (range === 'TODAY') {
      startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    } else if (range === '7D') {
      startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    } else if (range === '30D') {
      startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    } else if (range === 'MONTH') {
      startDate = new Date(now.getFullYear(), now.getMonth(), 1);
    } else if (range === 'YEAR') {
      startDate = new Date(now.getFullYear(), 0, 1);
    } else if (range === 'CUSTOM') {
      const validStart = parseIsoDate(startDateParam);
      if (!validStart) {
        return jsonError('Valid startDate (YYYY-MM-DD) is required for CUSTOM range.', 400);
      }
      startDate = new Date(validStart.slice(0, 10) + 'T00:00:00.000Z');
      if (endDateParam) {
        const validEnd = parseIsoDate(endDateParam);
        if (!validEnd) {
          return jsonError('Invalid endDate format (expected YYYY-MM-DD).', 400);
        }
        endDate = new Date(validEnd.slice(0, 10) + 'T23:59:59.999Z');
      }
      if (startDate.getTime() > endDate.getTime()) {
        return jsonError('startDate cannot be after endDate.', 400);
      }
    } else {
      startDate = new Date('2020-01-01T00:00:00.000Z');
    }

    const sql = getNeonSqlClient();
    const startIso = startDate.toISOString();
    const endIso = endDate.toISOString();

    const isStaff = session.role === 'SUPER_ADMIN' || session.role === 'AGENT';
    const sessionPhoneSuffix = String(session.phone || '').replace(/\D/g, '').slice(-9);

    const rows = isStaff
      ? await sql`
          SELECT
            id, event_type, listing_id, listing_title, category,
            lister_id, lister_name, lister_phone, city,
            client_ip, created_at
          FROM analytics_events
          WHERE created_at >= ${startIso}::timestamptz
            AND created_at <= ${endIso}::timestamptz
          ORDER BY created_at DESC
          LIMIT 5000;
        `
      : await sql`
          SELECT
            id, event_type, listing_id, listing_title, category,
            lister_id, lister_name, city,
            client_ip, created_at
          FROM analytics_events
          WHERE created_at >= ${startIso}::timestamptz
            AND created_at <= ${endIso}::timestamptz
            AND (
              lister_id = ${session.id}
              OR listing_id = ${session.id}
              OR (${sessionPhoneSuffix.length >= 9} AND RIGHT(REGEXP_REPLACE(COALESCE(lister_phone, ''), '[^0-9]', '', 'g'), 9) = ${sessionPhoneSuffix})
              OR listing_id IN (
                SELECT id::text FROM vehicle_listings WHERE owner_id = ${session.id}::uuid
                UNION ALL
                SELECT id::text FROM intercity_trips WHERE provider_id = ${session.id}::uuid
                UNION ALL
                SELECT id::text FROM shuttle_routes WHERE provider_id = ${session.id}::uuid
                UNION ALL
                SELECT id::text FROM mover_listings WHERE provider_id = ${session.id}::uuid
                UNION ALL
                SELECT id::text FROM chauffeur_profiles WHERE user_id = ${session.id}::uuid
              )
            )
          ORDER BY created_at DESC
          LIMIT 5000;
        `;

    // Also include real Neon DB bookings created in this date range so bookingRequests is 100% authoritative
    const dbBookingsInWindow = isStaff
      ? await sql`
          SELECT id, listing_id, listing_title, service_type, lister_id, driver_id, pickup_location, created_at
          FROM bookings
          WHERE created_at >= ${startIso}::timestamptz
            AND created_at <= ${endIso}::timestamptz
          ORDER BY created_at DESC
          LIMIT 1000;
        `.catch(() => [])
      : await sql`
          SELECT id, listing_id, listing_title, service_type, lister_id, driver_id, pickup_location, created_at
          FROM bookings
          WHERE created_at >= ${startIso}::timestamptz
            AND created_at <= ${endIso}::timestamptz
            AND (lister_id = ${session.id}::uuid OR driver_id = ${session.id}::uuid)
          ORDER BY created_at DESC
          LIMIT 1000;
        `.catch(() => []);

    const filtered = rows.filter((r: any) => {
      if (category && category !== 'ALL' && (r.category || '').toUpperCase() !== category.toUpperCase()) {
        return false;
      }
      if (isStaff && requestedListerPhone) {
        const pNorm = requestedListerPhone.replace(/\D/g, '').slice(-9);
        const rNorm = String(r.lister_phone || '').replace(/\D/g, '').slice(-9);
        const nameMatch = String(r.lister_name || '').toLowerCase() === requestedListerPhone.toLowerCase();
        if (!nameMatch && (!pNorm || pNorm !== rNorm)) return false;
      }
      return true;
    });

    let views = 0;
    let inAppChats = 0;
    let whatsappClicks = 0;
    let callClicks = 0;
    let bookingRequests = 0;

    const bucketByDate: Record<string, { label: string; views: number; chat: number; whatsapp: number; call: number; bookings: number }> = {};
    const byListing: Record<string, {
      id: string;
      name: string;
      category: string;
      city: string;
      ownerName: string;
      views: number;
      inAppChatClicks: number;
      whatsappClicks: number;
      callClicks: number;
      bookingRequests: number;
      ips: Set<string>;
    }> = {};

    const useMonthlyBuckets = range === 'YEAR' || range === 'ALL';

    for (const r of filtered) {
      const dt = new Date(r.created_at);
      const bucketKey = useMonthlyBuckets
        ? `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`
        : dt.toISOString().slice(0, 10);
      const bucketLabel = useMonthlyBuckets
        ? dt.toLocaleDateString('en-US', { month: 'short', year: 'numeric' })
        : dt.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });

      if (!bucketByDate[bucketKey]) {
        bucketByDate[bucketKey] = { label: bucketLabel, views: 0, chat: 0, whatsapp: 0, call: 0, bookings: 0 };
      }

      const lKey = r.listing_id || r.listing_title || 'unknown';
      if (!byListing[lKey]) {
        byListing[lKey] = {
          id: lKey,
          name: r.listing_title || 'Listing',
          category: r.category || 'CAR_RENTAL',
          city: r.city || 'Pakistan',
          ownerName: r.lister_name || 'Verified Host',
          views: 0,
          inAppChatClicks: 0,
          whatsappClicks: 0,
          callClicks: 0,
          bookingRequests: 0,
          ips: new Set<string>(),
        };
      }
      if (r.client_ip) byListing[lKey].ips.add(r.client_ip);

      const type = String(r.event_type || '').toUpperCase();
      if (type === 'VIEW') {
        views++;
        bucketByDate[bucketKey].views++;
        byListing[lKey].views++;
      } else if (type === 'IN_APP_CHAT') {
        inAppChats++;
        bucketByDate[bucketKey].chat++;
        byListing[lKey].inAppChatClicks++;
      } else if (type === 'WHATSAPP') {
        whatsappClicks++;
        bucketByDate[bucketKey].whatsapp++;
        byListing[lKey].whatsappClicks++;
      } else if (type === 'CALL') {
        callClicks++;
        bucketByDate[bucketKey].call++;
        byListing[lKey].callClicks++;
      } else if (type === 'BOOK_VEHICLE') {
        bookingRequests++;
        bucketByDate[bucketKey].bookings++;
        byListing[lKey].bookingRequests++;
      }
    }

    const allUniqueIps = new Set<string>();
    for (const r of filtered) {
      if (r.client_ip) allUniqueIps.add(String(r.client_ip));
    }

    // Merge real Neon DB `bookings` rows if no matching BOOK_VEHICLE click event was already logged for that listing on that day
    for (const bk of dbBookingsInWindow) {
      const lKey = bk.listing_id || bk.listing_title || String(bk.id);
      if (category && category !== 'ALL' && String(bk.service_type || '').toUpperCase() !== category.toUpperCase()) {
        continue;
      }
      const dt = new Date(bk.created_at);
      const bucketKey = useMonthlyBuckets
        ? `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`
        : dt.toISOString().slice(0, 10);
      const bucketLabel = useMonthlyBuckets
        ? dt.toLocaleDateString('en-US', { month: 'short', year: 'numeric' })
        : dt.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
      if (!bucketByDate[bucketKey]) {
        bucketByDate[bucketKey] = { label: bucketLabel, views: 0, chat: 0, whatsapp: 0, call: 0, bookings: 0 };
      }
      if (!byListing[lKey]) {
        byListing[lKey] = {
          id: lKey,
          name: bk.listing_title || 'Marketplace Booking',
          category: bk.service_type || 'CAR_RENTAL',
          city: bk.pickup_location || 'Pakistan',
          ownerName: 'Verified Host',
          views: 0,
          inAppChatClicks: 0,
          whatsappClicks: 0,
          callClicks: 0,
          bookingRequests: 0,
          ips: new Set<string>(),
        };
      }
      if (byListing[lKey].bookingRequests === 0) {
        bookingRequests++;
        bucketByDate[bucketKey].bookings++;
        byListing[lKey].bookingRequests++;
      }
    }

    const series = Object.keys(bucketByDate)
      .sort()
      .map((k) => ({ dateKey: k, ...bucketByDate[k] }));

    const listings = Object.values(byListing)
      .map((l) => {
        const actions = l.inAppChatClicks + l.whatsappClicks + l.callClicks + l.bookingRequests;
        const effectiveViews = Math.max(l.views, actions);
        return {
          id: l.id,
          name: l.name,
          category: l.category,
          city: l.city,
          ownerName: l.ownerName,
          views: l.views,
          inAppChatClicks: l.inAppChatClicks,
          whatsappClicks: l.whatsappClicks,
          callClicks: l.callClicks,
          bookingRequests: l.bookingRequests,
          totalActions: actions,
          uniqueIps: l.ips.size,
          conversionRate: effectiveViews > 0 ? `${((actions / effectiveViews) * 100).toFixed(1)}%` : '0.0%',
        };
      })
      .sort((a, b) => b.totalActions + b.views - (a.totalActions + a.views));

    // Never expose raw client_ip or visitor user_id in API responses
    const recentEvents = filtered.slice(0, 50).map((e: any) => ({
      id: e.id,
      event_type: e.event_type,
      listing_id: e.listing_id,
      listing_title: e.listing_title,
      category: e.category,
      lister_name: e.lister_name,
      city: e.city,
      created_at: e.created_at,
    }));

    return NextResponse.json(
      {
        success: true,
        range,
        startIso,
        endIso,
        totals: {
          views,
          inAppChats,
          whatsappClicks,
          callClicks,
          bookingRequests,
          totalActions: inAppChats + whatsappClicks + callClicks + bookingRequests,
          totalEvents: filtered.length,
          uniqueVisitors: allUniqueIps.size,
        },
        series,
        listings,
        recentEvents,
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    return safeApiError(error, 'Failed to load analytics.');
  }
}
