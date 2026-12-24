'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  Search,
  BarChart3,
  Globe2,
  Zap,
  CheckCircle2,
  ExternalLink,
  Copy,
  Check,
  Save,
  RefreshCw,
  AlertCircle,
  Car,
  MapPin,
  FileCode2,
} from 'lucide-react';
import {
  DEFAULT_SEO_ANALYTICS_CONFIG,
  SEO_CAR_BRANDS,
  SEO_MOBILITY_SOLUTIONS,
  SEO_PRIMARY_CITIES,
  SeoAnalyticsConfig,
  slugifySeoSegment,
} from '@/data/seoConfig';

export function AdminSeoAnalyticsCard({
  isReadOnly = false,
  onNotice,
}: {
  isReadOnly?: boolean;
  onNotice?: (msg: string) => void;
}) {
  const [cfg, setCfg] = useState<SeoAnalyticsConfig>(DEFAULT_SEO_ANALYTICS_CONFIG);
  const [endpoints, setEndpoints] = useState({
    sitemapUrl: 'https://gorido.co/sitemap.xml',
    robotsUrl: 'https://gorido.co/robots.txt',
    llmsTxtUrl: 'https://gorido.co/llms.txt',
    llmsFullTxtUrl: 'https://gorido.co/llms-full.txt',
    indexNowKeyUrl: 'https://gorido.co/8f4c2e91a7b34d60c5e81920f3a6b7d4.txt',
    openGraphImageUrl: 'https://gorido.co/opengraph-image',
  });
  const [liveCounts, setLiveCounts] = useState({
    vehicles: 0,
    drivers: 0,
    intercity: 0,
    shuttles: 0,
    movers: 0,
    brandHubs: SEO_CAR_BRANDS.length,
    cityHubs: SEO_PRIMARY_CITIES.length,
    solutionGuides: SEO_MOBILITY_SOLUTIONS.length,
  });
  const [keywordsText, setKeywordsText] = useState(
    DEFAULT_SEO_ANALYTICS_CONFIG.defaultKeywords.join(', ')
  );
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [pinging, setPinging] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const loadSeoState = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/seo?t=${Date.now()}`, {
        cache: 'no-store',
        credentials: 'include',
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success) {
        setCfg(data.config);
        setKeywordsText((data.config.defaultKeywords || []).join(', '));
        if (data.endpoints) setEndpoints(data.endpoints);
        if (data.liveCounts) setLiveCounts(data.liveCounts);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSeoState();
  }, [loadSeoState]);

  const copyValue = (key: string, val: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(val);
    }
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const handleSave = async () => {
    setSaving(true);
    setFeedback(null);
    const parsedKeywords = keywordsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    try {
      const res = await fetch('/api/admin/seo', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'SAVE',
          config: {
            ...cfg,
            defaultKeywords: parsedKeywords,
          },
        }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success) {
        setCfg(data.config);
        setFeedback({ ok: true, text: data.message || 'SEO & Analytics settings saved!' });
        onNotice?.(`✅ ${data.message || 'SEO & Analytics saved live!'}`);
      } else {
        setFeedback({ ok: false, text: data?.error || 'Could not save SEO settings.' });
      }
    } catch {
      setFeedback({ ok: false, text: 'Network error saving SEO settings.' });
    } finally {
      setSaving(false);
    }
  };

  const handlePingIndexNow = async () => {
    setPinging(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/admin/seo', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'PING_INDEXNOW' }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success) {
        setFeedback({ ok: true, text: data.message || 'Submitted URLs to IndexNow!' });
        onNotice?.(`🚀 ${data.message || 'IndexNow ping sent!'}`);
      } else {
        setFeedback({ ok: false, text: data?.error || 'IndexNow ping failed.' });
      }
    } catch {
      setFeedback({ ok: false, text: 'Network error submitting IndexNow ping.' });
    } finally {
      setPinging(false);
    }
  };

  const totalIndexedPages =
    11 +
    liveCounts.solutionGuides +
    liveCounts.brandHubs +
    liveCounts.cityHubs +
    liveCounts.vehicles +
    liveCounts.drivers +
    liveCounts.intercity +
    liveCounts.shuttles +
    liveCounts.movers;

  return (
    <div className="space-y-5">
      {/* Top Status & 1-Click Search Engine Ping Card */}
      <div className="rido-card p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-[var(--line)]">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Search className="w-5 h-5 text-[var(--a)]" />
              <h3 className="font-heading font-extrabold text-lg text-[var(--ink)]">
                Google SEO, Sitemap, Brand Authority &amp; Analytics Hub
              </h3>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-[var(--mint)] text-[var(--a)]">
                {totalIndexedPages}+ AUTO-INDEXED URLS
              </span>
            </div>
            <p className="text-xs text-[var(--mut)]">
              Every live partner car, brand (Toyota, Honda, Suzuki, Kia...), city hub, driver, route &amp; showroom automatically generates Google Schema.org JSON-LD and joins your live XML sitemap.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void loadSeoState()}
              className="h-9 px-3 rounded-xl border border-[var(--line)] bg-[var(--bg)] text-xs font-bold text-[var(--ink)] inline-flex items-center gap-1.5 cursor-pointer hover:border-[var(--a)]"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
            {!isReadOnly && (
              <button
                type="button"
                disabled={pinging}
                onClick={() => void handlePingIndexNow()}
                className="h-9 px-4 rounded-xl bg-[var(--a)] hover:opacity-95 disabled:opacity-60 text-white font-heading font-extrabold text-xs inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Zap className="w-3.5 h-3.5 text-[#FFC93C]" />
                <span>{pinging ? 'Pinging Engines...' : 'Instant IndexNow Ping'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Live Sitemap, AI/Gemini GEO Feed & Crawler Endpoints */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div className="p-3.5 rounded-2xl bg-[var(--bg)] border border-[var(--line)] space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="font-extrabold text-[var(--ink)] flex items-center gap-1.5">
                <FileCode2 className="w-4 h-4 text-[var(--a)]" />
                Live XML Sitemap
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => copyValue('sitemap', endpoints.sitemapUrl)}
                  className="p-1 rounded-lg hover:bg-[var(--card)] text-[var(--mut)] cursor-pointer"
                  title="Copy Sitemap URL for Google Search Console"
                >
                  {copiedKey === 'sitemap' ? (
                    <Check className="w-3.5 h-3.5 text-[var(--a)]" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>
                <a
                  href="/sitemap.xml"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-1 rounded-lg hover:bg-[var(--card)] text-[var(--a)]"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
            <p className="text-[11px] text-[var(--mut)] break-all">{endpoints.sitemapUrl}</p>
          </div>

          <div className="p-3.5 rounded-2xl bg-[var(--bg)] border border-[var(--line)] space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="font-extrabold text-[var(--ink)] flex items-center gap-1.5">
                <Zap className="w-4 h-4 text-[var(--a)]" />
                Gemini &amp; AI Feed (llms.txt)
              </span>
              <a
                href="/llms-full.txt"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[11px] font-bold text-[var(--a)] hover:underline"
              >
                Live Feed →
              </a>
            </div>
            <p className="text-[11px] text-[var(--mut)]">
              Powers Gemini, ChatGPT, Perplexity &amp; Copilot recommendations
            </p>
          </div>

          <div className="p-3.5 rounded-2xl bg-[var(--bg)] border border-[var(--line)] space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="font-extrabold text-[var(--ink)] flex items-center gap-1.5">
                <Car className="w-4 h-4 text-[var(--a)]" />
                Brands &amp; Use-Case Guides
              </span>
              <a
                href="/services"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[11px] font-bold text-[var(--a)] hover:underline"
              >
                Preview →
              </a>
            </div>
            <p className="text-[11px] text-[var(--mut)]">
              {liveCounts.solutionGuides} Guides + {liveCounts.brandHubs} Brands + {liveCounts.vehicles} Cars
            </p>
          </div>

          <div className="p-3.5 rounded-2xl bg-[var(--bg)] border border-[var(--line)] space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="font-extrabold text-[var(--ink)] flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-[var(--a)]" />
                City &amp; Route Landing Hubs
              </span>
              <a
                href="/cars/city/karachi"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[11px] font-bold text-[var(--a)] hover:underline"
              >
                Preview →
              </a>
            </div>
            <p className="text-[11px] text-[var(--mut)]">
              {liveCounts.cityHubs} City Hubs + {liveCounts.intercity + liveCounts.shuttles + liveCounts.movers} Routes/Movers
            </p>
          </div>
        </div>

        {feedback && (
          <div
            className={`p-3 rounded-2xl border text-xs font-bold flex items-center gap-2 ${
              feedback.ok
                ? 'bg-[var(--mint)] border-[var(--a)]/30 text-[var(--ink)]'
                : 'bg-rose-500/10 border-rose-500/30 text-rose-600'
            }`}
          >
            {feedback.ok ? (
              <CheckCircle2 className="w-4 h-4 text-[var(--a)] shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}
      </div>

      {/* Analytics & Webmaster Verification Keys */}
      <div className="rido-card p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2 pb-2 border-b border-[var(--line)]">
          <BarChart3 className="w-4 h-4 text-[var(--a)]" />
          <h4 className="font-heading font-extrabold text-base text-[var(--ink)]">
            Google Analytics 4, Search Console, Bing &amp; Free Heatmaps
          </h4>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          <label className="flex flex-col gap-1">
            <span className="text-xs font-bold text-[var(--ink)]">
              Google Analytics 4 Measurement ID
            </span>
            <input
              type="text"
              disabled={isReadOnly}
              value={cfg.ga4MeasurementId}
              onChange={(e) => setCfg((p) => ({ ...p, ga4MeasurementId: e.target.value }))}
              placeholder="G-XXXXXXXXXX"
              className="h-10 px-3 rounded-xl border border-[var(--line)] bg-[var(--bg)] text-xs font-semibold text-[var(--ink)] outline-none focus:border-[var(--a)]"
            />
            <span className="text-[11px] text-[var(--mut)]">
              Free from analytics.google.com → Data Streams → Web
            </span>
          </label>

          <label className="flex flex-col gap-1">
            <span className="text-xs font-bold text-[var(--ink)]">
              Google Search Console Verification Code
            </span>
            <input
              type="text"
              disabled={isReadOnly}
              value={cfg.googleSiteVerification}
              onChange={(e) => setCfg((p) => ({ ...p, googleSiteVerification: e.target.value }))}
              placeholder="Paste HTML tag content token..."
              className="h-10 px-3 rounded-xl border border-[var(--line)] bg-[var(--bg)] text-xs font-semibold text-[var(--ink)] outline-none focus:border-[var(--a)]"
            />
            <span className="text-[11px] text-[var(--mut)]">
              Or verify via Hostinger DNS TXT on gorido.co
            </span>
          </label>

          <label className="flex flex-col gap-1">
            <span className="text-xs font-bold text-[var(--ink)]">
              Bing Webmaster Verification (`msvalidate.01`)
            </span>
            <input
              type="text"
              disabled={isReadOnly}
              value={cfg.bingSiteVerification}
              onChange={(e) => setCfg((p) => ({ ...p, bingSiteVerification: e.target.value }))}
              placeholder="Paste Bing verification token..."
              className="h-10 px-3 rounded-xl border border-[var(--line)] bg-[var(--bg)] text-xs font-semibold text-[var(--ink)] outline-none focus:border-[var(--a)]"
            />
            <span className="text-[11px] text-[var(--mut)]">
              Powers Bing, ChatGPT Search, Copilot &amp; DuckDuckGo
            </span>
          </label>

          <label className="flex flex-col gap-1">
            <span className="text-xs font-bold text-[var(--ink)]">
              Microsoft Clarity Project ID (Free Heatmaps)
            </span>
            <input
              type="text"
              disabled={isReadOnly}
              value={cfg.clarityProjectId}
              onChange={(e) => setCfg((p) => ({ ...p, clarityProjectId: e.target.value }))}
              placeholder="e.g. lq8x9abc12"
              className="h-10 px-3 rounded-xl border border-[var(--line)] bg-[var(--bg)] text-xs font-semibold text-[var(--ink)] outline-none focus:border-[var(--a)]"
            />
            <span className="text-[11px] text-[var(--mut)]">
              100% free session replays &amp; click heatmaps (clarity.microsoft.com)
            </span>
          </label>

          <label className="flex flex-col gap-1">
            <span className="text-xs font-bold text-[var(--ink)]">
              Google Tag Manager Container ID (Optional)
            </span>
            <input
              type="text"
              disabled={isReadOnly}
              value={cfg.gtmContainerId}
              onChange={(e) => setCfg((p) => ({ ...p, gtmContainerId: e.target.value }))}
              placeholder="GTM-XXXXXXX"
              className="h-10 px-3 rounded-xl border border-[var(--line)] bg-[var(--bg)] text-xs font-semibold text-[var(--ink)] outline-none focus:border-[var(--a)]"
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="text-xs font-bold text-[var(--ink)]">Canonical Primary Domain</span>
            <input
              type="url"
              disabled={isReadOnly}
              value={cfg.siteUrl}
              onChange={(e) => setCfg((p) => ({ ...p, siteUrl: e.target.value }))}
              placeholder="https://gorido.co"
              className="h-10 px-3 rounded-xl border border-[var(--line)] bg-[var(--bg)] text-xs font-semibold text-[var(--ink)] outline-none focus:border-[var(--a)]"
            />
          </label>
        </div>
      </div>

      {/* Global Search Title, Meta Description & Target Keywords */}
      <div className="rido-card p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2 pb-2 border-b border-[var(--line)]">
          <Globe2 className="w-4 h-4 text-[var(--a)]" />
          <h4 className="font-heading font-extrabold text-base text-[var(--ink)]">
            Global Google Search Snippet &amp; Target Keywords
          </h4>
        </div>

        {/* Live Google SERP Preview */}
        <div className="p-4 rounded-2xl bg-[var(--bg)] border border-[var(--line)] space-y-1">
          <div className="text-[11px] font-bold text-[var(--mut)] uppercase tracking-wider">
            Google Search Result Preview
          </div>
          <div className="text-xs text-[var(--mut)]">{cfg.siteUrl}</div>
          <div className="text-base sm:text-lg font-bold text-[#1a0dab] dark:text-[#8ab4f8] leading-snug">
            {cfg.defaultTitle}
          </div>
          <p className="text-xs text-[var(--mut)] line-clamp-2 leading-relaxed">
            {cfg.defaultDescription}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <label className="flex flex-col gap-1">
            <span className="text-xs font-bold text-[var(--ink)]">Homepage SEO Title</span>
            <input
              type="text"
              disabled={isReadOnly}
              value={cfg.defaultTitle}
              onChange={(e) => setCfg((p) => ({ ...p, defaultTitle: e.target.value }))}
              className="h-10 px-3 rounded-xl border border-[var(--line)] bg-[var(--bg)] text-xs font-semibold text-[var(--ink)] outline-none focus:border-[var(--a)]"
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="text-xs font-bold text-[var(--ink)]">
              Sub-Page Title Template (`%s` = Page/Car Name)
            </span>
            <input
              type="text"
              disabled={isReadOnly}
              value={cfg.titleTemplate}
              onChange={(e) => setCfg((p) => ({ ...p, titleTemplate: e.target.value }))}
              placeholder="%s | GoRido"
              className="h-10 px-3 rounded-xl border border-[var(--line)] bg-[var(--bg)] text-xs font-semibold text-[var(--ink)] outline-none focus:border-[var(--a)]"
            />
          </label>
        </div>

        <label className="flex flex-col gap-1">
          <span className="text-xs font-bold text-[var(--ink)]">
            Homepage Meta Description (150–260 chars recommended)
          </span>
          <textarea
            rows={3}
            disabled={isReadOnly}
            value={cfg.defaultDescription}
            onChange={(e) => setCfg((p) => ({ ...p, defaultDescription: e.target.value }))}
            className="p-3 rounded-xl border border-[var(--line)] bg-[var(--bg)] text-xs font-semibold text-[var(--ink)] outline-none focus:border-[var(--a)]"
          />
        </label>

        <label className="flex flex-col gap-1">
          <span className="text-xs font-bold text-[var(--ink)]">
            Core Brand &amp; Mobility Keywords (Comma-separated)
          </span>
          <textarea
            rows={2}
            disabled={isReadOnly}
            value={keywordsText}
            onChange={(e) => setKeywordsText(e.target.value)}
            className="p-3 rounded-xl border border-[var(--line)] bg-[var(--bg)] text-xs font-semibold text-[var(--ink)] outline-none focus:border-[var(--a)]"
          />
        </label>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <label className="inline-flex items-center gap-2 text-xs font-bold text-[var(--ink)] cursor-pointer">
            <input
              type="checkbox"
              disabled={isReadOnly}
              checked={cfg.allowSearchIndexing}
              onChange={(e) => setCfg((p) => ({ ...p, allowSearchIndexing: e.target.checked }))}
              className="w-4 h-4 accent-[#0B6B4F]"
            />
            <span>Allow Google, Bing &amp; Global Search Engines to index public pages</span>
          </label>

          {!isReadOnly && (
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSave()}
              className="h-10 px-5 rounded-2xl bg-[var(--a)] hover:opacity-95 disabled:opacity-60 text-white font-heading font-extrabold text-xs inline-flex items-center gap-2 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'Saving SEO Config...' : 'Save SEO & Analytics'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Quick Preview of Auto-Generated Car Brand & City SEO Hubs */}
      <div className="rido-card p-5 sm:p-6 space-y-3">
        <h4 className="font-heading font-extrabold text-sm text-[var(--ink)]">
          Programmatic Brand &amp; City Landing Hubs (Auto-Updated as Partners Post Listings)
        </h4>
        <div className="flex flex-wrap gap-1.5">
          {SEO_CAR_BRANDS.map((b) => (
            <a
              key={b.slug}
              href={`/cars/brand/${b.slug}`}
              target="_blank"
              rel="noopener noreferrer"
              className="px-2.5 py-1 rounded-xl border border-[var(--line)] bg-[var(--bg)] text-[11px] font-bold text-[var(--ink)] hover:border-[var(--a)]"
            >
              {b.brand}
            </a>
          ))}
          {SEO_PRIMARY_CITIES.slice(0, 10).map((c) => (
            <a
              key={c}
              href={`/cars/city/${slugifySeoSegment(c)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="px-2.5 py-1 rounded-xl border border-[var(--line)] bg-[var(--mint)]/40 text-[11px] font-bold text-[var(--a)] hover:border-[var(--a)]"
            >
              {c}
            </a>
          ))}
        </div>
      </div>
    </div>
  );
}

