'use client';

import React, { useState } from 'react';
import { HelpCircle, Sparkles, UserCog } from 'lucide-react';
import { ListerAccountSettings } from '@/components/lister/ListerAccountSettings';
import { ListerAutoReplyPanel } from '@/components/ListerAutoReplyPanel';
import { SupportTicketsHub } from '@/components/SupportTicketsHub';
import { getRoleTheme, RoleThemeTone } from '@/lib/roleTheme';

export function PartnerAccountHub({
  partnerId,
  themeTone = 'emerald',
}: {
  partnerId?: string;
  themeTone?: RoleThemeTone;
}) {
  const [section, setSection] = useState<'PROFILE' | 'AUTOREPLY' | 'SUPPORT'>('PROFILE');
  const theme = getRoleTheme(themeTone);

  const tabs = [
    { id: 'PROFILE' as const, label: 'Profile', desktopLabel: 'Profile & Security', icon: UserCog },
    { id: 'AUTOREPLY' as const, label: 'Auto-Reply', desktopLabel: 'Chat Auto-Reply', icon: Sparkles },
    { id: 'SUPPORT' as const, label: 'Support', desktopLabel: 'Support & Feedback', icon: HelpCircle },
  ];

  return (
    <div className="space-y-3.5 text-xs">
      {/* Role-Themed Native App Segmented Bar — Short crisp labels on mobile so words NEVER crop */}
      <div className="p-1 rounded-2xl bg-white border border-slate-200/90 shadow-2xs flex items-center gap-1 overflow-x-auto no-scrollbar sm:grid sm:grid-cols-3">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = section === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSection(t.id)}
              className={`flex-1 shrink-0 min-h-[38px] px-3 py-1.5 rounded-xl font-heading font-bold text-xs flex items-center justify-center gap-1.5 whitespace-nowrap transition cursor-pointer ${
                active
                  ? `${theme.btnBg} text-white shadow-2xs`
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span className="sm:hidden">{t.label}</span>
              <span className="hidden sm:inline">{t.desktopLabel}</span>
            </button>
          );
        })}
      </div>

      {section === 'PROFILE' && <ListerAccountSettings themeTone={themeTone} />}
      {section === 'AUTOREPLY' && <ListerAutoReplyPanel listerId={partnerId} themeTone={themeTone} />}
      {section === 'SUPPORT' && <SupportTicketsHub audience="PARTNER" themeTone={themeTone} />}
    </div>
  );
}
