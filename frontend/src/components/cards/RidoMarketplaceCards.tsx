'use client';

import React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { primeInstantEntity } from '@/lib/instantTransitCache';
import {
  Heart,
  Phone,
  MapPin,
  Clock,
  Star,
  Users,
  Truck,
  ArrowRight,
} from 'lucide-react';
import { BlueVerifiedBadge } from '@/components/BlueVerifiedBadge';
import { WhatsAppIcon } from '@/components/WhatsAppIcon';
import { resolveFallbackVehicleWebp } from '@/components/ui/VehicleShowcaseVisual';
import { useUiPreferences } from '@/app/context/UiPreferencesContext';
import { useCountry } from '@/app/context/CountryContext';

export interface RidoCarCardData {
  id: string;
  name: string;
  category: string;
  specs: string;
  city: string;
  priceNum: number;
  owner: string;
  phone: string;
  whatsapp: string;
  image?: string;
  registrationNumber?: string;
  withDriver?: boolean;
  serviceScope?: string;
  isTopTrusted?: boolean;
  isFeaturedDb?: boolean;
  isVerified?: boolean;
  isBookedOnDates?: boolean;
}

export function RidoCarCard({
  car,
  href,
  isSaved,
  phoneRevealed,
  priority = false,
  onToggleSave,
  onCall,
  onWhatsApp,
}: {
  car: RidoCarCardData;
  href: string;
  isSaved: boolean;
  phoneRevealed?: boolean;
  priority?: boolean;
  onToggleSave: () => void;
  onCall: () => void;
  onWhatsApp: () => void;
}) {
  const router = useRouter();
  const { t } = useUiPreferences();
  const { formatPrice } = useCountry();
  const fallbackWebp = resolveFallbackVehicleWebp(`${car.category} ${car.name}`);
  const hasRealPhoto = Boolean(car.image && !car.image.includes('images.unsplash.com'));

  const warmCarHandoff = () => {
    primeInstantEntity('car', car.id, car);
    try {
      router.prefetch(href);
    } catch {}
  };

  return (
    <article
      onMouseEnter={warmCarHandoff}
      onTouchStart={warmCarHandoff}
      className={`rido-card overflow-hidden flex flex-col justify-between transition hover:border-[var(--a)] ${
        car.isTopTrusted
          ? 'ring-2 ring-[#FFB020]'
          : car.isFeaturedDb
          ? 'border-[var(--a)]'
          : ''
      } ${car.isBookedOnDates ? 'opacity-70' : ''}`}
    >
      <div>
        {/* Media Stage */}
        <div className="relative h-[156px] md:h-[172px] rido-vehicle-stage overflow-hidden">
          <Link href={href} prefetch={true} onClick={() => primeInstantEntity('car', car.id, car)} className="block w-full h-full">
            {hasRealPhoto ? (
              <img
                src={car.image}
                alt={car.name}
                width={400}
                height={240}
                loading={priority ? 'eager' : 'lazy'}
                fetchPriority={priority ? 'high' : 'auto'}
                decoding="async"
                className={`w-full h-full object-cover transition-transform duration-300 hover:scale-[1.03] ${
                  car.isBookedOnDates ? 'grayscale-[35%]' : ''
                }`}
              />
            ) : (
              <img
                src={fallbackWebp}
                alt={car.name}
                width={360}
                height={200}
                loading={priority ? 'eager' : 'lazy'}
                fetchPriority={priority ? 'high' : 'auto'}
                decoding="async"
                className="w-[88%] h-[84%] mx-auto mt-3 object-contain"
              />
            )}
          </Link>

          {/* Yellow Number Plate (Top-Left) */}
          {car.registrationNumber && (
            <span className="rido-plate absolute left-3 top-3 z-10">
              {car.registrationNumber.toUpperCase()}
            </span>
          )}

          {/* Top Trusted / Featured Pill */}
          {(car.isTopTrusted || car.isFeaturedDb) && (
            <div className="absolute left-3 bottom-2.5 z-10 flex items-center gap-1.5 flex-wrap">
              {car.isTopTrusted && (
                <span className="px-2.5 py-1 rounded-lg bg-[#0F1B2D] text-[#FFB020] text-[11px] font-heading font-extrabold">
                  👑 #1 {t('Top Trusted', 'Top Trusted')}
                </span>
              )}
              {car.isFeaturedDb && !car.isTopTrusted && (
                <span className="px-2.5 py-1 rounded-lg bg-[#FFB020] text-[#1A1A1A] text-[11px] font-heading font-extrabold">
                  ★ {t('Featured', 'Featured')}
                </span>
              )}
            </div>
          )}

          {/* Booked on your dates badge */}
          {car.isBookedOnDates && (
            <span className="absolute right-3 bottom-2.5 z-10 px-2.5 py-1 rounded-lg bg-[#FFF1D6] text-[#5C4100] text-[11px] font-bold">
              {t('Booked on your dates', 'In tareekhon mein book hai')}
            </span>
          )}

          {/* Save Heart Button (Top-Right, 44x44 touch target) */}
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onToggleSave();
            }}
            aria-label={isSaved ? 'Remove from saved' : 'Save vehicle'}
            className="absolute top-2 right-2 z-10 w-10 h-10 rounded-full bg-[var(--card)]/90 backdrop-blur-xs border border-[var(--line)] flex items-center justify-center transition active:scale-90 cursor-pointer"
          >
            <Heart
              className={`w-4 h-4 ${
                isSaved ? 'fill-[#C62F3B] text-[#C62F3B]' : 'text-[var(--ink)]'
              }`}
            />
          </button>
        </div>

        {/* Info Body */}
        <Link href={href} prefetch={true} onClick={() => primeInstantEntity('car', car.id, car)} className="block px-4 pt-3.5 pb-3 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-heading font-bold text-[16px] text-[var(--ink)] truncate">
              {car.name}
            </h3>
            <BlueVerifiedBadge verified={Boolean(car.isVerified)} />
          </div>

          <p className="text-[13px] text-[var(--mut)] truncate">
            {car.specs} · {car.city}
          </p>

          <div className="flex items-baseline justify-between gap-2 pt-1">
            <div>
              <strong className="font-heading font-extrabold text-[18px] text-[var(--ink)]">
                {formatPrice(car.priceNum)}
              </strong>{' '}
              <span className="text-[13px] text-[var(--mut)]">{t('a day', 'rozana')}</span>
            </div>

            <span className="text-[12px] font-semibold text-[var(--mut)] truncate max-w-[120px]">
              {car.owner}
            </span>
          </div>
        </Link>
      </div>

      {/* 50 / 50 Direct Call & WhatsApp Bar */}
      <div className="grid grid-cols-2 border-t border-[var(--line)]">
        <button
          type="button"
          onClick={onCall}
          className="min-h-[46px] px-2 flex items-center justify-center gap-1.5 text-[13.5px] font-heading font-bold text-[var(--a)] hover:bg-[var(--mint)] transition cursor-pointer"
        >
          <Phone className="w-4 h-4 shrink-0" />
          <span className="truncate">{phoneRevealed ? car.phone : t('Call', 'Call')}</span>
        </button>
        <button
          type="button"
          onClick={onWhatsApp}
          className="min-h-[46px] px-2 border-l border-[var(--line)] flex items-center justify-center gap-1.5 text-[13.5px] font-heading font-bold text-[var(--a)] hover:bg-[var(--mint)] transition cursor-pointer"
        >
          <WhatsAppIcon className="w-4 h-4 text-[#25D366] shrink-0" />
          <span>{t('WhatsApp', 'WhatsApp')}</span>
        </button>
      </div>
    </article>
  );
}

