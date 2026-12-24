'use client';

import React, { useEffect, useState } from 'react';
import { PRIMARY_SEVEN_CITIES, MORE_PAKISTAN_CITIES } from '@/components/home/shapes';

export type ConciergeBookingPreset = {
  open: boolean;
  requestType: 'WEDDING' | 'AIRPORT_PICKUP' | 'FAMILY_TRIP' | 'CUSTOM';
  serviceCategory: string;
  city: string;
  initialDate: string;
  returnDate: string;
  initialDetails: string;
  matchingCarsCount?: number;
};

const PRESET_TITLES: Record<
  ConciergeBookingPreset['requestType'],
  { badge: string; title: string; subtitle: string; vehicleHint: string }
> = {
  WEDDING: {
    badge: 'Wedding Car Desk',
    title: 'Book a Wedding Car with Date & Time',
    subtitle:
      'Place your wedding car booking with exact date & pickup time. Our GoRido desk will confirm and arrange your vehicle.',
    vehicleHint: 'e.g. White Prado, Land Cruiser, Audi, Civic or Corolla with chauffeur',
  },
  AIRPORT_PICKUP: {
    badge: 'Airport Transfer Desk',
    title: 'Book Airport Pickup / Drop with Date & Time',
    subtitle:
      'Enter your flight pickup date, time and terminal/address. Our GoRido team will assign a verified chauffeur car.',
    vehicleHint: 'e.g. Sedan with trunk space, SUV or HiAce for luggage',
  },
  FAMILY_TRIP: {
    badge: 'Family & Event Desk',
    title: 'Book a Family Event / Group Vehicle',
    subtitle:
      'Tell us your event or trip date, pickup time and passenger count. Our GoRido desk will arrange the right 7-seater or HiAce.',
    vehicleHint: 'e.g. Toyota HiAce Grand Cabin, Coaster, BR-V or Fortuner',
  },
  CUSTOM: {
    badge: 'Custom Vehicle Desk',
    title: 'Send Request to GoRido Concierge',
    subtitle:
      'Confirm your required date, time and mobile/WhatsApp number so our team can call you with the exact vehicle.',
    vehicleHint: 'e.g. Vehicle model, seats or special requirement',
  },
};

