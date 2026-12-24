'use client';

import React, { useEffect, useState } from 'react';
import {
  Database,
  RefreshCw,
  ShieldCheck,
  UserCheck,
  Car,
  CreditCard,
  Activity,
  CheckCircle2,
  AlertTriangle,
  Check,
  X,
  Lock,
  Sparkles,
  Download,
  HardDrive,
} from 'lucide-react';
import { WhatsAppIcon } from '@/components/WhatsAppIcon';
import { fetchSystemSettings, updateSystemSettings } from '@/data/systemSettings';
import {
  COUNTRIES,
  DEFAULT_PARTNER_CITY_POLICY,
  PartnerCityPolicy,
  getCountryCitiesList,
} from '@/data/countries';
import {
  DEFAULT_LISTING_MODERATION_POLICY,
  ListingModerationPolicy,
} from '@/lib/listingModeration';
import { formatTransactionRefDisplay, isPendingTransactionRef } from '@/lib/paymentSlipOcr';
import { SlipVerifyModal } from '@/components/SlipVerifyModal';

export function AdminSystemControlTab() {
  const [waOtpEnabled, setWaOtpEnabled] = useState(false);
  const [isTogglingWa, setIsTogglingWa] = useState(false);
  const [cityPolicy, setCityPolicy] = useState<PartnerCityPolicy>(DEFAULT_PARTNER_CITY_POLICY);
  const [modPolicy, setModPolicy] = useState<ListingModerationPolicy>(DEFAULT_LISTING_MODERATION_POLICY);
  const [isSavingMod, setIsSavingMod] = useState(false);
  const [customCityInput, setCustomCityInput] = useState('');
  const [isSavingCities, setIsSavingCities] = useState(false);
  const [dbHealth, setDbHealth] = useState<any>(null);
  const [overview, setOverview] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);
  const [subTab, setSubTab] = useState<'health' | 'kyc' | 'listings' | 'subscriptions' | 'audit'>('health');
  const [ocrStatus, setOcrStatus] = useState<any>(null);
  const [geminiKeyDraft, setGeminiKeyDraft] = useState('');
  const [groqKeyDraft, setGroqKeyDraft] = useState('');
  const [ocrSpaceKeyDraft, setOcrSpaceKeyDraft] = useState('');
  const [isSavingOcrKeys, setIsSavingOcrKeys] = useState(false);
  const [isTogglingOcrMaster, setIsTogglingOcrMaster] = useState(false);
  const [verifyingSubModal, setVerifyingSubModal] = useState<any | null>(null);
  const [backupInfo, setBackupInfo] = useState<any>(null);
  const [isRunningBackup, setIsRunningBackup] = useState(false);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [settingsRes, healthRes, ovRes, bkRes] = await Promise.all([
        fetch('/api/settings', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
        fetch('/api/neon-health', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
        fetch('/api/admin/overview', { cache: 'no-store', credentials: 'include' })
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null),
        fetch('/api/admin/backups', { cache: 'no-store', credentials: 'include' })
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null),
      ]);
      if (settingsRes?.settings) {
        setWaOtpEnabled(Boolean(settingsRes.settings.whatsappVerificationEnabled));
        if (settingsRes.settings.partnerCityPolicy) {
          setCityPolicy(settingsRes.settings.partnerCityPolicy);
        }
        if (settingsRes.settings.listingModerationPolicy) {
          setModPolicy(settingsRes.settings.listingModerationPolicy);
        }
        if (settingsRes.settings.ocrVisionStatus) {
          setOcrStatus(settingsRes.settings.ocrVisionStatus);
        }
      } else {
        const s = await fetchSystemSettings().catch(() => null);
        if (s) setWaOtpEnabled(Boolean(s.whatsappVerificationEnabled));
      }
      if (healthRes) setDbHealth(healthRes);
      if (ovRes?.success) setOverview(ovRes);
      if (bkRes?.success) setBackupInfo(bkRes);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const flashNotice = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 4000);
  };

  const handleToggleWhatsApp = async () => {
    setIsTogglingWa(true);
    try {
      const target = !waOtpEnabled;
      const res = await updateSystemSettings({ whatsappVerificationEnabled: target });
      if (res.success) {
        setWaOtpEnabled(target);
        flashNotice(
          target
            ? 'WhatsApp OTP verification ACTIVATED for all new registrations.'
            : 'WhatsApp OTP verification DEACTIVATED. Direct registration is active.'
        );
      } else {
        flashNotice(res.error || 'Failed to update setting.');
      }
    } finally {
      setIsTogglingWa(false);
    }
  };

  const handleSaveCityPolicy = async (nextPolicy?: PartnerCityPolicy) => {
    const payload = nextPolicy || cityPolicy;
    setIsSavingCities(true);
    try {
      const res = await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ partnerCityPolicy: payload }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success) {
        setCityPolicy(data.settings?.partnerCityPolicy || payload);
        flashNotice(
          payload.partnerCityMode === 'ALL'
            ? `Partner cities set to ALL cities in ${payload.activeCountry} (persisted in Neon DB).`
            : `Partner cities restricted to ${payload.allowedPartnerCities.length} selected cities in ${payload.activeCountry}.`
        );
      } else {
        flashNotice(data?.error || 'Failed to save city policy.');
      }
    } finally {
      setIsSavingCities(false);
    }
  };

  const toggleAllowedCity = (cityName: string) => {
    setCityPolicy((prev) => {
      const exists = prev.allowedPartnerCities.some((c) => c.toLowerCase() === cityName.toLowerCase());
      const next = exists
        ? prev.allowedPartnerCities.filter((c) => c.toLowerCase() !== cityName.toLowerCase())
        : [...prev.allowedPartnerCities, cityName];
      return { ...prev, allowedPartnerCities: next };
    });
  };

  const handleAdminAction = async (action: string, targetId: string, value: any, label: string) => {
    try {
      const res = await fetch('/api/admin/overview', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ action, targetId, value }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success) {
        flashNotice(`Updated: ${label}`);
        await loadAll();
      } else {
        flashNotice(data?.error || 'Action failed — make sure you are signed in as Admin.');
      }
    } catch {
      flashNotice('Network error while updating Neon DB.');
    }
  };

  const stats = overview?.stats || {};

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xl">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[11px] font-bold mb-2">
            <Database className="w-3.5 h-3.5" />
            <span>Unified Neon PostgreSQL Control Center</span>
          </div>
          <h2 className="text-xl font-extrabold text-white tracking-tight">
            System Settings, Live Database & Security Controls
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Manage WhatsApp OTP verification, live Neon PostgreSQL health, KYC queue, all 5 listing categories, subscriptions, and audit logs in one place.
          </p>
        </div>

        <button
          type="button"
          onClick={loadAll}
          disabled={loading}
          className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-white flex items-center gap-2 cursor-pointer shrink-0 transition"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>{loading ? 'Syncing DB...' : 'Refresh Live DB'}</span>
        </button>
      </div>

      {notice && (
        <div className="p-3.5 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-200 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* WhatsApp OTP Verification Master Switch */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-[#25D366]/15 border border-[#25D366]/30 flex items-center justify-center shrink-0">
            <WhatsAppIcon className="w-6 h-6 text-[#25D366]" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-extrabold text-white">WhatsApp OTP Verification on Registration</h3>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                  waOtpEnabled
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                    : 'bg-slate-800 text-slate-400 border border-slate-700'
                }`}
              >
                {waOtpEnabled ? 'ACTIVE' : 'DISABLED'}
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-1">
              When enabled, new users must verify their phone via WhatsApp OTP before completing registration. Persisted in Neon DB <code className="text-emerald-300">system_settings</code>.
            </p>
          </div>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={waOtpEnabled}
          onClick={handleToggleWhatsApp}
          disabled={isTogglingWa}
          className={`px-4 py-2.5 rounded-xl text-xs font-extrabold transition cursor-pointer shrink-0 ${
            waOtpEnabled
              ? 'bg-rose-600 hover:bg-rose-700 text-white'
              : 'bg-[#0B6B4F] hover:bg-emerald-700 text-white'
          }`}
        >
          {isTogglingWa ? 'Saving...' : waOtpEnabled ? 'Disable WhatsApp OTP' : 'Enable WhatsApp OTP'}
        </button>
      </div>

      {/* AI Receipt OCR & Vision Engine (Grok / Groq / Gemini / OCR.space + Master ON/OFF Switch) */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <Sparkles className="w-4 h-4 text-emerald-400" />
              <h3 className="text-sm font-extrabold text-white">
                Smart Bank &amp; Wallet Receipt AI OCR (Transaction ID + Paid Amount)
              </h3>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold border ${
                  ocrStatus?.enabled === false
                    ? 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                    : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                }`}
              >
                {ocrStatus?.enabled === false
                  ? 'OCR TURNED OFF (MANUAL UPLOAD ONLY)'
                  : ocrStatus?.hasGroqKey
                  ? ocrStatus?.groqProvider === 'XAI_GROK'
                    ? 'GROK VISION AI ACTIVE'
                    : 'GROQ VISION AI ACTIVE'
                  : ocrStatus?.hasGeminiKey
                  ? 'GEMINI VISION AI ACTIVE'
                  : ocrStatus?.hasOcrSpaceKey
                  ? 'OCR.SPACE + SERVER OCR ACTIVE'
                  : 'BUILT-IN SERVER OCR ACTIVE'}
              </span>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              Automatically reads Pakistani bank &amp; wallet screenshots (Meezan, Raast, JazzCash, EasyPaisa, SadaPay, NayaPay, HBL, UBL) on checkout to pre-fill the Transaction ID without ever blocking partners. If any external OCR API ever misbehaves, turn it <strong>OFF</strong> instantly with 1 click on the right.
            </p>
          </div>

          {/* 1-Click Master ON / OFF Switch for Partner Checkout Receipt OCR */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              role="switch"
              aria-checked={ocrStatus?.enabled !== false}
              disabled={isTogglingOcrMaster}
              onClick={async () => {
                const nextEnabled = ocrStatus?.enabled === false;
                setIsTogglingOcrMaster(true);
                try {
                  const res = await fetch('/api/settings', {
                    method: 'POST',
                    credentials: 'include',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ ocrVisionConfig: { enabled: nextEnabled } }),
                  });
                  const data = await res.json().catch(() => null);
                  if (res.ok && data?.success) {
                    setOcrStatus((prev: any) => ({ ...(prev || {}), enabled: nextEnabled }));
                    flashNotice(
                      nextEnabled
                        ? 'Receipt Auto-OCR ENABLED on Subscription Checkout!'
                        : 'Receipt Auto-OCR TURNED OFF — Checkout now uses pure manual slip upload without OCR.'
                    );
                    await loadAll();
                  } else {
                    flashNotice(data?.error || 'Could not toggle Receipt OCR.');
                  }
                } finally {
                  setIsTogglingOcrMaster(false);
                }
              }}
              className={`px-4 py-2.5 rounded-xl text-xs font-extrabold transition cursor-pointer ${
                ocrStatus?.enabled === false
                  ? 'bg-[#0B6B4F] hover:bg-emerald-700 text-white'
                  : 'bg-rose-600 hover:bg-rose-700 text-white'
              }`}
            >
              {isTogglingOcrMaster
                ? 'Updating...'
                : ocrStatus?.enabled === false
                ? 'Enable Receipt Auto-OCR'
                : 'Turn OFF Receipt OCR'}
            </button>
          </div>
        </div>

        {/* Sub-control: Smart Multi-Slip Amount Shortfall Helper Toggle */}
        <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-extrabold text-white">
                Smart Multi-Slip Amount Check on Checkout
              </span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                  ocrStatus?.enabled !== false && ocrStatus?.autoVerifyAmountOnCheckout !== false
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'bg-slate-800 text-slate-400'
                }`}
              >
                {ocrStatus?.enabled === false
                  ? 'PAUSED (OCR OFF)'
                  : ocrStatus?.autoVerifyAmountOnCheckout !== false
                  ? 'ON (AI Vision High-Confidence Only)'
                  : 'OFF (TID Auto-Fill Only)'}
              </span>
            </div>
            <p className="text-[11px] text-slate-400 mt-0.5">
              When ON, if AI Vision reads a partial transfer (e.g. Rs. 4,000 paid against Rs. 5,000 due), it politely prompts for a 2nd slip (Rs. 1,000 remaining) without blocking submission. Turn OFF if you want TID auto-fill only.
            </p>
          </div>
          <button
            type="button"
            disabled={isTogglingOcrMaster || ocrStatus?.enabled === false}
            onClick={async () => {
              const nextAmtCheck = ocrStatus?.autoVerifyAmountOnCheckout === false;
              setIsTogglingOcrMaster(true);
              try {
                const res = await fetch('/api/settings', {
                  method: 'POST',
                  credentials: 'include',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    ocrVisionConfig: { autoVerifyAmountOnCheckout: nextAmtCheck },
                  }),
                });
                const data = await res.json().catch(() => null);
                if (res.ok && data?.success) {
                  setOcrStatus((prev: any) => ({
                    ...(prev || {}),
                    autoVerifyAmountOnCheckout: nextAmtCheck,
                  }));
                  flashNotice(
                    nextAmtCheck
                      ? 'Smart Multi-Slip Amount Check ENABLED.'
                      : 'Smart Amount Check turned OFF — OCR will auto-fill Transaction ID only.'
                  );
                  await loadAll();
                } else {
                  flashNotice(data?.error || 'Could not update amount check setting.');
                }
              } finally {
                setIsTogglingOcrMaster(false);
              }
            }}
            className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white text-xs font-bold cursor-pointer shrink-0 disabled:opacity-40"
          >
            {ocrStatus?.autoVerifyAmountOnCheckout === false
              ? 'Enable Amount Check'
              : 'Disable Amount Check'}
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className="p-3 rounded-2xl bg-slate-950 border border-slate-800 space-y-1.5">
            <div className="flex items-center justify-between gap-1">
              <span className="font-bold text-white">1. Grok / Groq Vision AI</span>
              <div className="flex items-center gap-1">
                <span
                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                    ocrStatus?.hasGroqKey
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  {ocrStatus?.hasGroqKey ? `Active (${ocrStatus.groqMasked})` : 'Optional'}
                </span>
                {ocrStatus?.hasGroqKey && ocrStatus.groqMasked !== 'ENV (.env)' && (
                  <button
                    type="button"
                    title="Remove saved Grok/Groq key"
                    onClick={async () => {
                      await fetch('/api/settings', {
                        method: 'POST',
                        credentials: 'include',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ ocrVisionConfig: { groqApiKey: '__CLEAR__', xaiApiKey: '__CLEAR__' } }),
                      });
                      flashNotice('Removed saved Grok/Groq Vision API key.');
                      await loadAll();
                    }}
                    className="px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-300 hover:bg-rose-500/30 text-[10px] font-bold cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>
            <input suppressHydrationWarning
              type="password"
              value={groqKeyDraft}
              onChange={(e) => setGroqKeyDraft(e.target.value)}
              placeholder={ocrStatus?.hasGroqKey ? 'Paste new gsk_... or xai-... key to replace...' : 'gsk_... (Groq) or xai-... (xAI Grok)'}
              className="w-full h-9 px-2.5 rounded-xl bg-slate-900 border border-slate-700 text-xs font-mono text-white outline-none focus:border-emerald-400"
            />
          </div>

          <div className="p-3 rounded-2xl bg-slate-950 border border-slate-800 space-y-1.5">
            <div className="flex items-center justify-between gap-1">
              <span className="font-bold text-white">2. Google Gemini Flash (Free)</span>
              <div className="flex items-center gap-1">
                <span
                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                    ocrStatus?.hasGeminiKey
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  {ocrStatus?.hasGeminiKey ? `Saved (${ocrStatus.geminiMasked})` : 'Optional'}
                </span>
                {ocrStatus?.hasGeminiKey && ocrStatus.geminiMasked !== 'ENV (.env)' && (
                  <button
                    type="button"
                    onClick={async () => {
                      await fetch('/api/settings', {
                        method: 'POST',
                        credentials: 'include',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ ocrVisionConfig: { geminiApiKey: '__CLEAR__' } }),
                      });
                      flashNotice('Removed saved Gemini API key.');
                      await loadAll();
                    }}
                    className="px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-300 hover:bg-rose-500/30 text-[10px] font-bold cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>
            <input suppressHydrationWarning
              type="password"
              value={geminiKeyDraft}
              onChange={(e) => setGeminiKeyDraft(e.target.value)}
              placeholder={ocrStatus?.hasGeminiKey ? 'Paste new key to replace...' : 'AIzaSy... (Free from aistudio.google.com)'}
              className="w-full h-9 px-2.5 rounded-xl bg-slate-900 border border-slate-700 text-xs font-mono text-white outline-none focus:border-emerald-400"
            />
          </div>

          <div className="p-3 rounded-2xl bg-slate-950 border border-slate-800 space-y-1.5">
            <div className="flex items-center justify-between gap-1">
              <span className="font-bold text-white">3. OCR.space API (25k/mo Free)</span>
              <div className="flex items-center gap-1">
                <span
                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                    ocrStatus?.hasOcrSpaceKey
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  {ocrStatus?.hasOcrSpaceKey ? `Saved (${ocrStatus.ocrSpaceMasked})` : 'Optional'}
                </span>
                {ocrStatus?.hasOcrSpaceKey && ocrStatus.ocrSpaceMasked !== 'ENV (.env)' && (
                  <button
                    type="button"
                    onClick={async () => {
                      await fetch('/api/settings', {
                        method: 'POST',
                        credentials: 'include',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ ocrVisionConfig: { ocrSpaceApiKey: '__CLEAR__' } }),
                      });
                      flashNotice('Removed saved OCR.space API key.');
                      await loadAll();
                    }}
                    className="px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-300 hover:bg-rose-500/30 text-[10px] font-bold cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>
            <input suppressHydrationWarning
              type="password"
              value={ocrSpaceKeyDraft}
              onChange={(e) => setOcrSpaceKeyDraft(e.target.value)}
              placeholder={ocrStatus?.hasOcrSpaceKey ? 'Paste new key to replace...' : 'K8... (Free from ocr.space/ocrapi)'}
              className="w-full h-9 px-2.5 rounded-xl bg-slate-900 border border-slate-700 text-xs font-mono text-white outline-none focus:border-emerald-400"
            />
          </div>
        </div>

        <div className="flex items-center justify-between flex-wrap gap-2 pt-1">
          <span className="text-[11px] text-slate-400">
            Keys are stored server-side in Neon DB and never exposed to public browsers. Supports both <code className="text-emerald-300">gsk_...</code> (Groq Cloud) and <code className="text-sky-300">xai-...</code> (xAI Grok).
          </span>
          <button
            type="button"
            disabled={isSavingOcrKeys || (!geminiKeyDraft.trim() && !groqKeyDraft.trim() && !ocrSpaceKeyDraft.trim())}
            onClick={async () => {
              setIsSavingOcrKeys(true);
              try {
                const payload: Record<string, string> = {};
                if (geminiKeyDraft.trim()) payload.geminiApiKey = geminiKeyDraft.trim();
                if (groqKeyDraft.trim()) payload.groqApiKey = groqKeyDraft.trim();
                if (ocrSpaceKeyDraft.trim()) payload.ocrSpaceApiKey = ocrSpaceKeyDraft.trim();
                const res = await fetch('/api/settings', {
                  method: 'POST',
                  credentials: 'include',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ ocrVisionConfig: payload }),
                });
                const data = await res.json().catch(() => null);
                if (res.ok && data?.success) {
                  setGeminiKeyDraft('');
                  setGroqKeyDraft('');
                  setOcrSpaceKeyDraft('');
                  flashNotice('AI Receipt OCR API key(s) saved to Neon DB and active immediately!');
                  await loadAll();
                } else {
                  flashNotice(data?.error || 'Could not save OCR API keys.');
                }
              } finally {
                setIsSavingOcrKeys(false);
              }
            }}
            className="px-4 py-2 rounded-xl bg-[#0B6B4F] hover:bg-emerald-700 text-white text-xs font-extrabold cursor-pointer transition disabled:opacity-50"
          >
            {isSavingOcrKeys ? 'Saving Keys...' : 'Save AI OCR Keys'}
          </button>
        </div>
      </div>

      {/* Partner Operating Cities & Country Control */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-extrabold text-white">
              Partner Operating Cities &amp; Country Control (Database Synced)
            </h3>
            <p className="text-xs text-slate-400 mt-1">
              Customers can register from any city in the country. Partners &amp; Listers can only register and list in the cities you allow below.
            </p>
          </div>
          <button
            type="button"
            onClick={() => handleSaveCityPolicy()}
            disabled={isSavingCities}
            className="px-4 py-2 rounded-xl bg-[#0B6B4F] hover:bg-emerald-700 text-white text-xs font-extrabold cursor-pointer shrink-0 transition"
          >
            {isSavingCities ? 'Saving...' : 'Save City Policy'}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="flex flex-col gap-1.5">
            <span className="text-[11px] font-bold text-slate-400 uppercase">Active Country</span>
            <select suppressHydrationWarning
              value={cityPolicy.activeCountry}
              onChange={(e) => {
                const code = e.target.value;
                const cCities = getCountryCitiesList(code);
                setCityPolicy((prev) => ({
                  ...prev,
                  activeCountry: code,
                  allowedPartnerCities: cCities.slice(0, 3),
                }));
              }}
              className="h-10 rounded-xl bg-slate-950 border border-slate-700 px-3 text-xs font-bold text-white outline-none"
            >
              {COUNTRIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.flag} {c.name} ({c.code})
                </option>
              ))}
            </select>
          </label>

          <div className="flex flex-col gap-1.5">
            <span className="text-[11px] font-bold text-slate-400 uppercase">Partner City Mode</span>
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-950 border border-slate-800 text-xs font-bold">
              <button
                type="button"
                onClick={() => setCityPolicy((prev) => ({ ...prev, partnerCityMode: 'ALL' }))}
                className={`py-1.5 rounded-lg transition cursor-pointer ${
                  cityPolicy.partnerCityMode === 'ALL'
                    ? 'bg-[#0B6B4F] text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                All Cities in Country
              </button>
              <button
                type="button"
                onClick={() => setCityPolicy((prev) => ({ ...prev, partnerCityMode: 'SELECTED' }))}
                className={`py-1.5 rounded-lg transition cursor-pointer ${
                  cityPolicy.partnerCityMode === 'SELECTED'
                    ? 'bg-[#0B6B4F] text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Selected Cities Only
              </button>
            </div>
          </div>
        </div>

        {/* Admin Permission: Allow Paid Partners to Add Custom Cities */}
        <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-950 border border-slate-800">
          <div>
            <span className="text-xs font-bold text-white block">
              Allow Paid Partners to Add Custom Cities
            </span>
            <span className="text-[11px] text-slate-400">
              When OFF (default), partners can only pick Admin-approved cities. When ON, subscribed partners can add a new city into the global database.
            </span>
          </div>
          <button
            type="button"
            onClick={() =>
              setCityPolicy((prev) => ({ ...prev, allowCustomCity: !prev.allowCustomCity }))
            }
            className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition cursor-pointer shrink-0 ${
              cityPolicy.allowCustomCity
                ? 'bg-emerald-600 text-white'
                : 'bg-slate-800 text-slate-300'
            }`}
          >
            {cityPolicy.allowCustomCity ? 'ALLOWED' : 'RESTRICTED'}
          </button>
        </div>

        {cityPolicy.partnerCityMode === 'SELECTED' && (
          <div className="space-y-2.5 pt-2 border-t border-slate-800">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <span className="text-xs font-bold text-slate-300">
                Select Allowed Partner Cities ({cityPolicy.allowedPartnerCities.length} selected)
              </span>
              <div className="flex items-center gap-2">
                <input suppressHydrationWarning
                  type="text"
                  value={customCityInput}
                  onChange={(e) => setCustomCityInput(e.target.value)}
                  placeholder="Add custom city..."
                  className="h-8 px-2.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    const val = customCityInput.trim();
                    if (val && !cityPolicy.allowedPartnerCities.includes(val)) {
                      setCityPolicy((prev) => ({
                        ...prev,
                        allowedPartnerCities: [...prev.allowedPartnerCities, val],
                      }));
                      setCustomCityInput('');
                    }
                  }}
                  className="h-8 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold cursor-pointer"
                >
                  + Add
                </button>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {Array.from(new Set([...getCountryCitiesList(cityPolicy.activeCountry), ...cityPolicy.allowedPartnerCities])).map((cName) => {
                const selected = cityPolicy.allowedPartnerCities.some(
                  (x) => x.toLowerCase() === cName.toLowerCase()
                );
                return (
                  <button
                    key={cName}
                    type="button"
                    onClick={() => toggleAllowedCity(cName)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                      selected
                        ? 'bg-[#0B6B4F] text-white border border-emerald-400/50'
                        : 'bg-slate-950 text-slate-400 border border-slate-800 hover:text-white'
                    }`}
                  >
                    {selected ? '✓ ' : '+ '}
                    {cName}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Paid Subscriber Auto-Approval & Content Safety Policy */}
      <div className="p-5 rounded-3xl bg-slate-900 border border-slate-800 text-white space-y-4 shadow-md">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-heading font-extrabold text-sm sm:text-base flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-emerald-400" />
              <span>Paid Subscriber Ad Auto-Approval &amp; Safety Filter</span>
            </h3>
            <p className="text-xs text-slate-300 mt-0.5">
              Auto-approve clean ads from paid subscribers after a chosen delay. Any ad containing abusive, drug, weapon, adult, or trafficking words is ALWAYS held as Suspicious for manual Admin review.
            </p>
          </div>
          <button
            type="button"
            disabled={isSavingMod}
            onClick={async () => {
              setIsSavingMod(true);
              try {
                const res = await fetch('/api/settings', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ listingModerationPolicy: modPolicy }),
                });
                if (res.ok) {
                  flashNotice('✅ Auto-approval & content safety policy saved to Neon DB!');
                } else {
                  flashNotice('Failed to save moderation policy.');
                }
              } finally {
                setIsSavingMod(false);
              }
            }}
            className="px-4 py-2 rounded-xl bg-[#0B6B4F] hover:bg-[#08513C] text-white text-xs font-extrabold transition cursor-pointer shrink-0 disabled:opacity-50"
          >
            {isSavingMod ? 'Saving...' : 'Save Auto-Approval Policy'}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="flex items-center justify-between p-3 rounded-xl bg-slate-950 border border-slate-800">
            <div>
              <span className="text-xs font-bold text-white block">Auto-Approve Paid Subscribers</span>
              <span className="text-[11px] text-slate-400">Only clean ads from active paid accounts</span>
            </div>
            <button
              type="button"
              onClick={() =>
                setModPolicy((p) => ({ ...p, autoApprovePaidSubscribers: !p.autoApprovePaidSubscribers }))
              }
              className={`px-3 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer ${
                modPolicy.autoApprovePaidSubscribers
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-800 text-slate-300'
              }`}
            >
              {modPolicy.autoApprovePaidSubscribers ? 'ON' : 'OFF'}
            </button>
          </div>

          <div className="flex items-center justify-between p-3 rounded-xl bg-slate-950 border border-slate-800 gap-2">
            <div>
              <span className="text-xs font-bold text-white block">Auto-Approval Delay</span>
              <span className="text-[11px] text-slate-400">Minutes after ad submission</span>
            </div>
            <select suppressHydrationWarning
              value={modPolicy.autoApproveDelayMinutes}
              onChange={(e) =>
                setModPolicy((p) => ({ ...p, autoApproveDelayMinutes: Number(e.target.value) }))
              }
              className="h-9 px-2.5 rounded-lg bg-slate-900 border border-slate-700 text-xs font-bold text-white outline-none cursor-pointer"
            >
              <option value={0}>0 min (Instant)</option>
              <option value={5}>5 minutes</option>
              <option value={15}>15 minutes</option>
              <option value={30}>30 minutes</option>
              <option value={60}>60 minutes</option>
            </select>
          </div>
        </div>
      </div>

      {/* Sub-navigation Pills */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'health', label: 'DB Health & Metrics', icon: Database },
          { id: 'kyc', label: `DB KYC Queue (${stats.pendingKyc ?? 0})`, icon: UserCheck },
          { id: 'listings', label: 'All 5 Categories (DB)', icon: Car },
          { id: 'subscriptions', label: `DB Subscriptions (${stats.pendingSubscriptions ?? 0})`, icon: CreditCard },
          { id: 'audit', label: 'Live Audit Logs', icon: Activity },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id as any)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
                subTab === t.id
                  ? 'bg-[#0B6B4F] text-white shadow-sm'
                  : 'bg-slate-900 text-slate-300 border border-slate-800 hover:bg-slate-800'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* Subtab 1: DB Health & Live Counts */}
      {subTab === 'health' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-400 uppercase">Neon PostgreSQL</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                    dbHealth?.services?.postgres?.connected
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'bg-rose-500/20 text-rose-300'
                  }`}
                >
                  {dbHealth?.services?.postgres?.connected ? 'CONNECTED' : 'CHECK ENV'}
                </span>
              </div>
              <p className="text-sm font-bold text-white">
                {dbHealth?.services?.postgres?.database || 'safarpk'} · {dbHealth?.services?.postgres?.tablesCount ?? '—'} tables
              </p>
              <p className="text-[11px] text-slate-400">
                Pooled: {dbHealth?.services?.postgres?.isPooled ? 'Yes (PgBouncer)' : 'Standard'} · Host: {dbHealth?.services?.postgres?.host || 'Neon Serverless'}
              </p>
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-400 uppercase">Object Storage</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                    dbHealth?.services?.objectStorage?.connected
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'bg-amber-500/20 text-amber-300'
                  }`}
                >
                  {dbHealth?.services?.objectStorage?.connected ? 'CONNECTED' : 'OPTIONAL'}
                </span>
              </div>
              <p className="text-sm font-bold text-white">
                Bucket: {dbHealth?.services?.objectStorage?.bucket || 'Configured via env'}
              </p>
              <p className="text-[11px] text-slate-400">
                Objects: {dbHealth?.services?.objectStorage?.objectCount ?? 0}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: 'DB Users', val: stats.totalUsers ?? 0 },
              { label: 'Rent Cars', val: stats.totalVehicles ?? 0 },
              { label: 'Drivers', val: stats.totalDrivers ?? 0 },
              { label: 'City-to-City', val: stats.totalIntercity ?? 0 },
              { label: 'Pick & Drop', val: stats.totalShuttles ?? 0 },
              { label: 'Movers', val: stats.totalMovers ?? 0 },
              { label: 'Bookings', val: stats.totalBookings ?? 0 },
              { label: 'Customer Leads', val: stats.totalLeads ?? 0 },
            ].map((m) => (
              <div key={m.label} className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
                <span className="text-[11px] text-slate-400 font-semibold block">{m.label}</span>
                <span className="text-2xl font-black text-white mt-1 block">{m.val}</span>
              </div>
            ))}
          </div>

          {/* Disaster Recovery: Off-Site Database + Media Files Backup Hub */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <HardDrive className="w-4 h-4 text-emerald-400" />
                  <span className="text-sm font-bold text-white">
                    Disaster Recovery Backup (Full PostgreSQL DB + All Uploaded Images/Files)
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300">
                    AUTO EVERY 6H + OFF-SITE SYNC
                  </span>
                </div>
                <p className="text-xs text-slate-400">
                  Every 6 hours (and on manual trigger), full PostgreSQL 18.7 dump + <code className="text-emerald-300">/var/www/rido-media</code> files are bundled and pushed off-site to your private GitHub backup repo &amp; cloud storage so you can restore anywhere in minutes.
                </p>
              </div>
              <button suppressHydrationWarning
                type="button"
                disabled={isRunningBackup}
                onClick={async () => {
                  setIsRunningBackup(true);
                  try {
                    const res = await fetch('/api/admin/backups', {
                      method: 'POST',
                      credentials: 'include',
                    });
                    const data = await res.json().catch(() => null);
                    if (res.ok && data?.success) {
                      setBackupInfo((prev: any) => ({ ...(prev || {}), backups: data.backups || [] }));
                      flashNotice(data.message || 'Full DB + Media backup completed and synced off-site!');
                    } else {
                      flashNotice(data?.error || 'Backup trigger failed.');
                    }
                  } finally {
                    setIsRunningBackup(false);
                  }
                }}
                className="px-4 py-2.5 rounded-xl bg-[#0B6B4F] hover:bg-[#095740] disabled:opacity-60 text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer transition"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isRunningBackup ? 'animate-spin' : ''}`} />
                <span>{isRunningBackup ? 'Creating & Syncing Backup...' : 'Run Full Backup Now'}</span>
              </button>
            </div>

            {Array.isArray(backupInfo?.backups) && backupInfo.backups.length > 0 && (
              <div className="divide-y divide-slate-800 border border-slate-800 rounded-xl overflow-hidden">
                {backupInfo.backups.slice(0, 6).map((b: any) => (
                  <div key={b.name} className="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 bg-slate-950/50">
                    <div>
                      <span className="text-xs font-mono font-bold text-white block">{b.name}</span>
                      <span className="text-[11px] text-slate-400">
                        {(Number(b.sizeBytes || 0) / (1024 * 1024)).toFixed(2)} MB · {new Date(b.createdAt).toLocaleString()}
                      </span>
                    </div>
                    <a
                      href={`/api/admin/backups?download=${encodeURIComponent(b.name)}`}
                      className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-emerald-300 text-xs font-bold inline-flex items-center gap-1.5 transition"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download Bundle (.tar.gz)</span>
                    </a>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Subtab 2: DB KYC Queue */}
      {subTab === 'kyc' && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3">
          <h3 className="text-sm font-extrabold text-white">Partner & Driver KYC Verification (Neon DB)</h3>
          <div className="divide-y divide-slate-800">
            {(overview?.users || [])
              .filter((u: any) => u.role !== 'CUSTOMER')
              .slice(0, 30)
              .map((u: any) => (
                <div key={u.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold text-white">
                      {u.full_name} <span className="text-slate-400 font-normal">({u.role} · {u.city || 'PK'})</span>
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {u.phone} {u.email ? `· ${u.email}` : ''} · KYC: <strong className="text-emerald-300">{u.kyc_status}</strong>
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleAdminAction('update_kyc', u.id, 'VERIFIED', `${u.full_name} KYC Verified`)}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Check className="w-3 h-3" /> Verify
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAdminAction('toggle_block_user', u.id, !u.is_blocked, `${u.full_name} ${u.is_blocked ? 'Unblocked' : 'Blocked'}`)}
                      className={`px-3 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer ${
                        u.is_blocked ? 'bg-amber-600 text-white' : 'bg-slate-800 text-slate-300 hover:bg-rose-700 hover:text-white'
                      }`}
                    >
                      {u.is_blocked ? 'Unblock' : 'Block'}
                    </button>
                  </div>
                </div>
              ))}
          </div>
        </div>
      )}

      {/* Subtab 3: All 5 Categories Live DB Listings */}
      {subTab === 'listings' && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
          <h3 className="text-sm font-extrabold text-white">Live Neon DB Inventory Across All 5 Categories</h3>
          <div className="space-y-2 max-h-[480px] overflow-y-auto pr-1">
            {(overview?.vehicles || []).map((v: any) => (
              <div key={v.id} className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-3">
                <div>
                  <span className="text-[10px] font-bold uppercase text-emerald-400">Rent a Car</span>
                  <p className="text-xs font-bold text-white">{v.title} · {v.city}</p>
                  <p className="text-[11px] text-slate-400">Rs. {Number(v.daily_rate_pkr || 0).toLocaleString()}/day</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleAdminAction('toggle_pause_vehicle', v.id, !v.is_paused, `${v.title} ${v.is_paused ? 'Resumed' : 'Paused'}`)}
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer ${
                    v.is_paused ? 'bg-emerald-600 text-white' : 'bg-amber-600/20 text-amber-300 border border-amber-500/30'
                  }`}
                >
                  {v.is_paused ? 'Resume' : 'Pause'}
                </button>
              </div>
            ))}
            {(overview?.drivers || []).map((d: any) => (
              <div key={d.id} className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-3">
                <div>
                  <span className="text-[10px] font-bold uppercase text-sky-400">Driver</span>
                  <p className="text-xs font-bold text-white">{d.full_name} · {d.city}</p>
                  <p className="text-[11px] text-slate-400">Rs. {Number(d.daily_12h_rate_pkr || 0).toLocaleString()}/12h · {d.duty_status}</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleAdminAction('toggle_pause_driver', d.id, !d.is_paused, `${d.full_name} ${d.is_paused ? 'Resumed' : 'Paused'}`)}
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer ${
                    d.is_paused ? 'bg-emerald-600 text-white' : 'bg-amber-600/20 text-amber-300 border border-amber-500/30'
                  }`}
                >
                  {d.is_paused ? 'Resume' : 'Pause'}
                </button>
              </div>
            ))}
            {(overview?.shuttles || []).map((s: any) => (
              <div key={s.id} className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-3">
                <div>
                  <span className="text-[10px] font-bold uppercase text-purple-400">Pick & Drop</span>
                  <p className="text-xs font-bold text-white">{s.route_name} · {s.city}</p>
                  <p className="text-[11px] text-slate-400">Rs. {Number(s.monthly_fare_pkr || 0).toLocaleString()}/mo · {s.available_seats} seats</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleAdminAction('toggle_pause_shuttle', s.id, s.is_active, `${s.route_name} ${s.is_active ? 'Paused' : 'Activated'}`)}
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer ${
                    !s.is_active ? 'bg-emerald-600 text-white' : 'bg-amber-600/20 text-amber-300 border border-amber-500/30'
                  }`}
                >
                  {!s.is_active ? 'Activate' : 'Pause'}
                </button>
              </div>
            ))}
            {(overview?.movers || []).map((m: any) => (
              <div key={m.id} className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-3">
                <div>
                  <span className="text-[10px] font-bold uppercase text-orange-400">Movers & Shifting</span>
                  <p className="text-xs font-bold text-white">{m.company_name} · {m.city}</p>
                  <p className="text-[11px] text-slate-400">Base Rs. {Number(m.base_rate_pkr || 0).toLocaleString()}</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleAdminAction('toggle_pause_mover', m.id, !m.is_paused, `${m.company_name} ${m.is_paused ? 'Resumed' : 'Paused'}`)}
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer ${
                    m.is_paused ? 'bg-emerald-600 text-white' : 'bg-amber-600/20 text-amber-300 border border-amber-500/30'
                  }`}
                >
                  {m.is_paused ? 'Resume' : 'Pause'}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Subtab 4: DB Subscriptions */}
      {subTab === 'subscriptions' && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3">
          <h3 className="text-sm font-extrabold text-white">Subscription Records (Neon DB)</h3>
          <div className="divide-y divide-slate-800">
            {(overview?.subscriptions || []).map((s: any) => (
              <div key={s.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-bold text-white">
                    {s.full_name || 'Partner'} · {s.plan_name || 'Plan'} ({s.status})
                  </p>
                  <p className="text-[11px] text-slate-400">
                    {s.phone} · Quota: {s.current_used_quota}/{s.max_quota} · Ref:{' '}
                    <span className={isPendingTransactionRef(s.payment_reference) ? 'text-amber-300 font-bold' : 'font-mono text-slate-200'}>
                      {formatTransactionRefDisplay(s.payment_reference)}
                    </span>
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setVerifyingSubModal(s)}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold cursor-pointer"
                  >
                    {s.status === 'ACTIVE' ? 'Slip & TID' : 'Verify TID & Approve'}
                  </button>
                  {s.status !== 'REJECTED' && (
                    <button
                      type="button"
                      onClick={async () => {
                        const reason = prompt('Enter rejection reason for this subscription:', 'Payment could not be verified.');
                        if (!reason) return;
                        const res = await fetch('/api/subscriptions', {
                          method: 'PATCH',
                          credentials: 'include',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({ id: s.id, action: 'REJECT', rejectionReason: reason }),
                        });
                        const data = await res.json().catch(() => null);
                        if (res.ok && data?.success) {
                          flashNotice('Subscription payment rejected in Neon DB.');
                          await loadAll();
                        } else {
                          flashNotice(data?.error || 'Could not reject subscription.');
                        }
                      }}
                      className="px-3 py-1.5 rounded-lg bg-rose-600/20 text-rose-300 border border-rose-500/30 text-[11px] font-bold cursor-pointer"
                    >
                      Reject
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Subtab 5: Audit Logs */}
      {subTab === 'audit' && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3">
          <h3 className="text-sm font-extrabold text-white">Tamper-Evident Audit Logs (Neon DB)</h3>
          <div className="space-y-2 max-h-[420px] overflow-y-auto">
            {(overview?.auditLogs || []).map((a: any) => (
              <div key={a.id} className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 text-[11px] flex items-center justify-between gap-2">
                <div>
                  <span className="font-bold text-emerald-400">{a.action_type}</span>
                  <span className="text-slate-400"> · {a.actor_role} · {a.target_resource}</span>
                </div>
                <span className="text-slate-500">{new Date(a.created_at).toLocaleString()}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {verifyingSubModal && (
        <SlipVerifyModal
          slipUrl={verifyingSubModal.payment_slip_url || null}
          slipUrls={
            Array.isArray(verifyingSubModal.payment_slip_urls) && verifyingSubModal.payment_slip_urls.length > 0
              ? verifyingSubModal.payment_slip_urls
              : verifyingSubModal.payment_slip_url
              ? [verifyingSubModal.payment_slip_url]
              : []
          }
          expectedAmountPkr={Number(verifyingSubModal.amount_paid_pkr ?? verifyingSubModal.price_pkr ?? 0)}
          subscriptionId={verifyingSubModal.id}
          currentReference={verifyingSubModal.payment_reference}
          subscriptionStatus={verifyingSubModal.status}
          partnerName={verifyingSubModal.business_name || verifyingSubModal.full_name || 'Partner'}
          partnerPhone={verifyingSubModal.phone || ''}
          planName={verifyingSubModal.plan_name || 'Partner Subscription'}
          paymentMode={verifyingSubModal.payment_mode || 'Bank / Wallet Transfer'}
          onReferenceSaved={async (newRef) => {
            setVerifyingSubModal((prev: any) => (prev ? { ...prev, payment_reference: newRef } : null));
            await loadAll();
          }}
          onApproveWithTid={async (subId, tidToSave) => {
            const res = await fetch('/api/subscriptions', {
              method: 'PATCH',
              credentials: 'include',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                id: subId,
                action: 'APPROVE',
                ...(tidToSave && !isPendingTransactionRef(tidToSave) ? { paymentReference: tidToSave } : {}),
              }),
            });
            const data = await res.json().catch(() => null);
            if (!res.ok || !data?.success) {
              throw new Error(data?.error || 'Could not approve subscription.');
            }
            flashNotice('Subscription verified, stacked & ledger confirmed in Neon DB!');
            await loadAll();
          }}
          onRejectSubscription={async (subId, reason) => {
            const res = await fetch('/api/subscriptions', {
              method: 'PATCH',
              credentials: 'include',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ id: subId, action: 'REJECT', rejectionReason: reason }),
            });
            const data = await res.json().catch(() => null);
            if (!res.ok || !data?.success) {
              throw new Error(data?.error || 'Could not reject subscription.');
            }
            flashNotice('Subscription rejected in Neon DB.');
            await loadAll();
          }}
          onClose={() => setVerifyingSubModal(null)}
        />
      )}
    </div>
  );
}

