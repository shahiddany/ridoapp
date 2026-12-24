import React from 'react';
import type { Metadata } from 'next';
import { getServerSeoConfig } from '@/lib/seoServer';

export async function generateMetadata(): Promise<Metadata> {
  const cfg = await getServerSeoConfig();
  const canonical = `${cfg.siteUrl.replace(/\/+$/, '')}/city-to-city`;
  return {
    title: 'City-to-City Rides — Shared Seats & Private Intercity Cars',
    description:
      'Book comfortable city-to-city rides, shared carpool seats, or full private cars between Karachi, Lahore, Islamabad, Rawalpindi, Multan, Faisalabad, Peshawar & Murree on GoRido.',
    keywords: [
      'city to city rides',
      'intercity car booking Pakistan',
      'Lahore to Islamabad car ride',
      'Karachi to Hyderabad ride',
      'shared ride Pakistan',
      'GoRido city to city',
    ],
    alternates: { canonical },
    openGraph: {
      title: `City-to-City Rides — Shared Seats & Full Cars | ${cfg.brandName}`,
      description: 'Travel city-to-city comfortably by booking shared seats or private cars directly with operators on GoRido.',
      url: canonical,
      siteName: cfg.brandName,
    },
  };
}

export default function CityToCityDirectoryLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}

