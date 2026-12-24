'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { Check, Upload, Lock, MapPin, ArrowRight, AlertCircle } from 'lucide-react';
import { AppHeader } from '@/components/AppHeader';
import { AppFooter } from '@/components/AppFooter';
import { MobileNavBar } from '@/components/MobileNavBar';
import { getActiveUser, getUserDashboardPath, setActiveUser } from '@/data/userAuth';
import { useUiPreferences } from '@/app/context/UiPreferencesContext';

export default function VerifyPage() {
  const { t } = useUiPreferences();
  const [activeUser, setActiveUserState] = useState<ReturnType<typeof getActiveUser>>(null);
  const [isBusiness, setIsBusiness] = useState(true);

  const [blUploaded, setBlUploaded] = useState(false);
  const [blFile, setBlFile] = useState('');
  const [blUploading, setBlUploading] = useState(false);
  const [ntnNumber, setNtnNumber] = useState('');
  const [businessName, setBusinessName] = useState('');

  const [cnicUploaded, setCnicUploaded] = useState(false);
  const [cnicFile, setCnicFile] = useState('');
  const [cnicUploading, setCnicUploading] = useState(false);
  const [cnicNumber, setCnicNumber] = useState('');
  const [personName, setPersonName] = useState('');

  const [address, setAddress] = useState('');
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    const u = getActiveUser();
    setActiveUserState(u);
    if (u) {
      setPersonName(u.name || '');
      setBusinessName(u.businessName || '');
      setCnicNumber(u.nationalId || '');
      setAddress(u.city ? `${u.city}, Pakistan` : '');
      if (u.role === 'DRIVER' || u.role === 'CUSTOMER') setIsBusiness(false);
    }
  }, []);

  const uploadRealDocument = async (
    file: File,
    docType: 'BUSINESS_LICENSE' | 'CNIC_FRONT'
  ) => {
    if (docType === 'BUSINESS_LICENSE') setBlUploading(true);
    else setCnicUploading(true);
    setErrorMessage('');

    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('folder', 'safarpk/documents');
      fd.append('documentType', docType);
      if (docType === 'CNIC_FRONT' && cnicNumber.trim()) {
        fd.append('documentNumber', cnicNumber.trim());
      } else if (docType === 'BUSINESS_LICENSE' && ntnNumber.trim()) {
        fd.append('documentNumber', ntnNumber.trim());
      }

      const res = await fetch('/api/upload', {
        method: 'POST',
        credentials: 'include',
        body: fd,
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.secureUrl) {
        setErrorMessage(
          data?.error || 'Could not upload document. Please sign in and use a clear photo or PDF under 3 MB.'
        );
        return;
      }

      if (docType === 'BUSINESS_LICENSE') {
        setBlUploaded(true);
        setBlFile(file.name);
      } else {
        setCnicUploaded(true);
        setCnicFile(file.name);
      }
    } catch {
      setErrorMessage('Network error while uploading document.');
    } finally {
      if (docType === 'BUSINESS_LICENSE') setBlUploading(false);
      else setCnicUploading(false);
    }
  };

  const handleCnicInput = (raw: string) => {
    const digits = raw.replace(/\D/g, '').slice(0, 13);
    let formatted = digits;
    if (digits.length > 5 && digits.length <= 12) {
      formatted = `${digits.slice(0, 5)}-${digits.slice(5)}`;
    } else if (digits.length > 12) {
      formatted = `${digits.slice(0, 5)}-${digits.slice(5, 12)}-${digits.slice(12, 13)}`;
    }
    setCnicNumber(formatted);
  };

  const handleSubmitVerification = async () => {
    if (isBusiness && !blUploaded) {
      setErrorMessage(t('Please upload your business registration document.', 'Business registration document upload karein.'));
      return;
    }
    if (!cnicUploaded) {
      setErrorMessage(t('Please upload your National ID (CNIC) photo or PDF.', 'Apna CNIC upload karein.'));
      return;
    }
    if (!cnicNumber.trim() || cnicNumber.replace(/\D/g, '').length < 13) {
      setErrorMessage(t('Please enter your 13-digit CNIC number.', '13 digits ka CNIC number darj karein.'));
      return;
    }

    setErrorMessage('');
    setSubmitting(true);
    try {
      await fetch('/api/users/profile', {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: personName.trim() || undefined,
          businessName: isBusiness ? businessName.trim() || undefined : undefined,
          nationalId: cnicNumber.trim(),
          address: address.trim() || undefined,
        }),
      }).catch(() => { });

      const u = getActiveUser();
      if (u) {
        u.nationalId = cnicNumber.trim();
        if (isBusiness && businessName.trim()) u.businessName = businessName.trim();
        setActiveUser(u);
      }
      setIsSubmitted(true);
    } finally {
      setSubmitting(false);
    }
  };

  const dashHref = activeUser ? getUserDashboardPath(activeUser) : '/lister';

  return (
    <div className="min-h-screen bg-[var(--bg)] font-sans text-[var(--ink)] flex flex-col">
      <AppHeader />

      <main className="flex-1 max-w-[1040px] w-full mx-auto px-4 sm:px-8 py-8 md:py-12 pb-28 md:pb-14 flex flex-col gap-6">
        <div className="space-y-1">
          <span className="text-xs font-heading font-extrabold text-[var(--a)] uppercase tracking-wider">
            {t('Partner Profile & Identity Papers', 'Partner profile aur kagzaat')}
          </span>
          <h1 className="font-heading font-extrabold text-2xl sm:text-3xl text-[var(--ink)]">
            {t('Upload your identity & business papers', 'Apne shanakhti aur business kagzaat upload karein')}
          </h1>
          <p className="text-sm text-[var(--mut)]">
            {t(
              'Lay documents flat in good light. Our team reviews papers within 24 working hours.',
              'Kagzaat saaf roshni mein seedha rakh kar photo lein. 24 working hours mein tasdeeq ho jati hai.'
            )}
          </p>
        </div>

        {isSubmitted ? (
          <div className="rido-card p-7 sm:p-9 space-y-4 border-[var(--a)]">
            <div className="flex items-center gap-2.5">
              <span className="w-9 h-9 rounded-full bg-[var(--a)] text-white flex items-center justify-center font-bold">
                <Check className="w-5 h-5" />
              </span>
              <h2 className="font-heading font-extrabold text-xl text-[var(--ink)]">
                {t('Papers sent for checking', 'Kagzaat tasdeeq ke liye bhej diye gaye')}
              </h2>
            </div>
            <p className="text-sm text-[var(--mut)] leading-relaxed">
              {t(
                'Our verification team will review your papers within 24 working hours. You will be notified in your GoRido notification bell as soon as approved.',
                'Hamari team 24 working hours mein kagzaat check kar le gi aur aap ko notification mil jaye gi.'
              )}
            </p>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-3 py-1 rounded-full bg-[var(--mint)] text-[var(--gd)] text-xs font-bold">
                CNIC {cnicNumber} · {t('In review', 'Review mein')}
              </span>
              {isBusiness && ntnNumber && (
                <span className="px-3 py-1 rounded-full bg-[var(--mint)] text-[var(--gd)] text-xs font-bold">
                  NTN {ntnNumber} · {t('In review', 'Review mein')}
                </span>
              )}
            </div>
            <Link
              href={dashHref}
              className="inline-flex min-h-[46px] px-6 rounded-2xl bg-[var(--a)] text-white font-heading font-bold text-sm items-center justify-center hover:opacity-95 transition"
            >
              {t('Go to my dashboard', 'Apne dashboard par jayein')}
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
            {/* Left Card: Documents */}
            <section className="rido-card p-6 space-y-5">
              <span className="font-heading font-bold text-sm text-[var(--ink)] block">
                {t('You operate as', 'Aap kis taur par kaam karte hain')}
              </span>
              <div className="rido-seg grid grid-cols-2 text-xs font-heading font-bold">
                <button
                  type="button"
                  onClick={() => setIsBusiness(true)}
                  className={`p-3 rounded-xl text-left transition cursor-pointer ${isBusiness ? 'rido-seg-active' : 'text-[var(--mut)]'
                    }`}
                >
                  <span className="block font-bold">{t('Registered Business', 'Registered Business')}</span>
                  <span className="text-[10px] opacity-75 font-normal">
                    {t('Showroom or company', 'Showroom ya company')}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsBusiness(false)}
                  className={`p-3 rounded-xl text-left transition cursor-pointer ${!isBusiness ? 'rido-seg-active' : 'text-[var(--mut)]'
                    }`}
                >
                  <span className="block font-bold">{t('Individual', 'Infiradi')}</span>
                  <span className="text-[10px] opacity-75 font-normal">
                    {t('Private owner / driver', 'Zaati malik / driver')}
                  </span>
                </button>
              </div>

              {isBusiness && (
                <div className="space-y-2.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <label className="text-xs font-bold text-[var(--ink)] space-y-1">
                      <span>{t('Business / Showroom Name', 'Showroom ka naam')}</span>
                      <input suppressHydrationWarning
                        type="text"
                        value={businessName}
                        onChange={(e) => setBusinessName(e.target.value)}
                        placeholder="e.g. Executive Motors"
                        className="w-full h-10 px-3 rounded-xl border border-[var(--line)] bg-[var(--bg)] text-xs font-semibold text-[var(--ink)] outline-none focus:border-[var(--a)]"
                      />
                    </label>
                    <label className="text-xs font-bold text-[var(--ink)] space-y-1">
                      <span>{t('NTN / Registration No.', 'NTN / Reg No.')}</span>
                      <input suppressHydrationWarning
                        type="text"
                        value={ntnNumber}
                        onChange={(e) => setNtnNumber(e.target.value)}
                        placeholder="e.g. 7829104-1"
                        className="w-full h-10 px-3 rounded-xl border border-[var(--line)] bg-[var(--bg)] text-xs font-mono font-semibold text-[var(--ink)] outline-none focus:border-[var(--a)]"
                      />
                    </label>
                  </div>

                  {!blUploaded ? (
                    <label className="p-4 border-2 border-dashed border-[var(--line)] hover:border-[var(--a)] rounded-2xl bg-[var(--bg)] transition flex flex-col items-center justify-center gap-1.5 cursor-pointer text-xs font-semibold text-[var(--ink)]">
                      <Upload className="w-5 h-5 text-[var(--a)]" />
                      <span>
                        {blUploading
                          ? t('Uploading...', 'Upload ho raha hai...')
                          : t('Upload business certificate (Photo or PDF)', 'Business certificate upload karein')}
                      </span>
                      <input suppressHydrationWarning
                        type="file"
                        accept="image/*,application/pdf"
                        className="hidden"
                        disabled={blUploading}
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          e.target.value = '';
                          if (f) void uploadRealDocument(f, 'BUSINESS_LICENSE');
                        }}
                      />
                    </label>
                  ) : (
                    <div className="p-3 rounded-xl bg-[var(--mint)] border border-[var(--line)] flex items-center justify-between text-xs font-bold text-[var(--gd)]">
                      <span className="flex items-center gap-1.5 truncate">
                        <Check className="w-4 h-4 shrink-0" />
                        <span className="truncate">{blFile}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setBlUploaded(false)}
                        className="underline text-[11px] text-[var(--ink)] shrink-0 cursor-pointer"
                      >
                        {t('Replace', 'Badlein')}
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* CNIC */}
              <div className="space-y-2.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <label className="text-xs font-bold text-[var(--ink)] space-y-1">
                    <span>{t('Full Name on CNIC *', 'CNIC par mukammal naam *')}</span>
                    <input suppressHydrationWarning
                      type="text"
                      value={personName}
                      onChange={(e) => setPersonName(e.target.value)}
                      placeholder="Full legal name"
                      className="w-full h-10 px-3 rounded-xl border border-[var(--line)] bg-[var(--bg)] text-xs font-semibold text-[var(--ink)] outline-none focus:border-[var(--a)]"
                    />
                  </label>
                  <label className="text-xs font-bold text-[var(--ink)] space-y-1">
                    <span>{t('13-Digit CNIC Number *', '13 digits ka CNIC *')}</span>
                    <input suppressHydrationWarning
                      type="text"
                      value={cnicNumber}
                      onChange={(e) => handleCnicInput(e.target.value)}
                      placeholder="42101-1234567-1"
                      className="w-full h-10 px-3 rounded-xl border border-[var(--line)] bg-[var(--bg)] text-xs font-mono font-semibold text-[var(--ink)] outline-none focus:border-[var(--a)]"
                    />
                  </label>
                </div>

                {!cnicUploaded ? (
                  <label className="p-5 border-2 border-dashed border-[var(--line)] hover:border-[var(--a)] rounded-2xl bg-[var(--bg)] transition flex flex-col items-center justify-center gap-1.5 cursor-pointer text-xs font-semibold text-[var(--ink)]">
                    <Upload className="w-5 h-5 text-[var(--a)]" />
                    <span>
                      {cnicUploading
                        ? t('Uploading CNIC...', 'CNIC upload ho raha hai...')
                        : t('Take a photo or upload CNIC', 'CNIC ki saaf tasveer upload karein')}
                    </span>
                    <span className="text-[11px] text-[var(--mut)] font-normal">
                      {t('Lay it flat, in good light', 'Saaf roshni mein seedha rakhein')}
                    </span>
                    <input suppressHydrationWarning
                      type="file"
                      accept="image/*,application/pdf"
                      className="hidden"
                      disabled={cnicUploading}
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        e.target.value = '';
                        if (f) void uploadRealDocument(f, 'CNIC_FRONT');
                      }}
                    />
                  </label>
                ) : (
                  <div className="p-3 rounded-xl bg-[var(--mint)] border border-[var(--line)] flex items-center justify-between text-xs font-bold text-[var(--gd)]">
                    <span className="flex items-center gap-1.5 truncate">
                      <Check className="w-4 h-4 shrink-0" />
                      <span className="truncate">{cnicFile}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setCnicUploaded(false)}
                      className="underline text-[11px] text-[var(--ink)] shrink-0 cursor-pointer"
                    >
                      {t('Replace', 'Badlein')}
                    </button>
                  </div>
                )}
              </div>
            </section>

            {/* Right Card: Office Location & Submit */}
            <section className="rido-card p-6 space-y-5">
              <div>
                <h3 className="font-heading font-bold text-sm text-[var(--ink)]">
                  {t('Office / Operating Address', 'Office ya kaam ka pata')}
                </h3>
                <p className="text-xs text-[var(--mut)] mt-0.5">
                  {t(
                    'Enter your showroom, stand, or base neighbourhood for customer handovers.',
                    'Apne showroom, stand ya area ka pata likhein.'
                  )}
                </p>
              </div>

              <div className="relative h-44 rounded-2xl rido-vehicle-stage border border-[var(--line)] overflow-hidden flex items-center justify-center">
                <div className="relative flex flex-col items-center">
                  <MapPin className="w-8 h-8 text-[var(--a)]" />
                  <span className="text-[11px] font-bold bg-[var(--card)] text-[var(--ink)] border border-[var(--line)] px-2.5 py-0.5 rounded-lg mt-1.5">
                    {address || 'Pakistan'}
                  </span>
                </div>
              </div>

              <label className="flex flex-col gap-1.5 text-xs font-bold text-[var(--ink)]">
                <span>{t('Street / Area Address', 'Gali / Area ka pata')}</span>
                <input suppressHydrationWarning
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="e.g. Shahrah-e-Faisal, Block 6 PECHS, Karachi"
                  className="h-11 px-3.5 border border-[var(--line)] bg-[var(--bg)] rounded-xl font-semibold text-xs text-[var(--ink)] outline-none focus:border-[var(--a)]"
                />
              </label>

              <div className="p-3 rounded-xl bg-[var(--bg)] border border-[var(--line)] flex items-center gap-2 text-[11px] text-[var(--mut)]">
                <Lock className="w-3.5 h-3.5 text-[var(--a)] shrink-0" />
                <span>
                  {t(
                    'Documents are stored privately in encrypted verification storage and never shown raw on public pages.',
                    'Aap ke kagzaat mehfooz rehte hain aur public pages par khule nahi dikhaye jate.'
                  )}
                </span>
              </div>

              {errorMessage && (
                <div className="p-3 rounded-xl bg-[var(--bad-bg)] text-[var(--bad)] text-xs font-semibold flex items-center gap-1.5">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{errorMessage}</span>
                </div>
              )}

              <button
                type="button"
                disabled={submitting || blUploading || cnicUploading}
                onClick={() => void handleSubmitVerification()}
                className="w-full h-12 rounded-2xl bg-[var(--a)] text-white font-heading font-extrabold text-sm flex items-center justify-center gap-2 hover:opacity-95 disabled:opacity-50 transition cursor-pointer shadow-sm"
              >
                <span>
                  {submitting
                    ? t('Submitting...', 'Bheja ja raha hai...')
                    : t('Send papers for checking', 'Tasdeeq ke liye bhejein')}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </section>
          </div>
        )}
      </main>

      <AppFooter />
      <MobileNavBar />
    </div>
  );
}
