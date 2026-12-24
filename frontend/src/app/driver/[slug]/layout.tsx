import React from 'react';
import type { Metadata } from 'next';
import { getNeonSqlClient } from '@/lib/db';
import { getServerSeoConfig } from '@/lib/seoServer';

async function loadDriverSeoMeta(rawSlug: string) {
  const clean = String(rawSlug || '').trim();
  if (!clean || !process.env.DATABASE_URL) return null;
  try {
    const sql = getNeonSqlClient();
    const rows = await sql`
      SELECT
        u.id, u.full_name, u.city, u.bio,
        c.experience_years, c.daily_12h_rate_pkr, c.monthly_rate_pkr, c.languages,
        COALESCE(
          u.showroom_token,
          'sp-' || SUBSTRING(MD5('rido_showroom_v1_' || u.id::text) FROM 1 FOR 12)
        ) AS token
      FROM chauffeur_profiles c
      INNER JOIN users u ON u.id = c.user_id
      WHERE u.deleted_at IS NULL
        AND COALESCE(u.is_blocked, false) = false
        AND COALESCE(c.is_paused, false) = false
        AND (
          LOWER(COALESCE(u.showroom_token, 'sp-' || SUBSTRING(MD5('rido_showroom_v1_' || u.id::text) FROM 1 FOR 12))) = LOWER(${clean})
          OR u.id::text = ${clean}
          OR c.id::text = ${clean}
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
  const drv = await loadDriverSeoMeta(String(resolved?.slug || ''));

  if (!drv) {
    return {
      title: 'Hire Verified Private Driver | GoRido',
      description: 'Hire licensed daily, outstation, and monthly private chauffeurs directly on GoRido.',
    };
  }

  const name = String(drv.full_name || 'Verified Chauffeur').trim();
  const city = String(drv.city || 'Pakistan').trim();
  const exp = Number(drv.experience_years || 0);
  const rate = Number(drv.daily_12h_rate_pkr || 0);
  const canonical = `${baseUrl}/driver/${drv.token}`;
  const title = `Hire ${name} — Private Driver in ${city}${exp > 0 ? ` (${exp}+ Yrs Exp)` : ''}`;
  const description = `Hire ${name}, verified private driver & chauffeur in ${city}${rate > 0 ? ` from Rs ${rate.toLocaleString('en-PK')}/day` : ''} on GoRido. Available for daily duty, outstation trips & monthly contracts.`;

  return {
    title,
    description,
    keywords: [
      `hire driver ${city}`,
      `private chauffeur ${city}`,
      `monthly driver ${city}`,
      name,
      'GoRido drivers',
    ],
    alternates: { canonical },
    openGraph: {
      title: `${title} | ${cfg.brandName}`,
      description,
      url: canonical,
      siteName: cfg.brandName,
      type: 'profile',
    },
  };
}

export default function DriverSlugLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}

