import { MetadataRoute } from 'next';
import { getNeonSqlClient } from '@/lib/db';
import { getServerSeoConfig } from '@/lib/seoServer';
import {
  SEO_CAR_BRANDS,
  SEO_MOBILITY_SOLUTIONS,
  SEO_PRIMARY_CITIES,
  slugifySeoSegment,
} from '@/data/seoConfig';
import { cleanCmsSlug, normalizeWebsiteCmsConfig } from '@/data/websiteCmsConfig';

export const revalidate = 300;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const cfg = await getServerSeoConfig();
  const baseUrl = cfg.siteUrl.replace(/\/+$/, '');
  const now = new Date();

  // 1. Core Brand, Vertical Directories & AI/GEO Feeds (Highest Sitelink Priority)
  const entries: MetadataRoute.Sitemap = [
    { url: `${baseUrl}/`, lastModified: now, changeFrequency: 'hourly', priority: 1.0 },
    { url: `${baseUrl}/cars`, lastModified: now, changeFrequency: 'hourly', priority: 0.96 },
    { url: `${baseUrl}/drivers`, lastModified: now, changeFrequency: 'hourly', priority: 0.94 },
    { url: `${baseUrl}/city-to-city`, lastModified: now, changeFrequency: 'hourly', priority: 0.94 },
    { url: `${baseUrl}/shuttles`, lastModified: now, changeFrequency: 'hourly', priority: 0.93 },
    { url: `${baseUrl}/movers`, lastModified: now, changeFrequency: 'hourly', priority: 0.93 },
    { url: `${baseUrl}/services`, lastModified: now, changeFrequency: 'daily', priority: 0.91 },
    { url: `${baseUrl}/subscription`, lastModified: now, changeFrequency: 'weekly', priority: 0.84 },
    { url: `${baseUrl}/register`, lastModified: now, changeFrequency: 'monthly', priority: 0.82 },
    { url: `${baseUrl}/help`, lastModified: now, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${baseUrl}/legal`, lastModified: now, changeFrequency: 'monthly', priority: 0.65 },
  ];

  // 2. High-Intent Use-Case Solution Guides (Weddings, Luxury Cars, Airport Pick & Drop, Office/School Shuttles, Home/Office Shifting, Monthly Drivers)
  for (const sol of SEO_MOBILITY_SOLUTIONS) {
    entries.push({
      url: `${baseUrl}/services/${sol.slug}`,
      lastModified: now,
      changeFrequency: 'daily',
      priority: 0.9,
    });
  }

  // 3. Programmatic Car Brand Hub Pages (`/cars/brand/toyota`, `/cars/brand/honda`, etc.)
  for (const b of SEO_CAR_BRANDS) {
    entries.push({
      url: `${baseUrl}/cars/brand/${b.slug}`,
      lastModified: now,
      changeFrequency: 'daily',
      priority: 0.87,
    });
  }

  // 4. Programmatic City Mobility Hub Pages (`/cars/city/karachi`, `/cars/city/lahore`, etc.)
  for (const city of SEO_PRIMARY_CITIES) {
    const citySlug = slugifySeoSegment(city);
    if (!citySlug) continue;
    entries.push({
      url: `${baseUrl}/cars/city/${citySlug}`,
      lastModified: now,
      changeFrequency: 'daily',
      priority: 0.89,
    });
  }

  // 5. Auto-Growing Live Database Inventory (Every approved Vehicle, Chauffeur, Intercity Trip, Shuttle, Mover, Showroom & CMS Page)
  if (process.env.DATABASE_URL) {
    try {
      const sql = getNeonSqlClient();

      const [vehicles, drivers, intercity, shuttles, movers, showrooms, cmsRows] =
        await Promise.all([
          sql`
            SELECT v.id, v.brand, v.city, COALESCE(v.updated_at, v.created_at, NOW()) AS last_mod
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

      // Self-Learning Dynamic Discovery: If partners post a brand or city not yet in our static preset list,
      // automatically mint its `/cars/brand/...` and `/cars/city/...` hub URL in the sitemap!
      const knownBrands = new Set(SEO_CAR_BRANDS.map((b) => b.slug));
      const knownCities = new Set(SEO_PRIMARY_CITIES.map((c) => slugifySeoSegment(c)));

      for (const v of vehicles) {
        entries.push({
          url: `${baseUrl}/listing/${v.id}`,
          lastModified: v.last_mod ? new Date(v.last_mod) : now,
          changeFrequency: 'daily',
          priority: 0.85,
        });

        const dynamicBrandSlug = v.brand ? slugifySeoSegment(String(v.brand)) : '';
        if (dynamicBrandSlug && dynamicBrandSlug.length >= 2 && !knownBrands.has(dynamicBrandSlug)) {
          knownBrands.add(dynamicBrandSlug);
          entries.push({
            url: `${baseUrl}/cars/brand/${dynamicBrandSlug}`,
            lastModified: now,
            changeFrequency: 'daily',
            priority: 0.84,
          });
        }

        const dynamicCitySlug = v.city ? slugifySeoSegment(String(v.city)) : '';
        if (dynamicCitySlug && dynamicCitySlug.length >= 3 && !knownCities.has(dynamicCitySlug)) {
          knownCities.add(dynamicCitySlug);
          entries.push({
            url: `${baseUrl}/cars/city/${dynamicCitySlug}`,
            lastModified: now,
            changeFrequency: 'daily',
            priority: 0.85,
          });
        }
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
          priority: 0.81,
        });
      }

      for (const m of movers) {
        entries.push({
          url: `${baseUrl}/movers/${m.id}`,
          lastModified: m.last_mod ? new Date(m.last_mod) : now,
          changeFrequency: 'daily',
          priority: 0.81,
        });
      }

      for (const sr of showrooms) {
        if (!sr.token) continue;
        entries.push({
          url: `${baseUrl}/store/${sr.token}`,
          lastModified: sr.last_mod ? new Date(sr.last_mod) : now,
          changeFrequency: 'weekly',
          priority: 0.79,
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
          priority: 0.72,
        });
      }
    } catch {
      // Safe fallback to core + use-case + brand + city sitemap entries
    }
  }

  return entries;
}
