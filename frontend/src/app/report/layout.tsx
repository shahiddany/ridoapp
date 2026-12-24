import React from 'react';
import type { Metadata } from 'next';
import { getServerSeoConfig } from '@/lib/seoServer';

export async function generateMetadata(): Promise<Metadata> {
  const cfg = await getServerSeoConfig();
  const canonical = `${cfg.siteUrl.replace(/\/+$/, '')}/report`;
  return {
    title: 'Contact Support & Submit a Ticket',
    description:
      'Need help with your GoRido (Rido) account, subscription, or booking? Submit a direct support ticket to our team.',
    alternates: { canonical },
  };
}

export default function ReportSupportLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}

