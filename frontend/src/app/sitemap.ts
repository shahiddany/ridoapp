import { MetadataRoute } from 'next';
import { getNeonSqlClient } from '@/lib/db';
import { getServerSeoConfig } from '@/lib/seoServer';
import {
  SEO_CAR_BRANDS,
  SEO_PRIMARY_CITIES,
  slugifySeoSegment,
} from '@/data/seoConfig';
import { cleanCmsSlug, normalizeWebsiteCmsConfig } from '@/data/websiteCmsConfig';

export const revalidate = 300;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const cfg = await getServerSeoConfig();
  const baseUrl = cfg.siteUrl.replace(/\/+$/, '');
  const now = new Date();

  // 1. Core Brand & Vertical Hub Pages (Sitelinks priority)
  const entries: MetadataRoute.Sitemap = [
    { url: `${baseUrl}/`, lastModified: now, changeFrequency: 'hourly', priority: 1.0 },
    { url: `${baseUrl}/cars`, lastModified: now, changeFrequency: 'hourly', priority: 0.95 },
    { url: `${baseUrl}/drivers`, lastModified: now, changeFrequency: 'hourly', priority: 0.92 },
    { url: `${baseUrl}/city-to-city`, lastModified: now, changeFrequency: 'hourly', priority: 0.92 },
    { url: `${baseUrl}/shuttles`, lastModified: now, changeFrequency: 'hourly', priority: 0.9 },
    { url: `${baseUrl}/movers`, lastModified: now, changeFrequency: 'hourly', priority: 0.9 },
    { url: `${baseUrl}/subscription`, lastModified: now, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${baseUrl}/register`, lastModified: now, changeFrequency: 'monthly', priority: 0.78 },
    { url: `${baseUrl}/help`, lastModified: now, changeFrequency: 'weekly', priority: 0.75 },
    { url: `${baseUrl}/legal`, lastModified: now, changeFrequency: 'monthly', priority: 0.6 },
  ];

  // 2. Programmatic Car Brand Hub Pages (`/cars/brand/toyota`, `/cars/brand/honda`, etc.)
  for (const b of SEO_CAR_BRANDS) {
    entries.push({
      url: `${baseUrl}/cars/brand/${b.slug}`,
      lastModified: now,
      changeFrequency: 'daily',
      priority: 0.86,
    });
  }

  // 3. Programmatic City Car Rental Hub Pages (`/cars/city/karachi`, `/cars/city/lahore`, etc.)
  for (const city of SEO_PRIMARY_CITIES) {
    const citySlug = slugifySeoSegment(city);
    if (!citySlug) continue;
    entries.push({
      url: `${baseUrl}/cars/city/${citySlug}`,
      lastModified: now,
      changeFrequency: 'daily',
      priority: 0.88,
    });
  }

  // 4. Live Database Inventory (Every approved Vehicle, Chauffeur, Intercity Trip, Shuttle, Mover, Showroom & CMS Page)
  if (process.env.DATABASE_URL) {
    try {
      const sql = getNeonSqlClient();

      const [vehicles, drivers, intercity, shuttles, movers, showrooms, cmsRows] =
        await Promise.all([
          sql`
            SELECT v.id, COALESCE(v.updated_at, v.created_at, NOW()) AS last_mod
            FROM vehicle_listings v
            LEFT JOIN users u ON u.id = v.owner_id
            WHERE COALESCE(v.is_paused, false) = false
              AND COALESCE(v.moderation_status, 'APPROVED') = 'APPROVED'
              AND COALESCE(u.is_blocked, false) = false
              AND COALESCE(u.is_deactivated, false) = false
            ORDER BY COALESCE(v.updated_at, v.created_at) DESC NULLS LAST
            LIMIT 2500;
          `.catch(() => []),
          sql`
            SELECT
              COALESCE(
                u.showroom_token,
                'sp-' || SUBSTRING(MD5('rido_showroom_v1_' || u.id::text) FROM 1 FOR 12)
              ) AS slug,
              COALESCE(c.updated_at, c.created_at, NOW()) AS last_mod
            FROM chauffeur_profiles c
            INNER JOIN users u ON u.id = c.user_id
            WHERE COALESCE(c.is_paused, false) = false
              AND COALESCE(c.moderation_status, 'APPROVED') = 'APPROVED'
              AND COALESCE(u.is_blocked, false) = false
              AND COALESCE(u.is_deactivated, false) = false
              AND u.deleted_at IS NULL
            LIMIT 1000;
          `.catch(() => []),
          sql`
            SELECT id, COALESCE(updated_at, created_at, NOW()) AS last_mod
            FROM intercity_trips
            WHERE COALESCE(is_paused, false) = false
              AND COALESCE(moderation_status, 'APPROVED') = 'APPROVED'
            ORDER BY created_at DESC NULLS LAST
            LIMIT 1000;
          `.catch(() => []),
          sql`
            SELECT id, COALESCE(updated_at, created_at, NOW()) AS last_mod
            FROM shuttle_routes
            WHERE COALESCE(is_active, true) = true
              AND COALESCE(is_paused, false) = false
              AND COALESCE(moderation_status, 'APPROVED') = 'APPROVED'
            ORDER BY created_at DESC NULLS LAST
            LIMIT 1000;
          `.catch(() => []),
          sql`
            SELECT id, COALESCE(updated_at, created_at, NOW()) AS last_mod
            FROM mover_listings
            WHERE COALESCE(is_paused, false) = false
              AND COALESCE(moderation_status, 'APPROVED') = 'APPROVED'
            ORDER BY created_at DESC NULLS LAST
            LIMIT 1000;
          `.catch(() => []),
          sql`
            SELECT
              COALESCE(
                u.showroom_token,
                'sp-' || SUBSTRING(MD5('rido_showroom_v1_' || u.id::text) FROM 1 FOR 12)
              ) AS token,
              COALESCE(u.updated_at, u.created_at, NOW()) AS last_mod
            FROM users u
            WHERE u.role IN ('LISTER', 'PROVIDER')
              AND u.deleted_at IS NULL
              AND COALESCE(u.is_blocked, false) = false
              AND COALESCE(u.is_deactivated, false) = false
            LIMIT 1000;
          `.catch(() => []),
          sql`
            SELECT value FROM system_settings WHERE key = 'website_cms_config' LIMIT 1;
          `.catch(() => []),
        ]);

      for (const v of vehicles) {
        entries.push({
          url: `${baseUrl}/listing/${v.id}`,
          lastModified: v.last_mod ? new Date(v.last_mod) : now,
          changeFrequency: 'daily',
          priority: 0.85,
        });
      }

      for (const d of drivers) {
        if (!d.slug) continue;
        entries.push({
          url: `${baseUrl}/driver/${d.slug}`,
          lastModified: d.last_mod ? new Date(d.last_mod) : now,
          changeFrequency: 'daily',
          priority: 0.82,
        });
      }

      for (const t of intercity) {
        entries.push({
          url: `${baseUrl}/city-to-city/${t.id}`,
          lastModified: t.last_mod ? new Date(t.last_mod) : now,
          changeFrequency: 'daily',
          priority: 0.82,
        });
      }

      for (const s of shuttles) {
        entries.push({
          url: `${baseUrl}/shuttles/${s.id}`,
          lastModified: s.last_mod ? new Date(s.last_mod) : now,
          changeFrequency: 'daily',
          priority: 0.8,
        });
      }

      for (const m of movers) {
        entries.push({
          url: `${baseUrl}/movers/${m.id}`,
          lastModified: m.last_mod ? new Date(m.last_mod) : now,
          changeFrequency: 'daily',
          priority: 0.8,
        });
      }

      for (const sr of showrooms) {
        if (!sr.token) continue;
        entries.push({
          url: `${baseUrl}/store/${sr.token}`,
          lastModified: sr.last_mod ? new Date(sr.last_mod) : now,
          changeFrequency: 'weekly',
          priority: 0.78,
        });
      }

      const cms = normalizeWebsiteCmsConfig(cmsRows[0]?.value ?? null);
      for (const page of cms.customPages) {
        if (page.status !== 'PUBLISHED') continue;
        const clean = cleanCmsSlug(page.slug);
        if (!clean) continue;
        entries.push({
          url: `${baseUrl}/p/${clean}`,
          lastModified: page.updatedAt ? new Date(page.updatedAt) : now,
          changeFrequency: 'weekly',
          priority: 0.7,
        });
      }
    } catch {
      // Return static + programmatic sitemap entries cleanly if DB fails
    }
  }

  return entries;
}
