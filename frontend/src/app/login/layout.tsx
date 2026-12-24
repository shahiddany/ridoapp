import React from 'react';
import type { Metadata } from 'next';
import { getServerSeoConfig } from '@/lib/seoServer';

export async function generateMetadata(): Promise<Metadata> {
  const cfg = await getServerSeoConfig();
  const canonical = `${cfg.siteUrl.replace(/\/+$/, '')}/login`;
  return {
    title: 'Sign In to GoRido (Rido) — Customer & Partner Portal',
    description:
      'Sign in to your GoRido (Rido) account to manage car rental bookings, chat directly with vehicle hosts, track trips, or operate your partner showroom.',
    alternates: { canonical },
  };
}

export default function LoginLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}

