'use client';

import React, { useState, useEffect } from 'react';
import {
  Sparkles,
  Upload,
  Trash2,
  RefreshCw,
  Save,
  Image as ImageIcon,
  Monitor,
  Smartphone,
  Moon,
  Sun,
} from 'lucide-react';
import {
  getSiteBranding,
  saveSiteBranding,
  resetSiteBranding,
  DEFAULT_BRANDING,
  SiteBranding,
} from '@/data/branding';

type LogoFieldKey =
  | 'desktopLogoUrl'
  | 'desktopDarkLogoUrl'
  | 'mobileLogoUrl'
  | 'mobileDarkLogoUrl'
  | 'splashLogoUrl'
  | 'splashDarkLogoUrl'
  | 'faviconUrl';

export function AdminBrandingTab({ readOnly = false }: { readOnly?: boolean } = {}) {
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
      .catch(() => { });
  }, []);

  const uploadBrandingLogoFile = async (file: File, fieldKey: LogoFieldKey) => {
    const isTinySvg =
      (file.type === 'image/svg+xml' || file.name.toLowerCase().endsWith('.svg')) &&
      file.size <= 100 * 1024;

    if (isTinySvg) {
      const reader = new FileReader();
      reader.onload = (event) => {
        const dataUri = String(event.target?.result || '');
        if (dataUri) {
          setBrandingState((prev) => ({ ...prev, [fieldKey]: dataUri }));
          setBrandingSaveMsg('✓ SVG loaded (< 100KB). Click Save to persist in Neon DB.');
          setTimeout(() => setBrandingSaveMsg(null), 4000);
        }
      };
      reader.readAsDataURL(file);
      return;
    }

    if (file.type === 'image/svg+xml' || file.name.toLowerCase().endsWith('.svg')) {
      setBrandingSaveMsg('⚠️ SVG logos must be under 100KB, or upload a PNG/WebP/JPG image.');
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
        setBrandingSaveMsg('✓ Logo uploaded! Click "Save & Apply Logos Live" to publish.');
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

  const makeFileHandler = (fieldKey: LogoFieldKey) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) void uploadBrandingLogoFile(file, fieldKey);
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
        setBrandingSaveMsg('✓ Light & Dark Logos, Favicon & Brand Name saved to Neon DB and applied live!');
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
    if (confirm('Restore the default GoRido light & dark logos and branding?')) {
      const def = resetSiteBranding();
      setBrandingState(def);
      try {
        await fetch('/api/settings', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ siteBranding: DEFAULT_BRANDING }),
        });
      } catch { }
      setBrandingSaveMsg('✓ Branding reset to GoRido defaults in DB!');
      setTimeout(() => setBrandingSaveMsg(null), 4000);
    }
  };

  const logoSlots: Array<{
    key: LogoFieldKey;
    title: string;
    subtitle: string;
    dims: string;
    darkPreview: boolean;
    icon: React.ReactNode;
    badgeClass: string;
  }> = [
      {
        key: 'desktopLogoUrl',
        title: 'DESKTOP LOGO (LIGHT)',
        subtitle: 'Light Header',
        dims: '240 × 60 px · Transparent PNG / SVG',
        darkPreview: false,
        icon: <Sun className="w-4 h-4 text-amber-500" />,
        badgeClass: 'bg-gr-soft text-gr-soft-text',
      },
      {
        key: 'desktopDarkLogoUrl',
        title: 'DESKTOP LOGO (DARK)',
        subtitle: 'Dark Mode & Footer',
        dims: '240 × 60 px · Cream/Light Wordmark PNG / SVG',
        darkPreview: true,
        icon: <Moon className="w-4 h-4 text-[#FFB020]" />,
        badgeClass: 'bg-[#131C30] text-[#FFB020]',
      },
      {
        key: 'mobileLogoUrl',
        title: 'MOBILE LOGO (LIGHT)',
        subtitle: 'Light Mobile Bar',
        dims: '160 × 48 px · Transparent PNG / SVG',
        darkPreview: false,
        icon: <Smartphone className="w-4 h-4 text-gr-text" />,
        badgeClass: 'bg-gr-soft text-gr-soft-text',
      },
      {
        key: 'mobileDarkLogoUrl',
        title: 'MOBILE LOGO (DARK)',
        subtitle: 'Dark Mode & Mobile Footer',
        dims: '160 × 48 px · Cream/Light PNG / SVG',
        darkPreview: true,
        icon: <Moon className="w-4 h-4 text-[#FFB020]" />,
        badgeClass: 'bg-[#131C30] text-[#FFB020]',
      },
      {
        key: 'splashLogoUrl',
        title: 'SPLASH LOGO (LIGHT)',
        subtitle: 'Light App Launch',
        dims: '200 × 200 px · PNG / SVG on Cream #FFF7E8',
        darkPreview: false,
        icon: <Sparkles className="w-4 h-4 text-amber-500" />,
        badgeClass: 'bg-[#FFF1D6] text-[#6A4B00]',
      },
      {
        key: 'splashDarkLogoUrl',
        title: 'SPLASH LOGO (DARK)',
        subtitle: 'Dark App Launch',
        dims: '200 × 200 px · PNG / SVG on Midnight #0B1120',
        darkPreview: true,
        icon: <Moon className="w-4 h-4 text-[#FFB020]" />,
        badgeClass: 'bg-[#131C30] text-[#FFB020]',
      },
      {
        key: 'faviconUrl',
        title: 'FAVICON / APP ICON',
        subtitle: 'Browser & PWA',
        dims: '64 × 64 / 192 × 192 px · Square PNG / SVG',
        darkPreview: false,
        icon: <ImageIcon className="w-4 h-4 text-sky-600" />,
        badgeClass: 'bg-[#DFF1FC] text-[#014C73]',
      },
    ];

  return (
    <div className="rido-card p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[var(--line)]">
        <div>
          <h3 className="font-heading font-extrabold text-xl text-[var(--ink)] flex items-center gap-2">
            <Monitor className="w-5 h-5 text-[var(--a)]" />
            <span>Logos, Dark Theme Branding &amp; Name</span>
          </h3>
          <p className="text-sm text-[var(--mut)] mt-1">
            Upload separate Light and Dark mode logos for Desktop, Mobile, Splash screen, and Favicon — stored directly in Neon DB.
          </p>
        </div>
        {brandingSaveMsg && (
          <span className="text-xs font-bold text-gr-soft-text bg-gr-soft border border-gr-soft-line px-3.5 py-2 rounded-xl shrink-0">
            {brandingSaveMsg}
          </span>
        )}
      </div>

      {/* 7 Logo Cards (Light + Dark Desktop, Light + Dark Mobile, Light + Dark Splash, Favicon) */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {logoSlots.map((slot) => {
          const val = String(brandingState[slot.key] || '');
          return (
            <div
              key={slot.key}
              className="p-4 rounded-[20px] bg-[var(--bg)] border border-[var(--line)] flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {slot.icon}
                    <span className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold ${slot.badgeClass}`}>
                      {slot.title}
                    </span>
                  </div>
                  <span className="text-xs text-[var(--mut)] font-medium">{slot.subtitle}</span>
                </div>

                <p className="text-xs text-[var(--mut)]">{slot.dims}</p>

                {/* Live Preview Surface */}
                <div
                  className={`h-16 rounded-2xl border px-4 flex items-center justify-between ${slot.darkPreview
                    ? 'bg-[#0B1120] border-[#26324B] text-white'
                    : 'keep-light bg-white border-[#E1E6EA] text-[#0F1B2D]'
                    }`}
                >
                  {val ? (
                    <img
                      src={val}
                      alt={slot.title}
                      className="h-8 w-auto max-w-[160px] object-contain"
                    />
                  ) : (
                    <div className="flex items-center gap-2">
                      <span
                        style={{
                          backgroundColor: slot.darkPreview
                            ? '#FFFFFF'
                            : brandingState.primaryColorHex || '#14213D',
                          color: slot.darkPreview
                            ? brandingState.primaryColorHex || '#14213D'
                            : '#FFFFFF',
                        }}
                        className="keep-light w-8 h-8 rounded-[10px] flex items-center justify-center font-heading font-extrabold text-sm"
                      >
                        {(brandingState.portalName || 'GoRido').charAt(0).toUpperCase()}
                      </span>
                      <span
                        className={`font-heading font-extrabold text-lg ${slot.darkPreview ? 'text-white' : 'text-[#0F1B2D]'
                          }`}
                      >
                        {brandingState.portalName || 'GoRido'}
                      </span>
                    </div>
                  )}
                  <span className="text-[11px] opacity-60 font-medium">
                    {val ? 'Custom' : slot.darkPreview ? 'Dark Default' : 'Light Default'}
                  </span>
                </div>
              </div>

              {/* Upload & URL input */}
              <div className="space-y-2">
                <label className="min-h-[44px] px-3 rounded-xl bg-[var(--card)] hover:border-[var(--a)] text-[var(--ink)] font-semibold text-xs flex items-center justify-center gap-2 cursor-pointer transition border border-[var(--line)]">
                  <Upload className="w-4 h-4 text-[var(--a)]" />
                  <span>
                    {uploadingField === slot.key ? 'Uploading...' : 'Upload Image'}
                  </span>
                  <input suppressHydrationWarning
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={makeFileHandler(slot.key)}
                  />
                </label>

                <div className="flex items-center gap-1.5">
                  <input suppressHydrationWarning
                    type="text"
                    placeholder="Or paste image URL..."
                    value={val}
                    onChange={(e) =>
                      setBrandingState((prev) => ({
                        ...prev,
                        [slot.key]: e.target.value,
                      }))
                    }
                    className="flex-1 min-h-[40px] bg-[var(--card)] border border-[var(--line)] rounded-xl px-3 text-[var(--ink)] text-xs focus:border-[var(--a)] focus:outline-none"
                  />
                  {val && (
                    <button
                      type="button"
                      onClick={() =>
                        setBrandingState((prev) => ({ ...prev, [slot.key]: '' }))
                      }
                      className="w-10 h-10 rounded-xl bg-[var(--card)] text-[#C62F3B] hover:bg-[#FBE4E6] border border-[var(--line)] flex items-center justify-center cursor-pointer"
                      title="Remove logo"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Business Name & Primary Accent Color */}
      <div className="p-5 rounded-[20px] bg-[var(--bg)] border border-[var(--line)] space-y-4">
        <div>
          <h4 className="font-heading font-bold text-base text-[var(--ink)]">
            Business Brand Name &amp; Global Accent Color
          </h4>
          <p className="text-xs text-[var(--mut)]">
            Updates headers, footers, support labels, and primary accent across Light &amp; Dark themes.
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="text-xs font-semibold text-[var(--ink)] block mb-1.5">
              Business / App Name
            </label>
            <input suppressHydrationWarning
              type="text"
              value={brandingState.portalName}
              onChange={(e) =>
                setBrandingState((prev) => ({
                  ...prev,
                  portalName: e.target.value,
                }))
              }
              placeholder="GoRido"
              className="w-full min-h-[48px] bg-[var(--card)] border border-[var(--line)] rounded-2xl px-3.5 text-[var(--ink)] font-bold text-sm focus:border-[var(--a)] focus:outline-none"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-[var(--ink)] block mb-1.5">
              Primary Brand Color
            </label>
            <div className="flex items-center gap-2">
              <input suppressHydrationWarning
                type="color"
                value={brandingState.primaryColorHex || '#14213D'}
                onChange={(e) =>
                  setBrandingState((prev) => ({
                    ...prev,
                    primaryColorHex: e.target.value,
                  }))
                }
                className="w-12 h-12 rounded-2xl bg-[var(--card)] border border-[var(--line)] p-1 cursor-pointer shrink-0"
              />
              <input suppressHydrationWarning
                type="text"
                value={brandingState.primaryColorHex || '#14213D'}
                onChange={(e) =>
                  setBrandingState((prev) => ({
                    ...prev,
                    primaryColorHex: e.target.value,
                  }))
                }
                placeholder="#14213D"
                className="flex-1 min-h-[48px] bg-[var(--card)] border border-[var(--line)] rounded-2xl px-3.5 text-[var(--ink)] font-mono font-bold text-sm focus:border-[var(--a)] focus:outline-none uppercase"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Save / Reset Footer */}
      {readOnly ? (
        <div className="p-3.5 rounded-2xl bg-amber-500/12 border border-amber-500/30 text-xs font-bold text-amber-800">
          🔒 View-Only Access: You can inspect Brand Name, Theme Colors, and Logos, but only users with Branding Edit permission can publish changes.
        </div>
      ) : (
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-[var(--line)]">
          <button
            type="button"
            onClick={handleReset}
            className="min-h-[48px] px-4 rounded-2xl bg-[var(--mint)] text-[var(--gd)] font-bold text-sm transition cursor-pointer flex items-center gap-2"
          >
            <RefreshCw className="w-4 h-4" />
            <span>Restore Defaults</span>
          </button>

          <button
            type="button"
            onClick={handleSave}
            disabled={savingDb}
            className="w-full sm:w-auto min-h-[48px] px-6 rounded-2xl bg-[var(--g)] hover:opacity-95 disabled:opacity-60 text-white font-heading font-bold text-sm flex items-center justify-center gap-2 cursor-pointer transition"
          >
            <Save className="w-4 h-4" />
            <span>{savingDb ? 'Saving to Database...' : 'Save & Apply Logos Live'}</span>
          </button>
        </div>
      )}
    </div>
  );
}
