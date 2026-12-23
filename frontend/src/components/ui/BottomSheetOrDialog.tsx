'use client';

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

interface BottomSheetOrDialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  maxWidthClass?: string;
}

export function BottomSheetOrDialog({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  maxWidthClass = 'md:max-w-[520px]',
}: BottomSheetOrDialogProps) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  if (!mounted || !open) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[10050] flex items-end md:items-center justify-center"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-[2px] transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Mobile Bottom Sheet / Desktop Centered Dialog */}
      <div
        className={`relative z-10 w-full ${maxWidthClass} max-h-[88dvh] md:max-h-[85vh] bg-[var(--card)] text-[var(--ink)] border-t md:border border-[var(--line)] rounded-t-[26px] md:rounded-[28px] shadow-[0_32px_80px_-20px_rgba(4,32,23,0.45)] flex flex-col overflow-hidden rido-app-sheet`}
      >
        {/* Mobile drag handle */}
        <div className="md:hidden pt-2.5 pb-1 flex justify-center shrink-0" onClick={onClose}>
          <span className="w-11 h-1.5 rounded-full bg-[var(--line)]" />
        </div>

        {/* Header */}
        <div className="px-5 pt-2 md:pt-5 pb-3.5 border-b border-[var(--line)] flex items-start justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h2 className="font-heading font-extrabold text-lg md:text-xl text-[var(--ink)] leading-snug truncate">
              {title}
            </h2>
            {subtitle && (
              <p className="text-xs text-[var(--mut)] mt-0.5 leading-relaxed">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-10 h-10 rounded-xl bg-[var(--bg)] hover:bg-[var(--mint)] text-[var(--mut)] hover:text-[var(--ink)] flex items-center justify-center transition cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 rido-scroll">{children}</div>

        {/* Sticky Footer */}
        {footer && (
          <div className="px-5 py-3.5 pb-safe border-t border-[var(--line)] bg-[var(--card)] shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}

