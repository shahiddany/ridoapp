'use client';

import React, { useState, useEffect } from 'react';
import {
  Sparkles,
  Upload,
  Trash2,
  RefreshCw,
  Save,
  CheckCircle2,
  Image as ImageIcon,
  Monitor,
  Smartphone,
  Layers,
} from 'lucide-react';
import {
  getSiteBranding,
  saveSiteBranding,
  resetSiteBranding,
  DEFAULT_BRANDING,
  SiteBranding,
} from '@/data/branding';

export function AdminBrandingTab() {
  const [brandingState, setBrandingState] = useState<SiteBranding>(DEFAULT_BRANDING);
  const [brandingSaveMsg, setBrandingSaveMsg] = useState<string | null>(null);
  const [savingDb, setSavingDb] = useState(false);

  const [uploadingField, setUploadingField] = useState<string | null>(null);

  useEffect(() => {
    setBrandingState(getSiteBranding());
    fetch(`/api/settings?t=${Date.now()}`, { cache: 'no-store', credentials: 'include' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        const sb = data?.settings?.siteBranding;
        if (sb && typeof sb === 'object') {
          const merged = saveSiteBranding(sb);
          setBrandingState(merged);
        }
      })
      .catch(() => {});
  }, []);

  const uploadBrandingLogoFile = async (
    file: File,
    fieldKey: 'desktopLogoUrl' | 'mobileLogoUrl' | 'splashLogoUrl' | 'faviconUrl'
  ) => {
    const isTinySvg =
      (file.type === 'image/svg+xml' || file.name.toLowerCase().endsWith('.svg')) &&
      file.size <= 100 * 1024;

    if (isTinySvg) {
      const reader = new FileReader();
      reader.onload = (event) => {
        const dataUri = String(event.target?.result || '');
        if (dataUri) {
          setBrandingState((prev) => ({ ...prev, [fieldKey]: dataUri }));
          setBrandingSaveMsg('✓ Tiny SVG icon loaded (< 100KB). Click Save to persist in Neon DB.');
          setTimeout(() => setBrandingSaveMsg(null), 4000);
        }
      };
      reader.readAsDataURL(file);
      return;
    }

    if (file.type === 'image/svg+xml' || file.name.toLowerCase().endsWith('.svg')) {
      setBrandingSaveMsg('⚠️ SVG logos must be under 100KB, or upload a PNG/WebP/JPG image via cloud storage.');
      setTimeout(() => setBrandingSaveMsg(null), 4500);
      return;
    }

    setUploadingField(fieldKey);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('folder', 'safarpk/profiles');

      const res = await fetch('/api/upload', {
        method: 'POST',
        credentials: 'include',
        body: formData,
      });
      const data = await res.json().catch(() => null);
      const uploadedUrl = data?.secureUrl || data?.url;
      if (res.ok && data?.success && uploadedUrl) {
        setBrandingState((prev) => ({ ...prev, [fieldKey]: String(uploadedUrl) }));
        setBrandingSaveMsg('✓ Logo uploaded to cloud storage! Click "Save & Apply Logos Live" to publish.');
      } else {
        setBrandingSaveMsg(`⚠️ Upload failed: ${data?.error || `HTTP ${res.status}`}`);
      }
    } catch {
      setBrandingSaveMsg('⚠️ Network error uploading logo image.');
    } finally {
      setUploadingField(null);
      setTimeout(() => setBrandingSaveMsg(null), 5000);
    }
  };

  const handleDesktopFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) void uploadBrandingLogoFile(file, 'desktopLogoUrl');
    e.target.value = '';
  };

  const handleMobileFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) void uploadBrandingLogoFile(file, 'mobileLogoUrl');
    e.target.value = '';
  };

  const handleSplashFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) void uploadBrandingLogoFile(file, 'splashLogoUrl');
    e.target.value = '';
  };

  const handleFaviconFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) void uploadBrandingLogoFile(file, 'faviconUrl');
    e.target.value = '';
  };

  const handleSave = async () => {
    setSavingDb(true);
    saveSiteBranding(brandingState);
    try {
      const res = await fetch('/api/settings', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ siteBranding: brandingState }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success) {
        setBrandingSaveMsg('✓ Logos, Favicon & Brand Name saved to Neon DB and applied live!');
      } else {
        setBrandingSaveMsg(`⚠️ Saved locally, DB error: ${data?.error || res.status}`);
      }
    } catch {
      setBrandingSaveMsg('⚠️ Saved locally (network error saving to DB).');
    } finally {
      setSavingDb(false);
      setTimeout(() => setBrandingSaveMsg(null), 5000);
    }
  };

  const handleReset = async () => {
    if (confirm('Are you sure you want to restore the default Rido logo and branding?')) {
      const def = resetSiteBranding();
      setBrandingState(def);
      try {
        await fetch('/api/settings', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ siteBranding: DEFAULT_BRANDING }),
        });
      } catch {}
      setBrandingSaveMsg('✓ Branding reset to Rido defaults in DB!');
      setTimeout(() => setBrandingSaveMsg(null), 4000);
    }
  };

  return (
    <div className="bg-slate-900/80 rounded-3xl border border-slate-800 p-6 space-y-6 shadow-xl text-xs">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-800">
        <div>
          <h3 className="font-extrabold text-base text-white flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-amber-400" />
            <span>Portal Branding & Custom Logos</span>
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Configure custom marketplace logos for Desktop Header, Mobile Top Bar, and Mobile Splash Screen. Recommended dimensions are specified for each viewport.
          </p>
        </div>
        {brandingSaveMsg && (
          <span className="text-xs font-bold text-emerald-400 bg-emerald-950/80 border border-emerald-700 px-3.5 py-1.5 rounded-full animate-in fade-in shrink-0">
            {brandingSaveMsg}
          </span>
        )}
      </div>

      {/* Grid: 4 Logo Cards (Desktop, Mobile, Splash Screen, Favicon) */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
        {/* 1. Desktop Logo Card */}
        <div className="p-5 rounded-2xl bg-slate-950 border border-slate-800 space-y-4 flex flex-col justify-between">
          <div className="space-y-3">
            <div className="flex items-center justify-between border-b border-slate-800/80 pb-2.5">
              <div className="flex items-center gap-2">
                <Monitor className="w-4 h-4 text-blue-400" />
                <span className="px-2 py-0.5 rounded-md text-[10px] font-black bg-blue-500/20 text-blue-300 border border-blue-500/40">
                  DESKTOP LOGO
                </span>
              </div>
              <span className="text-[10px] text-slate-400">Header Bar</span>
            </div>

            {/* Size Specification */}
            <div className="p-3 rounded-xl bg-blue-950/30 border border-blue-900/40 space-y-1">
              <p className="text-[11px] font-bold text-blue-300">
                📐 Recommended Dimensions:
              </p>
              <p className="text-[11px] text-slate-300 leading-relaxed font-mono">
                <strong className="text-white">240 × 60 px</strong> (Height 40-48px).<br />
                Format: <strong className="text-white">PNG (Transparent)</strong> or <strong className="text-white">SVG</strong>.
              </p>
            </div>

            {/* Live Preview Box */}
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center justify-between">
                <span>Live Preview:</span>
                <span className="text-[9px] font-mono text-slate-500">
                  {brandingState.desktopLogoUrl ? 'Custom' : 'Default'}
                </span>
              </label>
              <div className="p-3 h-16 rounded-xl bg-white border border-slate-200 flex items-center justify-between shadow-inner">
                {brandingState.desktopLogoUrl ? (
                  <img
                    src={brandingState.desktopLogoUrl}
                    alt="Desktop Logo Preview"
                    className="h-8 w-auto max-w-[150px] object-contain"
                  />
                ) : (
                  <div className="flex items-center gap-1.5">
                    <span
                      style={{ backgroundColor: brandingState.primaryColorHex || '#0B6B4F' }}
                      className="w-7 h-7 rounded-lg text-white flex items-center justify-center font-extrabold text-xs"
                    >
                      {(brandingState.portalName || 'Rido').charAt(0).toUpperCase()}
                    </span>
                    <span className="font-heading font-black text-base text-[#101828]">
                      {brandingState.portalName || 'Rido'}
                    </span>
                  </div>
                )}
                <span className="text-[9px] text-slate-400">🌐 PK ▾</span>
              </div>
            </div>
          </div>

          {/* Upload Controls */}
          <div className="space-y-2 pt-2 border-t border-slate-800/60">
            <label className="flex py-2 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs items-center justify-center gap-2 cursor-pointer transition border border-slate-700">
              <Upload className="w-3.5 h-3.5 text-slate-300" />
              <span>{uploadingField === 'desktopLogoUrl' ? 'Uploading Logo...' : 'Choose Desktop Logo'}</span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleDesktopFileChange}
              />
            </label>

            <div className="flex items-center gap-1.5">
              <input
                type="text"
                placeholder="Or direct image URL..."
                value={brandingState.desktopLogoUrl}
                onChange={(e) =>
                  setBrandingState((prev) => ({
                    ...prev,
                    desktopLogoUrl: e.target.value,
                  }))
                }
                className="flex-1 bg-slate-900 border border-slate-800 rounded-xl px-2.5 py-1.5 text-white text-[11px] font-mono focus:border-blue-500 focus:outline-none"
              />
              {brandingState.desktopLogoUrl && (
                <button
                  type="button"
                  onClick={() =>
                    setBrandingState((prev) => ({ ...prev, desktopLogoUrl: '' }))
                  }
                  className="p-1.5 rounded-xl bg-slate-900 text-rose-400 hover:bg-rose-950/60 border border-rose-900/40 cursor-pointer"
                  title="Remove"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* 2. Mobile Logo Card */}
        <div className="p-5 rounded-2xl bg-slate-950 border border-slate-800 space-y-4 flex flex-col justify-between">
          <div className="space-y-3">
            <div className="flex items-center justify-between border-b border-slate-800/80 pb-2.5">
              <div className="flex items-center gap-2">
                <Smartphone className="w-4 h-4 text-emerald-400" />
                <span className="px-2 py-0.5 rounded-md text-[10px] font-black bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                  MOBILE LOGO
                </span>
              </div>
              <span className="text-[10px] text-slate-400">Top Bar & Drawer</span>
            </div>

            {/* Size Specification */}
            <div className="p-3 rounded-xl bg-emerald-950/30 border border-emerald-900/40 space-y-1">
              <p className="text-[11px] font-bold text-emerald-300">
                📐 Recommended Dimensions:
              </p>
              <p className="text-[11px] text-slate-300 leading-relaxed font-mono">
                <strong className="text-white">160 × 48 px</strong> (or 40 × 40 px badge).<br />
                Format: <strong className="text-white">PNG (Transparent)</strong> or <strong className="text-white">SVG</strong>.
              </p>
            </div>

            {/* Live Preview Box */}
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center justify-between">
                <span>Live Preview:</span>
                <span className="text-[9px] font-mono text-slate-500">
                  {brandingState.mobileLogoUrl ? 'Custom' : 'Fallback'}
                </span>
              </label>
              <div className="p-2.5 h-16 rounded-xl bg-white border border-slate-200 flex items-center justify-between shadow-inner">
                <span className="w-6 h-6 rounded-md bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-700 text-xs font-bold">
                  ☰
                </span>
                <div className="flex items-center justify-center">
                  {brandingState.mobileLogoUrl ? (
                    <img
                      src={brandingState.mobileLogoUrl}
                      alt="Mobile Logo Preview"
                      className="h-6 w-auto max-w-[120px] object-contain"
                    />
                  ) : brandingState.desktopLogoUrl ? (
                    <img
                      src={brandingState.desktopLogoUrl}
                      alt="Mobile Logo Preview"
                      className="h-6 w-auto max-w-[120px] object-contain"
                    />
                  ) : (
                    <div className="flex items-center gap-1">
                      <span className="w-5 h-5 rounded-md bg-[#0B6B4F] text-white flex items-center justify-center font-extrabold text-[10px]">
                        R
                      </span>
                      <span className="font-heading font-black text-sm text-[#101828]">
                        {brandingState.portalName || 'Rido'}
                      </span>
                    </div>
                  )}
                </div>
                <span className="w-6 h-6 rounded-full bg-[#101828] text-white flex items-center justify-center text-[9px]">
                  👤
                </span>
              </div>
            </div>
          </div>

          {/* Upload Controls */}
          <div className="space-y-2 pt-2 border-t border-slate-800/60">
            <label className="flex py-2 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs items-center justify-center gap-2 cursor-pointer transition border border-slate-700">
              <Upload className="w-3.5 h-3.5 text-slate-300" />
              <span>{uploadingField === 'mobileLogoUrl' ? 'Uploading Logo...' : 'Choose Mobile Logo'}</span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleMobileFileChange}
              />
            </label>

            <div className="flex items-center gap-1.5">
              <input
                type="text"
                placeholder="Or direct image URL..."
                value={brandingState.mobileLogoUrl}
                onChange={(e) =>
                  setBrandingState((prev) => ({
                    ...prev,
                    mobileLogoUrl: e.target.value,
                  }))
                }
                className="flex-1 bg-slate-900 border border-slate-800 rounded-xl px-2.5 py-1.5 text-white text-[11px] font-mono focus:border-emerald-500 focus:outline-none"
              />
              {brandingState.mobileLogoUrl && (
                <button
                  type="button"
                  onClick={() =>
                    setBrandingState((prev) => ({ ...prev, mobileLogoUrl: '' }))
                  }
                  className="p-1.5 rounded-xl bg-slate-900 text-rose-400 hover:bg-rose-950/60 border border-rose-900/40 cursor-pointer"
                  title="Remove"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* 3. Splash Screen Logo Card */}
        <div className="p-5 rounded-2xl bg-slate-950 border border-slate-800 space-y-4 flex flex-col justify-between">
          <div className="space-y-3">
            <div className="flex items-center justify-between border-b border-slate-800/80 pb-2.5">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-amber-400" />
                <span className="px-2 py-0.5 rounded-md text-[10px] font-black bg-amber-500/20 text-amber-300 border border-amber-500/40">
                  SPLASH LOGO
                </span>
              </div>
              <span className="text-[10px] text-slate-400">App Launch Screen</span>
            </div>

            {/* Size Specification */}
            <div className="p-3 rounded-xl bg-amber-950/30 border border-amber-900/40 space-y-1">
              <p className="text-[11px] font-bold text-amber-300">
                📐 Recommended Dimensions:
              </p>
              <p className="text-[11px] text-slate-300 leading-relaxed font-mono">
                <strong className="text-white">200 × 200 px</strong> (Square Emblem, 1:1) or <strong className="text-white">280 × 80 px</strong>.<br />
                Format: <strong className="text-white">PNG (Transparent)</strong> or <strong className="text-white">SVG</strong>.
              </p>
            </div>

            {/* Live Preview Box */}
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center justify-between">
                <span>Splash Screen Live Preview:</span>
                <span className="text-[9px] font-mono text-slate-500">
                  {brandingState.splashLogoUrl ? 'Custom' : 'Auto Fallback'}
                </span>
              </label>
              <div className="p-3 h-16 rounded-xl bg-white border border-slate-200 flex flex-col items-center justify-center shadow-inner relative">
                {brandingState.splashLogoUrl ? (
                  <img
                    src={brandingState.splashLogoUrl}
                    alt="Splash Logo Preview"
                    className="h-8 w-auto max-w-[140px] object-contain drop-shadow-xs"
                  />
                ) : brandingState.mobileLogoUrl ? (
                  <img
                    src={brandingState.mobileLogoUrl}
                    alt="Splash Logo Preview"
                    className="h-7 w-auto max-w-[130px] object-contain"
                  />
                ) : (
                  <div className="flex items-center gap-1.5">
                    <span className="w-6 h-6 rounded-lg bg-[#0B6B4F] text-white flex items-center justify-center font-extrabold text-xs">
                      {(brandingState.portalName || 'Rido').charAt(0).toUpperCase()}
                    </span>
                    <span className="font-heading font-black text-sm text-[#101828]">
                      {brandingState.portalName || 'Rido'}
                    </span>
                  </div>
                )}
                <div className="w-16 h-0.5 bg-emerald-600 rounded-full mt-1.5 animate-pulse" />
              </div>
            </div>
          </div>

          {/* Upload Controls */}
          <div className="space-y-2 pt-2 border-t border-slate-800/60">
            <label className="flex py-2 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs items-center justify-center gap-2 cursor-pointer transition border border-slate-700">
              <Upload className="w-3.5 h-3.5 text-slate-300" />
              <span>{uploadingField === 'splashLogoUrl' ? 'Uploading Logo...' : 'Choose Splash Logo'}</span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleSplashFileChange}
              />
            </label>

            <div className="flex items-center gap-1.5">
              <input
                type="text"
                placeholder="Or direct image URL..."
                value={brandingState.splashLogoUrl}
                onChange={(e) =>
                  setBrandingState((prev) => ({
                    ...prev,
                    splashLogoUrl: e.target.value,
                  }))
                }
                className="flex-1 bg-slate-900 border border-slate-800 rounded-xl px-2.5 py-1.5 text-white text-[11px] font-mono focus:border-amber-500 focus:outline-none"
              />
              {brandingState.splashLogoUrl && (
                <button
                  type="button"
                  onClick={() =>
                    setBrandingState((prev) => ({ ...prev, splashLogoUrl: '' }))
                  }
                  className="p-1.5 rounded-xl bg-slate-900 text-rose-400 hover:bg-rose-950/60 border border-rose-900/40 cursor-pointer"
                  title="Remove"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* 4. Browser Favicon / App Icon Card */}
        <div className="p-5 rounded-2xl bg-slate-950 border border-slate-800 space-y-4 flex flex-col justify-between">
          <div className="space-y-3">
            <div className="flex items-center justify-between border-b border-slate-800/80 pb-2.5">
              <div className="flex items-center gap-2">
                <ImageIcon className="w-4 h-4 text-sky-400" />
                <span className="px-2 py-0.5 rounded-md text-[10px] font-black bg-sky-500/20 text-sky-300 border border-sky-500/40">
                  FAVICON / ICON
                </span>
              </div>
              <span className="text-[10px] font-mono text-slate-400">64×64 / 192×192</span>
            </div>

            <p className="text-[11px] text-slate-400 leading-relaxed">
              Shown in browser tabs, bookmarks, and mobile home screen shortcut icon. Square PNG or SVG works best.
            </p>

            {/* Preview Box */}
            <div className="p-3 rounded-xl bg-white border border-slate-200 flex items-center justify-center min-h-[70px]">
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-100 border border-slate-200">
                {brandingState.faviconUrl ? (
                  <img
                    src={brandingState.faviconUrl}
                    alt="Favicon Preview"
                    className="w-5 h-5 rounded object-contain"
                  />
                ) : (
                  <span className="w-5 h-5 rounded bg-[#0B6B4F] text-white flex items-center justify-center font-black text-[10px]">
                    {(brandingState.portalName || 'Rido').charAt(0).toUpperCase()}
                  </span>
                )}
                <span className="text-[11px] font-bold text-slate-700 truncate max-w-[110px]">
                  {brandingState.portalName || 'Rido'}
                </span>
              </div>
            </div>
          </div>

          <div className="space-y-2 pt-2 border-t border-slate-800/60">
            <label className="flex py-2 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs items-center justify-center gap-2 cursor-pointer transition border border-slate-700">
              <Upload className="w-3.5 h-3.5 text-slate-300" />
              <span>{uploadingField === 'faviconUrl' ? 'Uploading Icon...' : 'Choose Favicon / Icon'}</span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleFaviconFileChange}
              />
            </label>

            <div className="flex items-center gap-1.5">
              <input
                type="text"
                placeholder="Or direct icon URL..."
                value={brandingState.faviconUrl || ''}
                onChange={(e) =>
                  setBrandingState((prev) => ({
                    ...prev,
                    faviconUrl: e.target.value,
                  }))
                }
                className="flex-1 bg-slate-900 border border-slate-800 rounded-xl px-2.5 py-1.5 text-white text-[11px] font-mono focus:border-sky-500 focus:outline-none"
              />
              {brandingState.faviconUrl && (
                <button
                  type="button"
                  onClick={() =>
                    setBrandingState((prev) => ({ ...prev, faviconUrl: '' }))
                  }
                  className="p-1.5 rounded-xl bg-slate-900 text-rose-400 hover:bg-rose-950/60 border border-rose-900/40 cursor-pointer"
                  title="Remove"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Portal Name & Primary Brand Theme Color */}
      <div className="p-5 rounded-2xl bg-slate-950 border border-slate-800 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-800/80 pb-2 flex-wrap gap-2">
          <span className="font-extrabold text-sm text-white">Business Brand Name &amp; Global Brand Color</span>
          <span className="text-[11px] text-slate-400">
            Automatically updates headers, footers, checkout notices, support desk, and theme variables across the entire app
          </span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="text-[11px] font-bold text-slate-400 block mb-1">
              Business / Portal Brand Name:
            </label>
            <input
              type="text"
              value={brandingState.portalName}
              onChange={(e) =>
                setBrandingState((prev) => ({
                  ...prev,
                  portalName: e.target.value,
                }))
              }
              placeholder="e.g. Rido"
              className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2.5 text-white font-bold text-sm focus:border-amber-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="text-[11px] font-bold text-slate-400 block mb-1">
              Primary Brand Accent Color (`--brand-primary`):
            </label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={brandingState.primaryColorHex || '#0B6B4F'}
                onChange={(e) =>
                  setBrandingState((prev) => ({
                    ...prev,
                    primaryColorHex: e.target.value,
                  }))
                }
                className="w-11 h-10 rounded-xl bg-slate-900 border border-slate-700 p-1 cursor-pointer shrink-0"
              />
              <input
                type="text"
                value={brandingState.primaryColorHex || '#0B6B4F'}
                onChange={(e) =>
                  setBrandingState((prev) => ({
                    ...prev,
                    primaryColorHex: e.target.value,
                  }))
                }
                placeholder="#0B6B4F"
                className="flex-1 bg-slate-900 border border-slate-800 rounded-xl px-3 py-2.5 text-white font-mono font-bold text-sm focus:border-emerald-500 focus:outline-none uppercase"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-slate-800">
        <button
          type="button"
          onClick={handleReset}
          className="py-2.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs transition cursor-pointer flex items-center gap-1.5"
        >
          <RefreshCw className="w-4 h-4" />
          <span>Restore Default Brand & Logos</span>
        </button>

        <button
          type="button"
          onClick={handleSave}
          disabled={savingDb}
          className="w-full sm:w-auto py-3 px-6 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white font-extrabold text-xs shadow-lg shadow-emerald-950/50 flex items-center justify-center gap-2 cursor-pointer transition active:scale-98"
        >
          <Save className="w-4 h-4" />
          <span>{savingDb ? 'Saving to Database...' : 'Save & Apply Logos Live'}</span>
        </button>
      </div>
    </div>
  );
}
