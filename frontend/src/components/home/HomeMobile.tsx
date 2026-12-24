'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import '@/styles/home-mobile.css';
import { PENDING_PROMO_STORAGE_KEY, PendingPromoPayload } from '@/data/websiteCmsConfig';
import {
  computeInclusiveDays,
  formatIsoDateChip,
  HomeMarketplaceController,
  HomeOpenPanel,
  SERVICE_TO_SHORT,
  ShortServiceCode,
} from '@/hooks/useHomeMarketplace';
import {
  DEFAULT_CITY_AREAS,
  getCityLandmarkPath,
  MORE_PAKISTAN_CITIES,
  PRIMARY_SEVEN_CITIES,
  SERVICE_ICON_PATHS,
  TRUCK_SIZE_SPECS,
} from '@/components/home/shapes';
import {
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
import { MobileOneMonthCalendar } from '@/components/home/parts/HomeCalendar';

const MOBILE_SERVICES: ReadonlyArray<{
  code: ShortServiceCode;
  service: 'RENT_CAR' | 'HIRE_DRIVER' | 'CITY_TO_CITY' | 'PICK_DROP' | 'MOVERS';
  categoryKey: 'carRental' | 'hireDriver' | 'cityToCity' | 'pickAndDrop' | 'homeShifting';
  label: string;
  stageTitle: string;
  stageDesc: string;
  unitLabel: string;
  img: string;
}> = [
  {
    code: 'car',
    service: 'RENT_CAR',
    categoryKey: 'carRental',
    label: 'Rent car',
    stageTitle: 'Rent a car',
    stageDesc: 'Drive yourself or take a driver',
    unitLabel: 'a day',
    img: '/vehicles/sedan-red.webp',
  },
  {
    code: 'drv',
    service: 'HIRE_DRIVER',
    categoryKey: 'hireDriver',
    label: 'Driver',
    stageTitle: 'Hire a driver',
    stageDesc: 'A driver for your own car',
    unitLabel: 'a day',
    img: '/vehicles/sedan-white.webp',
  },
  {
    code: 'ride',
    service: 'CITY_TO_CITY',
    categoryKey: 'cityToCity',
    label: 'City to city',
    stageTitle: 'Go to another city',
    stageDesc: 'Take one seat or the whole car',
    unitLabel: 'a seat',
    img: '/vehicles/suv-grey.webp',
  },
  {
    code: 'van',
    service: 'PICK_DROP',
    categoryKey: 'pickAndDrop',
    label: 'Pick & drop',
    stageTitle: 'School and office vans',
    stageDesc: 'Monthly van for school or office',
    unitLabel: 'a month',
    img: '/vehicles/van-white.webp',
  },
  {
    code: 'mov',
    service: 'MOVERS',
    categoryKey: 'homeShifting',
    label: 'Movers',
    stageTitle: 'Shift home or office',
    stageDesc: 'A truck with helpers',
    unitLabel: 'before you call',
    img: '/vehicles/truck-yellow.webp',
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

export function HomeMobile({ home }: { home: HomeMarketplaceController }) {
  const {
    router,
    country,
    currency,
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
    calendarMonthOffset,
    setCalendarMonthOffset,
    naturalText,
    setNaturalText,
    flashedFields,
    activeCallKey,
    copiedCallKey,
    mobileExpandedList,
    setMobileExpandedList,
    mobilePreviewCard,
    setMobilePreviewCard,
    customRequestDraft,
    setCustomRequestDraft,
    dbRides,
    dbShuttles,
    cityActiveCars,
    activeUnifiedCards,
    serviceLowestPrices,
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
    partnerPortalInfo,
    handleSignOut,
  } = home;

  const scnRef = useRef<HTMLDivElement | null>(null);
  const garRef = useRef<HTMLDivElement | null>(null);
  const pointerStartXRef = useRef<number | null>(null);
  const sheetDragStartYRef = useRef<number | null>(null);
  const [scrolledPast330, setScrolledPast330] = useState(false);

  const activeServices = useMemo(() => {
    const enabled = MOBILE_SERVICES.filter((s) => isCategoryActive(s.categoryKey));
    return enabled.length > 0 ? enabled : MOBILE_SERVICES;
  }, [isCategoryActive]);

  const svcShort = SERVICE_TO_SHORT[searchState.service];
  const activeSvcIdx = Math.max(
    0,
    activeServices.findIndex((x) => x.code === svcShort)
  );
  const activeSvcDef = activeServices[activeSvcIdx] || MOBILE_SERVICES[0];

  // Close open bottom sheet on phone Back button (popstate) or Escape
  useEffect(() => {
    if (!openPanel) return;
    let pushed = false;
    try {
      window.history.pushState({ goridoSheet: openPanel }, '');
      pushed = true;
    } catch {}
    const onPopState = () => {
      setOpenPanel('');
      setMobilePreviewCard(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenPanel('');
        setMobilePreviewCard(null);
      }
    };
    window.addEventListener('popstate', onPopState);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('popstate', onPopState);
      window.removeEventListener('keydown', onKey);
      void pushed;
    };
  }, [openPanel, setOpenPanel, setMobilePreviewCard]);

  const scrollToList = () => {
    setTimeout(() => {
      const scn = scnRef.current;
      const listEl = document.getElementById('m-list');
      if (scn && listEl) {
        scn.scrollTo({
          top: Math.max(0, 392 + listEl.offsetTop - 104),
          behavior: 'smooth',
        });
      }
    }, 50);
  };

  const scrollToTop = () => {
    const scn = scnRef.current;
    if (scn) scn.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const cityTitleName =
    !searchState.city || searchState.city === 'ALL' ? 'Pakistan' : searchState.city;
  const cityFieldDisplay =
    !searchState.city || searchState.city === 'ALL'
      ? t('All of Pakistan', 'Poora Pakistan')
      : searchState.city;

  const inclusiveDays = computeInclusiveDays(searchState.pickupDate, searchState.returnDate);

  // Stage right price summary
  const stagePriceSummary = useMemo(() => {
    if (svcShort === 'mov') {
      return {
        prefix: '',
        amount: t('See the price', 'Pehle kiraya'),
        unit: t('before you call', 'dekhein'),
      };
    }
    const lowest = serviceLowestPrices[svcShort as 'car' | 'drv' | 'ride' | 'van'];
    if (lowest && lowest > 0) {
      return {
        prefix: `${t('from', 'shuru')} `,
        amount: formatPrice(lowest),
        unit: t(activeSvcDef.unitLabel),
      };
    }
    return {
      prefix: '',
      amount: t('Direct rates', 'Asli kiraya'),
      unit: t(activeSvcDef.unitLabel),
    };
  }, [svcShort, serviceLowestPrices, formatPrice, activeSvcDef.unitLabel, t]);

  // Fields (.fg)
  const fields = useMemo(() => {
    if (svcShort === 'car') {
      return [
        {
          key: 'city' as HomeOpenPanel,
          flashKey: 'city',
          label: t('Where', 'Kahan'),
          value: cityFieldDisplay,
        },
        {
          key: 'd1' as HomeOpenPanel,
          flashKey: 'pickupDate',
          label: t('Pick-up', 'Kab lena hai'),
          value: searchState.pickupDate
            ? formatIsoDateChip(searchState.pickupDate, t)
            : t('Any dates', 'Koi bhi din'),
        },
        {
          key: 'd2' as HomeOpenPanel,
          flashKey: 'returnDate',
          label: t('Return', 'Wapsi'),
          value: searchState.returnDate
            ? formatIsoDateChip(searchState.returnDate, t)
            : t('Any dates', 'Koi bhi din'),
        },
      ];
    }
    if (svcShort === 'drv') {
      return [
        {
          key: 'city' as HomeOpenPanel,
          flashKey: 'city',
          label: t('Where', 'Kahan'),
          value: cityFieldDisplay,
        },
        {
          key: 'd1' as HomeOpenPanel,
          flashKey: 'pickupDate',
          label: t('Start', 'Shuru'),
          value: searchState.pickupDate
            ? formatIsoDateChip(searchState.pickupDate, t)
            : t('Any dates', 'Koi bhi din'),
        },
        {
          key: 'd2' as HomeOpenPanel,
          flashKey: 'returnDate',
          label: t('End', 'Khatam'),
          value: searchState.returnDate
            ? formatIsoDateChip(searchState.returnDate, t)
            : t('Any dates', 'Koi bhi din'),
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
        },
        {
          key: 'to' as HomeOpenPanel,
          flashKey: 'toCity',
          label: t('To', 'Kahan jana hai'),
          value: searchState.toCity || t('Any city', 'Koi bhi sheher'),
        },
        {
          key: 'day' as HomeOpenPanel,
          flashKey: 'pickupDate',
          label: t('Day', 'Din'),
          value: searchState.pickupDate
            ? formatIsoDateChip(searchState.pickupDate, t)
            : t('Any day', 'Koi bhi din'),
        },
        {
          key: 'bk' as HomeOpenPanel,
          flashKey: 'bookingMode',
          label: t('Booking', 'Booking'),
          value: bkVal,
        },
      ];
    }
    if (svcShort === 'van') {
      return [
        {
          key: 'city' as HomeOpenPanel,
          flashKey: 'city',
          label: t('City', 'Sheher'),
          value: cityFieldDisplay,
        },
        {
          key: 'a' as HomeOpenPanel,
          flashKey: 'pickupArea',
          label: t('Pick up near', 'Ghar ke qareeb'),
          value: searchState.pickupArea || t('Any area', 'Koi bhi ilaqa'),
        },
        {
          key: 'b' as HomeOpenPanel,
          flashKey: 'dropArea',
          label: t('Drop near', 'Utarna kahan'),
          value: searchState.dropArea || t('Any area', 'Koi bhi ilaqa'),
        },
      ];
    }
    const matchedTruck = TRUCK_SIZE_SPECS.find((tr) => tr.key === searchState.truckSize);
    return [
      {
        key: 'city' as HomeOpenPanel,
        flashKey: 'city',
        label: t('City', 'Sheher'),
        value: cityFieldDisplay,
      },
      {
        key: 'day' as HomeOpenPanel,
        flashKey: 'pickupDate',
        label: t('Moving day', 'Shifting ka din'),
        value: searchState.pickupDate
          ? formatIsoDateChip(searchState.pickupDate, t)
          : t('Any day', 'Koi bhi din'),
      },
      {
        key: 'tr' as HomeOpenPanel,
        flashKey: 'truckSize',
        label: t('Truck size', 'Truck ka size'),
        value: matchedTruck
          ? matchedTruck.label.split(' (')[0]
          : t('Any truck', 'Koi bhi truck'),
      },
    ];
  }, [svcShort, cityFieldDisplay, searchState, t]);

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
  }, [
    svcShort,
    searchState.driverMode,
    searchState.bookingMode,
    searchState.shuttlePurpose,
    t,
    updateSearch,
  ]);

  // Popular Landmark Tiles (.sw.lr)
  const popularLandmarkTiles = useMemo(() => {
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
        two: Boolean(b),
        l1: getCityLandmarkPath(a || 'All of Pakistan'),
        l2: getCityLandmarkPath(b || a || 'All of Pakistan'),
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
        two: Boolean(b),
        l1: getCityLandmarkPath(a || 'All of Pakistan'),
        l2: getCityLandmarkPath(b || 'area'),
        active: searchState.pickupArea === a && searchState.dropArea === b,
        pick: () => updateSearch({ pickupArea: a, dropArea: b }),
      }));
    }
    return [t('All of Pakistan', 'Poora Pakistan'), ...PRIMARY_SEVEN_CITIES].map((ct, idx) => {
      const val = idx === 0 ? 'ALL' : ct;
      return {
        label: ct,
        two: false,
        l1: getCityLandmarkPath(idx === 0 ? 'All of Pakistan' : ct),
        l2: '',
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

  const mobileCardsToRender = useMemo(() => {
    if (!mobileExpandedList) return activeUnifiedCards.slice(0, 12);
    return activeUnifiedCards.slice(0, 12);
  }, [activeUnifiedCards, mobileExpandedList]);

  const stickySummaryText = useMemo(() => {
    if (svcShort === 'ride') {
      if (!searchState.fromCity && !searchState.toCity) return t('Any route', 'Koi bhi rasta');
      return `${searchState.fromCity || 'Any'} to ${searchState.toCity || 'Any'}`;
    }
    const svcNoun: Record<Exclude<ShortServiceCode, 'ride'>, string> = {
      car: t('cars', 'gaariyan'),
      drv: t('drivers', 'drivers'),
      van: t('vans', 'vans'),
      mov: t('trucks', 'trucks'),
    };
    return `${cityTitleName}, ${svcNoun[svcShort as Exclude<ShortServiceCode, 'ride'>]}`;
  }, [svcShort, searchState.fromCity, searchState.toCity, cityTitleName, t]);

  // Bottom sheet state helpers
  const isSheetOpen = Boolean(openPanel);
  const isCalendarSheet = openPanel === 'd1' || openPanel === 'd2' || openPanel === 'day';
  const isRangeCalendar = openPanel === 'd1' || openPanel === 'd2';
  const isListSheet = ['city', 'from', 'to', 'a', 'b', 'bk', 'tr'].includes(openPanel);

  const sheetTitle = useMemo(() => {
    switch (openPanel) {
      case 'city':
        return svcShort === 'van' || svcShort === 'mov'
          ? t('Which city?', 'Kaun sa sheher?')
          : t('Where do you need it?', 'Kahan chahiye?');
      case 'from':
        return t('Leaving from', 'Kahan se nikalna hai');
      case 'to':
        return t('Going to', 'Kahan jana hai');
      case 'd1':
      case 'd2':
        return svcShort === 'drv'
          ? t('Which days?', 'Kaun se din?')
          : t('When do you need it?', 'Kab chahiye?');
      case 'day':
        return t('Which day?', 'Kaun sa din?');
      case 'bk':
        return t('Seat or whole car?', 'Seat ya poori gaari?');
      case 'a':
        return t('Pick up near', 'Kahan se baithna hai');
      case 'b':
        return t('Drop near', 'Kahan utarna hai');
      case 'tr':
        return t('Which truck?', 'Kaun sa truck?');
      case 'notif':
        return t('Notifications', 'Notifications');
      case 'account':
        return t('Account & settings', 'Account aur settings');
      default:
        return '';
    }
  }, [openPanel, svcShort, t]);

  const sheetListOptions = useMemo(() => {
    const q = pickerQuery.trim().toLowerCase();
    if (openPanel === 'city' || openPanel === 'from' || openPanel === 'to') {
      const firstLabel =
        openPanel === 'from' || openPanel === 'to'
          ? t('Any city', 'Koi bhi sheher')
          : t('All of Pakistan', 'Poora Pakistan');
      const all = [firstLabel, ...PRIMARY_SEVEN_CITIES, ...MORE_PAKISTAN_CITIES];
      const currentVal =
        openPanel === 'from'
          ? searchState.fromCity
          : openPanel === 'to'
          ? searchState.toCity
          : searchState.city === 'ALL'
          ? ''
          : searchState.city;
      return all
        .filter((x) => !q || x.toLowerCase().includes(q))
        .map((label) => {
          const isAny = label === firstLabel;
          return {
            label,
            sub: '',
            active: isAny ? !currentVal : currentVal === label,
            pick: () => {
              if (openPanel === 'from') updateSearch({ fromCity: isAny ? '' : label });
              else if (openPanel === 'to') updateSearch({ toCity: isAny ? '' : label });
              else updateSearch({ city: isAny ? 'ALL' : label });
              setOpenPanel('');
              setPickerQuery('');
            },
          };
        });
    }

    if (openPanel === 'a' || openPanel === 'b') {
      const areaSet = new Set<string>(
        DEFAULT_CITY_AREAS[searchState.city] || DEFAULT_CITY_AREAS.Karachi
      );
      dbShuttles.forEach((s) => {
        if (
          searchState.city === 'ALL' ||
          s.city.toLowerCase() === searchState.city.toLowerCase()
        ) {
          if (s.from) areaSet.add(s.from);
          if (s.to) areaSet.add(s.to);
        }
      });
      const anyArea = t('Any area', 'Koi bhi ilaqa');
      const list = [anyArea, ...Array.from(areaSet)];
      const curVal =
        openPanel === 'a' ? searchState.pickupArea : searchState.dropArea;
      const items = list
        .filter((x) => !q || x.toLowerCase().includes(q))
        .map((label) => {
          const isAny = label === anyArea;
          return {
            label,
            sub: '',
            active: isAny ? !curVal : curVal === label,
            pick: () => {
              updateSearch(
                openPanel === 'a'
                  ? { pickupArea: isAny ? '' : label }
                  : { dropArea: isAny ? '' : label }
              );
              setOpenPanel('');
              setPickerQuery('');
            },
          };
        });
      if (q && !items.some((i) => i.label.toLowerCase() === q)) {
        items.push({
          label: `${t('Use', 'Istemal karein')} "${pickerQuery.trim()}"`,
          sub: '',
          active: false,
          pick: () => {
            const custom = pickerQuery.trim();
            updateSearch(
              openPanel === 'a' ? { pickupArea: custom } : { dropArea: custom }
            );
            setOpenPanel('');
            setPickerQuery('');
          },
        });
      }
      return items;
    }

    if (openPanel === 'bk') {
      return [
        {
          label: `1 ${t('seat', 'seat')}`,
          sub: '',
          active: searchState.bookingMode === 'SEAT',
          pick: () => {
            updateSearch({ bookingMode: 'SEAT', seats: 1 });
            setOpenPanel('');
          },
        },
        {
          label: t('Whole car', 'Poori gaari'),
          sub: '',
          active: searchState.bookingMode === 'FULL_VEHICLE',
          pick: () => {
            updateSearch({ bookingMode: 'FULL_VEHICLE' });
            setOpenPanel('');
          },
        },
      ];
    }

    if (openPanel === 'tr') {
      return [
        {
          label: t('Any truck', 'Koi bhi truck'),
          sub: t('All sizes', 'Har size'),
          active: searchState.truckSize === 'ALL',
          pick: () => {
            updateSearch({ truckSize: 'ALL' });
            setOpenPanel('');
          },
        },
        ...TRUCK_SIZE_SPECS.map((tr) => ({
          label: tr.label.replace(' (', ', ').replace(')', ''),
          sub: t(tr.sub),
          active: searchState.truckSize === tr.key,
          pick: () => {
            updateSearch({ truckSize: tr.key });
            setOpenPanel('');
          },
        })),
      ];
    }

    return [];
  }, [
    openPanel,
    pickerQuery,
    searchState,
    dbShuttles,
    t,
    updateSearch,
    setOpenPanel,
    setPickerQuery,
  ]);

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

  // Announcement bar (.ann)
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

  const userInitials = activeUser?.name
    ? activeUser.name
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((w) => w[0]?.toUpperCase() || '')
        .join('')
    : '';

  return (
    <div className="gr-m">
      <div
        className="scn"
        id="scn"
        ref={scnRef}
        onScroll={(e) => {
          const past = e.currentTarget.scrollTop > 330;
          if (past !== scrolledPast330) setScrolledPast330(past);
        }}
      >
        {/* TOP STICKY STAGE (.stg) */}
        <section
          className="stg"
          onPointerDown={(e) => {
            pointerStartXRef.current = e.clientX;
          }}
          onPointerUp={(e) => {
            if (pointerStartXRef.current === null) return;
            const dx = e.clientX - pointerStartXRef.current;
            pointerStartXRef.current = null;
            if (Math.abs(dx) > 40) {
              const nextIdx = activeSvcIdx + (dx < 0 ? 1 : -1);
              if (nextIdx >= 0 && nextIdx < activeServices.length) {
                setOccasion('');
                setMobileExpandedList(false);
                updateSearch({ service: activeServices[nextIdx].service });
              }
            }
          }}
        >
          <div className="tp">
            <button
              type="button"
              className="loc"
              onClick={() => {
                setPickerQuery('');
                setOpenPanel(svcShort === 'ride' ? 'from' : 'city');
              }}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M12 21s7-6.200 7-11.500a7 7 0 1 0-14 0C5 14.800 12 21 12 21zM12 12a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5z" />
              </svg>
              {cityTitleName}
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M6 9l6 6 6-6" />
              </svg>
            </button>

            <button
              type="button"
              className="ic"
              aria-label={t('Notifications')}
              onClick={() => setOpenPanel('notif')}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4" />
              </svg>
              {unreadNotifCount > 0 && <i className="dot" />}
            </button>

            <button
              type="button"
              className="ic me"
              aria-label={t('Profile')}
              onClick={() => setOpenPanel('account')}
            >
              {userInitials || (
                <svg viewBox="0 0 24 24" aria-hidden="true" style={{ width: 20, height: 20 }}>
                  <circle cx="12" cy="8" r="4" />
                  <path d="M4 21c1-5 4-7 8-7s7 2 8 7" />
                </svg>
              )}
            </button>
          </div>

          <div className="nm">
            <div>
              <h1>{t(activeSvcDef.stageTitle)}</h1>
              <p>{t(activeSvcDef.stageDesc)}</p>
            </div>
            <p className="pr">
              <b>
                {stagePriceSummary.prefix ? (
                  <small>{stagePriceSummary.prefix}</small>
                ) : null}
                {stagePriceSummary.amount}
              </b>
              <em>{stagePriceSummary.unit}</em>
            </p>
          </div>

          <i className="gl" />

          {activeServices.map((svc, idx) => {
            const rel = Math.max(-2, Math.min(2, idx - activeSvcIdx)) + 2;
            const posCls = ['n2', 'n1', 'q0', 'q1', 'q2'][rel];
            return (
              <img
                key={svc.code}
                className={`car ${posCls}`}
                src={svc.img}
                alt=""
              />
            );
          })}

          <div
            className="dk"
            style={
              activeServices.length !== 5
                ? { gridTemplateColumns: `repeat(${activeServices.length}, 1fr)` }
                : undefined
            }
          >
            {activeServices.map((svc) => {
              const isOn = searchState.service === svc.service;
              return (
                <button
                  key={svc.code}
                  type="button"
                  className={isOn ? 'on' : ''}
                  aria-pressed={isOn}
                  onClick={() => {
                    setOccasion('');
                    setMobileExpandedList(false);
                    updateSearch({ service: svc.service });
                  }}
                >
                  <i>
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d={SERVICE_ICON_PATHS[svc.service]} />
                    </svg>
                  </i>
                  {t(svc.label)}
                </button>
              );
            })}
          </div>
        </section>

        {/* ROUNDED MAIN SHEET (.sht) */}
        <main className="sht">
          <i className="hd" style={{ display: 'block' }} />

          <div className={`fg k${fields.length}`}>
            {fields.map((f) => {
              const hit = Boolean(flashedFields[f.flashKey]);
              return (
                <button
                  key={f.key}
                  type="button"
                  className={`f${hit ? ' hit' : ''}`}
                  onClick={() => {
                    setPickerQuery('');
                    setOpenPanel(f.key);
                  }}
                >
                  <small>{f.label}</small>
                  <b>{f.value}</b>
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

          {segmentGroup && <div className="sl">{segmentGroup.label}</div>}

          {svcShort !== 'drv' && (
            <div className="rw">
              {segmentGroup && (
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
              )}

              {svcShort === 'ride' && searchState.bookingMode !== 'FULL_VEHICLE' && (
                <div className="ct">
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
                  <span>
                    {searchState.seats}
                    <small>{t('People', 'Log')}</small>
                  </span>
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
                    <span>
                      {searchState.distanceKm} km
                      <small>{t('Distance', 'Faasla')}</small>
                    </span>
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
                    <span>
                      {searchState.helpers}
                      <small>{t('Helpers', 'Mazdoor')}</small>
                    </span>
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
          )}

          <button
            type="button"
            className="go"
            onClick={() => {
              setMobileExpandedList(true);
              scrollToList();
            }}
          >
            {mainActionLabel}
          </button>

          <form
            className="ty"
            onSubmit={(e) => {
              e.preventDefault();
              void handleApplyNaturalSearch();
            }}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4" />
            </svg>
            <input
              suppressHydrationWarning
              value={naturalText}
              onChange={(e) => setNaturalText(e.target.value)}
              placeholder={naturalPlaceholder[svcShort]}
              aria-label={t('Or type what you need')}
            />
            <button type="submit">{t('Apply', 'Lagayein')}</button>
          </form>

          <div className="sl" style={{ margin: '16px 4px 8px' }}>
            {svcShort === 'ride' || svcShort === 'van'
              ? t('Popular routes', 'Mashhoor rastay')
              : t('Popular cities', 'Mashhoor sheher')}
          </div>
          <div className="sw lr">
            {popularLandmarkTiles.map((tile) => (
              <button
                key={tile.label}
                type="button"
                className={`${tile.two ? 'lc w' : 'lc'}${tile.active ? ' on' : ''}`}
                onClick={tile.pick}
              >
                <div className="lm">
                  <svg viewBox="0 0 64 48" aria-hidden="true">
                    <path fillRule="evenodd" d={tile.l1} />
                  </svg>
                  {tile.two && (
                    <>
                      <i />
                      <svg viewBox="0 0 64 48" aria-hidden="true">
                        <path fillRule="evenodd" d={tile.l2} />
                      </svg>
                    </>
                  )}
                </div>
                <b>{tile.label}</b>
              </button>
            ))}
          </div>

          {/* Go Again Bar (.aga) */}
          {lastCompletedTrip && (
            <div style={{ marginTop: 18 }}>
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

          {/* LISTING HEADING (#m-list) */}
          <div className="hh" id="m-list">
            <div>
              <h2>{listTitle}</h2>
              <p>{listSubtitle}</p>
            </div>
            <button
              type="button"
              onClick={() => setMobileExpandedList((v) => !v)}
            >
              {mobileExpandedList
                ? t('Less', 'Kam')
                : t('See all', 'Sab dekhein')}
            </button>
          </div>

          {searchState.keyword && (
            <div style={{ marginBottom: 10 }}>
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
            </div>
          )}

          {occasion && svcShort === 'car' && (
            <button
              type="button"
              className="go oc"
              onClick={() => setOccasion('')}
            >
              {t('Show all cars', 'Sab gaariyan dikhayein')}
            </button>
          )}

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

          {/* CARDS ROW / EXPANDED VERTICAL LIST (.sw / .sw.vl) */}
          {isServiceLoading && activeUnifiedCards.length === 0 ? (
            <div className={mobileExpandedList ? 'sw vl' : 'sw'}>
              <HomeSkeletonCard />
              <HomeSkeletonCard />
            </div>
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
                <b>{t('Nothing here yet', 'Yahan abhi kuch nahi')}</b>
                <p>
                  {t(
                    'Try all of Pakistan, or ask owners below.',
                    'Poora Pakistan dekhein, ya neeche owners se poochein.'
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
                  {t('All of Pakistan', 'Poora Pakistan')}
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
              <div className={mobileExpandedList ? 'sw vl' : 'sw'}>
                {mobileCardsToRender.map((card) => (
                  <HomeListingCard
                    key={card.key}
                    card={card}
                    variant="mobile"
                    activeCallKey={activeCallKey}
                    copiedCallKey={copiedCallKey}
                    onToggleSave={handleToggleSaveCard}
                    onCallAction={handleCallCard}
                    onWhatsAppAction={handleWhatsAppCard}
                    onMobilePhotoPreview={(c) => {
                      setMobilePreviewCard(c);
                      setOpenPanel('car');
                    }}
                    t={t}
                  />
                ))}
              </div>
              {mobileExpandedList && activeUnifiedCards.length > 12 && (
                <button
                  type="button"
                  className="go"
                  style={{ marginTop: 12 }}
                  onClick={() => handleSearchNavigate()}
                >
                  {`See all ${activeUnifiedCards.length}`}
                </button>
              )}
            </>
          )}

          {/* OCCASIONS: WEDDING / AIRPORT PICKUP / FAMILY TRIP (.tr) */}
          <div className="hh">
            <div>
              <h2>{t('Booking for one of these?', 'In mein se kisi ke liye chahiye?')}</h2>
              <p>{t('Tap one. Book with Date & Time or see cars.', 'Dabayein. Tareekh o waqt se book karein.')}</p>
            </div>
          </div>
          <div className="tr">
            <button type="button" onClick={() => handlePickOccasion('wed')}>
              <div className="pic">
                <WeddingSceneSvg />
                <img src="/vehicles/suv-white.webp" alt="" loading="lazy" />
              </div>
              <div>
                <b>{t('Wedding', 'Shadi')}</b>
                <p>
                  {t(
                    'A smart car with a driver for the big day',
                    'Shadi ke din ke liye driver ke saath saaf gaari'
                  )}
                </p>
              </div>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M9 5l7 7-7 7" />
              </svg>
            </button>

            <button type="button" onClick={() => handlePickOccasion('air')}>
              <div className="pic">
                <AirportSceneSvg />
                <img src="/vehicles/sedan-navy.webp" alt="" loading="lazy" />
              </div>
              <div>
                <b>{t('Airport pickup', 'Airport pickup')}</b>
                <p>
                  {t(
                    'A driver picks you up or drops you at the airport',
                    'Driver airport se laye ya airport chhor aaye'
                  )}
                </p>
              </div>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M9 5l7 7-7 7" />
              </svg>
            </button>

            <button type="button" onClick={() => handlePickOccasion('fam')}>
              <div className="pic">
                <FamilySceneSvg />
                <img src="/vehicles/van-white.webp" alt="" loading="lazy" />
              </div>
              <div>
                <b>{t('Family trip', 'Family safar')}</b>
                <p>
                  {t(
                    'A HiAce or 7 seater, so everyone sits together',
                    'HiAce ya 7 seater, sab saath baithein'
                  )}
                </p>
              </div>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M9 5l7 7-7 7" />
              </svg>
            </button>
          </div>

          {/* INTERCITY TICKET STRIP (.sw > .tk) */}
          {isCategoryActive('cityToCity') && dbRides.length > 0 && (
            <>
              <div className="hh">
                <div>
                  <h2>
                    {t(
                      'Share a ride to another city',
                      'Doosre sheher ki ride mein seat lein'
                    )}
                  </h2>
                  <p>
                    {t(
                      'Leaving today. Pay for one seat only.',
                      'Aaj nikal rahi hain. Sirf aik seat ka kiraya.'
                    )}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setOccasion('');
                    setMobileExpandedList(true);
                    updateSearch({ service: 'CITY_TO_CITY' });
                    scrollToList();
                  }}
                >
                  {t('All', 'Sab')}
                </button>
              </div>
              <div className="sw">
                {dbRides.slice(0, 4).map((r) => {
                  const seatsTxt =
                    r.availableSeats !== null
                      ? `${r.availableSeats} ${
                          r.availableSeats === 1 ? 'seat' : 'seats'
                        } left`
                      : r.car || 'Daily';
                  return (
                    <div key={r.id} className="tk">
                      <div className="tm">{r.time || t('Today', 'Aaj')}</div>
                      <div className="rt">
                        {r.fromCity}
                        <i />
                        {r.toCity}
                      </div>
                      <div className="bt">
                        <div>
                          <b>{formatPrice(r.pricePerSeat || r.fullFareNum)}</b>
                          <p>{seatsTxt}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => router.push(`/city-to-city/${r.id}`)}
                        >
                          {t('Book seat', 'Seat lein')}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {/* COULD NOT FIND WHAT YOU NEED? (.aq) */}
          <section className="aq">
            <h2>{t('Could not find what you need?', 'Jo chahiye woh nahi mila?')}</h2>
            <p>
              {t(
                'Write it here one time. Owners who have it will call you.',
                'Yahan aik dafa likh dein. Jis owner ke paas hoga woh call karega.'
              )}
            </p>
            <input
              suppressHydrationWarning
              value={customRequestDraft}
              onChange={(e) => setCustomRequestDraft(e.target.value)}
              aria-label={t('Your request')}
              placeholder={t(
                'HiAce for a wedding, 2 January',
                'Shadi ke liye HiAce, 2 January'
              )}
            />
            <button
              type="button"
              className="go"
              onClick={() => openCustomConciergeModal(customRequestDraft)}
            >
              {t('Send request', 'Request bhejein')}
            </button>
          </section>

          {/* HOW TO BOOK (.st) */}
          <div className="hh">
            <div>
              <h2>{t('How to book', 'Book kaise karein')}</h2>
              <p>{t('3 steps. You deal with the owner directly.', '3 asaan kaam. Seedha owner se baat.')}</p>
            </div>
          </div>
          <div className="st">
            <ol>
              <li>
                <b>{t('1. Choose a vehicle', '1. Gaari chunein')}</b>
                {t('See the real price and details first.', 'Pehle asli kiraya aur tafseel dekhein.')}
              </li>
              <li>
                <b>{t('2. Call the owner', '2. Owner se baat karein')}</b>
                {t('Call, chat or WhatsApp. Agree on the time.', 'Call, chat ya WhatsApp karein. Waqt tay karein.')}
              </li>
              <li>
                <b>{t('3. Check it, then pay', '3. Dekh kar paise dein')}</b>
                {t('Pay the owner when you get the vehicle.', 'Jab gaari samne ho tab owner ko paise dein.')}
              </li>
            </ol>
          </div>

          {/* STAY SAFE (.st) */}
          <div className="hh">
            <div>
              <h2>{t('Stay safe', 'Ehtiyat karein')}</h2>
              <p>{t('Check these before you pay.', 'Paise dene se pehle ye zaroor dekhein.')}</p>
            </div>
          </div>
          <div className="st">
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
                {t('All sides, before you drive.', 'Chalanay se pehle charon taraf se.')}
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
          </div>

          {/* ADMIN ANNOUNCEMENT STRIP (.ann) */}
          {annBar.enabled && (annBar.heading || annBar.message || annBar.couponCode) && (
            <div style={{ marginTop: 22 }}>
              <div className="ann">
                {annBar.heading && <b>{annBar.heading}</b>}
                {annBar.message && <p>{annBar.message}</p>}
                {annBar.couponCode && (
                  <button
                    type="button"
                    onClick={handleCopyAnnouncementCoupon}
                  >
                    <span>{`Use code ${annBar.couponCode}`}</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* OWN A CAR, VAN OR TRUCK? (.ow) */}
          <section className="ow">
            <h2>{t('Own a car, van or truck?', 'Aap ke paas gaari, van ya truck hai?')}</h2>
            <p>
              {t(
                'For owners and drivers: post it and customers call you.',
                'Owners aur drivers ke liye: lagayein aur customers seedha call karein.'
              )}
            </p>
            <button
              type="button"
              className="go"
              onClick={() => router.push(partnerPortalInfo.postHref)}
            >
              {t('Post my vehicle', 'Apni gaari lagayein')}
            </button>
            <img src="/vehicles/truck-yellow.webp" alt="" loading="lazy" />
          </section>
        </main>
      </div>

      {/* SLIDE-DOWN STICKY SUMMARY BAR AFTER 330px SCROLL (.cp) */}
      <div className={scrolledPast330 ? 'cp on' : 'cp'}>
        <button type="button" onClick={scrollToTop}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4" />
          </svg>
          {stickySummaryText}
          <span className="e">{t('Change', 'Badlein')}</span>
        </button>
      </div>

      {/* FLOATING BOTTOM TAB BAR (.tb) */}
      <nav className="tb" aria-label="Main">
        <button type="button" className="on" onClick={scrollToTop}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4" />
          </svg>
          {t('Book', 'Book')}
        </button>

        <button
          type="button"
          onClick={() =>
            router.push(
              activeUser ? '/customer?tab=trips' : '/login?returnUrl=%2Fcustomer'
            )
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
          style={{ position: 'relative' }}
          onClick={() =>
            router.push(activeUser ? '/inbox' : '/login?returnUrl=%2Finbox')
          }
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 5h16v11H9l-5 4z" />
          </svg>
          {t('Inbox', 'Inbox')}
          {unreadInboxCount > 0 && (
            <span
              style={{
                position: 'absolute',
                top: 8,
                right: 18,
                width: 8,
                height: 8,
                borderRadius: '50%',
                background: '#FFB020',
              }}
            />
          )}
        </button>

        <button type="button" onClick={() => setOpenPanel('account')}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c1-5 4-7 8-7s7 2 8 7" />
          </svg>
          {t('Profile', 'Profile')}
        </button>
      </nav>

      {/* BOTTOM SHEETS (.sc.x + .bs) */}
      {isSheetOpen && (
        <>
          <button
            type="button"
            className="sc x"
            aria-label={t('Close')}
            onClick={() => {
              setOpenPanel('');
              setMobilePreviewCard(null);
            }}
          />
          <section
            className="bs"
            onPointerDown={(e) => {
              sheetDragStartYRef.current = e.clientY;
            }}
            onPointerUp={(e) => {
              if (sheetDragStartYRef.current === null) return;
              const dy = e.clientY - sheetDragStartYRef.current;
              sheetDragStartYRef.current = null;
              if (dy > 90) {
                setOpenPanel('');
                setMobilePreviewCard(null);
              }
            }}
          >
            <i className="hd" style={{ display: 'block' }} />

            {/* List Picker Sheet (City / Area / Booking / Truck) */}
            {isListSheet && (
              <>
                <h2>{sheetTitle}</h2>
                {openPanel !== 'bk' && openPanel !== 'tr' && (
                  <label className="srq">
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4" />
                    </svg>
                    <input
                      suppressHydrationWarning
                      value={pickerQuery}
                      onChange={(e) => setPickerQuery(e.target.value)}
                      placeholder={
                        openPanel === 'a' || openPanel === 'b'
                          ? t('Search area', 'Ilaqa likhein')
                          : t('Search city', 'Sheher likhein')
                      }
                      aria-label={t('Search')}
                    />
                  </label>
                )}
                <div className="bd">
                  {sheetListOptions.map((opt) => (
                    <button
                      key={opt.label}
                      type="button"
                      className={opt.active ? 'op on' : 'op'}
                      onClick={opt.pick}
                    >
                      <span>
                        {opt.label}
                        {opt.sub ? <small>{opt.sub}</small> : null}
                      </span>
                    </button>
                  ))}
                  {sheetListOptions.length === 0 && (
                    <p className="non">
                      {t('No match. Check the spelling.', 'Kuch nahi mila. Spelling dekhein.')}
                    </p>
                  )}
                </div>
              </>
            )}

            {/* Calendar Sheet */}
            {isCalendarSheet && (
              <>
                <h2>{sheetTitle}</h2>
                <MobileOneMonthCalendar
                  monthOffset={calendarMonthOffset}
                  onPrevMonth={() =>
                    setCalendarMonthOffset((m) => Math.max(0, m - 1))
                  }
                  onNextMonth={() =>
                    setCalendarMonthOffset((m) => Math.min(11, m + 1))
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
                  rangeStartLabel={
                    svcShort === 'drv'
                      ? t('Start', 'Shuru')
                      : t('Pick-up', 'Kab lena hai')
                  }
                  rangeEndLabel={
                    svcShort === 'drv'
                      ? t('End', 'Khatam')
                      : t('Return', 'Wapsi')
                  }
                  rangeStartVal={
                    searchState.pickupDate
                      ? formatIsoDateChip(searchState.pickupDate, t)
                      : t('Tap a day', 'Din dabayein')
                  }
                  rangeEndVal={
                    searchState.returnDate
                      ? formatIsoDateChip(searchState.returnDate, t)
                      : searchState.pickupDate
                      ? t('Tap a day', 'Din dabayein')
                      : t('Not chosen', 'Nahi chuna')
                  }
                  pickingEnd={Boolean(searchState.pickupDate && !searchState.returnDate)}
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
              </>
            )}

            {/* Card Photo Quick-Preview Sheet (.dt) */}
            {openPanel === 'car' && mobilePreviewCard && (
              <div className="dt">
                <div
                  className={`cph${mobilePreviewCard.isRealPhoto ? ' real' : ''}`}
                >
                  {mobilePreviewCard.image ? (
                    <img src={mobilePreviewCard.image} alt="" />
                  ) : null}
                  <em>{mobilePreviewCard.initials}</em>
                  {mobilePreviewCard.isVerified && (
                    <VerifiedSealBadge label={t('Verified', 'Verified')} />
                  )}
                  {mobilePreviewCard.plateMasked && (
                    <div
                      className="np"
                      aria-label={t('Number plate, partly hidden')}
                    >
                      {mobilePreviewCard.plateMasked}
                    </div>
                  )}
                </div>
                <h2>
                  <Link
                    href={mobilePreviewCard.href}
                    onClick={() => setOpenPanel('')}
                    style={{ color: 'inherit', textDecoration: 'none' }}
                  >
                    {mobilePreviewCard.title}
                  </Link>
                </h2>
                <div className="cib">
                  <div className="fx">
                    {mobilePreviewCard.facts.map((f, idx) => (
                      <span key={idx} className="fq">
                        {f}
                      </span>
                    ))}
                  </div>
                  <p className="pcx">
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M12 21s7-6.500 7-12a7 7 0 0 0-14 0c0 5.500 7 12 7 12zM12 11.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5z" />
                    </svg>
                    <b>{mobilePreviewCard.placeLine}</b>
                  </p>
                  <div className="pw2">
                    <div>
                      <strong>{mobilePreviewCard.priceText}</strong>
                      <small>{mobilePreviewCard.unitText}</small>
                    </div>
                    <div className="own">
                      <small>{mobilePreviewCard.ownerLabel}</small>
                      <b>{mobilePreviewCard.ownerName}</b>
                    </div>
                  </div>
                </div>
                <div className="bts">
                  <button
                    type="button"
                    className="b1"
                    onClick={() => handleCallCard(mobilePreviewCard, true)}
                  >
                    <i>
                      <svg viewBox="0 0 24 24" aria-hidden="true">
                        <path d={PHONE_SVG_PATH} />
                      </svg>
                    </i>
                    <b>{t('Call', 'Call')}</b>
                  </button>
                  <a
                    className="b2"
                    href={mobilePreviewCard.whatsappHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => handleWhatsAppCard(mobilePreviewCard)}
                  >
                    <i>
                      <svg className="wa" viewBox="0 0 24 24" aria-hidden="true">
                        <path d={WHATSAPP_SVG_PATH} />
                      </svg>
                    </i>
                    <b>{t('WhatsApp', 'WhatsApp')}</b>
                  </a>
                </div>
                <button
                  type="button"
                  className="go"
                  style={{ marginTop: 10 }}
                  onClick={() => {
                    const href = mobilePreviewCard.href;
                    setOpenPanel('');
                    router.push(href);
                  }}
                >
                  {t('View full details', 'Poori tafseel dekhein')}
                </button>
              </div>
            )}

            {/* Notifications Sheet */}
            {openPanel === 'notif' && (
              <>
                <h2>{sheetTitle}</h2>
                <div className="bd">
                  {!activeUser ? (
                    <div className="ls">
                      <button
                        type="button"
                        onClick={() => {
                          setOpenPanel('');
                          router.push('/login');
                        }}
                      >
                        <div className="g">
                          <b>{t('Sign in to see notifications', 'Notifications ke liye sign in karein')}</b>
                          <small>{t('Your booking & message alerts appear here')}</small>
                        </div>
                      </button>
                    </div>
                  ) : notifications.length === 0 ? (
                    <p className="non">{t('No new notifications right now.')}</p>
                  ) : (
                    <div className="ls">
                      {notifications.slice(0, 10).map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => {
                            setOpenPanel('');
                            if (n.link_url) router.push(n.link_url);
                          }}
                        >
                          <div className="g">
                            <b>{n.title}</b>
                            <small>{n.message}</small>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}

            {/* Account & App Settings Sheet (Matches reference Profile rows) */}
            {openPanel === 'account' && (
              <>
                <h2>{t('Profile', 'Profile')}</h2>
                <div className="bd">
                  <div className="ls" style={{ marginBottom: 10 }}>
                    {activeUser ? (
                      <button
                        type="button"
                        onClick={() => {
                          setOpenPanel('');
                          router.push(partnerPortalInfo.dashboardHref);
                        }}
                      >
                        <span className="ic me">{userInitials || 'ME'}</span>
                        <div className="g">
                          <b>{activeUser.name}</b>
                          <small>{activeUser.phone || activeUser.email}</small>
                        </div>
                        <svg viewBox="0 0 24 24" aria-hidden="true">
                          <path d="M9 5l7 7-7 7" />
                        </svg>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setOpenPanel('');
                          router.push('/login');
                        }}
                      >
                        <svg viewBox="0 0 24 24" aria-hidden="true">
                          <path d="M4 21c1-5 4-7 8-7s7 2 8 7M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z" />
                        </svg>
                        <div className="g">
                          <b>{t('Sign in or create account', 'Sign in ya account banayein')}</b>
                          <small>{t('Manage trips, saved cars & messages')}</small>
                        </div>
                        <svg viewBox="0 0 24 24" aria-hidden="true">
                          <path d="M9 5l7 7-7 7" />
                        </svg>
                      </button>
                    )}
                  </div>

                  <p className="gh">
                    {t('For vehicle owners and drivers', 'Gaari walon aur drivers ke liye')}
                  </p>
                  <div className="ls" style={{ marginBottom: 10 }}>
                    <button
                      type="button"
                      onClick={() => {
                        setOpenPanel('');
                        router.push(partnerPortalInfo.postHref);
                      }}
                    >
                      <svg viewBox="0 0 24 24" aria-hidden="true">
                        <path d="M12 5v14M5 12h14" />
                      </svg>
                      <div className="g">
                        <b>
                          {t(
                            'Post a car, van, route or truck',
                            'Gaari, van, route ya truck lagayein'
                          )}
                        </b>
                      </div>
                      <svg viewBox="0 0 24 24" aria-hidden="true">
                        <path d="M9 5l7 7-7 7" />
                      </svg>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setOpenPanel('');
                        router.push('/subscription');
                      }}
                    >
                      <svg viewBox="0 0 24 24" aria-hidden="true">
                        <path d="M4 7h16v11H4zM4 11h16" />
                      </svg>
                      <div className="g">
                        <b>{t('Plans and prices', 'Plans aur qeemat')}</b>
                      </div>
                      <svg viewBox="0 0 24 24" aria-hidden="true">
                        <path d="M9 5l7 7-7 7" />
                      </svg>
                    </button>
                  </div>

                  <p className="gh">{t('App settings', 'App settings')}</p>
                  <div className="ls" style={{ marginBottom: 10 }}>
                    <button type="button" onClick={toggleLang}>
                      <svg viewBox="0 0 24 24" aria-hidden="true">
                        <path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z" />
                      </svg>
                      <div className="g">
                        <b>{t('Language', 'Zaban')}</b>
                        <small>
                          {lang === 'ur'
                            ? 'Roman Urdu, tap for English'
                            : t('English, tap for Urdu', 'Urdu, English ke liye dabayein')}
                        </small>
                      </div>
                      <svg viewBox="0 0 24 24" aria-hidden="true">
                        <path d="M9 5l7 7-7 7" />
                      </svg>
                    </button>

                    <button type="button" role="switch" aria-checked={isDark} onClick={toggleTheme}>
                      <svg viewBox="0 0 24 24" aria-hidden="true">
                        <path d="M20 14.500A8.500 8.500 0 0 1 9.500 4 8.500 8.500 0 1 0 20 14.500z" />
                      </svg>
                      <div className="g">
                        <b>{t('Dark mode', 'Dark mode')}</b>
                        <small>
                          {isDark
                            ? t('On, easy at night', 'Chalu, raat ke liye asaan')
                            : t('Off', 'Band')}
                        </small>
                      </div>
                      <span className="swt">
                        <i />
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setOpenPanel('');
                        router.push('/help');
                      }}
                    >
                      <svg viewBox="0 0 24 24" aria-hidden="true">
                        <path d="M9 9a3 3 0 1 1 4 3c-1 .5-1 1-1 2M12 17.500v.1M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z" />
                      </svg>
                      <div className="g">
                        <b>{t('Help centre', 'Help centre')}</b>
                        <small>{`${country?.name || 'Pakistan'}, ${currency.symbol} ${currency.code}`}</small>
                      </div>
                      <svg viewBox="0 0 24 24" aria-hidden="true">
                        <path d="M9 5l7 7-7 7" />
                      </svg>
                    </button>

                    {activeUser && (
                      <button type="button" onClick={handleSignOut}>
                        <div className="g">
                          <b style={{ color: '#C22F45' }}>{t('Sign out', 'Sign out')}</b>
                        </div>
                      </button>
                    )}
                  </div>
                </div>
              </>
            )}
          </section>
        </>
      )}

      <HomeToast message={toastMessage} />
    </div>
  );
}

