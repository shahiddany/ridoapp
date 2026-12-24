import React from 'react';
import type { Metadata } from 'next';
import { getServerSeoConfig } from '@/lib/seoServer';

export async function generateMetadata(): Promise<Metadata> {
  const cfg = await getServerSeoConfig();
  const canonical = `${cfg.siteUrl.replace(/\/+$/, '')}/drivers`;
  return {
    title: 'Hire a Verified Private Driver — Daily, Outstation & Monthly Chauffeurs',
    description:
      'Hire experienced, licensed private drivers and chauffeurs for 12-hour city duty, outstation trips, or monthly family & corporate contracts directly on GoRido.',
    keywords: [
      'hire a driver',
      'hire driver Karachi',
      'hire driver Lahore',
      'hire driver Islamabad',
      'monthly driver',
      'private chauffeur Pakistan',
      'GoRido drivers',
    ],
    alternates: { canonical },
    openGraph: {
      title: `Hire a Verified Private Driver | ${cfg.brandName}`,
      description: 'Connect directly with verified drivers for daily, outstation, and monthly duty on GoRido.',
      url: canonical,
      siteName: cfg.brandName,
    },
  };
}

export default function DriversDirectoryLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}

