'use client';

import React from 'react';
import { LucideIcon } from 'lucide-react';
import { useUiPreferences } from '@/app/context/UiPreferencesContext';

export interface MobileDashboardSubTab {
  id: string;
  label: string;
  icon: LucideIcon;
  badge?: string | number;
  isHighlight?: boolean;
}

export interface MobileDashboardGroup {
  id: string;
  label: string;
  icon: LucideIcon;
  items: MobileDashboardSubTab[];
  badge?: string | number;
  isHighlight?: boolean;
}

type AccentTone = 'emerald' | 'sky' | 'orange' | 'teal' | 'violet' | 'dark';

const TONE_STYLES: Record<
  AccentTone,
  {
    activeGroup: string;
    activeGroupBadge: string;
    idleGroupBadge: string;
    activeSub: string;
    activeSubBadge: string;
    idleSubBadge: string;
    subTrayBg: string;
  }
> = {
  emerald: {
    activeGroup: 'bg-[#0B6B4F] text-white shadow-sm',
    activeGroupBadge: 'bg-white/25 text-white',
    idleGroupBadge: 'bg-emerald-100 text-emerald-900',
    activeSub: 'bg-white text-[#0B6B4F] shadow-xs ring-1 ring-emerald-200/80',
    activeSubBadge: 'bg-[#0B6B4F] text-white',
    idleSubBadge: 'bg-slate-200/80 text-slate-700',
    subTrayBg: 'bg-[#F0F5F2] border-emerald-200/60',
  },
  sky: {
    activeGroup: 'bg-sky-600 text-white shadow-sm',
    activeGroupBadge: 'bg-white/25 text-white',
    idleGroupBadge: 'bg-sky-100 text-sky-900',
    activeSub: 'bg-white text-sky-700 shadow-xs ring-1 ring-sky-200/80',
    activeSubBadge: 'bg-sky-600 text-white',
    idleSubBadge: 'bg-slate-200/80 text-slate-700',
    subTrayBg: 'bg-sky-50/70 border-sky-200/60',
  },
  orange: {
    activeGroup: 'bg-[#9A3412] text-white shadow-sm',
    activeGroupBadge: 'bg-white/25 text-white',
    idleGroupBadge: 'bg-orange-100 text-[#9A3412]',
    activeSub: 'bg-white text-[#9A3412] shadow-xs ring-1 ring-orange-200/80',
    activeSubBadge: 'bg-[#9A3412] text-white',
    idleSubBadge: 'bg-slate-200/80 text-slate-700',
    subTrayBg: 'bg-orange-50/60 border-orange-200/60',
  },
  teal: {
    activeGroup: 'bg-teal-600 text-white shadow-sm',
    activeGroupBadge: 'bg-white/25 text-white',
    idleGroupBadge: 'bg-teal-100 text-teal-900',
    activeSub: 'bg-white text-teal-700 shadow-xs ring-1 ring-teal-200/80',
    activeSubBadge: 'bg-teal-600 text-white',
    idleSubBadge: 'bg-slate-200/80 text-slate-700',
    subTrayBg: 'bg-teal-50/70 border-teal-200/60',
  },
  violet: {
    activeGroup: 'bg-violet-600 text-white shadow-sm',
    activeGroupBadge: 'bg-white/25 text-white',
    idleGroupBadge: 'bg-violet-100 text-violet-900',
    activeSub: 'bg-white text-violet-700 shadow-xs ring-1 ring-violet-200/80',
    activeSubBadge: 'bg-violet-600 text-white',
    idleSubBadge: 'bg-slate-200/80 text-slate-700',
    subTrayBg: 'bg-violet-50/70 border-violet-200/60',
  },
  dark: {
    activeGroup: 'bg-[#0B6B4F] text-white shadow-sm',
    activeGroupBadge: 'bg-white/25 text-white',
    idleGroupBadge: 'bg-white/15 text-slate-200',
    activeSub: 'bg-white text-[#101828] shadow-xs',
    activeSubBadge: 'bg-[#0B6B4F] text-white',
    idleSubBadge: 'bg-white/10 text-slate-300',
    subTrayBg: 'bg-slate-900/85 border-slate-700/80',
  },
};

function hasVisibleBadge(badge: string | number | undefined): boolean {
  if (badge === undefined || badge === null || badge === '') return false;
  if (typeof badge === 'number') return badge > 0;
  return true;
}

