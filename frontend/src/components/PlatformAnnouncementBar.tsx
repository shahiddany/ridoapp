'use client';

import React, { useState } from 'react';
import { usePathname } from 'next/navigation';
import { useSettings } from '@/app/context/SettingsContext';

/**
 * Site-wide announcement published from the admin panel (stored in system_settings as promo_announcement).
 * Renders nothing until an enabled announcement exists in the database.
 */
export function PlatformAnnouncementBar() {
  const pathname = usePathname();
  const { settings } = useSettings();
  const [dismissedAt, setDismissedAt] = useState<string | null>(null);
  const announcement = settings.announcement;
  const key = announcement.updatedAt ?? announcement.heading;

  if (
    pathname?.startsWith('/inbox') ||
    !announcement.enabled ||
    !(announcement.heading || announcement.message) ||
    dismissedAt === key
  ) {
    return null;
  }

  return (
    <div role="status" className="bg-[#0B6B4F] text-white text-sm">
      <div className="max-w-7xl mx-auto px-4 py-2 flex items-center gap-3">
        {announcement.badge && (
          <span className="shrink-0 text-[11px] font-bold px-2 py-0.5 rounded-full bg-white/15">{announcement.badge}</span>
        )}
        <p className="min-w-0 truncate">
          {announcement.heading && <span className="font-semibold">{announcement.heading}</span>}
          {announcement.heading && announcement.message && ' — '}
          {announcement.message}
        </p>
        <button
          type="button"
          onClick={() => setDismissedAt(key ?? '')}
          aria-label="Dismiss announcement"
          className="ml-auto shrink-0 px-2 text-white/80 hover:text-white"
        >
          ×
        </button>
      </div>
    </div>
  );
}
