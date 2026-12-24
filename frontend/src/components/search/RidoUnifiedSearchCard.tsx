'use client';

import React, { useMemo, useState } from 'react';
import {
  Car,
  UserCheck,
  Navigation,
  Bus,
  Truck,
  MapPin,
  Calendar,
  ArrowLeftRight,
  Search,
  Sparkles,
  Plus,
  Minus,
  X,
} from 'lucide-react';
import { useUiPreferences } from '@/app/context/UiPreferencesContext';
import { useCountry } from '@/app/context/CountryContext';
import { useSettings } from '@/app/context/SettingsContext';
import { formatShortHumanDate } from '@/data/uiCopy';
import { FAMOUS_PAKISTAN_CITIES } from '@/data/marketplaceData';
import { PlacePickerModal, PlaceOption } from './PlacePickerModal';
import { RangeCalendarModal } from './RangeCalendarModal';
import { BottomSheetOrDialog } from '@/components/ui/BottomSheetOrDialog';
import {
  parseNaturalSearchInput,
  RidoSearchService,
  UnifiedSearchState,
} from './NaturalSearchParser';

interface RidoUnifiedSearchCardProps {
  state: UnifiedSearchState;
  onChange: (patch: Partial<UnifiedSearchState>) => void;
  onSubmit: (nextState?: UnifiedSearchState) => void;
  liveCount?: number | null;
  loadingCount?: boolean;
  showServiceTabs?: boolean;
  floating?: boolean;
  availableCities?: string[];
  availableAreas?: string[];
}

const DEFAULT_PK_CITIES = Array.from(
  new Set([
    ...FAMOUS_PAKISTAN_CITIES.map((c) => c.name),
    'Rawalpindi',
    'Quetta',
    'Sialkot',
    'Gujranwala',
    'Sukkur',
    'Bahawalpur',
    'Abbottabad',
    'Murree',
    'Gwadar',
  ])
);

const DEFAULT_SHUTTLE_AREAS = [
  'Malir',
  'Clifton',
  'DHA',
  'Gulshan-e-Iqbal',
  'Gulistan-e-Johar',
  'North Nazimabad',
  'Saddar',
  'PECHS',
  'Korangi',
  'Bahria Town',
  'Gulberg',
  'Johar Town',
  'Model Town',
  'F-7 / Blue Area',
  'G-11',
];

const TRUCK_SIZE_OPTIONS = [
  { value: 'ALL', label: 'Any truck size', sub: 'All moving vehicles' },
  { value: 'Loader', label: 'Loader rickshaw · 0.5 ton', sub: 'Single items & small rooms' },
  { value: 'Ravi', label: 'Suzuki Ravi · 0.8 ton', sub: '1 bedroom / studio' },
  { value: 'Shehzore', label: 'Hyundai Shehzore · 2.5 ton', sub: '2–3 bedroom home' },
  { value: 'Mazda', label: 'Mazda T3500 · 5 ton', sub: 'Full house or office' },
  { value: 'Container', label: 'Closed Container · 10+ ton', sub: 'Large villa & commercial cargo' },
];