export function ConciergeBookingModal({
  preset,
  defaultCustomerName,
  defaultCustomerPhone,
  onClose,
  onBrowseMatchingCars,
  onSubmitted,
  t,
}: {
  preset: ConciergeBookingPreset;
  defaultCustomerName: string;
  defaultCustomerPhone: string;
  onClose: () => void;
  onBrowseMatchingCars?: () => void;
  onSubmitted: (msg: string) => void;
  t: (en: string, ur?: string) => string;
}) {
  const [customerName, setCustomerName] = useState(defaultCustomerName || '');
  const [customerPhone, setCustomerPhone] = useState(defaultCustomerPhone || '');
  const [city, setCity] = useState(preset.city || 'Karachi');
  const [eventDate, setEventDate] = useState(preset.initialDate || '');
  const [eventTime, setEventTime] = useState('10:00');
  const [vehiclePreference, setVehiclePreference] = useState('');
  const [requestDetails, setRequestDetails] = useState(preset.initialDetails || '');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!preset.open) return;
    setCustomerName(defaultCustomerName || '');
    setCustomerPhone(defaultCustomerPhone || '');
    setCity(preset.city && preset.city !== 'All of Pakistan' && preset.city !== 'ALL' ? preset.city : 'Karachi');
    const todayIso = new Date().toISOString().slice(0, 10);
    setEventDate(preset.initialDate || todayIso);
    setRequestDetails(preset.initialDetails || '');
    setVehiclePreference('');
    setErrorMsg(null);
  }, [
    preset.open,
    preset.requestType,
    preset.city,
    preset.initialDate,
    preset.initialDetails,
    defaultCustomerName,
    defaultCustomerPhone,
  ]);

  useEffect(() => {
    if (!preset.open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [preset.open, onClose]);

  if (!preset.open) return null;

  const meta = PRESET_TITLES[preset.requestType] || PRESET_TITLES.CUSTOM;
  const allCities = [...PRIMARY_SEVEN_CITIES, ...MORE_PAKISTAN_CITIES];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!customerPhone.trim() || customerPhone.replace(/\D/g, '').length < 9) {
      setErrorMsg(t('Please enter your mobile or WhatsApp number.', 'Apna mobile ya WhatsApp number likhein.'));
      return;
    }
    if (!eventDate) {
      setErrorMsg(t('Please select the date you need the vehicle.', 'Jis tareekh ko gaari chahiye woh chunein.'));
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/concierge-requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          requestType: preset.requestType,
          serviceCategory: preset.serviceCategory,
          customerName: customerName.trim() || 'GoRido Customer',
          customerPhone: customerPhone.trim(),
          city,
          eventDate,
          eventTime,
          returnDate: preset.returnDate || null,
          vehiclePreference: vehiclePreference.trim() || null,
          requestDetails:
            requestDetails.trim() ||
            `${meta.badge} in ${city} on ${eventDate} at ${eventTime}`,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        setErrorMsg(data?.error || t('Could not send request. Try again.', 'Request nahi ja saki. Dobara koshish karein.'));
        return;
      }
      onClose();
      onSubmitted(t('Request sent', 'Request bhej di'));
    } catch {
      setErrorMsg(t('Could not send request. Check your internet.', 'Internet check karein aur dobara bhejein.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[120] flex items-end sm:items-center justify-center bg-[#060C19]/60 backdrop-blur-[2px] p-0 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={meta.title}
    >
      <div
        className="w-full sm:max-w-[520px] max-h-[92dvh] overflow-y-auto rounded-t-[28px] sm:rounded-[28px] bg-white dark:bg-[#131C30] text-[#0F1B2D] dark:text-[#EEF2F8] p-5 sm:p-6 shadow-2xl border border-[#E1E6EA] dark:border-[#26324B]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-heading font-bold bg-[#FFF1D6] text-[#14213D]">
              {t(meta.badge)}
            </span>
            <h2 className="font-heading font-bold text-xl sm:text-[22px] leading-tight mt-2">
              {t(meta.title)}
            </h2>
            <p className="text-xs sm:text-sm text-[#566275] dark:text-[#A3AEC2] mt-1">
              {t(meta.subtitle)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('Close')}
            className="w-9 h-9 rounded-full bg-[#E8EBF1] dark:bg-[#1B2540] text-[#14213D] dark:text-[#EEF2F8] grid place-items-center shrink-0 cursor-pointer"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5 mt-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#566275] dark:text-[#A3AEC2] mb-1">
                {t('Your name', 'Aap ka naam')}
              </label>
              <input
                suppressHydrationWarning
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder={t('Full name', 'Poora naam')}
                className="w-full h-11 px-3.5 rounded-xl border border-[#C9D0DA] dark:border-[#26324B] bg-white dark:bg-[#0B1120] text-sm font-medium outline-none focus:border-[#14213D] dark:focus:border-[#FFB020]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#566275] dark:text-[#A3AEC2] mb-1">
                {t('Phone / WhatsApp *', 'Mobile / WhatsApp *')}
              </label>
              <input
                suppressHydrationWarning
                type="tel"
                required
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="0300 1234567"
                className="w-full h-11 px-3.5 rounded-xl border border-[#C9D0DA] dark:border-[#26324B] bg-white dark:bg-[#0B1120] text-sm font-medium outline-none focus:border-[#14213D] dark:focus:border-[#FFB020]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#566275] dark:text-[#A3AEC2] mb-1">
                {t('City', 'Sheher')}
              </label>
              <select
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full h-11 px-3 rounded-xl border border-[#C9D0DA] dark:border-[#26324B] bg-white dark:bg-[#0B1120] text-sm font-semibold outline-none focus:border-[#14213D] dark:focus:border-[#FFB020]"
              >
                {allCities.map((ct) => (
                  <option key={ct} value={ct}>
                    {ct}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#566275] dark:text-[#A3AEC2] mb-1">
                {t('Required Date *', 'Tareekh *')}
              </label>
              <input
                suppressHydrationWarning
                type="date"
                required
                min={new Date().toISOString().slice(0, 10)}
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
                className="w-full h-11 px-3 rounded-xl border border-[#C9D0DA] dark:border-[#26324B] bg-white dark:bg-[#0B1120] text-sm font-semibold outline-none focus:border-[#14213D] dark:focus:border-[#FFB020]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#566275] dark:text-[#A3AEC2] mb-1">
                {t('Pickup Time *', 'Waqt *')}
              </label>
              <input
                suppressHydrationWarning
                type="time"
                required
                value={eventTime}
                onChange={(e) => setEventTime(e.target.value)}
                className="w-full h-11 px-3 rounded-xl border border-[#C9D0DA] dark:border-[#26324B] bg-white dark:bg-[#0B1120] text-sm font-semibold outline-none focus:border-[#14213D] dark:focus:border-[#FFB020]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#566275] dark:text-[#A3AEC2] mb-1">
              {t('Preferred Vehicle (optional)', 'Pasand ki gaari (optional)')}
            </label>
            <input
              suppressHydrationWarning
              type="text"
              value={vehiclePreference}
              onChange={(e) => setVehiclePreference(e.target.value)}
              placeholder={meta.vehicleHint}
              className="w-full h-11 px-3.5 rounded-xl border border-[#C9D0DA] dark:border-[#26324B] bg-white dark:bg-[#0B1120] text-sm outline-none focus:border-[#14213D] dark:focus:border-[#FFB020]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#566275] dark:text-[#A3AEC2] mb-1">
              {t('Pickup location / event details', 'Pickup jagah ya tafseel')}
            </label>
            <textarea
              suppressHydrationWarning
              rows={2}
              value={requestDetails}
              onChange={(e) => setRequestDetails(e.target.value)}
              placeholder={t(
                'Pickup area, flight number, hall name, or hours needed...',
                'Pickup area, flight number, shadi hall, ya kitne ghantay chahiye...'
              )}
              className="w-full p-3 rounded-xl border border-[#C9D0DA] dark:border-[#26324B] bg-white dark:bg-[#0B1120] text-sm outline-none focus:border-[#14213D] dark:focus:border-[#FFB020] resize-none"
            />
          </div>

          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-xs font-semibold">
              {errorMsg}
            </div>
          )}

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 pt-1">
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 h-12 px-5 rounded-2xl bg-[#14213D] dark:bg-[#35518A] hover:opacity-95 text-white font-heading font-bold text-base cursor-pointer transition"
            >
              {submitting
                ? t('Placing booking...', 'Booking ja rahi hai...')
                : t('Place Booking Request', 'Booking Request Bhejein')}
            </button>
            {preset.requestType !== 'CUSTOM' && onBrowseMatchingCars && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onBrowseMatchingCars();
                }}
                className="h-12 px-4 rounded-2xl bg-[#FFF1D6] dark:bg-[#1B2540] text-[#14213D] dark:text-[#FFB020] font-heading font-bold text-sm cursor-pointer transition"
              >
                {t('See matching cars', 'Gaariyan khud dekhein')}
                {typeof preset.matchingCarsCount === 'number'
                  ? ` (${preset.matchingCarsCount})`
                  : ''}
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}

