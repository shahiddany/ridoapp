import React from 'react';
import type { Metadata } from 'next';
import { getServerSeoConfig } from '@/lib/seoServer';

export async function generateMetadata(): Promise<Metadata> {
  const cfg = await getServerSeoConfig();
  const canonical = `${cfg.siteUrl.replace(/\/+$/, '')}/movers`;
  return {
    title: 'Home & Office Movers — Shifting Trucks, Shehzore, Mazda & Labour',
    description:
      'Book Suzuki pickups, Hyundai Shehzore, Mazda trucks, and trained loading helpers for home shifting and commercial cargo transport directly from operators on GoRido.',
    keywords: [
      'home shifting service',
      'packers and movers Karachi',
      'packers and movers Lahore',
      'packers and movers Islamabad',
      'Shehzore for rent',
      'Mazda truck for shifting',
      'GoRido movers',
    ],
    alternates: { canonical },
    openGraph: {
      title: `Home & Office Movers — Trucks & Shifting Labour | ${cfg.brandName}`,
      description: 'Book verified moving trucks and loading helpers on GoRido — pay cash at pickup or via official GoRido confirmation.',
      url: canonical,
      siteName: cfg.brandName,
    },
  };
}

export default function MoversDirectoryLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}

