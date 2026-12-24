import React from 'react';
import type { Metadata } from 'next';
import { getNeonSqlClient } from '@/lib/db';
import { slugify } from '@/data/storefrontEngine';
import { getServerSeoConfig } from '@/lib/seoServer';

async function loadPartnerShowroomMeta(rawSlug: string) {
  const clean = String(rawSlug || '').trim();
  if (!clean || !process.env.DATABASE_URL) return null;
  try {
    const sql = getNeonSqlClient();
    const norm = slugify(clean);
    const rows = await sql`
      SELECT
        u.id, u.full_name, u.business_name, u.city, u.bio, u.showroom_address, u.role, u.provider_subtype,
        COALESCE(
          u.showroom_token,
          'sp-' || SUBSTRING(MD5('rido_showroom_v1_' || u.id::text) FROM 1 FOR 12)
        ) AS token,
        (SELECT COUNT(*)::int FROM vehicle_listings v WHERE v.owner_id = u.id AND COALESCE(v.is_paused, false) = false) AS car_count
      FROM users u
      WHERE u.deleted_at IS NULL
        AND COALESCE(u.is_blocked, false) = false
        AND COALESCE(u.is_deactivated, false) = false
        AND (
          LOWER(COALESCE(u.showroom_token, 'sp-' || SUBSTRING(MD5('rido_showroom_v1_' || u.id::text) FROM 1 FOR 12))) = LOWER(${clean})
          OR u.id::text = ${clean}
          OR LOWER(REGEXP_REPLACE(COALESCE(u.business_name, u.full_name, ''), '[^a-zA-Z0-9]+', '-', 'g')) = ${norm}
        )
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
  params: Promise<{ slug: string }> | { slug: string };
}): Promise<Metadata> {
  const cfg = await getServerSeoConfig();
  const baseUrl = cfg.siteUrl.replace(/\/+$/, '');
  const resolved = await Promise.resolve(params);
  const partner = await loadPartnerShowroomMeta(String(resolved?.slug || ''));

  if (!partner) {
    return {
      title: 'Partner Showroom | GoRido',
      description: 'Browse verified partner vehicle fleets and direct rental rates on GoRido.',
    };
  }

  const businessName = String(partner.business_name || partner.full_name || 'Verified Showroom').trim();
  const city = String(partner.city || 'Pakistan').trim();
  const canonical = `${baseUrl}/store/${partner.token}`;
  const title = `${businessName} — Car Rental & Mobility Showroom in ${city}`;
  const description = partner.bio?.trim()
    ? `${businessName} in ${city} on GoRido: ${String(partner.bio).trim().slice(0, 160)}`
    : `View live cars, daily & monthly rental pricing, and direct contact details for ${businessName} in ${city} on GoRido.`;

  return {
    title,
    description,
    keywords: [
      businessName,
      `${businessName} ${city}`,
      `${businessName} rent a car`,
      `car rental showroom ${city}`,
      'GoRido showroom',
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

export default async function ShowroomStoreLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ slug: string }> | { slug: string };
}) {
  let jsonLd: Record<string, unknown> | null = null;
  try {
    const cfg = await getServerSeoConfig();
    const baseUrl = cfg.siteUrl.replace(/\/+$/, '');
    const resolved = await Promise.resolve(params);
    const partner = await loadPartnerShowroomMeta(String(resolved?.slug || ''));
    if (partner) {
      const businessName = String(partner.business_name || partner.full_name || 'GoRido Partner');
      const city = String(partner.city || 'Pakistan');
      const canonical = `${baseUrl}/store/${partner.token}`;
      jsonLd = {
        '@context': 'https://schema.org',
        '@type': 'AutoRental',
        name: businessName,
        url: canonical,
        description: partner.bio || `${businessName} official fleet showroom on GoRido (${city}).`,
        address: {
          '@type': 'PostalAddress',
          streetAddress: partner.showroom_address || city,
          addressLocality: city,
          addressCountry: 'PK',
        },
      };
    }
  } catch {}

  return (
    <>
      {jsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      )}
      {children}
    </>
  );
}

