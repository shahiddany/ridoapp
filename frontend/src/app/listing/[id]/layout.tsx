import React from 'react';
import { getNeonSqlClient } from '@/lib/db';
import { isValidUuid } from '@/lib/apiSecurity';
import { readPublicFeedCache, writePublicFeedCache } from '@/lib/publicFeedMicroCache';

export default async function ListingDetailLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ id: string }> | { id: string };
}) {
  let seedJson: string | null = null;
  let preloadImg: string | null = null;

  try {
    const resolved = await Promise.resolve(params);
    const listingId = String(resolved?.id || '');
    if (isValidUuid(listingId)) {
      const cacheKey = `listings:item:${listingId.toLowerCase()}`;
      let row = readPublicFeedCache<any>(cacheKey)?.listing || null;

      if (!row) {
        const sql = getNeonSqlClient();
        const rows = await sql`
          SELECT
            v.id, v.owner_id, v.title, v.brand, v.model, v.model_year, v.category,
            v.registration_number, v.city, v.pickup_address, v.daily_rate_pkr,
            v.weekly_rate_pkr, v.monthly_rate_pkr, v.with_driver_rate_pkr,
            v.with_driver, COALESCE(v.service_scope, CASE WHEN v.with_driver = true THEN 'BOTH' ELSE 'WITHOUT_DRIVER' END) as service_scope, v.listing_specs,
            v.transmission, v.fuel_type, v.seats, v.color,
            v.description, v.features, v.unavailable_dates,
            v.is_paused, v.pause_reason, v.is_featured, v.approval_status,
            v.moderation_status, v.moderation_note,
            v.image_gallery, v.youtube_url, v.created_at, v.updated_at,
            COALESCE(v.is_top_trusted, false) as is_top_trusted, v.top_trusted_pinned_at,
            u.full_name as owner_name, u.business_name, u.phone as owner_phone, u.city as owner_city,
            u.is_blocked as owner_blocked, u.is_deactivated as owner_deactivated,
            COALESCE(sub.is_verified_partner, false) as is_verified_partner
          FROM vehicle_listings v
          LEFT JOIN users u ON u.id = v.owner_id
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
            ) AS is_verified_partner
            FROM user_subscriptions s
            LEFT JOIN subscription_plans p ON p.id = s.plan_id
            WHERE s.user_id = v.owner_id
              AND COALESCE(s.purchase_type, 'SUBSCRIPTION') <> 'FEATURED_ADDON'
            ORDER BY (s.status = 'ACTIVE') DESC, s.expires_at DESC NULLS LAST, s.created_at DESC
            LIMIT 1
          ) sub ON true
          WHERE v.id = ${listingId}::uuid
          LIMIT 1;
        `;
        if (rows[0] && !rows[0].is_paused && !rows[0].owner_blocked && !rows[0].owner_deactivated) {
          row = rows[0];
          writePublicFeedCache(cacheKey, { success: true, listing: row });
        }
      }

      if (row) {
        seedJson = JSON.stringify({ kind: 'car', id: String(row.id), payload: row }).replace(/</g, '\\u003c');
        if (Array.isArray(row.image_gallery) && row.image_gallery[0]) {
          preloadImg = String(row.image_gallery[0]);
        }
      }
    }
  } catch {}

  return (
    <>
      {preloadImg && <link rel="preload" as="image" href={preloadImg} fetchPriority="high" />}
      {seedJson && (
        <script
          id="gorido-ssr-instant-seed"
          dangerouslySetInnerHTML={{
            __html: `window.__GORIDO_SSR_SEED__=${seedJson};`,
          }}
        />
      )}
      {children}
    </>
  );
}