export function RidoDriverCard({
  driver,
  href,
  phoneRevealed,
  priority = false,
  onCall,
  onWhatsApp,
}: {
  driver: any;
  href: string;
  phoneRevealed?: boolean;
  priority?: boolean;
  onCall: () => void;
  onWhatsApp: () => void;
}) {
  const router = useRouter();
  const { t } = useUiPreferences();
  const { formatPrice } = useCountry();
  const isOnline = driver.avail === 'Available';
  const slugKey = String(href.split('?')[0].split('/').pop() || driver.id);

  const warmDriverHandoff = () => {
    primeInstantEntity('driver', driver.id, driver);
    primeInstantEntity('driver', slugKey, driver);
    try {
      router.prefetch(href);
    } catch {}
  };

  return (
    <article
      onMouseEnter={warmDriverHandoff}
      onTouchStart={warmDriverHandoff}
      className={`rido-card overflow-hidden flex flex-col justify-between transition hover:border-[var(--a)] ${
        driver.isTopTrusted ? 'ring-2 ring-[#FFB020]' : driver.isFeaturedDb ? 'border-[var(--a)]' : ''
      }`}
    >
      <Link href={href} prefetch={true} onClick={warmDriverHandoff} className="p-4 flex items-center gap-3.5">
        {driver.image ? (
          <img
            src={driver.image}
            alt={driver.name}
            width={64}
            height={64}
            loading={priority ? 'eager' : 'lazy'}
            decoding="async"
            className="w-16 h-16 rounded-[20px] object-cover border border-[var(--line)] shrink-0"
          />
        ) : (
          <span className="w-16 h-16 rounded-[20px] bg-[var(--mint)] text-[var(--a)] font-heading font-extrabold text-xl flex items-center justify-center shrink-0">
            {driver.initials || String(driver.name || 'DR').slice(0, 2).toUpperCase()}
          </span>
        )}

        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-center gap-1.5 flex-wrap">
            {driver.isTopTrusted && (
              <span className="px-2 py-0.5 rounded-md bg-[#0F1B2D] text-[#FFB020] text-[10px] font-extrabold">
                👑 #1
              </span>
            )}
            {driver.isFeaturedDb && !driver.isTopTrusted && (
              <span className="px-2 py-0.5 rounded-md bg-[#FFB020] text-[#1A1A1A] text-[10px] font-extrabold">
                ★ {t('Featured', 'Featured')}
              </span>
            )}
            <h3 className="font-heading font-bold text-[16px] text-[var(--ink)] truncate">
              {driver.name}
            </h3>
            <BlueVerifiedBadge verified={Boolean(driver.isVerified)} />
          </div>

          <p className="text-[13px] text-[var(--mut)] truncate">
            {driver.exp} · {driver.city} · ★ {driver.rating || 4.8}
          </p>

          <div className="flex items-center justify-between gap-2 pt-0.5">
            <div>
              <strong className="font-heading font-extrabold text-[17px] text-[var(--ink)]">
                {formatPrice(driver.city12Num || driver.day || 3000)}
              </strong>{' '}
              <span className="text-[12.5px] text-[var(--mut)]">{t('12h day', '12 ghantay')}</span>
            </div>
            <span
              className={`px-2.5 py-0.5 rounded-lg text-[11.5px] font-bold ${
                isOnline
                  ? 'bg-[var(--mint)] text-[var(--gd)]'
                  : 'bg-[var(--seg)] text-[var(--mut)]'
              }`}
            >
              {isOnline ? t('Online', 'Online') : driver.avail}
            </span>
          </div>
        </div>
      </Link>

      <div className="grid grid-cols-2 border-t border-[var(--line)]">
        <button
          type="button"
          onClick={onCall}
          className="min-h-[46px] px-2 flex items-center justify-center gap-1.5 text-[13.5px] font-heading font-bold text-[var(--a)] hover:bg-[var(--mint)] transition cursor-pointer"
        >
          <Phone className="w-4 h-4 shrink-0" />
          <span className="truncate">{phoneRevealed ? driver.phone : t('Call', 'Call')}</span>
        </button>
        <button
          type="button"
          onClick={onWhatsApp}
          className="min-h-[46px] px-2 border-l border-[var(--line)] flex items-center justify-center gap-1.5 text-[13.5px] font-heading font-bold text-[var(--a)] hover:bg-[var(--mint)] transition cursor-pointer"
        >
          <WhatsAppIcon className="w-4 h-4 text-[#25D366] shrink-0" />
          <span>{t('WhatsApp', 'WhatsApp')}</span>
        </button>
      </div>
    </article>
  );
}

