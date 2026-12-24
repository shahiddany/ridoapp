'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { AppHeader } from '@/components/AppHeader';
import { AppFooter } from '@/components/AppFooter';
import { MobileNavBar } from '@/components/MobileNavBar';
import { getActiveUser } from '@/data/userAuth';
import {
  DEFAULT_HELP_CENTER_CONFIG,
  HelpCenterConfig,
  HelpCenterTopic,
  normalizeHelpCenterConfig,
} from '@/data/helpCenterConfig';
import {
  Search,
  ChevronDown,
  ChevronUp,
  Phone,
  ShieldCheck,
  CreditCard,
  Car,
  Calendar,
  HelpCircle,
  Truck,
  Navigation,
  Edit3,
} from 'lucide-react';

function resolveTopicIcon(iconKey: HelpCenterTopic['iconKey']) {
  switch (iconKey) {
    case 'calendar':
      return Calendar;
    case 'car':
      return Car;
    case 'credit-card':
      return CreditCard;
    case 'shield':
      return ShieldCheck;
    case 'phone':
      return Phone;
    case 'truck':
      return Truck;
    case 'navigation':
      return Navigation;
    default:
      return HelpCircle;
  }
}

export default function HelpPage() {
  const [config, setConfig] = useState<HelpCenterConfig>(DEFAULT_HELP_CENTER_CONFIG);
  const [loading, setLoading] = useState<boolean>(true);
  const [selectedTopic, setSelectedTopic] = useState<string>('booking');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [openFaqId, setOpenFaqId] = useState<string | null>(DEFAULT_HELP_CENTER_CONFIG.faqs[0]?.id || null);
  const [isSuperAdmin, setIsSuperAdmin] = useState<boolean>(false);

  useEffect(() => {
    const u = getActiveUser();
    setIsSuperAdmin(u?.role === 'SUPER_ADMIN');

    fetch(`/api/settings?t=${Date.now()}`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.settings?.helpCenterConfig) {
          const normalized = normalizeHelpCenterConfig(data.settings.helpCenterConfig);
          setConfig(normalized);
          if (normalized.topics[0]?.id) {
            setSelectedTopic(normalized.topics[0].id);
          }
          const firstInTopic = normalized.faqs.find((f) => f.topic === (normalized.topics[0]?.id || 'booking'));
          setOpenFaqId(firstInTopic?.id || normalized.faqs[0]?.id || null);
        }
      })
      .catch(() => { })
      .finally(() => setLoading(false));
  }, []);

  const filteredFaqs = useMemo(() => {
    return config.faqs.filter((f) => {
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        return f.q.toLowerCase().includes(q) || f.a.toLowerCase().includes(q);
      }
      return f.topic === selectedTopic;
    });
  }, [config.faqs, searchQuery, selectedTopic]);

  const cleanWaDigits = (config.whatsappNumber || '').replace(/[^0-9]/g, '') || '923000723275';
  const cleanTelHref = (config.phoneNumber || '').replace(/[^0-9+]/g, '') || '+9242111723275';

  return (
    <div className="min-h-screen bg-[var(--bg)] font-sans text-[var(--ink)] flex flex-col">
      <AppHeader />

      <main className="flex-1 max-w-[1100px] w-full mx-auto px-4 sm:px-8 py-6 sm:py-10 md:py-14 flex flex-col gap-7 pb-28 md:pb-14">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div className="flex flex-col gap-1 sm:gap-1.5">
            <h1 className="font-heading font-extrabold text-xl sm:text-3xl lg:text-4xl text-[var(--ink)] tracking-tight leading-tight">
              {config.pageTitle}
            </h1>
            <p className="text-[var(--mut)] text-xs sm:text-sm md:text-base leading-relaxed">
              {config.pageSubtitle}
            </p>
          </div>

          {isSuperAdmin && (
            <Link
              href="/admin?tab=help_cms"
              className="self-start inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--g)] hover:bg-[var(--a2)] text-white text-xs font-extrabold shadow-xs transition shrink-0"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>Edit Help &amp; FAQs in Super Admin</span>
            </Link>
          )}
        </div>

        {/* Search Bar */}
        <div className="flex items-center gap-3 px-4 h-12 sm:h-14 rounded-[20px] border border-[var(--line)] bg-[var(--card)] shadow-2xs focus-within:border-[var(--a)] transition">
          <Search className="w-5 h-5 text-[var(--a)] shrink-0" />
          <input suppressHydrationWarning
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={config.searchPlaceholder}
            className="w-full text-xs sm:text-sm font-medium text-[var(--ink)] placeholder:text-[var(--mut)] outline-none bg-transparent"
          />
        </div>

        {/* 2-Column FAQs (Mobile Horizontal Chips + Desktop Sidebar) */}
        <div className="grid grid-cols-1 md:grid-cols-[260px_1fr] gap-6 md:gap-8 items-start">
          {/* Topics Navigation */}
          <nav aria-label="Help topics" className="flex flex-col gap-2">
            <div className="flex md:flex-col gap-1.5 overflow-x-auto no-scrollbar pb-1 md:pb-0">
              {config.topics.map((t) => {
                const active = selectedTopic === t.id && !searchQuery.trim();
                const Icon = resolveTopicIcon(t.iconKey);
                const topicCount = config.faqs.filter((f) => f.topic === t.id).length;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setSelectedTopic(t.id);
                      setSearchQuery('');
                      const firstFaq = config.faqs.find((f) => f.topic === t.id);
                      setOpenFaqId(firstFaq?.id || null);
                    }}
                    className={`flex items-center justify-between gap-2.5 h-11 px-3.5 rounded-[15px] text-xs sm:text-sm font-heading font-bold text-left transition cursor-pointer shrink-0 ${active
                      ? 'bg-[var(--mint)] text-[var(--a)] ring-1 ring-[var(--a)]/25'
                      : 'bg-[var(--card)] md:bg-transparent text-[var(--ink-2)] hover:bg-[var(--card)] hover:text-[var(--ink)]'
                      }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="w-4 h-4 text-[var(--a)] shrink-0" />
                      <span className="whitespace-nowrap md:whitespace-normal">{t.label}</span>
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${active ? 'bg-[var(--g)] text-white' : 'bg-[var(--bg-2)] text-[var(--mut)]'
                        }`}
                    >
                      {topicCount}
                    </span>
                  </button>
                );
              })}
            </div>

            {config.legalLinkText && (
              <Link
                href={config.legalLinkHref || '/legal'}
                className="mt-1 md:mt-3 text-xs font-bold text-[var(--a)] hover:underline px-1 md:px-3.5"
              >
                {config.legalLinkText}
              </Link>
            )}
          </nav>

          {/* Accordion List */}
          <div className="flex flex-col gap-3">
            {loading ? (
              Array.from({ length: 3 }).map((_, idx) => (
                <div
                  key={idx}
                  className="border border-[var(--line)] rounded-[22px] p-5 bg-[var(--card)] animate-pulse space-y-2.5"
                >
                  <div className="h-4 w-2/3 bg-[var(--bg-2)] rounded" />
                  <div className="h-3 w-full bg-[var(--bg-2)] rounded" />
                </div>
              ))
            ) : (
              filteredFaqs.map((faq) => {
                const isOpen = openFaqId === faq.id;
                return (
                  <div
                    key={faq.id}
                    className="border border-[var(--line)] rounded-[22px] overflow-hidden bg-[var(--card)] shadow-2xs transition"
                  >
                    <button
                      type="button"
                      onClick={() => setOpenFaqId(isOpen ? null : faq.id)}
                      className="w-full p-4 sm:p-5 text-left flex items-center justify-between gap-4 font-heading font-bold text-sm sm:text-base text-[var(--ink)] hover:bg-[var(--bg-2)]/60 transition cursor-pointer"
                    >
                      <span>{faq.q}</span>
                      {isOpen ? (
                        <ChevronUp className="w-5 h-5 text-[var(--a)] shrink-0" />
                      ) : (
                        <ChevronDown className="w-5 h-5 text-[var(--mut)] shrink-0" />
                      )}
                    </button>
                    {isOpen && (
                      <div className="px-5 pb-5 pt-2 text-xs sm:text-sm text-[var(--ink-2)] leading-relaxed border-t border-[var(--line)] whitespace-pre-line">
                        {faq.a}
                      </div>
                    )}
                  </div>
                );
              })
            )}

            {!loading && filteredFaqs.length === 0 && (
              <div className="p-8 text-center text-sm text-[var(--mut)] border border-dashed border-[var(--line)] rounded-[22px]">
                No matching answers found{searchQuery ? ` for "${searchQuery}"` : ''}. Try different keywords or contact support below.
              </div>
            )}
          </div>
        </div>

        {/* Still Need Help Cards */}
        <div className="pt-6 border-t border-[var(--line)] flex flex-col gap-4">
          <h2 className="font-heading font-bold text-lg sm:text-xl text-[var(--ink)]">
            {config.stillNeedHelpTitle}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 sm:gap-4">
            <Link
              href={config.reportCardHref || '/report'}
              className="p-5 rounded-[22px] bg-[var(--g)] text-white flex flex-col gap-1 hover:bg-[var(--a2)] transition"
            >
              <h4 className="font-heading font-bold text-sm">{config.reportCardTitle}</h4>
              <p className="text-xs text-white/85">{config.reportCardSubtitle}</p>
            </Link>

            {config.whatsappNumber && (
              <a
                href={`https://wa.me/${cleanWaDigits}`}
                target="_blank"
                rel="noreferrer"
                className="p-5 rounded-[22px] bg-[var(--mint)] text-[var(--a)] border border-[var(--a)]/20 flex flex-col gap-1 hover:opacity-95 transition"
              >
                <h4 className="font-heading font-bold text-sm">{config.whatsappCardTitle}</h4>
                <p className="text-xs opacity-90">
                  {config.whatsappNumber}
                  {config.whatsappSubtitle ? ` · ${config.whatsappSubtitle}` : ''}
                </p>
              </a>
            )}

            {config.phoneNumber && (
              <a
                href={`tel:${cleanTelHref}`}
                className="p-5 rounded-[22px] border border-[var(--line)] bg-[var(--card)] text-[var(--ink)] flex flex-col gap-1 hover:border-[var(--a)] transition shadow-2xs"
              >
                <h4 className="font-heading font-bold text-sm">{config.phoneCardTitle}</h4>
                <p className="text-xs text-[var(--mut)]">{config.phoneNumber}</p>
              </a>
            )}
          </div>
        </div>
      </main>

      <AppFooter />
      <MobileNavBar />
    </div>
  );
}
