import React from 'react';
import type { Metadata } from 'next';
import { getServerSeoConfig } from '@/lib/seoServer';

export async function generateMetadata(): Promise<Metadata> {
  const cfg = await getServerSeoConfig();
  const canonical = `${cfg.siteUrl.replace(/\/+$/, '')}/cars`;
  return {
    title: 'Rent a Car — Self-Drive & With Driver Directly from Owners',
    description:
      'Browse self-drive, chauffeur-driven, wedding, luxury & airport transfer cars directly from verified owners on GoRido (Rido).',
    alternates: { canonical },
  };
}

export default function RentAliasLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}

