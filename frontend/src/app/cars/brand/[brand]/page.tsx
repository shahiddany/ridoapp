import React from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import { Car, MapPin, ArrowRight, ShieldCheck } from 'lucide-react';
import { AppHeader } from '@/components/AppHeader';
import { AppFooter } from '@/components/AppFooter';
import { MobileNavBar } from '@/components/MobileNavBar';
import { getNeonSqlClient } from '@/lib/db';
import {
  SEO_CAR_BRANDS,
  SEO_PRIMARY_CITIES,
  extractVehicleSeoAttributes,
  slugifySeoSegment,
} from '@/data/seoConfig';
import { getServerSeoConfig } from '@/lib/seoServer';

export const revalidate = 300;

function resolveBrandSpec(rawSlug: string) {
  const clean = slugifySeoSegment(rawSlug);
  const found = SEO_CAR_BRANDS.find((b) => b.slug === clean);
  if (found) return found;
  const fallbackName = clean
    .split('-')
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ') || 'Car';
  return {
    slug: clean || 'cars',
    brand: fallbackName,
    popularModels: [] as string[],
    headline: `Rent ${fallbackName} Cars Directly from Verified Owners`,
  };
}

async function fetchLiveBrandListings(brandName: string) {
  if (!process.env.DATABASE_URL) return [];
  try {
    const sql = getNeonSqlClient();
    const pattern = `%${brandName}%`;
    const rows = await sql`
      SELECT
        v.id, v.title, v.brand, v.model, v.model_year, v.category, v.city,
        v.daily_rate_pkr, v.with_driver_rate_pkr, v.with_driver, v.service_scope,
        v.transmission, v.fuel_type, v.seats, v.image_gallery,
        COALESCE(u.business_name, u.full_name, 'Verified Partner') AS partner_name
      FROM vehicle_listings v
      LEFT JOIN users u ON u.id = v.owner_id
      WHERE COALESCE(v.is_paused, false) = false
        AND COALESCE(v.moderation_status, 'APPROVED') = 'APPROVED'
        AND COALESCE(u.is_blocked, false) = false
        AND COALESCE(u.is_deactivated, false) = false
        AND (
          v.brand ILIKE ${pattern}
          OR v.title ILIKE ${pattern}
          OR v.model ILIKE ${pattern}
        )
      ORDER BY COALESCE(v.is_top_trusted, false) DESC, COALESCE(v.is_featured, false) DESC, v.created_at DESC
      LIMIT 36;
    `;
    return rows;
  } catch {
    return [];
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ brand: string }> | { brand: string };
}): Promise<Metadata> {
  const cfg = await getServerSeoConfig();
  const baseUrl = cfg.siteUrl.replace(/\/+$/, '');
  const resolved = await Promise.resolve(params);
  const spec = resolveBrandSpec(resolved?.brand || '');
  const canonical = `${baseUrl}/cars/brand/${spec.slug}`;
  const modelsNote =
    spec.popularModels.length > 0 ? ` (${spec.popularModels.slice(0, 5).join(', ')})` : '';

  const title = `Rent ${spec.brand} Cars${modelsNote} — Self-Drive & With Driver`;
  const description = `Rent ${spec.brand} vehicles${modelsNote} from verified car owners and rental showrooms on ${cfg.brandName}. Compare real photos, daily & monthly rates, and pay cash at pickup or via official GoRido confirmation.`;

  return {
    title,
    description,
    keywords: [
      `rent ${spec.brand}`,
      `${spec.brand} for rent`,
      `${spec.brand} rent a car Pakistan`,
      ...spec.popularModels.map((m) => `rent ${spec.brand} ${m}`),
      ...spec.popularModels.map((m) => `${spec.brand} ${m} for rent`),
      cfg.brandName,
    ],
    alternates: { canonical },
    openGraph: {
      title: `${title} | ${cfg.brandName}`,
      description,
      url: canonical,
      siteName: cfg.brandName,
    },
  };
}

