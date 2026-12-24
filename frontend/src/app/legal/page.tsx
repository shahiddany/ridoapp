'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { AppHeader } from '@/components/AppHeader';
import { AppFooter } from '@/components/AppFooter';
import { MobileNavBar } from '@/components/MobileNavBar';
import { ArrowLeft } from 'lucide-react';
import { useBrandName } from '@/hooks/useSiteBranding';
import { useSettings } from '@/app/context/SettingsContext';

type DocTabId = 'terms' | 'privacy' | 'listing' | 'safety';

export default function LegalPage() {
  const brandName = useBrandName();
  const { websiteCms } = useSettings();
  const [activeTab, setActiveTab] = useState<DocTabId>('terms');

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const applyFromLocation = () => {
      const sp = new URLSearchParams(window.location.search);
      const docQuery = (sp.get('doc') || sp.get('tab') || '').toLowerCase();
      const hash = window.location.hash.replace(/^#/, '').toLowerCase();
      const candidate = (docQuery || hash) as DocTabId;
      if (['terms', 'privacy', 'listing', 'safety'].includes(candidate)) {
        setActiveTab(candidate);
      }
    };
    applyFromLocation();
    window.addEventListener('hashchange', applyFromLocation);
    return () => window.removeEventListener('hashchange', applyFromLocation);
  }, []);

  const interpolateBrand = (text: string) =>
    String(text || '')
      .replace(/\{brand\}/gi, brandName)
      .replace(/\bSafar\s*PK\b|\bSafarPK\b/gi, brandName)
      .replace(/(?<![A-Za-z])Rido(?![A-Za-z])/g, brandName);

  const docs = websiteCms.legalDocs;
  const tabs: Array<{ id: DocTabId; label: string }> = [
    { id: 'terms', label: interpolateBrand(docs.terms.tabLabel || 'Terms of Use') },
    { id: 'privacy', label: interpolateBrand(docs.privacy.tabLabel || 'Privacy Policy') },
    { id: 'listing', label: interpolateBrand(docs.listing.tabLabel || 'Listing Policy') },
    { id: 'safety', label: interpolateBrand(docs.safety.tabLabel || 'Safety Guidelines') },
  ];

  const currentDoc = docs[activeTab] || docs.terms;

  return (
    <div className="min-h-screen bg-[var(--bg)] font-sans text-[var(--ink)] flex flex-col">
      <AppHeader />

      <main className="flex-1 max-w-[860px] w-full mx-auto px-4 sm:px-8 py-8 md:py-14 flex flex-col gap-6 pb-28 md:pb-14">
        <Link
          href="/help"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--a)] hover:underline"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Help centre</span>
        </Link>

        {/* Document Tabs */}
        <div
          role="tablist"
          aria-label="Documents"
          className="flex items-center gap-2 overflow-x-auto no-scrollbar py-1"
        >
          {tabs.map((tItem) => {
            const active = activeTab === tItem.id;
            return (
              <button
                key={tItem.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setActiveTab(tItem.id);
                  if (typeof window !== 'undefined') {
                    const url = new URL(window.location.href);
                    url.searchParams.set('doc', tItem.id);
                    window.history.replaceState(null, '', url.pathname + url.search);
                  }
                }}
                className={`h-10 px-4 rounded-[14px] text-xs font-heading font-bold border transition cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[var(--a)] text-white border-[var(--a)]'
                    : 'bg-[var(--card)] text-[var(--ink-2)] border-[var(--line)] hover:border-[var(--a)]/40'
                }`}
              >
                {tItem.label}
              </button>
            );
          })}
        </div>

        {/* Title and version */}
        <div className="flex flex-col gap-1 border-b border-[var(--line)] pb-4">
          <h1 className="font-heading font-extrabold text-xl sm:text-3xl lg:text-4xl text-[var(--ink)] leading-tight">
            {interpolateBrand(currentDoc.title)}
          </h1>
          <span className="text-xs text-[var(--mut)] font-medium">
            {interpolateBrand(currentDoc.version)}
          </span>
        </div>

        {/* Document Sections */}
        <div className="rounded-[26px] bg-[var(--card)] border border-[var(--line)] p-5 sm:p-7 flex flex-col gap-6 shadow-2xs">
          {currentDoc.sections.map((s, idx) => (
            <div key={s.id || idx} className="flex items-start gap-4">
              <span className="w-7 h-7 rounded-full bg-[var(--mint)] text-[var(--a)] font-bold text-xs flex items-center justify-center shrink-0 mt-0.5">
                {idx + 1}
              </span>
              <div className="flex flex-col gap-1.5">
                <h3 className="font-heading font-bold text-base text-[var(--ink)]">
                  {interpolateBrand(s.h)}
                </h3>
                <p className="text-xs sm:text-sm text-[var(--ink-2)] leading-relaxed whitespace-pre-line">
                  {interpolateBrand(s.p)}
                </p>
              </div>
            </div>
          ))}
        </div>

        {docs.complianceFooterNote && (
          <div className="p-4 rounded-[20px] bg-[var(--mint)]/70 border border-[var(--a)]/25 text-xs text-[var(--ink)] leading-relaxed font-medium">
            {interpolateBrand(docs.complianceFooterNote)}
          </div>
        )}
      </main>

      <AppFooter />
      <MobileNavBar />
    </div>
  );
}
