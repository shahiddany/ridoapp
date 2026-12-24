import React from 'react';
import { getNeonSqlClient } from '@/lib/db';
import { isValidUuid } from '@/lib/apiSecurity';
import { SsrInstantSeedProvider, SsrSeedPayload } from '@/lib/ssrInstantSeedContext';

export default async function ShuttleDetailLayout({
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
        SELECT s.*, COALESCE(s.operator_name, u.business_name, u.full_name, 'GoRido Shuttle') as operator, COALESCE(s.phone, u.phone) as operator_phone
        FROM shuttle_routes s
        LEFT JOIN users u ON u.id = s.provider_id
        WHERE s.id = ${id}::uuid AND s.is_active = true
        LIMIT 1;
      `;
      if (rows[0]) {
        seed = { kind: 'shuttle', id: String(rows[0].id), payload: rows[0] };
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
