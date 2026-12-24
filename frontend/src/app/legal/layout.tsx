import React from 'react';
import type { Metadata } from 'next';
import { getServerSeoConfig } from '@/lib/seoServer';

export async function generateMetadata(): Promise<Metadata> {
  const cfg = await getServerSeoConfig();
  const canonical = `${cfg.siteUrl.replace(/\/+$/, '')}/legal`;
  return {
    title: 'Terms of Use, Privacy Policy, Listing Rules & Safety Guidelines',
    description:
      'Read GoRido (Rido) official Terms of Use, Privacy Policy, Partner Listing Policy, and Direct Marketplace Safety Guidelines for customers and vehicle hosts.',
    alternates: { canonical },
    openGraph: {
      title: `Terms, Privacy & Safety Policies | ${cfg.brandName}`,
      description: 'Transparent terms, privacy protection, and safety guidelines on GoRido.',
      url: canonical,
      siteName: cfg.brandName,
    },
  };
}

export default function LegalLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}