export function RidoIntercityCard({
  ride,
  href,
  isSaved,
  phoneRevealed,
  priority = false,
  onToggleSave,
  onCall,
  onWhatsApp,
}: {
  ride: any;
  href: string;
  isSaved?: boolean;
  phoneRevealed?: boolean;
  priority?: boolean;
  onToggleSave?: (e: React.MouseEvent) => void;
  onCall: () => void;
  onWhatsApp: () => void;
}) {
  const router = useRouter();
  const { t } = useUiPreferences();
  const { formatPrice } = useCountry();
  const totalSeats = Math.min(8, Math.max(4, Number(ride.totalSeats || 4)));
  const availSeats = Math.max(0, Math.min(totalSeats, Number(ride.availableSeats ?? 3)));
  const fallbackWebp = resolveFallbackVehicleWebp(ride.car);
  const hasPhoto = Boolean(ride.image && !ride.image.includes('images.unsplash.com'));

  const warmRideHandoff = () => {
    primeInstantEntity('intercity', ride.id, ride);
    try {
      router.prefetch(href);
    } catch {}
  };

  return (
    <article
      onMouseEnter={warmRideHandoff}
      onTouchStart={warmRideHandoff}
      className={`rido-card overflow-hidden flex flex-col justify-between transition hover:border-[var(--a)] ${
        ride.isTopTrusted ? 'ring-2 ring-[#FFB020]' : ride.isFeaturedDb ? 'border-[var(--a)]' : ''
      }`}
    >
      <div>
        <div className="relative h-[142px] rido-vehicle-stage overflow-hidden">
          <Link href={href} prefetch={true} onClick={warmRideHandoff} className="block w-full h-full">
            {hasPhoto ? (
              <img
                src={ride.image}
                alt={ride.car}
                width={400}
                height={220}
                loading={priority ? 'eager' : 'lazy'}
                decoding="async"
                className="w-full h-full object-cover"
              />
            ) : (
              <img
                src={fallbackWebp}
                alt={ride.car}
                width={360}
                height={200}
                loading={priority ? 'eager' : 'lazy'}
                decoding="async"
                className="w-[84%] h-[82%] mx-auto mt-3 object-contain"
              />
            )}
          </Link>

          {(ride.isTopTrusted || ride.isFeaturedDb) && (
            <span className="absolute left-3 top-3 px-2.5 py-1 rounded-lg bg-[#FFB020] text-[#1A1A1A] text-[11px] font-heading font-extrabold">
              {ride.isTopTrusted ? '👑 #1 Trusted' : '★ Featured'}
            </span>
          )}

          {onToggleSave && (
            <button
              type="button"
              onClick={onToggleSave}
              aria-label="Save route"
              className="absolute top-2 right-2 w-10 h-10 rounded-full bg-[var(--card)]/90 border border-[var(--line)] flex items-center justify-center cursor-pointer"
            >
              <Heart className={`w-4 h-4 ${isSaved ? 'fill-[#C62F3B] text-[#C62F3B]' : 'text-[var(--ink)]'}`} />
            </button>
          )}
        </div>

        <Link href={href} prefetch={true} onClick={warmRideHandoff} className="block p-4 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-heading font-bold text-[16px] text-[var(--ink)] truncate">
              {ride.fromCity} → {ride.toCity}
            </h3>
            <BlueVerifiedBadge verified={Boolean(ride.isVerified)} />
          </div>

          <p className="text-[13px] text-[var(--mut)] truncate">
            {ride.time} · {ride.car} · {ride.via || 'Motorway'}
          </p>

          {/* Visual Seat Availability Dots */}
          <div className="flex items-center justify-between gap-2 pt-0.5">
            <div className="flex items-center gap-1" title={`${availSeats} seats open`}>
              {Array.from({ length: totalSeats }).map((_, idx) => (
                <span
                  key={idx}
                  className={`w-3.5 h-4 rounded-t-[5px] rounded-b-[3px] ${
                    idx < availSeats ? 'bg-[var(--a)]' : 'bg-[var(--seg)]'
                  }`}
                />
              ))}
              <span className="text-xs text-[var(--mut)] ml-1.5">
                {availSeats} {t('seats left', 'seats khali')}
              </span>
            </div>
          </div>

          <div className="flex items-baseline justify-between gap-2 pt-1">
            <div>
              <strong className="font-heading font-extrabold text-[18px] text-[var(--ink)]">
                {formatPrice(ride.pricePerSeat || ride.one)}
              </strong>{' '}
              <span className="text-[12.5px] text-[var(--mut)]">
                {ride.rideType === 'FULL_CAR' ? t('whole car', 'puri gaari') : t('a seat', 'aik seat')}
              </span>
            </div>
            {ride.one && ride.rideType !== 'FULL_CAR' && (
              <span className="text-xs text-[var(--mut)]">
                {t('Full car', 'Puri')}: {formatPrice(ride.one)}
              </span>
            )}
          </div>
        </Link>
      </div>

      <div className="grid grid-cols-2 border-t border-[var(--line)]">
        <button
          type="button"
          onClick={onCall}
          className="min-h-[46px] px-2 flex items-center justify-center gap-1.5 text-[13.5px] font-heading font-bold text-[var(--a)] hover:bg-[var(--mint)] transition cursor-pointer"
        >
          <Phone className="w-4 h-4 shrink-0" />
          <span className="truncate">{phoneRevealed ? ride.phone : t('Call', 'Call')}</span>
        </button>
        <button
          type="button"
          onClick={onWhatsApp}
          className="min-h-[46px] px-2 border-l border-[var(--line)] flex items-center justify-center gap-1.5 text-[13.5px] font-heading font-bold text-[var(--a)] hover:bg-[var(--mint)] transition cursor-pointer"
        >
          <WhatsAppIcon className="w-4 h-4 text-[#25D366] shrink-0" />
          <span>{t('WhatsApp', 'WhatsApp')}</span>
        </button>
      </div>
    </article>
  );
}