export default async function BrandRentalSeoHubPage({
  params,
}: {
  params: Promise<{ brand: string }> | { brand: string };
}) {
  const cfg = await getServerSeoConfig();
  const baseUrl = cfg.siteUrl.replace(/\/+$/, '');
  const resolved = await Promise.resolve(params);
  const spec = resolveBrandSpec(resolved?.brand || '');
  const listings = await fetchLiveBrandListings(spec.brand);
  const canonical = `${baseUrl}/cars/brand/${spec.slug}`;

  const itemListJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: spec.headline,
    url: canonical,
    description: `Live ${spec.brand} cars available for self-drive and chauffeur rental on ${cfg.brandName}.`,
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: listings.length,
      itemListElement: listings.map((row: any, idx: number) => {
        const seo = extractVehicleSeoAttributes(row);
        return {
          '@type': 'ListItem',
          position: idx + 1,
          url: `${baseUrl}/listing/${row.id}`,
          name: seo.displayVehicleName,
        };
      }),
    },
  };

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--ink)] font-sans flex flex-col">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(itemListJsonLd) }}
      />
      <AppHeader />

      <main className="flex-1 max-w-[1200px] w-full mx-auto px-4 sm:px-8 py-8 pb-28 md:pb-16 space-y-8">
        {/* Hero */}
        <section className="rido-card p-6 sm:p-9 space-y-4">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--mint)] text-[var(--a)] text-xs font-extrabold">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>{cfg.brandName} Verified Brand Directory</span>
          </div>
          <h1 className="font-heading font-extrabold text-2xl sm:text-4xl tracking-tight text-[var(--ink)]">
            {spec.headline}
          </h1>
          <p className="text-sm sm:text-base text-[var(--mut)] max-w-3xl leading-relaxed">
            Compare live <strong>{spec.brand}</strong> rental listings from verified car owners and showrooms on{' '}
            <strong>{cfg.brandName}</strong>. Book self-drive or chauffeur-driven vehicles and pay cash at pickup, or transfer advance only to an official GoRido account when confirmed by GoRido.
          </p>

          {spec.popularModels.length > 0 && (
            <div className="flex flex-wrap gap-2 pt-1">
              {spec.popularModels.map((model) => (
                <Link
                  key={model}
                  href={`/cars?search=${encodeURIComponent(`${spec.brand} ${model}`)}`}
                  className="px-3.5 py-1.5 rounded-full border border-[var(--line)] bg-[var(--bg)] hover:border-[var(--a)] text-xs font-bold text-[var(--ink)] transition"
                >
                  {spec.brand} {model}
                </Link>
              ))}
            </div>
          )}

          <div className="pt-2 flex flex-wrap gap-3">
            <Link
              href={`/cars?search=${encodeURIComponent(spec.brand)}`}
              className="h-11 px-5 rounded-2xl bg-[var(--g)] text-white font-heading font-extrabold text-xs sm:text-sm inline-flex items-center gap-2"
            >
              <span>Search All {spec.brand} Cars</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/post-ad"
              className="h-11 px-5 rounded-2xl border border-[var(--line)] bg-[var(--bg)] text-[var(--ink)] font-heading font-bold text-xs sm:text-sm inline-flex items-center gap-2 hover:border-[var(--a)]"
            >
              <span>List Your {spec.brand} on {cfg.brandName}</span>
            </Link>
          </div>
        </section>

        {/* Live Matching Inventory */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-heading font-extrabold text-lg sm:text-xl text-[var(--ink)]">
              Available {spec.brand} Listings ({listings.length})
            </h2>
            <Link href="/cars" className="text-xs font-bold text-[var(--a)] hover:underline">
              Browse all brands →
            </Link>
          </div>

          {listings.length === 0 ? (
            <div className="rido-card p-8 text-center space-y-3">
              <Car className="w-9 h-9 text-[var(--a)] mx-auto" />
              <h3 className="font-heading font-extrabold text-lg text-[var(--ink)]">
                New {spec.brand} cars are added daily
              </h3>
              <p className="text-xs sm:text-sm text-[var(--mut)] max-w-md mx-auto">
                Explore all live self-drive and chauffeur-driven vehicles currently available in your city, or list your own {spec.brand} to start receiving direct bookings.
              </p>
              <div className="pt-2">
                <Link
                  href="/cars"
                  className="inline-flex items-center gap-2 h-11 px-5 rounded-2xl bg-[var(--g)] text-white font-heading font-extrabold text-xs"
                >
                  <span>Explore All Available Cars</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {listings.map((row: any) => {
                const seo = extractVehicleSeoAttributes(row);
                const img =
                  Array.isArray(row.image_gallery) && row.image_gallery[0]
                    ? String(row.image_gallery[0])
                    : '/vehicles/sedan-red.webp';
                return (
                  <Link
                    key={row.id}
                    href={`/listing/${row.id}`}
                    className="rido-card overflow-hidden flex flex-col hover:border-[var(--a)] transition group"
                  >
                    <div className="aspect-[16/10] w-full bg-[var(--bg)] overflow-hidden">
                      <img
                        src={img}
                        alt={`${seo.displayVehicleName} for rent in ${seo.city}`}
                        loading="lazy"
                        className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                      />
                    </div>
                    <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-[var(--mut)]">
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="w-3 h-3 text-[var(--a)]" />
                            {seo.city}
                          </span>
                          <span>{seo.driverLabel}</span>
                        </div>
                        <h3 className="font-heading font-extrabold text-base text-[var(--ink)] line-clamp-1">
                          {seo.displayVehicleName}
                        </h3>
                        <p className="text-xs text-[var(--mut)] line-clamp-1">
                          By {row.partner_name}
                        </p>
                      </div>
                      <div className="pt-2 border-t border-[var(--line)] flex items-center justify-between">
                        <span className="font-heading font-extrabold text-sm text-[var(--a)]">
                          {seo.rateNum > 0
                            ? `Rs ${seo.rateNum.toLocaleString('en-PK')} / day`
                            : 'View Direct Rate'}
                        </span>
                        <span className="text-xs font-bold text-[var(--ink)] group-hover:text-[var(--a)]">
                          Book Direct →
                        </span>
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </section>

        {/* Cross-Links for Search Crawlers: Other Popular Brands & Cities */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rido-card p-5 space-y-3">
            <h2 className="font-heading font-extrabold text-sm text-[var(--ink)]">
              Explore Other Popular Car Brands on {cfg.brandName}
            </h2>
            <div className="flex flex-wrap gap-2">
              {SEO_CAR_BRANDS.map((b) => (
                <Link
                  key={b.slug}
                  href={`/cars/brand/${b.slug}`}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                    b.slug === spec.slug
                      ? 'bg-[var(--g)] text-white border-[var(--a)]'
                      : 'bg-[var(--bg)] text-[var(--ink)] border-[var(--line)] hover:border-[var(--a)]'
                  }`}
                >
                  {b.brand}
                </Link>
              ))}
            </div>
          </div>

          <div className="rido-card p-5 space-y-3">
            <h2 className="font-heading font-extrabold text-sm text-[var(--ink)]">
              Rent {spec.brand} &amp; Other Cars by City
            </h2>
            <div className="flex flex-wrap gap-2">
              {SEO_PRIMARY_CITIES.slice(0, 12).map((city) => (
                <Link
                  key={city}
                  href={`/cars/city/${slugifySeoSegment(city)}`}
                  className="px-3 py-1.5 rounded-xl text-xs font-bold border border-[var(--line)] bg-[var(--bg)] text-[var(--ink)] hover:border-[var(--a)] transition"
                >
                  Rent a Car in {city}
                </Link>
              ))}
            </div>
          </div>
        </section>
      </main>

      <AppFooter />
      <MobileNavBar />
    </div>
  );
}

