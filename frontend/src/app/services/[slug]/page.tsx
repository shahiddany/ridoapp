import React from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import {
  ArrowRight,
  CheckCircle2,
  MapPin,
  ShieldCheck,
  HelpCircle,
} from 'lucide-react';
import { AppHeader } from '@/components/AppHeader';
import { AppFooter } from '@/components/AppFooter';
import { MobileNavBar } from '@/components/MobileNavBar';
import { getNeonSqlClient } from '@/lib/db';
import {
  MobilitySolutionGuide,
  SEO_CAR_BRANDS,
  SEO_MOBILITY_SOLUTIONS,
  SEO_PRIMARY_CITIES,
  extractVehicleSeoAttributes,
  slugifySeoSegment,
} from '@/data/seoConfig';
import { getServerSeoConfig } from '@/lib/seoServer';

export const revalidate = 300;

function findSolution(rawSlug: string): MobilitySolutionGuide | null {
  const clean = slugifySeoSegment(rawSlug);
  return SEO_MOBILITY_SOLUTIONS.find((s) => s.slug === clean) || null;
}

async function fetchLiveItemsForSolution(sol: MobilitySolutionGuide) {
  if (!process.env.DATABASE_URL) return [];
  const sql = getNeonSqlClient();

  try {
    if (sol.vertical === 'SHUTTLES') {
      const rows = await sql`
        SELECT s.id, s.route_name, s.start_point, s.end_point, s.city, s.monthly_fee_pkr, s.vehicle_type, s.image_gallery,
          COALESCE(s.operator_name, u.business_name, u.full_name, 'Verified Operator') AS host
        FROM shuttle_routes s
        LEFT JOIN users u ON u.id = s.provider_id
        WHERE COALESCE(s.is_active, true) = true AND COALESCE(s.is_paused, false) = false
        ORDER BY COALESCE(s.is_top_trusted, false) DESC, COALESCE(s.is_featured, false) DESC, s.created_at DESC
        LIMIT 12;
      `;
      return rows.map((r: any) => ({
        id: r.id,
        href: `/shuttles/${r.id}`,
        title: String(r.route_name || `${r.start_point || ''} → ${r.end_point || ''}`).trim(),
        city: String(r.city || 'Pakistan'),
        badge: String(r.vehicle_type || 'AC Shuttle'),
        host: String(r.host),
        priceLabel: r.monthly_fee_pkr
          ? `Rs ${Number(r.monthly_fee_pkr).toLocaleString('en-PK')} / mo`
          : 'Direct Monthly Fee',
        image:
          Array.isArray(r.image_gallery) && r.image_gallery[0]
            ? String(r.image_gallery[0])
            : '/vehicles/van-white-3q.webp',
      }));
    }

    if (sol.vertical === 'MOVERS') {
      const rows = await sql`
        SELECT m.id, m.company_name, m.truck_size, m.city, m.base_rate_pkr, m.image_gallery
        FROM mover_listings m
        WHERE COALESCE(m.is_paused, false) = false AND COALESCE(m.moderation_status, 'APPROVED') = 'APPROVED'
        ORDER BY COALESCE(m.is_top_trusted, false) DESC, COALESCE(m.is_featured, false) DESC, m.created_at DESC
        LIMIT 12;
      `;
      return rows.map((r: any) => ({
        id: r.id,
        href: `/movers/${r.id}`,
        title: String(r.company_name || 'Verified Shifting Company'),
        city: String(r.city || 'Pakistan'),
        badge: String(r.truck_size || 'Moving Truck + Labour'),
        host: String(r.company_name || 'Verified Mover'),
        priceLabel: r.base_rate_pkr
          ? `From Rs ${Number(r.base_rate_pkr).toLocaleString('en-PK')}`
          : 'Direct Shifting Quote',
        image:
          Array.isArray(r.image_gallery) && r.image_gallery[0]
            ? String(r.image_gallery[0])
            : '/vehicles/truck-mover-3q.webp',
      }));
    }

    if (sol.vertical === 'DRIVERS') {
      const rows = await sql`
        SELECT
          c.id, c.city, c.experience_years, c.daily_12h_rate_pkr, c.monthly_rate_pkr, c.image_gallery,
          u.full_name,
          COALESCE(u.showroom_token, 'sp-' || SUBSTRING(MD5('rido_showroom_v1_' || u.id::text) FROM 1 FOR 12)) AS slug
        FROM chauffeur_profiles c
        INNER JOIN users u ON u.id = c.user_id
        WHERE COALESCE(c.is_paused, false) = false
          AND COALESCE(c.moderation_status, 'APPROVED') = 'APPROVED'
          AND COALESCE(u.is_blocked, false) = false
          AND u.deleted_at IS NULL
        ORDER BY COALESCE(c.is_top_trusted, false) DESC, COALESCE(c.is_featured, false) DESC, c.created_at DESC
        LIMIT 12;
      `;
      return rows.map((r: any) => ({
        id: r.id,
        href: `/driver/${r.slug}`,
        title: String(r.full_name || 'Verified Private Chauffeur'),
        city: String(r.city || 'Pakistan'),
        badge: `${Number(r.experience_years || 3)}+ Yrs Experience`,
        host: 'Verified Licence & ID',
        priceLabel: r.daily_12h_rate_pkr
          ? `Rs ${Number(r.daily_12h_rate_pkr).toLocaleString('en-PK')} / day`
          : 'Direct Rate',
        image:
          Array.isArray(r.image_gallery) && r.image_gallery[0]
            ? String(r.image_gallery[0])
            : '/vehicles/sedan-red-3q.webp',
      }));
    }

    if (sol.vertical === 'CITY_TO_CITY') {
      const rows = await sql`
        SELECT t.id, t.from_city, t.to_city, t.vehicle_model, t.price_per_seat_pkr, t.full_car_price_pkr, t.image_gallery,
          COALESCE(t.operator_name, u.business_name, u.full_name, 'Verified Operator') AS host
        FROM intercity_trips t
        LEFT JOIN users u ON u.id = t.provider_id
        WHERE COALESCE(t.is_paused, false) = false AND COALESCE(t.moderation_status, 'APPROVED') = 'APPROVED'
        ORDER BY COALESCE(t.is_top_trusted, false) DESC, COALESCE(t.is_featured, false) DESC, t.created_at DESC
        LIMIT 12;
      `;
      return rows.map((r: any) => ({
        id: r.id,
        href: `/city-to-city/${r.id}`,
        title: `${r.from_city || 'Origin'} → ${r.to_city || 'Destination'}`,
        city: String(r.from_city || 'Pakistan'),
        badge: String(r.vehicle_model || 'AC Intercity Car'),
        host: String(r.host),
        priceLabel: r.price_per_seat_pkr
          ? `Rs ${Number(r.price_per_seat_pkr).toLocaleString('en-PK')} / seat`
          : r.full_car_price_pkr
          ? `Rs ${Number(r.full_car_price_pkr).toLocaleString('en-PK')} full car`
          : 'Direct Fare',
        image:
          Array.isArray(r.image_gallery) && r.image_gallery[0]
            ? String(r.image_gallery[0])
            : '/vehicles/suv-silver-3q.webp',
      }));
    }

    // Default: CARS vertical
    const rows = await sql`
      SELECT
        v.id, v.title, v.brand, v.model, v.model_year, v.category, v.city,
        v.daily_rate_pkr, v.with_driver, v.service_scope, v.image_gallery,
        COALESCE(u.business_name, u.full_name, 'Verified Partner') AS partner_name
      FROM vehicle_listings v
      LEFT JOIN users u ON u.id = v.owner_id
      WHERE COALESCE(v.is_paused, false) = false
        AND COALESCE(v.moderation_status, 'APPROVED') = 'APPROVED'
        AND COALESCE(u.is_blocked, false) = false
        AND COALESCE(u.is_deactivated, false) = false
      ORDER BY COALESCE(v.is_top_trusted, false) DESC, COALESCE(v.is_featured, false) DESC, v.created_at DESC
      LIMIT 18;
    `;
    return rows.map((r: any) => {
      const seo = extractVehicleSeoAttributes(r);
      return {
        id: r.id,
        href: `/listing/${r.id}`,
        title: seo.displayVehicleName,
        city: seo.city,
        badge: seo.driverLabel,
        host: String(r.partner_name),
        priceLabel:
          seo.rateNum > 0
            ? `Rs ${seo.rateNum.toLocaleString('en-PK')} / day`
            : 'Direct Rate',
        image:
          Array.isArray(r.image_gallery) && r.image_gallery[0]
            ? String(r.image_gallery[0])
            : '/vehicles/sedan-red-3q.webp',
      };
    });
  } catch {
    return [];
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }> | { slug: string };
}): Promise<Metadata> {
  const cfg = await getServerSeoConfig();
  const baseUrl = cfg.siteUrl.replace(/\/+$/, '');
  const resolved = await Promise.resolve(params);
  const sol = findSolution(resolved?.slug || '');
  if (!sol) {
    return { title: 'Service Not Found | GoRido', robots: { index: false, follow: true } };
  }

  const canonical = `${baseUrl}/services/${sol.slug}`;
  return {
    title: sol.seoTitle,
    description: sol.metaDescription,
    keywords: sol.keywords,
    alternates: { canonical },
    openGraph: {
      title: sol.seoTitle,
      description: sol.metaDescription,
      url: canonical,
      siteName: cfg.brandName,
    },
  };
}

