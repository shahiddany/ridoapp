import { NextRequest, NextResponse } from 'next/server';
import { getNeonSqlClient } from '@/lib/db';
import { NO_STORE_HEADERS, requireRoles, safeApiError } from '@/lib/apiSecurity';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/**
 * GET /api/lister/dashboard - Summary for the authenticated lister/provider partner.
 * Every figure is scoped to the caller's own listings and bookings.
 */
export async function GET(req: NextRequest) {
  const auth = await requireRoles(req, ['LISTER', 'PROVIDER']);
  if (auth.error) return auth.error;
  const { session } = auth;

  try {
    const sql = getNeonSqlClient();

    const [profileRows, listingRows, eventRows, bookingRows, topListingRows, ledgerRows] = await Promise.all([
      sql`
        SELECT phone, full_name, business_name, city
        FROM users
        WHERE id = ${session.id}::uuid
        LIMIT 1;
      `,
      sql`
        SELECT
          COUNT(*)::int AS total,
          COUNT(*) FILTER (WHERE approval_status = 'APPROVED' AND NOT is_paused)::int AS live,
          COUNT(*) FILTER (WHERE is_paused)::int AS paused,
          COUNT(*) FILTER (WHERE approval_status <> 'APPROVED')::int AS pending
        FROM vehicle_listings
        WHERE owner_id = ${session.id}::uuid;
      `,
      sql`
        SELECT e.event_type, COUNT(*)::int AS count
        FROM analytics_events e
        WHERE e.created_at >= NOW() - INTERVAL '30 days'
          AND e.listing_id IN (SELECT id::text FROM vehicle_listings WHERE owner_id = ${session.id}::uuid)
        GROUP BY e.event_type;
      `,
      sql`
        SELECT booking_status, COUNT(*)::int AS count,
               COALESCE(SUM(total_amount_pkr), 0)::float AS amount
        FROM bookings
        WHERE lister_id = ${session.id}::uuid
        GROUP BY booking_status;
      `,
      sql`
        SELECT v.id, v.title, v.city, v.daily_rate_pkr::float AS daily_rate,
               v.is_paused, v.approval_status,
               COUNT(e.id) FILTER (WHERE e.event_type = 'VIEW')::int AS views,
               COUNT(e.id) FILTER (WHERE e.event_type IN ('WHATSAPP', 'CALL', 'IN_APP_CHAT'))::int AS contacts,
               COUNT(e.id) FILTER (WHERE e.event_type = 'BOOK_VEHICLE')::int AS booking_clicks
        FROM vehicle_listings v
        LEFT JOIN analytics_events e
          ON e.listing_id = v.id::text AND e.created_at >= NOW() - INTERVAL '30 days'
        WHERE v.owner_id = ${session.id}::uuid
        GROUP BY v.id
        ORDER BY views DESC, v.created_at DESC
        LIMIT 5;
      `,
      sql`
        SELECT
          COUNT(*)::int AS total_entries,
          COUNT(*) FILTER (WHERE rental_status IN ('ACTIVE', 'OVERDUE'))::int AS active_out,
          COALESCE(SUM(agreed_amount_pkr) FILTER (WHERE rental_status <> 'CANCELLED' AND DATE_TRUNC('month', handover_at) = DATE_TRUNC('month', NOW())), 0)::float AS month_sales_pkr,
          COALESCE(SUM(agreed_amount_pkr) FILTER (WHERE rental_status <> 'CANCELLED'), 0)::float AS all_time_sales_pkr
        FROM partner_rental_ledger
        WHERE partner_id = ${session.id}::uuid;
      `.catch(() => [{ total_entries: 0, active_out: 0, month_sales_pkr: 0, all_time_sales_pkr: 0 }]),
    ]);

    const profile = profileRows[0] || {};
    const listings = listingRows[0] || { total: 0, live: 0, paused: 0, pending: 0 };

    const events: Record<string, number> = {};
    for (const row of eventRows) events[String(row.event_type)] = Number(row.count) || 0;

    const bookingsByStatus: Record<string, number> = {};
    let revenueCollected = 0;
    let bookingsTotal = 0;
    for (const row of bookingRows) {
      const status = String(row.booking_status);
      bookingsByStatus[status] = Number(row.count) || 0;
      bookingsTotal += Number(row.count) || 0;
      if (status === 'CONFIRMED' || status === 'ACTIVE' || status === 'COMPLETED') {
        revenueCollected += Number(row.amount) || 0;
      }
    }

    const ledger = ledgerRows[0] || {
      total_entries: 0,
      active_out: 0,
      month_sales_pkr: 0,
      all_time_sales_pkr: 0,
    };

    return NextResponse.json(
      {
        success: true,
        profile: {
          name: profile.full_name || null,
          businessName: profile.business_name || null,
          city: profile.city || null,
          phone: profile.phone || null,
        },
        listings,
        ledger: {
          totalEntries: Number(ledger.total_entries || 0),
          activeOut: Number(ledger.active_out || 0),
          monthSalesPkr: Number(ledger.month_sales_pkr || 0),
          allTimeSalesPkr: Number(ledger.all_time_sales_pkr || 0),
        },
        last30Days: {
          views: events.VIEW || 0,
          whatsappClicks: events.WHATSAPP || 0,
          callClicks: events.CALL || 0,
          chatClicks: events.IN_APP_CHAT || 0,
          bookingClicks: events.BOOK_VEHICLE || 0,
          contacts: (events.WHATSAPP || 0) + (events.CALL || 0) + (events.IN_APP_CHAT || 0),
        },
        bookings: {
          total: bookingsTotal,
          pending: bookingsByStatus.PENDING || 0,
          confirmed: bookingsByStatus.CONFIRMED || 0,
          active: bookingsByStatus.ACTIVE || 0,
          completed: bookingsByStatus.COMPLETED || 0,
          cancelled: (bookingsByStatus.CANCELLED || 0) + (bookingsByStatus.DECLINED || 0),
          revenueCollected,
        },
        topListings: topListingRows.map((r: Record<string, unknown>) => ({
          id: String(r.id),
          title: r.title,
          city: r.city,
          dailyRate: Number(r.daily_rate) || 0,
          isPaused: Boolean(r.is_paused),
          approvalStatus: r.approval_status,
          views: Number(r.views) || 0,
          contacts: Number(r.contacts) || 0,
          bookingClicks: Number(r.booking_clicks) || 0,
        })),
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    return safeApiError(error, 'Failed to load dashboard.');
  }
}
