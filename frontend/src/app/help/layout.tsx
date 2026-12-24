import React from 'react';
import type { Metadata } from 'next';
import { getNeonSqlClient } from '@/lib/db';
import {
  DEFAULT_HELP_CENTER_CONFIG,
  normalizeHelpCenterConfig,
} from '@/data/helpCenterConfig';
import { getServerSeoConfig } from '@/lib/seoServer';

async function loadHelpCenterFaqs() {
  if (!process.env.DATABASE_URL) return DEFAULT_HELP_CENTER_CONFIG;
  try {
    const sql = getNeonSqlClient();
    const rows = await sql`
      SELECT value FROM system_settings WHERE key = 'help_center_config' LIMIT 1;
    `;
    return normalizeHelpCenterConfig(rows[0]?.value ?? null);
  } catch {
    return DEFAULT_HELP_CENTER_CONFIG;
  }
}

export async function generateMetadata(): Promise<Metadata> {
  const cfg = await getServerSeoConfig();
  const canonical = `${cfg.siteUrl.replace(/\/+$/, '')}/help`;
  return {
    title: 'Help Centre & FAQs — How to Rent Cars, Book Drivers, Shuttles & Movers',
    description:
      'Official GoRido (Rido) Help Centre & FAQs: learn how verified car rental, pickup cash & official GoRido advance safety, self-drive document verification, chauffeur hiring, daily pick & drop shuttles, home shifting & partner subscriptions work.',
    keywords: [
      'GoRido help',
      'Rido customer support',
      'how to rent a car in Pakistan',
      'self drive car rental documents Pakistan',
      'GoRido FAQs',
    ],
    alternates: { canonical },
    openGraph: {
      title: `Help Centre & FAQs | ${cfg.brandName} (Rido)`,
      description: 'Answers for car renters, vehicle owners, drivers, shuttle operators, and movers on GoRido.',
      url: canonical,
      siteName: cfg.brandName,
    },
  };
}

export default async function HelpLayout({ children }: { children: React.ReactNode }) {
  const cfg = await getServerSeoConfig();
  const helpCfg = await loadHelpCenterFaqs();
  const baseUrl = cfg.siteUrl.replace(/\/+$/, '');

  const faqJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    url: `${baseUrl}/help`,
    mainEntity: helpCfg.faqs.slice(0, 15).map((f) => ({
      '@type': 'Question',
      name: f.q,
      acceptedAnswer: {
        '@type': 'Answer',
        text: f.a,
      },
    })),
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
      />
      {children}
    </>
  );
}

