import React from 'react';
import { getNeonSqlClient } from '@/lib/db';
import { isValidUuid } from '@/lib/apiSecurity';

export default async function MoverDetailLayout({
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
        SELECT m.*, u.phone as owner_phone
        FROM mover_listings m
        LEFT JOIN users u ON u.id = m.provider_id
        WHERE m.id = ${id}::uuid AND COALESCE(m.is_paused, false) = false
        LIMIT 1;
      `;
      if (rows[0]) {
        seedJson = JSON.stringify({ kind: 'mover', id: String(rows[0].id), payload: rows[0] }).replace(/</g, '\\u003c');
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
