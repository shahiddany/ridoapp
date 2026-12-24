'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, ArrowRight, Sparkles, FileText } from 'lucide-react';
import { AppHeader } from '@/components/AppHeader';
import { AppFooter } from '@/components/AppFooter';
import { MobileNavBar } from '@/components/MobileNavBar';
import { useSettings } from '@/app/context/SettingsContext';
import { useBrandName } from '@/hooks/useSiteBranding';
import { cleanCmsSlug } from '@/data/websiteCmsConfig';
import { getActiveUser } from '@/data/userAuth';

export default function CustomCmsPageRoute() {
  const params = useParams();
  const rawSlug = Array.isArray(params?.slug) ? params.slug[0] : params?.slug;
  const slug = cleanCmsSlug(rawSlug || '');
  const { websiteCms } = useSettings();
  const brandName = useBrandName();
  const [isStaffViewer, setIsStaffViewer] = useState(false);

  useEffect(() => {
    const u = getActiveUser();
    setIsStaffViewer(u?.role === 'SUPER_ADMIN' || u?.role === 'AGENT');
  }, []);

  const page = websiteCms.customPages.find(
    (p) => cleanCmsSlug(p.slug) === slug && (p.status === 'PUBLISHED' || isStaffViewer)
  );

  const interpolate = (txt: string) =>
    String(txt || '')
      .replace(/\{brand\}/gi, brandName)
      .replace(/\bSafar\s*PK\b|\bSafarPK\b/gi, brandName)
      .replace(/(?<![A-Za-z])Rido(?![A-Za-z])/g, brandName);

  useEffect(() => {
    if (page && typeof document !== 'undefined') {
      document.title = `${interpolate(page.title)} | ${brandName}`;
    }
  }, [page, brandName]);

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--ink)] font-sans flex flex-col">
      <AppHeader />

      <main className="flex-1 max-w-[920px] w-full mx-auto px-4 sm:px-8 py-8 md:py-14 pb-28 md:pb-16 space-y-6">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--a)] hover:underline"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to {brandName}</span>
        </Link>

        {!page ? (
          <div className="rounded-[26px] bg-[var(--card)] border border-[var(--line)] p-8 sm:p-12 text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-[var(--mint)] text-[var(--a)] flex items-center justify-center mx-auto">
              <FileText className="w-6 h-6" />
            </div>
            <h1 className="font-heading font-extrabold text-2xl text-[var(--ink)]">
              Page Not Found
            </h1>
            <p className="text-sm text-[var(--mut)] max-w-md mx-auto">
              The page you requested does not exist or is currently unpublished.
            </p>
            <div>
              <Link
                href="/"
                className="inline-flex items-center gap-2 h-11 px-5 rounded-2xl bg-[var(--g)] text-white font-heading font-bold text-sm"
              >
                <span>Explore Marketplace</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        ) : (
          <>
            {page.status === 'DRAFT' && isStaffViewer && (
              <div className="px-4 py-2.5 rounded-2xl bg-amber-500/15 border border-amber-500/35 text-xs font-bold text-amber-800">
                DRAFT PREVIEW — Only visible to authorized {brandName} staff. Publish in Website Management to make public.
              </div>
            )}

            {/* Hero Header Card */}
            <section className="rounded-[28px] rido-hero-gradient text-white p-6 sm:p-10 space-y-3 shadow-md">
              {page.badgeText && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 border border-white/25 text-[11px] font-heading font-extrabold uppercase tracking-wider">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{interpolate(page.badgeText)}</span>
                </span>
              )}
              <h1 className="font-heading font-extrabold text-2xl sm:text-4xl leading-tight text-white">
                {interpolate(page.title)}
              </h1>
              {page.subtitle && (
                <p className="text-sm sm:text-base text-[#DDE3EF] max-w-2xl leading-relaxed">
                  {interpolate(page.subtitle)}
                </p>
              )}
            </section>

            {/* Content Blocks */}
            <div className="space-y-4">
              {page.sections.map((sec) => (
                <article
                  key={sec.id}
                  className="rounded-[24px] bg-[var(--card)] border border-[var(--line)] p-5 sm:p-7 space-y-3 shadow-2xs"
                >
                  {sec.heading && (
                    <h2 className="font-heading font-extrabold text-lg sm:text-xl text-[var(--ink)]">
                      {interpolate(sec.heading)}
                    </h2>
                  )}
                  {sec.body && (
                    <p className="text-sm text-[var(--ink-2)] leading-relaxed whitespace-pre-line">
                      {interpolate(sec.body)}
                    </p>
                  )}
                  {sec.highlightNote && (
                    <div className="p-4 rounded-2xl bg-[var(--mint)]/70 border border-[var(--a)]/25 text-xs sm:text-sm font-semibold text-[var(--ink)]">
                      {interpolate(sec.highlightNote)}
                    </div>
                  )}
                  {sec.ctaText && sec.ctaHref && (
                    <div className="pt-1">
                      <Link
                        href={sec.ctaHref}
                        className="inline-flex items-center gap-2 h-10 px-4 rounded-xl bg-[var(--g)] hover:opacity-95 text-white font-heading font-bold text-xs transition"
                      >
                        <span>{interpolate(sec.ctaText)}</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  )}
                </article>
              ))}
            </div>
          </>
        )}
      </main>

      <AppFooter />
      <MobileNavBar />
    </div>
  );
}

