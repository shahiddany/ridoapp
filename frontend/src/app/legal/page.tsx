'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { AppHeader } from '@/components/AppHeader';
import { AppFooter } from '@/components/AppFooter';
import { MobileNavBar } from '@/components/MobileNavBar';
import { ArrowLeft, ShieldCheck, FileText, Lock, AlertTriangle } from 'lucide-react';
import { useBrandName } from '@/hooks/useSiteBranding';

export default function LegalPage() {
  const brandName = useBrandName();
  const [activeTab, setActiveTab] = useState<'terms' | 'privacy' | 'listing' | 'safety'>('terms');

  const tabs = [
    { id: 'terms', label: 'Terms of Use' },
    { id: 'privacy', label: 'Privacy Policy' },
    { id: 'listing', label: 'Listing Policy' },
    { id: 'safety', label: 'Safety Guidelines' },
  ];

  const content = {
    terms: {
      title: 'Terms of Use',
      version: 'Version 3 · Effective 1 November 2026',
      sections: [
        {
          h: `1. ${brandName} is a Direct Connector Only`,
          p: `${brandName} provides an online technology platform connecting vehicle owners, licensed chauffeurs, commuter shuttles, and cargo movers directly with customers. ${brandName} is not an employer, broker, vehicle owner, or transport operator, and is not a party to any rental, hire or carriage agreement.`,
        },
        {
          h: '2. Direct Handover & Host Settlements',
          p: `Customers pay hosts directly at vehicle pick-up. ${brandName} does not process rental amounts, security deposits, or trip fares between customers and hosts. Listers pay ${brandName} solely for their listing subscription pass.`,
        },
        {
          h: '3. Identity & Document Integrity',
          p: 'All users must provide genuine, non-fraudulent identification. Official documents (CNIC, driving licence, business licence, vehicle registration) are read via OCR and locked against manual tampering.',
        },
        {
          h: '4. Vehicle Compliance & Registration Smart Card',
          p: `Every vehicle listed on ${brandName} must have an uploaded, authentic vehicle registration book or smart card. Unregistered or unauthorized vehicles are permanently prohibited.`,
        },
        {
          h: '5. Disputes & Resolution',
          p: `If an issue occurs between a customer and a host, both parties may use the Report a Problem tool. The ${brandName} support & trust team reviews logs and helps mediate, while the commercial agreement remains strictly between host and renter.`,
        },
      ],
    },
    privacy: {
      title: 'Privacy Policy',
      version: 'Version 2 · Effective 15 October 2026',
      sections: [
        {
          h: '1. What Data We Collect',
          p: 'Name, phone number, email address, selected city, uploaded verification documents (CNIC, driving licence, registration smart card), geographic map coordinates, booking requests, and lead click events.',
        },
        {
          h: '2. Why We Collect Data',
          p: 'To verify partner identities, connect customers with hosts via WhatsApp and in-app chat, prevent marketplace fraud, and provide hosts with transparent 24-hour deduplicated proof of leads.',
        },
        {
          h: '3. Who Sees What',
          p: `Hosts see your name, WhatsApp number, and (for self-drive) your verified driving licence details. Customers never see internal lead analytics. Authorized ${brandName} verification & support personnel only access records strictly required to assist your account.`,
        },
        {
          h: '4. Document Security & Storage',
          p: 'All uploaded government identity documents and vehicle smart cards are encrypted and stored in secure private storage buckets, accessible only to authorized compliance staff.',
        },
      ],
    },
    listing: {
      title: 'Vehicle & Service Listing Policy',
      version: 'Version 4 · Effective 1 November 2026',
      sections: [
        {
          h: '1. Real Vehicles & Recent Photos',
          p: 'All uploaded photographs must represent the actual vehicle, taken within recent months. Using photos of other cars, showroom promotional brochures, or stock images is grounds for immediate listing rejection.',
        },
        {
          h: '2. Mandatory Registration Book Smart Card',
          p: 'No listing can be published live without an authentic vehicle registration card. The registration number, engine number, and model year are read by OCR and permanently locked.',
        },
        {
          h: '3. Transparent & All-Inclusive Pricing',
          p: 'Listings must clearly declare the true daily rate, captain addon charges, fuel responsibility, and security deposit terms. Hidden mandatory surcharges are strictly banned.',
        },
      ],
    },
    safety: {
      title: 'Community Safety Guidelines',
      version: 'Version 1 · Effective 1 November 2026',
      sections: [
        {
          h: '1. Physical Inspection at Handover',
          p: 'Always inspect the vehicle exterior, interior, spare tyre, and fuel gauge together before signing any paperwork or transferring funds.',
        },
        {
          h: '2. Document Verification at Pick-up',
          p: 'Listers must visually inspect the original physical CNIC and driving licence of the renter. Renters should inspect the original vehicle registration smart card.',
        },
        {
          h: '3. Keep Conversations on WhatsApp & GoRido Inbox',
          p: 'Preserve all messages, pickup dates, rates, and condition receipts on WhatsApp or the GoRido chat thread as verifiable evidence in case of any dispute.',
        },
      ],
    },
  };

  const currentDoc = content[activeTab];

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
          {tabs.map((t) => {
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(t.id as any)}
                className={`h-10 px-4 rounded-[14px] text-xs font-heading font-bold border transition cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[var(--a)] text-white border-[var(--a)]'
                    : 'bg-[var(--card)] text-[var(--ink-2)] border-[var(--line)] hover:border-[var(--a)]/40'
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>

        {/* Title and version */}
        <div className="flex flex-col gap-1 border-b border-[var(--line)] pb-4">
          <h1 className="font-heading font-extrabold text-xl sm:text-3xl lg:text-4xl text-[var(--ink)] leading-tight">
            {currentDoc.title}
          </h1>
          <span className="text-xs text-[var(--mut)] font-medium">{currentDoc.version}</span>
        </div>

        {/* Document Sections */}
        <div className="rounded-[26px] bg-[var(--card)] border border-[var(--line)] p-5 sm:p-7 flex flex-col gap-6 shadow-2xs">
          {currentDoc.sections.map((s, idx) => (
            <div key={s.h} className="flex items-start gap-4">
              <span className="w-7 h-7 rounded-full bg-[var(--mint)] text-[var(--a)] font-bold text-xs flex items-center justify-center shrink-0 mt-0.5">
                {idx + 1}
              </span>
              <div className="flex flex-col gap-1.5">
                <h3 className="font-heading font-bold text-base text-[var(--ink)]">{s.h}</h3>
                <p className="text-xs sm:text-sm text-[var(--ink-2)] leading-relaxed">{s.p}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="p-4 rounded-[20px] bg-amber-500/12 border border-amber-500/30 text-xs text-amber-800 leading-relaxed font-medium">
          {brandName} operates as a direct connector in strict adherence to national and international marketplace regulations and regional document compliance standards.
        </div>
      </main>

      <AppFooter />
      <MobileNavBar />
    </div>
  );
}

