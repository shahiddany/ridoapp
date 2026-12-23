'use client';

import React, { ReactNode, useEffect, useState } from 'react';
import Link from 'next/link';
import { ChevronDown, ChevronLeft, ChevronRight, Phone, MessageSquare, ShieldCheck, Lock, Camera, Maximize2, X } from 'lucide-react';
import { WhatsAppIcon } from '@/components/WhatsAppIcon';
import { BlueVerifiedBadge } from '@/components/BlueVerifiedBadge';

export function UnifiedPhotoGalleryViewer({
  images,
  title,
}: {
  images?: string[];
  title: string;
}) {
  const valid = Array.isArray(images)
    ? images.map((u) => String(u || '').trim()).filter((u) => Boolean(u) && !u.endsWith('.svg'))
    : [];
  const [activeIdx, setActiveIdx] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  useEffect(() => {
    if (!lightboxOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxOpen(false);
      if (e.key === 'ArrowRight' && valid.length > 1) {
        setActiveIdx((prev) => (prev + 1) % valid.length);
      }
      if (e.key === 'ArrowLeft' && valid.length > 1) {
        setActiveIdx((prev) => (prev - 1 + valid.length) % valid.length);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightboxOpen, valid.length]);

  if (valid.length === 0) return null;
  const safeIdx = Math.min(activeIdx, valid.length - 1);
  const currentImg = valid[safeIdx];

  return (
    <>
      <div className="rounded-3xl bg-white border border-slate-200/90 p-2.5 sm:p-3.5 shadow-[0_6px_24px_rgba(16,24,40,0.05)]">
        <div
          className={`grid gap-2.5 ${
            valid.length > 1 ? 'grid-cols-1 md:grid-cols-[1fr_148px] lg:grid-cols-[1fr_176px]' : 'grid-cols-1'
          }`}
        >
          {/* Ambient Cinema Stage — never stretches or crops uploaded photos on wide desktop monitors */}
          <div className="relative h-64 sm:h-80 md:h-[400px] w-full rounded-2xl overflow-hidden bg-slate-950 flex items-center justify-center group">
            {/* Soft ambient backdrop fill */}
            <img
              src={currentImg}
              alt=""
              aria-hidden="true"
              className="absolute inset-0 w-full h-full object-cover scale-110 blur-2xl opacity-45 select-none pointer-events-none"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/55 via-slate-950/15 to-slate-950/35 pointer-events-none" />

            {/* Crisp uncropped primary image */}
            <img
              src={currentImg}
              alt={`${title} — photo ${safeIdx + 1}`}
              onClick={() => setLightboxOpen(true)}
              className="relative z-10 max-h-full max-w-full w-auto h-full object-contain drop-shadow-[0_12px_32px_rgba(0,0,0,0.45)] cursor-zoom-in transition-transform duration-300 group-hover:scale-[1.01]"
            />

            <span className="absolute top-3 left-3 z-20 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-950/75 text-white text-xs font-bold backdrop-blur-md border border-white/10">
              <Camera className="w-3.5 h-3.5 text-emerald-300" />
              <span>
                {safeIdx + 1} / {valid.length}
              </span>
            </span>

            <button
              type="button"
              onClick={() => setLightboxOpen(true)}
              aria-label="Open full photo view"
              className="absolute bottom-3 right-3 z-20 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/92 hover:bg-white text-slate-900 text-xs font-extrabold shadow-md backdrop-blur-sm cursor-pointer transition"
            >
              <Maximize2 className="w-3.5 h-3.5" />
              <span>Full photo</span>
            </button>

            {valid.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() => setActiveIdx((prev) => (prev - 1 + valid.length) % valid.length)}
                  className="absolute left-3 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-white/92 hover:bg-white text-slate-900 flex items-center justify-center shadow-md cursor-pointer transition"
                  aria-label="Previous vehicle photo"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={() => setActiveIdx((prev) => (prev + 1) % valid.length)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-white/92 hover:bg-white text-slate-900 flex items-center justify-center shadow-md cursor-pointer transition"
                  aria-label="Next vehicle photo"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </>
            )}
          </div>

          {/* Desktop vertical filmstrip + Mobile horizontal strip */}
          {valid.length > 1 && (
            <div className="grid grid-cols-5 md:grid-cols-1 md:auto-rows-fr gap-2 md:max-h-[400px]">
              {valid.slice(0, 5).map((img, idx) => (
                <button
                  key={`thumb-${idx}`}
                  type="button"
                  onClick={() => setActiveIdx(idx)}
                  className={`relative aspect-[4/3] md:aspect-auto md:h-full min-h-[58px] rounded-xl overflow-hidden border-2 bg-slate-900 transition cursor-pointer ${
                    idx === safeIdx
                      ? 'border-[#0B6B4F] ring-2 ring-emerald-500/25 opacity-100'
                      : 'border-slate-200/80 opacity-75 hover:opacity-100'
                  }`}
                >
                  <img src={img} alt={`${title} thumbnail ${idx + 1}`} className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {lightboxOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${title} full photo gallery`}
          onClick={() => setLightboxOpen(false)}
          className="fixed inset-0 z-[80] bg-slate-950/95 backdrop-blur-md p-4 sm:p-8 flex flex-col"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-w-6xl w-full mx-auto flex items-center justify-between gap-4 pb-3"
          >
            <div className="min-w-0">
              <p className="text-white font-heading font-extrabold text-sm sm:text-lg truncate">{title}</p>
              <p className="text-slate-400 text-xs">
                Photo {safeIdx + 1} of {valid.length}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setLightboxOpen(false)}
              aria-label="Close full photo view"
              className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div
            onClick={(e) => e.stopPropagation()}
            className="relative flex-1 max-w-6xl w-full mx-auto flex items-center justify-center overflow-hidden rounded-2xl bg-black/40 border border-white/10 p-2 sm:p-4"
          >
            <img
              src={currentImg}
              alt={`${title} — full photo ${safeIdx + 1}`}
              className="max-h-[78vh] max-w-full object-contain rounded-xl"
            />
            {valid.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() => setActiveIdx((prev) => (prev - 1 + valid.length) % valid.length)}
                  aria-label="Previous photo"
                  className="absolute left-3 sm:left-5 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-white/90 hover:bg-white text-slate-900 flex items-center justify-center shadow-lg cursor-pointer transition"
                >
                  <ChevronLeft className="w-6 h-6" />
                </button>
                <button
                  type="button"
                  onClick={() => setActiveIdx((prev) => (prev + 1) % valid.length)}
                  aria-label="Next photo"
                  className="absolute right-3 sm:right-5 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-white/90 hover:bg-white text-slate-900 flex items-center justify-center shadow-lg cursor-pointer transition"
                >
                  <ChevronRight className="w-6 h-6" />
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}

export const DETAIL_PAGE_CANVAS_CLASS =
  'min-h-screen bg-[#F4F7F5] font-sans text-[#101828] flex flex-col';

export const DETAIL_CARD_CLASS =
  'rounded-[24px] bg-white border border-[#E6ECE8] p-4 sm:p-5 shadow-[0_4px_16px_rgba(16,24,40,0.04)]';

export function UnifiedHostCard({
  hostName,
  storeHref,
  isVerified = false,
  subtitle = 'Fleet Partner · Replies quickly',
  shieldTitle = 'Privacy & Direct Contact Protection',
  shieldDescription = 'Identity documents remain masked publicly. Full mutual credentials unlock upon booking confirmation.',
}: {
  hostName: string;
  storeHref: string;
  isVerified?: boolean;
  subtitle?: string;
  shieldTitle?: string;
  shieldDescription?: string;
}) {
  const initials = (hostName || 'SP')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className={`${DETAIL_CARD_CLASS} space-y-3.5`}>
      <Link
        href={storeHref}
        className="flex items-center justify-between gap-3 group"
        title={`View ${hostName}'s Public Storefront`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-12 h-12 rounded-full bg-[#101828] text-white flex items-center justify-center font-heading font-extrabold text-base shrink-0 group-hover:scale-105 transition">
            {initials}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <h3 className="font-heading font-extrabold text-sm sm:text-base text-[#101828] group-hover:text-[#0B6B4F] transition truncate">
                Hosted by {hostName}
              </h3>
              <BlueVerifiedBadge verified={isVerified} showText />
            </div>
            <p className="text-xs text-[#667085] truncate mt-0.5">{subtitle}</p>
          </div>
        </div>
        <span className="text-xs font-extrabold text-[#0B6B4F] shrink-0 whitespace-nowrap group-hover:underline">
          Fleet store →
        </span>
      </Link>

      <div className="p-3.5 rounded-2xl bg-[#F3F8F5] border border-[#DCE8E1] flex items-start gap-2.5 text-xs">
        <div className="w-6 h-6 rounded-full bg-[#E9F3EE] text-[#0B6B4F] flex items-center justify-center shrink-0 mt-0.5">
          <ShieldCheck className="w-3.5 h-3.5" />
        </div>
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-extrabold text-[#101828]">{shieldTitle}</span>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white border border-[#DCE8E1] text-[10px] font-bold text-[#0B6B4F]">
              <Lock className="w-2.5 h-2.5" />
              Privacy shield
            </span>
          </div>
          <p className="text-[11px] text-[#475467] leading-relaxed">{shieldDescription}</p>
        </div>
      </div>
    </div>
  );
}

export function UnifiedAccordionCard({
  icon,
  title,
  subtitle,
  isOpen,
  onToggle,
  previewChips,
  children,
}: {
  icon: ReactNode;
  title: string;
  subtitle?: string;
  isOpen: boolean;
  onToggle: () => void;
  previewChips?: string[];
  children: ReactNode;
}) {
  return (
    <div className="rounded-[22px] bg-white border border-[#E6ECE8] shadow-[0_4px_14px_rgba(16,24,40,0.03)] overflow-hidden transition">
      <button
        type="button"
        onClick={onToggle}
        className="w-full p-4 sm:p-5 flex items-center justify-between gap-3 text-left hover:bg-[#F9FBFA] transition cursor-pointer"
      >
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <div className="w-9 h-9 rounded-xl bg-[#E9F3EE] text-[#0B6B4F] flex items-center justify-center shrink-0">
            {icon}
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="font-heading font-extrabold text-sm sm:text-base text-[#101828] truncate">
              {title}
            </h2>
            {subtitle && <p className="text-xs text-[#667085] truncate mt-0.5">{subtitle}</p>}
          </div>
        </div>

        <div
          className={`w-8 h-8 rounded-full bg-[#F2F4F7] text-[#344054] flex items-center justify-center shrink-0 transition-transform duration-200 ${
            isOpen ? 'rotate-180' : ''
          }`}
        >
          <ChevronDown className="w-4 h-4" />
        </div>
      </button>

      {!isOpen && previewChips && previewChips.length > 0 && (
        <div className="px-4 sm:px-5 pb-4 -mt-1 flex flex-wrap gap-1.5">
          {previewChips.map((chip, idx) => (
            <span
              key={idx}
              className="px-2.5 py-1 rounded-full bg-[#F2F4F7] text-[#344054] text-[11px] font-semibold"
            >
              {chip}
            </span>
          ))}
        </div>
      )}

      {isOpen && (
        <div className="px-4 sm:px-5 pb-5 pt-2 border-t border-[#EEF2EF] animate-in fade-in">
          {children}
        </div>
      )}
    </div>
  );
}

export function UnifiedMobileStickyBar({
  priceText,
  unitText,
  subText,
  onCall,
  onChat,
  onWhatsApp,
  onBook,
  bookLabel = 'Book',
  phoneTitle = 'Call Host',
}: {
  priceText: string;
  unitText?: string;
  subText?: string;
  onCall: () => void;
  onChat: () => void;
  onWhatsApp: () => void;
  onBook: () => void;
  bookLabel?: string;
  phoneTitle?: string;
}) {
  return (
    <div className="lg:hidden fixed bottom-0 left-0 right-0 z-50 bg-[#101828] text-white px-4 py-3 flex items-center justify-between gap-2 shadow-[0_-8px_28px_rgba(16,24,40,0.28)] border-t border-slate-800">
      <div className="min-w-0 pr-1">
        <div className="flex items-baseline gap-1">
          <span className="font-heading font-black text-base text-white truncate">{priceText}</span>
          {unitText && <span className="text-[11px] text-slate-300 shrink-0">{unitText}</span>}
        </div>
        {subText && <span className="text-[11px] text-slate-400 block truncate">{subText}</span>}
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={onCall}
          title={phoneTitle}
          className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 text-white flex items-center justify-center active:scale-95 transition cursor-pointer"
        >
          <Phone className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={onChat}
          title="In-App Chat"
          className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 text-white flex items-center justify-center active:scale-95 transition cursor-pointer"
        >
          <MessageSquare className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={onWhatsApp}
          title="WhatsApp"
          className="w-10 h-10 rounded-full bg-[#25D366] hover:bg-[#20bd5a] text-white flex items-center justify-center active:scale-95 transition cursor-pointer shadow-sm"
        >
          <WhatsAppIcon className="w-4.5 h-4.5 text-white" />
        </button>

        <button
          type="button"
          onClick={onBook}
          className="h-10 px-4 rounded-full bg-[#0B6B4F] hover:bg-emerald-600 text-white font-heading font-extrabold text-xs flex items-center justify-center active:scale-95 transition cursor-pointer shadow-md"
        >
          {bookLabel}
        </button>
      </div>
    </div>
  );
}

