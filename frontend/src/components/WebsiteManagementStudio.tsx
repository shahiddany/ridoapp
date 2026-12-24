'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  Globe,
  Sparkles,
  Megaphone,
  LayoutTemplate,
  PanelBottom,
  FileText,
  HelpCircle,
  Tag,
  SlidersHorizontal,
  ShieldCheck,
  Save,
  RefreshCw,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  ExternalLink,
  Check,
  Eye,
  Lock,
  Copy,
  Upload,
} from 'lucide-react';
import {
  AnnouncementEffectCode,
  AnnouncementScopeCode,
  AnnouncementThemeCode,
  cleanCmsSlug,
  CmsFooterColumn,
  CmsFooterLink,
  CmsNavItem,
  CmsPaymentBadge,
  CmsSocialHandle,
  CustomCmsPage,
  DEFAULT_WEBSITE_CMS_CONFIG,
  HeaderIconKey,
  normalizeWebsiteCmsConfig,
  PaymentBadgeCode,
  SocialPlatformCode,
  WebsiteCmsConfig,
} from '@/data/websiteCmsConfig';
import { resolveStaffAccess, WebsiteSectionId } from '@/data/staffPermissionsMatrix';
import { AdminBrandingTab } from '@/components/AdminBrandingTab';
import { AdminHelpCenterTab } from '@/components/AdminHelpCenterTab';
import { StaffUserAccessManager } from '@/components/StaffUserAccessManager';
import { AdminEmailDeliverabilityCard } from '@/components/AdminEmailDeliverabilityCard';
import { AdminSeoAnalyticsCard } from '@/components/AdminSeoAnalyticsCard';
import { SocialPlatformIcon } from '@/components/AppFooter';
import { RegisteredUser } from '@/data/userAuth';

type StudioTabId = WebsiteSectionId | 'team' | 'email_recovery';

interface WebsiteManagementStudioProps {
  currentUser: RegisteredUser | null;
  initialSubTab?: StudioTabId;
  onNotice?: (msg: string) => void;
  onStaffChanged?: () => void;
}

const HEADER_ICON_OPTIONS: Array<{ key: HeaderIconKey; label: string }> = [
  { key: 'compass', label: 'Compass / Book' },
  { key: 'calendar', label: 'Calendar / Trips' },
  { key: 'heart', label: 'Heart / Saved' },
  { key: 'message', label: 'Chat / Inbox' },
  { key: 'car', label: 'Car' },
  { key: 'driver', label: 'Driver' },
  { key: 'bus', label: 'Shuttle Van' },
  { key: 'truck', label: 'Mover Truck' },
  { key: 'file', label: 'Page / Policy' },
  { key: 'help', label: 'Help' },
  { key: 'sparkles', label: 'Promo / Sparkles' },
  { key: 'phone', label: 'Phone / Contact' },
  { key: 'globe', label: 'Globe' },
  { key: 'link', label: 'External Link' },
];

const SOCIAL_PLATFORMS: Array<{ code: SocialPlatformCode; label: string; placeholder: string }> = [
  { code: 'instagram', label: 'Instagram', placeholder: 'https://instagram.com/gorido' },
  { code: 'facebook', label: 'Facebook', placeholder: 'https://facebook.com/gorido' },
  { code: 'tiktok', label: 'TikTok', placeholder: 'https://tiktok.com/@gorido' },
  { code: 'youtube', label: 'YouTube', placeholder: 'https://youtube.com/@gorido' },
  { code: 'x', label: 'X (Twitter)', placeholder: 'https://x.com/gorido' },
  { code: 'linkedin', label: 'LinkedIn', placeholder: 'https://linkedin.com/company/gorido' },
  { code: 'whatsapp', label: 'WhatsApp Channel', placeholder: 'https://whatsapp.com/channel/...' },
  { code: 'threads', label: 'Threads', placeholder: 'https://threads.net/@gorido' },
  { code: 'telegram', label: 'Telegram', placeholder: 'https://t.me/gorido' },
  { code: 'snapchat', label: 'Snapchat', placeholder: 'https://snapchat.com/add/gorido' },
  { code: 'pinterest', label: 'Pinterest', placeholder: 'https://pinterest.com/gorido' },
  { code: 'reddit', label: 'Reddit', placeholder: 'https://reddit.com/r/gorido' },
  { code: 'discord', label: 'Discord', placeholder: 'https://discord.gg/gorido' },
  { code: 'playstore', label: 'Google Play App', placeholder: 'https://play.google.com/store/apps/...' },
  { code: 'appstore', label: 'Apple App Store', placeholder: 'https://apps.apple.com/app/...' },
  { code: 'custom', label: 'Custom Link', placeholder: 'https://...' },
];

const PAYMENT_CODE_OPTIONS: Array<{ code: PaymentBadgeCode; label: string }> = [
  { code: 'raast', label: 'Raast' },
  { code: 'bank_transfer', label: 'Bank Transfer (IBFT)' },
  { code: 'jazzcash', label: 'JazzCash' },
  { code: 'easypaisa', label: 'Easypaisa' },
  { code: 'sadapay', label: 'SadaPay' },
  { code: 'nayapay', label: 'NayaPay' },
  { code: 'visa', label: 'Visa' },
  { code: 'mastercard', label: 'Mastercard' },
  { code: 'paypak', label: 'PayPak' },
  { code: 'unionpay', label: 'UnionPay' },
  { code: 'stripe', label: 'Stripe' },
  { code: 'apple_pay', label: 'Apple Pay' },
  { code: 'google_pay', label: 'Google Pay' },
  { code: 'custom', label: 'Custom Badge' },
];

