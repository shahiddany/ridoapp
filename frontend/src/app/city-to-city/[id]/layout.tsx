import React from 'react';
import { getNeonSqlClient } from '@/lib/db';
import { isValidUuid } from '@/lib/apiSecurity';
import { SsrInstantSeedProvider, SsrSeedPayload } from '@/lib/ssrInstantSeedContext';

export default async function IntercityDetailLayout({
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
        SELECT t.*, COALESCE(t.operator_name, u.business_name, u.full_name) as provider_name, COALESCE(t.phone, u.phone) as provider_phone
        FROM intercity_trips t
        LEFT JOIN users u ON u.id = t.provider_id
        WHERE t.id = ${id}::uuid AND COALESCE(t.is_paused, false) = false
        LIMIT 1;
      `;
      if (rows[0]) {
        seed = { kind: 'intercity', id: String(rows[0].id), payload: rows[0] };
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
