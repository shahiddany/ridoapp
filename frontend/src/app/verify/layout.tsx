import React from 'react';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Identity & Document Verification',
  robots: {
    index: false,
    follow: false,
    nocache: true,
    googleBot: {
      index: false,
      follow: false,
    },
  },
};

export default function PrivateRouteLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}