export function RidoUnifiedSearchCard({
  state,
  onChange,
  onSubmit,
  liveCount,
  loadingCount = false,
  showServiceTabs = true,
  floating = true,
  availableCities,
  availableAreas,
}: RidoUnifiedSearchCardProps) {
  const { t, lang } = useUiPreferences();
  const { country } = useCountry();
  const { isCategoryActive } = useSettings();

  const [typedQuery, setTypedQuery] = useState('');
  const [parsingAi, setParsingAi] = useState(false);
  const [hitFields, setHitFields] = useState<string[]>([]);
  const [statusHint, setStatusHint] = useState<string | null>(null);

  // Active picker modal state
  const [activePlaceField, setActivePlaceField] = useState<
    null | 'city' | 'fromCity' | 'toCity' | 'pickupArea' | 'dropArea'
  >(null);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [truckModalOpen, setTruckModalOpen] = useState(false);

  const cityOptions: PlaceOption[] = useMemo(() => {
    const base =
      availableCities && availableCities.length > 0
        ? availableCities
        : country?.cities && country.cities.length > 0
        ? country.cities
        : DEFAULT_PK_CITIES;
    const unique = Array.from(new Set([...base, ...DEFAULT_PK_CITIES]));
    return unique.map((c) => ({ value: c, label: c }));
  }, [availableCities, country?.cities]);

  const areaOptions: PlaceOption[] = useMemo(() => {
    const base =
      availableAreas && availableAreas.length > 0
        ? [...availableAreas, ...DEFAULT_SHUTTLE_AREAS]
        : DEFAULT_SHUTTLE_AREAS;
    return Array.from(new Set(base)).map((a) => ({ value: a, label: a }));
  }, [availableAreas]);

  const allServiceTabs: Array<{
    id: RidoSearchService;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    enabled: boolean;
  }> = [
    { id: 'RENT_CAR', label: t('Rent car', 'Rent car'), icon: Car, enabled: isCategoryActive('carRental') },
    { id: 'HIRE_DRIVER', label: t('Driver', 'Driver'), icon: UserCheck, enabled: isCategoryActive('hireDriver') },
    { id: 'CITY_TO_CITY', label: t('City to city', 'Sheher se sheher'), icon: Navigation, enabled: isCategoryActive('cityToCity') },
    { id: 'PICK_DROP', label: t('Pick & drop', 'Pick & drop'), icon: Bus, enabled: isCategoryActive('pickAndDrop') },
    { id: 'MOVERS', label: t('Movers', 'Shifting'), icon: Truck, enabled: isCategoryActive('homeShifting') },
  ];
  const serviceTabs = allServiceTabs.filter((tab) => tab.enabled);

  const flashFields = (fields: string[], msg?: string) => {
    if (fields.length === 0) return;
    setHitFields(fields);
    if (msg) setStatusHint(msg);
    setTimeout(() => setHitFields([]), 1150);
    if (msg) setTimeout(() => setStatusHint(null), 3500);
  };

  const isHit = (field: string) => (hitFields.includes(field) ? 'rido-field-hit' : '');

  const handleTypedSearchSubmit = async (e?: React.FormEvent, explicitText?: string) => {
    if (e) e.preventDefault();
    const raw = (explicitText !== undefined ? explicitText : typedQuery).trim();
    if (!raw) {
      onSubmit();
      return;
    }

    // 1. Instant 0ms browser-side rule parser
    const localParsed = parseNaturalSearchInput(raw, state);
    if (localParsed.matchedCount > 0) {
      const merged = { ...state, ...localParsed.patch };
      onChange(localParsed.patch);
      flashFields(
        localParsed.changedFields,
        t('Updated highlighted fields — tap any box to change', 'Peelay boxes update ho gaye — badalne ke liye tap karein')
      );
      return;
    }

    // 2. Optional zero-cost AI fallback (xAI Grok / Groq Cloud) when local rules matched 0 fields
    setParsingAi(true);
    try {
      const res = await fetch('/api/ai-search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: raw,
          todayIso: new Date().toISOString().slice(0, 10),
        }),
      });
      const data = await res.json().catch(() => null);
      if (data?.success && data?.patch && Object.keys(data.patch).length > 0) {
        onChange(data.patch);
        flashFields(
          Object.keys(data.patch),
          t('Smart search updated your fields', 'Smart search ne boxes bhar diye')
        );
        setParsingAi(false);
        return;
      }
    } catch {}
    setParsingAi(false);

    // Fallback: treat raw query as keyword filter
    onChange({ keyword: raw });
    flashFields(['keyword'], t(`Filtering by "${raw}"`, `"${raw}" se talash jari hai`));
  };

  const typedPlaceholderByService: Record<RidoSearchService, string> = {
    RENT_CAR: t(
      'Or type: i need car in karachi from tomorrow for 2 days',
      'Ya likhein: Alto Karachi kal se 3 din driver ke saath'
    ),
    HIRE_DRIVER: t(
      'Or type: driver in Lahore from tomorrow for 3 days',
      'Ya likhein: Lahore mein kal se 3 din ke liye driver'
    ),
    CITY_TO_CITY: t(
      'Or type: Karachi to Hyderabad tomorrow 2 people',
      'Ya likhein: kal Karachi se Hyderabad 2 log'
    ),
    PICK_DROP: t(
      'Or type: Malir to Clifton school van',
      'Ya likhein: Malir se Clifton school van'
    ),
    MOVERS: t(
      'Or type: shifting Shehzore in Karachi 20 km 2 helpers',
      'Ya likhein: Karachi mein Shehzore 20 km 2 mazdoor'
    ),
  };

  const quickTypedExamples: Record<RidoSearchService, string[]> = {
    RENT_CAR: ['Car in Karachi tomorrow for 2 days', 'SUV Lahore 3 din with driver', 'Alto kal 1 day'],
    HIRE_DRIVER: ['Driver in Karachi tomorrow 1 day', 'Driver Islamabad 3 days'],
    CITY_TO_CITY: ['Karachi to Hyderabad tomorrow 2 people', 'Lahore to Islamabad whole car'],
    PICK_DROP: ['Malir se Clifton school', 'Gulshan to Saddar office'],
    MOVERS: ['Shehzore Karachi 15 km 2 helpers', 'Mazda Lahore 30 km 4 helpers'],
  };

  const ctaLabel = useMemo(() => {
    if (loadingCount) return t('Searching...', 'Talash...');
    const nounMap: Record<RidoSearchService, [string, string]> = {
      RENT_CAR: [t('car', 'gaari'), t('cars', 'gaariyan')],
      HIRE_DRIVER: [t('driver', 'driver'), t('drivers', 'drivers')],
      CITY_TO_CITY: [t('ride', 'ride'), t('rides', 'rides')],
      PICK_DROP: [t('route', 'route'), t('routes', 'routes')],
      MOVERS: [t('mover', 'mover'), t('movers', 'movers')],
    };
    const [sing, plur] = nounMap[state.service];
    if (typeof liveCount === 'number') {
      return `${t('Show', 'Dikhayein')} ${liveCount} ${liveCount === 1 ? sing : plur}`;
    }
    return t('Search', 'Talash karein');
  }, [liveCount, loadingCount, state.service, t]);

  const activeCountryName = country?.name || 'Pakistan';
  const displayCity =
    !state.city || state.city === 'ALL'
      ? `${t('All of', 'Poora')} ${activeCountryName}`
      : state.city;

  return (
    <div
      className={
        floating
          ? 'bg-[var(--card)] text-[var(--ink)] rounded-[24px] md:rounded-[28px] border border-[var(--line)] shadow-[0_26px_50px_-28px_rgba(6,40,30,0.45)] p-3.5 sm:p-4 md:px-5 md:pt-2.5 md:pb-4 relative z-10'
          : 'bg-[var(--card)] text-[var(--ink)] rounded-[22px] border border-[var(--line)] p-3.5 sm:p-4'
      }
    >
      {/* 1. Five Service Tabs */}
      {showServiceTabs && (
        <div
          role="tablist"
          aria-label="Mobility services"
          className="grid grid-cols-5 md:flex md:items-center gap-1 md:gap-2 border-b border-[var(--line)] -mx-3.5 sm:-mx-4 md:-mx-5 px-2 sm:px-4 md:px-5 pb-2 md:pb-0 mb-3.5"
        >
          {serviceTabs.map((tab) => {
            const Icon = tab.icon;
            const active = state.service === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onChange({ service: tab.id })}
                className={`flex flex-col md:flex-row items-center justify-center gap-1.5 md:gap-2.5 min-h-[60px] md:min-h-[56px] px-1.5 md:px-4 rounded-2xl md:rounded-none font-heading font-bold text-[12.5px] sm:text-[13px] md:text-[15px] leading-tight text-center transition cursor-pointer md:border-b-[3px] ${
                  active
                    ? 'bg-[var(--mint)] text-[var(--gd)] md:bg-transparent md:text-[var(--a)] md:border-[var(--a)]'
                    : 'text-[var(--mut)] hover:text-[var(--ink)] md:border-transparent'
                }`}
              >
                <Icon className="w-5 h-5 shrink-0" />
                <span className="truncate max-w-full">{tab.label}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* 2. Primary Ready Fields Row + Search CTA */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_auto] gap-2.5 items-stretch">
        {/* RENT_CAR & HIRE_DRIVER Ready Fields */}
        {(state.service === 'RENT_CAR' || state.service === 'HIRE_DRIVER') && (
          <div className="grid grid-cols-2 md:grid-cols-[1.35fr_1fr_1fr] gap-2">
            <button
              type="button"
              onClick={() => setActivePlaceField('city')}
              className={`col-span-2 md:col-span-1 min-h-[60px] md:min-h-[66px] px-3.5 py-2 rounded-2xl bg-[var(--bg)] border-[1.5px] border-[var(--line)] hover:border-[var(--a)] flex items-center gap-2.5 text-left transition cursor-pointer ${isHit('city')}`}
            >
              <MapPin className="w-5 h-5 text-[var(--a)] shrink-0" />
              <span className="min-w-0 flex-1">
                <small className="block text-[12.5px] text-[var(--mut)] leading-tight">
                  {t('Where', 'Kahan')}
                </small>
                <b className="block font-heading font-bold text-[15px] md:text-base text-[var(--ink)] truncate">
                  {displayCity}
                </b>
              </span>
            </button>

            <button
              type="button"
              onClick={() => setCalendarOpen(true)}
              className={`min-h-[60px] md:min-h-[66px] px-3.5 py-2 rounded-2xl bg-[var(--bg)] border-[1.5px] border-[var(--line)] hover:border-[var(--a)] flex items-center gap-2.5 text-left transition cursor-pointer ${isHit('pickupDate')}`}
            >
              <Calendar className="w-5 h-5 text-[var(--a)] shrink-0" />
              <span className="min-w-0 flex-1">
                <small className="block text-[12.5px] text-[var(--mut)] leading-tight">
                  {state.service === 'HIRE_DRIVER' ? t('Start', 'Shuru') : t('Pick-up', 'Kab lena hai')}
                </small>
                <b
                  className={`block font-heading text-[15px] md:text-base truncate ${
                    state.pickupDate ? 'font-bold text-[var(--ink)]' : 'font-medium text-[var(--mut)]'
                  }`}
                >
                  {state.pickupDate
                    ? formatShortHumanDate(state.pickupDate, lang)
                    : t('Any dates', 'Koi bhi tareekh')}
                </b>
              </span>
            </button>

            <button
              type="button"
              onClick={() => setCalendarOpen(true)}
              className={`min-h-[60px] md:min-h-[66px] px-3.5 py-2 rounded-2xl bg-[var(--bg)] border-[1.5px] border-[var(--line)] hover:border-[var(--a)] flex items-center gap-2.5 text-left transition cursor-pointer ${isHit('returnDate')}`}
            >
              <Calendar className="w-5 h-5 text-[var(--a)] shrink-0" />
              <span className="min-w-0 flex-1">
                <small className="block text-[12.5px] text-[var(--mut)] leading-tight">
                  {state.service === 'HIRE_DRIVER' ? t('End', 'Khatam') : t('Return', 'Wapsi')}
                </small>
                <b
                  className={`block font-heading text-[15px] md:text-base truncate ${
                    state.returnDate ? 'font-bold text-[var(--ink)]' : 'font-medium text-[var(--mut)]'
                  }`}
                >
                  {state.returnDate
                    ? formatShortHumanDate(state.returnDate, lang)
                    : t('Any dates', 'Koi bhi tareekh')}
                </b>
              </span>
            </button>
          </div>
        )}

        {/* CITY_TO_CITY Ready Fields */}
        {state.service === 'CITY_TO_CITY' && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2 relative">
            <button
              type="button"
              onClick={() => setActivePlaceField('fromCity')}
              className={`min-h-[60px] md:min-h-[66px] pl-3.5 pr-7 py-2 rounded-2xl bg-[var(--bg)] border-[1.5px] border-[var(--line)] hover:border-[var(--a)] flex items-center gap-2 text-left transition cursor-pointer ${isHit('fromCity')}`}
            >
              <MapPin className="hidden md:block w-5 h-5 text-[var(--a)] shrink-0" />
              <span className="min-w-0 flex-1">
                <small className="block text-[12.5px] text-[var(--mut)] leading-tight">
                  {t('From', 'Kahan se')}
                </small>
                <b className="block font-heading font-bold text-[15px] md:text-base text-[var(--ink)] truncate">
                  {state.fromCity || t('Any city', 'Koi bhi sheher')}
                </b>
              </span>
            </button>

            {/* Swap Button */}
            <button
              type="button"
              onClick={() =>
                onChange({
                  fromCity: state.toCity,
                  toCity: state.fromCity,
                })
              }
              aria-label="Swap cities"
              title="Swap cities"
              className="absolute left-1/2 md:left-[25%] top-[9px] md:top-[12px] -ml-[21px] z-10 w-[42px] h-[42px] rounded-full bg-[var(--card)] border-[1.5px] border-[var(--line)] hover:border-[var(--a)] text-[var(--a)] flex items-center justify-center cursor-pointer shadow-xs"
            >
              <ArrowLeftRight className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setActivePlaceField('toCity')}
              className={`min-h-[60px] md:min-h-[66px] pl-7 pr-3.5 py-2 rounded-2xl bg-[var(--bg)] border-[1.5px] border-[var(--line)] hover:border-[var(--a)] flex items-center gap-2 text-left transition cursor-pointer ${isHit('toCity')}`}
            >
              <MapPin className="hidden md:block w-5 h-5 text-[var(--a)] shrink-0" />
              <span className="min-w-0 flex-1">
                <small className="block text-[12.5px] text-[var(--mut)] leading-tight">
                  {t('To', 'Kahan tak')}
                </small>
                <b className="block font-heading font-bold text-[15px] md:text-base text-[var(--ink)] truncate">
                  {state.toCity || t('Any city', 'Koi bhi sheher')}
                </b>
              </span>
            </button>

            <button
              type="button"
              onClick={() => setCalendarOpen(true)}
              className={`min-h-[60px] md:min-h-[66px] px-3.5 py-2 rounded-2xl bg-[var(--bg)] border-[1.5px] border-[var(--line)] hover:border-[var(--a)] flex items-center gap-2 text-left transition cursor-pointer ${isHit('pickupDate')}`}
            >
              <Calendar className="w-5 h-5 text-[var(--a)] shrink-0" />
              <span className="min-w-0 flex-1">
                <small className="block text-[12.5px] text-[var(--mut)] leading-tight">
                  {t('Day', 'Din')}
                </small>
                <b className="block font-heading font-bold text-[15px] md:text-base text-[var(--ink)] truncate">
                  {state.pickupDate
                    ? formatShortHumanDate(state.pickupDate, lang)
                    : t('Any day', 'Koi bhi din')}
                </b>
              </span>
            </button>

            <button
              type="button"
              onClick={() =>
                onChange({
                  bookingMode: state.bookingMode === 'FULL_VEHICLE' ? 'SEAT' : 'FULL_VEHICLE',
                })
              }
              className={`min-h-[60px] md:min-h-[66px] px-3.5 py-2 rounded-2xl bg-[var(--bg)] border-[1.5px] border-[var(--line)] hover:border-[var(--a)] flex items-center gap-2 text-left transition cursor-pointer ${isHit('bookingMode')} ${isHit('seats')}`}
            >
              <Car className="w-5 h-5 text-[var(--a)] shrink-0" />
              <span className="min-w-0 flex-1">
                <small className="block text-[12.5px] text-[var(--mut)] leading-tight">
                  {t('Booking', 'Booking')}
                </small>
                <b className="block font-heading font-bold text-[15px] md:text-base text-[var(--ink)] truncate">
                  {state.bookingMode === 'FULL_VEHICLE'
                    ? t('Whole car', 'Puri gaari')
                    : `${state.seats} ${state.seats === 1 ? t('seat', 'seat') : t('seats', 'seats')}`}
                </b>
              </span>
            </button>
          </div>
        )}

        {/* PICK_DROP Ready Fields */}
        {state.service === 'PICK_DROP' && (
          <div className="grid grid-cols-2 md:grid-cols-[0.85fr_1.15fr_1.15fr] gap-2">
            <button
              type="button"
              onClick={() => setActivePlaceField('city')}
              className={`col-span-2 md:col-span-1 min-h-[60px] md:min-h-[66px] px-3.5 py-2 rounded-2xl bg-[var(--bg)] border-[1.5px] border-[var(--line)] hover:border-[var(--a)] flex items-center gap-2.5 text-left transition cursor-pointer ${isHit('city')}`}
            >
              <MapPin className="w-5 h-5 text-[var(--a)] shrink-0" />
              <span className="min-w-0 flex-1">
                <small className="block text-[12.5px] text-[var(--mut)] leading-tight">
                  {t('City', 'Sheher')}
                </small>
                <b className="block font-heading font-bold text-[15px] md:text-base text-[var(--ink)] truncate">
                  {displayCity}
                </b>
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActivePlaceField('pickupArea')}
              className={`min-h-[60px] md:min-h-[66px] px-3.5 py-2 rounded-2xl bg-[var(--bg)] border-[1.5px] border-[var(--line)] hover:border-[var(--a)] flex items-center gap-2.5 text-left transition cursor-pointer ${isHit('pickupArea')}`}
            >
              <MapPin className="w-5 h-5 text-[var(--a)] shrink-0" />
              <span className="min-w-0 flex-1">
                <small className="block text-[12.5px] text-[var(--mut)] leading-tight">
                  {t('Pick up near', 'Kahan se baithna')}
                </small>
                <b className="block font-heading font-bold text-[15px] md:text-base text-[var(--ink)] truncate">
                  {state.pickupArea || t('Any area', 'Koi bhi ilaqa')}
                </b>
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActivePlaceField('dropArea')}
              className={`min-h-[60px] md:min-h-[66px] px-3.5 py-2 rounded-2xl bg-[var(--bg)] border-[1.5px] border-[var(--line)] hover:border-[var(--a)] flex items-center gap-2.5 text-left transition cursor-pointer ${isHit('dropArea')}`}
            >
              <MapPin className="w-5 h-5 text-[var(--a)] shrink-0" />
              <span className="min-w-0 flex-1">
                <small className="block text-[12.5px] text-[var(--mut)] leading-tight">
                  {t('Drop near', 'Kahan utarna')}
                </small>
                <b className="block font-heading font-bold text-[15px] md:text-base text-[var(--ink)] truncate">
                  {state.dropArea || t('Any area', 'Koi bhi ilaqa')}
                </b>
              </span>
            </button>
          </div>
        )}

        {/* MOVERS Ready Fields */}
        {state.service === 'MOVERS' && (
          <div className="grid grid-cols-2 md:grid-cols-[1.15fr_1fr_1.15fr] gap-2">
            <button
              type="button"
              onClick={() => setActivePlaceField('city')}
              className={`min-h-[60px] md:min-h-[66px] px-3.5 py-2 rounded-2xl bg-[var(--bg)] border-[1.5px] border-[var(--line)] hover:border-[var(--a)] flex items-center gap-2.5 text-left transition cursor-pointer ${isHit('city')}`}
            >
              <MapPin className="w-5 h-5 text-[var(--a)] shrink-0" />
              <span className="min-w-0 flex-1">
                <small className="block text-[12.5px] text-[var(--mut)] leading-tight">
                  {t('City', 'Sheher')}
                </small>
                <b className="block font-heading font-bold text-[15px] md:text-base text-[var(--ink)] truncate">
                  {displayCity}
                </b>
              </span>
            </button>

            <button
              type="button"
              onClick={() => setCalendarOpen(true)}
              className={`min-h-[60px] md:min-h-[66px] px-3.5 py-2 rounded-2xl bg-[var(--bg)] border-[1.5px] border-[var(--line)] hover:border-[var(--a)] flex items-center gap-2.5 text-left transition cursor-pointer ${isHit('pickupDate')}`}
            >
              <Calendar className="w-5 h-5 text-[var(--a)] shrink-0" />
              <span className="min-w-0 flex-1">
                <small className="block text-[12.5px] text-[var(--mut)] leading-tight">
                  {t('Moving day', 'Shifting ka din')}
                </small>
                <b className="block font-heading font-bold text-[15px] md:text-base text-[var(--ink)] truncate">
                  {state.pickupDate
                    ? formatShortHumanDate(state.pickupDate, lang)
                    : t('Any day', 'Koi bhi din')}
                </b>
              </span>
            </button>

            <button
              type="button"
              onClick={() => setTruckModalOpen(true)}
              className={`col-span-2 md:col-span-1 min-h-[60px] md:min-h-[66px] px-3.5 py-2 rounded-2xl bg-[var(--bg)] border-[1.5px] border-[var(--line)] hover:border-[var(--a)] flex items-center gap-2.5 text-left transition cursor-pointer ${isHit('truckSize')}`}
            >
              <Truck className="w-5 h-5 text-[var(--a)] shrink-0" />
              <span className="min-w-0 flex-1">
                <small className="block text-[12.5px] text-[var(--mut)] leading-tight">
                  {t('Truck size', 'Truck ka size')}
                </small>
                <b className="block font-heading font-bold text-[15px] md:text-base text-[var(--ink)] truncate">
                  {state.truckSize === 'ALL' || !state.truckSize
                    ? t('Any truck', 'Koi bhi truck')
                    : state.truckSize}
                </b>
              </span>
            </button>
          </div>
        )}

        {/* Primary Live Count / Search CTA */}
        <button
          type="button"
          onClick={() => onSubmit()}
          className="min-h-[56px] md:min-h-[66px] lg:min-w-[210px] px-6 rounded-[18px] bg-[var(--g)] hover:opacity-95 active:scale-[0.99] text-white font-heading font-extrabold text-[17px] md:text-[18px] flex items-center justify-center gap-2.5 transition cursor-pointer"
        >
          <Search className="w-5 h-5 shrink-0" />
          <span className="whitespace-nowrap">{ctaLabel}</span>
        </button>
      </div>

      {/* 3. Secondary Controls + Quiet Natural-Language Typed Search Row */}
      <div className="mt-3 flex flex-col xl:flex-row items-stretch xl:items-center gap-2.5">
        {/* Service-specific Segmented Toggle or Counter */}
        {state.service === 'RENT_CAR' && (
          <div className={`rido-seg xl:w-[360px] shrink-0 ${isHit('driverMode')}`}>
            <button
              type="button"
              aria-pressed={state.driverMode === 'ALL'}
              onClick={() => onChange({ driverMode: 'ALL' })}
              className="cursor-pointer px-2"
            >
              {t('Both', 'Dono')}
            </button>
            <button
              type="button"
              aria-pressed={state.driverMode === 'SELF_DRIVE'}
              onClick={() => onChange({ driverMode: 'SELF_DRIVE' })}
              className="cursor-pointer px-2"
            >
              {t('I will drive', 'Khud chalaunga')}
            </button>
            <button
              type="button"
              aria-pressed={state.driverMode === 'WITH_DRIVER'}
              onClick={() => onChange({ driverMode: 'WITH_DRIVER' })}
              className="cursor-pointer px-2"
            >
              {t('With a driver', 'Driver ke saath')}
            </button>
          </div>
        )}

        {state.service === 'CITY_TO_CITY' && (
          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0">
            <div className={`rido-seg w-full sm:w-[230px] ${isHit('bookingMode')}`}>
              <button
                type="button"
                aria-pressed={state.bookingMode === 'SEAT'}
                onClick={() => onChange({ bookingMode: 'SEAT' })}
                className="cursor-pointer px-3"
              >
                {t('By seat', 'Seat')}
              </button>
              <button
                type="button"
                aria-pressed={state.bookingMode === 'FULL_VEHICLE'}
                onClick={() => onChange({ bookingMode: 'FULL_VEHICLE' })}
                className="cursor-pointer px-3"
              >
                {t('Whole car', 'Puri gaari')}
              </button>
            </div>

            {state.bookingMode === 'SEAT' && (
              <div
                className={`flex items-center gap-1.5 min-h-[48px] pl-3.5 pr-1.5 rounded-2xl border border-[var(--line)] bg-[var(--bg)] ${isHit('seats')}`}
              >
                <span className="text-sm font-semibold text-[var(--ink)] mr-1">
                  {t('People', 'Log')}
                </span>
                <button
                  type="button"
                  onClick={() => onChange({ seats: Math.max(1, state.seats - 1) })}
                  aria-label="Fewer people"
                  className="w-10 h-10 rounded-xl bg-[var(--mint)] text-[var(--a)] flex items-center justify-center cursor-pointer"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <b className="min-w-[32px] text-center font-heading font-extrabold text-base">
                  {state.seats}
                </b>
                <button
                  type="button"
                  onClick={() => onChange({ seats: Math.min(14, state.seats + 1) })}
                  aria-label="More people"
                  className="w-10 h-10 rounded-xl bg-[var(--mint)] text-[var(--a)] flex items-center justify-center cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        )}

        {state.service === 'PICK_DROP' && (
          <div className={`rido-seg xl:w-[330px] shrink-0 ${isHit('shuttlePurpose')}`}>
            <button
              type="button"
              aria-pressed={state.shuttlePurpose === 'ALL'}
              onClick={() => onChange({ shuttlePurpose: 'ALL' })}
              className="cursor-pointer px-2.5"
            >
              {t('Both', 'Dono')}
            </button>
            <button
              type="button"
              aria-pressed={state.shuttlePurpose === 'SCHOOL'}
              onClick={() => onChange({ shuttlePurpose: 'SCHOOL' })}
              className="cursor-pointer px-2.5"
            >
              {t('School & College', 'School')}
            </button>
            <button
              type="button"
              aria-pressed={state.shuttlePurpose === 'OFFICE'}
              onClick={() => onChange({ shuttlePurpose: 'OFFICE' })}
              className="cursor-pointer px-2.5"
            >
              {t('Office', 'Office')}
            </button>
          </div>
        )}

        {state.service === 'MOVERS' && (
          <div className="grid grid-cols-2 sm:flex items-center gap-2 shrink-0">
            <div
              className={`flex items-center justify-between gap-1.5 min-h-[48px] pl-3 pr-1.5 rounded-2xl border border-[var(--line)] bg-[var(--bg)] ${isHit('distanceKm')}`}
            >
              <span className="text-xs sm:text-sm font-semibold text-[var(--ink)]">
                {t('Distance', 'Faasla')}
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => onChange({ distanceKm: Math.max(5, state.distanceKm - 5) })}
                  aria-label="Less km"
                  className="w-9 h-9 rounded-xl bg-[var(--mint)] text-[var(--a)] flex items-center justify-center cursor-pointer"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <b className="min-w-[46px] text-center font-heading font-bold text-sm">
                  {state.distanceKm} km
                </b>
                <button
                  type="button"
                  onClick={() => onChange({ distanceKm: Math.min(300, state.distanceKm + 5) })}
                  aria-label="More km"
                  className="w-9 h-9 rounded-xl bg-[var(--mint)] text-[var(--a)] flex items-center justify-center cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div
              className={`flex items-center justify-between gap-1.5 min-h-[48px] pl-3 pr-1.5 rounded-2xl border border-[var(--line)] bg-[var(--bg)] ${isHit('helpers')}`}
            >
              <span className="text-xs sm:text-sm font-semibold text-[var(--ink)]">
                {t('Helpers', 'Mazdoor')}
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => onChange({ helpers: Math.max(0, state.helpers - 1) })}
                  aria-label="Fewer helpers"
                  className="w-9 h-9 rounded-xl bg-[var(--mint)] text-[var(--a)] flex items-center justify-center cursor-pointer"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <b className="min-w-[26px] text-center font-heading font-bold text-sm">
                  {state.helpers}
                </b>
                <button
                  type="button"
                  onClick={() => onChange({ helpers: Math.min(10, state.helpers + 1) })}
                  aria-label="More helpers"
                  className="w-9 h-9 rounded-xl bg-[var(--mint)] text-[var(--a)] flex items-center justify-center cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Quiet Natural-Language Typed Search Input (Addon 1) */}
        <form suppressHydrationWarning
          onSubmit={handleTypedSearchSubmit}
          className="flex-1 flex items-center gap-2 min-w-0"
        >
          <label className="flex-1 min-w-0 flex items-center gap-2.5 min-h-[48px] px-3.5 rounded-2xl bg-[var(--bg)] border border-[var(--line)] focus-within:border-[var(--a)]">
            <Sparkles className="w-4 h-4 text-[var(--a)] shrink-0" />
            <input suppressHydrationWarning
              type="text"
              value={typedQuery}
              onChange={(e) => setTypedQuery(e.target.value)}
              placeholder={typedPlaceholderByService[state.service]}
              aria-label="Type your request in plain words"
              className="flex-1 min-w-0 bg-transparent border-0 outline-none text-sm md:text-[14.5px] text-[var(--ink)] placeholder:text-[var(--mut)]"
            />
            {typedQuery && (
              <button
                type="button"
                onClick={() => setTypedQuery('')}
                aria-label="Clear typed search"
                className="w-7 h-7 rounded-lg hover:bg-[var(--seg)] text-[var(--mut)] flex items-center justify-center cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </label>

          <button
            type="submit"
            disabled={parsingAi}
            title={t('Read my words & fill fields', 'Mere alfaaz parh kar boxes bharein')}
            className="min-h-[48px] px-4 rounded-2xl bg-[var(--mint)] hover:opacity-90 text-[var(--gd)] font-heading font-bold text-sm flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
          >
            <span>{parsingAi ? '...' : t('Apply', 'Lagayein')}</span>
          </button>
        </form>
      </div>

      {/* Active Extracted Keyword Chip / Hint & Quick One-Tap Typed Examples */}
      {(state.keyword || statusHint || typedQuery.length > 0) && (
        <div className="mt-2.5 flex flex-wrap items-center gap-2">
          {state.keyword && (
            <button
              type="button"
              onClick={() => onChange({ keyword: '' })}
              className={`inline-flex items-center gap-1.5 min-h-[34px] px-3 rounded-xl bg-[var(--mint)] text-[var(--gd)] border border-[var(--a)]/30 text-xs font-bold cursor-pointer ${isHit('keyword')}`}
            >
              <span>
                {t('Model', 'Model')}: {state.keyword}
              </span>
              <X className="w-3.5 h-3.5" />
            </button>
          )}

          {statusHint && (
            <span className="text-xs font-semibold text-[var(--a)]">{statusHint}</span>
          )}

          {!statusHint &&
            quickTypedExamples[state.service].map((ex) => (
              <button
                key={ex}
                type="button"
                onClick={() => {
                  setTypedQuery(ex);
                  void handleTypedSearchSubmit(undefined, ex);
                }}
                className="min-h-[32px] px-2.5 rounded-xl bg-[var(--bg)] hover:bg-[var(--mint)] border border-[var(--line)] text-xs font-medium text-[var(--mut)] hover:text-[var(--ink)] transition cursor-pointer"
              >
                &ldquo;{ex}&rdquo;
              </button>
            ))}
        </div>
      )}

      {/* Place Picker Modal */}
      <PlacePickerModal
        open={activePlaceField !== null}
        onClose={() => setActivePlaceField(null)}
        title={
          activePlaceField === 'fromCity'
            ? t('Leaving from', 'Kahan se nikalna hai?')
            : activePlaceField === 'toCity'
            ? t('Going to', 'Kahan jana hai?')
            : activePlaceField === 'pickupArea'
            ? t('Pick up near', 'Kahan se baithna hai?')
            : activePlaceField === 'dropArea'
            ? t('Drop near', 'Kahan utarna hai?')
            : t('Which city?', 'Kaunsa sheher?')
        }
        selectedValue={
          activePlaceField === 'fromCity'
            ? state.fromCity
            : activePlaceField === 'toCity'
            ? state.toCity
            : activePlaceField === 'pickupArea'
            ? state.pickupArea
            : activePlaceField === 'dropArea'
            ? state.dropArea
            : state.city
        }
        places={
          activePlaceField === 'pickupArea' || activePlaceField === 'dropArea'
            ? areaOptions
            : activePlaceField === 'toCity'
            ? cityOptions.filter((c) => c.value.toLowerCase() !== (state.fromCity || '').toLowerCase())
            : cityOptions
        }
        allowAllLabel={
          activePlaceField === 'city'
            ? `${t('All of', 'Poora')} ${activeCountryName}`
            : activePlaceField === 'pickupArea' || activePlaceField === 'dropArea'
            ? t('Any area', 'Koi bhi ilaqa')
            : t('Any city', 'Koi bhi sheher')
        }
        allowAllValue={activePlaceField === 'city' ? 'ALL' : ''}
        onSelect={(val) => {
          if (activePlaceField === 'city') onChange({ city: val });
          else if (activePlaceField === 'fromCity') {
            onChange({
              fromCity: val,
              ...(val && val.toLowerCase() === (state.toCity || '').toLowerCase() ? { toCity: '' } : {}),
            });
          } else if (activePlaceField === 'toCity') onChange({ toCity: val });
          else if (activePlaceField === 'pickupArea') onChange({ pickupArea: val });
          else if (activePlaceField === 'dropArea') onChange({ dropArea: val });
        }}
      />

      {/* Custom Monday-Start Range / Single Date Calendar Modal */}
      <RangeCalendarModal
        open={calendarOpen}
        onClose={() => setCalendarOpen(false)}
        mode={
          state.service === 'RENT_CAR' || state.service === 'HIRE_DRIVER' ? 'range' : 'single'
        }
        title={
          state.service === 'RENT_CAR' || state.service === 'HIRE_DRIVER'
            ? t('Choose pick-up & return dates', 'Tareekh chunein')
            : t('Choose travel day', 'Jane ka din chunein')
        }
        startDate={state.pickupDate}
        endDate={state.returnDate}
        onApply={(startIso, endIso) => {
          onChange({
            pickupDate: startIso,
            returnDate: endIso,
          });
        }}
      />

      {/* Truck Size Picker Modal */}
      <BottomSheetOrDialog
        open={truckModalOpen}
        onClose={() => setTruckModalOpen(false)}
        title={t('What size truck do you need?', 'Kitna bara truck chahiye?')}
      >
        <div className="space-y-2.5">
          {TRUCK_SIZE_OPTIONS.map((trk) => {
            const active = (state.truckSize || 'ALL') === trk.value;
            return (
              <button
                key={trk.value}
                type="button"
                onClick={() => {
                  onChange({ truckSize: trk.value });
                  setTruckModalOpen(false);
                }}
                className={`w-full p-3.5 rounded-2xl border-2 flex items-center justify-between gap-3 text-left transition cursor-pointer ${
                  active
                    ? 'border-[var(--a)] bg-[var(--mint)]'
                    : 'border-[var(--line)] bg-[var(--card)] hover:bg-[var(--bg)]'
                }`}
              >
                <div>
                  <b className="block font-heading font-bold text-[15px] text-[var(--ink)]">
                    {trk.label}
                  </b>
                  <small className="block text-xs text-[var(--mut)]">{trk.sub}</small>
                </div>
                <img
                  src="/vehicles/truck-e0a100.webp"
                  alt=""
                  className="w-20 h-11 object-contain shrink-0"
                />
              </button>
            );
          })}
        </div>
      </BottomSheetOrDialog>
    </div>
  );
}
