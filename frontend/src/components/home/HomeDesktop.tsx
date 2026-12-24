'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import Link from 'next/link';
import '@/styles/home-desktop.css';
import { RidoBrandLogo } from '@/components/RidoBrandLogo';
import { SocialPlatformIcon, PaymentBadgePill } from '@/components/AppFooter';
import { COUNTRIES, SUPPORTED_CURRENCIES } from '@/data/countries';
import { PENDING_PROMO_STORAGE_KEY, PendingPromoPayload } from '@/data/websiteCmsConfig';
import {
  computeInclusiveDays,
  formatIsoDateChip,
  HomeMarketplaceController,
  HomeOpenPanel,
  SERVICE_TO_SHORT,
  SHORT_TO_SERVICE,
  ShortServiceCode,
} from '@/hooks/useHomeMarketplace';
import {
  AREA_POINTS_BY_CITY,
  CITY_MAP_POINTS,
  computeRoutePathAndMidpoint,
  DEFAULT_CITY_AREAS,
  getCityLandmarkPath,
  MORE_PAKISTAN_CITIES,
  PRICE_PIN_POSITIONS,
  PRIMARY_SEVEN_CITIES,
  SERVICE_ICON_PATHS,
  TRUCK_SIZE_SPECS,
} from '@/components/home/shapes';
import {
  formatPhoneForDisplay,
  HomeListingCard,
  PHONE_SVG_PATH,
  VerifiedSealBadge,
  WHATSAPP_SVG_PATH,
} from '@/components/home/parts/HomeListingCard';
import {
  AirportSceneSvg,
  FamilySceneSvg,
  HomeSkeletonCard,
  HomeToast,
  WeddingSceneSvg,
} from '@/components/home/parts/HomeScenesAndStates';
import { DesktopTwoMonthCalendar } from '@/components/home/parts/HomeCalendar';

const SERVICE_STRIP_DEFS: ReadonlyArray<{
  code: ShortServiceCode;
  service: 'RENT_CAR' | 'HIRE_DRIVER' | 'CITY_TO_CITY' | 'PICK_DROP' | 'MOVERS';
  categoryKey: 'carRental' | 'hireDriver' | 'cityToCity' | 'pickAndDrop' | 'homeShifting';
  label: string;
  subLabel: string;
  heroImg: string;
}> = [
  {
    code: 'car',
    service: 'RENT_CAR',
    categoryKey: 'carRental',
    label: 'Rent car',
    subLabel: 'Self drive or driver',
    heroImg: '/vehicles/sedan-red.webp',
  },
  {
    code: 'drv',
    service: 'HIRE_DRIVER',
    categoryKey: 'hireDriver',
    label: 'Driver',
    subLabel: 'For your own car',
    heroImg: '/vehicles/sedan-white.webp',
  },
  {
    code: 'ride',
    service: 'CITY_TO_CITY',
    categoryKey: 'cityToCity',
    label: 'City to city',
    subLabel: 'Seat or whole car',
    heroImg: '/vehicles/suv-grey.webp',
  },
  {
    code: 'van',
    service: 'PICK_DROP',
    categoryKey: 'pickAndDrop',
    label: 'Pick & drop',
    subLabel: 'School and office',
    heroImg: '/vehicles/van-white.webp',
  },
  {
    code: 'mov',
    service: 'MOVERS',
    categoryKey: 'homeShifting',
    label: 'Movers',
    subLabel: 'Truck and helpers',
    heroImg: '/vehicles/truck-yellow.webp',
  },
];

const CAR_STAND_SPECS: ReadonlyArray<{
  key: string;
  label: string;
  img: string;
  img2?: string;
}> = [
  { key: 'ALL', label: 'All cars', img: '/vehicles/suv-white.webp', img2: '/vehicles/sedan-red.webp' },
  { key: 'Sedan', label: 'Sedan', img: '/vehicles/sedan-red.webp' },
  { key: 'SUV & 4×4', label: 'SUV & 4×4', img: '/vehicles/suv-grey.webp' },
  { key: 'Hatchback', label: 'Hatchback', img: '/vehicles/hatch-blue.webp' },
  { key: 'Luxury', label: 'Luxury', img: '/vehicles/sedan-navy.webp' },
  { key: 'Van & HiAce', label: 'Van & HiAce', img: '/vehicles/van-white.webp' },
];