export function MobileDashboardNavHub({
  groups,
  activeTab,
  onSelectTab,
  tone = 'emerald',
}: {
  groups: MobileDashboardGroup[];
  activeTab: string;
  onSelectTab: (tabId: string) => void;
  tone?: AccentTone;
}) {
  const { isDark: globalDark } = useUiPreferences();
  const effectiveTone: AccentTone = globalDark && tone !== 'dark' ? tone : tone;
  const styles = TONE_STYLES[effectiveTone];
  const isDark = tone === 'dark' || globalDark;

  const activeGroup =
    groups.find((g) => g.items.some((item) => item.id === activeTab)) || groups[0];

  if (!activeGroup) return null;

  const gridColsClass =
    groups.length <= 2
      ? 'grid-cols-2'
      : groups.length === 3
      ? 'grid-cols-3'
      : groups.length === 5
      ? 'grid-cols-5'
      : 'grid-cols-4';

  return (
    <div className="w-full space-y-2 select-none">
      {/* Tier 1: Native App Segmented Hub Bar (Zero Cropped Labels on Narrow Mobile Screens) */}
      <div
        role="tablist"
        aria-label="Dashboard Categories"
        className={`${
          groups.length >= 5
            ? 'flex items-stretch gap-1 overflow-x-auto no-scrollbar'
            : `grid ${gridColsClass} gap-1`
        } p-1 rounded-2xl border shadow-2xs ${
          isDark
            ? 'bg-slate-900/90 border-slate-800'
            : 'bg-white border-slate-200/90'
        }`}
      >
        {groups.map((group) => {
          const GroupIcon = group.icon;
          const isGroupActive = group.id === activeGroup.id;
          const computedBadge =
            group.badge !== undefined
              ? group.badge
              : group.items.reduce((sum, it) => {
                  if (typeof it.badge === 'number' && it.badge > 0) return sum + it.badge;
                  return sum;
                }, 0);
          const showBadge = hasVisibleBadge(computedBadge);

          return (
            <button
              key={group.id}
              type="button"
              role="tab"
              aria-selected={isGroupActive}
              onClick={() => {
                if (!group.items.some((it) => it.id === activeTab) && group.items[0]) {
                  onSelectTab(group.items[0].id);
                }
              }}
              className={`relative ${
                groups.length >= 5 ? 'flex-1 shrink-0 px-2.5' : 'min-w-0 px-1.5'
              } py-2 rounded-xl flex flex-col items-center justify-center gap-1 transition-all cursor-pointer active:scale-[0.97] outline-none ${
                isGroupActive
                  ? styles.activeGroup
                  : isDark
                  ? 'text-slate-300 hover:bg-white/5 hover:text-white'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              <div className="relative flex items-center justify-center">
                <GroupIcon className="w-4 h-4 shrink-0 stroke-[2.2]" />
                {showBadge && (
                  <span
                    className={`ml-1 px-1.5 py-0.2 rounded-full text-[9px] font-extrabold leading-tight whitespace-nowrap ${
                      group.isHighlight
                        ? 'bg-rose-500 text-white animate-pulse'
                        : isGroupActive
                        ? styles.activeGroupBadge
                        : styles.idleGroupBadge
                    }`}
                  >
                    {computedBadge}
                  </span>
                )}
              </div>
              <span className="text-[11px] font-heading font-bold leading-tight text-center whitespace-nowrap">
                {group.label}
              </span>
            </button>
          );
        })}
      </div>

          {/* Tier 2: Sub-Section Native App Pill Tray (Never Truncates or Crops Labels!) */}
      {activeGroup.items.length > 1 && (
        <div
          className={`p-1 rounded-xl border ${
            globalDark ? 'bg-slate-900/85 border-slate-700/80' : styles.subTrayBg
          } ${
            activeGroup.items.length === 2
              ? 'grid grid-cols-2 gap-1'
              : 'flex items-center gap-1 overflow-x-auto no-scrollbar'
          }`}
        >
          {activeGroup.items.map((sub) => {
            const SubIcon = sub.icon;
            const isSubActive = sub.id === activeTab;
            const showSubBadge = hasVisibleBadge(sub.badge);

            return (
              <button
                key={sub.id}
                type="button"
                onClick={() => onSelectTab(sub.id)}
                className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap transition-all cursor-pointer active:scale-[0.98] outline-none ${
                  activeGroup.items.length === 2 ? 'min-w-0' : 'shrink-0 flex-1'
                } ${
                  isSubActive
                    ? `${styles.activeSub} font-bold`
                    : isDark
                    ? 'text-slate-300 hover:text-white hover:bg-white/5'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
                }`}
              >
                <SubIcon className="w-3.5 h-3.5 shrink-0" />
                <span>{sub.label}</span>
                {showSubBadge && (
                  <span
                    className={`px-1.5 py-0.2 rounded-full text-[9px] font-extrabold shrink-0 ${
                      sub.isHighlight
                        ? 'bg-rose-500 text-white animate-pulse'
                        : isSubActive
                        ? styles.activeSubBadge
                        : styles.idleSubBadge
                    }`}
                  >
                    {sub.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

