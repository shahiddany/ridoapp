import React from 'react';
import type { Metadata } from 'next';
import { getServerSeoConfig } from '@/lib/seoServer';

export async function generateMetadata(): Promise<Metadata> {
  const cfg = await getServerSeoConfig();
  const canonical = `${cfg.siteUrl.replace(/\/+$/, '')}/shuttles`;
  return {
    title: 'Daily Pick & Drop Vans — Office, University & School Shuttle Service',
    description:
      'Find reliable monthly pick and drop vans, AC Coasters, and HiAce shuttles matching your exact home and office/university route across Karachi, Lahore, Islamabad & Rawalpindi on GoRido.',
    keywords: [
      'pick and drop service',
      'office pick and drop Karachi',
      'office pick and drop Lahore',
      'university shuttle van',
      'school van service',
      'monthly pick and drop',
      'GoRido shuttles',
    ],
    alternates: { canonical },
    openGraph: {
      title: `Daily Pick & Drop Shuttle Service | ${cfg.brandName}`,
      description: 'Search daily office, university, and school pick & drop vans by pickup and drop area on GoRido.',
      url: canonical,
      siteName: cfg.brandName,
    },
  };
}

export default function ShuttlesDirectoryLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}

