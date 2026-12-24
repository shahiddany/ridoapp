import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { getNeonSqlClient } from '@/lib/db';
import {
  NO_STORE_HEADERS,
  hasStaffPermission,
  jsonError,
  requireSession,
  safeApiError,
  validateCsrfOrigin,
} from '@/lib/apiSecurity';
import { getClientIp } from '@/lib/rateLimit';
import { logAuditEvent } from '@/lib/auditLogServer';
import {
  SEO_CAR_BRANDS,
  SEO_MOBILITY_SOLUTIONS,
  SEO_PRIMARY_CITIES,
  normalizeSeoAnalyticsConfig,
  slugifySeoSegment,
} from '@/data/seoConfig';
import {
  getServerSeoConfig,
  invalidateServerSeoConfigCache,
  pingIndexNowUrls,
} from '@/lib/seoServer';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  const auth = await requireSession(req);
  if (auth.error) return auth.error;

  const sql = getNeonSqlClient();
  const canView =
    auth.session.role === 'SUPER_ADMIN' ||
    (await hasStaffPermission(sql, auth.session, ['website.seo.view', 'website.seo.edit']));
  if (!canView) {
    return jsonError('Forbidden: Insufficient permissions to view SEO & Analytics.', 403);
  }

  try {
    const cfg = await getServerSeoConfig();
    const baseUrl = cfg.siteUrl.replace(/\/+$/, '');

    const [vehicleCountRows, driverCountRows, intercityCountRows, shuttleCountRows, moverCountRows] =
      await Promise.all([
        sql`SELECT COUNT(*)::int AS cnt FROM vehicle_listings WHERE COALESCE(is_paused, false) = false AND COALESCE(moderation_status, 'APPROVED') = 'APPROVED';`.catch(() => [{ cnt: 0 }]),
        sql`SELECT COUNT(*)::int AS cnt FROM chauffeur_profiles WHERE COALESCE(is_paused, false) = false AND COALESCE(moderation_status, 'APPROVED') = 'APPROVED';`.catch(() => [{ cnt: 0 }]),
        sql`SELECT COUNT(*)::int AS cnt FROM intercity_trips WHERE COALESCE(is_paused, false) = false AND COALESCE(moderation_status, 'APPROVED') = 'APPROVED';`.catch(() => [{ cnt: 0 }]),
        sql`SELECT COUNT(*)::int AS cnt FROM shuttle_routes WHERE COALESCE(is_active, true) = true AND COALESCE(is_paused, false) = false;`.catch(() => [{ cnt: 0 }]),
        sql`SELECT COUNT(*)::int AS cnt FROM mover_listings WHERE COALESCE(is_paused, false) = false AND COALESCE(moderation_status, 'APPROVED') = 'APPROVED';`.catch(() => [{ cnt: 0 }]),
      ]);

    const liveCounts = {
      vehicles: Number(vehicleCountRows[0]?.cnt || 0),
      drivers: Number(driverCountRows[0]?.cnt || 0),
      intercity: Number(intercityCountRows[0]?.cnt || 0),
      shuttles: Number(shuttleCountRows[0]?.cnt || 0),
      movers: Number(moverCountRows[0]?.cnt || 0),
      brandHubs: SEO_CAR_BRANDS.length,
      cityHubs: SEO_PRIMARY_CITIES.length,
      solutionGuides: SEO_MOBILITY_SOLUTIONS.length,
    };

    return NextResponse.json(
      {
        success: true,
        config: cfg,
        endpoints: {
          sitemapUrl: `${baseUrl}/sitemap.xml`,
          robotsUrl: `${baseUrl}/robots.txt`,
          llmsTxtUrl: `${baseUrl}/llms.txt`,
          llmsFullTxtUrl: `${baseUrl}/llms-full.txt`,
          indexNowKeyUrl: `${baseUrl}/${cfg.indexNowKey}.txt`,
          openGraphImageUrl: `${baseUrl}/opengraph-image`,
        },
        liveCounts,
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (err) {
    return safeApiError(err, 'Failed to load SEO configuration.');
  }
}

export async function POST(req: NextRequest) {
  const csrfErr = validateCsrfOrigin(req);
  if (csrfErr) return csrfErr;

  const auth = await requireSession(req);
  if (auth.error) return auth.error;

  const sql = getNeonSqlClient();
  const canEdit =
    auth.session.role === 'SUPER_ADMIN' ||
    (await hasStaffPermission(sql, auth.session, ['website.seo.edit']));
  if (!canEdit) {
    return jsonError('Forbidden: Insufficient permissions to edit SEO & Analytics.', 403);
  }

  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return jsonError('Invalid JSON payload.', 400);
    }

    const { action } = body as { action?: string };
    const clientIp = getClientIp(req);

    // Action 1: Instant IndexNow Bulk Submit of All Core + Brand + City + Live Listing URLs
    if (action === 'PING_INDEXNOW') {
      const cfg = await getServerSeoConfig();
      const baseUrl = cfg.siteUrl.replace(/\/+$/, '');

      const liveListings = await sql`
        SELECT id FROM vehicle_listings
        WHERE COALESCE(is_paused, false) = false
          AND COALESCE(moderation_status, 'APPROVED') = 'APPROVED'
        ORDER BY updated_at DESC NULLS LAST
        LIMIT 100;
      `.catch(() => []);

      const urlsToSubmit = [
        `${baseUrl}/`,
        `${baseUrl}/cars`,
        `${baseUrl}/drivers`,
        `${baseUrl}/city-to-city`,
        `${baseUrl}/shuttles`,
        `${baseUrl}/movers`,
        `${baseUrl}/services`,
        `${baseUrl}/help`,
        `${baseUrl}/subscription`,
        `${baseUrl}/register`,
        `${baseUrl}/llms.txt`,
        `${baseUrl}/llms-full.txt`,
        ...SEO_MOBILITY_SOLUTIONS.map((s) => `${baseUrl}/services/${s.slug}`),
        ...SEO_CAR_BRANDS.map((b) => `${baseUrl}/cars/brand/${b.slug}`),
        ...SEO_PRIMARY_CITIES.map((c) => `${baseUrl}/cars/city/${slugifySeoSegment(c)}`),
        ...liveListings.map((r: any) => `${baseUrl}/listing/${r.id}`),
      ];

      const pingRes = await pingIndexNowUrls(urlsToSubmit);
      return NextResponse.json(
        {
          success: true,
          ping: pingRes,
          message: pingRes.submitted
            ? `Submitted ${pingRes.urlCount} GoRido URLs to IndexNow (Bing, Yandex, DuckDuckGo, Seznam & Naver)!`
            : `IndexNow ping status: ${pingRes.error || `HTTP ${pingRes.status || 0}`}`,
        },
        { headers: NO_STORE_HEADERS }
      );
    }

    // Action 2: Save SEO & Analytics Configuration
    const incoming = (body as { config?: unknown }).config ?? body;
    const normalized = {
      ...normalizeSeoAnalyticsConfig(incoming),
      updatedAt: new Date().toISOString(),
    };

    await sql`
      INSERT INTO system_settings (key, value, updated_at)
      VALUES ('seo_analytics_config', ${JSON.stringify(normalized)}::jsonb, NOW())
      ON CONFLICT (key) DO UPDATE
      SET value = EXCLUDED.value,
          updated_at = NOW();
    `;
    invalidateServerSeoConfigCache();
    try {
      revalidatePath('/', 'layout');
    } catch {}

    void logAuditEvent({
      actorId: auth.session.id,
      actorRole: auth.session.role,
      actionType: 'UPDATE_SEO_ANALYTICS_CONFIG',
      targetResource: 'system_settings/seo_analytics_config',
      ipAddress: clientIp,
      userAgent: req.headers.get('user-agent') || null,
      stateDelta: {
        ga4MeasurementId: normalized.ga4MeasurementId || null,
        hasGoogleVerification: Boolean(normalized.googleSiteVerification),
        hasBingVerification: Boolean(normalized.bingSiteVerification),
        allowSearchIndexing: normalized.allowSearchIndexing,
      },
    });

    return NextResponse.json(
      {
        success: true,
        config: normalized,
        message: 'SEO, Search Console & Analytics configuration saved live!',
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (err) {
    return safeApiError(err, 'Failed to update SEO & Analytics configuration.');
  }
}

