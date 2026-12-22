'use client';

import React, { useEffect, useState } from 'react';
import { PartyPopper, Sparkles, X } from 'lucide-react';

export function SubscriptionExtensionCelebration() {
  const [notif, setNotif] = useState<any | null>(null);

  useEffect(() => {
    let dismissedIds: string[] = [];
    try {
      const raw = localStorage.getItem('safarpk_dismissed_ext_notifs');
      if (raw) dismissedIds = JSON.parse(raw);
    } catch {}

    fetch(`/api/notifications?t=${Date.now()}`, { cache: 'no-store', credentials: 'include' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.success && Array.isArray(data.notifications)) {
          const ext = data.notifications.find(
            (n: any) => !n.is_read && n.type === 'SUBSCRIPTION_EXTENDED' && !dismissedIds.includes(String(n.id))
          );
          if (ext) setNotif(ext);
        }
      })
      .catch(() => {});
  }, []);

  if (!notif) return null;

  const dismissCelebration = () => {
    const id = String(notif.id);
    setNotif(null);
    try {
      const raw = localStorage.getItem('safarpk_dismissed_ext_notifs');
      const prev: string[] = raw ? JSON.parse(raw) : [];
      if (!prev.includes(id)) {
        localStorage.setItem('safarpk_dismissed_ext_notifs', JSON.stringify([...prev, id].slice(-30)));
      }
    } catch {}
    fetch('/api/notifications', {
      method: 'PATCH',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ notificationId: id }),
    }).catch(() => {});
  };

  return (
    <div className="mb-4 rounded-3xl bg-[#0B6B4F] bg-gradient-to-r from-[#0B6B4F] via-emerald-700 to-teal-700 text-white p-5 shadow-xl border border-emerald-400/40 relative overflow-hidden">
      <button
        type="button"
        onClick={dismissCelebration}
        aria-label="Dismiss celebration"
        className="absolute top-3 right-3 p-1.5 rounded-full bg-white/15 hover:bg-white/25 text-white cursor-pointer"
      >
        <X className="w-4 h-4" />
      </button>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pr-8">
        <div className="flex items-start gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-amber-400 text-slate-950 flex items-center justify-center shrink-0 shadow-md animate-bounce">
            <PartyPopper className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2.5 py-0.5 rounded-full bg-amber-300 text-slate-950 text-[10px] font-black uppercase tracking-wider">
                ★ Free Plan Extension
              </span>
              <h3 className="font-heading font-extrabold text-base sm:text-lg text-white">
                {notif.title || 'Congratulations! Your plan was extended!'}
              </h3>
            </div>
            <p className="text-xs sm:text-sm text-emerald-100 mt-1 leading-relaxed">
              {notif.message}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={dismissCelebration}
          className="px-5 py-2.5 rounded-xl bg-white hover:bg-emerald-50 text-[#0B6B4F] font-extrabold text-xs shadow-md transition cursor-pointer shrink-0 flex items-center gap-1.5 self-start sm:self-center"
        >
          <Sparkles className="w-4 h-4 text-amber-500" />
          <span>Awesome, Got It!</span>
        </button>
      </div>
    </div>
  );
}

