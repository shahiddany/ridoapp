'use client';

import React, { useState, useRef, useEffect, useMemo } from 'react';
import { MapPin, ChevronDown, Search, Check, X } from 'lucide-react';
import { INTERCITY_CITIES } from '@/data/marketplaceData';

export type CityPickerThemeTone = 'emerald' | 'teal' | 'sky' | 'violet' | 'orange';

interface PakistanCityPickerProps {
  label: string;
  value: string;
  onChange: (city: string) => void;
  placeholder?: string;
  excludeCity?: string;
  themeTone?: CityPickerThemeTone;
  required?: boolean;
  cities?: string[];
}

const TONE_CLASSES: Record<
  CityPickerThemeTone,
  {
    focusRing: string;
    activeItem: string;
    iconColor: string;
    scrollClass: string;
  }
> = {
  teal: {
    focusRing: 'border-teal-600 ring-2 ring-teal-500/15',
    activeItem: 'bg-teal-50 text-teal-900 font-extrabold',
    iconColor: 'text-teal-600',
    scrollClass: 'rido-scroll-teal',
  },
  emerald: {
    focusRing: 'border-[#0B6B4F] ring-2 ring-[#0B6B4F]/15',
    activeItem: 'bg-emerald-50 text-[#0B6B4F] font-extrabold',
    iconColor: 'text-[#0B6B4F]',
    scrollClass: 'rido-scroll-emerald',
  },
  sky: {
    focusRing: 'border-sky-600 ring-2 ring-sky-500/15',
    activeItem: 'bg-sky-50 text-sky-900 font-extrabold',
    iconColor: 'text-sky-600',
    scrollClass: 'rido-scroll-sky',
  },
  violet: {
    focusRing: 'border-violet-600 ring-2 ring-violet-500/15',
    activeItem: 'bg-violet-50 text-violet-900 font-extrabold',
    iconColor: 'text-violet-600',
    scrollClass: 'rido-scroll-violet',
  },
  orange: {
    focusRing: 'border-orange-600 ring-2 ring-orange-500/15',
    activeItem: 'bg-orange-50 text-orange-900 font-extrabold',
    iconColor: 'text-orange-600',
    scrollClass: 'rido-scroll-orange',
  },
};

export function PakistanCityPicker({
  label,
  value,
  onChange,
  placeholder = 'Select or search city...',
  excludeCity,
  themeTone = 'teal',
  required = true,
  cities = INTERCITY_CITIES,
}: PakistanCityPickerProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const tone = TONE_CLASSES[themeTone] || TONE_CLASSES.teal;

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false);
        setQuery('');
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  useEffect(() => {
    if (open) {
      setTimeout(() => searchInputRef.current?.focus(), 20);
    }
  }, [open]);

  const sortedCities = useMemo(() => {
    const popular = [
      'Karachi',
      'Lahore',
      'Islamabad',
      'Rawalpindi',
      'Hyderabad',
      'Faisalabad',
      'Multan',
      'Peshawar',
      'Quetta',
      'Sialkot',
      'Gujranwala',
      'Bahawalpur',
      'Sukkur',
      'Abbottabad',
      'Murree',
      'Gwadar',
    ];
    const seen = new Set<string>();
    const out: string[] = [];
    for (const c of [...popular, ...cities]) {
      const trimmed = c.trim();
      if (!trimmed) continue;
      if (excludeCity && trimmed.toLowerCase() === excludeCity.trim().toLowerCase()) continue;
      const key = trimmed.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        out.push(trimmed);
      }
    }
    return out;
  }, [cities, excludeCity]);

  const filteredCities = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return sortedCities;
    return sortedCities.filter((c) => c.toLowerCase().includes(q));
  }, [sortedCities, query]);

  const exactMatchExists = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return sortedCities.some((c) => c.toLowerCase() === q);
  }, [sortedCities, query]);

  const handleSelect = (city: string) => {
    onChange(city);
    setOpen(false);
    setQuery('');
  };

  return (
    <div ref={wrapperRef} className="relative flex flex-col gap-1">
      <span className="text-xs font-bold text-slate-700">
        {label}
        {required && <span className="text-rose-500 ml-0.5">*</span>}
      </span>

      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={`h-11 px-3 rounded-xl border bg-white text-left flex items-center justify-between gap-2 transition cursor-pointer ${
          open ? tone.focusRing : 'border-slate-200 hover:border-slate-300'
        }`}
      >
        <span className="flex items-center gap-2 min-w-0">
          <MapPin className={`w-4 h-4 shrink-0 ${tone.iconColor}`} />
          <span className={`text-sm truncate ${value ? 'font-bold text-slate-900' : 'text-slate-400 font-medium'}`}>
            {value || placeholder}
          </span>
        </span>
        <ChevronDown
          className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {/* Hidden required input so native HTML form validation works seamlessly */}
      {required && (
        <input suppressHydrationWarning
          type="text"
          tabIndex={-1}
          required
          value={value}
          onChange={() => {}}
          className="sr-only"
          aria-hidden="true"
        />
      )}

      {open && (
        <div className="absolute left-0 right-0 top-[calc(100%+6px)] z-50 bg-white rounded-2xl border border-slate-200 shadow-xl overflow-hidden">
          <div className="p-2 border-b border-slate-100 bg-slate-50/70 flex items-center gap-2">
            <Search className="w-3.5 h-3.5 text-slate-400 ml-1.5 shrink-0" />
            <input suppressHydrationWarning
              ref={searchInputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search any city across Pakistan..."
              className="w-full h-8 bg-transparent text-xs font-semibold text-slate-900 placeholder:text-slate-400 outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="p-1 rounded-md text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className={`max-h-52 overflow-y-auto p-1.5 space-y-0.5 ${tone.scrollClass}`}>
            {filteredCities.map((city) => {
              const isSelected = value.trim().toLowerCase() === city.toLowerCase();
              return (
                <button
                  key={city}
                  type="button"
                  onClick={() => handleSelect(city)}
                  className={`w-full px-2.5 py-2 rounded-xl text-xs text-left flex items-center justify-between transition cursor-pointer ${
                    isSelected ? tone.activeItem : 'text-slate-700 font-semibold hover:bg-slate-50'
                  }`}
                >
                  <span className="truncate">{city}</span>
                  {isSelected && <Check className={`w-3.5 h-3.5 shrink-0 ${tone.iconColor}`} />}
                </button>
              );
            })}

            {!exactMatchExists && query.trim().length >= 2 && (
              <button
                type="button"
                onClick={() => handleSelect(query.trim())}
                className="w-full px-2.5 py-2 rounded-xl text-xs text-left font-bold text-slate-800 bg-slate-50 hover:bg-slate-100 border border-dashed border-slate-300 flex items-center justify-between cursor-pointer mt-1"
              >
                <span className="truncate">Use custom city: &ldquo;{query.trim()}&rdquo;</span>
                <span className={`text-[10px] font-extrabold uppercase ${tone.iconColor}`}>Select</span>
              </button>
            )}

            {filteredCities.length === 0 && query.trim().length < 2 && (
              <div className="py-4 text-center text-xs text-slate-400">Type a city name to select</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

