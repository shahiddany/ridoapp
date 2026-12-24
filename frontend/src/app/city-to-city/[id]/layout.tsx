import React from 'react';
import { getNeonSqlClient } from '@/lib/db';
import { isValidUuid } from '@/lib/apiSecurity';

export default async function IntercityDetailLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ id: string }> | { id: string };
}) {
  let seedJson: string | null = null;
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
        seedJson = JSON.stringify({ kind: 'intercity', id: String(rows[0].id), payload: rows[0] }).replace(/</g, '\\u003c');
        if (Array.isArray(rows[0].image_gallery) && rows[0].image_gallery[0]) preloadImg = String(rows[0].image_gallery[0]);
      }
    }
  } catch {}

  return (
    <>
      {preloadImg && <link rel="preload" as="image" href={preloadImg} fetchPriority="high" />}
      {seedJson && (
        <script
          id="gorido-ssr-instant-seed"
          dangerouslySetInnerHTML={{ __html: `window.__GORIDO_SSR_SEED__=${seedJson};` }}
        />
      )}
      {children}
    </>
  );
}
