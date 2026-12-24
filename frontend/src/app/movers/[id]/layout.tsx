import React from 'react';
import { getNeonSqlClient } from '@/lib/db';
import { isValidUuid } from '@/lib/apiSecurity';
import { SsrInstantSeedProvider, SsrSeedPayload } from '@/lib/ssrInstantSeedContext';

export default async function MoverDetailLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ id: string }> | { id: string };
}) {
  let seed: SsrSeedPayload | null = null;
  let preloadImg: string | null = null;
  try {
    const resolved = await Promise.resolve(params);
    const id = String(resolved?.id || '');
    if (isValidUuid(id)) {
      const sql = getNeonSqlClient();
      const rows = await sql`
        SELECT m.*, u.phone as owner_phone
        FROM mover_listings m
        LEFT JOIN users u ON u.id = m.provider_id
        WHERE m.id = ${id}::uuid AND COALESCE(m.is_paused, false) = false
        LIMIT 1;
      `;
      if (rows[0]) {
        seed = { kind: 'mover', id: String(rows[0].id), payload: rows[0] };
        if (Array.isArray(rows[0].image_gallery) && rows[0].image_gallery[0]) preloadImg = String(rows[0].image_gallery[0]);
      }
    }
  } catch {}

  return (
    <SsrInstantSeedProvider seed={seed}>
      {preloadImg && <link rel="preload" as="image" href={preloadImg} fetchPriority="high" />}
      {children}
    </SsrInstantSeedProvider>
  );
}
