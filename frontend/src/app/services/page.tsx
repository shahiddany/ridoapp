import React from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import { ArrowRight, ShieldCheck, Car, Sparkles, MapPin } from 'lucide-react';
import { AppHeader } from '@/components/AppHeader';
import { AppFooter } from '@/components/AppFooter';
import { MobileNavBar } from '@/components/MobileNavBar';
import {
  SEO_CAR_BRANDS,
  SEO_MOBILITY_SOLUTIONS,
  SEO_PRIMARY_CITIES,
  slugifySeoSegment,
} from '@/data/seoConfig';
import { getServerSeoConfig } from '@/lib/seoServer';

export const revalidate = 300;

export async function generateMetadata(): Promise<Metadata> {
  const cfg = await getServerSeoConfig();
  const baseUrl = cfg.siteUrl.replace(/\/+$/, '');
  const canonical = `${baseUrl}/services`;

  return {
    title:
      'Mobility Services — Wedding & Luxury Cars, Airport Pick & Drop, Drivers, Shuttles & Home/Office Shifting',
    description:
      'Explore all GoRido (Rido) direct transport services across Pakistan: rent a car (self-drive or with driver), wedding & luxury event cars, airport transfers, verified monthly drivers, daily office/school pick & drop vans, and home or office shifting companies.',
    keywords: [
      'GoRido services',
      'Rido services Pakistan',
      'wedding car rental Pakistan',
      'rent luxury cars',
      'airport pick and drop',
      'pick and drop service in Karachi',
      'home shifting service company',
      'office shifting service company',
      'hire monthly driver',
    ],
    alternates: { canonical },
    openGraph: {
      title: `Mobility Services & Rental Guides | ${cfg.brandName} (Rido)`,
      description:
        'Verified car rental, wedding & protocol cars, airport transfers, private drivers, commuter shuttles, and home/office movers — pay cash at pickup or via official GoRido confirmation.',
      url: canonical,
      siteName: cfg.brandName,
    },
  };
}

export default async function MobilityServicesIndexPage() {
  const cfg = await getServerSeoConfig();
  const baseUrl = cfg.siteUrl.replace(/\/+$/, '');

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: `${cfg.brandName} (Rido) Mobility Services & Rental Guides`,
    url: `${baseUrl}/services`,
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: SEO_MOBILITY_SOLUTIONS.length,
      itemListElement: SEO_MOBILITY_SOLUTIONS.map((s, idx) => ({
        '@type': 'ListItem',
        position: idx + 1,
        name: s.h1,
        url: `${baseUrl}/services/${s.slug}`,
      })),
    },
  };

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--ink)] font-sans flex flex-col">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <AppHeader />

      <main className="flex-1 max-w-[1200px] w-full mx-auto px-4 sm:px-8 py-8 pb-28 md:pb-16 space-y-8">
        <section className="rido-card p-6 sm:p-9 space-y-3">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--mint)] text-[var(--a)] text-xs font-extrabold">
            <Sparkles className="w-3.5 h-3.5" />
            <span>{cfg.brandName} (Rido) • Verified Mobility &amp; Rental Marketplace</span>
          </div>
          <h1 className="font-heading font-extrabold text-2xl sm:text-4xl tracking-tight text-[var(--ink)]">
            Every Way to Rent, Commute, Travel &amp; Shift Across Pakistan
          </h1>
          <p className="text-sm sm:text-base text-[var(--mut)] max-w-3xl leading-relaxed">
            Compare verified vehicle owners, rental showrooms, licensed chauffeurs, intercity operators, daily pick-and-drop vans, and home or office shifting companies directly on <strong>{cfg.brandName}</strong>.
          </p>
        </section>

        <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {SEO_MOBILITY_SOLUTIONS.map((sol) => (
            <Link
              key={sol.slug}
              href={`/services/${sol.slug}`}
              className="rido-card p-5 sm:p-6 flex flex-col justify-between gap-4 hover:border-[var(--a)] transition group"
            >
              <div className="space-y-2">
                <span className="inline-block px-2.5 py-1 rounded-full bg-[var(--mint)] text-[var(--a)] text-[11px] font-extrabold">
                  {sol.heroBadge}
                </span>
                <h2 className="font-heading font-extrabold text-lg sm:text-xl text-[var(--ink)] group-hover:text-[var(--a)] transition">
                  {sol.h1}
                </h2>
                <p className="text-xs sm:text-sm text-[var(--mut)] leading-relaxed">
                  {sol.intro}
                </p>
              </div>
              <div className="pt-3 border-t border-[var(--line)] flex items-center justify-between text-xs font-extrabold text-[var(--a)]">
                <span>{sol.primaryCtaLabel}</span>
                <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
              </div>
            </Link>
          ))}
        </section>

        <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rido-card p-5 space-y-3">
            <h2 className="font-heading font-extrabold text-sm text-[var(--ink)] flex items-center gap-1.5">
              <Car className="w-4 h-4 text-[var(--a)]" />
              <span>Rent Cars by Brand</span>
            </h2>
            <div className="flex flex-wrap gap-2">
              {SEO_CAR_BRANDS.map((b) => (
                <Link
                  key={b.slug}
                  href={`/cars/brand/${b.slug}`}
                  className="px-3 py-1.5 rounded-xl text-xs font-bold border border-[var(--line)] bg-[var(--bg)] text-[var(--ink)] hover:border-[var(--a)] transition"
                >
                  Rent {b.brand}
                </Link>
              ))}
            </div>
          </div>

          <div className="rido-card p-5 space-y-3">
            <h2 className="font-heading font-extrabold text-sm text-[var(--ink)] flex items-center gap-1.5">
              <MapPin className="w-4 h-4 text-[var(--a)]" />
              <span>Explore Mobility Hubs by City</span>
            </h2>
            <div className="flex flex-wrap gap-2">
              {SEO_PRIMARY_CITIES.map((city) => (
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
        </section>
      </main>

      <AppFooter />
      <MobileNavBar />
    </div>
  );
}

