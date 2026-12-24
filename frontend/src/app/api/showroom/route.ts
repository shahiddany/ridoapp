import { NextRequest, NextResponse } from 'next/server';
import { getNeonSqlClient } from '@/lib/db';
import { getSessionFromRequest } from '@/lib/session';
import { getStoreSecureToken, slugify } from '@/data/storefrontEngine';
import { getPartnerFeaturedEntitlement, syncFeaturedColumnsAndExpiry } from '@/lib/featuredHelper';
import { NO_STORE_HEADERS, jsonError, safeApiError, isValidUuid, sanitizePlainText } from '@/lib/apiSecurity';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/**
 * GET /api/showroom?token=sp-...  (public resolution of a partner showroom / captain profile)
 * GET /api/showroom?self=1        (authenticated partner fetches/mints their own encrypted public showroom token)
 */
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const selfFlag = searchParams.get('self') === '1';
    const rawToken = sanitizePlainText(searchParams.get('token') || '', 120);
    const sql = getNeonSqlClient();

    await sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS showroom_token TEXT UNIQUE;`.catch(() => {});

    // 1. Authenticated Partner fetching/minting their own single encrypted showroom token
    if (selfFlag) {
      const session = await getSessionFromRequest(req);
      if (!session || !isValidUuid(session.id)) {
        return jsonError('Authentication required.', 401);
      }

      const rows = await sql`
        SELECT id, full_name, business_name, phone, city, role, provider_subtype, showroom_token, avatar_url, bio, showroom_address, gps_location
        FROM users
        WHERE id = ${session.id}::uuid AND deleted_at IS NULL
        LIMIT 1;
      `;
      if (rows.length === 0) {
        return jsonError('Partner account not found.', 404);
      }

      let user = rows[0];
      let token = user.showroom_token ? String(user.showroom_token) : '';
      if (!token) {
        const updated = await sql`
          UPDATE users
          SET showroom_token = COALESCE(
            showroom_token,
            'sp-' || SUBSTRING(MD5('rido_showroom_v1_' || id::text) FROM 1 FOR 12)
          )
          WHERE id = ${session.id}::uuid
          RETURNING showroom_token;
        `;
        token = String(updated[0]?.showroom_token || getStoreSecureToken(session.id));
      }

      await syncFeaturedColumnsAndExpiry(sql, 'vehicle_listings');
      const ent = await getPartnerFeaturedEntitlement(sql, session.id);

      const isDriver = String(user.role).toUpperCase() === 'DRIVER';
      const publicPath = isDriver ? `/driver/${token}` : `/store/${token}`;

      return NextResponse.json(
        {
          success: true,
          token,
          publicPath,
          isSubscribed: ent.hasActiveSub,
          isVerifiedPartner: ent.isVerifiedPartner,
          featuredQuota: ent.featuredQuota,
          featuredEntitlementExpiresAt: ent.featuredEntitlementExpiresAt,
          partner: {
            id: user.id,
            name: user.full_name,
            businessName: user.business_name || user.full_name,
            city: user.city,
            role: user.role,
          },
        },
        { headers: NO_STORE_HEADERS }
      );
    }

    // 2. Public Showroom Resolution by Encrypted Token (or legacy slug/UUID)
    if (!rawToken) {
      return jsonError('Showroom token is required.', 400);
    }

    const norm = slugify(rawToken);

    const partnerRows = await sql`
      SELECT
        u.id, u.full_name, u.business_name, u.phone, u.city, u.role, u.provider_subtype,
        u.avatar_url, u.bio, u.showroom_address, u.gps_location, u.created_at,
        u.approved_services, u.is_deactivated, u.is_blocked,
        COALESCE(
          u.showroom_token,
          'sp-' || SUBSTRING(MD5('rido_showroom_v1_' || u.id::text) FROM 1 FOR 12)
        ) AS showroom_token
      FROM users u
      WHERE u.deleted_at IS NULL
        AND u.role IN ('LISTER', 'DRIVER', 'PROVIDER')
        AND (
          LOWER(COALESCE(u.showroom_token, '')) = LOWER(${rawToken})
          OR ('sp-' || SUBSTRING(MD5('rido_showroom_v1_' || u.id::text) FROM 1 FOR 12)) = LOWER(${rawToken})
          OR (${isValidUuid(rawToken)} AND u.id = ${isValidUuid(rawToken) ? rawToken : '00000000-0000-0000-0000-000000000000'}::uuid)
          OR REGEXP_REPLACE(LOWER(COALESCE(u.business_name, u.full_name, '')), '[^a-z0-9]+', '-', 'g') = ${norm}
          OR REGEXP_REPLACE(LOWER(COALESCE(u.full_name, '')), '[^a-z0-9]+', '-', 'g') = ${norm}
        )
      LIMIT 20;
    `;

    // Also match deterministic client-side getStoreSecureToken(id | businessName | name) if needed
    let partner: Record<string, any> | null = partnerRows[0] || null;
    if (!partner) {
      const allPartners = await sql`
        SELECT
          u.id, u.full_name, u.business_name, u.phone, u.city, u.role, u.provider_subtype,
          u.avatar_url, u.bio, u.showroom_address, u.gps_location, u.created_at,
          u.approved_services, u.is_deactivated, u.is_blocked,
          COALESCE(
            u.showroom_token,
            'sp-' || SUBSTRING(MD5('rido_showroom_v1_' || u.id::text) FROM 1 FOR 12)
          ) AS showroom_token
        FROM users u
        WHERE u.deleted_at IS NULL
          AND u.role IN ('LISTER', 'DRIVER', 'PROVIDER')
        LIMIT 300;
      `;
      partner =
        allPartners.find((p: any) => {
          const tId = getStoreSecureToken(String(p.id)).toLowerCase();
          const tBiz = getStoreSecureToken(String(p.business_name || '')).toLowerCase();
          const tName = getStoreSecureToken(String(p.full_name || '')).toLowerCase();
          const target = rawToken.toLowerCase();
          return target === tId || target === tBiz || target === tName;
        }) || null;
    }

    if (!partner) {
      return jsonError('Showroom not found.', 404);
    }

    // Backfill showroom_token if still null on DB row
    await sql`
      UPDATE users
      SET showroom_token = COALESCE(
        showroom_token,
        'sp-' || SUBSTRING(MD5('rido_showroom_v1_' || id::text) FROM 1 FOR 12)
      )
      WHERE id = ${partner.id}::uuid AND showroom_token IS NULL;
    `.catch(() => {});

    await syncFeaturedColumnsAndExpiry(sql, 'vehicle_listings');
    const ent = await getPartnerFeaturedEntitlement(sql, String(partner.id));
    const subRows = await sql`
      SELECT us.status, us.expires_at
      FROM user_subscriptions us
      WHERE us.user_id = ${partner.id}::uuid
        AND COALESCE(us.purchase_type, 'SUBSCRIPTION') <> 'FEATURED_ADDON'
      ORDER BY
        CASE WHEN us.status = 'ACTIVE' THEN 0 ELSE 1 END,
        us.expires_at DESC NULLS LAST,
        us.created_at DESC
      LIMIT 1;
    `.catch(() => []);

    const isPausedOrInactive = Boolean(partner.is_deactivated || partner.is_blocked || !ent.hasActiveSub);
    const isVerifiedPartner = ent.isVerifiedPartner;

    if (isPausedOrInactive) {
      return NextResponse.json(
        {
          success: true,
          showroom: {
            id: partner.id,
            token: partner.showroom_token,
            name: partner.business_name || partner.full_name || 'GoRido Partner',
            ownerName: partner.full_name || 'Partner',
            city: partner.city || 'Pakistan',
            role: partner.role,
            isSubscriptionActive: false,
            subscriptionStatus: subRows[0]?.status || 'UNSUBSCRIBED',
            verifiedBadge: false,
            cars: [],
            rides: [],
            shuttles: [],
            movers: [],
            driverProfile: null,
          },
        },
        { headers: NO_STORE_HEADERS }
      );
    }

    const phoneStr = String(partner.phone || '');
    const waStr = phoneStr.replace(/\D/g, '');
    const displayName = String(partner.business_name || partner.full_name || 'GoRido Showroom');

    const [carRows, rideRows, shuttleRows, moverRows, driverRows] = await Promise.all([
      sql`
        SELECT id, title, category, city, daily_rate_pkr, transmission, fuel_type, seating_capacity, with_driver, image_gallery, is_featured, ad_tier, COALESCE(is_top_trusted, false) as is_top_trusted
        FROM vehicle_listings
        WHERE owner_id = ${partner.id}::uuid
          AND COALESCE(moderation_status, approval_status, 'PENDING_APPROVAL') = 'APPROVED'
          AND COALESCE(is_paused, FALSE) = FALSE
        ORDER BY COALESCE(is_top_trusted, false) DESC, is_featured DESC, last_boosted_at DESC NULLS LAST, created_at DESC;
      `.catch(() => []),
      sql`
        SELECT
          id,
          ${displayName}::text AS operator_name,
          COALESCE(vehicle_type, 'AC Motorway Vehicle') AS vehicle_model,
          origin_city AS from_city,
          destination_city AS to_city,
          COALESCE(schedule_label, TO_CHAR(departure_time, 'HH12:MI AM')) AS departure_time,
          COALESCE(TO_CHAR(departure_time, 'YYYY-MM-DD'), 'Daily') AS departure_date,
          COALESCE(booking_mode, 'BOTH') AS ride_type,
          per_seat_fare_pkr,
          COALESCE(full_car_fare_pkr, per_seat_fare_pkr * COALESCE(total_seats, 4)) AS full_car_fare_pkr,
          available_seats,
          total_seats,
          COALESCE(pickup_point, origin_city) AS pickup_point,
          COALESCE(drop_point, destination_city) AS drop_point,
          COALESCE(baggage_allowance, 'Standard luggage') AS baggage_allowance,
          COALESCE(image_gallery, '{}') AS image_gallery,
          COALESCE(is_featured, FALSE) AS is_featured,
          COALESCE(is_top_trusted, FALSE) AS is_top_trusted
        FROM intercity_trips
        WHERE provider_id = ${partner.id}::uuid
          AND COALESCE(is_paused, FALSE) = FALSE
          AND COALESCE(moderation_status, 'APPROVED') = 'APPROVED'
        ORDER BY COALESCE(is_top_trusted, false) DESC, is_featured DESC, last_boosted_at DESC NULLS LAST, created_at DESC;
      `.catch(() => []),
      sql`
        SELECT
          id,
          route_name AS route_title,
          city,
          COALESCE(pickup_stops[1], split_part(route_name, ' to ', 1), city) AS origin_area,
          COALESCE(dropoff_stops[1], split_part(route_name, ' to ', 2), city) AS destination_area,
          (COALESCE(pickup_stops, '{}') || COALESCE(dropoff_stops, '{}')) AS stops,
          COALESCE(vehicle_model, 'AC Shuttle') AS vehicle_type,
          COALESCE(morning_time_label, morning_departure_time::text, '08:00 AM') AS morning_pickup,
          COALESCE(evening_time_label, evening_return_time::text, '05:30 PM') AS evening_return,
          COALESCE(operating_days, 'Mon - Sat') AS operating_days,
          available_seats AS vacant_seats,
          total_seats,
          monthly_fare_pkr,
          COALESCE(category, 'Office & Corporate') AS shuttle_category,
          COALESCE(image_gallery, '{}') AS image_gallery,
          COALESCE(is_featured, FALSE) AS is_featured,
          COALESCE(is_top_trusted, FALSE) AS is_top_trusted
        FROM shuttle_routes
        WHERE provider_id = ${partner.id}::uuid
          AND COALESCE(is_active, TRUE) = TRUE
          AND COALESCE(moderation_status, 'APPROVED') = 'APPROVED'
        ORDER BY COALESCE(is_top_trusted, false) DESC, is_featured DESC, last_boosted_at DESC NULLS LAST, created_at DESC;
      `.catch(() => []),
      sql`
        SELECT
          id,
          company_name,
          city,
          COALESCE(trucks, 'Shehzore / Mazda') AS truck_types,
          base_rate_pkr AS base_fare_pkr,
          per_km_rate_pkr,
          per_helper_rate_pkr AS helper_rate_pkr,
          COALESCE(vehicle_size_tier, 'Shehzore (2.5 Ton)') AS mover_category,
          COALESCE(service_areas, '{}') AS service_tags,
          COALESCE(image_gallery, '{}') AS image_gallery,
          COALESCE(is_featured, FALSE) AS is_featured,
          COALESCE(is_top_trusted, FALSE) AS is_top_trusted
        FROM mover_listings
        WHERE provider_id = ${partner.id}::uuid
          AND COALESCE(is_paused, FALSE) = FALSE
          AND COALESCE(moderation_status, 'APPROVED') = 'APPROVED'
        ORDER BY COALESCE(is_top_trusted, false) DESC, is_featured DESC, last_boosted_at DESC NULLS LAST, created_at DESC;
      `.catch(() => []),
      sql`
        SELECT id, experience_years, duty_status, languages, daily_12h_rate_pkr, outstation_daily_rate_pkr, monthly_rate_pkr, vehicle_expertise, license_category, bio, COALESCE(image_gallery, '{}') AS image_gallery, is_featured, COALESCE(is_top_trusted, false) as is_top_trusted
        FROM chauffeur_profiles
        WHERE user_id = ${partner.id}::uuid
          AND COALESCE(is_paused, FALSE) = FALSE
          AND COALESCE(moderation_status, 'APPROVED') = 'APPROVED'
        LIMIT 1;
      `.catch(() => []),
    ]);

    const cars = carRows.map((l: any) => {
      const rate = Number(l.daily_rate_pkr || 0);
      const imgs = Array.isArray(l.image_gallery)
        ? l.image_gallery.map(String).filter((u: string) => u && !u.includes('images.unsplash.com'))
        : [];
      return {
        id: String(l.id),
        name: String(l.title || 'Vehicle'),
        category: String(l.category || 'Sedans'),
        city: String(l.city || partner.city || 'Pakistan'),
        specs: `${l.transmission || 'Automatic'} · ${l.fuel_type || 'Petrol'} · ${l.seating_capacity || 4} Seats${l.with_driver ? ' · With Driver' : ' · Self-Drive'}`,
        price: `PKR ${rate.toLocaleString()} / day`,
        priceNum: rate,
        owner: displayName,
        phone: phoneStr,
        whatsapp: waStr,
        image: imgs[0] || '',
        images: imgs,
        tint: '#FFF1D6',
        rating: 4.9,
        isFeaturedDb: Boolean(l.is_featured || l.ad_tier === 'FEATURED'),
        isTopTrusted: Boolean(l.is_top_trusted),
        isVerified: isVerifiedPartner,
      };
    });

    const rides = rideRows.map((r: any) => ({
      id: String(r.id),
      op: String(r.operator_name || displayName),
      car: String(r.vehicle_model || 'AC Sedan'),
      fromCity: String(r.from_city || partner.city || 'Karachi'),
      toCity: String(r.to_city || 'Lahore'),
      bag: String(r.baggage_allowance || 'Standard luggage'),
      time: String(r.departure_time || 'Daily'),
      duration: 'Direct Highway',
      one: Number(r.full_car_fare_pkr || 0),
      ret: Math.round(Number(r.full_car_fare_pkr || 0) * 1.85),
      ver: isVerifiedPartner,
      isFeaturedDb: Boolean(r.is_featured),
      isTopTrusted: Boolean(r.is_top_trusted),
      tags: ['Direct Host'],
      category: String(r.ride_type || 'BOTH'),
      phone: phoneStr,
      whatsapp: waStr,
      rideType: r.ride_type || 'BOTH',
      availableSeats: Number(r.available_seats ?? 3),
      totalSeats: Number(r.total_seats ?? 4),
      pricePerSeat: r.per_seat_fare_pkr ? Number(r.per_seat_fare_pkr) : undefined,
      departureDate: r.departure_date || 'Daily',
      departureTime: r.departure_time || 'Daily',
      pickupPoint: r.pickup_point || r.from_city,
      dropPoint: r.drop_point || r.to_city,
      image: Array.isArray(r.image_gallery) && r.image_gallery[0] ? String(r.image_gallery[0]) : '',
      images: Array.isArray(r.image_gallery) ? r.image_gallery.map(String).filter(Boolean) : [],
      rating: 4.9,
    }));

    const shuttles = shuttleRows.map((s: any) => ({
      id: String(s.id),
      op: displayName,
      city: String(s.city || partner.city || 'Pakistan'),
      from: String(s.origin_area || ''),
      to: String(s.destination_area || ''),
      stops: Array.isArray(s.stops) ? s.stops : [],
      pick: String(s.morning_pickup || '08:00 AM'),
      back: String(s.evening_return || '05:30 PM'),
      van: String(s.vehicle_type || 'AC Shuttle'),
      days: String(s.operating_days || 'Mon – Sat'),
      seats: Number(s.vacant_seats ?? 4),
      total: Number(s.total_seats ?? 14),
      fare: `PKR ${Number(s.monthly_fare_pkr || 0).toLocaleString()} / month`,
      fareNum: Number(s.monthly_fare_pkr || 0),
      tags: [String(s.shuttle_category || 'Corporate Office')],
      category: (s.shuttle_category || 'Corporate Office') as any,
      phone: phoneStr,
      whatsapp: waStr,
      rating: 4.9,
      image: Array.isArray(s.image_gallery) && s.image_gallery[0] ? String(s.image_gallery[0]) : '',
      images: Array.isArray(s.image_gallery) ? s.image_gallery.map(String).filter(Boolean) : [],
      isFeaturedDb: Boolean(s.is_featured),
      isTopTrusted: Boolean(s.is_top_trusted),
      isVerified: isVerifiedPartner,
    }));

    const movers = moverRows.map((m: any) => ({
      id: String(m.id),
      name: String(m.company_name || displayName),
      city: String(m.city || partner.city || 'Pakistan'),
      trucks: Array.isArray(m.truck_types) ? m.truck_types.join(', ') : String(m.truck_types || 'Shehzore / Suzuki Ravi'),
      base: `PKR ${Number(m.base_fare_pkr || 0).toLocaleString()}`,
      baseNum: Number(m.base_fare_pkr || 0),
      km: `PKR ${Number(m.per_km_rate_pkr || 0).toLocaleString()}/km`,
      helper: `PKR ${Number(m.helper_rate_pkr || 0).toLocaleString()}/helper`,
      tags: Array.isArray(m.service_tags) ? m.service_tags : ['Home & Office Shifting'],
      category: (m.mover_category || 'Shehzore (2.5 Ton)') as any,
      phone: phoneStr,
      whatsapp: waStr,
      rating: 4.9,
      image: Array.isArray(m.image_gallery) && m.image_gallery[0] ? String(m.image_gallery[0]) : '',
      images: Array.isArray(m.image_gallery) ? m.image_gallery.map(String).filter(Boolean) : [],
      isFeaturedDb: Boolean(m.is_featured),
      isTopTrusted: Boolean(m.is_top_trusted),
      isVerified: isVerifiedPartner,
    }));

    const drv = driverRows[0] || null;

    return NextResponse.json(
      {
        success: true,
        showroom: {
          id: String(partner.id),
          token: String(partner.showroom_token),
          name: displayName,
          ownerName: String(partner.full_name || displayName),
          phone: phoneStr,
          whatsapp: waStr,
          city: String(partner.city || 'Pakistan'),
          address: partner.showroom_address || undefined,
          gpsLocation: partner.gps_location || undefined,
          avatarUrl: partner.avatar_url || undefined,
          about:
            partner.bio ||
            `Official digital showroom of ${displayName} in ${partner.city || 'Pakistan'}. Select any available vehicle or transport service below to connect directly.`,
          memberSince: partner.created_at ? String(new Date(partner.created_at).getFullYear()) : '2025',
          role: partner.role,
          providerSubtype: partner.provider_subtype,
          approvedServices: Array.isArray(partner.approved_services) ? partner.approved_services : [],
          isSubscriptionActive: true,
          subscriptionStatus: 'ACTIVE',
          verifiedBadge: isVerifiedPartner,
          cars,
          rides,
          shuttles,
          movers,
          totalListingsCount: cars.length + rides.length + shuttles.length + movers.length,
          driverProfile: drv
            ? {
                id: String(drv.id),
                experienceYears: Number(drv.experience_years || 5),
                dutyStatus: String(drv.duty_status || 'AVAILABLE'),
                languages: Array.isArray(drv.languages) ? drv.languages : ['Urdu', 'English'],
                daily12hRate: Number(drv.daily_12h_rate_pkr || 3000),
                outstationDailyRate: Number(drv.outstation_daily_rate_pkr || 4000),
                monthlyRate: Number(drv.monthly_rate_pkr || 45000),
                vehicleExpertise: Array.isArray(drv.vehicle_expertise) ? drv.vehicle_expertise : ['Sedan', 'SUV'],
                licenseCategories: Array.isArray(drv.license_categories) ? drv.license_categories : ['LTV'],
                bio: drv.bio || partner.bio || '',
                imageGallery: Array.isArray(drv.image_gallery) ? drv.image_gallery.map(String).filter(Boolean) : [],
                isFeatured: Boolean(drv.is_featured),
                isTopTrusted: Boolean(drv.is_top_trusted),
              }
            : null,
        },
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    return safeApiError(error, 'Failed to resolve partner showroom.');
  }
}