export default async function MobilitySolutionDetailPage({
  params,
}: {
  params: Promise<{ slug: string }> | { slug: string };
}) {
  const cfg = await getServerSeoConfig();
  const baseUrl = cfg.siteUrl.replace(/\/+$/, '');
  const resolved = await Promise.resolve(params);
  const sol = findSolution(resolved?.slug || '');
  if (!sol) {
    notFound();
  }

  const items = await fetchLiveItemsForSolution(sol);
  const canonical = `${baseUrl}/services/${sol.slug}`;

  const schemaGraph = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Service',
        '@id': `${canonical}#service`,
        name: sol.h1,
        description: sol.metaDescription,
        url: canonical,
        provider: {
          '@type': 'Organization',
          name: cfg.brandName,
          alternateName: cfg.alternateBrandNames,
          url: baseUrl,
        },
        areaServed: SEO_PRIMARY_CITIES.slice(0, 12).map((c) => ({
          '@type': 'City',
          name: c,
        })),
      },
      {
        '@type': 'FAQPage',
        '@id': `${canonical}#faq`,
        mainEntity: sol.faqs.map((f) => ({
          '@type': 'Question',
          name: f.q,
          acceptedAnswer: {
            '@type': 'Answer',
            text: f.a,
          },
        })),
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: cfg.brandName, item: `${baseUrl}/` },
          { '@type': 'ListItem', position: 2, name: 'Services', item: `${baseUrl}/services` },
          { '@type': 'ListItem', position: 3, name: sol.shortLabel, item: canonical },
        ],
      },
    ],
  };

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--ink)] font-sans flex flex-col">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(schemaGraph) }}
      />
      <AppHeader />

      <main className="flex-1 max-w-[1200px] w-full mx-auto px-4 sm:px-8 py-8 pb-28 md:pb-16 space-y-8">
        {/* Hero */}
        <section className="rido-card p-6 sm:p-9 space-y-4">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--mint)] text-[var(--a)] text-xs font-extrabold">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>{sol.heroBadge}</span>
          </div>
          <h1 className="font-heading font-extrabold text-2xl sm:text-4xl tracking-tight text-[var(--ink)]">
            {sol.h1}
          </h1>
          <p className="text-sm sm:text-base text-[var(--mut)] max-w-3xl leading-relaxed">
            {sol.intro}
          </p>

          <ul className="space-y-2 pt-1">
            {sol.highlights.map((pt, i) => (
              <li key={i} className="flex items-start gap-2 text-xs sm:text-sm text-[var(--ink)]">
                <CheckCircle2 className="w-4 h-4 text-[var(--a)] shrink-0 mt-0.5" />
                <span>{pt}</span>
              </li>
            ))}
          </ul>

          <div className="pt-2 flex flex-wrap gap-3">
            <Link
              href={sol.primaryCtaHref}
              className="h-11 px-5 rounded-2xl bg-[var(--a)] text-white font-heading font-extrabold text-xs sm:text-sm inline-flex items-center gap-2"
            >
              <span>{sol.primaryCtaLabel}</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/register"
              className="h-11 px-5 rounded-2xl border border-[var(--line)] bg-[var(--bg)] text-[var(--ink)] font-heading font-bold text-xs sm:text-sm inline-flex items-center hover:border-[var(--a)]"
            >
              Offer This Service on {cfg.brandName}
            </Link>
          </div>
        </section>

        {/* Live Verified Inventory */}
        {items.length > 0 && (
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-heading font-extrabold text-lg sm:text-xl text-[var(--ink)]">
                Live Verified Listings on {cfg.brandName}
              </h2>
              <Link
                href={sol.primaryCtaHref}
                className="text-xs font-bold text-[var(--a)] hover:underline"
              >
                View full directory →
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {items.map((item) => (
                <Link
                  key={item.id}
                  href={item.href}
                  className="rido-card overflow-hidden flex flex-col hover:border-[var(--a)] transition group"
                >
                  <div className="aspect-[16/10] w-full bg-[var(--bg)] overflow-hidden">
                    <img
                      src={item.image}
                      alt={`${item.title} in ${item.city} on ${cfg.brandName}`}
                      loading="lazy"
                      className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                    />
                  </div>
                  <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-[var(--mut)]">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3 h-3 text-[var(--a)]" />
                          {item.city}
                        </span>
                        <span>{item.badge}</span>
                      </div>
                      <h3 className="font-heading font-extrabold text-base text-[var(--ink)] line-clamp-1">
                        {item.title}
                      </h3>
                      <p className="text-xs text-[var(--mut)] line-clamp-1">{item.host}</p>
                    </div>
                    <div className="pt-2 border-t border-[var(--line)] flex items-center justify-between">
                      <span className="font-heading font-extrabold text-sm text-[var(--a)]">
                        {item.priceLabel}
                      </span>
                      <span className="text-xs font-bold text-[var(--ink)] group-hover:text-[var(--a)]">
                        View &amp; Book →
                      </span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* Helpful Answers & FAQ Schema Section */}
        <section className="rido-card p-6 sm:p-8 space-y-4">
          <h2 className="font-heading font-extrabold text-lg sm:text-xl text-[var(--ink)] flex items-center gap-2">
            <HelpCircle className="w-5 h-5 text-[var(--a)]" />
            <span>Frequently Asked Questions</span>
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {sol.faqs.map((faq, idx) => (
              <div
                key={idx}
                className="p-4 rounded-2xl bg-[var(--bg)] border border-[var(--line)] space-y-1.5"
              >
                <h3 className="font-heading font-bold text-sm text-[var(--ink)]">{faq.q}</h3>
                <p className="text-xs text-[var(--mut)] leading-relaxed">{faq.a}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Cross-Link Matrix: Other Solutions, Cities & Car Brands */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="rido-card p-5 space-y-3">
            <h2 className="font-heading font-extrabold text-sm text-[var(--ink)]">
              More {cfg.brandName} Services
            </h2>
            <div className="flex flex-wrap gap-2">
              {SEO_MOBILITY_SOLUTIONS.map((s) => (
                <Link
                  key={s.slug}
                  href={`/services/${s.slug}`}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                    s.slug === sol.slug
                      ? 'bg-[var(--a)] text-white border-[var(--a)]'
                      : 'bg-[var(--bg)] text-[var(--ink)] border-[var(--line)] hover:border-[var(--a)]'
                  }`}
                >
                  {s.shortLabel}
                </Link>
              ))}
            </div>
          </div>

          <div className="rido-card p-5 space-y-3">
            <h2 className="font-heading font-extrabold text-sm text-[var(--ink)]">
              Major Cities Served
            </h2>
            <div className="flex flex-wrap gap-2">
              {SEO_PRIMARY_CITIES.slice(0, 14).map((city) => (
                <Link
                  key={city}
                  href={`/cars/city/${slugifySeoSegment(city)}`}
                  className="px-3 py-1.5 rounded-xl text-xs font-bold border border-[var(--line)] bg-[var(--bg)] text-[var(--ink)] hover:border-[var(--a)] transition"
                >
                  {city}
                </Link>
              ))}
            </div>
          </div>

          <div className="rido-card p-5 space-y-3">
            <h2 className="font-heading font-extrabold text-sm text-[var(--ink)]">
              Popular Car Brands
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
        </section>
      </main>

      <AppFooter />
      <MobileNavBar />
    </div>
  );
}