export function HomeDesktop({ home }: { home: HomeMarketplaceController }) {
  const {
    router,
    country,
    currency,
    setCountry,
    setCurrency,
    formatPrice,
    websiteCms,
    isCategoryActive,
    isDark,
    toggleTheme,
    lang,
    toggleLang,
    t,
    activeUser,
    unreadInboxCount,
    notifications,
    unreadNotifCount,
    searchState,
    updateSearch,
    occasion,
    setOccasion,
    openPanel,
    setOpenPanel,
    pickerQuery,
    setPickerQuery,
    pickedPinIdx,
    setPickedPinIdx,
    calendarMonthOffset,
    setCalendarMonthOffset,
    naturalText,
    setNaturalText,
    flashedFields,
    activeCallKey,
    copiedCallKey,
    customRequestDraft,
    setCustomRequestDraft,
    dbRides,
    cityActiveCars,
    activeUnifiedCards,
    estimateTruckPrice,
    isServiceLoading,
    isCurrentServiceError,
    loadFeeds,
    toastMessage,
    showToast,
    lastCompletedTrip,
    handleToggleSaveCard,
    handleCallCard,
    handleWhatsAppCard,
    handleApplyNaturalSearch,
    handleSearchNavigate,
    handlePickOccasion,
    openCustomConciergeModal,
    handleClearSearch,
    partnerPortalInfo,
    handleSignOut,
  } = home;

  const panelWrapRef = useRef<HTMLDivElement | null>(null);
  const headerMenuRef = useRef<HTMLElement | null>(null);
  const garRef = useRef<HTMLDivElement | null>(null);

  const svcShort = SERVICE_TO_SHORT[searchState.service];
  const svcIndex = SERVICE_STRIP_DEFS.findIndex((x) => x.code === svcShort);
  const activeServices = useMemo(() => {
    const enabled = SERVICE_STRIP_DEFS.filter((s) => isCategoryActive(s.categoryKey));
    return enabled.length > 0 ? enabled : SERVICE_STRIP_DEFS;
  }, [isCategoryActive]);

  // Close open mega-panel / header popover on Escape or outside click
  useEffect(() => {
    if (!openPanel) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenPanel('');
    };
    const onMouseDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        panelWrapRef.current?.contains(target) ||
        headerMenuRef.current?.contains(target)
      ) {
        return;
      }
      setOpenPanel('');
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('mousedown', onMouseDown);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('mousedown', onMouseDown);
    };
  }, [openPanel, setOpenPanel]);

  const scrollToId = (id: string) => {
    setTimeout(() => {
      const el = document.getElementById(id);
      if (el) el.scrollIntoView({ block: 'start', behavior: 'smooth' });
    }, 30);
  };

  const cityDisplay =
    !searchState.city || searchState.city === 'ALL'
      ? t('All of Pakistan', 'Poora Pakistan')
      : searchState.city;
  const cityTitleName =
    !searchState.city || searchState.city === 'ALL' ? 'Pakistan' : searchState.city;

  const inclusiveDays = computeInclusiveDays(searchState.pickupDate, searchState.returnDate);

  // Build fields for left card (.fs)
  const fields = useMemo(() => {
    const calIcon = 'M4 6h16v14H4zM4 11h16M8 3v5M16 3v5';
    const pinIcon =
      'M12 21s7-6.500 7-12a7 7 0 0 0-14 0c0 5.500 7 12 7 12zM12 11.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5z';
    const seatIcon = 'M7 4v9h8l2 7M7 13l-1 7M10 9h5';
    const truckIcon =
      'M3 6h11v11H3zM14 10h4l3 3v4h-7zM7 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM17.500 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z';

    if (svcShort === 'car') {
      return [
        {
          key: 'city' as HomeOpenPanel,
          flashKey: 'city',
          label: t('Where', 'Kahan'),
          value: cityDisplay,
          icon: pinIcon,
        },
        {
          key: 'd1' as HomeOpenPanel,
          flashKey: 'pickupDate',
          label: t('Pick-up', 'Kab lena hai'),
          value: searchState.pickupDate
            ? formatIsoDateChip(searchState.pickupDate, t)
            : t('Any dates', 'Koi bhi din'),
          icon: calIcon,
        },
        {
          key: 'd2' as HomeOpenPanel,
          flashKey: 'returnDate',
          label: t('Return', 'Wapsi'),
          value: searchState.returnDate
            ? formatIsoDateChip(searchState.returnDate, t)
            : t('Any dates', 'Koi bhi din'),
          icon: calIcon,
        },
      ];
    }
    if (svcShort === 'drv') {
      return [
        {
          key: 'city' as HomeOpenPanel,
          flashKey: 'city',
          label: t('Where', 'Kahan'),
          value: cityDisplay,
          icon: pinIcon,
        },
        {
          key: 'd1' as HomeOpenPanel,
          flashKey: 'pickupDate',
          label: t('Start', 'Shuru'),
          value: searchState.pickupDate
            ? formatIsoDateChip(searchState.pickupDate, t)
            : t('Any dates', 'Koi bhi din'),
          icon: calIcon,
        },
        {
          key: 'd2' as HomeOpenPanel,
          flashKey: 'returnDate',
          label: t('End', 'Khatam'),
          value: searchState.returnDate
            ? formatIsoDateChip(searchState.returnDate, t)
            : t('Any dates', 'Koi bhi din'),
          icon: calIcon,
        },
      ];
    }
    if (svcShort === 'ride') {
      const bkVal =
        searchState.bookingMode === 'FULL_VEHICLE'
          ? t('Whole car', 'Poori gaari')
          : `${searchState.seats} ${
              searchState.seats === 1 ? t('seat', 'seat') : t('seats', 'seats')
            }`;
      return [
        {
          key: 'from' as HomeOpenPanel,
          flashKey: 'fromCity',
          label: t('From', 'Kahan se'),
          value: searchState.fromCity || t('Any city', 'Koi bhi sheher'),
          icon: pinIcon,
        },
        {
          key: 'to' as HomeOpenPanel,
          flashKey: 'toCity',
          label: t('To', 'Kahan jana hai'),
          value: searchState.toCity || t('Any city', 'Koi bhi sheher'),
          icon: pinIcon,
        },
        {
          key: 'day' as HomeOpenPanel,
          flashKey: 'pickupDate',
          label: t('Day', 'Din'),
          value: searchState.pickupDate
            ? formatIsoDateChip(searchState.pickupDate, t)
            : t('Any day', 'Koi bhi din'),
          icon: calIcon,
        },
        {
          key: 'bk' as HomeOpenPanel,
          flashKey: 'bookingMode',
          label: t('Booking', 'Booking'),
          value: bkVal,
          icon: seatIcon,
        },
      ];
    }
    if (svcShort === 'van') {
      return [
        {
          key: 'city' as HomeOpenPanel,
          flashKey: 'city',
          label: t('City', 'Sheher'),
          value: cityDisplay,
          icon: pinIcon,
        },
        {
          key: 'a' as HomeOpenPanel,
          flashKey: 'pickupArea',
          label: t('Pick up near', 'Ghar ke qareeb'),
          value: searchState.pickupArea || t('Any area', 'Koi bhi ilaqa'),
          icon: pinIcon,
        },
        {
          key: 'b' as HomeOpenPanel,
          flashKey: 'dropArea',
          label: t('Drop near', ' Utarna kahan'),
          value: searchState.dropArea || t('Any area', 'Koi bhi ilaqa'),
          icon: pinIcon,
        },
      ];
    }
    // mov
    const matchedTruck = TRUCK_SIZE_SPECS.find((tr) => tr.key === searchState.truckSize);
    return [
      {
        key: 'city' as HomeOpenPanel,
        flashKey: 'city',
        label: t('City', 'Sheher'),
        value: cityDisplay,
        icon: pinIcon,
      },
      {
        key: 'day' as HomeOpenPanel,
        flashKey: 'pickupDate',
        label: t('Moving day', 'Shifting ka din'),
        value: searchState.pickupDate
          ? formatIsoDateChip(searchState.pickupDate, t)
          : t('Any day', 'Koi bhi din'),
        icon: calIcon,
      },
      {
        key: 'tr' as HomeOpenPanel,
        flashKey: 'truckSize',
        label: t('Truck size', 'Truck ka size'),
        value: matchedTruck
          ? matchedTruck.label.split(' (')[0]
          : t('Any truck', 'Koi bhi truck'),
        icon: truckIcon,
      },
    ];
  }, [svcShort, cityDisplay, searchState, t]);

  // Segments (.sg)
  const segmentGroup = useMemo(() => {
    if (svcShort === 'car') {
      return {
        label: t('Who will drive?', 'Kaun chalayega?'),
        options: [
          {
            label: t('Both', 'Dono'),
            active: searchState.driverMode === 'ALL',
            pick: () => updateSearch({ driverMode: 'ALL' }),
          },
          {
            label: t('I will drive', 'Main khud'),
            active: searchState.driverMode === 'SELF_DRIVE',
            pick: () => updateSearch({ driverMode: 'SELF_DRIVE' }),
          },
          {
            label: t('With a driver', 'Driver ke saath'),
            active: searchState.driverMode === 'WITH_DRIVER',
            pick: () => updateSearch({ driverMode: 'WITH_DRIVER' }),
          },
        ],
      };
    }
    if (svcShort === 'ride') {
      return {
        label: t('How do you want to book?', 'Kaise book karna hai?'),
        options: [
          {
            label: t('By seat', 'Seat'),
            active: searchState.bookingMode === 'SEAT',
            pick: () => updateSearch({ bookingMode: 'SEAT' }),
          },
          {
            label: t('Whole car', 'Poori gaari'),
            active: searchState.bookingMode === 'FULL_VEHICLE',
            pick: () => updateSearch({ bookingMode: 'FULL_VEHICLE' }),
          },
        ],
      };
    }
    if (svcShort === 'van') {
      return {
        label: t('What is it for?', 'Kis kaam ke liye?'),
        options: [
          {
            label: t('Both', 'Dono'),
            active: searchState.shuttlePurpose === 'ALL',
            pick: () => updateSearch({ shuttlePurpose: 'ALL' }),
          },
          {
            label: t('School & College', 'School aur college'),
            active: searchState.shuttlePurpose === 'SCHOOL',
            pick: () => updateSearch({ shuttlePurpose: 'SCHOOL' }),
          },
          {
            label: t('Office', 'Office'),
            active: searchState.shuttlePurpose === 'OFFICE',
            pick: () => updateSearch({ shuttlePurpose: 'OFFICE' }),
          },
        ],
      };
    }
    return null;
  }, [svcShort, searchState.driverMode, searchState.bookingMode, searchState.shuttlePurpose, t, updateSearch]);

  // Selected Map Pin & Detail Card (.dk / .cz)
  const safePinIdx = Math.min(pickedPinIdx, Math.max(0, activeUnifiedCards.length - 1));
  const selectedHeroCard =
    (svcShort === 'car' || svcShort === 'drv') && activeUnifiedCards.length > 0
      ? activeUnifiedCards[safePinIdx]
      : null;

  const selectedHeroRevealed = selectedHeroCard ? activeCallKey === selectedHeroCard.key : false;
  const selectedHeroCopied = selectedHeroCard ? copiedCallKey === selectedHeroCard.key : false;
  const selectedHeroDigits = selectedHeroCard
    ? Array.from(formatPhoneForDisplay(selectedHeroCard.phone))
    : [];

  // Map Route & Nodes for City-to-City & Pick & Drop
  const isRide = svcShort === 'ride';
  const isVan = svcShort === 'van';
  const activeVanAreaPoints =
    AREA_POINTS_BY_CITY[searchState.city] || AREA_POINTS_BY_CITY.Karachi;
  const activePointsMap = isRide ? CITY_MAP_POINTS : activeVanAreaPoints;
  const routeFrom = isRide ? searchState.fromCity : searchState.pickupArea;
  const routeTo = isRide ? searchState.toCity : searchState.dropArea;
  const hasBothRouteEnds = Boolean(routeFrom && routeTo && routeFrom !== routeTo);
  const routeCalc = useMemo(
    () => computeRoutePathAndMidpoint(isRide, routeFrom, routeTo, activePointsMap),
    [isRide, routeFrom, routeTo, activePointsMap]
  );

  const handleTapMapNode = (nodeName: string) => {
    setOpenPanel('');
    if (isRide) {
      if (searchState.fromCity === nodeName) {
        updateSearch({ fromCity: '' });
      } else if (searchState.toCity === nodeName) {
        updateSearch({ toCity: '' });
      } else if (nodeName === 'Murree' && !searchState.fromCity) {
        updateSearch({ toCity: nodeName });
      } else if (!searchState.fromCity) {
        updateSearch({ fromCity: nodeName });
      } else if (!searchState.toCity) {
        updateSearch({ toCity: nodeName });
      } else {
        updateSearch({ fromCity: nodeName, toCity: '' });
      }
    } else if (isVan) {
      if (searchState.pickupArea === nodeName) {
        updateSearch({ pickupArea: '' });
      } else if (searchState.dropArea === nodeName) {
        updateSearch({ dropArea: '' });
      } else if (!searchState.pickupArea) {
        updateSearch({ pickupArea: nodeName });
      } else if (!searchState.dropArea) {
        updateSearch({ dropArea: nodeName });
      } else {
        updateSearch({ pickupArea: nodeName, dropArea: '' });
      }
    }
  };

  // Street background transform
  const cityTransformIdx = Math.max(
    0,
    PRIMARY_SEVEN_CITIES.indexOf(searchState.city as any)
  );
  const mapTransform = isRide
    ? 'scale(.92)'
    : `translate(${[0, 40, -40, 30, -30, 45, -45][cityTransformIdx]}px,${
        [0, -30, 30, 40, -40, 20, -20][cityTransformIdx]
      }px) scale(${svcShort === 'mov' ? 1.06 : 1.02})`;

  // Empty city state on right side
  const noCityInventory =
    !isServiceLoading &&
    !isRide &&
    svcShort !== 'mov' &&
    activeUnifiedCards.length === 0;

  // Right-side Hero Heading & Subtitle
  const lowestActiveCard = useMemo(() => {
    if (!activeUnifiedCards.length) return null;
    return activeUnifiedCards.reduce(
      (min, cur) => (cur.priceNum > 0 && cur.priceNum < min.priceNum ? cur : min),
      activeUnifiedCards[0]
    );
  }, [activeUnifiedCards]);

  const heroRightHeading = useMemo(() => {
    const count = activeUnifiedCards.length;
    if (svcShort === 'car') {
      if (isServiceLoading && count === 0) return `${t('Cars in', 'Gaariyan')} ${cityTitleName}`;
      return count > 0
        ? `${count} ${count === 1 ? t('car', 'gaari') : t('cars', 'gaariyan')} in ${cityTitleName}`
        : `${t('No cars in', 'Koi gaari nahi')} ${cityTitleName}`;
    }
    if (svcShort === 'drv') {
      return count > 0
        ? `${count} ${count === 1 ? t('driver', 'driver') : t('drivers', 'drivers')} in ${cityTitleName}`
        : `${t('No drivers in', 'Koi driver nahi')} ${cityTitleName}`;
    }
    if (svcShort === 'ride') {
      return hasBothRouteEnds
        ? `${routeFrom} to ${routeTo}`
        : t('Tap your route', 'Apna rasta chunein');
    }
    if (svcShort === 'van') {
      if (noCityInventory && !AREA_POINTS_BY_CITY[searchState.city]) {
        return `${t('No vans in', 'Koi van nahi')} ${cityTitleName}`;
      }
      return hasBothRouteEnds
        ? `${routeFrom} to ${routeTo}`
        : t('Tap your areas', 'Apne ilaqay chunein');
    }
    // mov
    const matchedTruck = TRUCK_SIZE_SPECS.find((tr) => tr.key === searchState.truckSize);
    const estPrice = matchedTruck
      ? formatPrice(estimateTruckPrice(matchedTruck.baseRate))
      : lowestActiveCard
      ? lowestActiveCard.priceText
      : formatPrice(estimateTruckPrice(TRUCK_SIZE_SPECS[0].baseRate));
    return `${
      searchState.truckSize === 'ALL' ? t('From', 'Shuru') : t('About', 'Taqreeban')
    } ${estPrice}`;
  }, [
    svcShort,
    activeUnifiedCards.length,
    isServiceLoading,
    cityTitleName,
    hasBothRouteEnds,
    routeFrom,
    routeTo,
    noCityInventory,
    searchState.city,
    searchState.truckSize,
    formatPrice,
    estimateTruckPrice,
    lowestActiveCard,
    t,
  ]);

  const heroRightSubtitle = useMemo(() => {
    if (noCityInventory) {
      return t(
        'Choose another city here or on the card.',
        'Yahan ya card par doosra sheher chunein.'
      );
    }
    if (svcShort === 'car') {
      return t(
        'Tap a car on the map, or fill the card.',
        'Naqshay par gaari dabayein, ya card bharein.'
      );
    }
    if (svcShort === 'drv') {
      return t(
        'Tap a driver on the map, or fill the card.',
        'Naqshay par driver dabayein, ya card bharein.'
      );
    }
    if (svcShort === 'ride') {
      if (hasBothRouteEnds && routeCalc.pts.length === 0) {
        return t(
          'This route is not on the map. See the rides below.',
          'Ye rasta naqshay par nahi. Neeche rides dekhein.'
        );
      }
      if (hasBothRouteEnds) {
        return t('Tap a city again to change it.', 'Badalne ke liye sheher dobara dabayein.');
      }
      if (routeFrom) {
        return t('Now tap the city you are going to.', 'Ab jahan jana hai woh sheher dabayein.');
      }
      if (routeTo) {
        return t('Now tap the city you start from.', 'Ab jahan se nikalna hai woh sheher dabayein.');
      }
      return t(
        'First the city you start from, then where you go.',
        'Pehle jahan se nikalna hai, phir jahan jana hai.'
      );
    }
    if (svcShort === 'van') {
      const wk =
        searchState.shuttlePurpose === 'OFFICE'
          ? 'office'
          : searchState.shuttlePurpose === 'SCHOOL'
          ? 'school'
          : 'school or office';
      if (hasBothRouteEnds) {
        return t('Same van every day. One monthly price.', 'Roz wohi van. Mahinay ka aik kiraya.');
      }
      if (routeFrom) return `Now tap your ${wk} area.`;
      if (routeTo) return t('Now tap your home area.', 'Ab apne ghar ka ilaqa dabayein.');
      return `First your home area, then your ${wk}.`;
    }
    // mov
    const matchedTruck = TRUCK_SIZE_SPECS.find((tr) => tr.key === searchState.truckSize);
    const helpTxt =
      searchState.helpers === 0
        ? t('no helpers', 'koi mazdoor nahi')
        : `${searchState.helpers} ${
            searchState.helpers === 1 ? t('helper', 'mazdoor') : t('helpers', 'mazdoor')
          }`;
    return `Your move from ${cityTitleName}: ${searchState.distanceKm} km, ${helpTxt}${
      matchedTruck
        ? `, ${matchedTruck.label.split(' (')[0]}.`
        : `. ${t('Now pick a truck.', 'Ab truck chunein.')}`
    }`;
  }, [
    noCityInventory,
    svcShort,
    hasBothRouteEnds,
    routeCalc.pts.length,
    routeFrom,
    routeTo,
    searchState.shuttlePurpose,
    searchState.truckSize,
    searchState.helpers,
    searchState.distanceKm,
    cityTitleName,
    t,
  ]);

  // Main button label (.go)
  const mainActionLabel = useMemo(() => {
    const n = activeUnifiedCards.length;
    if (!n) return t('Search', 'Dhoondein');
    const wordMap: Record<ShortServiceCode, [string, string]> = {
      car: ['car', 'cars'],
      drv: ['driver', 'drivers'],
      ride: ['ride', 'rides'],
      van: ['van', 'vans'],
      mov: ['truck', 'trucks'],
    };
    const [sing, plur] = wordMap[svcShort];
    return `Show ${n} ${n === 1 ? sing : plur}`;
  }, [activeUnifiedCards.length, svcShort, t]);

  const naturalPlaceholder: Record<ShortServiceCode, string> = {
    car: t(
      'Or type: i need car in karachi from tomorrow for 2 days',
      'Ya likhein: kal se Karachi mein 2 din ke liye gaari chahiye'
    ),
    drv: t(
      'Or type: driver in Lahore from tomorrow for 3 days',
      'Ya likhein: Lahore mein kal se 3 din ke liye driver'
    ),
    ride: t(
      'Or type: Karachi to Hyderabad tomorrow 2 people',
      'Ya likhein: kal Karachi se Hyderabad 2 log'
    ),
    van: t(
      'Or type: Malir to Clifton school van',
      'Ya likhein: Malir se Clifton school van'
    ),
    mov: t(
      'Or type: shifting Shehzore in Karachi 20 km 2 helpers',
      'Ya likhein: Karachi mein Shehzore 20 km 2 mazdoor'
    ),
  };

  // Mega-Panel (.mg) models
  const isFieldPanel = ['city', 'from', 'to', 'd1', 'd2', 'day', 'bk', 'a', 'b', 'tr'].includes(
    openPanel
  );
  const isCalendarPanel = openPanel === 'd1' || openPanel === 'd2' || openPanel === 'day';
  const isRangeCalendar = openPanel === 'd1' || openPanel === 'd2';
  const isCityPanel = openPanel === 'city' || openPanel === 'from' || openPanel === 'to';

  const megaPanelTitle = useMemo(() => {
    switch (openPanel) {
      case 'city':
        return svcShort === 'van' || svcShort === 'mov'
          ? t('Which city?', 'Kaun sa sheher?')
          : t('Where do you need it?', 'Kahan chahiye?');
      case 'from':
        return t('Where do you start?', 'Kahan se nikalna hai?');
      case 'to':
        return t('Where are you going?', 'Kahan jana hai?');
      case 'd1':
      case 'd2':
        return svcShort === 'drv'
          ? t('Which days?', 'Kaun se din?')
          : t('When do you need it?', 'Kab chahiye?');
      case 'day':
        return t('Which day?', 'Kaun sa din?');
      case 'bk':
        return t('One seat or the whole car?', 'Aik seat ya poori gaari?');
      case 'a':
        return t('Where should the van pick you up?', 'Van aap ko kahan se le?');
      case 'b':
        return t('Where should it drop you?', 'Kahan utaray?');
      case 'tr':
        return t('How big is your load?', 'Saman kitna hai?');
      default:
        return '';
    }
  }, [openPanel, svcShort, t]);

  const cityOptionsAll = useMemo(() => {
    const firstLabel =
      openPanel === 'from' || openPanel === 'to'
        ? t('Any city', 'Koi bhi sheher')
        : t('All of Pakistan', 'Poora Pakistan');
    const base = [firstLabel, ...PRIMARY_SEVEN_CITIES, ...MORE_PAKISTAN_CITIES];
    const q = pickerQuery.trim().toLowerCase();
    return base.filter((c) => !q || c.toLowerCase().includes(q));
  }, [openPanel, pickerQuery, t]);

  const areaOptionsList = useMemo(() => {
    const fromDb = new Set<string>();
    const defaults = DEFAULT_CITY_AREAS[searchState.city] || DEFAULT_CITY_AREAS.Karachi;
    defaults.forEach((a) => fromDb.add(a));
    home.dbShuttles.forEach((s) => {
      if (
        searchState.city === 'ALL' ||
        s.city.toLowerCase() === searchState.city.toLowerCase()
      ) {
        if (s.from) fromDb.add(s.from);
        if (s.to) fromDb.add(s.to);
      }
    });
    const base = [t('Any area', 'Koi bhi ilaqa'), ...Array.from(fromDb)];
    const q = pickerQuery.trim().toLowerCase();
    return base.filter((a) => !q || a.toLowerCase().includes(q));
  }, [searchState.city, home.dbShuttles, pickerQuery, t]);

  const handlePickCityOption = (picked: string) => {
    const isAny =
      picked === t('All of Pakistan', 'Poora Pakistan') ||
      picked === 'All of Pakistan' ||
      picked === t('Any city', 'Koi bhi sheher') ||
      picked === 'Any city';
    if (openPanel === 'from') {
      updateSearch({ fromCity: isAny ? '' : picked });
    } else if (openPanel === 'to') {
      updateSearch({ toCity: isAny ? '' : picked });
    } else {
      updateSearch({ city: isAny ? 'ALL' : picked });
    }
    setOpenPanel('');
    setPickerQuery('');
  };

  const handlePickCalendarIso = (iso: string) => {
    if (!isRangeCalendar) {
      updateSearch({ pickupDate: iso, returnDate: '' });
      setOpenPanel('');
      return;
    }
    if (!searchState.pickupDate || searchState.returnDate || iso < searchState.pickupDate) {
      updateSearch({ pickupDate: iso, returnDate: '' });
    } else {
      updateSearch({ returnDate: iso });
    }
  };

  // Popular Cities / Popular Routes strip (.pc)
  const popularStripItems = useMemo(() => {
    if (svcShort === 'ride') {
      const routes: Array<[string, string, string]> = [
        [t('All routes', 'Sab rastay'), '', ''],
        ['Karachi to Hyderabad', 'Karachi', 'Hyderabad'],
        ['Lahore to Islamabad', 'Lahore', 'Islamabad'],
        ['Islamabad to Murree', 'Islamabad', 'Murree'],
        ['Islamabad to Peshawar', 'Islamabad', 'Peshawar'],
        ['Lahore to Faisalabad', 'Lahore', 'Faisalabad'],
      ];
      return routes.map(([label, a, b]) => ({
        label,
        active: searchState.fromCity === a && searchState.toCity === b,
        pick: () => updateSearch({ fromCity: a, toCity: b }),
      }));
    }
    if (svcShort === 'van') {
      const areas: Array<[string, string, string]> = [
        [t('All areas', 'Sab ilaqay'), '', ''],
        ['Malir to Clifton', 'Malir', 'Clifton'],
        ['Gulshan to Saddar', 'Gulshan', 'Saddar'],
        ['Johar to DHA', 'Johar', 'DHA'],
      ];
      return areas.map(([label, a, b]) => ({
        label,
        active: searchState.pickupArea === a && searchState.dropArea === b,
        pick: () => updateSearch({ pickupArea: a, dropArea: b }),
      }));
    }
    return [t('All of Pakistan', 'Poora Pakistan'), ...PRIMARY_SEVEN_CITIES].map((ct, idx) => {
      const val = idx === 0 ? 'ALL' : ct;
      return {
        label: ct,
        active: searchState.city === val,
        pick: () => updateSearch({ city: val }),
      };
    });
  }, [
    svcShort,
    searchState.fromCity,
    searchState.toCity,
    searchState.pickupArea,
    searchState.dropArea,
    searchState.city,
    t,
    updateSearch,
  ]);

  // Listing Section Heading & Cards (up to 8 cards, or 7 when .mo sits in cell 8)
  const listTitle = useMemo(() => {
    if (svcShort === 'car') {
      if (occasion === 'wed') return t('Cars for a wedding', 'Shadi ki gaariyan');
      if (occasion === 'air') return t('Cars for airport pickup', 'Airport ki gaariyan');
      if (occasion === 'fam') return t('Big cars for a family trip', 'Family safar ki bari gaariyan');
      return `${t('Cars in', 'Gaariyan')} ${cityTitleName}`;
    }
    if (svcShort === 'drv') return `${t('Drivers in', 'Drivers')} ${cityTitleName}`;
    if (svcShort === 'ride') return t('City to city rides', 'Sheher se sheher rides');
    if (svcShort === 'van') return t('School and office vans', 'School aur office vans');
    return t('Trucks for home, office or shop', 'Ghar, office ya dukan ke trucks');
  }, [svcShort, occasion, cityTitleName, t]);

  const listSubtitle = useMemo(() => {
    if (svcShort === 'car' && occasion) {
      return `In ${cityTitleName}${
        searchState.driverMode === 'WITH_DRIVER' ? ', with a driver' : ''
      }. ${t('Call the owner to book.', 'Book karne ke liye owner ko call karein.')}`;
    }
    const map: Record<ShortServiceCode, string> = {
      car: t('Call or WhatsApp the owner to book.', 'Book karne ke liye owner ko call ya WhatsApp karein.'),
      drv: t('Drivers who will drive your own car.', 'Drivers jo aap ki apni gaari chalayenge.'),
      ride: t('Buy one seat or book the whole car.', 'Aik seat lein ya poori gaari book karein.'),
      van: t('Same van, same time, every day. Pay monthly.', 'Roz wohi van, wohi waqt. Mahana kiraya.'),
      mov: t('You see the full price before you call.', 'Call se pehle poora kiraya dekhein.'),
    };
    return map[svcShort];
  }, [svcShort, occasion, cityTitleName, searchState.driverMode, t]);

  const displayedGridCards = useMemo(() => {
    if (activeUnifiedCards.length <= 7) return activeUnifiedCards;
    // Keep 7 cards if mod 4 === 0 would hide .mo? Reference shows 8 cards when mod 4 === 0 (.mo.n0 is hidden) or 7 cards + .mo.n3
    return activeUnifiedCards.slice(0, 8);
  }, [activeUnifiedCards]);

  const moClassName = `mo n${displayedGridCards.length % 4}${
    displayedGridCards.length % 2 ? ' od' : ''
  }`;

  // 3 Mover Truck Estimator Cards (window of 3 from TRUCK_SIZE_SPECS)
  const moverWindowTrucks = useMemo(() => {
    const idx = TRUCK_SIZE_SPECS.findIndex((x) => x.key === searchState.truckSize);
    const startIdx = idx === 0 ? 0 : idx === 4 ? 2 : 1;
    return TRUCK_SIZE_SPECS.slice(startIdx, startIdx + 3);
  }, [searchState.truckSize]);

  // Departure board rides (next 4 active intercity trips)
  const departureBoardRides = useMemo(() => {
    return dbRides.slice(0, 4);
  }, [dbRides]);

  // Announcement bar (.ann) above footer when enabled in CMS
  const annBar = websiteCms.announcementBar;
  const handleCopyAnnouncementCoupon = () => {
    const clean = (annBar.couponCode || '').trim().toUpperCase();
    if (!clean) return;
    try {
      navigator.clipboard?.writeText(clean).catch(() => {});
      const payload: PendingPromoPayload = {
        code: clean,
        copiedAt: Date.now(),
        source: 'announcement_bar',
      };
      localStorage.setItem(PENDING_PROMO_STORAGE_KEY, JSON.stringify(payload));
      window.dispatchEvent(new CustomEvent('gorido_pending_promo_copied', { detail: payload }));
      showToast(`${clean} ${t('Copied', 'Copy ho gaya')}`);
    } catch {}
  };

  const visibleSocials = useMemo(
    () => (websiteCms.footer.socialLinks || []).filter((s) => s.visible && s.url),
    [websiteCms.footer.socialLinks]
  );
  const visiblePayments = useMemo(
    () => (websiteCms.footer.paymentMethods || []).filter((p) => p.visible),
    [websiteCms.footer.paymentMethods]
  );

  const userInitials = activeUser?.name
    ? activeUser.name
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((w) => w[0]?.toUpperCase() || '')
        .join('')
    : '';

  return (
    <div className="gr-d">
      <div className="top">
        <div className="sm">
          <svg
            className="str"
            style={{ transform: mapTransform }}
            viewBox="0 0 1440 760"
            preserveAspectRatio="xMidYMid slice"
            aria-hidden="true"
          >
            <path
              className="s3"
              d="M1080 -20C1040 180 1180 300 1120 470S1240 700 1200 790"
            />
            <path
              className="s1"
              d="M-20 250L560 90 960 -20M-20 520L420 400 1460 60M200 -20L420 400 520 780M760 -20L880 250 1010 780M-20 720L640 660 1460 330M1260 -20L1330 260 1460 520"
            />
            <path
              className="s2"
              d="M60 -20L300 780M620 -20L780 780M1000 -20L1180 780M-20 130L1460 -160M-20 620L1460 230M300 780L1460 480M560 780L1460 660M900 -20L640 780"
            />
          </svg>
        </div>

      {/* HEADER */}
        <header className="w hd" ref={headerMenuRef}>
          <button
            type="button"
            className="m"
            aria-label="Menu"
            onClick={() => setOpenPanel(openPanel === 'menu' ? '' : 'menu')}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M4 7h16M4 12h16M4 17h16" />
            </svg>
          </button>

          <span
            className="lg"
            role="link"
            tabIndex={0}
            aria-label="GoRido"
            style={{ cursor: 'pointer' }}
            onClick={() => router.push('/')}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') router.push('/');
            }}
          >
            <RidoBrandLogo variant="desktop" imgClassName="lgs" />
          </span>

          {(websiteCms.header.desktopNavItems || []).some((n) => n.visible)
            ? websiteCms.header.desktopNavItems
                .filter((n) => n.visible)
                .map((nav) => {
                  const isBook = nav.systemKey === 'book' || nav.href === '/';
                  const isTrips = nav.systemKey === 'trips';
                  const isInbox = nav.systemKey === 'inbox';
                  const resolvedHref = isBook
                    ? '/'
                    : isTrips
                    ? activeUser
                      ? '/customer?tab=trips'
                      : '/login?returnUrl=%2Fcustomer'
                    : isInbox
                    ? activeUser
                      ? '/inbox'
                      : '/login?returnUrl=%2Finbox'
                    : nav.requiresAuth && !activeUser
                    ? `/login?returnUrl=${encodeURIComponent(nav.href)}`
                    : nav.href;
                  return (
                    <Link
                      key={nav.id}
                      className={isBook ? 'd on' : 'd'}
                      href={resolvedHref}
                      target={nav.openInNewTab ? '_blank' : undefined}
                      rel={nav.openInNewTab ? 'noopener noreferrer' : undefined}
                    >
                      {t(nav.labelEn, nav.labelUr)}
                      {isInbox && unreadInboxCount > 0 ? ` (${unreadInboxCount})` : ''}
                    </Link>
                  );
                })
            : (
              <>
                <Link className="d on" href="/">
                  {t('Book', 'Book')}
                </Link>
                <Link className="d" href={activeUser ? '/customer?tab=trips' : '/login?returnUrl=%2Fcustomer'}>
                  {t('Trips', 'Rides')}
                </Link>
                <Link className="d" href="/saved">
                  {t('Saved', 'Pasand')}
                </Link>
                <Link className="d" href={activeUser ? '/inbox' : '/login?returnUrl=%2Finbox'}>
                  {t('Inbox', 'Inbox')}
                  {unreadInboxCount > 0 ? ` (${unreadInboxCount})` : ''}
                </Link>
              </>
            )}

          <button
            type="button"
            className="d"
            style={{ marginLeft: 'auto' }}
            onClick={() => setOpenPanel(openPanel === 'country' ? '' : 'country')}
          >
            {country?.code || 'PK'}
          </button>
          <button
            type="button"
            className="d"
            onClick={() => setOpenPanel(openPanel === 'currency' ? '' : 'currency')}
          >
            {currency.symbol} {currency.code}
          </button>
          <button type="button" onClick={toggleLang}>
            {lang === 'ur' ? 'English' : 'Urdu'}
          </button>
          <button
            type="button"
            aria-label={isDark ? t('Light mode') : t('Dark mode')}
            onClick={toggleTheme}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path
                d={
                  isDark
                    ? 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2'
                    : 'M20 14.500A8.500 8.500 0 0 1 9.500 4 8.500 8.500 0 1 0 20 14.500z'
                }
              />
            </svg>
          </button>
          <button
            type="button"
            aria-label={t('Notifications')}
            onClick={() => setOpenPanel(openPanel === 'notif' ? '' : 'notif')}
            style={{ position: 'relative' }}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4" />
            </svg>
            {unreadNotifCount > 0 && (
              <span
                style={{
                  position: 'absolute',
                  top: 8,
                  right: 10,
                  width: 8,
                  height: 8,
                  borderRadius: '50%',
                  background: '#FFB020',
                }}
              />
            )}
          </button>
          <button
            type="button"
            className="d er"
            onClick={() => router.push(partnerPortalInfo.portalHref)}
          >
            {partnerPortalInfo.headerLabel}
          </button>
          {activeUser ? (
            <button
              type="button"
              className="si d"
              onClick={() => setOpenPanel(openPanel === 'account' ? '' : 'account')}
            >
              {userInitials || t('Account')}
            </button>
          ) : (
            <button
              type="button"
              className="si d"
              onClick={() => router.push('/login')}
            >
              {t('Sign in', 'Sign in')}
            </button>
          )}
          <button
            type="button"
            className="m"
            aria-label="Account"
            onClick={() =>
              activeUser
                ? setOpenPanel(openPanel === 'account' ? '' : 'account')
                : router.push('/login')
            }
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="12" cy="8" r="4" />
              <path d="M4 21c1-5 4-7 8-7s7 2 8 7" />
            </svg>
          </button>

          {/* Header Popover Menus (Country, Currency, Notifications, Account, Tablet Drawer) */}
          {(openPanel === 'country' ||
            openPanel === 'currency' ||
            openPanel === 'notif' ||
            openPanel === 'account' ||
            openPanel === 'menu') && (
            <div
              style={{
                position: 'absolute',
                right: openPanel === 'menu' ? 'auto' : 32,
                left: openPanel === 'menu' ? 14 : 'auto',
                top: 66,
                minWidth: 240,
                maxWidth: 320,
                background: isDark ? '#131C30' : '#FFFFFF',
                color: isDark ? '#EEF2F8' : '#0F1B2D',
                borderRadius: 20,
                padding: 10,
                boxShadow: '0 24px 48px -16px rgba(6,12,25,.45)',
                border: isDark ? '1px solid #26324B' : '1px solid #E1E6EA',
                zIndex: 50,
              }}
            >
              {openPanel === 'country' &&
                COUNTRIES.map((c) => (
                  <button
                    key={c.code}
                    type="button"
                    onClick={() => {
                      setCountry(c);
                      setOpenPanel('');
                    }}
                    style={{
                      width: '100%',
                      padding: '0 12px',
                      height: 40,
                      borderRadius: 12,
                      fontWeight: country?.code === c.code ? 700 : 500,
                      background:
                        country?.code === c.code
                          ? isDark
                            ? '#35518A'
                            : '#FFF1D6'
                          : 'transparent',
                    }}
                  >
                    {c.code} — {c.name}
                  </button>
                ))}

              {openPanel === 'currency' &&
                SUPPORTED_CURRENCIES.map((cur) => (
                  <button
                    key={cur.code}
                    type="button"
                    onClick={() => {
                      setCurrency(cur);
                      setOpenPanel('');
                    }}
                    style={{
                      width: '100%',
                      padding: '0 12px',
                      height: 40,
                      borderRadius: 12,
                      fontWeight: currency.code === cur.code ? 700 : 500,
                      background:
                        currency.code === cur.code
                          ? isDark
                            ? '#35518A'
                            : '#FFF1D6'
                          : 'transparent',
                    }}
                  >
                    {cur.symbol} {cur.code}
                  </button>
                ))}

              {openPanel === 'notif' && (
                <div>
                  <div style={{ padding: '6px 10px', fontWeight: 700, fontSize: 14 }}>
                    {t('Notifications')}
                  </div>
                  {!activeUser ? (
                    <div style={{ padding: '8px 10px', fontSize: 13, opacity: 0.8 }}>
                      {t('Sign in to see your booking & message updates.')}
                    </div>
                  ) : notifications.length === 0 ? (
                    <div style={{ padding: '8px 10px', fontSize: 13, opacity: 0.8 }}>
                      {t('No new notifications.')}
                    </div>
                  ) : (
                    notifications.slice(0, 5).map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => {
                          setOpenPanel('');
                          if (n.link_url) router.push(n.link_url);
                        }}
                        style={{
                          width: '100%',
                          display: 'block',
                          padding: '8px 10px',
                          height: 'auto',
                          borderRadius: 12,
                          fontSize: 13,
                        }}
                      >
                        <strong style={{ display: 'block' }}>{n.title}</strong>
                        <span style={{ opacity: 0.8 }}>{n.message}</span>
                      </button>
                    ))
                  )}
                </div>
              )}

              {openPanel === 'account' && activeUser && (
                <div>
                  <div style={{ padding: '6px 12px 10px', borderBottom: '1px solid rgba(150,160,180,.2)' }}>
                    <strong style={{ display: 'block', fontSize: 15 }}>{activeUser.name}</strong>
                    <span style={{ fontSize: 12, opacity: 0.75 }}>{activeUser.phone || activeUser.email}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setOpenPanel('');
                      router.push(partnerPortalInfo.dashboardHref);
                    }}
                    style={{ width: '100%', height: 40, padding: '0 12px', borderRadius: 12, marginTop: 4 }}
                  >
                    {t('My Dashboard', 'Mera Dashboard')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setOpenPanel('');
                      router.push('/saved');
                    }}
                    style={{ width: '100%', height: 40, padding: '0 12px', borderRadius: 12 }}
                  >
                    {t('Saved', 'Pasand')}
                  </button>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    style={{ width: '100%', height: 40, padding: '0 12px', borderRadius: 12, color: '#C22F45' }}
                  >
                    {t('Sign out', 'Sign out')}
                  </button>
                </div>
              )}

              {openPanel === 'menu' && (
                <div>
                  <button
                    type="button"
                    onClick={() => {
                      setOpenPanel('');
                      router.push(partnerPortalInfo.portalHref);
                    }}
                    style={{ width: '100%', height: 42, padding: '0 12px', borderRadius: 12 }}
                  >
                    {partnerPortalInfo.headerLabel}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setOpenPanel('');
                      router.push('/help');
                    }}
                    style={{ width: '100%', height: 42, padding: '0 12px', borderRadius: 12 }}
                  >
                    {t('Help centre', 'Help centre')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setOpenPanel('');
                      router.push('/subscription');
                    }}
                    style={{ width: '100%', height: 42, padding: '0 12px', borderRadius: 12 }}
                  >
                    {t('Plans and prices', 'Plans aur qeemat')}
                  </button>
                </div>
              )}
            </div>
          )}
        </header>

        {/* SERVICE STRIP (.wst > .wtb) */}
        <div className="w wst">
          <div className="wtb">
            <div className="wlb">
              <b>{t('What do you need?', 'Aap ko kya chahiye?')}</b>
              <small>{t('Everything below changes', 'Neeche sab isi se badalta hai')}</small>
            </div>
            <div
              className="vh"
              role="group"
              aria-label={t('What do you need?', 'Aap ko kya chahiye?')}
              style={
                activeServices.length !== 5
                  ? { gridTemplateColumns: `repeat(${activeServices.length}, minmax(0, 1fr))` }
                  : undefined
              }
            >
              {activeServices.map((svc) => {
                const isOn = searchState.service === svc.service;
                return (
                  <button
                    key={svc.code}
                    type="button"
                    className={isOn ? 'vb on' : 'vb'}
                    aria-pressed={isOn}
                    onClick={() => {
                      setOccasion('');
                      updateSearch({ service: svc.service });
                    }}
                  >
                    <i className="wi">
                      <svg viewBox="0 0 24 24" aria-hidden="true">
                        <path d={SERVICE_ICON_PATHS[svc.service]} />
                      </svg>
                    </i>
                    <div className="wx">
                      <b>{t(svc.label)}</b>
                      <small>{t(svc.subLabel)}</small>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* HERO WORKSPACE (.gx#book) */}
        <div className="w gx" id="book">
          {/* LEFT SEARCH CARD (.pn) */}
          <div className="pn" ref={panelWrapRef}>
            <div className={`fm sw${Math.max(0, svcIndex)}`}>
              <div className={`fs k${fields.length}`}>
                {fields.map((f) => {
                  const expanded = openPanel === f.key;
                  const hit = Boolean(flashedFields[f.flashKey]);
                  return (
                    <button
                      key={f.key}
                      type="button"
                      className={`f${hit ? ' hit' : ''}`}
                      aria-expanded={expanded}
                      onClick={() => {
                        setPickerQuery('');
                        setOpenPanel(expanded ? '' : f.key);
                      }}
                    >
                      <svg viewBox="0 0 24 24" aria-hidden="true">
                        <path d={f.icon} />
                      </svg>
                      <div className="fv">
                        <small>{f.label}</small>
                        <b>{f.value}</b>
                      </div>
                      <svg viewBox="0 0 24 24" aria-hidden="true">
                        <path d="M7 10l5 5 5-5" />
                      </svg>
                    </button>
                  );
                })}

                {svcShort === 'ride' && (
                  <button
                    type="button"
                    className="swp"
                    aria-label={t('Swap cities')}
                    onClick={() =>
                      updateSearch({
                        fromCity: searchState.toCity,
                        toCity: searchState.fromCity,
                      })
                    }
                  >
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M5 8h13l-3-3M19 16H6l3 3" />
                    </svg>
                  </button>
                )}
              </div>

              <div className="duo">
                {segmentGroup && (
                  <div className="qs">
                    <span className="sl">{segmentGroup.label}</span>
                    <div className="sg">
                      {segmentGroup.options.map((opt) => (
                        <button
                          key={opt.label}
                          type="button"
                          className={opt.active ? 'on' : ''}
                          aria-pressed={opt.active}
                          onClick={opt.pick}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {svcShort === 'mov' && (
                  <div className="qs">
                    <div className="sl">{t('How far is the new place?', 'Nayi jagah kitni door hai?')}</div>
                    <div className="sg">
                      {[
                        { label: t('Nearby', 'Qareeb'), km: 5, lo: 0, hi: 10 },
                        { label: t('Across the city', 'Sheher ke us paar'), km: 25, lo: 11, hi: 60 },
                        { label: t('Another city', 'Doosra sheher'), km: 150, lo: 61, hi: 999 },
                      ].map((preset) => {
                        const isOn =
                          searchState.distanceKm >= preset.lo &&
                          searchState.distanceKm <= preset.hi;
                        return (
                          <button
                            key={preset.label}
                            type="button"
                            className={isOn ? 'on' : ''}
                            aria-pressed={isOn}
                            onClick={() => updateSearch({ distanceKm: preset.km })}
                          >
                            {preset.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div
                  className={`cnb n${
                    svcShort === 'mov'
                      ? 2
                      : svcShort === 'ride' && searchState.bookingMode !== 'FULL_VEHICLE'
                      ? 1
                      : 0
                  }`}
                >
                  {svcShort === 'ride' && searchState.bookingMode !== 'FULL_VEHICLE' && (
                    <div className="ct">
                      <div className="fv">
                        <small>{t('People', 'Log')}</small>
                        <b>{searchState.seats}</b>
                      </div>
                      <button
                        type="button"
                        aria-label={t('Less')}
                        onClick={() =>
                          updateSearch({ seats: Math.max(1, searchState.seats - 1) })
                        }
                      >
                        <svg viewBox="0 0 24 24" aria-hidden="true">
                          <path d="M6 12h12" />
                        </svg>
                      </button>
                      <button
                        type="button"
                        aria-label={t('More')}
                        onClick={() =>
                          updateSearch({ seats: Math.min(14, searchState.seats + 1) })
                        }
                      >
                        <svg viewBox="0 0 24 24" aria-hidden="true">
                          <path d="M6 12h12M12 6v12" />
                        </svg>
                      </button>
                    </div>
                  )}

                  {svcShort === 'mov' && (
                    <>
                    <div className="ct">
                      <div className="fv">
                        <small>{t('Distance', 'Faasla')}</small>
                        <b>{searchState.distanceKm} km</b>
                      </div>
                      <button
                        type="button"
                        aria-label={t('Less')}
                        onClick={() =>
                          updateSearch({
                            distanceKm: Math.max(5, searchState.distanceKm - 5),
                          })
                        }
                      >
                        <svg viewBox="0 0 24 24" aria-hidden="true">
                          <path d="M6 12h12" />
                        </svg>
                      </button>
                      <button
                        type="button"
                        aria-label={t('More')}
                        onClick={() =>
                          updateSearch({
                            distanceKm: Math.min(300, searchState.distanceKm + 5),
                          })
                        }
                      >
                        <svg viewBox="0 0 24 24" aria-hidden="true">
                          <path d="M6 12h12M12 6v12" />
                        </svg>
                      </button>
                    </div>

                    <div className="ct">
                      <div className="fv">
                        <small>{t('Helpers', 'Mazdoor')}</small>
                        <b>{searchState.helpers}</b>
                      </div>
                      <button
                        type="button"
                        aria-label={t('Less')}
                        onClick={() =>
                          updateSearch({
                            helpers: Math.max(0, searchState.helpers - 1),
                          })
                        }
                      >
                        <svg viewBox="0 0 24 24" aria-hidden="true">
                          <path d="M6 12h12" />
                        </svg>
                      </button>
                      <button
                        type="button"
                        aria-label={t('More')}
                        onClick={() =>
                          updateSearch({
                            helpers: Math.min(10, searchState.helpers + 1),
                          })
                        }
                      >
                        <svg viewBox="0 0 24 24" aria-hidden="true">
                          <path d="M6 12h12M12 6v12" />
                        </svg>
                      </button>
                    </div>
                    </>
                  )}
                </div>
              </div>

              {selectedHeroCard && (
                <div className="cz">
                  {svcShort === 'car' || selectedHeroCard.image ? (
                    <img src={selectedHeroCard.image} alt="" />
                  ) : (
                    <em>{selectedHeroCard.initials}</em>
                  )}
                  <div className="fv">
                    <small>
                      {svcShort === 'car'
                        ? t('Selected car', 'Chuni hui gaari')
                        : t('Selected driver', 'Chuna hua driver')}
                    </small>
                    <b>{selectedHeroCard.title}</b>
                  </div>
                  <strong>{selectedHeroCard.priceText}</strong>
                </div>
              )}

              <div className="gr">
                <button
                  type="button"
                  className="go"
                  onClick={() => {
                    setOpenPanel('');
                    scrollToId('list');
                  }}
                >
                  {mainActionLabel}
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M5 12h14M13 6l6 6-6 6" />
                  </svg>
                </button>
                <button type="button" className="clr" onClick={handleClearSearch}>
                  {t('Clear', 'Saaf')}
                </button>
              </div>

              <form
                className="ty"
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleApplyNaturalSearch();
                }}
              >
                <input
                  suppressHydrationWarning
                  value={naturalText}
                  onChange={(e) => setNaturalText(e.target.value)}
                  placeholder={naturalPlaceholder[svcShort]}
                  aria-label={t('Or type what you need')}
                />
                <button type="submit">{t('Apply', 'Lagayein')}</button>
              </form>
            </div>

            {/* FLOATING MEGA-PANEL (.mg) */}
            {isFieldPanel && (
              <div className="mg">
                <div className="mh">
                  <h2>{megaPanelTitle}</h2>
                  {(isCityPanel || openPanel === 'a' || openPanel === 'b') && (
                    <label className="srq">
                      <svg viewBox="0 0 24 24" aria-hidden="true">
                        <path d="M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4" />
                      </svg>
                      <input
                        suppressHydrationWarning
                        autoFocus
                        value={pickerQuery}
                        onChange={(e) => setPickerQuery(e.target.value)}
                        placeholder={
                          isCityPanel
                            ? t('Search city', 'Sheher likhein')
                            : t('Search area', 'Ilaqa likhein')
                        }
                        aria-label={t('Search')}
                      />
                    </label>
                  )}
                  <button
                    type="button"
                    onClick={() => setOpenPanel('')}
                    aria-label={t('Close')}
                  >
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M6 6l12 12M18 6L6 18" />
                    </svg>
                  </button>
                </div>

                {/* City landmark grid when search is empty */}
                {isCityPanel && !pickerQuery.trim() && (
                  <>
                    <div className="mt">
                      {cityOptionsAll.slice(0, 8).map((ctName, idx) => {
                        const currentVal =
                          openPanel === 'from'
                            ? searchState.fromCity
                            : openPanel === 'to'
                            ? searchState.toCity
                            : searchState.city === 'ALL'
                            ? ''
                            : searchState.city;
                        const isActive =
                          idx === 0 ? !currentVal : currentVal === ctName;
                        const landmarkKey =
                          idx === 0 ? 'All of Pakistan' : ctName;
                        return (
                          <button
                            key={ctName}
                            type="button"
                            className={isActive ? 'lc on' : 'lc'}
                            onClick={() => handlePickCityOption(ctName)}
                          >
                            <div className="lm">
                              <svg viewBox="0 0 64 48" aria-hidden="true">
                                <path
                                  fillRule="evenodd"
                                  d={getCityLandmarkPath(landmarkKey)}
                                />
                              </svg>
                            </div>
                            <b>{ctName}</b>
                          </button>
                        );
                      })}
                    </div>
                    <div className="mor">
                      <span>{t('More cities', 'Aur sheher')}</span>
                      {MORE_PAKISTAN_CITIES.map((mc) => {
                        const currentVal =
                          openPanel === 'from'
                            ? searchState.fromCity
                            : openPanel === 'to'
                            ? searchState.toCity
                            : searchState.city;
                        const isActive = currentVal === mc;
                        return (
                          <button
                            key={mc}
                            type="button"
                            className={isActive ? 'on' : ''}
                            onClick={() => handlePickCityOption(mc)}
                          >
                            {mc}
                          </button>
                        );
                      })}
                    </div>
                  </>
                )}

                {/* Filtered City list when searching */}
                {isCityPanel && Boolean(pickerQuery.trim()) && (
                  <div className="ml">
                    {cityOptionsAll.map((ctName) => (
                      <button
                        key={ctName}
                        type="button"
                        onClick={() => handlePickCityOption(ctName)}
                      >
                        {ctName}
                      </button>
                    ))}
                    {cityOptionsAll.length === 0 && (
                      <p className="non">
                        {t('No match. Check the spelling.', 'Kuch nahi mila. Spelling dekhein.')}
                      </p>
                    )}
                  </div>
                )}

                {/* Area picker (a / b) */}
                {(openPanel === 'a' || openPanel === 'b') && (
                  <div className="ml">
                    {areaOptionsList.map((areaName, idx) => {
                      const cur =
                        openPanel === 'a'
                          ? searchState.pickupArea
                          : searchState.dropArea;
                      const isActive = idx === 0 ? !cur : cur === areaName;
                      return (
                        <button
                          key={areaName}
                          type="button"
                          className={isActive ? 'on' : ''}
                          onClick={() => {
                            const nextVal = idx === 0 ? '' : areaName;
                            updateSearch(
                              openPanel === 'a'
                                ? { pickupArea: nextVal }
                                : { dropArea: nextVal }
                            );
                            setOpenPanel('');
                            setPickerQuery('');
                          }}
                        >
                          {areaName}
                        </button>
                      );
                    })}
                    {pickerQuery.trim() &&
                      !areaOptionsList.some(
                        (a) => a.toLowerCase() === pickerQuery.trim().toLowerCase()
                      ) && (
                        <button
                          type="button"
                          onClick={() => {
                            const customArea = pickerQuery.trim();
                            updateSearch(
                              openPanel === 'a'
                                ? { pickupArea: customArea }
                                : { dropArea: customArea }
                            );
                            setOpenPanel('');
                            setPickerQuery('');
                          }}
                        >
                          {`${t('Use', 'Istemal karein')} "${pickerQuery.trim()}"`}
                        </button>
                      )}
                  </div>
                )}

                {/* Booking mode picker (bk) */}
                {openPanel === 'bk' && (
                  <div className="ml">
                    {[
                      {
                        label: `1 ${t('seat', 'seat')}`,
                        active: searchState.bookingMode === 'SEAT',
                        pick: () => {
                          updateSearch({ bookingMode: 'SEAT', seats: 1 });
                          setOpenPanel('');
                        },
                      },
                      {
                        label: t('Whole car', 'Poori gaari'),
                        active: searchState.bookingMode === 'FULL_VEHICLE',
                        pick: () => {
                          updateSearch({ bookingMode: 'FULL_VEHICLE' });
                          setOpenPanel('');
                        },
                      },
                    ].map((opt) => (
                      <button
                        key={opt.label}
                        type="button"
                        className={opt.active ? 'on' : ''}
                        onClick={opt.pick}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                )}

                {/* Truck size picker (tr) */}
                {openPanel === 'tr' && (
                  <div className="ml">
                    <button
                      type="button"
                      className={searchState.truckSize === 'ALL' ? 'on' : ''}
                      onClick={() => {
                        updateSearch({ truckSize: 'ALL' });
                        setOpenPanel('');
                      }}
                    >
                      {t('Any truck', 'Koi bhi truck')}
                      <small>{t('All sizes', 'Har size')}</small>
                    </button>
                    {TRUCK_SIZE_SPECS.map((tr) => {
                      const active = searchState.truckSize === tr.key;
                      return (
                        <button
                          key={tr.key}
                          type="button"
                          className={active ? 'on' : ''}
                          onClick={() => {
                            updateSearch({ truckSize: tr.key });
                            setOpenPanel('');
                          }}
                        >
                          {tr.label.replace(' (', ', ').replace(')', '')}
                          <small>{t(tr.sub)}</small>
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* 2-Month Calendar (d1 / d2 / day) */}
                {isCalendarPanel && (
                  <DesktopTwoMonthCalendar
                    monthOffset={calendarMonthOffset}
                    onPrevMonth={() =>
                      setCalendarMonthOffset((m) => Math.max(0, m - 1))
                    }
                    onNextMonth={() =>
                      setCalendarMonthOffset((m) => Math.min(10, m + 1))
                    }
                    isRange={isRangeCalendar}
                    d1Iso={searchState.pickupDate}
                    d2Iso={searchState.returnDate}
                    onPickIso={handlePickCalendarIso}
                    onAnyDates={() => {
                      updateSearch({ pickupDate: '', returnDate: '' });
                      setOpenPanel('');
                    }}
                    onDone={() => setOpenPanel('')}
                    summaryText={
                      !isRangeCalendar
                        ? t('Tap the day you need it.', 'Jis din chahiye dabayein.')
                        : !searchState.pickupDate
                        ? t('First tap the day it starts.', 'Pehle shuru ka din dabayein.')
                        : !searchState.returnDate
                        ? `${formatIsoDateChip(searchState.pickupDate, t)}. ${t(
                            'Now tap the last day.',
                            'Ab aakhri din dabayein.'
                          )}`
                        : `${formatIsoDateChip(searchState.pickupDate, t)} to ${formatIsoDateChip(
                            searchState.returnDate,
                            t
                          )}`
                    }
                    anyLabel={
                      isRangeCalendar
                        ? t('Any dates', 'Koi bhi din')
                        : t('Any day', 'Koi bhi din')
                    }
                    doneLabel={
                      inclusiveDays > 0
                        ? `Done, ${inclusiveDays} ${
                            inclusiveDays === 1 ? t('day', 'din') : t('days', 'din')
                          }`
                        : t('Done', 'Theek hai')
                    }
                    t={t}
                  />
                )}
              </div>
            )}
          </div>

          {/* RIGHT INTERACTIVE HERO WORKSPACE (.mr) */}
          <div className={`mr sw${Math.max(0, svcIndex)}`}>
            <div className="hx">
              <div>
                <h1>{heroRightHeading}</h1>
                <p>{heroRightSubtitle}</p>
              </div>
              {(isRide || (isVan && !noCityInventory)) && (
                <div className="ix">
                  <b>
                    {activeUnifiedCards.length > 0
                      ? isRide
                        ? `${activeUnifiedCards.length} ${
                            activeUnifiedCards.length === 1 ? 'ride' : 'rides'
                          } today`
                        : hasBothRouteEnds
                        ? activeUnifiedCards[0].facts.join(', ') || `${activeUnifiedCards.length} van`
                        : `${activeUnifiedCards.length} ${
                            activeUnifiedCards.length === 1 ? 'van' : 'vans'
                          }`
                      : isRide
                      ? t('No ride today', 'Aaj koi ride nahi')
                      : t('No van here yet', 'Yahan abhi koi van nahi')}
                  </b>
                  <p>
                    {lowestActiveCard
                      ? `from ${lowestActiveCard.priceText} ${lowestActiveCard.unitText}`
                      : t('Ask owners below', 'Neeche owners se poochein')}
                  </p>
                </div>
              )}
            </div>

            {/* Empty City Card (.em) */}
            {noCityInventory && (
              <div className="em">
                <h2>{`Nothing in ${cityTitleName} yet`}</h2>
                <p>
                  {t(
                    'We can show you Karachi, or owners can call you.',
                    'Hum Karachi dikha sakte hain, ya owners aap ko call karein.'
                  )}
                </p>
                <button
                  type="button"
                  className="go"
                  onClick={() => updateSearch({ city: 'ALL' })}
                >
                  {t('See all of Pakistan', 'Poora Pakistan dekhein')}
                </button>
                <button
                  type="button"
                  className="gh"
                  onClick={() => openCustomConciergeModal()}
                >
                  {t('Ask owners', 'Owners se poochein')}
                </button>
              </div>
            )}

            {/* Price Pins & Selected Detail Card (.pin + .dk) for Rent Car & Driver */}
            {(svcShort === 'car' || svcShort === 'drv') &&
              activeUnifiedCards.length > 0 &&
              selectedHeroCard && (
                <>
                  {activeUnifiedCards.slice(0, 6).map((card, idx) => {
                    const pos = PRICE_PIN_POSITIONS[idx];
                    const isPinOn = idx === safePinIdx;
                    return (
                      <button
                        key={card.key}
                        type="button"
                        className={isPinOn ? 'pin on' : 'pin'}
                        style={{ left: `${pos[0]}%`, top: `${pos[1]}%` }}
                        aria-pressed={isPinOn}
                        aria-label={card.title}
                        onClick={() => {
                          setPickedPinIdx(idx);
                          setOpenPanel('');
                        }}
                      >
                        {svcShort === 'car' || card.image ? (
                          <img src={card.image} alt="" />
                        ) : (
                          <em>{card.initials}</em>
                        )}
                        <strong>{card.priceText}</strong>
                      </button>
                    );
                  })}

                  <div className="dk">
                    <div
                      className={`di${selectedHeroCard.isRealPhoto ? ' real' : ''}`}
                    >
                      {svcShort === 'car' || selectedHeroCard.image ? (
                        <img src={selectedHeroCard.image} alt="" />
                      ) : (
                        <em>{selectedHeroCard.initials}</em>
                      )}
                      {selectedHeroCard.isVerified && (
                        <VerifiedSealBadge label={t('Verified', 'Verified')} />
                      )}
                      {selectedHeroCard.plateMasked && (
                        <div
                          className="np"
                          aria-label={t('Number plate, partly hidden')}
                        >
                          {selectedHeroCard.plateMasked}
                        </div>
                      )}
                    </div>
                    <h2>
                      <Link
                        href={selectedHeroCard.href}
                        style={{ color: 'inherit', textDecoration: 'none' }}
                      >
                        {selectedHeroCard.title}
                      </Link>
                    </h2>
                    <p>{selectedHeroCard.placeLine}</p>
                    <p>{selectedHeroCard.facts.join(', ')}</p>
                    <div className="pr">
                      <b>
                        {inclusiveDays > 0
                          ? formatPrice(selectedHeroCard.priceNum * inclusiveDays)
                          : `${selectedHeroCard.priceText} ${selectedHeroCard.unitText}`}
                      </b>
                      <button
                        type="button"
                        onClick={() => setOpenPanel('d1')}
                      >
                        {inclusiveDays > 0
                          ? `for ${inclusiveDays} ${
                              inclusiveDays === 1 ? 'day' : 'days'
                            }, change`
                          : t(
                              'Add dates to see the total',
                              'Kul kiraya dekhne ke liye tareekh dalein'
                            )}
                      </button>
                    </div>
                    <div className="bts">
                      <button
                        type="button"
                        className={`b1${
                          selectedHeroRevealed || selectedHeroCopied ? ' cop' : ''
                        }`}
                        onClick={() => handleCallCard(selectedHeroCard, false)}
                        aria-label={
                          selectedHeroRevealed
                            ? `Copy ${formatPhoneForDisplay(selectedHeroCard.phone)}`
                            : t('Call')
                        }
                      >
                        <i>
                          <svg viewBox="0 0 24 24" aria-hidden="true">
                            <path d={PHONE_SVG_PATH} />
                          </svg>
                        </i>
                        {!selectedHeroRevealed || selectedHeroCopied ? (
                          <b>
                            {selectedHeroCopied
                              ? t('Copied', 'Copy ho gaya')
                              : t('Call', 'Call')}
                          </b>
                        ) : (
                          <b className="num">
                            {selectedHeroDigits.map((ch, idx) => (
                              <u
                                key={idx}
                                className={ch === ' ' ? 'dgt dsp' : 'dgt'}
                                style={{ animationDelay: `${idx * 28}ms` }}
                              >
                                {ch}
                              </u>
                            ))}
                          </b>
                        )}
                      </button>
                      <a
                        className={`b2${
                          selectedHeroRevealed || selectedHeroCopied ? ' nx' : ''
                        }`}
                        href={selectedHeroCard.whatsappHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => handleWhatsAppCard(selectedHeroCard)}
                        aria-label={t('Chat on WhatsApp')}
                      >
                        <i>
                          <svg className="wa" viewBox="0 0 24 24" aria-hidden="true">
                            <path d={WHATSAPP_SVG_PATH} />
                          </svg>
                        </i>
                        <b>{t('WhatsApp', 'WhatsApp')}</b>
                      </a>
                    </div>
                  </div>
                </>
              )}

            {/* City-to-City Route Network (.nt) */}
            {isRide && (
              <svg
                className="nt"
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                <path
                  className="l0"
                  d="M10 42H42L76 33M42 42H62L88 58 64 72M9 81L34 77"
                  vectorEffect="non-scaling-stroke"
                />
                <path
                  className="l9"
                  d="M34 77L64 72M42 42L30 60"
                  vectorEffect="non-scaling-stroke"
                />
                <path
                  className="l1"
                  d={routeCalc.pathD}
                  vectorEffect="non-scaling-stroke"
                />
              </svg>
            )}

            {/* Pick & Drop Area Network (.nt) */}
            {isVan && !noCityInventory && (
              <svg
                className="nt"
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                <path
                  className="l9"
                  d="M88 50L72 38 52 46 32 58 22 84 52 80 88 50M52 46V80M32 58L52 80"
                  vectorEffect="non-scaling-stroke"
                />
                <path
                  className="l1"
                  d={routeCalc.pathD}
                  vectorEffect="non-scaling-stroke"
                />
              </svg>
            )}

            {/* Interactive Nodes (.nd2) + Midpoint Vehicle (.mv) */}
            {(isRide || (isVan && !noCityInventory)) && (
              <>
                {Object.entries(activePointsMap).map(([nodeName, spec]) => {
                  const isStart = routeFrom === nodeName;
                  const isEnd = routeTo === nodeName;
                  const isOn = isStart || isEnd;
                  let subRole = '';
                  if (isStart) {
                    subRole = isRide ? t('Start', 'Shuru') : t('Home', 'Ghar');
                  } else if (isEnd) {
                    subRole = isRide
                      ? t('Going to', 'Jana hai')
                      : searchState.shuttlePurpose === 'OFFICE'
                      ? t('Office', 'Office')
                      : searchState.shuttlePurpose === 'SCHOOL'
                      ? t('School', 'School')
                      : t('School or office', 'School ya office');
                  }
                  return (
                    <button
                      key={nodeName}
                      type="button"
                      className={`nd2 ${spec[2]}${isOn ? ' on' : ''}`}
                      style={{ left: `${spec[0]}%`, top: `${spec[1]}%` }}
                      aria-pressed={isOn}
                      onClick={() => handleTapMapNode(nodeName)}
                    >
                      <i />
                      <span className="nl">
                        <b>{nodeName}</b>
                        <small>{subRole}</small>
                      </span>
                    </button>
                  );
                })}

                {hasBothRouteEnds && routeCalc.pts.length > 0 && (
                  <img
                    className="mv"
                    style={{
                      left: `${routeCalc.midX}%`,
                      top: `${routeCalc.midY}%`,
                    }}
                    src={
                      isRide
                        ? '/vehicles/suv-grey.webp'
                        : '/vehicles/van-white.webp'
                    }
                    alt=""
                  />
                )}
              </>
            )}

            {/* Movers 3-Step Estimator (.rd, .hp, .tq, .tks) */}
            {svcShort === 'mov' && (
              <>
                <div className="rd">
                  <div className="rq1">
                    <b>{t('1. How far is the new place?', '1. Nayi jagah kitni door hai?')}</b>
                    <strong>{searchState.distanceKm} km</strong>
                  </div>
                  <div className="hm">
                    <i>
                      <svg viewBox="0 0 24 24" aria-hidden="true">
                        <path d="M12 21s7-6.500 7-12a7 7 0 0 0-14 0c0 5.500 7 12 7 12zM12 11.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5z" />
                      </svg>
                    </i>
                  </div>
                  <div className="tk2">
                    <div
                      className="tk3"
                      style={{
                        width: `calc(50px + (100% - 46px) * ${
                          (Math.min(200, Math.max(5, searchState.distanceKm)) - 5) / 195
                        })`,
                      }}
                    />
                    <input
                      suppressHydrationWarning
                      type="range"
                      min={5}
                      max={200}
                      step={5}
                      value={Math.min(200, searchState.distanceKm)}
                      onChange={(e) =>
                        updateSearch({ distanceKm: Number(e.target.value) })
                      }
                      aria-label={t('Distance to the new place in km')}
                    />
                    <div
                      className="rb"
                      style={{
                        left: `calc(23px + (100% - 46px) * ${
                          (Math.min(200, Math.max(5, searchState.distanceKm)) - 5) / 195
                        })`,
                      }}
                    >
                      {t('New place', 'Nayi jagah')}
                    </div>
                  </div>
                  <div className="ra">{t('Old place', 'Purani jagah')}</div>
                </div>

                <div className="hp">
                  <b>{t('2. How many helpers?', '2. Kitne mazdoor?')}</b>
                  <div className="pp">
                    {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => {
                      const isOn = n <= searchState.helpers;
                      return (
                        <button
                          key={n}
                          type="button"
                          className={isOn ? 'on' : ''}
                          aria-label={`${n} ${n === 1 ? 'helper' : 'helpers'}`}
                          onClick={() =>
                            updateSearch({
                              helpers: n === searchState.helpers ? n - 1 : n,
                            })
                          }
                        >
                          <svg viewBox="0 0 24 24" aria-hidden="true">
                            <path d="M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-5 3-8 8-8s8 3 8 8z" />
                          </svg>
                        </button>
                      );
                    })}
                  </div>
                  <strong>
                    {searchState.helpers > 0
                      ? String(searchState.helpers)
                      : t('None', 'Koi nahi')}
                  </strong>
                </div>

                <div className="tq">{t('3. Which truck?', '3. Kaun sa truck?')}</div>
                <div className="tks">
                  {moverWindowTrucks.map((tr) => {
                    const isOn = searchState.truckSize === tr.key;
                    const est = formatPrice(estimateTruckPrice(tr.baseRate));
                    return (
                      <button
                        key={tr.key}
                        type="button"
                        className={`tkc${isOn ? ' on' : ''}`}
                        aria-pressed={isOn}
                        onClick={() =>
                          updateSearch({
                            truckSize: isOn ? 'ALL' : tr.key,
                          })
                        }
                      >
                        <img className={tr.zClass} src={tr.img} alt="" />
                        <b>{tr.shortLabel}</b>
                        <small>{`${t('about', 'taqreeban')} ${est}`}</small>
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        </div>

        {/* POPULAR CITIES / POPULAR ROUTES STRIP (.pw > .pc) */}
        <div className="w pw">
          <div className="pc">
            <span>
              {svcShort === 'ride' || svcShort === 'van'
                ? t('Popular routes', 'Mashhoor rastay')
                : t('Popular cities', 'Mashhoor sheher')}
            </span>
            {popularStripItems.map((item) => (
              <button
                key={item.label}
                type="button"
                className={item.active ? 'on' : ''}
                onClick={item.pick}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* MAIN CONTENT */}
      <main className="w">
        {/* Go Again Bar (.aga) for signed-in customer with a completed/confirmed trip */}
        {lastCompletedTrip && (
          <div style={{ paddingTop: 28 }}>
            <Link href="/customer?tab=trips" className="aga">
              <img src={lastCompletedTrip.image} alt="" />
              <div>
                <b>{`${t('Go again:', 'Dobara lein:')} ${lastCompletedTrip.title}`}</b>
                <small>
                  {lastCompletedTrip.city
                    ? `${t('Your last trip in', 'Aap ka pichla safar')} ${lastCompletedTrip.city}`
                    : t('Book again in one tap', 'Aik tap mein dobara book karein')}
                </small>
              </div>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M9 5l7 7-7 7" />
              </svg>
            </Link>
          </div>
        )}

        {/* LISTING SECTION HEADING (#list) */}
        <div className="st" id="list">
          <div>
            <h2>{listTitle}</h2>
            <p className="sb">{listSubtitle}</p>
          </div>
          {searchState.keyword && (
            <button
              type="button"
              className="mdl"
              onClick={() => updateSearch({ keyword: '' })}
            >
              <span>{`${t('Model:', 'Model:')} ${searchState.keyword}`}</span>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          )}
          {occasion && svcShort === 'car' && (
            <button type="button" onClick={() => setOccasion('')}>
              {t('Show all cars', 'Sab gaariyan dikhayein')}
            </button>
          )}
          <button type="button" onClick={() => handleSearchNavigate()}>
            {t('See all', 'Sab dekhein')}
          </button>
        </div>

        {/* 6-STAND CAR SHOWROOM (.gar) */}
        {svcShort === 'car' && (
          <div
            className="gar"
            role="group"
            aria-label={t('Car type')}
            ref={garRef}
          >
            {CAR_STAND_SPECS.map((stand) => {
              const standCount =
                stand.key === 'ALL'
                  ? cityActiveCars.length
                  : cityActiveCars.filter((c) => c.standCategory === stand.key)
                      .length;
              const isOn =
                !occasion &&
                (stand.key === 'ALL'
                  ? searchState.vehicleCategory === 'ALL'
                  : searchState.vehicleCategory === stand.key);
              const countText =
                standCount > 0
                  ? `${standCount} ${
                      standCount === 1 ? t('car', 'gaari') : t('cars', 'gaariyan')
                    }`
                  : t('None here', 'Yahan nahi');
              return (
                <button
                  key={stand.key}
                  type="button"
                  className={`${standCount > 0 ? 'gcar' : 'gcar no'}${
                    isOn ? ' on' : ''
                  }`}
                  aria-pressed={isOn}
                  onClick={(e) => {
                    setOccasion('');
                    updateSearch({ vehicleCategory: stand.key });
                    const btn = e.currentTarget;
                    const parent = garRef.current;
                    if (parent && btn) {
                      parent.scrollTo({
                        left:
                          btn.offsetLeft -
                          (parent.clientWidth - btn.offsetWidth) / 2,
                        behavior: 'smooth',
                      });
                    }
                  }}
                >
                  <div className="cr">
                    {stand.img2 && <img className="bk" src={stand.img2} alt="" />}
                    <img src={stand.img} alt="" />
                  </div>
                  <b>{t(stand.label)}</b>
                  <small>{countText}</small>
                </button>
              );
            })}
          </div>
        )}

        {/* LISTING GRID (.gd) */}
        <div className="gd">
          {isServiceLoading && activeUnifiedCards.length === 0 ? (
            <>
              <HomeSkeletonCard />
              <HomeSkeletonCard />
              <HomeSkeletonCard />
              <HomeSkeletonCard />
            </>
          ) : isCurrentServiceError && activeUnifiedCards.length === 0 ? (
            <div className="msg">
              <div>
                <b>{t('Could not load listings right now.', 'Abhi list load nahi ho saki.')}</b>
                <p>{t('Check your connection and try again.', 'Internet check kar ke dobara koshish karein.')}</p>
              </div>
              <button type="button" onClick={() => loadFeeds(true)}>
                {t('Try again', 'Dobara koshish')}
              </button>
            </div>
          ) : activeUnifiedCards.length === 0 ? (
            <div className="msg">
              <div>
                <b>{t('Nothing here yet.', 'Yahan abhi kuch nahi.')}</b>
                <p>
                  {t(
                    'Try all cities, or ask owners below.',
                    'Sab sheher dekhein, ya neeche owners se poochein.'
                  )}
                </p>
              </div>
              {searchState.city !== 'ALL' ? (
                <button
                  type="button"
                  onClick={() => {
                    setOccasion('');
                    updateSearch({ city: 'ALL', vehicleCategory: 'ALL', keyword: '' });
                  }}
                >
                  {t('See all of Pakistan', 'Poora Pakistan dekhein')}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => openCustomConciergeModal()}
                >
                  {t('Ask owners', 'Owners se poochein')}
                </button>
              )}
            </div>
          ) : (
            <>
              {displayedGridCards.map((card) => (
                <HomeListingCard
                  key={card.key}
                  card={card}
                  variant="desktop"
                  activeCallKey={activeCallKey}
                  copiedCallKey={copiedCallKey}
                  onToggleSave={handleToggleSaveCard}
                  onCallAction={handleCallCard}
                  onWhatsAppAction={handleWhatsAppCard}
                  t={t}
                />
              ))}
              <div className={moClassName}>
                <b>{t('Not the right one?', 'Pasand ki nahi mili?')}</b>
                <p>
                  {t(
                    'Tell owners what you need. They will call you.',
                    'Likh dein kya chahiye. Owners khud call karenge.'
                  )}
                </p>
                <button
                  type="button"
                  onClick={() => openCustomConciergeModal()}
                >
                  {t('Ask owners', 'Owners se poochein')}
                </button>
              </div>
            </>
          )}
        </div>

        {/* OCCASIONS: WEDDING / AIRPORT PICKUP / FAMILY TRIP (.us) */}
        <div className="st">
          <div>
            <h2>{t('Booking for one of these?', 'In mein se kisi ke liye chahiye?')}</h2>
            <p className="sb">
              {t(
                'Tap one to place a Date & Time booking or see cars that fit.',
                'Dabayein aur tareekh o waqt ke saath booking karein ya gaariyan dekhein.'
              )}
            </p>
          </div>
        </div>
        <div className="us">
          <button type="button" onClick={() => handlePickOccasion('wed')}>
            <div className="pic">
              <WeddingSceneSvg />
              <img src="/vehicles/suv-white.webp" alt="" loading="lazy" />
            </div>
            <h3>{t('Wedding', 'Shadi')}</h3>
            <p>
              {t(
                'A smart car with a driver for the big day',
                'Shadi ke din ke liye driver ke saath saaf gaari'
              )}
            </p>
            <div className="cta">{t('See wedding cars', 'Shadi ki gaariyan')}</div>
          </button>

          <button type="button" onClick={() => handlePickOccasion('air')}>
            <div className="pic">
              <AirportSceneSvg />
              <img src="/vehicles/sedan-navy.webp" alt="" loading="lazy" />
            </div>
            <h3>{t('Airport pickup', 'Airport pickup')}</h3>
            <p>
              {t(
                'A driver picks you up or drops you at the airport',
                'Driver airport se laye ya airport chhor aaye'
              )}
            </p>
            <div className="cta">{t('See airport cars', 'Airport ki gaariyan')}</div>
          </button>

          <button type="button" onClick={() => handlePickOccasion('fam')}>
            <div className="pic">
              <FamilySceneSvg />
              <img src="/vehicles/van-white.webp" alt="" loading="lazy" />
            </div>
            <h3>{t('Family trip', 'Family safar')}</h3>
            <p>
              {t(
                'A HiAce or 7 seater, so everyone sits together',
                'HiAce ya 7 seater, sab saath baithein'
              )}
            </p>
            <div className="cta">{t('See family cars', 'Family gaariyan')}</div>
          </button>
        </div>

        {/* DEPARTURE BOARD (.bd) — Live DB Intercity Rides */}
        {isCategoryActive('cityToCity') && departureBoardRides.length > 0 && (
          <section className="bd">
            <div className="st">
              <div>
                <h2>
                  {t('Share a ride to another city', 'Doosre sheher ki ride mein seat lein')}
                </h2>
                <p className="sb">
                  {t(
                    'These cars leave today. Pay for one seat only.',
                    'Ye gaariyan aaj nikal rahi hain. Sirf aik seat ka kiraya dein.'
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setOccasion('');
                  updateSearch({ service: 'CITY_TO_CITY' });
                  scrollToId('list');
                }}
              >
                {t('All rides', 'Sab rides')}
              </button>
            </div>
            {departureBoardRides.map((r) => {
              const seatsTxt =
                r.availableSeats !== null
                  ? `${r.availableSeats} ${r.availableSeats === 1 ? 'seat' : 'seats'} left`
                  : '';
              const metaTxt = [r.car, seatsTxt].filter(Boolean).join(', ');
              const priceTxt = formatPrice(r.pricePerSeat || r.fullFareNum);
              return (
                <div key={r.id} className="lv">
                  <div className="t">{r.time || t('Today', 'Aaj')}</div>
                  <div className="rt">
                    <b className="ac">{r.fromCity}</b>
                    <i aria-hidden="true" />
                    <b className="ac">{r.toCity}</b>
                  </div>
                  <div className="x">{metaTxt}</div>
                  <div className="p">{priceTxt}</div>
                  <button
                    type="button"
                    onClick={() => router.push(`/city-to-city/${r.id}`)}
                  >
                    {t('Book seat', 'Seat lein')}
                  </button>
                </div>
              );
            })}
          </section>
        )}

        {/* COULD NOT FIND WHAT YOU NEED? (.rq#ask) */}
        <section className="rq" id="ask">
          <div>
            <h2>{t('Could not find what you need?', 'Jo chahiye woh nahi mila?')}</h2>
            <p>
              {t(
                'Write it here one time. Owners who have it will call you.',
                'Yahan aik dafa likh dein. Jis owner ke paas hoga woh call karega.'
              )}
            </p>
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              openCustomConciergeModal(customRequestDraft);
            }}
          >
            <input
              suppressHydrationWarning
              value={customRequestDraft}
              onChange={(e) => setCustomRequestDraft(e.target.value)}
              aria-label={t('Your request')}
              placeholder={t(
                'HiAce for a wedding, Karachi, 2 January',
                'Shadi ke liye HiAce, Karachi, 2 January'
              )}
            />
            <button type="submit">{t('Send request', 'Request bhejein')}</button>
          </form>
        </section>

        {/* HOW TO BOOK & STAY SAFE (.hw) */}
        <div className="hw">
          <section>
            <div>
              <h2>{t('How to book', 'Book kaise karein')}</h2>
              <p className="sb">
                {t(
                  '3 steps. You deal with the owner directly.',
                  '3 asaan kaam. Seedha owner se baat.'
                )}
              </p>
            </div>
            <ol>
              <li>
                <b>{t('1. Choose a vehicle', '1. Gaari chunein')}</b>
                {t(
                  'See the real price and details first.',
                  'Pehle asli kiraya aur tafseel dekhein.'
                )}
              </li>
              <li>
                <b>{t('2. Call the owner', '2. Owner se baat karein')}</b>
                {t(
                  'Call, chat or WhatsApp. Agree on the time.',
                  'Call, chat ya WhatsApp karein. Waqt tay karein.'
                )}
              </li>
              <li>
                <b>{t('3. Check it, then pay', '3. Dekh kar paise dein')}</b>
                {t(
                  'Pay the owner when you get the vehicle.',
                  'Jab gaari samne ho tab owner ko paise dein.'
                )}
              </li>
            </ol>
          </section>

          <section>
            <div>
              <h2>{t('Stay safe', 'Ehtiyat karein')}</h2>
              <p className="sb">
                {t(
                  'Check these before you pay.',
                  'Paise dene se pehle ye zaroor dekhein.'
                )}
              </p>
            </div>
            <ul>
              <li>
                <b>{t('Ask for the full number plate', 'Poori number plate poochein')}</b>
                {t(
                  'Some letters are hidden in the ad. Match it when you see the car.',
                  'Ad mein kuch harf chhupay hain. Gaari dekh kar mila lein.'
                )}
              </li>
              <li>
                <b>{t('Take photos of the vehicle', 'Gaari ki tasweerein lein')}</b>
                {t(
                  'All sides, before you drive.',
                  'Chalanay se pehle charon taraf se.'
                )}
              </li>
              <li>
                <b>{t('No advance to strangers', 'Ajnabi ko advance na dein')}</b>
                {t('Visit the owner and pay in person.', 'Owner se mil kar paise dein.')}
                <br />
                {t(
                  'If an advance is needed, pay only the GoRido company account.',
                  'Advance zaroori ho to sirf GoRido company account mein dein.'
                )}
              </li>
            </ul>
          </section>
        </div>

        {/* LOOK IN ANOTHER CITY (.ci) */}
        <div className="st">
          <div>
            <h2>{t('Look in another city', 'Doosre sheher mein dekhein')}</h2>
            <p className="sb">
              {t('Tap a city to see what is there.', 'Sheher dabayein aur wahan ki gaariyan dekhein.')}
            </p>
          </div>
        </div>
        <div className="ci">
          {PRIMARY_SEVEN_CITIES.map((ct) => {
            const isOn = searchState.city === ct;
            return (
              <button
                key={ct}
                type="button"
                className={isOn ? 'lc on' : 'lc'}
                onClick={() => {
                  updateSearch({ city: ct });
                  scrollToId('list');
                }}
              >
                <div className="lm">
                  <svg viewBox="0 0 64 48" aria-hidden="true">
                    <path fillRule="evenodd" d={getCityLandmarkPath(ct)} />
                  </svg>
                </div>
                <b>{ct}</b>
              </button>
            );
          })}
        </div>

        {/* ADMIN ANNOUNCEMENT STRIP (.ann) */}
        {annBar.enabled && (annBar.heading || annBar.message || annBar.couponCode) && (
          <div style={{ marginTop: 40 }}>
            <div className="ann">
              {annBar.heading && <b>{annBar.heading}</b>}
              {annBar.message && <p>{annBar.message}</p>}
              {annBar.couponCode && (
                <button
                  type="button"
                  onClick={handleCopyAnnouncementCoupon}
                  style={{ cursor: 'pointer' }}
                >
                  <span>{`Use code ${annBar.couponCode}`}</span>
                </button>
              )}
            </div>
          </div>
        )}
      </main>

      {/* FOOTER (.ftr) */}
      <footer className="ftr">
        <div className="w">
          <div className="fa">
            <div>
              <h2>{t('Own a car, van or truck?', 'Aap ke paas gaari, van ya truck hai?')}</h2>
              <p>
                {t(
                  'Post it in 3 minutes. Customers call you directly.',
                  '3 minute mein lagayein. Customers seedha aap ko call karenge.'
                )}
              </p>
            </div>
            <img src="/vehicles/truck-yellow.webp" alt="" loading="lazy" />
            <button
              type="button"
              onClick={() => router.push(partnerPortalInfo.postHref)}
            >
              {t('Post my vehicle', 'Apni gaari lagayein')}
            </button>
          </div>

          <div className="fb">
            <div>
              <span
                className="lg"
                role="link"
                tabIndex={0}
                aria-label="GoRido"
                style={{ cursor: 'pointer' }}
                onClick={() => router.push('/')}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') router.push('/');
                }}
              >
                <RidoBrandLogo variant="desktop" onDarkSurface imgClassName="lgs" />
              </span>
              <p>
                {t(
                  (
                    websiteCms.footer.taglineLeadEn ||
                    'You deal with the owner directly and pay in person.'
                  )
                    .replace(/\{brand\}/g, 'GoRido')
                    .replace(/\{location\}/g, country?.name || 'Pakistan'),
                  (websiteCms.footer.taglineLeadUr || '')
                    .replace(/\{brand\}/g, 'GoRido')
                    .replace(/\{location\}/g, country?.name || 'Pakistan')
                )}
              </p>

              {websiteCms.footer.showSocialSection && visibleSocials.length > 0 && (
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: 8,
                    marginTop: 18,
                  }}
                >
                  {visibleSocials.map((soc) => (
                    <a
                      key={soc.id}
                      href={soc.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={soc.label}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        minHeight: 38,
                        padding: '0 12px',
                        gap: 6,
                        borderRadius: 19,
                        border: '1px solid rgba(255,255,255,.18)',
                        color: '#D3DAE6',
                        textDecoration: 'none',
                        fontSize: 14,
                      }}
                    >
                      <SocialPlatformIcon platform={soc.platform} />
                      <span>{soc.label}</span>
                    </a>
                  ))}
                </div>
              )}

              {websiteCms.footer.showPaymentIcons && visiblePayments.length > 0 && (
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: 6,
                    marginTop: 14,
                  }}
                >
                  {visiblePayments.map((pm) => (
                    <PaymentBadgePill key={pm.id} item={pm} />
                  ))}
                </div>
              )}
            </div>

            <div>
              {websiteCms.footer.columns
                .filter((col) => col.visible)
                .map((col) => {
                  const visibleLinks = (col.links || []).filter((l) => l.visible);
                  if (!visibleLinks.length) return null;
                  return (
                    <div key={col.id} className="fr">
                      <b>{t(col.titleEn, col.titleUr)}</b>
                      <div>
                        {visibleLinks.map((lnk) => (
                          <Link
                            key={lnk.id}
                            className="chp"
                            href={lnk.href || '/'}
                            target={lnk.openInNewTab ? '_blank' : undefined}
                            rel={lnk.openInNewTab ? 'noopener noreferrer' : undefined}
                          >
                            {t(lnk.labelEn, lnk.labelUr)}
                          </Link>
                        ))}
                      </div>
                    </div>
                  );
                })}
            </div>
          </div>

          <div className="fz">
            <span>
              {(websiteCms.footer.bottomLeftCopyright || '© {year} GoRido')
                .replace('{year}', String(new Date().getFullYear()))
                .replace('{brand}', 'GoRido')
                .replace('{location}', country?.name || 'Pakistan')}
            </span>
            <div>
              <button
                type="button"
                className="chp"
                onClick={() => {
                  scrollToId('book');
                  setTimeout(() => setOpenPanel('country'), 350);
                }}
              >
                {country?.name || 'Pakistan'}
              </button>
              <button
                type="button"
                className="chp"
                onClick={() => {
                  scrollToId('book');
                  setTimeout(() => setOpenPanel('currency'), 350);
                }}
              >
                {currency.symbol} {currency.code}
              </button>
              <button type="button" className="chp" onClick={toggleLang}>
                {lang === 'ur' ? 'English' : 'Urdu'}
              </button>
            </div>
          </div>
        </div>
      </footer>

      {/* TABLET BOTTOM NAV (768px - 980px, .bn.m) */}
      <nav className="bn m" aria-label="Main">
        <button
          type="button"
          className="on"
          onClick={() => scrollToId('book')}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <path d="M20 20l-4-4" />
          </svg>
          {t('Book', 'Book')}
        </button>
        <button
          type="button"
          onClick={() =>
            router.push(activeUser ? '/customer?tab=trips' : '/login?returnUrl=%2Fcustomer')
          }
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M5 5h14v15H5zM5 10h14M9 3v4M15 3v4" />
          </svg>
          {t('Trips', 'Rides')}
        </button>
        <button type="button" onClick={() => router.push('/saved')}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 20S4 15 4 9a4 4 0 0 1 8-1 4 4 0 0 1 8 1c0 6-8 11-8 11z" />
          </svg>
          {t('Saved', 'Pasand')}
        </button>
        <button
          type="button"
          onClick={() =>
            router.push(activeUser ? '/inbox' : '/login?returnUrl=%2Finbox')
          }
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 5h16v11H9l-5 4z" />
          </svg>
          {t('Inbox', 'Inbox')}
        </button>
        <button
          type="button"
          onClick={() =>
            router.push(activeUser ? partnerPortalInfo.dashboardHref : '/login')
          }
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="12" cy="8" r="4" />
            <path d="M4 21c1-5 4-7 8-7s7 2 8 7" />
          </svg>
          {t('Profile', 'Profile')}
        </button>
      </nav>

      <HomeToast message={toastMessage} />
    </div>
  );
}
