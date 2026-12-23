'use client';

import React, { useMemo, useState } from 'react';
import { MapPin, Search, Check } from 'lucide-react';
import { BottomSheetOrDialog } from '@/components/ui/BottomSheetOrDialog';
import { useUiPreferences } from '@/app/context/UiPreferencesContext';

export interface PlaceOption {
  value: string;
  label: string;
  subtitle?: string;
}

interface PlacePickerModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  selectedValue: string;
  onSelect: (value: string) => void;
  places: PlaceOption[];
  allowAllLabel?: string;
  allowAllValue?: string;
  allowCustomFreeText?: boolean;
  placeholder?: string;
}

export function PlacePickerModal({
  open,
  onClose,
  title,
  selectedValue,
  onSelect,
  places,
  allowAllLabel,
  allowAllValue = 'ALL',
  allowCustomFreeText = true,
  placeholder,
}: PlacePickerModalProps) {
  const { t } = useUiPreferences();
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return places;
    return places.filter(
      (p) =>
        p.label.toLowerCase().includes(q) ||
        p.value.toLowerCase().includes(q) ||
        (p.subtitle && p.subtitle.toLowerCase().includes(q))
    );
  }, [places, query]);

  const handlePick = (val: string) => {
    onSelect(val);
    setQuery('');
    onClose();
  };

  return (
    <BottomSheetOrDialog open={open} onClose={onClose} title={title}>
      <div className="space-y-3">
        {/* Search Input */}
        <label className="flex items-center gap-2.5 min-h-[50px] px-3.5 rounded-2xl bg-[var(--bg)] border border-[var(--line)] focus-within:border-[var(--a)]">
          <Search className="w-4 h-4 text-[var(--a)] shrink-0" />
          <input suppressHydrationWarning
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={placeholder || t('Search city or area', 'Sheher ya ilaqa likhein')}
            className="flex-1 bg-transparent border-0 outline-none text-base text-[var(--ink)] placeholder:text-[var(--mut)]"
            autoFocus
          />
        </label>

        {/* Optional "All of Pakistan" / "Any area" row */}
        {allowAllLabel && !query.trim() && (
          <button
            type="button"
            onClick={() => handlePick(allowAllValue)}
            className={`w-full min-h-[52px] px-3.5 py-2.5 rounded-2xl flex items-center justify-between gap-3 text-left transition cursor-pointer border ${
              selectedValue === allowAllValue || !selectedValue
                ? 'bg-[var(--mint)] border-[var(--a)] text-[var(--gd)] font-bold'
                : 'bg-[var(--card)] border-[var(--line)] hover:bg-[var(--bg)] text-[var(--ink)] font-semibold'
            }`}
          >
            <span className="flex items-center gap-3">
              <MapPin className="w-4 h-4 text-[var(--a)] shrink-0" />
              <span>{allowAllLabel}</span>
            </span>
            {(selectedValue === allowAllValue || !selectedValue) && (
              <Check className="w-4 h-4 text-[var(--a)] shrink-0" />
            )}
          </button>
        )}

        {/* Custom typed location if not in list */}
        {allowCustomFreeText &&
          query.trim().length >= 2 &&
          !filtered.some((p) => p.value.toLowerCase() === query.trim().toLowerCase()) && (
            <button
              type="button"
              onClick={() => handlePick(query.trim())}
              className="w-full min-h-[52px] px-3.5 py-2.5 rounded-2xl flex items-center justify-between gap-3 text-left bg-[var(--mint)] border border-[var(--a)] text-[var(--gd)] font-bold cursor-pointer"
            >
              <span className="flex items-center gap-3">
                <MapPin className="w-4 h-4 text-[var(--a)] shrink-0" />
                <span>
                  {t('Use', 'Chunein')}: &ldquo;{query.trim()}&rdquo;
                </span>
              </span>
              <Check className="w-4 h-4 text-[var(--a)] shrink-0" />
            </button>
          )}

        {/* Places List */}
        <div className="divide-y divide-[var(--line)] border border-[var(--line)] rounded-2xl overflow-hidden bg-[var(--card)]">
          {filtered.map((place) => {
            const isSelected =
              selectedValue &&
              selectedValue.toLowerCase() === place.value.toLowerCase();
            return (
              <button
                key={place.value}
                type="button"
                onClick={() => handlePick(place.value)}
                className={`w-full min-h-[52px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left transition cursor-pointer ${
                  isSelected
                    ? 'bg-[var(--mint)] text-[var(--gd)]'
                    : 'hover:bg-[var(--bg)] text-[var(--ink)]'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <MapPin className="w-4 h-4 text-[var(--a)] shrink-0" />
                  <div className="min-w-0">
                    <p className="font-semibold text-[15px] truncate">{place.label}</p>
                    {place.subtitle && (
                      <p className="text-xs text-[var(--mut)] truncate">{place.subtitle}</p>
                    )}
                  </div>
                </div>
                {isSelected && <Check className="w-4 h-4 text-[var(--a)] shrink-0" />}
              </button>
            );
          })}

          {filtered.length === 0 && (
            <div className="p-6 text-center text-sm text-[var(--mut)]">
              {t('No matching place found.', 'Koi jagah nahi mili.')}
            </div>
          )}
        </div>
      </div>
    </BottomSheetOrDialog>
  );
}

