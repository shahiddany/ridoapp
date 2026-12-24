import React from 'react';
import type { Metadata } from 'next';
import { getServerSeoConfig } from '@/lib/seoServer';

export async function generateMetadata(): Promise<Metadata> {
  const cfg = await getServerSeoConfig();
  const canonical = `${cfg.siteUrl.replace(/\/+$/, '')}/subscription`;
  return {
    title: 'Partner Plans & Pricing — List Your Rental Cars, Drivers, Shuttles & Moving Trucks',
    description:
      'Grow your rent-a-car showroom, chauffeur profile, intercity ride route, daily pick-and-drop van, or home shifting business on GoRido (Rido). Keep 100% of your customer earnings with zero commission.',
    keywords: [
      'list my car for rent Pakistan',
      'car rental business showroom Pakistan',
      'register pick and drop van',
      'register moving truck company',
      'GoRido partner plans',
      'Rido subscription',
    ],
    alternates: { canonical },
    openGraph: {
      title: `Partner Plans & Zero-Commission Subscriptions | ${cfg.brandName}`,
      description: 'Flat partner packages with Digital Showroom link, Featured boosts & 0% booking commission on GoRido.',
      url: canonical,
      siteName: cfg.brandName,
    },
  };
}

export default function SubscriptionLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
