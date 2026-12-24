import { describe, it, expect } from 'vitest';
import {
  DEFAULT_SEO_ANALYTICS_CONFIG,
  SEO_CAR_BRANDS,
  SEO_PRIMARY_CITIES,
  buildGlobalGoRidoJsonLd,
  extractVehicleSeoAttributes,
  normalizeSeoAnalyticsConfig,
  slugifySeoSegment,
} from '@/data/seoConfig';

describe('GoRido Enterprise SEO, Brand Sitelinks & Programmatic Car Discovery Engine', () => {
  it('normalizes SEO & Analytics config safely and preserves valid GA4 / Search Console keys', () => {
    const cfg = normalizeSeoAnalyticsConfig({
      siteUrl: 'https://gorido.co/',
      ga4MeasurementId: 'G-12345ABCDE',
      googleSiteVerification: 'gsc_token_987',
      bingSiteVerification: 'bing_token_654',
      clarityProjectId: 'clarity99',
      allowSearchIndexing: true,
    });

    expect(cfg.siteUrl).toBe('https://gorido.co');
    expect(cfg.brandName).toBe('GoRido');
    expect(cfg.ga4MeasurementId).toBe('G-12345ABCDE');
    expect(cfg.googleSiteVerification).toBe('gsc_token_987');
    expect(cfg.bingSiteVerification).toBe('bing_token_654');
    expect(cfg.clarityProjectId).toBe('clarity99');
    expect(cfg.alternateBrandNames).toContain('Go Rido');
    expect(cfg.alternateBrandNames).toContain('gorido.co');
  });

  it('automatically extracts Car Brand, Model, Year, City & Price SEO metadata even from free-text partner titles', () => {
    const seo = extractVehicleSeoAttributes({
      title: 'Toyota Corolla Grande 2023 White',
      city: 'Karachi',
      daily_rate_pkr: 7500,
      service_scope: 'BOTH',
      business_name: 'Salman Motors',
    });

    expect(seo.brand).toBe('Toyota');
    expect(seo.model).toBe('Corolla');
    expect(seo.year).toBe(2023);
    expect(seo.city).toBe('Karachi');
    expect(seo.seoTitle).toContain('Toyota Corolla Grande 2023 White for Rent in Karachi');
    expect(seo.seoTitle).toContain('Rs 7,500/day');
    expect(seo.keywords).toContain('Toyota Corolla rent a car Karachi');
    expect(seo.keywords).toContain('Salman Motors Karachi');
  });

  it('builds valid Schema.org Organization + WebSite SearchAction + 6 Sitelinks JSON-LD graph', () => {
    const graph = buildGlobalGoRidoJsonLd(DEFAULT_SEO_ANALYTICS_CONFIG);
    expect(graph['@context']).toBe('https://schema.org');
    expect(Array.isArray(graph['@graph'])).toBe(true);
    expect(graph['@graph'].length).toBe(3);

    const org = graph['@graph'][0] as any;
    const website = graph['@graph'][1] as any;
    const sitelinks = graph['@graph'][2] as any;

    expect(org['@type']).toBe('Organization');
    expect(org.name).toBe('GoRido');
    expect(org.alternateName).toContain('gorido.co');

    expect(website['@type']).toBe('WebSite');
    expect(website.potentialAction[0]['@type']).toBe('SearchAction');
    expect(website.potentialAction[0].target.urlTemplate).toContain('/cars?search={search_term_string}');

    expect(sitelinks.itemListElement.length).toBe(6);
  });

  it('exposes programmatic car brand and city landing hub definitions with clean URL slugs', () => {
    expect(SEO_CAR_BRANDS.some((b) => b.slug === 'toyota')).toBe(true);
    expect(SEO_CAR_BRANDS.some((b) => b.slug === 'honda')).toBe(true);
    expect(SEO_CAR_BRANDS.some((b) => b.slug === 'suzuki')).toBe(true);
    expect(SEO_PRIMARY_CITIES).toContain('Karachi');
    expect(SEO_PRIMARY_CITIES).toContain('Lahore');
    expect(SEO_PRIMARY_CITIES).toContain('Islamabad');
    expect(slugifySeoSegment('Dera Ghazi Khan')).toBe('dera-ghazi-khan');
  });
});
