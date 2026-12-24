import { NextResponse } from 'next/server';
import { getServerSeoConfig } from '@/lib/seoServer';

export const dynamic = 'force-dynamic';

export async function GET() {
  const cfg = await getServerSeoConfig();
  return new NextResponse(cfg.indexNowKey, {
    status: 200,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
}

