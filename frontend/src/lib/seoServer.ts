/**
 * Server-only SEO Config Loader + IndexNow Instant Search Engine Ping Service
 *
 * IndexNow (`api.indexnow.org`) immediately notifies Bing, Yandex, DuckDuckGo, Seznam, Naver & Ecosia
 * the exact second a partner publishes/updates a vehicle listing or Super Admin publishes a page!
 */

import { getNeonSqlClient } from '@/lib/db';
import {
  DEFAULT_SEO_ANALYTICS_CONFIG,
  SeoAnalyticsConfig,
  normalizeSeoAnalyticsConfig,
} from '@/data/seoConfig';

let cachedSeoCfg: { data: SeoAnalyticsConfig; expiresAt: number } | null = null;

export async function getServerSeoConfig(): Promise<SeoAnalyticsConfig> {
  if (cachedSeoCfg && cachedSeoCfg.expiresAt > Date.now()) {
    return cachedSeoCfg.data;
  }

  let rawSeo: unknown = null;
  let socialUrls: string[] = [];
  let cmsBrandName = '';

  if (process.env.DATABASE_URL) {
    try {
      const sql = getNeonSqlClient();
      const rows = await sql`
        SELECT key, value
        FROM system_settings
        WHERE key IN ('seo_analytics_config', 'website_cms_config');
      `;
      for (const r of rows) {
        if (r.key === 'seo_analytics_config') {
          rawSeo = r.value;
        } else if (r.key === 'website_cms_config' && r.value && typeof r.value === 'object') {
          const cms = r.value as {
            brandName?: string;
            socialHandles?: Array<{ enabled?: boolean; url?: string }>;
          };
          if (typeof cms.brandName === 'string' && cms.brandName.trim()) {
            cmsBrandName = cms.brandName.trim();
          }
          if (Array.isArray(cms.socialHandles)) {
            socialUrls = cms.socialHandles
              .filter((s) => s && s.enabled && typeof s.url === 'string' && /^https?:\/\//i.test(s.url))
              .map((s) => String(s.url).trim());
          }
        }
      }
    } catch {
      // Fallback safely if DB unavailable during build
    }
  }

  const normalized = normalizeSeoAnalyticsConfig(rawSeo);
  if (cmsBrandName) {
    normalized.brandName = cmsBrandName;
  }
  if (socialUrls.length > 0 && normalized.socialProfiles.length === 0) {
    normalized.socialProfiles = socialUrls;
  }

  cachedSeoCfg = {
    data: normalized,
    expiresAt: Date.now() + 30_000,
  };
  return normalized;
}

export function invalidateServerSeoConfigCache(): void {
  cachedSeoCfg = null;
}

export async function pingIndexNowUrls(pathsOrUrls: string[]): Promise<{
  submitted: boolean;
  status?: number;
  urlCount: number;
  error?: string;
}> {
  try {
    const cfg = await getServerSeoConfig();
    if (!cfg.allowSearchIndexing || !cfg.indexNowKey) {
      return { submitted: false, urlCount: 0, error: 'Indexing disabled' };
    }

    const baseUrl = (cfg.siteUrl || DEFAULT_SEO_ANALYTICS_CONFIG.siteUrl).replace(/\/+$/, '');
    const host = new URL(baseUrl).hostname;
    if (host === 'localhost' || host === '127.0.0.1') {
      return { submitted: false, urlCount: 0, error: 'Skipped on localhost' };
    }

    const urlList = Array.from(
      new Set(
        pathsOrUrls
          .map((u) => {
            const trimmed = String(u || '').trim();
            if (!trimmed) return '';
            if (/^https?:\/\//i.test(trimmed)) return trimmed;
            return `${baseUrl}${trimmed.startsWith('/') ? '' : '/'}${trimmed}`;
          })
          .filter(Boolean)
      )
    ).slice(0, 500);

    if (urlList.length === 0) {
      return { submitted: false, urlCount: 0 };
    }

    const keyLocation = `${baseUrl}/${encodeURIComponent(cfg.indexNowKey)}.txt`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);

    const res = await fetch('https://api.indexnow.org/IndexNow', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify({
        host,
        key: cfg.indexNowKey,
        keyLocation,
        urlList,
      }),
      signal: controller.signal,
    });
    clearTimeout(timeout);

    return {
      submitted: res.ok || res.status === 202,
      status: res.status,
      urlCount: urlList.length,
    };
  } catch (err) {
    return {
      submitted: false,
      urlCount: 0,
      error: err instanceof Error ? err.message : 'IndexNow network error',
    };
  }
}

