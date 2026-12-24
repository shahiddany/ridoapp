import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import {
  DEFAULT_SEO_ANALYTICS_CONFIG,
  SEO_CAR_BRANDS,
  SEO_MOBILITY_SOLUTIONS,
  SEO_PRIMARY_CITIES,
  buildGlobalGoRidoJsonLd,
  extractVehicleSeoAttributes,
  normalizeSeoAnalyticsConfig,
  slugifySeoSegment,
} from '@/data/seoConfig';

describe('GoRido (Rido) Enterprise Google SEO + AI/Gemini GEO Audit Suite', () => {
  it('includes Rido, Go Rido, GoRido & gorido.co in brand entity names and default metadata', () => {
    const cfg = normalizeSeoAnalyticsConfig({});
    expect(cfg.brandName).toBe('GoRido');
    expect(cfg.alternateBrandNames).toContain('Rido');
    expect(cfg.alternateBrandNames).toContain('Go Rido');
    expect(cfg.alternateBrandNames).toContain('Gorido');
    expect(cfg.alternateBrandNames).toContain('gorido.co');
    expect(cfg.defaultTitle).toContain('GoRido (Rido)');
    expect(cfg.defaultDescription).toContain('Rido');
    expect(cfg.defaultDescription).toContain('gorido.co');
  });

  it('covers every high-intent Pakistan mobility use-case with people-first guides and FAQs', () => {
    const slugs = SEO_MOBILITY_SOLUTIONS.map((s) => s.slug);
    expect(slugs).toContain('wedding-and-event-cars');
    expect(slugs).toContain('luxury-and-vip-car-rental');
    expect(slugs).toContain('airport-pick-and-drop');
    expect(slugs).toContain('self-drive-car-rental');
    expect(slugs).toContain('daily-pick-and-drop-service');
    expect(slugs).toContain('home-and-office-shifting');
    expect(slugs).toContain('hire-personal-and-monthly-driver');
    expect(slugs).toContain('intercity-and-northern-tours');

    for (const sol of SEO_MOBILITY_SOLUTIONS) {
      expect(sol.seoTitle.length).toBeGreaterThan(25);
      expect(sol.metaDescription.length).toBeGreaterThan(80);
      expect(sol.highlights.length).toBeGreaterThanOrEqual(2);
      expect(sol.faqs.length).toBeGreaterThanOrEqual(1);
    }
  });

  it('automatically extracts Car Brand, Model, Year, Wedding/Airport intent & City SEO metadata from partner titles', () => {
    const seo = extractVehicleSeoAttributes({
      title: 'Toyota Fortuner Legender 2024 Black',
      city: 'Karachi',
      daily_rate_pkr: 22000,
      service_scope: 'BOTH',
      business_name: 'Salman Motors',
    });

    expect(seo.brand).toBe('Toyota');
    expect(seo.model).toBe('Fortuner');
    expect(seo.year).toBe(2024);
    expect(seo.city).toBe('Karachi');
    expect(seo.seoTitle).toContain('Toyota Fortuner Legender 2024 Black for Rent in Karachi');
    expect(seo.keywords).toContain('Toyota Fortuner rent a car Karachi');
    expect(seo.keywords).toContain('Toyota Fortuner Legender 2024 Black for wedding Karachi');
    expect(seo.keywords).toContain('Rido');
    expect(seo.keywords).toContain('Go Rido');
  });

  it('builds complete Schema.org Organization + OfferCatalog + WebSite SearchAction + Sitelinks JSON-LD', () => {
    const graph = buildGlobalGoRidoJsonLd(DEFAULT_SEO_ANALYTICS_CONFIG);
    expect(graph['@context']).toBe('https://schema.org');
    const org = graph['@graph'][0] as any;
    const website = graph['@graph'][1] as any;
    const sitelinks = graph['@graph'][2] as any;

    expect(org['@type']).toBe('Organization');
    expect(org.alternateName).toContain('Rido');
    expect(org.hasOfferCatalog.itemListElement.length).toBe(5);
    expect(website.name).toBe('GoRido (Rido)');
    expect(sitelinks.itemListElement.length).toBe(7);
  });

  it('verifies every public and private route in src/app has dedicated server-side Metadata / layout coverage', () => {
    const appDir = path.resolve(__dirname, '../src/app');
    const requiredRouteLayouts = [
      'layout.tsx',
      'cars/layout.tsx',
      'drivers/layout.tsx',
      'city-to-city/layout.tsx',
      'shuttles/layout.tsx',
      'movers/layout.tsx',
      'listing/[id]/layout.tsx',
      'driver/[slug]/layout.tsx',
      'city-to-city/[id]/layout.tsx',
      'shuttles/[id]/layout.tsx',
      'movers/[id]/layout.tsx',
      'store/[slug]/layout.tsx',
      'p/[slug]/layout.tsx',
      'help/layout.tsx',
      'legal/layout.tsx',
      'subscription/layout.tsx',
      'register/layout.tsx',
      'login/layout.tsx',
      'admin/layout.tsx',
      'agent/layout.tsx',
      'lister/layout.tsx',
      'provider/layout.tsx',
      'customer/layout.tsx',
    ];

    for (const rel of requiredRouteLayouts) {
      expect(fs.existsSync(path.join(appDir, rel)), `Missing layout: ${rel}`).toBe(true);
    }

    // Server-rendered SEO & AI discovery endpoints
    expect(fs.existsSync(path.join(appDir, 'sitemap.ts'))).toBe(true);
    expect(fs.existsSync(path.join(appDir, 'robots.ts'))).toBe(true);
    expect(fs.existsSync(path.join(appDir, 'llms.txt/route.ts'))).toBe(true);
    expect(fs.existsSync(path.join(appDir, 'llms-full.txt/route.ts'))).toBe(true);
    expect(fs.existsSync(path.join(appDir, 'services/page.tsx'))).toBe(true);
    expect(fs.existsSync(path.join(appDir, 'services/[slug]/page.tsx'))).toBe(true);
    expect(SEO_CAR_BRANDS.length).toBeGreaterThanOrEqual(12);
    expect(SEO_PRIMARY_CITIES.length).toBeGreaterThanOrEqual(20);
    expect(slugifySeoSegment('Dera Ghazi Khan')).toBe('dera-ghazi-khan');
  });
});
