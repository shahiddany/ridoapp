'use client';

import React from 'react';

export type FallbackVehicleBody = 'sedan' | 'hatch' | 'suv' | 'van' | 'truck';

const VEHICLE_ASSET_PALETTE: Record<FallbackVehicleBody, string[]> = {
  sedan: ['white', 'navy', 'red', 'grey', 'silver', 'blue', 'black', 'yellow'],
  hatch: ['white', 'red', 'blue', 'silver', 'grey', 'black', 'yellow', 'navy'],
  suv: ['grey', 'white', 'navy', 'silver', 'red', 'black', 'blue', 'yellow'],
  van: ['white', 'silver', 'grey', 'blue', 'navy', 'black', 'yellow', 'red'],
  truck: ['blue', 'yellow', 'white', 'red', 'grey', 'silver', 'navy', 'black'],
};

export function resolveFallbackVehicleWebp(
  categoryOrTitle?: string | null,
  colorHint?: string | null
): string {
  const raw = `${categoryOrTitle || ''}`.toLowerCase();
  let body: FallbackVehicleBody = 'sedan';
  if (raw.includes('truck') || raw.includes('mazda') || raw.includes('shehzore') || raw.includes('mover') || raw.includes('cargo') || raw.includes('container') || raw.includes('loader')) {
    body = 'truck';
  } else if (raw.includes('van') || raw.includes('hiace') || raw.includes('coaster') || raw.includes('apv') || raw.includes('bolan') || raw.includes('shuttle') || raw.includes('commuter')) {
    body = 'van';
  } else if (raw.includes('suv') || raw.includes('4x4') || raw.includes('prado') || raw.includes('fortuner') || raw.includes('sportage') || raw.includes('tucson') || raw.includes('revo') || raw.includes('crossover') || raw.includes('haval') || raw.includes('br-v')) {
    body = 'suv';
  } else if (raw.includes('hatch') || raw.includes('alto') || raw.includes('cultus') || raw.includes('wagon') || raw.includes('swift') || raw.includes('mira') || raw.includes('passo') || raw.includes('picanto') || raw.includes('vitz')) {
    body = 'hatch';
  }

  const hint = `${colorHint || ''}`.toLowerCase();
  let colour = VEHICLE_ASSET_PALETTE[body][0];
  if (hint.includes('red') || hint.includes('maroon')) colour = 'red';
  else if (hint.includes('blue')) colour = 'blue';
  else if (hint.includes('navy')) colour = 'navy';
  else if (hint.includes('yellow') || hint.includes('gold') || hint.includes('orange')) colour = 'yellow';
  else if (hint.includes('black') || hint.includes('dark') || hint.includes('charcoal')) colour = 'black';
  else if (hint.includes('silver')) colour = 'silver';
  else if (hint.includes('grey') || hint.includes('gray')) colour = 'grey';
  else if (hint.includes('white') || hint.includes('pearl')) colour = 'white';

  return `/vehicles/${body}-${colour}.webp`;
}

export function resolveHeroServiceVehicleWebp(
  service: 'RENT_CAR' | 'HIRE_DRIVER' | 'CITY_TO_CITY' | 'PICK_DROP' | 'MOVERS'
): string {
  switch (service) {
    case 'HIRE_DRIVER':
      return '/vehicles/sedan-white.webp';
    case 'CITY_TO_CITY':
      return '/vehicles/suv-grey.webp';
    case 'PICK_DROP':
      return '/vehicles/van-white.webp';
    case 'MOVERS':
      return '/vehicles/truck-yellow.webp';
    case 'RENT_CAR':
    default:
      return '/vehicles/sedan-red.webp';
  }
}

const CITY_SKYLINE_PATHS: Record<string, string> = {
  Karachi:
    'M0 120V96H30V78H52V96H70V60H88V96H108V84H128V96H146V72H158Q158 34 195 26Q232 34 232 72H244V96H262V70H284V96H300V54H318V96H338V82H360V96H390V120Z',
  Lahore:
    'M0 120V100H40V88H48V60L52 50L56 60V88H96Q96 66 114 60Q132 66 132 88H182L188 60L184 56L190 22L195 8L200 22L206 56L202 60L208 88H258Q258 66 276 60Q294 66 294 88H334V60L338 50L342 60V88H350V100H390V120Z',
  Islamabad:
    'M0 120V84Q50 52 110 74L128 66V100H134V24L137 14L140 24V96L195 34L250 96V24L253 14L256 24V100H262V66L280 74Q340 52 390 84V120Z',
  Peshawar:
    'M0 120V70Q70 34 130 62V52H146V44H160V52H176Q176 36 195 32Q214 36 214 52H230V44H244V52H260V62Q320 34 390 70V120Z',
  Rawalpindi:
    'M0 120V70Q70 34 130 62V52H146V44H160V52H176Q176 36 195 32Q214 36 214 52H230V44H244V52H260V62Q320 34 390 70V120Z',
};

export function CitySkylineSilhouette({
  city = 'Karachi',
  className = 'w-full h-full',
  opacity = 0.2,
}: {
  city?: string;
  className?: string;
  opacity?: number;
}) {
  const path = CITY_SKYLINE_PATHS[city] || CITY_SKYLINE_PATHS.Karachi;
  return (
    <svg
      viewBox="0 0 390 120"
      preserveAspectRatio="xMidYMax slice"
      aria-hidden="true"
      className={className}
    >
      <path d={path} fill="#FFFFFF" opacity={opacity} />
    </svg>
  );
}

