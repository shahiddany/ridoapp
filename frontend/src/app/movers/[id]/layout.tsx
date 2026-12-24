import React from 'react';
import type { Metadata } from 'next';
import { getNeonSqlClient } from '@/lib/db';
import { isValidUuid } from '@/lib/apiSecurity';
import { SsrInstantSeedProvider, SsrSeedPayload } from '@/lib/ssrInstantSeedContext';
import { getServerSeoConfig } from '@/lib/seoServer';

async function loadPublicMoverListing(id: string): Promise<any | null> {
  if (!isValidUuid(id)) return null;
  try {
    const sql = getNeonSqlClient();
    const rows = await sql`
      SELECT m.*, u.phone as owner_phone
      FROM mover_listings m
      LEFT JOIN users u ON u.id = m.provider_id
      WHERE m.id = ${id}::uuid AND COALESCE(m.is_paused, false) = false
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
  const row = await loadPublicMoverListing(String(resolved?.id || ''));

  if (!row) {
    return {
      title: 'Home & Commercial Movers | GoRido',
      description: 'Hire verified moving trucks, Shehzore, Mazda & loading labour directly on GoRido.',
      robots: { index: false, follow: true },
    };
  }

  const company = String(row.company_name || 'Verified Movers');
  const truck = String(row.truck_size || row.vehicle_type || 'Moving Truck');
  const city = String(row.city || 'Pakistan');
  const baseRate = Number(row.base_rate_pkr || 0);
  const rateText = baseRate > 0 ? ` — From Rs ${baseRate.toLocaleString('en-PK')}` : '';
  const title = `${company} (${truck}) — Home Shifting & Goods Transport in ${city}${rateText}`;
  const description = `Hire ${company} (${truck}) with loading helpers for home shifting and commercial cargo in ${city} on GoRido. Pay cash at pickup or via official GoRido account confirmation.`;
  const canonical = `${baseUrl}/movers/${row.id}`;

  return {
    title,
    description,
    keywords: [
      `home shifting ${city}`,
      `packers and movers ${city}`,
      `${truck} for rent ${city}`,
      `goods transport ${city}`,
      company,
      'GoRido movers',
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

export default async function MoverDetailLayout({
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
    const row = await loadPublicMoverListing(String(resolved?.id || ''));
    if (row) {
      seed = { kind: 'mover', id: String(row.id), payload: row };
      if (Array.isArray(row.image_gallery) && row.image_gallery[0]) {
        preloadImg = String(row.image_gallery[0]);
      }
      const canonical = `${baseUrl}/movers/${row.id}`;
      jsonLd = {
        '@context': 'https://schema.org',
        '@type': 'MovingCompany',
        name: String(row.company_name || 'GoRido Verified Mover'),
        url: canonical,
        areaServed: {
          '@type': 'City',
          name: String(row.city || 'Pakistan'),
        },
        priceRange: row.base_rate_pkr ? `PKR ${row.base_rate_pkr}+` : 'PKR',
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