export function RidoShuttleCard({
  shuttle,
  href,
  phoneRevealed,
  onCall,
  onWhatsApp,
}: {
  shuttle: any;
  href: string;
  phoneRevealed?: boolean;
  onCall: () => void;
  onWhatsApp: () => void;
}) {
  const router = useRouter();
  const { t } = useUiPreferences();
  const { formatPrice } = useCountry();
  const stops: string[] =
    Array.isArray(shuttle.stops) && shuttle.stops.length >= 2
      ? shuttle.stops.slice(0, 4)
      : [shuttle.from, shuttle.to].filter(Boolean);

  const warmShuttleHandoff = () => {
    primeInstantEntity('shuttle', shuttle.id, shuttle);
    try {
      router.prefetch(href);
    } catch {}
  };

  return (
    <article
      onMouseEnter={warmShuttleHandoff}
      onTouchStart={warmShuttleHandoff}
      className={`rido-card overflow-hidden flex flex-col justify-between transition hover:border-[var(--a)] ${
        shuttle.isTopTrusted ? 'ring-2 ring-[#FFB020]' : shuttle.isFeaturedDb ? 'border-[var(--a)]' : ''
      }`}
    >
      <Link href={href} prefetch={true} onClick={warmShuttleHandoff} className="block p-4 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            {shuttle.isTopTrusted && (
              <span className="px-2 py-0.5 rounded-md bg-[#0F1B2D] text-[#FFB020] text-[10px] font-extrabold">
                👑 #1
              </span>
            )}
            <h3 className="font-heading font-bold text-[16px] text-[var(--ink)] truncate">
              {shuttle.from} → {shuttle.to}
            </h3>
            <BlueVerifiedBadge verified={Boolean(shuttle.isVerified)} />
          </div>
          <span className="px-2.5 py-0.5 rounded-lg bg-[var(--mint)] text-[var(--gd)] text-xs font-bold shrink-0">
            {shuttle.category || 'Commuter'}
          </span>
        </div>

        <p className="text-[13px] text-[var(--mut)] truncate">
          {shuttle.pick} – {shuttle.back} · {shuttle.veh} · {shuttle.city}
        </p>

        {/* Stops Horizontal Line */}
        {stops.length >= 2 && (
          <div className="flex items-start pt-1">
            {stops.map((stop, idx) => (
              <div key={`${stop}-${idx}`} className="flex-1 min-w-0 relative pt-3.5 pr-1">
                <span className="w-2.5 h-2.5 rounded-full bg-[var(--a)] absolute top-0 left-0 z-10" />
                {idx < stops.length - 1 && (
                  <span className="h-[2px] bg-[var(--line)] absolute top-[4px] left-2.5 right-0" />
                )}
                <span className="block text-[11.5px] text-[var(--mut)] truncate">{stop}</span>
              </div>
            ))}
          </div>
        )}

        <div className="flex items-baseline justify-between gap-2 pt-1">
          <div>
            <strong className="font-heading font-extrabold text-[18px] text-[var(--ink)]">
              {formatPrice(shuttle.fareNum || shuttle.mon || 10000)}
            </strong>{' '}
            <span className="text-[12.5px] text-[var(--mut)]">{t('a month', 'mahina')}</span>
          </div>
          <span className="text-xs font-semibold text-[var(--a)]">
            {shuttle.seats || 4} {t('seats open', 'seats khali')}
          </span>
        </div>
      </Link>

      <div className="grid grid-cols-2 border-t border-[var(--line)]">
        <button
          type="button"
          onClick={onCall}
          className="min-h-[46px] px-2 flex items-center justify-center gap-1.5 text-[13.5px] font-heading font-bold text-[var(--a)] hover:bg-[var(--mint)] transition cursor-pointer"
        >
          <Phone className="w-4 h-4 shrink-0" />
          <span className="truncate">{phoneRevealed ? shuttle.phone : t('Call', 'Call')}</span>
        </button>
        <button
          type="button"
          onClick={onWhatsApp}
          className="min-h-[46px] px-2 border-l border-[var(--line)] flex items-center justify-center gap-1.5 text-[13.5px] font-heading font-bold text-[var(--a)] hover:bg-[var(--mint)] transition cursor-pointer"
        >
          <WhatsAppIcon className="w-4 h-4 text-[#25D366] shrink-0" />
          <span>{t('WhatsApp', 'WhatsApp')}</span>
        </button>
      </div>
    </article>
  );
}

