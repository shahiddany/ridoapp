import React from 'react';
import type { Metadata } from 'next';
import { getServerSeoConfig } from '@/lib/seoServer';

export async function generateMetadata(): Promise<Metadata> {
  const cfg = await getServerSeoConfig();
  const canonical = `${cfg.siteUrl.replace(/\/+$/, '')}/cars`;
  return {
    title: 'Rent a Car — Self-Drive & With Driver Directly from Owners',
    description:
      'Rent verified sedans, SUVs, hatchbacks, luxury cars & HiAce vans from car owners and rental showrooms on GoRido across Karachi, Lahore, Islamabad & worldwide. Pay cash at pickup or via official GoRido confirmation.',
    keywords: [
      'rent a car',
      'rent a car Pakistan',
      'rent a car Karachi',
      'rent a car Lahore',
      'rent a car Islamabad',
      'rent a car without driver',
      'self drive car rental',
      'GoRido cars',
    ],
    alternates: { canonical },
    openGraph: {
      title: `Rent a Car — Self-Drive & With Driver | ${cfg.brandName}`,
      description:
        'Browse live cars with real photos, daily/weekly/monthly rates, and direct owner contact on GoRido.',
      url: canonical,
      siteName: cfg.brandName,
    },
  };
}

export default function CarsDirectoryLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}

