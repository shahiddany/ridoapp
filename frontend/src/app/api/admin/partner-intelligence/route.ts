import { NextRequest, NextResponse } from 'next/server';
import { getNeonSqlClient } from '@/lib/db';
import { getStoreSecureToken } from '@/data/storefrontEngine';
import {
  NO_STORE_HEADERS,
  jsonError,
  requireRoles,
  safeApiError,
  hasStaffPermission,
} from '@/lib/apiSecurity';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export type PartnerHealthStatus = 'THRIVING' | 'ACTIVE_NO_LEADS' | 'NEEDS_SETUP' | 'INACTIVE_SUB';

/**
 * GET /api/admin/partner-intelligence
 * Real-time Neon DB Partner Intelligence, Zero-Lead Root-Cause Diagnostics & Sales Log Audit
 * Accessible to SUPER_ADMIN and RBAC-authorized AGENT staff.
 */
export async function GET(req: NextRequest) {
  const auth = await requireRoles(req, ['SUPER_ADMIN', 'AGENT']);
  if (auth.error) return auth.error;
  const { session } = auth;

  try {
    const sql = getNeonSqlClient();

    if (session.role === 'AGENT') {
      const allowed = await hasStaffPermission(sql, session, [
        'partner.intelligence',
        'reports.view_dashboard',
        'reports.view_lister',
        'listing.view',
        'customer.view',
      ]);
      if (!allowed) {
        return jsonError('Forbidden: Agent lacks Partner Intelligence & Sales Log Audit permission.', 403);
      }
    }

    await sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS showroom_token TEXT UNIQUE;`.catch(() => {});

    // Run parallel live Neon DB aggregations across all partner domains
    const [
      partnerRows,
      subRows,
      carAggRows,
      intercityAggRows,
      shuttleAggRows,
      moverAggRows,
      driverAggRows,
      analyticsRows,
      bookingAggRows,
      ledgerAggRows,
    ] = await Promise.all([
      sql`
        SELECT
          id,
          full_name,
          business_name,
          phone,
          email,
          city,
          role,
          provider_subtype,
          showroom_token,
          is_deactivated,
          is_blocked,
          created_at,
          updated_at
        FROM users
        WHERE role IN ('LISTER', 'DRIVER', 'PROVIDER')
          AND deleted_at IS NULL
        ORDER BY created_at DESC;
      `,
      sql`
        SELECT DISTINCT ON (us.user_id)
          us.user_id,
          us.status,
          us.expires_at,
          us.started_at,
          us.amount_paid_pkr,
          COALESCE(sp.plan_name, us.plan_name, 'Partner Plan') AS plan_name,
          COALESCE(sp.includes_verified_badge, FALSE) AS includes_verified_badge,
          COALESCE(sp.featured_quota, 0)::int AS featured_quota,
          COALESCE(sp.weekly_boost_quota, 0)::int AS weekly_boost_quota
        FROM user_subscriptions us
        LEFT JOIN subscription_plans sp ON sp.id = us.plan_id
        ORDER BY
          us.user_id,
          CASE WHEN us.status = 'ACTIVE' THEN 0 WHEN us.status = 'PENDING_APPROVAL' THEN 1 ELSE 2 END,
          us.expires_at DESC NULLS LAST,
          us.created_at DESC;
      `.catch(() => []),
      sql`
        SELECT
          owner_id AS partner_id,
          COUNT(*)::int AS total_count,
          COUNT(*) FILTER (WHERE COALESCE(approval_status, 'PENDING_APPROVAL') = 'APPROVED' AND COALESCE(is_paused, FALSE) = FALSE)::int AS live_count,
          COUNT(*) FILTER (WHERE COALESCE(approval_status, 'PENDING_APPROVAL') <> 'APPROVED')::int AS pending_count,
          COUNT(*) FILTER (WHERE COALESCE(is_paused, FALSE) = TRUE)::int AS paused_count,
          COUNT(*) FILTER (WHERE COALESCE(is_featured, FALSE) = TRUE OR ad_tier = 'FEATURED')::int AS featured_count,
          COUNT(*) FILTER (
            WHERE COALESCE(approval_status, 'PENDING_APPROVAL') = 'APPROVED'
              AND (
                image_gallery IS NULL
                OR COALESCE(array_length(image_gallery, 1), 0) = 0
                OR COALESCE(image_gallery[1], '') LIKE '%images.unsplash.com%'
              )
          )::int AS missing_photos_count,
          COALESCE(AVG(daily_rate_pkr) FILTER (WHERE COALESCE(daily_rate_pkr, 0) > 0), 0)::float AS avg_rate_pkr
        FROM vehicle_listings
        GROUP BY owner_id;
      `.catch(() => []),
      sql`
        SELECT
          provider_id AS partner_id,
          COUNT(*)::int AS total_count,
          COUNT(*) FILTER (WHERE COALESCE(is_paused, FALSE) = FALSE AND COALESCE(moderation_status, 'APPROVED') = 'APPROVED')::int AS live_count,
          COUNT(*) FILTER (WHERE COALESCE(moderation_status, 'APPROVED') <> 'APPROVED')::int AS pending_count,
          COUNT(*) FILTER (WHERE COALESCE(is_paused, FALSE) = TRUE)::int AS paused_count,
          COUNT(*) FILTER (WHERE COALESCE(is_featured, FALSE) = TRUE)::int AS featured_count
        FROM intercity_trips
        GROUP BY provider_id;
      `.catch(() => []),
      sql`
        SELECT
          provider_id AS partner_id,
          COUNT(*)::int AS total_count,
          COUNT(*) FILTER (WHERE COALESCE(is_active, TRUE) = TRUE AND COALESCE(moderation_status, 'APPROVED') = 'APPROVED')::int AS live_count,
          COUNT(*) FILTER (WHERE COALESCE(moderation_status, 'APPROVED') <> 'APPROVED')::int AS pending_count,
          COUNT(*) FILTER (WHERE COALESCE(is_active, TRUE) = FALSE)::int AS paused_count,
          COUNT(*) FILTER (WHERE COALESCE(is_featured, FALSE) = TRUE)::int AS featured_count
        FROM shuttle_routes
        GROUP BY provider_id;
      `.catch(() => []),
      sql`
        SELECT
          provider_id AS partner_id,
          COUNT(*)::int AS total_count,
          COUNT(*) FILTER (WHERE COALESCE(is_paused, FALSE) = FALSE AND COALESCE(moderation_status, 'APPROVED') = 'APPROVED')::int AS live_count,
          COUNT(*) FILTER (WHERE COALESCE(moderation_status, 'APPROVED') <> 'APPROVED')::int AS pending_count,
          COUNT(*) FILTER (WHERE COALESCE(is_paused, FALSE) = TRUE)::int AS paused_count,
          COUNT(*) FILTER (WHERE COALESCE(is_featured, FALSE) = TRUE)::int AS featured_count
        FROM mover_listings
        GROUP BY provider_id;
      `.catch(() => []),
      sql`
        SELECT
          user_id AS partner_id,
          COUNT(*)::int AS total_count,
          COUNT(*) FILTER (WHERE COALESCE(is_paused, FALSE) = FALSE AND COALESCE(moderation_status, 'APPROVED') = 'APPROVED' AND COALESCE(duty_status, 'AVAILABLE') <> 'OFFLINE')::int AS live_count,
          COUNT(*) FILTER (WHERE COALESCE(moderation_status, 'APPROVED') <> 'APPROVED')::int AS pending_count,
          COUNT(*) FILTER (WHERE COALESCE(is_paused, FALSE) = TRUE OR COALESCE(duty_status, 'AVAILABLE') = 'OFFLINE')::int AS paused_count,
          COUNT(*) FILTER (WHERE COALESCE(is_featured, FALSE) = TRUE)::int AS featured_count,
          MAX(COALESCE(duty_status, 'AVAILABLE')) AS duty_status,
          COALESCE(AVG(daily_12h_rate_pkr), 0)::float AS avg_rate_pkr
        FROM chauffeur_profiles
        GROUP BY user_id;
      `.catch(() => []),
      sql`
        WITH all_partner_assets AS (
          SELECT id::text AS asset_id, owner_id AS partner_id FROM vehicle_listings
          UNION ALL
          SELECT id::text AS asset_id, provider_id AS partner_id FROM intercity_trips
          UNION ALL
          SELECT id::text AS asset_id, provider_id AS partner_id FROM shuttle_routes
          UNION ALL
          SELECT id::text AS asset_id, provider_id AS partner_id FROM mover_listings
          UNION ALL
          SELECT id::text AS asset_id, user_id AS partner_id FROM chauffeur_profiles
          UNION ALL
          SELECT id::text AS asset_id, id AS partner_id FROM users WHERE role IN ('LISTER', 'DRIVER', 'PROVIDER')
        )
        SELECT
          a.partner_id,
          COUNT(e.id) FILTER (WHERE e.event_type = 'VIEW')::int AS views_30d,
          COUNT(e.id) FILTER (WHERE e.event_type = 'WHATSAPP')::int AS whatsapp_30d,
          COUNT(e.id) FILTER (WHERE e.event_type = 'CALL')::int AS calls_30d,
          COUNT(e.id) FILTER (WHERE e.event_type = 'IN_APP_CHAT')::int AS chats_30d,
          COUNT(e.id) FILTER (WHERE e.event_type LIKE 'BOOK%')::int AS booking_clicks_30d,
          MAX(e.created_at) AS last_event_at
        FROM all_partner_assets a
        JOIN analytics_events e
          ON (e.listing_id = a.asset_id OR e.lister_id = a.partner_id::text)
         AND e.created_at >= NOW() - INTERVAL '30 days'
        GROUP BY a.partner_id;
      `.catch(() => []),
      sql`
        SELECT
          COALESCE(lister_id, driver_id) AS partner_id,
          COUNT(*)::int AS total_bookings,
          COUNT(*) FILTER (WHERE booking_status IN ('CONFIRMED', 'ACTIVE', 'COMPLETED'))::int AS confirmed_bookings,
          COUNT(*) FILTER (WHERE created_at >= NOW() - INTERVAL '30 days')::int AS bookings_30d,
          COALESCE(SUM(total_amount_pkr) FILTER (WHERE booking_status IN ('CONFIRMED', 'ACTIVE', 'COMPLETED')), 0)::float AS online_revenue_pkr
        FROM bookings
        WHERE COALESCE(lister_id, driver_id) IS NOT NULL
        GROUP BY COALESCE(lister_id, driver_id);
      `.catch(() => []),
      sql`
        SELECT
          partner_id,
          COUNT(*)::int AS total_entries,
          COUNT(*) FILTER (WHERE rental_status IN ('ACTIVE', 'OVERDUE'))::int AS active_custody_count,
          COALESCE(SUM(agreed_amount_pkr) FILTER (WHERE rental_status <> 'CANCELLED' AND DATE_TRUNC('month', handover_at) = DATE_TRUNC('month', NOW())), 0)::float AS month_sales_pkr,
          COALESCE(SUM(agreed_amount_pkr) FILTER (WHERE rental_status <> 'CANCELLED'), 0)::float AS total_sales_pkr,
          MAX(created_at) AS last_ledger_at
        FROM partner_rental_ledger
        GROUP BY partner_id;
      `.catch(() => []),
    ]);

    const subMap = new Map<string, any>();
    for (const s of subRows) subMap.set(String(s.user_id), s);

    const carMap = new Map<string, any>();
    const cityRateBuckets = new Map<string, number[]>();
    for (const c of carAggRows) {
      carMap.set(String(c.partner_id), c);
    }

    const intercityMap = new Map<string, any>();
    for (const r of intercityAggRows) intercityMap.set(String(r.partner_id), r);

    const shuttleMap = new Map<string, any>();
    for (const s of shuttleAggRows) shuttleMap.set(String(s.partner_id), s);

    const moverMap = new Map<string, any>();
    for (const m of moverAggRows) moverMap.set(String(m.partner_id), m);

    const driverMap = new Map<string, any>();
    for (const d of driverAggRows) driverMap.set(String(d.partner_id), d);

    const analyticsMap = new Map<string, any>();
    for (const a of analyticsRows) analyticsMap.set(String(a.partner_id), a);

    const bookingMap = new Map<string, any>();
    for (const b of bookingAggRows) bookingMap.set(String(b.partner_id), b);

    const ledgerMap = new Map<string, any>();
    for (const l of ledgerAggRows) ledgerMap.set(String(l.partner_id), l);

    // Compute city-level average daily rates for pricing diagnostics
    for (const p of partnerRows) {
      const pid = String(p.id);
      const cityKey = String(p.city || 'Pakistan').trim().toLowerCase();
      const carRate = Number(carMap.get(pid)?.avg_rate_pkr || 0);
      if (carRate > 0) {
        const arr = cityRateBuckets.get(cityKey) || [];
        arr.push(carRate);
        cityRateBuckets.set(cityKey, arr);
      }
    }

    const cityAvgRateMap = new Map<string, number>();
    cityRateBuckets.forEach((arr, key) => {
      const sum = arr.reduce((acc, v) => acc + v, 0);
      cityAvgRateMap.set(key, sum / Math.max(1, arr.length));
    });

    const partners = partnerRows.map((p: any) => {
      const pid = String(p.id);
      const role = String(p.role || 'LISTER').toUpperCase();
      const sub = subMap.get(pid);
      const isSubActive = Boolean(
        sub &&
          sub.status === 'ACTIVE' &&
          (!sub.expires_at || new Date(sub.expires_at).getTime() > Date.now()) &&
          !p.is_deactivated &&
          !p.is_blocked
      );
      const subStatus = p.is_deactivated || p.is_blocked ? 'DEACTIVATED' : sub?.status || 'UNSUBSCRIBED';

      const car = carMap.get(pid) || {};
      const c2c = intercityMap.get(pid) || {};
      const sht = shuttleMap.get(pid) || {};
      const mov = moverMap.get(pid) || {};
      const drv = driverMap.get(pid) || {};

      const totalListings =
        Number(car.total_count || 0) +
        Number(c2c.total_count || 0) +
        Number(sht.total_count || 0) +
        Number(mov.total_count || 0) +
        Number(drv.total_count || 0);
      const liveListings =
        Number(car.live_count || 0) +
        Number(c2c.live_count || 0) +
        Number(sht.live_count || 0) +
        Number(mov.live_count || 0) +
        Number(drv.live_count || 0);
      const pendingListings =
        Number(car.pending_count || 0) +
        Number(c2c.pending_count || 0) +
        Number(sht.pending_count || 0) +
        Number(mov.pending_count || 0) +
        Number(drv.pending_count || 0);
      const pausedListings =
        Number(car.paused_count || 0) +
        Number(c2c.paused_count || 0) +
        Number(sht.paused_count || 0) +
        Number(mov.paused_count || 0) +
        Number(drv.paused_count || 0);
      const featuredListings =
        Number(car.featured_count || 0) +
        Number(c2c.featured_count || 0) +
        Number(sht.featured_count || 0) +
        Number(mov.featured_count || 0) +
        Number(drv.featured_count || 0);
      const missingPhotosCount = Number(car.missing_photos_count || 0);

      const an = analyticsMap.get(pid) || {};
      const views30d = Number(an.views_30d || 0);
      const whatsapp30d = Number(an.whatsapp_30d || 0);
      const calls30d = Number(an.calls_30d || 0);
      const chats30d = Number(an.chats_30d || 0);
      const bookingClicks30d = Number(an.booking_clicks_30d || 0);

      const bk = bookingMap.get(pid) || {};
      const totalOnlineBookings = Number(bk.total_bookings || 0);
      const confirmedBookings = Number(bk.confirmed_bookings || 0);
      const bookings30d = Number(bk.bookings_30d || 0);
      const onlineRevenuePkr = Number(bk.online_revenue_pkr || 0);

      const totalLeads30d = whatsapp30d + calls30d + chats30d + bookings30d;

      const ld = ledgerMap.get(pid) || {};
      const ledgerEntries = Number(ld.total_entries || 0);
      const activeCustodyCount = Number(ld.active_custody_count || 0);
      const monthKhataSalesPkr = Number(ld.month_sales_pkr || 0);
      const totalKhataSalesPkr = Number(ld.total_sales_pkr || 0);

      const token = String(p.showroom_token || getStoreSecureToken(pid));
      const showroomPath = role === 'DRIVER' ? `/driver/${token}` : `/store/${token}`;

      // Root-cause diagnostics & coaching recommendations for Admin / Agents
      const diagnostics: { severity: 'CRITICAL' | 'WARN' | 'TIP'; issue: string; recommendation: string }[] = [];

      if (p.is_deactivated || p.is_blocked) {
        diagnostics.push({
          severity: 'CRITICAL',
          issue: 'Profile is deactivated or blocked',
          recommendation: 'Verify compliance status before reactivating public showroom visibility.',
        });
      } else if (!isSubActive) {
        diagnostics.push({
          severity: 'CRITICAL',
          issue:
            subStatus === 'PENDING_APPROVAL'
              ? 'Subscription payment slip awaiting approval'
              : 'No active subscription pass (Showroom & listings hidden)',
          recommendation:
            subStatus === 'PENDING_APPROVAL'
              ? 'Review & approve pending payment slip in Approvals tab so partner listings go LIVE immediately.'
              : 'Contact partner to activate or renew a subscription package (or offer a starter/renewal promo code).',
        });
      }

      if (totalListings === 0) {
        diagnostics.push({
          severity: 'CRITICAL',
          issue: '0 listings / profile services created',
          recommendation:
            role === 'DRIVER'
              ? 'Guide captain to complete duty rates, bio, and licence details in Driver Cockpit.'
              : 'Assist partner in adding their first vehicle or route so their Encrypted Showroom Link is populated.',
        });
      } else if (liveListings === 0) {
        if (pendingListings > 0) {
          diagnostics.push({
            severity: 'WARN',
            issue: `${pendingListings} listing(s) stuck in Pending Approval`,
            recommendation: 'Inspect and approve clean pending listings so customers can discover them.',
          });
        }
        if (pausedListings > 0) {
          diagnostics.push({
            severity: 'WARN',
            issue: `${pausedListings} listing(s) currently Paused / Offline`,
            recommendation:
              role === 'DRIVER'
                ? 'Captain duty switch is set to OFFLINE. Advise switching to ONLINE in Cockpit.'
                : 'Partner has paused their vehicles/routes. Advise unpausing active inventory.',
          });
        }
      }

      if (missingPhotosCount > 0) {
        diagnostics.push({
          severity: 'WARN',
          issue: `${missingPhotosCount} approved vehicle(s) missing real uploaded photos`,
          recommendation: 'Listings with real exterior & interior photos get 3x more leads. Guide partner to upload clear car photos.',
        });
      }

      const cityKey = String(p.city || 'Pakistan').trim().toLowerCase();
      const cityAvg = cityAvgRateMap.get(cityKey) || 0;
      const partnerAvgRate = Number(car.avg_rate_pkr || 0);
      if (isSubActive && liveListings > 0 && partnerAvgRate > 0 && cityAvg > 0 && partnerAvgRate > cityAvg * 1.35 && totalLeads30d === 0) {
        diagnostics.push({
          severity: 'WARN',
          issue: `Average daily rate (PKR ${Math.round(partnerAvgRate).toLocaleString()}) is >35% above ${p.city || 'city'} average (PKR ${Math.round(cityAvg).toLocaleString()})`,
          recommendation: 'Suggest competitive daily/weekly tariff adjustments to convert viewers into WhatsApp & booking inquiries.',
        });
      }

      if (isSubActive && liveListings > 0 && views30d > 5 && totalLeads30d === 0) {
        diagnostics.push({
          severity: 'WARN',
          issue: `${views30d} profile/listing views in 30 days but 0 leads`,
          recommendation: 'Customers are viewing but not contacting. Recommend clearer descriptions, competitive rates, and enabling Auto-Reply.',
        });
      } else if (isSubActive && liveListings > 0 && views30d <= 5 && totalLeads30d === 0) {
        diagnostics.push({
          severity: 'WARN',
          issue: 'Low marketplace impressions & 0 leads in last 30 days',
          recommendation:
            featuredListings === 0
              ? 'Recommend sharing their Encrypted Showroom Link on WhatsApp Status and using Featured / Weekly Boost slots.'
              : 'Encourage sharing their Encrypted Showroom Link directly with repeat WhatsApp clients.',
        });
      }

      if (!p.phone || String(p.phone).trim().length < 10) {
        diagnostics.push({
          severity: 'CRITICAL',
          issue: 'Missing valid WhatsApp / mobile phone number',
          recommendation: 'Update partner contact number so customers can call or WhatsApp directly.',
        });
      }

      if (isSubActive && ledgerEntries === 0) {
        diagnostics.push({
          severity: 'TIP',
          issue: 'Not using Direct Sales Log & Customer Finder yet',
          recommendation:
            'Guide partner to log direct bookings, passenger/client IDs, and trip/rental records in their dashboard Sales Log for monthly revenue & customer lookup.',
        });
      }

      let healthStatus: PartnerHealthStatus = 'THRIVING';
      if (!isSubActive) {
        healthStatus = 'INACTIVE_SUB';
      } else if (liveListings === 0) {
        healthStatus = 'NEEDS_SETUP';
      } else if (totalLeads30d === 0 && totalOnlineBookings === 0) {
        healthStatus = 'ACTIVE_NO_LEADS';
      }

      return {
        id: pid,
        name: p.full_name || 'Partner',
        businessName: p.business_name || p.full_name || 'Partner Business',
        phone: p.phone || '',
        email: p.email || '',
        city: p.city || 'Pakistan',
        role,
        providerSubtype: p.provider_subtype || null,
        createdAt: p.created_at,
        showroomToken: token,
        showroomPath,
        isShowroomLive: isSubActive && liveListings > 0,
        subscription: {
          isActive: isSubActive,
          status: subStatus,
          planName: sub?.plan_name || 'Unsubscribed',
          expiresAt: sub?.expires_at || null,
          verifiedBadge: Boolean(isSubActive && sub?.includes_verified_badge),
          featuredQuota: Number(sub?.featured_quota || 0),
          weeklyBoostQuota: Number(sub?.weekly_boost_quota || 0),
        },
        inventory: {
          total: totalListings,
          live: liveListings,
          pending: pendingListings,
          paused: pausedListings,
          featured: featuredListings,
          missingPhotos: missingPhotosCount,
        },
        performance30d: {
          views: views30d,
          whatsapp: whatsapp30d,
          calls: calls30d,
          chats: chats30d,
          bookingClicks: bookingClicks30d,
          onlineBookings: bookings30d,
          totalLeads: totalLeads30d,
          conversionPct: views30d > 0 ? Math.min(100, Math.round((totalLeads30d / views30d) * 100)) : 0,
        },
        business: {
          totalOnlineBookings,
          confirmedBookings,
          onlineRevenuePkr,
          ledgerEntries,
          activeCustodyCount,
          monthKhataSalesPkr,
          totalKhataSalesPkr,
          combinedRevenuePkr: onlineRevenuePkr + totalKhataSalesPkr,
          lastActivityAt: ld.last_ledger_at || an.last_event_at || p.updated_at || p.created_at,
        },
        healthStatus,
        diagnostics,
      };
    });

    const summary = {
      totalPartners: partners.length,
      activeSubscribers: partners.filter((p) => p.subscription.isActive).length,
      liveShowrooms: partners.filter((p) => p.isShowroomLive).length,
      zeroLeadActivePartners: partners.filter((p) => p.healthStatus === 'ACTIVE_NO_LEADS' || p.healthStatus === 'NEEDS_SETUP').length,
      inactiveSubPartners: partners.filter((p) => p.healthStatus === 'INACTIVE_SUB').length,
      usingSalesKhataCount: partners.filter((p) => p.business.ledgerEntries > 0).length,
      activeVehiclesInCustody: partners.reduce((acc, p) => acc + p.business.activeCustodyCount, 0),
      monthKhataRevenuePkr: partners.reduce((acc, p) => acc + p.business.monthKhataSalesPkr, 0),
      totalCombinedBusinessPkr: partners.reduce((acc, p) => acc + p.business.combinedRevenuePkr, 0),
    };

    return NextResponse.json(
      {
        success: true,
        summary,
        partners,
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (err: any) {
    return safeApiError('Failed to compute Partner Intelligence & Diagnostics.', err);
  }
}