export function RidoMoverCard({
  mover,
  href,
  distanceKm = 15,
  helpers = 2,
  phoneRevealed,
  priority = false,
  onCall,
  onWhatsApp,
}: {
  mover: any;
  href: string;
  distanceKm?: number;
  helpers?: number;
  phoneRevealed?: boolean;
  priority?: boolean;
  onCall: () => void;
  onWhatsApp: () => void;
}) {
  const router = useRouter();
  const { t } = useUiPreferences();
  const { formatPrice } = useCountry();
  const base = Number(mover.baseFareNum || mover.baseNum || 4500);
  const perKm = Number(mover.perKmNum || mover.perKm || 120);
  const perHelper = Number(mover.helperNum || 1000);
  const liveEst = base + distanceKm * perKm + helpers * perHelper;
  const hasPhoto = Boolean(mover.image && !mover.image.includes('images.unsplash.com'));

  const warmMoverHandoff = () => {
    primeInstantEntity('mover', mover.id, mover);
    try {
      router.prefetch(href);
    } catch {}
  };

  return (
    <article
      onMouseEnter={warmMoverHandoff}
      onTouchStart={warmMoverHandoff}
      className={`rido-card overflow-hidden flex flex-col justify-between transition hover:border-[var(--a)] ${
        mover.isTopTrusted ? 'ring-2 ring-[#FFB020]' : mover.isFeaturedDb ? 'border-[var(--a)]' : ''
      }`}
    >
      <div>
        <div className="relative h-[142px] rido-vehicle-stage overflow-hidden">
          <Link href={href} prefetch={true} onClick={warmMoverHandoff} className="block w-full h-full">
            {hasPhoto ? (
              <img
                src={mover.image}
                alt={mover.name}
                width={400}
                height={220}
                loading={priority ? 'eager' : 'lazy'}
                decoding="async"
                className="w-full h-full object-cover"
              />
            ) : (
              <img
                src={resolveFallbackVehicleWebp(mover.trucks || 'truck', 'yellow')}
                alt={mover.trucks}
                width={360}
                height={200}
                loading={priority ? 'eager' : 'lazy'}
                decoding="async"
                className="w-[86%] h-[84%] mx-auto mt-3 object-contain"
              />
            )}
          </Link>
          {(mover.isTopTrusted || mover.isFeaturedDb) && (
            <span className="absolute left-3 top-3 px-2.5 py-1 rounded-lg bg-[#FFB020] text-[#1A1A1A] text-[11px] font-heading font-extrabold">
              {mover.isTopTrusted ? '👑 #1 Trusted' : '★ Featured'}
            </span>
          )}
        </div>

        <Link href={href} prefetch={true} onClick={warmMoverHandoff} className="block p-4 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-heading font-bold text-[16px] text-[var(--ink)] truncate">
              {mover.name}
            </h3>
            <BlueVerifiedBadge verified={Boolean(mover.isVerified)} />
          </div>

          <p className="text-[13px] text-[var(--mut)] truncate">
            {mover.trucks} · {mover.city}
          </p>

          <div className="flex items-baseline justify-between gap-2 pt-1">
            <div>
              <strong className="font-heading font-extrabold text-[18px] text-[var(--ink)]">
                {formatPrice(liveEst)}
              </strong>{' '}
              <span className="text-[12px] text-[var(--mut)]">
                ({distanceKm} km, {helpers} {t('helpers', 'mazdoor')})
              </span>
            </div>
          </div>
        </Link>
      </div>

      <div className="grid grid-cols-2 border-t border-[var(--line)]">
        <button
          type="button"
          onClick={onCall}
          className="min-h-[46px] px-2 flex items-center justify-center gap-1.5 text-[13.5px] font-heading font-bold text-[var(--a)] hover:bg-[var(--mint)] transition cursor-pointer"
        >
          <Phone className="w-4 h-4 shrink-0" />
          <span className="truncate">{phoneRevealed ? mover.phone : t('Call', 'Call')}</span>
        </button>
        <button
          type="button"
          onClick={onWhatsApp}
          className="min-h-[46px] px-2 border-l border-[var(--line)] flex items-center justify-center gap-1.5 text-[13.5px] font-heading font-bold text-[var(--a)] hover:bg-[var(--mint)] transition cursor-pointer"
        >
          <WhatsAppIcon className="w-4 h-4 text-[#25D366] shrink-0" />
          <span>{t('WhatsApp', 'WhatsApp')}</span>
        </button>
      </div>
    </article>
  );
}

