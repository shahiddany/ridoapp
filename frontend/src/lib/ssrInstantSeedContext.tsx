'use client';

import React, { createContext, useContext } from 'react';

export interface SsrSeedPayload {
  kind: 'car' | 'driver' | 'intercity' | 'shuttle' | 'mover';
  id: string;
  payload: any;
}

const SsrSeedContext = createContext<SsrSeedPayload | null>(null);

export function SsrInstantSeedProvider({
  seed,
  children,
}: {
  seed: SsrSeedPayload | null;
  children: React.ReactNode;
}) {
  return <SsrSeedContext.Provider value={seed}>{children}</SsrSeedContext.Provider>;
}

export function useSsrInstantSeed(
  kind: SsrSeedPayload['kind'],
  id: string
): any | null {
  const ctx = useContext(SsrSeedContext);
  if (!ctx || !id) return null;
  if (ctx.kind === kind && String(ctx.id || '').toLowerCase() === String(id).toLowerCase()) {
    return ctx.payload || null;
  }
  return null;
}

