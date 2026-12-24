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

function resolveCityName(rawSlug: string): { slug: string; cityName: string } {
  const clean = slugifySeoSegment(rawSlug);
  const matched = SEO_PRIMARY_CITIES.find((c) => slugifySeoSegment(c) === clean);
  if (matched) return { slug: clean, cityName: matched };
  const pretty =
    clean
      .split('-')
      .filter(Boolean)
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(' ') || 'Pakistan';
  return { slug: clean || 'pakistan', cityName: pretty };
}

async function fetchLiveCityListings(cityName: string) {
  if (!process.env.DATABASE_URL) return [];
  try {
    const sql = getNeonSqlClient();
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
        AND LOWER(v.city) = LOWER(${cityName})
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
  params: Promise<{ city: string }> | { city: string };
}): Promise<Metadata> {
  const cfg = await getServerSeoConfig();
  const baseUrl = cfg.siteUrl.replace(/\/+$/, '');
  const resolved = await Promise.resolve(params);
  const { slug, cityName } = resolveCityName(resolved?.city || '');
  const canonical = `${baseUrl}/cars/city/${slug}`;

  const title = `Rent a Car in ${cityName} — Self-Drive & With Driver`;
  const description = `Rent verified cars, SUVs, sedans & vans in ${cityName} from car owners and rental showrooms on ${cfg.brandName}. Also book private drivers, intercity rides, shuttles & movers in ${cityName} — pay cash at pickup or via official GoRido confirmation.`;

  return {
    title,
    description,
    keywords: [
      `rent a car in ${cityName}`,
      `rent a car ${cityName}`,
      `car rental ${cityName} without driver`,
      `self drive car rental ${cityName}`,
      `hire a driver in ${cityName}`,
      `pick and drop ${cityName}`,
      `movers in ${cityName}`,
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

export default async function CityRentalSeoHubPage({
  params,
}: {
  params: Promise<{ city: string }> | { city: string };
}) {
  const cfg = await getServerSeoConfig();
  const baseUrl = cfg.siteUrl.replace(/\/+$/, '');
  const resolved = await Promise.resolve(params);
  const { slug, cityName } = resolveCityName(resolved?.city || '');
  const listings = await fetchLiveCityListings(cityName);
  const canonical = `${baseUrl}/cars/city/${slug}`;

  const cityJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: `Rent a Car & Mobility Services in ${cityName} — ${cfg.brandName}`,
    url: canonical,
    about: {
      '@type': 'City',
      name: cityName,
    },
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
        dangerouslySetInnerHTML={{ __html: JSON.stringify(cityJsonLd) }}
      />
      <AppHeader />

      <main className="flex-1 max-w-[1200px] w-full mx-auto px-4 sm:px-8 py-8 pb-28 md:pb-16 space-y-8">
        <section className="rido-card p-6 sm:p-9 space-y-4">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--mint)] text-[var(--a)] text-xs font-extrabold">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>{cityName} Direct Mobility Hub</span>
          </div>
          <h1 className="font-heading font-extrabold text-2xl sm:text-4xl tracking-tight text-[var(--ink)]">
            Rent a Car, Drivers &amp; Rides in {cityName}
          </h1>
          <p className="text-sm sm:text-base text-[var(--mut)] max-w-3xl leading-relaxed">
            Book self-drive or chauffeur-driven cars, licensed private drivers, intercity rides, daily school &amp; office pick-and-drop vans, and home movers in <strong>{cityName}</strong> directly from verified owners on <strong>{cfg.brandName}</strong>.
          </p>

          <div className="flex flex-wrap gap-2.5 pt-1">
            <Link
              href={`/cars?city=${encodeURIComponent(cityName)}`}
              className="h-10 px-4 rounded-2xl bg-[var(--g)] text-white font-heading font-extrabold text-xs inline-flex items-center gap-1.5"
            >
              <span>Cars in {cityName}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
            <Link
              href={`/drivers?city=${encodeURIComponent(cityName)}`}
              className="h-10 px-4 rounded-2xl border border-[var(--line)] bg-[var(--bg)] text-xs font-bold text-[var(--ink)] inline-flex items-center hover:border-[var(--a)]"
            >
              Hire Drivers in {cityName}
            </Link>
            <Link
              href={`/city-to-city?from=${encodeURIComponent(cityName)}`}
              className="h-10 px-4 rounded-2xl border border-[var(--line)] bg-[var(--bg)] text-xs font-bold text-[var(--ink)] inline-flex items-center hover:border-[var(--a)]"
            >
              Rides from {cityName}
            </Link>
            <Link
              href={`/shuttles?city=${encodeURIComponent(cityName)}`}
              className="h-10 px-4 rounded-2xl border border-[var(--line)] bg-[var(--bg)] text-xs font-bold text-[var(--ink)] inline-flex items-center hover:border-[var(--a)]"
            >
              Pick &amp; Drop in {cityName}
            </Link>
            <Link
              href={`/movers?city=${encodeURIComponent(cityName)}`}
              className="h-10 px-4 rounded-2xl border border-[var(--line)] bg-[var(--bg)] text-xs font-bold text-[var(--ink)] inline-flex items-center hover:border-[var(--a)]"
            >
              Movers in {cityName}
            </Link>
          </div>
        </section>

        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-heading font-extrabold text-lg sm:text-xl text-[var(--ink)]">
              Cars Available in {cityName} ({listings.length})
            </h2>
            <Link
              href={`/cars?city=${encodeURIComponent(cityName)}`}
              className="text-xs font-bold text-[var(--a)] hover:underline"
            >
              Open interactive filters →
            </Link>
          </div>

          {listings.length === 0 ? (
            <div className="rido-card p-8 text-center space-y-3">
              <Car className="w-9 h-9 text-[var(--a)] mx-auto" />
              <h3 className="font-heading font-extrabold text-lg text-[var(--ink)]">
                Expanding inventory in {cityName}
              </h3>
              <p className="text-xs sm:text-sm text-[var(--mut)] max-w-md mx-auto">
                Browse nationwide cars or register your vehicle showroom in {cityName} to appear first in local searches on {cfg.brandName}.
              </p>
              <div className="pt-2 flex justify-center gap-3">
                <Link
                  href="/cars"
                  className="inline-flex items-center gap-2 h-10 px-4 rounded-2xl bg-[var(--g)] text-white font-heading font-extrabold text-xs"
                >
                  <span>Browse All Cars</span>
                </Link>
                <Link
                  href="/register"
                  className="inline-flex items-center gap-2 h-10 px-4 rounded-2xl border border-[var(--line)] bg-[var(--bg)] text-[var(--ink)] font-heading font-bold text-xs"
                >
                  <span>Become a Partner in {cityName}</span>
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
                        alt={`${seo.displayVehicleName} for rent in ${cityName}`}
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

        <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rido-card p-5 space-y-3">
            <h2 className="font-heading font-extrabold text-sm text-[var(--ink)]">
              Popular Car Brands to Rent in {cityName}
            </h2>
            <div className="flex flex-wrap gap-2">
              {SEO_CAR_BRANDS.map((b) => (
                <Link
                  key={b.slug}
                  href={`/cars/brand/${b.slug}`}
                  className="px-3 py-1.5 rounded-xl text-xs font-bold border border-[var(--line)] bg-[var(--bg)] text-[var(--ink)] hover:border-[var(--a)] transition"
                >
                  {b.brand}
                </Link>
              ))}
            </div>
          </div>

          <div className="rido-card p-5 space-y-3">
            <h2 className="font-heading font-extrabold text-sm text-[var(--ink)]">
              Other Cities Served by {cfg.brandName}
            </h2>
            <div className="flex flex-wrap gap-2">
              {SEO_PRIMARY_CITIES.map((c) => {
                const cSlug = slugifySeoSegment(c);
                return (
                  <Link
                    key={c}
                    href={`/cars/city/${cSlug}`}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                      cSlug === slug
                        ? 'bg-[var(--g)] text-white border-[var(--a)]'
                        : 'bg-[var(--bg)] text-[var(--ink)] border-[var(--line)] hover:border-[var(--a)]'
                    }`}
                  >
                    {c}
                  </Link>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      <AppFooter />
      <MobileNavBar />
    </div>
  );
}

