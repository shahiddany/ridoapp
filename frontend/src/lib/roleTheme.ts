export type RoleThemeTone = 'emerald' | 'teal' | 'sky' | 'violet' | 'orange';

export interface RoleThemeTokens {
  tone: RoleThemeTone;
  accentHex: string;
  btnBg: string;
  btnText: string;
  softBg: string;
  softText: string;
  softBorder: string;
  badgePill: string;
  iconBox: string;
  ringFocus: string;
  hoverBorder: string;
  hoverSoft: string;
  kpiCard: string;
  kpiLabel: string;
  darkAccentText: string;
  uploadedSlot: string;
  selectedCard: string;
  scrollClass: string;
  solidLogoBox: string;
  heroBgClass: string;
  heroGradient: string;
  navBg: string;
  navBorder: string;
  navShadow: string;
  navIdleText: string;
  activeTabText: string;
}

export const ROLE_THEME_TOKENS: Record<RoleThemeTone, RoleThemeTokens> = {
  // Rent-a-Car Fleet Lister & Customer
  emerald: {
    tone: 'emerald',
    accentHex: '#0B6B4F',
    btnBg: 'bg-[#0B6B4F] hover:bg-[#08513C]',
    btnText: 'text-[#0B6B4F]',
    softBg: 'bg-emerald-50/80',
    softText: 'text-[#0B6B4F]',
    softBorder: 'border-emerald-200/80',
    badgePill: 'bg-emerald-50 text-[#0B6B4F] border border-emerald-200/80',
    iconBox: 'bg-emerald-50 text-[#0B6B4F] border border-emerald-200/70',
    ringFocus: 'focus:border-[#0B6B4F]',
    hoverBorder: 'hover:border-[#0B6B4F]',
    hoverSoft: 'hover:bg-emerald-50 hover:border-emerald-200 hover:text-[#0B6B4F]',
    kpiCard: 'bg-emerald-50/60 border border-emerald-200/70',
    kpiLabel: 'text-emerald-800',
    darkAccentText: 'text-emerald-300',
    uploadedSlot: 'bg-emerald-50/75 border-emerald-300 text-emerald-900',
    selectedCard: 'border-emerald-600 bg-emerald-50/70 ring-1 ring-emerald-600',
    scrollClass: 'rido-scroll-emerald',
    solidLogoBox: 'bg-[#0B6B4F] text-white',
    heroBgClass: 'bg-slate-900',
    heroGradient: 'from-slate-900 via-slate-900 to-[#0B3B2E]',
    navBg: 'bg-[#0B6B4F]',
    navBorder: 'border-emerald-700/40',
    navShadow: 'shadow-[0_12px_32px_rgba(11,107,79,0.38)]',
    navIdleText: 'text-emerald-100/90',
    activeTabText: 'text-[#0B6B4F]',
  },
  // City-to-City Intercity Highway Operator
  teal: {
    tone: 'teal',
    accentHex: '#0D9488',
    btnBg: 'bg-teal-600 hover:bg-teal-700',
    btnText: 'text-teal-700',
    softBg: 'bg-teal-50/80',
    softText: 'text-teal-800',
    softBorder: 'border-teal-200/80',
    badgePill: 'bg-teal-50 text-teal-800 border border-teal-200/80',
    iconBox: 'bg-teal-50 text-teal-700 border border-teal-200/70',
    ringFocus: 'focus:border-teal-600',
    hoverBorder: 'hover:border-teal-600',
    hoverSoft: 'hover:bg-teal-50 hover:border-teal-200 hover:text-teal-800',
    kpiCard: 'bg-teal-50/60 border border-teal-200/70',
    kpiLabel: 'text-teal-800',
    darkAccentText: 'text-teal-300',
    uploadedSlot: 'bg-teal-50/75 border-teal-300 text-teal-900',
    selectedCard: 'border-teal-600 bg-teal-50/70 ring-1 ring-teal-600',
    scrollClass: 'rido-scroll-teal',
    solidLogoBox: 'bg-teal-600 text-white',
    heroBgClass: 'bg-slate-900',
    heroGradient: 'from-slate-900 via-slate-900 to-teal-900',
    navBg: 'bg-teal-700',
    navBorder: 'border-teal-500/40',
    navShadow: 'shadow-[0_12px_32px_rgba(13,148,136,0.36)]',
    navIdleText: 'text-teal-100/90',
    activeTabText: 'text-teal-700',
  },
  // Independent Driver / Captain
  sky: {
    tone: 'sky',
    accentHex: '#0284C7',
    btnBg: 'bg-sky-600 hover:bg-sky-700',
    btnText: 'text-sky-700',
    softBg: 'bg-sky-50/80',
    softText: 'text-sky-800',
    softBorder: 'border-sky-200/80',
    badgePill: 'bg-sky-50 text-sky-800 border border-sky-200/80',
    iconBox: 'bg-sky-50 text-sky-700 border border-sky-200/70',
    ringFocus: 'focus:border-sky-600',
    hoverBorder: 'hover:border-sky-600',
    hoverSoft: 'hover:bg-sky-50 hover:border-sky-200 hover:text-sky-800',
    kpiCard: 'bg-sky-50/60 border border-sky-200/70',
    kpiLabel: 'text-sky-800',
    darkAccentText: 'text-sky-300',
    uploadedSlot: 'bg-sky-50/75 border-sky-300 text-sky-900',
    selectedCard: 'border-sky-600 bg-sky-50/70 ring-1 ring-sky-600',
    scrollClass: 'rido-scroll-sky',
    solidLogoBox: 'bg-sky-600 text-white',
    heroBgClass: 'bg-slate-900',
    heroGradient: 'from-slate-900 via-sky-950 to-sky-900',
    navBg: 'bg-sky-700',
    navBorder: 'border-sky-500/40',
    navShadow: 'shadow-[0_12px_32px_rgba(2,132,199,0.36)]',
    navIdleText: 'text-sky-100/90',
    activeTabText: 'text-sky-700',
  },
  // Pick & Drop Commuter Shuttle Provider
  violet: {
    tone: 'violet',
    accentHex: '#7C3AED',
    btnBg: 'bg-violet-600 hover:bg-violet-700',
    btnText: 'text-violet-700',
    softBg: 'bg-violet-50/80',
    softText: 'text-violet-800',
    softBorder: 'border-violet-200/80',
    badgePill: 'bg-violet-50 text-violet-800 border border-violet-200/80',
    iconBox: 'bg-violet-50 text-violet-700 border border-violet-200/70',
    ringFocus: 'focus:border-violet-600',
    hoverBorder: 'hover:border-violet-600',
    hoverSoft: 'hover:bg-violet-50 hover:border-violet-200 hover:text-violet-800',
    kpiCard: 'bg-violet-50/60 border border-violet-200/70',
    kpiLabel: 'text-violet-800',
    darkAccentText: 'text-violet-300',
    uploadedSlot: 'bg-violet-50/75 border-violet-300 text-violet-900',
    selectedCard: 'border-violet-600 bg-violet-50/70 ring-1 ring-violet-600',
    scrollClass: 'rido-scroll-violet',
    solidLogoBox: 'bg-violet-600 text-white',
    heroBgClass: 'bg-slate-900',
    heroGradient: 'from-slate-900 via-indigo-950 to-violet-900',
    navBg: 'bg-violet-700',
    navBorder: 'border-violet-500/40',
    navShadow: 'shadow-[0_12px_32px_rgba(124,58,237,0.35)]',
    navIdleText: 'text-violet-100/90',
    activeTabText: 'text-violet-700',
  },
  // Home Shifting & Cargo Movers Provider
  orange: {
    tone: 'orange',
    accentHex: '#C2410C',
    btnBg: 'bg-[#C2410C] hover:bg-[#9A3412]',
    btnText: 'text-[#C2410C]',
    softBg: 'bg-orange-50/80',
    softText: 'text-[#9A3412]',
    softBorder: 'border-orange-200/80',
    badgePill: 'bg-orange-50 text-[#9A3412] border border-orange-200/80',
    iconBox: 'bg-orange-50 text-[#C2410C] border border-orange-200/70',
    ringFocus: 'focus:border-[#C2410C]',
    hoverBorder: 'hover:border-[#C2410C]',
    hoverSoft: 'hover:bg-orange-50 hover:border-orange-200 hover:text-[#9A3412]',
    kpiCard: 'bg-orange-50/60 border border-orange-200/70',
    kpiLabel: 'text-[#9A3412]',
    darkAccentText: 'text-orange-300',
    uploadedSlot: 'bg-orange-50/75 border-orange-300 text-[#9A3412]',
    selectedCard: 'border-[#C2410C] bg-orange-50/70 ring-1 ring-[#C2410C]',
    scrollClass: 'rido-scroll-orange',
    solidLogoBox: 'bg-[#C2410C] text-white',
    heroBgClass: 'bg-slate-900',
    heroGradient: 'from-slate-900 via-orange-950 to-[#9A3412]',
    navBg: 'bg-[#9A3412]',
    navBorder: 'border-orange-600/40',
    navShadow: 'shadow-[0_12px_32px_rgba(154,52,18,0.38)]',
    navIdleText: 'text-orange-100/90',
    activeTabText: 'text-[#9A3412]',
  },
};

export function getRoleTheme(tone?: RoleThemeTone): RoleThemeTokens {
  return ROLE_THEME_TOKENS[tone || 'emerald'] || ROLE_THEME_TOKENS.emerald;
}

export function resolveRoleThemeFromUser(user?: {
  role?: string | null;
  providerSubtype?: string | null;
  provider_subtype?: string | null;
  providerServices?: string[] | null;
} | null): RoleThemeTone {
  if (!user) return 'emerald';
  const role = String(user.role || '').toUpperCase();
  if (role === 'DRIVER') return 'sky';
  if (role === 'PROVIDER') {
    const sub = String(user.providerSubtype || user.provider_subtype || '').toUpperCase();
    const services = Array.isArray(user.providerServices)
      ? user.providerServices.map((s) => String(s || '').toUpperCase())
      : [];
    if (sub === 'CITY_TO_CITY' || services.includes('CITY_TO_CITY')) return 'teal';
    if (sub === 'COMMERCIAL_CARGO' || services.includes('HOME_SHIFTING') || services.includes('COMMERCIAL_CARGO')) {
      return 'orange';
    }
    return 'violet';
  }
  return 'emerald';
}

