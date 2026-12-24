import React from 'react';
import type { Metadata } from 'next';
import { getNeonSqlClient } from '@/lib/db';
import { isValidUuid } from '@/lib/apiSecurity';
import { SsrInstantSeedProvider, SsrSeedPayload } from '@/lib/ssrInstantSeedContext';
import { getServerSeoConfig } from '@/lib/seoServer';

async function loadPublicIntercityTrip(id: string): Promise<any | null> {
  if (!isValidUuid(id)) return null;
  try {
    const sql = getNeonSqlClient();
    const rows = await sql`
      SELECT t.*, COALESCE(t.operator_name, u.business_name, u.full_name) as provider_name, COALESCE(t.phone, u.phone) as provider_phone
      FROM intercity_trips t
      LEFT JOIN users u ON u.id = t.provider_id
      WHERE t.id = ${id}::uuid AND COALESCE(t.is_paused, false) = false
      LIMIT 1;
    `;
    return rows[0] || null;
  } catch {
    return null;
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }> | { id: string };
}): Promise<Metadata> {
  const cfg = await getServerSeoConfig();
  const baseUrl = cfg.siteUrl.replace(/\/+$/, '');
  const resolved = await Promise.resolve(params);
  const row = await loadPublicIntercityTrip(String(resolved?.id || ''));

  if (!row) {
    return {
      title: 'City-to-City Ride | GoRido',
      description: 'Book shared seats or private full cars for intercity travel across Pakistan on GoRido.',
      robots: { index: false, follow: true },
    };
  }

  const fromCity = String(row.from_city || 'Karachi');
  const toCity = String(row.to_city || 'Lahore');
  const vehicle = String(row.vehicle_model || row.vehicle_type || 'AC Car');
  const price = Number(row.price_per_seat_pkr || row.full_car_price_pkr || 0);
  const priceLabel = price > 0 ? ` — Rs ${price.toLocaleString('en-PK')}` : '';
  const title = `${fromCity} to ${toCity} Ride (${vehicle})${priceLabel}`;
  const description = `Book ${fromCity} to ${toCity} city-to-city ride in ${vehicle} with ${row.provider_name || 'Verified Operator'} on GoRido. Direct booking for shared seats or full private car.`;
  const canonical = `${baseUrl}/city-to-city/${row.id}`;

  return {
    title,
    description,
    keywords: [
      `${fromCity} to ${toCity} car ride`,
      `${fromCity} to ${toCity} carpool`,
      `${fromCity} to ${toCity} taxi`,
      `${vehicle} ${fromCity} to ${toCity}`,
      'GoRido city to city',
    ],
    alternates: { canonical },
    openGraph: {
      title: `${title} | ${cfg.brandName}`,
      description,
      url: canonical,
      siteName: cfg.brandName,
      type: 'website',
    },
  };
}

export default async function IntercityDetailLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ id: string }> | { id: string };
}) {
  let seed: SsrSeedPayload | null = null;
  let preloadImg: string | null = null;
  let jsonLd: Record<string, unknown> | null = null;

  try {
    const cfg = await getServerSeoConfig();
    const baseUrl = cfg.siteUrl.replace(/\/+$/, '');
    const resolved = await Promise.resolve(params);
    const row = await loadPublicIntercityTrip(String(resolved?.id || ''));
    if (row) {
      seed = { kind: 'intercity', id: String(row.id), payload: row };
      if (Array.isArray(row.image_gallery) && row.image_gallery[0]) {
        preloadImg = String(row.image_gallery[0]);
      }
      const fromCity = String(row.from_city || 'Origin');
      const toCity = String(row.to_city || 'Destination');
      const canonical = `${baseUrl}/city-to-city/${row.id}`;
      jsonLd = {
        '@context': 'https://schema.org',
        '@type': 'Trip',
        name: `${fromCity} to ${toCity} Intercity Ride (${row.vehicle_model || 'Car'})`,
        url: canonical,
        provider: {
          '@type': 'Organization',
          name: String(row.provider_name || cfg.brandName),
        },
        itinerary: [
          { '@type': 'City', name: fromCity },
          { '@type': 'City', name: toCity },
        ],
        offers: {
          '@type': 'Offer',
          url: canonical,
          priceCurrency: 'PKR',
          price: Number(row.price_per_seat_pkr || row.full_car_price_pkr || 1500),
          availability: 'https://schema.org/InStock',
        },
      };
    }
  } catch {}

  return (
    <SsrInstantSeedProvider seed={seed}>
      {preloadImg && <link rel="preload" as="image" href={preloadImg} fetchPriority="high" />}
      {jsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      )}
      {children}
    </SsrInstantSeedProvider>
  );
}
