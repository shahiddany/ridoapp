export type RoleThemeTone = 'emerald' | 'teal' | 'sky' | 'violet' | 'orange' | 'staff' | 'admin';

export interface RoleThemeTokens {
  tone: RoleThemeTone;
  dataRoleAttr?: string;
  accentHex: string;
  darkSurfaceHex: string;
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
  sidebarStyle: string;
  navBg: string;
  navBorder: string;
  navShadow: string;
  navIdleText: string;
  activeTabText: string;
}

export const ROLE_THEME_TOKENS: Record<RoleThemeTone, RoleThemeTokens> = {
  // Rent-a-Car Fleet Lister & Customer (#0B6B4F / #063D2D)
  emerald: {
    tone: 'emerald',
    accentHex: '#0B6B4F',
    darkSurfaceHex: '#063D2D',
    btnBg: 'bg-[#0B6B4F] hover:bg-[#07503B] dark:bg-[#0F7F5E] dark:hover:bg-[#0B6B4F]',
    btnText: 'text-[#0B6B4F] dark:text-[#63D6AC]',
    softBg: 'bg-[#E4F2EC] dark:bg-[#12352A]',
    softText: 'text-[#07503B] dark:text-[#B6F0D9]',
    softBorder: 'border-emerald-200/80 dark:border-[#22473B]',
    badgePill: 'bg-[#E4F2EC] text-[#07503B] border border-emerald-200/80 dark:bg-[#12352A] dark:text-[#B6F0D9] dark:border-[#22473B]',
    iconBox: 'bg-[#E4F2EC] text-[#0B6B4F] border border-emerald-200/70 dark:bg-[#12352A] dark:text-[#63D6AC] dark:border-[#22473B]',
    ringFocus: 'focus:border-[#0B6B4F] dark:focus:border-[#63D6AC]',
    hoverBorder: 'hover:border-[#0B6B4F] dark:hover:border-[#63D6AC]',
    hoverSoft: 'hover:bg-[#E4F2EC] hover:border-emerald-200 hover:text-[#07503B] dark:hover:bg-[#12352A] dark:hover:text-[#B6F0D9]',
    kpiCard: 'bg-[#E4F2EC]/70 border border-emerald-200/70 dark:bg-[#12352A]/80 dark:border-[#22473B]',
    kpiLabel: 'text-[#07503B] dark:text-[#B6F0D9]',
    darkAccentText: 'text-emerald-200',
    uploadedSlot: 'bg-[#E4F2EC] border-emerald-300 text-[#07503B] dark:bg-[#12352A] dark:border-[#2C5B4B] dark:text-[#B6F0D9]',
    selectedCard: 'border-[#0B6B4F] bg-[#E4F2EC]/75 ring-1 ring-[#0B6B4F] dark:border-[#63D6AC] dark:bg-[#12352A] dark:ring-[#63D6AC]',
    scrollClass: 'rido-scroll-emerald',
    solidLogoBox: 'bg-[#0B6B4F] text-white',
    heroBgClass: 'bg-[#0B6B4F]',
    heroGradient: 'from-[#0E7D5D] to-[#063D2D]',
    sidebarStyle: 'bg-[radial-gradient(120%_60%_at_20%_0%,#0B6B4F,#063D2D)]',
    navBg: 'bg-white/95 dark:bg-[#121F1B]/95',
    navBorder: 'border-[#E1E6EA] dark:border-[#22332E]',
    navShadow: 'shadow-[0_12px_30px_-8px_rgba(4,32,23,0.32)]',
    navIdleText: 'text-[#566275] dark:text-[#9DB0AA]',
    activeTabText: 'text-[#0B6B4F] dark:text-[#63D6AC]',
  },
  // City-to-City Intercity Highway Operator (#0B7A71 / #0A3F3C)
  teal: {
    tone: 'teal',
    dataRoleAttr: 'intercity',
    accentHex: '#0B7A71',
    darkSurfaceHex: '#0A3F3C',
    btnBg: 'bg-[#0B7A71] hover:bg-[#084A45]',
    btnText: 'text-[#0B7A71] dark:text-[#54D3C7]',
    softBg: 'bg-[#DEF3F1] dark:bg-[#0F3330]',
    softText: 'text-[#084A45] dark:text-[#A5EFE7]',
    softBorder: 'border-teal-200/80 dark:border-[#1E4F4B]',
    badgePill: 'bg-[#DEF3F1] text-[#084A45] border border-teal-200/80 dark:bg-[#0F3330] dark:text-[#A5EFE7] dark:border-[#1E4F4B]',
    iconBox: 'bg-[#DEF3F1] text-[#0B7A71] border border-teal-200/70 dark:bg-[#0F3330] dark:text-[#54D3C7] dark:border-[#1E4F4B]',
    ringFocus: 'focus:border-[#0B7A71] dark:focus:border-[#54D3C7]',
    hoverBorder: 'hover:border-[#0B7A71] dark:hover:border-[#54D3C7]',
    hoverSoft: 'hover:bg-[#DEF3F1] hover:border-teal-200 hover:text-[#084A45] dark:hover:bg-[#0F3330] dark:hover:text-[#A5EFE7]',
    kpiCard: 'bg-[#DEF3F1]/70 border border-teal-200/70 dark:bg-[#0F3330]/80 dark:border-[#1E4F4B]',
    kpiLabel: 'text-[#084A45] dark:text-[#A5EFE7]',
    darkAccentText: 'text-teal-200',
    uploadedSlot: 'bg-[#DEF3F1] border-teal-300 text-[#084A45] dark:bg-[#0F3330] dark:border-[#245C57] dark:text-[#A5EFE7]',
    selectedCard: 'border-[#0B7A71] bg-[#DEF3F1]/75 ring-1 ring-[#0B7A71] dark:border-[#54D3C7] dark:bg-[#0F3330] dark:ring-[#54D3C7]',
    scrollClass: 'rido-scroll-teal',
    solidLogoBox: 'bg-[#0B7A71] text-white',
    heroBgClass: 'bg-[#0B7A71]',
    heroGradient: 'from-[#0B7A71] to-[#0A3F3C]',
    sidebarStyle: 'bg-[radial-gradient(120%_60%_at_20%_0%,#0B7A71,#0A3F3C)]',
    navBg: 'bg-white/95 dark:bg-[#121F1B]/95',
    navBorder: 'border-[#E1E6EA] dark:border-[#22332E]',
    navShadow: 'shadow-[0_12px_30px_-8px_rgba(8,74,69,0.32)]',
    navIdleText: 'text-[#566275] dark:text-[#9DB0AA]',
    activeTabText: 'text-[#0B7A71] dark:text-[#54D3C7]',
  },
  // Independent Driver / Captain (#0271A9 / #083A57)
  sky: {
    tone: 'sky',
    dataRoleAttr: 'driver',
    accentHex: '#0271A9',
    darkSurfaceHex: '#083A57',
    btnBg: 'bg-[#0271A9] hover:bg-[#014C73]',
    btnText: 'text-[#0271A9] dark:text-[#5BC0F5]',
    softBg: 'bg-[#DFF1FC] dark:bg-[#0B2C40]',
    softText: 'text-[#014C73] dark:text-[#B3E3FD]',
    softBorder: 'border-sky-200/80 dark:border-[#164561]',
    badgePill: 'bg-[#DFF1FC] text-[#014C73] border border-sky-200/80 dark:bg-[#0B2C40] dark:text-[#B3E3FD] dark:border-[#164561]',
    iconBox: 'bg-[#DFF1FC] text-[#0271A9] border border-sky-200/70 dark:bg-[#0B2C40] dark:text-[#5BC0F5] dark:border-[#164561]',
    ringFocus: 'focus:border-[#0271A9] dark:focus:border-[#5BC0F5]',
    hoverBorder: 'hover:border-[#0271A9] dark:hover:border-[#5BC0F5]',
    hoverSoft: 'hover:bg-[#DFF1FC] hover:border-sky-200 hover:text-[#014C73] dark:hover:bg-[#0B2C40] dark:hover:text-[#B3E3FD]',
    kpiCard: 'bg-[#DFF1FC]/70 border border-sky-200/70 dark:bg-[#0B2C40]/80 dark:border-[#164561]',
    kpiLabel: 'text-[#014C73] dark:text-[#B3E3FD]',
    darkAccentText: 'text-sky-200',
    uploadedSlot: 'bg-[#DFF1FC] border-sky-300 text-[#014C73] dark:bg-[#0B2C40] dark:border-[#1E587A] dark:text-[#B3E3FD]',
    selectedCard: 'border-[#0271A9] bg-[#DFF1FC]/75 ring-1 ring-[#0271A9] dark:border-[#5BC0F5] dark:bg-[#0B2C40] dark:ring-[#5BC0F5]',
    scrollClass: 'rido-scroll-sky',
    solidLogoBox: 'bg-[#0271A9] text-white',
    heroBgClass: 'bg-[#0271A9]',
    heroGradient: 'from-[#0271A9] to-[#083A57]',
    sidebarStyle: 'bg-[radial-gradient(120%_60%_at_20%_0%,#0271A9,#083A57)]',
    navBg: 'bg-white/95 dark:bg-[#121F1B]/95',
    navBorder: 'border-[#E1E6EA] dark:border-[#22332E]',
    navShadow: 'shadow-[0_12px_30px_-8px_rgba(2,113,169,0.32)]',
    navIdleText: 'text-[#566275] dark:text-[#9DB0AA]',
    activeTabText: 'text-[#0271A9] dark:text-[#5BC0F5]',
  },
  // Pick & Drop Commuter Shuttle Provider (#6D32D9 / #33126F)
  violet: {
    tone: 'violet',
    dataRoleAttr: 'pickdrop',
    accentHex: '#6D32D9',
    darkSurfaceHex: '#33126F',
    btnBg: 'bg-[#6D32D9] hover:bg-[#491B9B]',
    btnText: 'text-[#6D32D9] dark:text-[#B79BFA]',
    softBg: 'bg-[#EDE6FD] dark:bg-[#281A4A]',
    softText: 'text-[#491B9B] dark:text-[#DCD0FD]',
    softBorder: 'border-violet-200/80 dark:border-[#3D2970]',
    badgePill: 'bg-[#EDE6FD] text-[#491B9B] border border-violet-200/80 dark:bg-[#281A4A] dark:text-[#DCD0FD] dark:border-[#3D2970]',
    iconBox: 'bg-[#EDE6FD] text-[#6D32D9] border border-violet-200/70 dark:bg-[#281A4A] dark:text-[#B79BFA] dark:border-[#3D2970]',
    ringFocus: 'focus:border-[#6D32D9] dark:focus:border-[#B79BFA]',
    hoverBorder: 'hover:border-[#6D32D9] dark:hover:border-[#B79BFA]',
    hoverSoft: 'hover:bg-[#EDE6FD] hover:border-violet-200 hover:text-[#491B9B] dark:hover:bg-[#281A4A] dark:hover:text-[#DCD0FD]',
    kpiCard: 'bg-[#EDE6FD]/70 border border-violet-200/70 dark:bg-[#281A4A]/80 dark:border-[#3D2970]',
    kpiLabel: 'text-[#491B9B] dark:text-[#DCD0FD]',
    darkAccentText: 'text-violet-200',
    uploadedSlot: 'bg-[#EDE6FD] border-violet-300 text-[#491B9B] dark:bg-[#281A4A] dark:border-[#4D348C] dark:text-[#DCD0FD]',
    selectedCard: 'border-[#6D32D9] bg-[#EDE6FD]/75 ring-1 ring-[#6D32D9] dark:border-[#B79BFA] dark:bg-[#281A4A] dark:ring-[#B79BFA]',
    scrollClass: 'rido-scroll-violet',
    solidLogoBox: 'bg-[#6D32D9] text-white',
    heroBgClass: 'bg-[#6D32D9]',
    heroGradient: 'from-[#6D32D9] to-[#33126F]',
    sidebarStyle: 'bg-[radial-gradient(120%_60%_at_20%_0%,#6D32D9,#33126F)]',
    navBg: 'bg-white/95 dark:bg-[#121F1B]/95',
    navBorder: 'border-[#E1E6EA] dark:border-[#22332E]',
    navShadow: 'shadow-[0_12px_30px_-8px_rgba(109,50,217,0.32)]',
    navIdleText: 'text-[#566275] dark:text-[#9DB0AA]',
    activeTabText: 'text-[#6D32D9] dark:text-[#B79BFA]',
  },
  // Home Shifting & Cargo Movers Provider (#B53C0B / #5A1E08)
  orange: {
    tone: 'orange',
    dataRoleAttr: 'movers',
    accentHex: '#B53C0B',
    darkSurfaceHex: '#5A1E08',
    btnBg: 'bg-[#B53C0B] hover:bg-[#7A2706]',
    btnText: 'text-[#B53C0B] dark:text-[#FB9A63]',
    softBg: 'bg-[#FCE9DF] dark:bg-[#3D1F10]',
    softText: 'text-[#7A2706] dark:text-[#FDD1B5]',
    softBorder: 'border-orange-200/80 dark:border-[#5C2E18]',
    badgePill: 'bg-[#FCE9DF] text-[#7A2706] border border-orange-200/80 dark:bg-[#3D1F10] dark:text-[#FDD1B5] dark:border-[#5C2E18]',
    iconBox: 'bg-[#FCE9DF] text-[#B53C0B] border border-orange-200/70 dark:bg-[#3D1F10] dark:text-[#FB9A63] dark:border-[#5C2E18]',
    ringFocus: 'focus:border-[#B53C0B] dark:focus:border-[#FB9A63]',
    hoverBorder: 'hover:border-[#B53C0B] dark:hover:border-[#FB9A63]',
    hoverSoft: 'hover:bg-[#FCE9DF] hover:border-orange-200 hover:text-[#7A2706] dark:hover:bg-[#3D1F10] dark:hover:text-[#FDD1B5]',
    kpiCard: 'bg-[#FCE9DF]/70 border border-orange-200/70 dark:bg-[#3D1F10]/80 dark:border-[#5C2E18]',
    kpiLabel: 'text-[#7A2706] dark:text-[#FDD1B5]',
    darkAccentText: 'text-orange-200',
    uploadedSlot: 'bg-[#FCE9DF] border-orange-300 text-[#7A2706] dark:bg-[#3D1F10] dark:border-[#783D20] dark:text-[#FDD1B5]',
    selectedCard: 'border-[#B53C0B] bg-[#FCE9DF]/75 ring-1 ring-[#B53C0B] dark:border-[#FB9A63] dark:bg-[#3D1F10] dark:ring-[#FB9A63]',
    scrollClass: 'rido-scroll-orange',
    solidLogoBox: 'bg-[#B53C0B] text-white',
    heroBgClass: 'bg-[#B53C0B]',
    heroGradient: 'from-[#B53C0B] to-[#5A1E08]',
    sidebarStyle: 'bg-[radial-gradient(120%_60%_at_20%_0%,#B53C0B,#5A1E08)]',
    navBg: 'bg-white/95 dark:bg-[#121F1B]/95',
    navBorder: 'border-[#E1E6EA] dark:border-[#22332E]',
    navShadow: 'shadow-[0_12px_30px_-8px_rgba(181,60,11,0.32)]',
    navIdleText: 'text-[#566275] dark:text-[#9DB0AA]',
    activeTabText: 'text-[#B53C0B] dark:text-[#FB9A63]',
  },
  // Staff / Agent (#1D3B50 / #0C1C28)
  staff: {
    tone: 'staff',
    dataRoleAttr: 'staff',
    accentHex: '#1D3B50',
    darkSurfaceHex: '#0C1C28',
    btnBg: 'bg-[#1D3B50] hover:bg-[#122636]',
    btnText: 'text-[#1D3B50] dark:text-[#8FBEDB]',
    softBg: 'bg-[#E2ECF3] dark:bg-[#16293A]',
    softText: 'text-[#122636] dark:text-[#CBE2F0]',
    softBorder: 'border-slate-300/80 dark:border-[#244057]',
    badgePill: 'bg-[#E2ECF3] text-[#122636] border border-slate-300/80 dark:bg-[#16293A] dark:text-[#CBE2F0] dark:border-[#244057]',
    iconBox: 'bg-[#E2ECF3] text-[#1D3B50] border border-slate-300/70 dark:bg-[#16293A] dark:text-[#8FBEDB] dark:border-[#244057]',
    ringFocus: 'focus:border-[#1D3B50] dark:focus:border-[#8FBEDB]',
    hoverBorder: 'hover:border-[#1D3B50] dark:hover:border-[#8FBEDB]',
    hoverSoft: 'hover:bg-[#E2ECF3] hover:text-[#122636] dark:hover:bg-[#16293A] dark:hover:text-[#CBE2F0]',
    kpiCard: 'bg-[#E2ECF3]/70 border border-slate-300/70 dark:bg-[#16293A]/80 dark:border-[#244057]',
    kpiLabel: 'text-[#122636] dark:text-[#CBE2F0]',
    darkAccentText: 'text-sky-200',
    uploadedSlot: 'bg-[#E2ECF3] border-slate-400 text-[#122636] dark:bg-[#16293A] dark:border-[#2F5270] dark:text-[#CBE2F0]',
    selectedCard: 'border-[#1D3B50] bg-[#E2ECF3]/75 ring-1 ring-[#1D3B50] dark:border-[#8FBEDB] dark:bg-[#16293A] dark:ring-[#8FBEDB]',
    scrollClass: 'rido-scroll-dark',
    solidLogoBox: 'bg-[#1D3B50] text-white',
    heroBgClass: 'bg-[#1D3B50]',
    heroGradient: 'from-[#1D3B50] to-[#0C1C28]',
    sidebarStyle: 'bg-[radial-gradient(120%_60%_at_20%_0%,#1D3B50,#0C1C28)]',
    navBg: 'bg-white/95 dark:bg-[#121F1B]/95',
    navBorder: 'border-[#E1E6EA] dark:border-[#22332E]',
    navShadow: 'shadow-[0_12px_30px_-8px_rgba(12,28,40,0.35)]',
    navIdleText: 'text-[#566275] dark:text-[#9DB0AA]',
    activeTabText: 'text-[#1D3B50] dark:text-[#8FBEDB]',
  },
  // Super Admin (#17324A / #0A1722)
  admin: {
    tone: 'admin',
    dataRoleAttr: 'admin',
    accentHex: '#17324A',
    darkSurfaceHex: '#0A1722',
    btnBg: 'bg-[#17324A] hover:bg-[#0E2030]',
    btnText: 'text-[#17324A] dark:text-[#8FBEDB]',
    softBg: 'bg-[#E2ECF3] dark:bg-[#16293A]',
    softText: 'text-[#0E2030] dark:text-[#CBE2F0]',
    softBorder: 'border-slate-300/80 dark:border-[#244057]',
    badgePill: 'bg-[#E2ECF3] text-[#0E2030] border border-slate-300/80 dark:bg-[#16293A] dark:text-[#CBE2F0] dark:border-[#244057]',
    iconBox: 'bg-[#E2ECF3] text-[#17324A] border border-slate-300/70 dark:bg-[#16293A] dark:text-[#8FBEDB] dark:border-[#244057]',
    ringFocus: 'focus:border-[#17324A] dark:focus:border-[#8FBEDB]',
    hoverBorder: 'hover:border-[#17324A] dark:hover:border-[#8FBEDB]',
    hoverSoft: 'hover:bg-[#E2ECF3] hover:text-[#0E2030] dark:hover:bg-[#16293A] dark:hover:text-[#CBE2F0]',
    kpiCard: 'bg-[#E2ECF3]/70 border border-slate-300/70 dark:bg-[#16293A]/80 dark:border-[#244057]',
    kpiLabel: 'text-[#0E2030] dark:text-[#CBE2F0]',
    darkAccentText: 'text-sky-200',
    uploadedSlot: 'bg-[#E2ECF3] border-slate-400 text-[#0E2030] dark:bg-[#16293A] dark:border-[#2F5270] dark:text-[#CBE2F0]',
    selectedCard: 'border-[#17324A] bg-[#E2ECF3]/75 ring-1 ring-[#17324A] dark:border-[#8FBEDB] dark:bg-[#16293A] dark:ring-[#8FBEDB]',
    scrollClass: 'rido-scroll-dark',
    solidLogoBox: 'bg-[#17324A] text-white',
    heroBgClass: 'bg-[#17324A]',
    heroGradient: 'from-[#17324A] to-[#0A1722]',
    sidebarStyle: 'bg-[radial-gradient(120%_60%_at_20%_0%,#17324A,#0A1722)]',
    navBg: 'bg-white/95 dark:bg-[#121F1B]/95',
    navBorder: 'border-[#E1E6EA] dark:border-[#22332E]',
    navShadow: 'shadow-[0_12px_30px_-8px_rgba(10,23,34,0.38)]',
    navIdleText: 'text-[#566275] dark:text-[#9DB0AA]',
    activeTabText: 'text-[#17324A] dark:text-[#8FBEDB]',
  },
};

export function getRoleTheme(tone?: RoleThemeTone): RoleThemeTokens {
  return ROLE_THEME_TOKENS[tone || 'emerald'] || ROLE_THEME_TOKENS.emerald;
}

export function roleToneToDataRole(tone?: RoleThemeTone): string | undefined {
  return getRoleTheme(tone).dataRoleAttr;
}

export function resolveRoleThemeFromUser(user?: {
  role?: string | null;
  providerSubtype?: string | null;
  provider_subtype?: string | null;
  providerServices?: string[] | null;
} | null): RoleThemeTone {
  if (!user) return 'emerald';
  const role = String(user.role || '').toUpperCase();
  if (role === 'SUPER_ADMIN') return 'admin';
  if (role === 'AGENT') return 'staff';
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
