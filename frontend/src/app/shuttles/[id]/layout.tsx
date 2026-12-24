import React from 'react';
import type { Metadata } from 'next';
import { getNeonSqlClient } from '@/lib/db';
import { isValidUuid } from '@/lib/apiSecurity';
import { SsrInstantSeedProvider, SsrSeedPayload } from '@/lib/ssrInstantSeedContext';
import { getServerSeoConfig } from '@/lib/seoServer';

async function loadPublicShuttleRoute(id: string): Promise<any | null> {
  if (!isValidUuid(id)) return null;
  try {
    const sql = getNeonSqlClient();
    const rows = await sql`
      SELECT s.*, COALESCE(s.operator_name, u.business_name, u.full_name, 'GoRido Shuttle') as operator, COALESCE(s.phone, u.phone) as operator_phone
      FROM shuttle_routes s
      LEFT JOIN users u ON u.id = s.provider_id
      WHERE s.id = ${id}::uuid AND s.is_active = true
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
  const row = await loadPublicShuttleRoute(String(resolved?.id || ''));

  if (!row) {
    return {
      title: 'Pick & Drop Shuttle Service | GoRido',
      description: 'Monthly school, university & office pick and drop vans on GoRido.',
      robots: { index: false, follow: true },
    };
  }

  const routeTitle = String(row.route_name || `${row.start_point || ''} to ${row.end_point || ''}`).trim();
  const city = String(row.city || 'Pakistan');
  const monthlyFee = Number(row.monthly_fee_pkr || 0);
  const feeText = monthlyFee > 0 ? ` — Rs ${monthlyFee.toLocaleString('en-PK')}/mo` : '';
  const title = `${routeTitle} Pick & Drop Service in ${city}${feeText}`;
  const description = `Daily pick & drop shuttle van (${row.vehicle_type || 'AC Van'}) on route ${routeTitle} in ${city} operated by ${row.operator} on GoRido.`;
  const canonical = `${baseUrl}/shuttles/${row.id}`;

  return {
    title,
    description,
    keywords: [
      `pick and drop service ${city}`,
      `${routeTitle} pick and drop`,
      `office pick and drop ${city}`,
      `school van service ${city}`,
      'GoRido shuttles',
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

export default async function ShuttleDetailLayout({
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
    const row = await loadPublicShuttleRoute(String(resolved?.id || ''));
    if (row) {
      seed = { kind: 'shuttle', id: String(row.id), payload: row };
      if (Array.isArray(row.image_gallery) && row.image_gallery[0]) {
        preloadImg = String(row.image_gallery[0]);
      }
      const routeTitle = String(row.route_name || `${row.start_point || ''} to ${row.end_point || ''}`).trim();
      const canonical = `${baseUrl}/shuttles/${row.id}`;
      jsonLd = {
        '@context': 'https://schema.org',
        '@type': 'Service',
        serviceType: 'Daily Pick & Drop Shuttle Service',
        name: `${routeTitle} (${row.city || 'Pakistan'})`,
        url: canonical,
        provider: {
          '@type': 'Organization',
          name: String(row.operator || cfg.brandName),
        },
        areaServed: {
          '@type': 'City',
          name: String(row.city || 'Pakistan'),
        },
        offers: {
          '@type': 'Offer',
          url: canonical,
          priceCurrency: 'PKR',
          price: Number(row.monthly_fee_pkr || 12000),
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
