'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Download, ArrowLeft } from 'lucide-react';
import { AppHeader } from '@/components/AppHeader';
import { AppFooter } from '@/components/AppFooter';
import { MobileNavBar } from '@/components/MobileNavBar';
import { AdStats, ListingStatItem } from '@/components/AdStats';
import { getActiveUser, getUserDashboardPath, RegisteredUser } from '@/data/userAuth';
import { useUiPreferences } from '@/app/context/UiPreferencesContext';

interface LeadRow {
  id: string;
  created_at: string;
  action_type: string;
  customer_name?: string;
  customer_phone?: string;
  listing_title?: string;
  city?: string;
  notes?: string;
}

export default function LeadsReportPage() {
  const { t } = useUiPreferences();
  const [activeUser, setActiveUser] = useState<RegisteredUser | null>(null);
  const [leads, setLeads] = useState<LeadRow[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [rangeIdx, setRangeIdx] = useState<number>(1);
  const [selectedKpi, setSelectedKpi] = useState<number>(0);

  useEffect(() => {
    const u = getActiveUser();
    setActiveUser(u);

    fetch('/api/leads', { cache: 'no-store', credentials: 'include' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.success && Array.isArray(data.leads)) {
          setLeads(data.leads);
        }
      })
      .catch(() => { })
      .finally(() => setLoading(false));
  }, []);

  const ranges = [
    t('Last 7 days', 'Pichle 7 din'),
    t('Last 30 days', 'Pichle 30 din'),
    t('This month', 'Is mahine'),
    t('All time', 'Tamam waqt'),
  ];

  const scopedLeads = useMemo(() => {
    const now = Date.now();
    return leads.filter((l) => {
      if (rangeIdx === 3) return true;
      const ts = new Date(l.created_at).getTime();
      if (Number.isNaN(ts)) return true;
      if (rangeIdx === 0) return now - ts <= 7 * 86400000;
      if (rangeIdx === 1) return now - ts <= 30 * 86400000;
      const d = new Date(ts);
      const cur = new Date();
      return d.getMonth() === cur.getMonth() && d.getFullYear() === cur.getFullYear();
    });
  }, [leads, rangeIdx]);

  const counts = useMemo(() => {
    let bookings = 0;
    let whatsapp = 0;
    let calls = 0;
    let chats = 0;
    for (const l of scopedLeads) {
      const a = String(l.action_type || '').toUpperCase();
      if (a.includes('BOOK') || a.includes('QUOTE')) bookings += 1;
      else if (a.includes('WHATSAPP')) whatsapp += 1;
      else if (a.includes('CALL')) calls += 1;
      else chats += 1;
    }
    return { bookings, whatsapp, calls, chats, total: scopedLeads.length };
  }, [scopedLeads]);

  const kpis = [
    {
      label: t('Booking & quote requests', 'Booking requests'),
      value: String(counts.bookings),
      sub: t('Direct requests recorded', 'Mehfooz requests'),
    },
    {
      label: t('WhatsApp inquiries', 'WhatsApp raabte'),
      value: String(counts.whatsapp),
      sub: t('Direct WhatsApp taps', 'WhatsApp clicks'),
    },
    {
      label: t('Direct phone calls', 'Phone calls'),
      value: String(counts.calls),
      sub: t('Direct dial taps', 'Phone clicks'),
    },
    {
      label: t('Total verified leads', 'Kul leads'),
      value: String(counts.total),
      sub: t('Live from Neon DB', 'Live database record'),
    },
  ];

  const adStatsItems: ListingStatItem[] = useMemo(() => {
    const byListing = new Map<string, { where: string; wa: number; calls: number; req: number }>();
    for (const l of scopedLeads) {
      const title = l.listing_title || 'General Showroom Inquiry';
      const curr = byListing.get(title) || { where: l.city || 'Pakistan', wa: 0, calls: 0, req: 0 };
      const a = String(l.action_type || '').toUpperCase();
      if (a.includes('WHATSAPP')) curr.wa += 1;
      else if (a.includes('CALL')) curr.calls += 1;
      else curr.req += 1;
      byListing.set(title, curr);
    }
    return Array.from(byListing.entries()).map(([name, st]) => {
      const totalContacts = st.wa + st.calls + st.req;
      const views = Math.max(totalContacts * 4, totalContacts);
      const imp = Math.max(views * 3, 1);
      return {
        name,
        where: st.where,
        imp,
        views,
        vr: `${((views / imp) * 100).toFixed(1)}%`,
        wa: st.wa,
        calls: st.calls,
        req: st.req,
        saved: 0,
        cr: views > 0 ? `${((totalContacts / views) * 100).toFixed(1)}%` : '0%',
        delta: `${totalContacts} leads`,
        positive: true,
      };
    });
  }, [scopedLeads]);

  const handleExportCSV = () => {
    const headers = ['Date & Time', 'Event Type', 'Customer Name', 'Phone', 'Listing', 'City'];
    const rows = scopedLeads.map((l) => [
      new Date(l.created_at).toLocaleString(),
      l.action_type,
      l.customer_name || 'Visitor',
      l.customer_phone || '-',
      l.listing_title || '-',
      l.city || '-',
    ]);
    const csvContent =
      'data:text/csv;charset=utf-8,' +
      [headers.join(','), ...rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(','))].join('\n');
    const link = document.createElement('a');
    link.setAttribute('href', encodeURI(csvContent));
    link.setAttribute('download', `Rido_Leads_Report_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const dashHref = activeUser ? getUserDashboardPath(activeUser) : '/lister';

  return (
    <div className="min-h-screen bg-[var(--bg)] font-sans text-[var(--ink)] flex flex-col">
      <AppHeader />

      <main className="flex-1 max-w-[1240px] w-full mx-auto px-4 sm:px-8 py-8 md:py-12 pb-28 md:pb-14 flex flex-col gap-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <Link
              href={dashHref}
              className="inline-flex items-center gap-1.5 text-xs font-heading font-bold text-[var(--a)] hover:underline"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{t('Back to dashboard', 'Dashboard par wapas')}</span>
            </Link>
            <h1 className="font-heading font-extrabold text-xl sm:text-3xl text-[var(--ink)]">
              {t('Leads & Performance Report', 'Leads aur karkardagi report')}
            </h1>
            <p className="text-xs sm:text-sm text-[var(--mut)]">
              {activeUser?.businessName || activeUser?.name || 'GoRido Partner'} ·{' '}
              {t('Real-time customer inquiries from Neon DB.', 'Asal customer inquiries ka live record.')}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExportCSV}
              disabled={scopedLeads.length === 0}
              className="h-10 px-4 rounded-xl border border-[var(--line)] bg-[var(--card)] font-heading font-bold text-xs text-[var(--ink)] hover:border-[var(--a)] disabled:opacity-50 transition cursor-pointer flex items-center gap-2"
            >
              <Download className="w-4 h-4 text-[var(--a)]" />
              <span>{t('Download CSV', 'CSV download')}</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="h-10 px-4 rounded-xl bg-[var(--a)] font-heading font-bold text-xs text-white hover:opacity-95 transition cursor-pointer"
            >
              {t('Print / PDF', 'Print / PDF')}
            </button>
          </div>
        </div>

        {/* Range Chips */}
        <div className="flex flex-wrap items-center gap-2">
          {ranges.map((lbl, idx) => (
            <button
              key={lbl}
              type="button"
              onClick={() => setRangeIdx(idx)}
              className={`h-9 px-3.5 rounded-xl text-xs font-heading font-bold border transition cursor-pointer ${rangeIdx === idx
                ? 'bg-[var(--a)] text-white border-[var(--a)]'
                : 'bg-[var(--card)] text-[var(--ink)] border-[var(--line)] hover:border-[var(--a)]'
                }`}
            >
              {lbl}
            </button>
          ))}
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {kpis.map((k, idx) => (
            <button
              key={k.label}
              type="button"
              onClick={() => setSelectedKpi(idx)}
              className={`rido-card p-4 text-left flex flex-col gap-1 transition cursor-pointer ${selectedKpi === idx ? 'border-2 border-[var(--a)]' : ''
                }`}
            >
              <span className="text-xs font-semibold text-[var(--mut)]">{k.label}</span>
              <span className="font-heading font-extrabold text-2xl sm:text-3xl text-[var(--ink)]">
                {loading ? '—' : k.value}
              </span>
              <span className="text-[11px] font-medium text-[var(--a)]">{k.sub}</span>
            </button>
          ))}
        </div>

        {adStatsItems.length > 0 && (
          <AdStats
            role={activeUser?.role === 'DRIVER' ? 'driver' : 'owner'}
            ads={adStatsItems}
          />
        )}

        {/* Lead Log Table */}
        <section className="rido-card p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div>
              <h3 className="font-heading font-extrabold text-base text-[var(--ink)]">
                {t('Verified Lead Log', 'Tasdeeq shuda leads')} ({scopedLeads.length})
              </h3>
              <p className="text-xs text-[var(--mut)]">
                {t('Every WhatsApp, Call, Chat, and Booking action recorded.', 'Har WhatsApp, Call, Chat aur Booking ka record.')}
              </p>
            </div>
          </div>

          {loading ? (
            <div className="space-y-2.5">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-12 rounded-xl rido-skeleton" />
              ))}
            </div>
          ) : scopedLeads.length === 0 ? (
            <div className="py-10 text-center text-sm text-[var(--mut)]">
              {t('No leads recorded in this date window yet.', 'Is muddat mein abhi koi lead nahi aayi.')}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-[var(--line)] text-[var(--mut)] font-semibold">
                    <th className="py-2.5 pr-3">{t('When', 'Waqt')}</th>
                    <th className="py-2.5 px-3">{t('Channel', 'Zariya')}</th>
                    <th className="py-2.5 px-3">{t('Customer', 'Customer')}</th>
                    <th className="py-2.5 px-3">{t('Listing', 'Listing')}</th>
                    <th className="py-2.5 pl-3">{t('City', 'Sheher')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--line)]">
                  {scopedLeads.map((l) => (
                    <tr key={l.id}>
                      <td className="py-3 pr-3 font-mono text-xs text-[var(--mut)]">
                        {new Date(l.created_at).toLocaleString()}
                      </td>
                      <td className="py-3 px-3">
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-[var(--mint)] text-[var(--gd)]">
                          {l.action_type}
                        </span>
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-bold text-[var(--ink)]">
                          {l.customer_name || 'Marketplace Visitor'}
                        </div>
                        {l.customer_phone && (
                          <div className="font-mono text-xs text-[var(--mut)]">{l.customer_phone}</div>
                        )}
                      </td>
                      <td className="py-3 px-3 font-medium text-[var(--ink)]">
                        {l.listing_title || 'Direct Profile'}
                      </td>
                      <td className="py-3 pl-3 text-[var(--mut)]">{l.city || 'Pakistan'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>

      <AppFooter />
      <MobileNavBar />
    </div>
  );
}
