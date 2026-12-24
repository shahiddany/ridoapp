import React from 'react';
import type { Metadata } from 'next';
import { getNeonSqlClient } from '@/lib/db';
import { isValidUuid } from '@/lib/apiSecurity';
import { maskPlate } from '@/lib/plate';
import { readPublicFeedCache, writePublicFeedCache } from '@/lib/publicFeedMicroCache';
import { SsrInstantSeedProvider, SsrSeedPayload } from '@/lib/ssrInstantSeedContext';
import { extractVehicleSeoAttributes } from '@/data/seoConfig';
import { getServerSeoConfig } from '@/lib/seoServer';

async function loadPublicVehicleListing(listingId: string): Promise<any | null> {
  if (!isValidUuid(listingId)) return null;
  const cacheKey = `listings:item:${listingId.toLowerCase()}`;
  const cached = readPublicFeedCache<any>(cacheKey)?.listing || null;
  if (cached) return cached;

  try {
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
      const publicRow = {
        ...rows[0],
        registration_number: rows[0].registration_number
          ? maskPlate(String(rows[0].registration_number))
          : rows[0].registration_number,
      };
      writePublicFeedCache(cacheKey, { success: true, listing: publicRow });
      return publicRow;
    }
  } catch {}
  return null;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }> | { id: string };
}): Promise<Metadata> {
  const cfg = await getServerSeoConfig();
  const baseUrl = cfg.siteUrl.replace(/\/+$/, '');
  const resolved = await Promise.resolve(params);
  const listingId = String(resolved?.id || '');
  const row = await loadPublicVehicleListing(listingId);

  if (!row) {
    return {
      title: 'Car Rental Listing | GoRido',
      description: 'Explore verified self-drive and chauffeur-driven cars for rent directly from owners on GoRido.',
      robots: { index: false, follow: true },
    };
  }

  const seo = extractVehicleSeoAttributes(row);
  const images = Array.isArray(row.image_gallery)
    ? row.image_gallery
        .map((img: unknown) => {
          const s = String(img || '').trim();
          if (!s) return '';
          return /^https?:\/\//i.test(s) ? s : `${baseUrl}${s.startsWith('/') ? '' : '/'}${s}`;
        })
        .filter(Boolean)
    : [];

  const canonicalUrl = `${baseUrl}/listing/${row.id}`;

  return {
    title: seo.seoTitle,
    description: seo.seoDescription,
    keywords: seo.keywords,
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      title: `${seo.seoTitle} | ${cfg.brandName}`,
      description: seo.seoDescription,
      url: canonicalUrl,
      siteName: cfg.brandName,
      type: 'website',
      ...(images.length > 0 ? { images: [{ url: images[0], alt: seo.displayVehicleName }] } : {}),
    },
    twitter: {
      card: 'summary_large_image',
      title: `${seo.seoTitle} | ${cfg.brandName}`,
      description: seo.seoDescription,
      ...(images.length > 0 ? { images: [images[0]] } : {}),
    },
  };
}

export default async function ListingDetailLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ id: string }> | { id: string };
}) {
  let seed: SsrSeedPayload | null = null;
  let preloadImg: string | null = null;
  let vehicleJsonLd: Record<string, unknown> | null = null;

  try {
    const cfg = await getServerSeoConfig();
    const baseUrl = cfg.siteUrl.replace(/\/+$/, '');
    const resolved = await Promise.resolve(params);
    const listingId = String(resolved?.id || '');
    const row = await loadPublicVehicleListing(listingId);

    if (row) {
      seed = { kind: 'car', id: String(row.id), payload: row };
      if (Array.isArray(row.image_gallery) && row.image_gallery[0]) {
        preloadImg = String(row.image_gallery[0]);
      }

      const seo = extractVehicleSeoAttributes(row);
      const canonicalUrl = `${baseUrl}/listing/${row.id}`;
      const imageUrls = Array.isArray(row.image_gallery)
        ? row.image_gallery
            .map((img: unknown) => {
              const s = String(img || '').trim();
              if (!s) return '';
              return /^https?:\/\//i.test(s) ? s : `${baseUrl}${s.startsWith('/') ? '' : '/'}${s}`;
            })
            .filter(Boolean)
        : [];

      vehicleJsonLd = {
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': ['Vehicle', 'Car', 'Product'],
            '@id': `${canonicalUrl}#vehicle`,
            name: seo.displayVehicleName,
            description: seo.seoDescription,
            url: canonicalUrl,
            ...(imageUrls.length > 0 ? { image: imageUrls } : {}),
            ...(seo.brand
              ? {
                  brand: {
                    '@type': 'Brand',
                    name: seo.brand,
                  },
                  manufacturer: seo.brand,
                }
              : {}),
            ...(seo.model ? { model: seo.model } : {}),
            ...(seo.year ? { vehicleModelDate: String(seo.year) } : {}),
            ...(row.transmission ? { vehicleTransmission: String(row.transmission) } : {}),
            ...(row.fuel_type ? { fuelType: String(row.fuel_type) } : {}),
            ...(row.seats ? { seatingCapacity: Number(row.seats) } : {}),
            ...(row.color ? { color: String(row.color) } : {}),
            ...(row.category ? { bodyType: String(row.category) } : {}),
            offers: {
              '@type': 'Offer',
              url: canonicalUrl,
              priceCurrency: 'PKR',
              price: seo.rateNum > 0 ? seo.rateNum : 4500,
              availability: 'https://schema.org/InStock',
              areaServed: {
                '@type': 'City',
                name: seo.city,
              },
              seller: {
                '@type': 'AutoRental',
                name: seo.hostName,
                address: {
                  '@type': 'PostalAddress',
                  addressLocality: seo.city,
                  addressCountry: 'PK',
                },
              },
            },
          },
          {
            '@type': 'BreadcrumbList',
            itemListElement: [
              { '@type': 'ListItem', position: 1, name: cfg.brandName, item: `${baseUrl}/` },
              { '@type': 'ListItem', position: 2, name: 'Rent a Car', item: `${baseUrl}/cars` },
              {
                '@type': 'ListItem',
                position: 3,
                name: `Rent a Car in ${seo.city}`,
                item: `${baseUrl}/cars?city=${encodeURIComponent(seo.city)}`,
              },
              { '@type': 'ListItem', position: 4, name: seo.displayVehicleName, item: canonicalUrl },
            ],
          },
        ],
      };
    }
  } catch {}

  return (
    <SsrInstantSeedProvider seed={seed}>
      {preloadImg && <link rel="preload" as="image" href={preloadImg} fetchPriority="high" />}
      {vehicleJsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(vehicleJsonLd) }}
        />
      )}
      {children}
    </SsrInstantSeedProvider>
  );
}
