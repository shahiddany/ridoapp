import React from 'react';
import type { Metadata } from 'next';
import { getServerSeoConfig } from '@/lib/seoServer';

export async function generateMetadata(): Promise<Metadata> {
  const cfg = await getServerSeoConfig();
  const canonical = `${cfg.siteUrl.replace(/\/+$/, '')}/register`;
  return {
    title: 'Create Account or Become a Partner — List Cars, Drive, Run Shuttles or Movers',
    description:
      'Join GoRido (Rido) for free as a customer to book cars, drivers, rides & movers, or register as a car rental partner, private driver, city-to-city operator, pick & drop van, or shifting company.',
    keywords: [
      'GoRido register',
      'Rido sign up',
      'list car for rent in Pakistan',
      'driver job registration Pakistan',
      'earn with GoRido',
    ],
    alternates: { canonical },
    openGraph: {
      title: `Join ${cfg.brandName} (Rido) — Customer & Partner Registration`,
      description: 'Book mobility services directly or list your vehicles and keep 100% of your earnings.',
      url: canonical,
      siteName: cfg.brandName,
    },
  };
}

export default function RegisterLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}