export function WebsiteManagementStudio({
  currentUser,
  initialSubTab,
  onNotice,
  onStaffChanged,
}: WebsiteManagementStudioProps) {
  const access = resolveStaffAccess(currentUser);

  const allTabs: Array<{
    id: StudioTabId;
    label: string;
    shortLabel: string;
    icon: React.ComponentType<{ className?: string }>;
    canView: boolean;
    canEdit: boolean;
  }> = [
    {
      id: 'branding',
      label: 'Brand & Logos',
      shortLabel: 'Brand',
      icon: Sparkles,
      canView: access.canViewWebsiteSection('branding'),
      canEdit: access.canEditWebsiteSection('branding'),
    },
    {
      id: 'announcement',
      label: 'Announcement & Coupon Bar',
      shortLabel: 'Announcement',
      icon: Megaphone,
      canView: access.canViewWebsiteSection('announcement'),
      canEdit: access.canEditWebsiteSection('announcement'),
    },
    {
      id: 'header',
      label: 'Header Builder (Desktop & Mobile)',
      shortLabel: 'Header',
      icon: LayoutTemplate,
      canView: access.canViewWebsiteSection('header'),
      canEdit: access.canEditWebsiteSection('header'),
    },
    {
      id: 'footer',
      label: 'Footer, Socials & Payment Icons',
      shortLabel: 'Footer & Socials',
      icon: PanelBottom,
      canView: access.canViewWebsiteSection('footer'),
      canEdit: access.canEditWebsiteSection('footer'),
    },
    {
      id: 'pages',
      label: 'Pages & Legal Policies',
      shortLabel: 'Pages & Legal',
      icon: FileText,
      canView: access.canViewWebsiteSection('pages'),
      canEdit: access.canEditWebsiteSection('pages'),
    },
    {
      id: 'help',
      label: 'Help Centre & FAQs',
      shortLabel: 'Help FAQs',
      icon: HelpCircle,
      canView: access.canViewWebsiteSection('help'),
      canEdit: access.canEditWebsiteSection('help'),
    },
    {
      id: 'promos',
      label: 'Coupons & Package Rules',
      shortLabel: 'Coupons',
      icon: Tag,
      canView: access.canViewWebsiteSection('promos'),
      canEdit: access.canEditWebsiteSection('promos'),
    },
    {
      id: 'regions',
      label: 'Services & Switches',
      shortLabel: 'Services',
      icon: SlidersHorizontal,
      canView: access.canViewWebsiteSection('regions'),
      canEdit: access.canEditWebsiteSection('regions'),
    },
    {
      id: 'seo',
      label: 'Google SEO & Analytics',
      shortLabel: 'SEO & GA4',
      icon: Globe,
      canView: access.canViewWebsiteSection('seo'),
      canEdit: access.canEditWebsiteSection('seo'),
    },
    ...(access.isSuperAdmin
      ? [
          {
            id: 'email_recovery' as StudioTabId,
            label: 'Email & Password Recovery',
            shortLabel: 'Email Setup',
            icon: Globe,
            canView: true,
            canEdit: true,
          },
          {
            id: 'team' as StudioTabId,
            label: 'Create User & Access Control',
            shortLabel: 'User Access',
            icon: ShieldCheck,
            canView: true,
            canEdit: true,
          },
        ]
      : []),
  ];

  const permittedTabs = allTabs.filter((t) => t.canView);
  const defaultTabId: StudioTabId =
    (initialSubTab && permittedTabs.some((t) => t.id === initialSubTab) ? initialSubTab : permittedTabs[0]?.id) ||
    'branding';

  const [subTab, setSubTab] = useState<StudioTabId>(defaultTabId);
  const [cms, setCms] = useState<WebsiteCmsConfig>(DEFAULT_WEBSITE_CMS_CONFIG);
  const [moduleSwitches, setModuleSwitches] = useState<Record<string, boolean>>({
    carRental: true,
    hireDriver: true,
    cityToCity: true,
    pickAndDrop: true,
    homeShifting: true,
  });
  const [dbPromos, setDbPromos] = useState<any[]>([]);
  const [dbPlans, setDbPlans] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [studioNotice, setStudioNotice] = useState<string | null>(null);

  // Pages & Legal editor state
  const [pagesMode, setPagesMode] = useState<'CUSTOM_PAGES' | 'LEGAL_DOCS'>('CUSTOM_PAGES');
  const [activeLegalKey, setActiveLegalKey] = useState<'terms' | 'privacy' | 'listing' | 'safety'>('privacy');
  const [selectedPageId, setSelectedPageId] = useState<string>('page-about-us');

  // New Promo creator state
  const [promoForm, setPromoForm] = useState({
    code: '',
    discountType: 'PERCENT' as 'PERCENT' | 'FIXED',
    discountValue: 20,
    extraDurationDays: 0,
    maxUses: 200,
    targetRole: 'ALL',
    expiresAt: '',
    allowedPlanIds: [] as string[],
  });

  useEffect(() => {
    if (!permittedTabs.some((t) => t.id === subTab) && permittedTabs[0]) {
      setSubTab(permittedTabs[0].id);
    }
  }, [permittedTabs, subTab]);

  const flash = (msg: string) => {
    setStudioNotice(msg);
    onNotice?.(msg);
    setTimeout(() => setStudioNotice(null), 4500);
  };

  const loadAllCmsData = useCallback(async () => {
    setLoading(true);
    try {
      const [settingsRes, plansRes, promosRes] = await Promise.all([
        fetch(`/api/settings?t=${Date.now()}`, { cache: 'no-store', credentials: 'include' })
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null),
        fetch(`/api/admin/plans?includeInactive=true&t=${Date.now()}`, {
          cache: 'no-store',
          credentials: 'include',
        })
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null),
        fetch(`/api/admin/promos?t=${Date.now()}`, { cache: 'no-store', credentials: 'include' })
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null),
      ]);

      if (settingsRes?.settings) {
        const normalized = normalizeWebsiteCmsConfig(
          settingsRes.settings.websiteCmsConfig ?? null,
          settingsRes.settings.promoAnnouncement ?? null
        );
        setCms(normalized);
        if (normalized.customPages[0] && !normalized.customPages.some((p) => p.id === selectedPageId)) {
          setSelectedPageId(normalized.customPages[0].id);
        }
        if (settingsRes.settings.moduleSwitches && typeof settingsRes.settings.moduleSwitches === 'object') {
          setModuleSwitches((prev) => ({ ...prev, ...settingsRes.settings.moduleSwitches }));
        }
      }
      if (plansRes?.success && Array.isArray(plansRes.plans)) {
        setDbPlans(plansRes.plans);
      }
      if (promosRes?.success && Array.isArray(promosRes.promos)) {
        setDbPromos(promosRes.promos);
      }
    } catch {}
    setLoading(false);
  }, [selectedPageId]);

  useEffect(() => {
    void loadAllCmsData();
  }, [loadAllCmsData]);

  const saveCmsSection = async (
    nextCms: WebsiteCmsConfig,
    sectionName: 'header' | 'footer' | 'announcement' | 'pages',
    successLabel: string
  ) => {
    setSaving(true);
    try {
      const res = await fetch('/api/settings', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          websiteCmsConfig: nextCms,
          websiteCmsSection: sectionName,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        flash(`⚠️ ${data?.error || 'Could not save changes to PostgreSQL.'}`);
      } else {
        setCms(nextCms);
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('gorido_website_cms_updated', { detail: nextCms }));
        }
        flash(`✅ ${successLabel}`);
      }
    } catch {
      flash('⚠️ Network error while saving Website Management settings.');
    }
    setSaving(false);
  };

  const uploadBadgeIcon = async (file: File, onUrl: (url: string) => void) => {
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('folder', 'safarpk/profiles');
      const res = await fetch('/api/upload', {
        method: 'POST',
        credentials: 'include',
        body: fd,
      });
      const data = await res.json().catch(() => null);
      const url = data?.secureUrl || data?.url;
      if (res.ok && url) {
        onUrl(String(url));
        flash('✓ Icon uploaded! Click Save to publish.');
      } else {
        flash(`⚠️ Upload failed: ${data?.error || res.status}`);
      }
    } catch {
      flash('⚠️ Network error uploading icon.');
    }
  };

  const addPageLinkToHeader = async (page: CustomCmsPage) => {
    if (!access.canEditWebsiteSection('header')) {
      flash('🔒 You need Header Edit permission to add links directly to the Header.');
      return;
    }
    const href = `/p/${cleanCmsSlug(page.slug)}`;
    if (cms.header.desktopNavItems.some((i) => i.href === href)) {
      flash(`ℹ️ "${page.title}" is already in the Desktop Header menu.`);
      return;
    }
    const newItem: CmsNavItem = {
      id: `nav-${Date.now()}`,
      labelEn: page.title.slice(0, 32),
      labelUr: page.title.slice(0, 32),
      href,
      iconKey: 'file',
      visible: true,
    };
    const nextCms: WebsiteCmsConfig = {
      ...cms,
      header: {
        ...cms.header,
        desktopNavItems: [...cms.header.desktopNavItems, newItem],
        mobileCustomLinks: [...cms.header.mobileCustomLinks, newItem],
      },
    };
    await saveCmsSection(nextCms, 'header', `Added "${page.title}" (${href}) to Desktop & Mobile Header!`);
  };

  const addPageLinkToFooter = async (page: CustomCmsPage) => {
    if (!access.canEditWebsiteSection('footer')) {
      flash('🔒 You need Footer Edit permission to add links directly to the Footer.');
      return;
    }
    const href = `/p/${cleanCmsSlug(page.slug)}`;
    const cols = [...cms.footer.columns];
    const targetIdx = cols.length - 1;
    if (targetIdx < 0) return;
    if (cols[targetIdx].links.some((l) => l.href === href)) {
      flash(`ℹ️ "${page.title}" is already in the Footer menu.`);
      return;
    }
    const nextLink: CmsFooterLink = {
      id: `fl-${Date.now()}`,
      labelEn: page.title.slice(0, 40),
      labelUr: page.title.slice(0, 40),
      href,
      visible: true,
    };
    cols[targetIdx] = {
      ...cols[targetIdx],
      links: [...cols[targetIdx].links, nextLink],
    };
    const nextCms: WebsiteCmsConfig = {
      ...cms,
      footer: {
        ...cms.footer,
        columns: cols,
      },
    };
    await saveCmsSection(nextCms, 'footer', `Added "${page.title}" (${href}) to Footer menu!`);
  };

  const handleCreatePromoInDb = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!access.canEditWebsiteSection('promos')) return;
    const cleanCode = promoForm.code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    if (cleanCode.length < 2) {
      flash('⚠️ Enter a valid promo code (at least 2 letters/numbers).');
      return;
    }
    setSaving(true);
    try {
      const res = await fetch('/api/admin/promos', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: cleanCode,
          discountType: promoForm.discountType,
          discountValue: Number(promoForm.discountValue),
          extraDurationDays: Number(promoForm.extraDurationDays || 0),
          maxUses: Number(promoForm.maxUses || 200),
          targetRole: promoForm.targetRole,
          expiresAt: promoForm.expiresAt || undefined,
          allowedPlanIds: promoForm.allowedPlanIds,
          isActive: true,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        flash(`⚠️ ${data?.error || 'Could not create promo code.'}`);
      } else {
        setPromoForm({
          code: '',
          discountType: 'PERCENT',
          discountValue: 20,
          extraDurationDays: 0,
          maxUses: 200,
          targetRole: 'ALL',
          expiresAt: '',
          allowedPlanIds: [],
        });
        await loadAllCmsData();
        flash(
          `✅ Coupon "${cleanCode}" created! ${
            promoForm.allowedPlanIds.length > 0
              ? `Strictly locked to ${promoForm.allowedPlanIds.length} selected package(s).`
              : 'Eligible across matching packages.'
          }`
        );
      }
    } catch {
      flash('⚠️ Network error creating promo code.');
    }
    setSaving(false);
  };

  const handleToggleDbPromo = async (promo: any) => {
    if (!access.canEditWebsiteSection('promos')) return;
    await fetch('/api/admin/promos', {
      method: 'PATCH',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: promo.id, isActive: !promo.is_active }),
    }).catch(() => {});
    await loadAllCmsData();
  };

  const handleDeleteDbPromo = async (promo: any) => {
    if (!access.canEditWebsiteSection('promos')) return;
    if (!confirm(`Delete coupon "${promo.code}"?`)) return;
    await fetch(`/api/admin/promos?id=${encodeURIComponent(promo.id)}`, {
      method: 'DELETE',
      credentials: 'include',
    }).catch(() => {});
    await loadAllCmsData();
    flash(`✅ Coupon "${promo.code}" deleted.`);
  };

  if (permittedTabs.length === 0) {
    return (
      <div className="rido-card p-8 text-center space-y-2">
        <Lock className="w-8 h-8 text-[var(--mut)] mx-auto" />
        <h3 className="font-heading font-extrabold text-base text-[var(--ink)]">
          No Website Management Modules Assigned
        </h3>
        <p className="text-xs text-[var(--mut)]">
          Ask your Super Administrator to grant View or Edit access to Website Management modules.
        </p>
      </div>
    );
  }

  const activeTabSpec = permittedTabs.find((t) => t.id === subTab) || permittedTabs[0];
  const isReadOnlyCurrent = !activeTabSpec.canEdit;

  return (
    <div className="space-y-5">
      {/* Studio Top Banner + Shopify-Style Sub-Navigation */}
      <div className="rido-card p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[var(--mint)] text-[var(--a)] text-[11px] font-heading font-extrabold">
              <Globe className="w-3.5 h-3.5" />
              <span>SHOPIFY-STYLE WEBSITE MANAGEMENT STUDIO</span>
            </div>
            <h2 className="font-heading font-extrabold text-lg sm:text-2xl text-[var(--ink)] mt-1">
              Operate Your Entire Website From One Place
            </h2>
            <p className="text-xs text-[var(--mut)]">
              Manage Brand &amp; Logos, Announcement &amp; Package Coupons, Desktop/Mobile Header, Footer Menus, Social Handles, Payment Icons, Custom Pages &amp; Policies live in PostgreSQL.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isReadOnlyCurrent && (
              <span className="h-9 px-3 rounded-xl bg-amber-500/15 border border-amber-500/35 text-amber-700 text-xs font-heading font-bold inline-flex items-center gap-1.5">
                <Eye className="w-3.5 h-3.5" />
                <span>View-Only Mode</span>
              </span>
            )}
            <Link
              href="/"
              target="_blank"
              className="h-9 px-3.5 rounded-xl bg-[var(--bg)] hover:border-[var(--a)] border border-[var(--line)] text-xs font-heading font-bold text-[var(--ink)] inline-flex items-center gap-1.5"
            >
              <ExternalLink className="w-3.5 h-3.5 text-[var(--a)]" />
              <span>View Live Website</span>
            </Link>
          </div>
        </div>

        {/* Horizontal Pill Sub-Navigation (Responsive Desktop + Mobile App Scroll) */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 border-t border-[var(--line)] pt-3">
          {permittedTabs.map((t) => {
            const Icon = t.icon;
            const active = subTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id)}
                className={`h-10 px-3.5 rounded-xl text-xs font-heading font-bold inline-flex items-center gap-2 whitespace-nowrap transition cursor-pointer shrink-0 border ${
                  active
                    ? 'bg-[var(--g)] text-white border-[var(--a)] shadow-2xs'
                    : 'bg-[var(--bg)] text-[var(--ink)] border-[var(--line)] hover:border-[var(--a)]/50'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">{t.label}</span>
                <span className="sm:hidden">{t.shortLabel}</span>
                {!t.canEdit && (
                  <span
                    className={`text-[9px] px-1.5 py-0.5 rounded font-extrabold ${
                      active ? 'bg-white/20 text-white' : 'bg-amber-500/15 text-amber-700'
                    }`}
                  >
                    VIEW
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {studioNotice && (
        <div className="p-3.5 rounded-2xl bg-[var(--mint)] border border-[var(--a)]/35 text-xs font-bold text-[var(--ink)] flex items-center justify-between">
          <span>{studioNotice}</span>
          <button type="button" onClick={() => setStudioNotice(null)} className="cursor-pointer">
            ✕
          </button>
        </div>
      )}

      {/* ===================================================================== */}
      {/* 1. BRAND & LOGOS                                                      */}
      {/* ===================================================================== */}
      {subTab === 'branding' && <AdminBrandingTab readOnly={!access.canEditWebsiteSection('branding')} />}

      {/* ===================================================================== */}
      {/* 2. ANNOUNCEMENT BAR, EFFECTS & COUPON AUTO-APPLY                      */}
      {/* ===================================================================== */}
      {subTab === 'announcement' && (
        <div className="rido-card p-5 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[var(--line)]">
            <div>
              <h3 className="font-heading font-extrabold text-lg text-[var(--ink)]">
                Live Announcement Bar, Theme Effects &amp; Click-to-Copy Coupon
              </h3>
              <p className="text-xs text-[var(--mut)]">
                Publish news, flash offers, CTA links, and package-specific coupon codes. When a user clicks the coupon chip, it copies to clipboard and auto-applies ONLY on its eligible subscription package!
              </p>
            </div>
            <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
              <input
                type="checkbox"
                disabled={isReadOnlyCurrent}
                checked={cms.announcementBar.enabled}
                onChange={(e) =>
                  setCms((prev) => ({
                    ...prev,
                    announcementBar: { ...prev.announcementBar, enabled: e.target.checked },
                  }))
                }
                className="w-5 h-5 accent-gr-text cursor-pointer"
              />
              <span className="font-heading font-extrabold text-xs text-[var(--ink)]">
                {cms.announcementBar.enabled ? 'LIVE ON WEBSITE' : 'HIDDEN (OFF)'}
              </span>
            </label>
          </div>

          {/* Live Interactive Preview */}
          <div className="space-y-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--mut)]">
              Live Top Bar Preview
            </span>
            <div
              style={
                cms.announcementBar.theme === 'CUSTOM'
                  ? {
                      backgroundColor: cms.announcementBar.customBgHex,
                      color: cms.announcementBar.customTextHex,
                    }
                  : undefined
              }
              className={`rounded-2xl px-4 py-3 text-xs flex flex-wrap items-center justify-between gap-2 ${
                cms.announcementBar.theme === 'GOLD'
                  ? 'bg-gradient-to-r from-[#5C4100] via-[#8A5B00] to-[#B47800] text-white'
                  : cms.announcementBar.theme === 'MIDNIGHT'
                  ? 'bg-gradient-to-r from-[#0B1220] via-[#131F35] to-[#151F36] text-white'
                  : cms.announcementBar.theme === 'VIOLET'
                  ? 'bg-gradient-to-r from-[#3B1578] via-[#5B21B6] to-[#6D28D9] text-white'
                  : cms.announcementBar.theme === 'CRIMSON'
                  ? 'bg-gradient-to-r from-[#7F1D1D] via-[#B91C1C] to-[#991B1B] text-white'
                  : cms.announcementBar.theme === 'OCEAN'
                  ? 'bg-gradient-to-r from-[#0C4A6E] via-[#0271A9] to-[#0369A1] text-white'
                  : cms.announcementBar.theme === 'EMERALD'
                  ? 'bg-gradient-to-r from-gr-fill-hover via-gr-fill to-[#22345C] text-white'
                  : ''
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                {cms.announcementBar.badge && (
                  <span className="px-2.5 py-0.5 rounded-full bg-white/20 font-extrabold text-[10px] uppercase">
                    {cms.announcementBar.badge}
                  </span>
                )}
                <span className="truncate">
                  <strong>{cms.announcementBar.heading}</strong>
                  {cms.announcementBar.heading && cms.announcementBar.message ? ' — ' : ''}
                  {cms.announcementBar.message}
                </span>
              </div>
              <div className="flex items-center gap-2">
                {cms.announcementBar.couponCode && (
                  <span className="keep-light px-2.5 py-1 rounded-full bg-[#FFF1D6] text-[#5C4100] font-mono font-extrabold text-[11px] inline-flex items-center gap-1">
                    <Copy className="w-3 h-3" />
                    <span>{cms.announcementBar.couponCode}</span>
                  </span>
                )}
                {cms.announcementBar.linkText && (
                  <span className="px-2.5 py-1 rounded-full bg-white/15 font-bold text-[11px]">
                    {cms.announcementBar.linkText} →
                  </span>
                )}
              </div>
            </div>
          </div>

          <fieldset disabled={isReadOnlyCurrent} className="space-y-4 disabled:opacity-70">
            {/* Theme, Effect & Placement Scope */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="text-xs font-bold text-[var(--ink)] block mb-1">Color Theme</label>
                <select
                  value={cms.announcementBar.theme}
                  onChange={(e) =>
                    setCms((prev) => ({
                      ...prev,
                      announcementBar: {
                        ...prev.announcementBar,
                        theme: e.target.value as AnnouncementThemeCode,
                      },
                    }))
                  }
                  className="w-full h-10 px-3 rounded-xl bg-[var(--bg)] border border-[var(--line)] text-xs font-bold text-[var(--ink)]"
                >
                  <option value="EMERALD">GoRido Emerald Green</option>
                  <option value="GOLD">Royal Gold Flash</option>
                  <option value="MIDNIGHT">Midnight Executive Dark</option>
                  <option value="OCEAN">Ocean Blue</option>
                  <option value="VIOLET">Royal Violet</option>
                  <option value="CRIMSON">Crimson Urgent</option>
                  <option value="CUSTOM">Custom Hex Colors</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-bold text-[var(--ink)] block mb-1">Animation / Visual Effect</label>
                <select
                  value={cms.announcementBar.effect}
                  onChange={(e) =>
                    setCms((prev) => ({
                      ...prev,
                      announcementBar: {
                        ...prev.announcementBar,
                        effect: e.target.value as AnnouncementEffectCode,
                      },
                    }))
                  }
                  className="w-full h-10 px-3 rounded-xl bg-[var(--bg)] border border-[var(--line)] text-xs font-bold text-[var(--ink)]"
                >
                  <option value="STATIC">Clean Static Strip</option>
                  <option value="MARQUEE">Scrolling News Ticker (Marquee)</option>
                  <option value="PULSE_GLOW">Subtle Glow &amp; Pulse Badge</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-bold text-[var(--ink)] block mb-1">Where to Display</label>
                <select
                  value={cms.announcementBar.scope}
                  onChange={(e) =>
                    setCms((prev) => ({
                      ...prev,
                      announcementBar: {
                        ...prev.announcementBar,
                        scope: e.target.value as AnnouncementScopeCode,
                      },
                    }))
                  }
                  className="w-full h-10 px-3 rounded-xl bg-[var(--bg)] border border-[var(--line)] text-xs font-bold text-[var(--ink)]"
                >
                  <option value="ALL_PAGES">All Public &amp; Partner Pages</option>
                  <option value="HOME_ONLY">Home Page Only (/)</option>
                </select>
              </div>
            </div>

            {cms.announcementBar.theme === 'CUSTOM' && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-[var(--ink)] block mb-1">Custom Background Hex</label>
                  <input
                    type="color"
                    value={cms.announcementBar.customBgHex}
                    onChange={(e) =>
                      setCms((prev) => ({
                        ...prev,
                        announcementBar: { ...prev.announcementBar, customBgHex: e.target.value },
                      }))
                    }
                    className="h-10 w-full rounded-xl bg-[var(--bg)] border border-[var(--line)] p-1"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-[var(--ink)] block mb-1">Custom Text Hex</label>
                  <input
                    type="color"
                    value={cms.announcementBar.customTextHex}
                    onChange={(e) =>
                      setCms((prev) => ({
                        ...prev,
                        announcementBar: { ...prev.announcementBar, customTextHex: e.target.value },
                      }))
                    }
                    className="h-10 w-full rounded-xl bg-[var(--bg)] border border-[var(--line)] p-1"
                  />
                </div>
              </div>
            )}

            {/* Badge, Heading & Message */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="text-xs font-bold text-[var(--ink)] block mb-1">Badge Pill (Optional)</label>
                <input
                  type="text"
                  value={cms.announcementBar.badge}
                  onChange={(e) =>
                    setCms((prev) => ({
                      ...prev,
                      announcementBar: { ...prev.announcementBar, badge: e.target.value },
                    }))
                  }
                  placeholder="LIMITED OFFER"
                  className="w-full h-10 px-3 rounded-xl bg-[var(--bg)] border border-[var(--line)] text-xs font-bold text-[var(--ink)]"
                />
              </div>
              <div className="md:col-span-2">
                <label className="text-xs font-bold text-[var(--ink)] block mb-1">Headline</label>
                <input
                  type="text"
                  value={cms.announcementBar.heading}
                  onChange={(e) =>
                    setCms((prev) => ({
                      ...prev,
                      announcementBar: { ...prev.announcementBar, heading: e.target.value },
                    }))
                  }
                  placeholder="e.g. 50% Off Partner Fleet Launch Pass!"
                  className="w-full h-10 px-3 rounded-xl bg-[var(--bg)] border border-[var(--line)] text-xs font-bold text-[var(--ink)]"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-[var(--ink)] block mb-1">Announcement Details / News Text</label>
              <input
                type="text"
                value={cms.announcementBar.message}
                onChange={(e) =>
                  setCms((prev) => ({
                    ...prev,
                    announcementBar: { ...prev.announcementBar, message: e.target.value },
                  }))
                }
                placeholder="Click the coupon to copy & auto-apply on your eligible subscription package."
                className="w-full h-10 px-3 rounded-xl bg-[var(--bg)] border border-[var(--line)] text-xs text-[var(--ink)]"
              />
            </div>

            {/* CTA Link & Click-to-Copy Coupon */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
              <div className="p-4 rounded-2xl bg-[var(--bg)] border border-[var(--line)] space-y-2.5">
                <span className="font-heading font-extrabold text-xs text-[var(--ink)] block">
                  1. Clickable CTA Button / Link (Optional)
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={cms.announcementBar.linkText}
                    onChange={(e) =>
                      setCms((prev) => ({
                        ...prev,
                        announcementBar: { ...prev.announcementBar, linkText: e.target.value },
                      }))
                    }
                    placeholder="Button text (e.g. View Plans)"
                    className="h-10 px-3 rounded-xl bg-[var(--card)] border border-[var(--line)] text-xs text-[var(--ink)]"
                  />
                  <input
                    type="text"
                    value={cms.announcementBar.linkHref}
                    onChange={(e) =>
                      setCms((prev) => ({
                        ...prev,
                        announcementBar: { ...prev.announcementBar, linkHref: e.target.value },
                      }))
                    }
                    placeholder="/subscription or https://..."
                    className="h-10 px-3 rounded-xl bg-[var(--card)] border border-[var(--line)] text-xs text-[var(--ink)]"
                  />
                </div>
                <label className="inline-flex items-center gap-2 text-xs text-[var(--mut)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={cms.announcementBar.dismissible}
                    onChange={(e) =>
                      setCms((prev) => ({
                        ...prev,
                        announcementBar: { ...prev.announcementBar, dismissible: e.target.checked },
                      }))
                    }
                  />
                  <span>Allow visitors to close (×) announcement for their current session</span>
                </label>
              </div>

              <div className="p-4 rounded-2xl bg-[var(--bg)] border border-[var(--line)] space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-heading font-extrabold text-xs text-[var(--ink)]">
                    2. Click-to-Copy &amp; Package Auto-Apply Coupon
                  </span>
                  {access.canViewWebsiteSection('promos') && (
                    <button
                      type="button"
                      onClick={() => setSubTab('promos')}
                      className="text-[11px] font-bold text-[var(--a)] hover:underline cursor-pointer"
                    >
                      Manage Package Coupons →
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={cms.announcementBar.couponCode}
                    onChange={(e) =>
                      setCms((prev) => ({
                        ...prev,
                        announcementBar: { ...prev.announcementBar, couponCode: e.target.value },
                      }))
                    }
                    className="h-10 px-3 rounded-xl bg-[var(--card)] border border-[var(--line)] text-xs font-mono font-bold text-[var(--ink)]"
                  >
                    <option value="">-- No Coupon Attached --</option>
                    {dbPromos
                      .filter((p) => p.is_active !== false)
                      .map((p) => (
                        <option key={p.id} value={p.code}>
                          {p.code} ({p.discount_type === 'PERCENT' ? `${p.discount_value}%` : `Rs ${p.discount_value}`})
                          {Array.isArray(p.allowed_plan_ids) && p.allowed_plan_ids.length > 0
                            ? ` · ${p.allowed_plan_ids.length} pkg`
                            : ' · All pkgs'}
                        </option>
                      ))}
                  </select>
                  <input
                    type="text"
                    value={cms.announcementBar.couponLabel}
                    onChange={(e) =>
                      setCms((prev) => ({
                        ...prev,
                        announcementBar: { ...prev.announcementBar, couponLabel: e.target.value },
                      }))
                    }
                    placeholder="Copy & Auto-Apply"
                    className="h-10 px-3 rounded-xl bg-[var(--card)] border border-[var(--line)] text-xs text-[var(--ink)]"
                  />
                </div>
                <p className="text-[11px] text-[var(--mut)] leading-snug">
                  Clicking copies the code and auto-applies it ONLY when the user selects the package(s) allowed for that coupon. Other packages will reject it automatically.
                </p>
              </div>
            </div>
          </fieldset>

          {!isReadOnlyCurrent && (
            <div className="flex justify-end pt-2 border-t border-[var(--line)]">
              <button
                type="button"
                disabled={saving}
                onClick={() =>
                  void saveCmsSection(cms, 'announcement', 'Announcement Bar & Coupon settings published live!')
                }
                className="h-11 px-6 rounded-2xl bg-[var(--g)] hover:opacity-95 text-white font-heading font-extrabold text-xs inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <Save className="w-4 h-4" />
                <span>{saving ? 'Publishing...' : 'Save & Publish Announcement Bar'}</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* ===================================================================== */}
      {/* 3. HEADER BUILDER (DESKTOP & MOBILE)                                  */}
      {/* ===================================================================== */}
      {subTab === 'header' && (
        <div className="rido-card p-5 sm:p-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[var(--line)]">
            <div>
              <h3 className="font-heading font-extrabold text-lg text-[var(--ink)]">
                Desktop &amp; Mobile Header Navigation Builder
              </h3>
              <p className="text-xs text-[var(--mut)]">
                Reorder, rename (English + Roman Urdu), hide/show, or add custom page links to your Desktop top bar and Mobile app drawer.
              </p>
            </div>
            {!isReadOnlyCurrent && (
              <button
                type="button"
                disabled={saving}
                onClick={() => void saveCmsSection(cms, 'header', 'Desktop & Mobile Header navigation updated live!')}
                className="h-10 px-5 rounded-2xl bg-[var(--g)] text-white font-heading font-extrabold text-xs inline-flex items-center gap-2 cursor-pointer shrink-0"
              >
                <Save className="w-4 h-4" />
                <span>{saving ? 'Saving...' : 'Save Header Live'}</span>
              </button>
            )}
          </div>

          <fieldset disabled={isReadOnlyCurrent} className="space-y-6 disabled:opacity-70">
            {/* Desktop Primary Navigation Links */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="font-heading font-bold text-sm text-[var(--ink)]">
                  1. Desktop Top Menu Links ({cms.header.desktopNavItems.length})
                </h4>
                <button
                  type="button"
                  onClick={() =>
                    setCms((prev) => ({
                      ...prev,
                      header: {
                        ...prev.header,
                        desktopNavItems: [
                          ...prev.header.desktopNavItems,
                          {
                            id: `nav-${Date.now()}`,
                            labelEn: 'About Us',
                            labelUr: 'Taaruf',
                            href: '/p/about-us',
                            iconKey: 'file',
                            visible: true,
                          },
                        ],
                      },
                    }))
                  }
                  className="h-8 px-3 rounded-xl bg-[var(--mint)] text-[var(--a)] font-heading font-bold text-xs inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Menu Link</span>
                </button>
              </div>

              <div className="space-y-2">
                {cms.header.desktopNavItems.map((item, idx) => (
                  <div
                    key={item.id}
                    className="p-3 rounded-2xl bg-[var(--bg)] border border-[var(--line)] grid grid-cols-1 sm:grid-cols-12 gap-2 items-center"
                  >
                    <div className="sm:col-span-3">
                      <label className="text-[10px] text-[var(--mut)] font-bold block">Label (English)</label>
                      <input
                        type="text"
                        value={item.labelEn}
                        onChange={(e) => {
                          const list = [...cms.header.desktopNavItems];
                          list[idx] = { ...item, labelEn: e.target.value };
                          setCms({ ...cms, header: { ...cms.header, desktopNavItems: list } });
                        }}
                        className="w-full h-9 px-2.5 rounded-xl bg-[var(--card)] border border-[var(--line)] text-xs font-bold text-[var(--ink)]"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="text-[10px] text-[var(--mut)] font-bold block">Label (Urdu)</label>
                      <input
                        type="text"
                        value={item.labelUr}
                        onChange={(e) => {
                          const list = [...cms.header.desktopNavItems];
                          list[idx] = { ...item, labelUr: e.target.value };
                          setCms({ ...cms, header: { ...cms.header, desktopNavItems: list } });
                        }}
                        className="w-full h-9 px-2.5 rounded-xl bg-[var(--card)] border border-[var(--line)] text-xs text-[var(--ink)]"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <label className="text-[10px] text-[var(--mut)] font-bold block">URL / Page Link</label>
                      <input
                        type="text"
                        disabled={Boolean(item.systemKey)}
                        value={item.href}
                        onChange={(e) => {
                          const list = [...cms.header.desktopNavItems];
                          list[idx] = { ...item, href: e.target.value };
                          setCms({ ...cms, header: { ...cms.header, desktopNavItems: list } });
                        }}
                        className="w-full h-9 px-2.5 rounded-xl bg-[var(--card)] border border-[var(--line)] text-xs font-mono text-[var(--ink)] disabled:opacity-60"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="text-[10px] text-[var(--mut)] font-bold block">Icon</label>
                      <select
                        value={item.iconKey}
                        onChange={(e) => {
                          const list = [...cms.header.desktopNavItems];
                          list[idx] = { ...item, iconKey: e.target.value as HeaderIconKey };
                          setCms({ ...cms, header: { ...cms.header, desktopNavItems: list } });
                        }}
                        className="w-full h-9 px-2 rounded-xl bg-[var(--card)] border border-[var(--line)] text-xs text-[var(--ink)]"
                      >
                        {HEADER_ICON_OPTIONS.map((ic) => (
                          <option key={ic.key} value={ic.key}>
                            {ic.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="sm:col-span-2 flex items-center justify-end gap-1 pt-3 sm:pt-0">
                      <label className="inline-flex items-center gap-1 text-xs font-bold text-[var(--ink)] mr-1 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={item.visible}
                          onChange={(e) => {
                            const list = [...cms.header.desktopNavItems];
                            list[idx] = { ...item, visible: e.target.checked };
                            setCms({ ...cms, header: { ...cms.header, desktopNavItems: list } });
                          }}
                        />
                        <span>Show</span>
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          if (idx === 0) return;
                          const list = [...cms.header.desktopNavItems];
                          [list[idx - 1], list[idx]] = [list[idx], list[idx - 1]];
                          setCms({ ...cms, header: { ...cms.header, desktopNavItems: list } });
                        }}
                        className="w-8 h-8 rounded-lg bg-[var(--card)] border border-[var(--line)] flex items-center justify-center cursor-pointer"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (idx >= cms.header.desktopNavItems.length - 1) return;
                          const list = [...cms.header.desktopNavItems];
                          [list[idx + 1], list[idx]] = [list[idx], list[idx + 1]];
                          setCms({ ...cms, header: { ...cms.header, desktopNavItems: list } });
                        }}
                        className="w-8 h-8 rounded-lg bg-[var(--card)] border border-[var(--line)] flex items-center justify-center cursor-pointer"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      {!item.systemKey && (
                        <button
                          type="button"
                          onClick={() =>
                            setCms({
                              ...cms,
                              header: {
                                ...cms.header,
                                desktopNavItems: cms.header.desktopNavItems.filter((x) => x.id !== item.id),
                              },
                            })
                          }
                          className="w-8 h-8 rounded-lg bg-rose-500/12 text-rose-600 flex items-center justify-center cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Mobile Drawer Extra Custom Links */}
            <div className="space-y-3 pt-2 border-t border-[var(--line)]">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="font-heading font-bold text-sm text-[var(--ink)]">
                    2. Mobile App Drawer Custom Links ({cms.header.mobileCustomLinks.length})
                  </h4>
                  <p className="text-[11px] text-[var(--mut)]">
                    All 5 active transport services automatically appear in the mobile drawer; add any extra pages or offers here.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setCms((prev) => ({
                      ...prev,
                      header: {
                        ...prev.header,
                        mobileCustomLinks: [
                          ...prev.header.mobileCustomLinks,
                          {
                            id: `mnav-${Date.now()}`,
                            labelEn: 'About GoRido',
                            labelUr: 'GoRido Taaruf',
                            href: '/p/about-us',
                            iconKey: 'file',
                            visible: true,
                          },
                        ],
                      },
                    }))
                  }
                  className="h-8 px-3 rounded-xl bg-[var(--mint)] text-[var(--a)] font-heading font-bold text-xs inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Mobile Link</span>
                </button>
              </div>

              {cms.header.mobileCustomLinks.map((mItem, idx) => (
                <div
                  key={mItem.id}
                  className="p-3 rounded-2xl bg-[var(--bg)] border border-[var(--line)] grid grid-cols-1 sm:grid-cols-10 gap-2 items-center"
                >
                  <input
                    type="text"
                    value={mItem.labelEn}
                    placeholder="English Label"
                    onChange={(e) => {
                      const list = [...cms.header.mobileCustomLinks];
                      list[idx] = { ...mItem, labelEn: e.target.value };
                      setCms({ ...cms, header: { ...cms.header, mobileCustomLinks: list } });
                    }}
                    className="sm:col-span-3 h-9 px-2.5 rounded-xl bg-[var(--card)] border border-[var(--line)] text-xs font-bold text-[var(--ink)]"
                  />
                  <input
                    type="text"
                    value={mItem.labelUr}
                    placeholder="Urdu Label"
                    onChange={(e) => {
                      const list = [...cms.header.mobileCustomLinks];
                      list[idx] = { ...mItem, labelUr: e.target.value };
                      setCms({ ...cms, header: { ...cms.header, mobileCustomLinks: list } });
                    }}
                    className="sm:col-span-3 h-9 px-2.5 rounded-xl bg-[var(--card)] border border-[var(--line)] text-xs text-[var(--ink)]"
                  />
                  <input
                    type="text"
                    value={mItem.href}
                    placeholder="/p/about-us"
                    onChange={(e) => {
                      const list = [...cms.header.mobileCustomLinks];
                      list[idx] = { ...mItem, href: e.target.value };
                      setCms({ ...cms, header: { ...cms.header, mobileCustomLinks: list } });
                    }}
                    className="sm:col-span-3 h-9 px-2.5 rounded-xl bg-[var(--card)] border border-[var(--line)] text-xs font-mono text-[var(--ink)]"
                  />
                  <div className="sm:col-span-1 flex justify-end">
                    <button
                      type="button"
                      onClick={() =>
                        setCms({
                          ...cms,
                          header: {
                            ...cms.header,
                            mobileCustomLinks: cms.header.mobileCustomLinks.filter((x) => x.id !== mItem.id),
                          },
                        })
                      }
                      className="w-8 h-8 rounded-lg bg-rose-500/12 text-rose-600 flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Header CTA Button & Utility Toggles */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-[var(--line)]">
              <div className="p-4 rounded-2xl bg-[var(--bg)] border border-[var(--line)] space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-heading font-bold text-xs text-[var(--ink)]">
                    3. Primary Header CTA Button
                  </span>
                  <label className="inline-flex items-center gap-1.5 text-xs font-bold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={cms.header.ctaButton.visible}
                      onChange={(e) =>
                        setCms({
                          ...cms,
                          header: {
                            ...cms.header,
                            ctaButton: { ...cms.header.ctaButton, visible: e.target.checked },
                          },
                        })
                      }
                    />
                    <span>Visible</span>
                  </label>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="text"
                    value={cms.header.ctaButton.labelEn}
                    onChange={(e) =>
                      setCms({
                        ...cms,
                        header: {
                          ...cms.header,
                          ctaButton: { ...cms.header.ctaButton, labelEn: e.target.value },
                        },
                      })
                    }
                    placeholder="Earn with GoRido"
                    className="h-9 px-2.5 rounded-xl bg-[var(--card)] border border-[var(--line)] text-xs font-bold text-[var(--ink)]"
                  />
                  <input
                    type="text"
                    value={cms.header.ctaButton.labelUr}
                    onChange={(e) =>
                      setCms({
                        ...cms,
                        header: {
                          ...cms.header,
                          ctaButton: { ...cms.header.ctaButton, labelUr: e.target.value },
                        },
                      })
                    }
                    placeholder="GoRido se kamayein"
                    className="h-9 px-2.5 rounded-xl bg-[var(--card)] border border-[var(--line)] text-xs text-[var(--ink)]"
                  />
                  <input
                    type="text"
                    value={cms.header.ctaButton.href}
                    onChange={(e) =>
                      setCms({
                        ...cms,
                        header: {
                          ...cms.header,
                          ctaButton: { ...cms.header.ctaButton, href: e.target.value },
                        },
                      })
                    }
                    placeholder="/register"
                    className="h-9 px-2.5 rounded-xl bg-[var(--card)] border border-[var(--line)] text-xs font-mono text-[var(--ink)]"
                  />
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-[var(--bg)] border border-[var(--line)] space-y-2.5">
                <span className="font-heading font-bold text-xs text-[var(--ink)] block">
                  4. Header Controls &amp; Behaviour Switches
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  {(
                    [
                      ['sticky', 'Sticky Header on Scroll'],
                      ['showCountrySelector', 'Show Country Picker'],
                      ['showCurrencySelector', 'Show Currency Picker'],
                      ['showLanguageToggle', 'Show EN / Urdu Switch'],
                      ['showThemeToggle', 'Show Dark / Light Switch'],
                      ['showInstallAppPrompt', 'Show Install App Button'],
                    ] as const
                  ).map(([key, label]) => {
                    const checked =
                      key === 'sticky'
                        ? cms.header.sticky
                        : cms.header.controls[key as keyof typeof cms.header.controls];
                    return (
                      <label key={key} className="inline-flex items-center gap-2 text-[var(--ink)] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            if (key === 'sticky') {
                              setCms({ ...cms, header: { ...cms.header, sticky: e.target.checked } });
                            } else {
                              setCms({
                                ...cms,
                                header: {
                                  ...cms.header,
                                  controls: { ...cms.header.controls, [key]: e.target.checked },
                                },
                              });
                            }
                          }}
                        />
                        <span>{label}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            </div>
          </fieldset>
        </div>
      )}

      {/* ===================================================================== */}
      {/* 4. FOOTER MENUS, SOCIAL MEDIA HANDLES & PAYMENT INTEGRATION ICONS     */}
      {/* ===================================================================== */}
      {subTab === 'footer' && (
        <div className="rido-card p-5 sm:p-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[var(--line)]">
            <div>
              <h3 className="font-heading font-extrabold text-lg text-[var(--ink)]">
                Footer Menus, Social Media Handles &amp; Payment Integration Icons
              </h3>
              <p className="text-xs text-[var(--mut)]">
                Customize every footer column &amp; page link, add your official social media URLs, toggle payment integration badges, and edit copyright notes.
              </p>
            </div>
            {!isReadOnlyCurrent && (
              <button
                type="button"
                disabled={saving}
                onClick={() =>
                  void saveCmsSection(cms, 'footer', 'Footer Menus, Social Handles & Payment Icons published live!')
                }
                className="h-10 px-5 rounded-2xl bg-[var(--g)] text-white font-heading font-extrabold text-xs inline-flex items-center gap-2 cursor-pointer shrink-0"
              >
                <Save className="w-4 h-4" />
                <span>{saving ? 'Saving...' : 'Save Footer Live'}</span>
              </button>
            )}
          </div>

          <fieldset disabled={isReadOnlyCurrent} className="space-y-6 disabled:opacity-70">
            {/* A. Brand Summary & Bottom Copyright Bar */}
            <div className="p-4 rounded-2xl bg-[var(--bg)] border border-[var(--line)] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="font-heading font-bold text-sm text-[var(--ink)]">
                  1. Footer Bio &amp; Bottom Copyright Bar
                </h4>
                <div className="flex items-center gap-4 text-xs font-bold">
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={cms.footer.visibleOnDesktop}
                      onChange={(e) =>
                        setCms({ ...cms, footer: { ...cms.footer, visibleOnDesktop: e.target.checked } })
                      }
                    />
                    <span>Show Desktop Footer</span>
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={cms.footer.showCompactOnMobile}
                      onChange={(e) =>
                        setCms({ ...cms, footer: { ...cms.footer, showCompactOnMobile: e.target.checked } })
                      }
                    />
                    <span>Show Compact Mobile Footer</span>
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-bold text-[var(--mut)] block mb-1">Lead Line (English)</label>
                  <input
                    type="text"
                    value={cms.footer.taglineLeadEn}
                    onChange={(e) =>
                      setCms({ ...cms, footer: { ...cms.footer, taglineLeadEn: e.target.value } })
                    }
                    className="w-full h-9 px-3 rounded-xl bg-[var(--card)] border border-[var(--line)] text-xs font-semibold text-[var(--ink)]"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-[var(--mut)] block mb-1">
                    Bottom-Right Tagline (Leave blank to hide)
                  </label>
                  <input
                    type="text"
                    value={cms.footer.bottomRightNote}
                    onChange={(e) =>
                      setCms({ ...cms, footer: { ...cms.footer, bottomRightNote: e.target.value } })
                    }
                    placeholder="Optional footer right-side note (leave blank to show Payment Icons here)"
                    className="w-full h-9 px-3 rounded-xl bg-[var(--card)] border border-[var(--line)] text-xs text-[var(--ink)]"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="text-[11px] font-bold text-[var(--mut)] block mb-1">
                    Footer Description (supports {'{brand}'} and {'{location}'})
                  </label>
                  <textarea
                    rows={2}
                    value={cms.footer.descriptionEn}
                    onChange={(e) =>
                      setCms({ ...cms, footer: { ...cms.footer, descriptionEn: e.target.value } })
                    }
                    className="w-full p-3 rounded-xl bg-[var(--card)] border border-[var(--line)] text-xs text-[var(--ink)]"
                  />
                </div>
              </div>
            </div>

            {/* B. Social Media Handles Manager */}
            <div className="p-4 rounded-2xl bg-[var(--bg)] border border-[var(--line)] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="font-heading font-bold text-sm text-[var(--ink)]">
                    2. Official Social Media Handles
                  </h4>
                  <p className="text-[11px] text-[var(--mut)]">
                    Paste your URL and check <strong>Show</strong> — active social icons immediately render in the footer.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <label className="inline-flex items-center gap-1.5 text-xs font-bold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={cms.footer.showSocialSection}
                      onChange={(e) =>
                        setCms({ ...cms, footer: { ...cms.footer, showSocialSection: e.target.checked } })
                      }
                    />
                    <span>Enable Social Icons</span>
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setCms({
                        ...cms,
                        footer: {
                          ...cms.footer,
                          socialLinks: [
                            ...cms.footer.socialLinks,
                            {
                              id: `soc-${Date.now()}`,
                              platform: 'custom',
                              label: 'Social Channel',
                              url: '',
                              visible: true,
                            },
                          ],
                        },
                      })
                    }
                    className="h-8 px-2.5 rounded-xl bg-[var(--mint)] text-[var(--a)] text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Handle</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {cms.footer.socialLinks.map((soc, idx) => {
                  const pMeta = SOCIAL_PLATFORMS.find((p) => p.code === soc.platform) || SOCIAL_PLATFORMS[0];
                  return (
                    <div
                      key={soc.id}
                      className="p-2.5 rounded-xl bg-[var(--card)] border border-[var(--line)] flex items-center gap-2"
                    >
                      <input
                        type="checkbox"
                        checked={soc.visible}
                        onChange={(e) => {
                          const list: CmsSocialHandle[] = [...cms.footer.socialLinks];
                          list[idx] = { ...soc, visible: e.target.checked };
                          setCms({ ...cms, footer: { ...cms.footer, socialLinks: list } });
                        }}
                        title="Show in footer"
                      />
                      <span
                        title={pMeta.label}
                        className="w-8 h-8 rounded-lg bg-gr-fill text-white flex items-center justify-center shrink-0"
                      >
                        {soc.customIconUrl ? (
                          <img src={soc.customIconUrl} alt={soc.label} className="w-4 h-4 object-contain" />
                        ) : (
                          <SocialPlatformIcon platform={soc.platform} className="w-4 h-4" />
                        )}
                      </span>
                      <select
                        value={soc.platform}
                        onChange={(e) => {
                          const code = e.target.value as SocialPlatformCode;
                          const label = SOCIAL_PLATFORMS.find((p) => p.code === code)?.label || soc.label;
                          const list: CmsSocialHandle[] = [...cms.footer.socialLinks];
                          list[idx] = { ...soc, platform: code, label };
                          setCms({ ...cms, footer: { ...cms.footer, socialLinks: list } });
                        }}
                        className="h-8 px-2 rounded-lg bg-[var(--bg)] border border-[var(--line)] text-xs font-bold text-[var(--ink)] w-36 shrink-0"
                      >
                        {SOCIAL_PLATFORMS.map((sp) => (
                          <option key={sp.code} value={sp.code}>
                            {sp.label}
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        value={soc.url}
                        placeholder={pMeta.placeholder}
                        onChange={(e) => {
                          const val = e.target.value;
                          const list: CmsSocialHandle[] = [...cms.footer.socialLinks];
                          list[idx] = {
                            ...soc,
                            url: val,
                            visible: val.trim() ? true : soc.visible,
                          };
                          setCms({ ...cms, footer: { ...cms.footer, socialLinks: list } });
                        }}
                        className="flex-1 min-w-0 h-8 px-2.5 rounded-lg bg-[var(--bg)] border border-[var(--line)] text-xs text-[var(--ink)]"
                      />
                      <label
                        title="Optional custom icon upload"
                        className="w-7 h-7 rounded-lg bg-[var(--bg)] border border-[var(--line)] flex items-center justify-center cursor-pointer shrink-0"
                      >
                        <Upload className="w-3.5 h-3.5 text-[var(--a)]" />
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) {
                              void uploadBadgeIcon(f, (url) => {
                                const list: CmsSocialHandle[] = [...cms.footer.socialLinks];
                                list[idx] = { ...soc, customIconUrl: url };
                                setCms({ ...cms, footer: { ...cms.footer, socialLinks: list } });
                              });
                            }
                            e.target.value = '';
                          }}
                        />
                      </label>
                      <button
                        type="button"
                        title="Remove handle"
                        onClick={() =>
                          setCms({
                            ...cms,
                            footer: {
                              ...cms.footer,
                              socialLinks: cms.footer.socialLinks.filter((x) => x.id !== soc.id),
                            },
                          })
                        }
                        className="text-rose-500 p-1 cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* C. Payment Integration Icons Strip */}
            <div className="p-4 rounded-2xl bg-[var(--bg)] border border-[var(--line)] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="font-heading font-bold text-sm text-[var(--ink)]">
                    3. Payment Method &amp; Gateway Integration Icons
                  </h4>
                  <p className="text-[11px] text-[var(--mut)]">
                    Turn on the master switch whenever you want payment badges shown in the footer, and toggle individual payment channels or upload custom gateway icons.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <label className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[var(--a)] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={cms.footer.showPaymentIcons}
                      onChange={(e) =>
                        setCms({ ...cms, footer: { ...cms.footer, showPaymentIcons: e.target.checked } })
                      }
                    />
                    <span>Show Payment Icons Row in Footer</span>
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setCms({
                        ...cms,
                        footer: {
                          ...cms.footer,
                          paymentMethods: [
                            ...cms.footer.paymentMethods,
                            {
                              id: `pay-${Date.now()}`,
                              code: 'custom',
                              label: 'Custom Gateway',
                              visible: true,
                            },
                          ],
                        },
                      })
                    }
                    className="h-8 px-2.5 rounded-xl bg-[var(--mint)] text-[var(--a)] text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Custom Badge</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {cms.footer.paymentMethods.map((pm, idx) => (
                  <div
                    key={pm.id}
                    className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 ${
                      pm.visible
                        ? 'bg-[var(--mint)]/40 border-[var(--a)]/40'
                        : 'bg-[var(--card)] border-[var(--line)]'
                    }`}
                  >
                    <label className="flex items-center gap-2 min-w-0 flex-1 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={pm.visible}
                        onChange={(e) => {
                          const list: CmsPaymentBadge[] = [...cms.footer.paymentMethods];
                          list[idx] = { ...pm, visible: e.target.checked };
                          setCms({ ...cms, footer: { ...cms.footer, paymentMethods: list } });
                        }}
                      />
                      <input
                        type="text"
                        value={pm.label}
                        onChange={(e) => {
                          const list: CmsPaymentBadge[] = [...cms.footer.paymentMethods];
                          list[idx] = { ...pm, label: e.target.value };
                          setCms({ ...cms, footer: { ...cms.footer, paymentMethods: list } });
                        }}
                        className="min-w-0 flex-1 bg-transparent text-xs font-bold text-[var(--ink)] outline-none"
                      />
                    </label>

                    <div className="flex items-center gap-1 shrink-0">
                      <label
                        title="Upload custom badge icon"
                        className="w-7 h-7 rounded-lg bg-[var(--bg)] border border-[var(--line)] flex items-center justify-center cursor-pointer"
                      >
                        <Upload className="w-3.5 h-3.5 text-[var(--a)]" />
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) {
                              void uploadBadgeIcon(f, (url) => {
                                const list: CmsPaymentBadge[] = [...cms.footer.paymentMethods];
                                list[idx] = { ...pm, customIconUrl: url, visible: true };
                                setCms({ ...cms, footer: { ...cms.footer, paymentMethods: list } });
                              });
                            }
                            e.target.value = '';
                          }}
                        />
                      </label>
                      {pm.code === 'custom' && (
                        <button
                          type="button"
                          onClick={() =>
                            setCms({
                              ...cms,
                              footer: {
                                ...cms.footer,
                                paymentMethods: cms.footer.paymentMethods.filter((x) => x.id !== pm.id),
                              },
                            })
                          }
                          className="text-rose-500 p-1 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* D. Shopify-Style Footer Menu Columns & Links */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="font-heading font-bold text-sm text-[var(--ink)]">
                  4. Footer Navigation Columns &amp; Page Links
                </h4>
                <button
                  type="button"
                  onClick={() =>
                    setCms({
                      ...cms,
                      footer: {
                        ...cms.footer,
                        columns: [
                          ...cms.footer.columns,
                          {
                            id: `col-${Date.now()}`,
                            titleEn: 'Resources',
                            titleUr: 'Mazeed',
                            visible: true,
                            links: [
                              {
                                id: `fl-${Date.now()}`,
                                labelEn: 'About Us',
                                labelUr: 'Taaruf',
                                href: '/p/about-us',
                                visible: true,
                              },
                            ],
                          },
                        ],
                      },
                    })
                  }
                  className="h-8 px-3 rounded-xl bg-[var(--mint)] text-[var(--a)] text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Column</span>
                </button>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {cms.footer.columns.map((col, colIdx) => (
                  <div
                    key={col.id}
                    className="p-4 rounded-2xl bg-[var(--bg)] border border-[var(--line)] space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--line)]">
                      <div className="flex items-center gap-2 flex-1">
                        <input
                          type="checkbox"
                          checked={col.visible}
                          onChange={(e) => {
                            const cols: CmsFooterColumn[] = [...cms.footer.columns];
                            cols[colIdx] = { ...col, visible: e.target.checked };
                            setCms({ ...cms, footer: { ...cms.footer, columns: cols } });
                          }}
                        />
                        <input
                          type="text"
                          value={col.titleEn}
                          onChange={(e) => {
                            const cols: CmsFooterColumn[] = [...cms.footer.columns];
                            cols[colIdx] = {
                              ...col,
                              titleEn: e.target.value,
                              useDynamicBrandTitle: false,
                            };
                            setCms({ ...cms, footer: { ...cms.footer, columns: cols } });
                          }}
                          className="h-8 px-2.5 rounded-lg bg-[var(--card)] border border-[var(--line)] text-xs font-heading font-extrabold text-[var(--ink)] w-36"
                        />
                        <input
                          type="text"
                          value={col.titleUr}
                          placeholder="Urdu Title"
                          onChange={(e) => {
                            const cols: CmsFooterColumn[] = [...cms.footer.columns];
                            cols[colIdx] = { ...col, titleUr: e.target.value };
                            setCms({ ...cms, footer: { ...cms.footer, columns: cols } });
                          }}
                          className="h-8 px-2.5 rounded-lg bg-[var(--card)] border border-[var(--line)] text-xs text-[var(--ink)] w-28"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const cols: CmsFooterColumn[] = [...cms.footer.columns];
                          cols[colIdx] = {
                            ...col,
                            links: [
                              ...col.links,
                              {
                                id: `fl-${Date.now()}`,
                                labelEn: 'New Link',
                                labelUr: 'New Link',
                                href: '/p/about-us',
                                visible: true,
                              },
                            ],
                          };
                          setCms({ ...cms, footer: { ...cms.footer, columns: cols } });
                        }}
                        className="h-7 px-2 rounded-lg bg-[var(--mint)] text-[var(--a)] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                        <span>Link</span>
                      </button>
                    </div>

                    <div className="space-y-1.5">
                      {col.links.map((lnk, lIdx) => (
                        <div key={lnk.id} className="flex items-center gap-1.5">
                          <input
                            type="checkbox"
                            checked={lnk.visible}
                            onChange={(e) => {
                              const cols: CmsFooterColumn[] = [...cms.footer.columns];
                              const links = [...col.links];
                              links[lIdx] = { ...lnk, visible: e.target.checked };
                              cols[colIdx] = { ...col, links };
                              setCms({ ...cms, footer: { ...cms.footer, columns: cols } });
                            }}
                          />
                          <input
                            type="text"
                            value={lnk.labelEn}
                            onChange={(e) => {
                              const cols: CmsFooterColumn[] = [...cms.footer.columns];
                              const links = [...col.links];
                              links[lIdx] = { ...lnk, labelEn: e.target.value, labelUr: e.target.value };
                              cols[colIdx] = { ...col, links };
                              setCms({ ...cms, footer: { ...cms.footer, columns: cols } });
                            }}
                            className="w-32 h-8 px-2 rounded-lg bg-[var(--card)] border border-[var(--line)] text-xs font-semibold text-[var(--ink)]"
                          />
                          <input
                            type="text"
                            value={lnk.href}
                            onChange={(e) => {
                              const cols: CmsFooterColumn[] = [...cms.footer.columns];
                              const links = [...col.links];
                              links[lIdx] = { ...lnk, href: e.target.value };
                              cols[colIdx] = { ...col, links };
                              setCms({ ...cms, footer: { ...cms.footer, columns: cols } });
                            }}
                            className="flex-1 min-w-0 h-8 px-2 rounded-lg bg-[var(--card)] border border-[var(--line)] text-xs font-mono text-[var(--ink)]"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const cols: CmsFooterColumn[] = [...cms.footer.columns];
                              cols[colIdx] = {
                                ...col,
                                links: col.links.filter((x) => x.id !== lnk.id),
                              };
                              setCms({ ...cms, footer: { ...cms.footer, columns: cols } });
                            }}
                            className="text-rose-500 p-1 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </fieldset>
        </div>
      )}

      {/* ===================================================================== */}
      {/* 5. PAGES & POLICIES (CUSTOM PAGES /p/[slug] + LEGAL / PRIVACY)        */}
      {/* ===================================================================== */}
      {subTab === 'pages' && (
        <div className="rido-card p-5 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[var(--line)]">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPagesMode('CUSTOM_PAGES')}
                className={`h-9 px-3.5 rounded-xl text-xs font-heading font-bold cursor-pointer ${
                  pagesMode === 'CUSTOM_PAGES'
                    ? 'bg-[var(--g)] text-white'
                    : 'bg-[var(--bg)] border border-[var(--line)] text-[var(--ink)]'
                }`}
              >
                Custom Website Pages (/p/...)
              </button>
              <button
                type="button"
                onClick={() => setPagesMode('LEGAL_DOCS')}
                className={`h-9 px-3.5 rounded-xl text-xs font-heading font-bold cursor-pointer ${
                  pagesMode === 'LEGAL_DOCS'
                    ? 'bg-[var(--g)] text-white'
                    : 'bg-[var(--bg)] border border-[var(--line)] text-[var(--ink)]'
                }`}
              >
                Privacy, Terms &amp; Safety (/legal)
              </button>
            </div>

            {!isReadOnlyCurrent && (
              <button
                type="button"
                disabled={saving}
                onClick={() =>
                  void saveCmsSection(cms, 'pages', 'Website Pages & Legal Policies published live!')
                }
                className="h-10 px-5 rounded-2xl bg-[var(--g)] text-white font-heading font-extrabold text-xs inline-flex items-center gap-2 cursor-pointer"
              >
                <Save className="w-4 h-4" />
                <span>{saving ? 'Saving...' : 'Save Pages & Policies'}</span>
              </button>
            )}
          </div>

          {pagesMode === 'CUSTOM_PAGES' ? (
            <div className="grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-5">
              {/* Left: Page List */}
              <div className="space-y-2">
                {!isReadOnlyCurrent && (
                  <button
                    type="button"
                    onClick={() => {
                      const slug = `new-page-${cms.customPages.length + 1}`;
                      const newPage: CustomCmsPage = {
                        id: `page-${Date.now()}`,
                        slug,
                        title: 'New Custom Page',
                        subtitle: 'Add a short introduction for this page.',
                        metaDescription: '',
                        badgeText: 'INFO',
                        status: 'PUBLISHED',
                        updatedAt: new Date().toISOString(),
                        sections: [
                          {
                            id: `sec-${Date.now()}`,
                            heading: 'Section Heading',
                            body: 'Write your page content here...',
                          },
                        ],
                      };
                      setCms((prev) => ({ ...prev, customPages: [...prev.customPages, newPage] }));
                      setSelectedPageId(newPage.id);
                    }}
                    className="w-full h-10 rounded-xl bg-[var(--mint)] text-[var(--a)] font-heading font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>+ Create New Page</span>
                  </button>
                )}

                <div className="space-y-1.5">
                  {cms.customPages.map((pg) => {
                    const active = pg.id === selectedPageId;
                    return (
                      <button
                        key={pg.id}
                        type="button"
                        onClick={() => setSelectedPageId(pg.id)}
                        className={`w-full p-3 rounded-xl border text-left transition cursor-pointer ${
                          active
                            ? 'bg-[var(--mint)] border-[var(--a)] text-[var(--ink)]'
                            : 'bg-[var(--bg)] border-[var(--line)] text-[var(--ink)]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-heading font-bold text-xs truncate">{pg.title}</span>
                          <span
                            className={`text-[10px] px-1.5 py-0.5 rounded font-bold ${
                              pg.status === 'PUBLISHED'
                                ? 'bg-emerald-500/15 text-emerald-700'
                                : 'bg-amber-500/15 text-amber-700'
                            }`}
                          >
                            {pg.status}
                          </span>
                        </div>
                        <span className="text-[11px] font-mono text-[var(--mut)] block mt-0.5">
                          /p/{pg.slug}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Right: Selected Custom Page Editor */}
              {(() => {
                const pageIdx = cms.customPages.findIndex((p) => p.id === selectedPageId);
                const page = cms.customPages[pageIdx];
                if (!page) return <div className="text-xs text-[var(--mut)]">Select or create a page.</div>;

                const updatePage = (patch: Partial<CustomCmsPage>) => {
                  const list = [...cms.customPages];
                  list[pageIdx] = { ...page, ...patch, updatedAt: new Date().toISOString() };
                  setCms({ ...cms, customPages: list });
                };

                return (
                  <fieldset
                    disabled={isReadOnlyCurrent}
                    className="p-4 rounded-2xl bg-[var(--bg)] border border-[var(--line)] space-y-4 disabled:opacity-70"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--line)]">
                      <div className="flex items-center gap-2 flex-wrap">
                        <Link
                          href={`/p/${cleanCmsSlug(page.slug)}`}
                          target="_blank"
                          className="h-8 px-3 rounded-xl bg-[var(--card)] border border-[var(--line)] text-xs font-bold text-[var(--a)] inline-flex items-center gap-1"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>Open /p/{cleanCmsSlug(page.slug)}</span>
                        </Link>
                        {!isReadOnlyCurrent && (
                          <>
                            <button
                              type="button"
                              onClick={() => void addPageLinkToHeader(page)}
                              className="h-8 px-3 rounded-xl bg-[var(--card)] border border-[var(--line)] text-xs font-bold text-[var(--ink)] hover:border-[var(--a)] cursor-pointer"
                            >
                              + Link in Header
                            </button>
                            <button
                              type="button"
                              onClick={() => void addPageLinkToFooter(page)}
                              className="h-8 px-3 rounded-xl bg-[var(--card)] border border-[var(--line)] text-xs font-bold text-[var(--ink)] hover:border-[var(--a)] cursor-pointer"
                            >
                              + Link in Footer
                            </button>
                          </>
                        )}
                      </div>

                      {!isReadOnlyCurrent && cms.customPages.length > 1 && (
                        <button
                          type="button"
                          onClick={() => {
                            if (!confirm(`Delete page "${page.title}"?`)) return;
                            const remaining = cms.customPages.filter((x) => x.id !== page.id);
                            setCms({ ...cms, customPages: remaining });
                            if (remaining[0]) setSelectedPageId(remaining[0].id);
                          }}
                          className="h-8 px-3 rounded-xl bg-rose-500/12 text-rose-600 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Delete Page</span>
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="text-[11px] font-bold text-[var(--mut)] block mb-1">Page Title</label>
                        <input
                          type="text"
                          value={page.title}
                          onChange={(e) => updatePage({ title: e.target.value })}
                          className="w-full h-9 px-3 rounded-xl bg-[var(--card)] border border-[var(--line)] text-xs font-bold text-[var(--ink)]"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] font-bold text-[var(--mut)] block mb-1">URL Slug (/p/...)</label>
                        <input
                          type="text"
                          value={page.slug}
                          onChange={(e) => updatePage({ slug: cleanCmsSlug(e.target.value) })}
                          className="w-full h-9 px-3 rounded-xl bg-[var(--card)] border border-[var(--line)] text-xs font-mono text-[var(--ink)]"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] font-bold text-[var(--mut)] block mb-1">Publish Status</label>
                        <select
                          value={page.status}
                          onChange={(e) => updatePage({ status: e.target.value as 'PUBLISHED' | 'DRAFT' })}
                          className="w-full h-9 px-3 rounded-xl bg-[var(--card)] border border-[var(--line)] text-xs font-bold text-[var(--ink)]"
                        >
                          <option value="PUBLISHED">PUBLISHED (Live)</option>
                          <option value="DRAFT">DRAFT (Staff Preview Only)</option>
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="text-[11px] font-bold text-[var(--mut)] block mb-1">Hero Subtitle</label>
                      <input
                        type="text"
                        value={page.subtitle}
                        onChange={(e) => updatePage({ subtitle: e.target.value })}
                        className="w-full h-9 px-3 rounded-xl bg-[var(--card)] border border-[var(--line)] text-xs text-[var(--ink)]"
                      />
                    </div>

                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="font-heading font-bold text-xs text-[var(--ink)]">
                          Content Sections ({page.sections.length})
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            updatePage({
                              sections: [
                                ...page.sections,
                                {
                                  id: `sec-${Date.now()}`,
                                  heading: 'New Section',
                                  body: '',
                                },
                              ],
                            })
                          }
                          className="h-7 px-2.5 rounded-lg bg-[var(--mint)] text-[var(--a)] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                          <span>Add Section</span>
                        </button>
                      </div>

                      {page.sections.map((sec, sIdx) => (
                        <div
                          key={sec.id}
                          className="p-3.5 rounded-xl bg-[var(--card)] border border-[var(--line)] space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <input
                              type="text"
                              value={sec.heading}
                              placeholder="Section Heading"
                              onChange={(e) => {
                                const secs = [...page.sections];
                                secs[sIdx] = { ...sec, heading: e.target.value };
                                updatePage({ sections: secs });
                              }}
                              className="flex-1 h-9 px-2.5 rounded-lg bg-[var(--bg)] border border-[var(--line)] text-xs font-bold text-[var(--ink)]"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                updatePage({ sections: page.sections.filter((x) => x.id !== sec.id) })
                              }
                              className="text-rose-500 p-1 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <textarea
                            rows={3}
                            value={sec.body}
                            placeholder="Paragraph content..."
                            onChange={(e) => {
                              const secs = [...page.sections];
                              secs[sIdx] = { ...sec, body: e.target.value };
                              updatePage({ sections: secs });
                            }}
                            className="w-full p-2.5 rounded-lg bg-[var(--bg)] border border-[var(--line)] text-xs text-[var(--ink)]"
                          />
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <input
                              type="text"
                              value={sec.ctaText || ''}
                              placeholder="Optional Button Text (e.g. Get Started)"
                              onChange={(e) => {
                                const secs = [...page.sections];
                                secs[sIdx] = { ...sec, ctaText: e.target.value };
                                updatePage({ sections: secs });
                              }}
                              className="h-8 px-2.5 rounded-lg bg-[var(--bg)] border border-[var(--line)] text-xs text-[var(--ink)]"
                            />
                            <input
                              type="text"
                              value={sec.ctaHref || ''}
                              placeholder="Optional Button Link (e.g. /register)"
                              onChange={(e) => {
                                const secs = [...page.sections];
                                secs[sIdx] = { ...sec, ctaHref: e.target.value };
                                updatePage({ sections: secs });
                              }}
                              className="h-8 px-2.5 rounded-lg bg-[var(--bg)] border border-[var(--line)] text-xs font-mono text-[var(--ink)]"
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </fieldset>
                );
              })()}
            </div>
          ) : (
            /* Legal & Privacy Policy Editor (/legal) */
            <fieldset disabled={isReadOnlyCurrent} className="space-y-4 disabled:opacity-70">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-1.5 flex-wrap">
                  {(
                    [
                      ['privacy', 'Privacy Policy'],
                      ['terms', 'Terms of Use'],
                      ['listing', 'Listing Policy'],
                      ['safety', 'Safety Guidelines'],
                    ] as const
                  ).map(([k, label]) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setActiveLegalKey(k)}
                      className={`h-9 px-3.5 rounded-xl text-xs font-heading font-bold cursor-pointer ${
                        activeLegalKey === k
                          ? 'bg-[var(--mint)] text-[var(--a)] border border-[var(--a)]'
                          : 'bg-[var(--bg)] border border-[var(--line)] text-[var(--ink)]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <Link
                  href={`/legal?doc=${activeLegalKey}`}
                  target="_blank"
                  className="text-xs font-bold text-[var(--a)] inline-flex items-center gap-1 hover:underline"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Preview /legal?doc={activeLegalKey}</span>
                </Link>
              </div>

              {(() => {
                const doc = cms.legalDocs[activeLegalKey];
                const updateDoc = (patch: Partial<typeof doc>) => {
                  setCms({
                    ...cms,
                    legalDocs: {
                      ...cms.legalDocs,
                      [activeLegalKey]: { ...doc, ...patch },
                    },
                  });
                };

                return (
                  <div className="p-4 rounded-2xl bg-[var(--bg)] border border-[var(--line)] space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="text-[11px] font-bold text-[var(--mut)] block mb-1">Document Title</label>
                        <input
                          type="text"
                          value={doc.title}
                          onChange={(e) => updateDoc({ title: e.target.value })}
                          className="w-full h-9 px-3 rounded-xl bg-[var(--card)] border border-[var(--line)] text-xs font-bold text-[var(--ink)]"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] font-bold text-[var(--mut)] block mb-1">Version / Effective Date</label>
                        <input
                          type="text"
                          value={doc.version}
                          onChange={(e) => updateDoc({ version: e.target.value })}
                          className="w-full h-9 px-3 rounded-xl bg-[var(--card)] border border-[var(--line)] text-xs text-[var(--ink)]"
                        />
                      </div>
                    </div>

                    <div className="space-y-2.5">
                      {doc.sections.map((sec, idx) => (
                        <div
                          key={sec.id || idx}
                          className="p-3 rounded-xl bg-[var(--card)] border border-[var(--line)] space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <input
                              type="text"
                              value={sec.h}
                              onChange={(e) => {
                                const secs = [...doc.sections];
                                secs[idx] = { ...sec, h: e.target.value };
                                updateDoc({ sections: secs });
                              }}
                              className="flex-1 h-8 px-2.5 rounded-lg bg-[var(--bg)] border border-[var(--line)] text-xs font-bold text-[var(--ink)]"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                updateDoc({ sections: doc.sections.filter((_, i) => i !== idx) })
                              }
                              className="text-rose-500 p-1 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <textarea
                            rows={2}
                            value={sec.p}
                            onChange={(e) => {
                              const secs = [...doc.sections];
                              secs[idx] = { ...sec, p: e.target.value };
                              updateDoc({ sections: secs });
                            }}
                            className="w-full p-2.5 rounded-lg bg-[var(--bg)] border border-[var(--line)] text-xs text-[var(--ink)]"
                          />
                        </div>
                      ))}
                      <button
                        type="button"
                        onClick={() =>
                          updateDoc({
                            sections: [
                              ...doc.sections,
                              {
                                id: `lsec-${Date.now()}`,
                                h: `${doc.sections.length + 1}. New Clause`,
                                p: 'Enter policy details...',
                              },
                            ],
                          })
                        }
                        className="h-8 px-3 rounded-xl bg-[var(--mint)] text-[var(--a)] text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add Policy Clause</span>
                      </button>
                    </div>
                  </div>
                );
              })()}
            </fieldset>
          )}
        </div>
      )}

      {/* ===================================================================== */}
      {/* 6. HELP CENTRE & FAQs                                                 */}
      {/* ===================================================================== */}
      {subTab === 'help' && <AdminHelpCenterTab readOnly={!access.canEditWebsiteSection('help')} />}

      {/* ===================================================================== */}
      {/* 7. PACKAGE-SCOPED COUPONS & PROMO CODES                               */}
      {/* ===================================================================== */}
      {subTab === 'promos' && (
        <div className="rido-card p-5 sm:p-6 space-y-5">
          <div>
            <h3 className="font-heading font-extrabold text-lg text-[var(--ink)]">
              Package-Scoped Coupon Codes &amp; Auto-Apply Rules
            </h3>
            <p className="text-xs text-[var(--mut)]">
              Create coupons bound to <strong>specific subscription packages</strong>. If a user copies a coupon made for Package A and selects Package B, it will NOT auto-apply and will reject manual entry on Package B!
            </p>
          </div>

          {!isReadOnlyCurrent && (
            <form
              onSubmit={handleCreatePromoInDb}
              className="p-4 rounded-2xl bg-[var(--bg)] border border-[var(--line)] space-y-4"
            >
              <span className="font-heading font-extrabold text-xs text-[var(--ink)] block">
                + Create New Coupon Code
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="text-[11px] font-bold text-[var(--mut)] block mb-1">Coupon Code *</label>
                  <input
                    type="text"
                    required
                    value={promoForm.code}
                    onChange={(e) =>
                      setPromoForm({
                        ...promoForm,
                        code: e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ''),
                      })
                    }
                    placeholder="FLEET50"
                    className="w-full h-10 px-3 rounded-xl bg-[var(--card)] border border-[var(--line)] text-xs font-mono font-extrabold text-[var(--a)]"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-[var(--mut)] block mb-1">Discount Type</label>
                  <select
                    value={promoForm.discountType}
                    onChange={(e) =>
                      setPromoForm({ ...promoForm, discountType: e.target.value as 'PERCENT' | 'FIXED' })
                    }
                    className="w-full h-10 px-3 rounded-xl bg-[var(--card)] border border-[var(--line)] text-xs font-bold text-[var(--ink)]"
                  >
                    <option value="PERCENT">Percentage (% Off)</option>
                    <option value="FIXED">Fixed Amount (Rs Off)</option>
                  </select>
                </div>
                <div>
                  <label className="text-[11px] font-bold text-[var(--mut)] block mb-1">Discount Value *</label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={promoForm.discountValue}
                    onChange={(e) => setPromoForm({ ...promoForm, discountValue: Number(e.target.value) })}
                    className="w-full h-10 px-3 rounded-xl bg-[var(--card)] border border-[var(--line)] text-xs font-bold text-[var(--ink)]"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-[var(--mut)] block mb-1">Expiry Date (Optional)</label>
                  <input
                    type="date"
                    value={promoForm.expiresAt}
                    onChange={(e) => setPromoForm({ ...promoForm, expiresAt: e.target.value })}
                    className="w-full h-10 px-3 rounded-xl bg-[var(--card)] border border-[var(--line)] text-xs text-[var(--ink)]"
                  />
                </div>
              </div>

              {/* Package Eligibility Selector */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-heading font-bold text-[var(--ink)]">
                    Restrict Coupon to Specific Subscription Package(s)
                  </label>
                  <span className="text-[11px] text-[var(--mut)]">
                    {promoForm.allowedPlanIds.length === 0
                      ? 'Currently valid for all packages (check boxes below to lock to specific package)'
                      : `Locked strictly to ${promoForm.allowedPlanIds.length} package(s)`}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-44 overflow-y-auto rido-scroll p-2.5 rounded-xl bg-[var(--card)] border border-[var(--line)]">
                  {dbPlans.map((pl) => {
                    const idStr = String(pl.id);
                    const checked = promoForm.allowedPlanIds.includes(idStr);
                    return (
                      <label
                        key={idStr}
                        className={`p-2 rounded-lg border text-xs flex items-center gap-2 cursor-pointer ${
                          checked
                            ? 'bg-[var(--mint)] border-[var(--a)] font-bold text-[var(--ink)]'
                            : 'border-[var(--line)] text-[var(--ink)]'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            const next = e.target.checked
                              ? [...promoForm.allowedPlanIds, idStr]
                              : promoForm.allowedPlanIds.filter((x) => x !== idStr);
                            setPromoForm({ ...promoForm, allowedPlanIds: next });
                          }}
                        />
                        <span className="truncate">
                          {pl.plan_name} · Rs {Number(pl.price_pkr || 0).toLocaleString()}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={saving}
                  className="h-10 px-5 rounded-xl bg-[var(--g)] text-white font-heading font-extrabold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  <span>Create Coupon Code</span>
                </button>
              </div>
            </form>
          )}

          {/* Existing Coupons List */}
          <div className="space-y-2.5">
            {loading ? (
              <p className="text-xs text-[var(--mut)]">Loading promo codes...</p>
            ) : dbPromos.length === 0 ? (
              <p className="text-xs text-[var(--mut)]">No promo codes created yet.</p>
            ) : (
              dbPromos.map((pr) => {
                const planIds: string[] = Array.isArray(pr.allowed_plan_ids) ? pr.allowed_plan_ids : [];
                const planLabels = planIds
                  .map((pid) => dbPlans.find((pl) => String(pl.id) === String(pid))?.plan_name || pid.slice(0, 8))
                  .join(', ');
                const isAttachedToBar = cms.announcementBar.couponCode === pr.code;

                return (
                  <div
                    key={pr.id}
                    className="p-3.5 rounded-2xl bg-[var(--bg)] border border-[var(--line)] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono font-extrabold text-sm text-[var(--a)] px-2.5 py-0.5 rounded-lg bg-[var(--mint)]">
                          {pr.code}
                        </span>
                        <span className="text-xs font-bold text-[var(--ink)]">
                          {pr.discount_type === 'PERCENT'
                            ? `${pr.discount_value}% OFF`
                            : `Rs. ${Number(pr.discount_value).toLocaleString()} OFF`}
                        </span>
                        <span
                          className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
                            pr.is_active ? 'bg-emerald-500/15 text-emerald-700' : 'bg-slate-500/15 text-slate-500'
                          }`}
                        >
                          {pr.is_active ? 'ACTIVE' : 'PAUSED'}
                        </span>
                        <span className="text-[11px] text-[var(--mut)]">
                          Used: {pr.used_count || 0}/{pr.max_uses || '∞'}
                        </span>
                      </div>
                      <p className="text-[11px] text-[var(--mut)]">
                        {planIds.length > 0 ? (
                          <>
                            Locked to package(s): <strong className="text-[var(--ink)]">{planLabels}</strong>
                          </>
                        ) : (
                          `Valid for role: ${pr.target_role || 'ALL'}`
                        )}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {access.canEditWebsiteSection('announcement') && (
                        <button
                          type="button"
                          onClick={() => {
                            const nextCms: WebsiteCmsConfig = {
                              ...cms,
                              announcementBar: {
                                ...cms.announcementBar,
                                enabled: true,
                                couponCode: isAttachedToBar ? '' : pr.code,
                              },
                            };
                            void saveCmsSection(
                              nextCms,
                              'announcement',
                              isAttachedToBar
                                ? `Detached ${pr.code} from Announcement Bar.`
                                : `Attached coupon "${pr.code}" to Live Announcement Bar!`
                            );
                          }}
                          className={`h-8 px-3 rounded-xl text-xs font-bold border cursor-pointer ${
                            isAttachedToBar
                              ? 'bg-[var(--g)] text-white border-[var(--a)]'
                              : 'bg-[var(--card)] text-[var(--ink)] border-[var(--line)]'
                          }`}
                        >
                          {isAttachedToBar ? '✓ In Announcement Bar' : 'Put in Announcement Bar'}
                        </button>
                      )}
                      {!isReadOnlyCurrent && (
                        <>
                          <button
                            type="button"
                            onClick={() => void handleToggleDbPromo(pr)}
                            className="h-8 px-2.5 rounded-xl bg-[var(--card)] border border-[var(--line)] text-xs font-bold text-[var(--ink)] cursor-pointer"
                          >
                            {pr.is_active ? 'Pause' : 'Activate'}
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteDbPromo(pr)}
                            className="w-8 h-8 rounded-xl bg-rose-500/12 text-rose-600 flex items-center justify-center cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* 8. ACTIVE SERVICES & REGIONAL SWITCHES                                */}
      {/* ===================================================================== */}
      {subTab === 'regions' && (
        <div className="rido-card p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-[var(--line)]">
            <div>
              <h3 className="font-heading font-extrabold text-lg text-[var(--ink)]">
                Active Marketplace Services
              </h3>
              <p className="text-xs text-[var(--mut)]">
                Enable or temporarily hide any of the 5 mobility verticals across search, header drawer, and listings.
              </p>
            </div>
            {!isReadOnlyCurrent && (
              <button
                type="button"
                disabled={saving}
                onClick={async () => {
                  setSaving(true);
                  const res = await fetch('/api/settings', {
                    method: 'POST',
                    credentials: 'include',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ moduleSwitches }),
                  });
                  setSaving(false);
                  if (res.ok) flash('✅ Active Service Switches saved live!');
                  else flash('⚠️ Could not save service switches.');
                }}
                className="h-10 px-5 rounded-2xl bg-[var(--g)] text-white font-heading font-extrabold text-xs inline-flex items-center gap-2 cursor-pointer"
              >
                <Save className="w-4 h-4" />
                <span>Save Switches</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {[
              { key: 'carRental', label: 'Car Rental (Self-Drive & With Driver)' },
              { key: 'hireDriver', label: 'Hire a Driver / Chauffeur' },
              { key: 'cityToCity', label: 'City-to-City Rides' },
              { key: 'pickAndDrop', label: 'Daily Pick & Drop Shuttles' },
              { key: 'homeShifting', label: 'Home & Commercial Movers' },
            ].map((svc) => {
              const enabled = moduleSwitches[svc.key] !== false;
              return (
                <label
                  key={svc.key}
                  className={`p-4 rounded-2xl border flex items-center justify-between gap-3 cursor-pointer ${
                    enabled
                      ? 'bg-[var(--mint)]/50 border-[var(--a)]/40'
                      : 'bg-[var(--bg)] border-[var(--line)]'
                  }`}
                >
                  <span className="font-heading font-bold text-xs text-[var(--ink)]">{svc.label}</span>
                  <input
                    type="checkbox"
                    disabled={isReadOnlyCurrent}
                    checked={enabled}
                    onChange={(e) =>
                      setModuleSwitches((prev) => ({ ...prev, [svc.key]: e.target.checked }))
                    }
                    className="w-4 h-4 accent-gr-text"
                  />
                </label>
              );
            })}
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* 8.5 GOOGLE SEO, SITEMAP & ANALYTICS STUDIO                            */}
      {/* ===================================================================== */}
      {subTab === 'seo' && (
        <AdminSeoAnalyticsCard isReadOnly={isReadOnlyCurrent} onNotice={onNotice} />
      )}

      {/* ===================================================================== */}
      {/* 9. EMAIL & PASSWORD RECOVERY DELIVERABILITY (SUPER ADMIN)             */}
      {/* ===================================================================== */}
      {subTab === 'email_recovery' && access.isSuperAdmin && (
        <AdminEmailDeliverabilityCard onNotice={onNotice} />
      )}

      {/* ===================================================================== */}
      {/* 10. CREATE USER & GRANULAR ACCESS CONTROL (SUPER ADMIN)               */}
      {/* ===================================================================== */}
      {subTab === 'team' && access.isSuperAdmin && (
        <StaffUserAccessManager onNotice={onNotice} onStaffChanged={onStaffChanged} />
      )}
    </div>
  );
}

