'use client';

import React, { Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Check, MessageSquare, Calendar, ArrowRight } from 'lucide-react';
import { AppHeader } from '@/components/AppHeader';
import { AppFooter } from '@/components/AppFooter';
import { MobileNavBar } from '@/components/MobileNavBar';
import { resolveFallbackVehicleWebp } from '@/components/ui/VehicleShowcaseVisual';
import { useUiPreferences } from '@/app/context/UiPreferencesContext';
import { formatShortHumanDate } from '@/data/uiCopy';

function RequestSentContent() {
  const searchParams = useSearchParams();
  const { t, lang } = useUiPreferences();

  const ref = searchParams?.get('ref') || 'RD-24817';
  const name = searchParams?.get('name') || 'GoRido Partner';
  const type = searchParams?.get('type') || 'car';
  const car =
    searchParams?.get('car') ||
    searchParams?.get('route') ||
    (type === 'driver' ? `${t('Captain', 'Driver')} ${name}` : 'GoRido Booking');
  const rate = searchParams?.get('rate') || 'Direct Fare';
  const option = searchParams?.get('option') || t('Direct booking', 'Direct booking');
  const fromParam = searchParams?.get('from') || '';
  const toParam = searchParams?.get('to') || '';

  const pickupText = fromParam
    ? formatShortHumanDate(fromParam, lang)
    : t('Confirmed in chat', 'Chat mein tay');
  const returnText = toParam
    ? formatShortHumanDate(toParam, lang)
    : t('As requested', 'Mutabiq darkhwast');

  const illustrationWebp = resolveFallbackVehicleWebp(
    type === 'mover' ? 'shehzore' : type === 'shuttle' ? 'hiace' : car
  );

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--ink)] flex flex-col">
      <AppHeader />

      <main className="flex-1 max-w-[820px] w-full mx-auto px-4 sm:px-6 py-8 md:py-14 pb-28 md:pb-16 space-y-6">
        {/* Celebratory Emerald Hero Card */}
        <section className="rounded-[28px] rido-hero-gradient text-white p-6 sm:p-9 text-center relative overflow-hidden">
          <div className="w-16 h-16 rounded-full bg-white/15 border border-white/25 flex items-center justify-center mx-auto mb-4">
            <div className="w-11 h-11 rounded-full bg-[#38C48B] text-[#05291E] flex items-center justify-center">
              <Check className="w-6 h-6 stroke-[3]" />
            </div>
          </div>

          <h1 className="font-heading font-extrabold text-2xl sm:text-4xl tracking-tight">
            {t('Request sent to', 'Request bhej di gayi:')} {name}
          </h1>
          <p className="text-white/80 text-sm sm:text-base max-w-lg mx-auto mt-2 leading-relaxed">
            {t(
              'Your booking request is saved in GoRido. Follow live status in Trips or message the host directly in your Inbox.',
              'Aap ki booking request GoRido mein mehfooz ho gayi hai. Trips mein live status dekhein ya Inbox mein baat karein.'
            )}
          </p>

          <div className="inline-flex items-center gap-2 mt-4 px-3.5 py-1.5 rounded-xl bg-black/25 border border-white/15 text-xs">
            <span className="text-white/75">{t('Reference', 'Reference')}</span>
            <strong className="font-mono font-extrabold text-[#FFC93C] text-sm">{ref}</strong>
          </div>

          <img
            src={illustrationWebp}
            alt={car}
            className="w-52 sm:w-64 h-28 sm:h-32 object-contain mx-auto mt-5 drop-shadow-[0_18px_28px_rgba(0,0,0,0.4)]"
          />
        </section>

        {/* Booking Summary Card */}
        <section className="rido-card overflow-hidden">
          <div className="p-5 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--line)]">
            <div>
              <h2 className="font-heading font-extrabold text-lg text-[var(--ink)]">{car}</h2>
              <p className="text-xs text-[var(--mut)] mt-0.5">
                {option} · {name}
              </p>
            </div>
            <span className="px-3 py-1 rounded-full bg-[var(--warn-bg)] text-[var(--warn)] text-xs font-heading font-bold">
              {t('Waiting for confirmation', 'Tasdeeq ka intizar')}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[var(--line)] text-xs">
            <div className="p-4 space-y-1">
              <span className="text-[var(--mut)] font-semibold block">
                {t('Pick-up', 'Pick-up')}
              </span>
              <strong className="font-heading font-bold text-sm text-[var(--ink)] block">
                {pickupText}
              </strong>
            </div>
            <div className="p-4 space-y-1">
              <span className="text-[var(--mut)] font-semibold block">
                {t('Return', 'Waapsi')}
              </span>
              <strong className="font-heading font-bold text-sm text-[var(--ink)] block">
                {returnText}
              </strong>
            </div>
            <div className="p-4 space-y-1">
              <span className="text-[var(--mut)] font-semibold block">
                {t('Pay in hand', 'Haath mein adaigi')}
              </span>
              <strong className="font-heading font-extrabold text-sm text-[var(--ink)] block">
                {rate}
              </strong>
            </div>
            <div className="p-4 space-y-1">
              <span className="text-[var(--mut)] font-semibold block">
                {t('Settlement', 'Adaigi ka tareeqa')}
              </span>
              <strong className="font-heading font-bold text-sm text-[var(--ink)] block">
                {t('Direct at handover', 'Gaari lete waqt seedhi adaigi')}
              </strong>
            </div>
          </div>
        </section>

        {/* 3 Clear Steps */}
        <section className="rido-card p-5 sm:p-6 space-y-4">
          <h3 className="font-heading font-extrabold text-base sm:text-lg text-[var(--ink)]">
            {t('What happens next', 'Agla marhala')}
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {[
              {
                num: '1',
                title: t('Partner replies', 'Partner ka jawab'),
                desc: t(
                  `${name} checks availability and confirms your request.`,
                  `${name} schedule check kar ke aap ki request confirm karein ge.`
                ),
                active: true,
              },
              {
                num: '2',
                title: t('Papers unlock', 'Kagzaat khul jayein ge'),
                desc: t(
                  'Your trip status turns Confirmed in Trips & mutual papers unlock.',
                  'Trips mein status Confirmed ho jaye ga aur kagzaat nazar aayein ge.'
                ),
                active: false,
              },
              {
                num: '3',
                title: t('Meet & pay in hand', 'Mulaqat aur adaigi'),
                desc: t(
                  'Inspect vehicle & original IDs in person, then pay directly.',
                  'Gaari aur asal ID check karein, phir seedha kiraya ada karein.'
                ),
                active: false,
              },
            ].map((step) => (
              <div key={step.num} className="space-y-1.5">
                <span
                  className={`w-7 h-7 rounded-full font-heading font-extrabold text-xs flex items-center justify-center ${
                    step.active
                      ? 'bg-[var(--a)] text-white'
                      : 'bg-[var(--mint)] text-[var(--gd)]'
                  }`}
                >
                  {step.num}
                </span>
                <h4 className="font-heading font-bold text-sm text-[var(--ink)]">{step.title}</h4>
                <p className="text-xs text-[var(--mut)] leading-relaxed">{step.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* CTAs */}
        <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
          <Link
            href="/customer"
            className="min-h-[48px] px-6 rounded-2xl bg-[var(--a)] hover:opacity-95 text-white font-heading font-bold text-sm flex items-center gap-2 transition shadow-sm"
          >
            <Calendar className="w-4 h-4" />
            <span>{t('Follow my trip', 'Apni trip dekhein')}</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
          <Link
            href="/inbox"
            className="min-h-[48px] px-6 rounded-2xl bg-[var(--card)] border border-[var(--line)] hover:border-[var(--a)] text-[var(--ink)] font-heading font-bold text-sm flex items-center gap-2 transition"
          >
            <MessageSquare className="w-4 h-4 text-[var(--a)]" />
            <span>{t('Open Inbox chat', 'Inbox chat kholein')}</span>
          </Link>
        </div>
      </main>

      <AppFooter />
      <MobileNavBar />
    </div>
  );
}

export default function RequestSentPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[var(--bg)]" />}>
      <RequestSentContent />
    </Suspense>
  );
}
