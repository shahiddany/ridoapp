import React from 'react';
import type { Metadata } from 'next';
import { getNeonSqlClient } from '@/lib/db';
import { cleanCmsSlug, normalizeWebsiteCmsConfig } from '@/data/websiteCmsConfig';
import { getServerSeoConfig } from '@/lib/seoServer';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }> | { slug: string };
}): Promise<Metadata> {
  const cfg = await getServerSeoConfig();
  const baseUrl = cfg.siteUrl.replace(/\/+$/, '');
  const resolved = await Promise.resolve(params);
  const slug = cleanCmsSlug(resolved?.slug || '');

  let cms = normalizeWebsiteCmsConfig(null);
  if (process.env.DATABASE_URL) {
    try {
      const sql = getNeonSqlClient();
      const rows = await sql`SELECT value FROM system_settings WHERE key = 'website_cms_config' LIMIT 1;`;
      cms = normalizeWebsiteCmsConfig(rows[0]?.value ?? null);
    } catch {}
  }

  const page = cms.customPages.find(
    (p) => cleanCmsSlug(p.slug) === slug && p.status === 'PUBLISHED'
  );
  if (!page) {
    return {
      title: `Page | ${cfg.brandName}`,
      robots: { index: false, follow: true },
    };
  }

  const interpolate = (txt: string) =>
    String(txt || '').replace(/\{brand\}/gi, cfg.brandName);
  const title = interpolate(page.title);
  const description = interpolate(
    page.subtitle || page.sections?.[0]?.body?.slice(0, 160) || cfg.defaultDescription
  );
  const canonical = `${baseUrl}/p/${slug}`;

  return {
    title,
    description,
    alternates: { canonical },
    openGraph: {
      title: `${title} | ${cfg.brandName}`,
      description,
      url: canonical,
      siteName: cfg.brandName,
    },
  };
}

export default function CustomCmsPageLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
