'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

/**
 * Legacy split Super Admin Console route — consolidated into unified /admin dashboard.
 */
export default function AdminConsoleRedirectPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace('/admin?tab=overview');
  }, [router]);

  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center p-6">
      <div className="w-full max-w-md rounded-2xl bg-slate-900 border border-slate-800 p-6 space-y-3 animate-pulse">
        <div className="h-5 w-48 bg-slate-800 rounded" />
        <div className="h-3 w-64 bg-slate-800 rounded" />
      </div>
    </div>
  );
}
