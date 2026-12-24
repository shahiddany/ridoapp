export type RidoSearchService =
  | 'RENT_CAR'
  | 'HIRE_DRIVER'
  | 'CITY_TO_CITY'
  | 'PICK_DROP'
  | 'MOVERS';

export interface UnifiedSearchState {
  service: RidoSearchService;
  city: string;                // 'ALL' or city name e.g. 'Karachi'
  pickupDate: string;          // YYYY-MM-DD or ''
  returnDate: string;          // YYYY-MM-DD or ''
  driverMode: 'SELF_DRIVE' | 'WITH_DRIVER' | 'ALL';
  vehicleCategory: string;     // 'ALL' | 'Sedan' | 'SUV' | 'Hatchback' | 'Luxury' | 'Van'
  keyword: string;             // Specific car model e.g. 'Alto', 'Corolla', 'Sportage'
  // City to City
  fromCity: string;
  toCity: string;
  bookingMode: 'SEAT' | 'FULL_VEHICLE';
  seats: number;
  // Pick & Drop
  shuttlePurpose: 'ALL' | 'SCHOOL' | 'COLLEGE' | 'OFFICE' | 'WOMEN_ONLY';
  pickupArea: string;
  dropArea: string;
  // Movers
  truckSize: string;           // 'ALL' | 'Loader' | 'Ravi' | 'Shehzore' | 'Mazda' | 'Container'
  distanceKm: number;
  helpers: number;
}

export interface ParsedNaturalSearchResult {
  patch: Partial<UnifiedSearchState>;
  changedFields: string[];
  matchedCount: number;
}

const KNOWN_CITIES = [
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
  'Sukkur',
  'Bahawalpur',
  'Abbottabad',
  'Murree',
  'Gwadar',
  'Mardan',
  'Swat',
  'Sargodha',
  'Mirpur',
  'Muzaffarabad',
  'Gilgit',
  'Skardu',
  'Dubai',
  'London',
  'Berlin',
];

const KNOWN_AREAS = [
  'Clifton',
  'DHA',
  'Defence',
  'Gulshan',
  'Gulistan-e-Johar',
  'Johar',
  'Malir',
  'Saddar',
  'PECHS',
  'Nazimabad',
  'North Nazimabad',
  'Korangi',
  'SITE',
  'Bahria Town',
  'Gulberg',
  'Model Town',
  'Johar Town',
  'F-6',
  'F-7',
  'F-8',
  'F-10',
  'F-11',
  'G-9',
  'G-11',
  'Blue Area',
  'Sohrab Goth',
  'Latifabad',
];

const CAR_MODELS: Array<{ match: RegExp; model: string; category?: string }> = [
  { match: /\balto\b/i, model: 'Alto', category: 'Hatchback' },
  { match: /\bcultus\b/i, model: 'Cultus', category: 'Hatchback' },
  { match: /\bwagon\s*r\b/i, model: 'Wagon R', category: 'Hatchback' },
  { match: /\bswift\b/i, model: 'Swift', category: 'Hatchback' },
  { match: /\bmira\b/i, model: 'Mira', category: 'Hatchback' },
  { match: /\byaris\b/i, model: 'Yaris', category: 'Sedan' },
  { match: /\bcorolla\b/i, model: 'Corolla', category: 'Sedan' },
  { match: /\bcivic\b/i, model: 'Civic', category: 'Sedan' },
  { match: /\bcity\b/i, model: 'Honda City', category: 'Sedan' },
  { match: /\belantra\b/i, model: 'Elantra', category: 'Sedan' },
  { match: /\bsonata\b/i, model: 'Sonata', category: 'Luxury' },
  { match: /\bsportage\b/i, model: 'Sportage', category: 'SUV' },
  { match: /\btucson\b/i, model: 'Tucson', category: 'SUV' },
  { match: /\bhaval\b/i, model: 'Haval', category: 'SUV' },
  { match: /\bfortuner\b/i, model: 'Fortuner', category: 'SUV' },
  { match: /\bprado\b/i, model: 'Prado', category: 'SUV' },
  { match: /\brevo\b|\bhilux\b/i, model: 'Revo', category: 'SUV' },
  { match: /\bland\s*cruiser\b|\bv8\b/i, model: 'Land Cruiser', category: 'Luxury' },
  { match: /\bhiace\b|\bgrand\s*cabin\b/i, model: 'HiAce', category: 'Van' },
  { match: /\bcoaster\b/i, model: 'Coaster', category: 'Van' },
  { match: /\bapv\b|\bbolan\b/i, model: 'APV', category: 'Van' },
];

const MONTHS_MAP: Record<string, number> = {
  jan: 0, january: 0,
  feb: 1, february: 1,
  mar: 2, march: 2,
  apr: 3, april: 3,
  may: 4,
  jun: 5, june: 5,
  jul: 6, july: 6,
  aug: 7, august: 7,
  sep: 8, sept: 8, september: 8,
  oct: 9, october: 9,
  nov: 10, november: 10,
  dec: 11, december: 11,
};

const WEEKDAYS_MAP: Record<string, number> = {
  sunday: 0, sun: 0, itwar: 0,
  monday: 1, mon: 1, peer: 1,
  tuesday: 2, tue: 2, mangal: 2,
  wednesday: 3, wed: 3, budh: 3,
  thursday: 4, thu: 4, jumeraat: 4,
  friday: 5, fri: 5, jumma: 5, juma: 5,
  saturday: 6, sat: 6, hafta: 6,
};

function toIso(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function addDays(baseIso: string, delta: number): string {
  const d = new Date(`${baseIso}T00:00:00`);
  d.setDate(d.getDate() + delta);
  return toIso(d);
}

function parseExplicitDateToken(token: string, now: Date): string | null {
  const clean = token.trim().toLowerCase();
  if (/\b(today|aaj)\b/.test(clean)) return toIso(now);
  if (/\b(tomorrow|tommorow|tmrw|kal)\b/.test(clean)) {
    const d = new Date(now);
    d.setDate(d.getDate() + 1);
    return toIso(d);
  }
  if (/\b(day after tomorrow|parson|parso)\b/.test(clean)) {
    const d = new Date(now);
    d.setDate(d.getDate() + 2);
    return toIso(d);
  }

  // ISO YYYY-MM-DD
  const isoM = clean.match(/\b(20\d{2})-(\d{1,2})-(\d{1,2})\b/);
  if (isoM) {
    return toIso(new Date(Number(isoM[1]), Number(isoM[2]) - 1, Number(isoM[3])));
  }

  // "28 dec" or "dec 28"
  const dm =
    clean.match(/\b(\d{1,2})(?:st|nd|rd|th)?\s+(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b/i) ||
    clean.match(/\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+(\d{1,2})(?:st|nd|rd|th)?\b/i);
  if (dm) {
    const isDayFirst = /^\d/.test(dm[1]);
    const dayNum = Number(isDayFirst ? dm[1] : dm[2]);
    const monStr = (isDayFirst ? dm[2] : dm[1]).toLowerCase();
    const monthIdx = MONTHS_MAP[monStr];
    if (monthIdx !== undefined && dayNum >= 1 && dayNum <= 31) {
      let yr = now.getFullYear();
      const candidate = new Date(yr, monthIdx, dayNum);
      const todayMid = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      if (candidate < todayMid) yr += 1;
      return toIso(new Date(yr, monthIdx, dayNum));
    }
  }

  // Weekday name e.g. "friday", "jumma"
  for (const [wName, wIdx] of Object.entries(WEEKDAYS_MAP)) {
    if (new RegExp(`\\b${wName}\\b`, 'i').test(clean)) {
      const cur = now.getDay();
      let diff = (wIdx - cur + 7) % 7;
      if (diff === 0) diff = 7;
      const d = new Date(now);
      d.setDate(d.getDate() + diff);
      return toIso(d);
    }
  }

  return null;
}

/**
 * Deterministic 0ms browser-side natural language parser for English + Roman Urdu across all 5 GoRido services.
 * Examples handled:
 * - "I need car in karachi from tommorow to 28 dec"
 * - "need SUV in Lahore from tomorrow for 2 days with driver"
 * - "Alto kal 3 din self drive"
 * - "kal Hyderabad 2 log" / "Lahore se Islamabad Friday whole car"
 * - "Malir se Clifton school van"
 * - "shifting Mazda 30 km 3 helpers in Karachi"
 */
export function parseNaturalSearchInput(
  rawInput: string,
  currentState: UnifiedSearchState
): ParsedNaturalSearchResult {
  const text = rawInput.trim();
  if (!text) return { patch: {}, changedFields: [], matchedCount: 0 };

  const lower = text.toLowerCase();
  const now = new Date();
  const todayIso = toIso(now);
  const patch: Partial<UnifiedSearchState> = {};
  const changed = new Set<string>();

  // 1. Detect Service switch intent if explicit
  let targetService: RidoSearchService = currentState.service;
  if (/\b(shift|shifting|mover|movers|shehzore|mazda|loader|container|saman|ghar shift|mazdoor|helper|helpers|truck)\b/i.test(lower)) {
    targetService = 'MOVERS';
  } else if (/\b(school|office|university|college|pick\s*&?\s*drop|shuttle|monthly van)\b/i.test(lower)) {
    targetService = 'PICK_DROP';
  } else if (
    /\b(seat|seats|log|passengers|intercity|city to city|whole car|puri gaari)\b/i.test(lower) ||
    /\b([a-z]+)\s+(?:to|se)\s+([a-z]+)\b/i.test(lower)
  ) {
    // Check if both sides of "to/se" are cities vs areas
    const routeMatch = text.match(/\b([A-Za-z\-]+)\s+(?:to|se)\s+([A-Za-z\-]+)\b/i);
    if (routeMatch) {
      const aCity = KNOWN_CITIES.find((c) => c.toLowerCase() === routeMatch[1].toLowerCase());
      const bCity = KNOWN_CITIES.find((c) => c.toLowerCase() === routeMatch[2].toLowerCase());
      const aArea = KNOWN_AREAS.find((a) => a.toLowerCase() === routeMatch[1].toLowerCase());
      const bArea = KNOWN_AREAS.find((a) => a.toLowerCase() === routeMatch[2].toLowerCase());
      if (aCity && bCity) {
        targetService = 'CITY_TO_CITY';
        patch.fromCity = aCity;
        patch.toCity = bCity;
        changed.add('fromCity');
        changed.add('toCity');
      } else if (aArea || bArea) {
        targetService = 'PICK_DROP';
        if (aArea) {
          patch.pickupArea = aArea;
          changed.add('pickupArea');
        }
        if (bArea) {
          patch.dropArea = bArea;
          changed.add('dropArea');
        }
      }
    } else if (/\b(seat|seats|log|passengers|whole car|puri gaari)\b/i.test(lower)) {
      targetService = 'CITY_TO_CITY';
    }
  } else if (
    /\b(hire a driver|need a driver|need driver|driver chahiye|chauffeur|captain)\b/i.test(lower) &&
    !/\b(with a? ?driver|driver ke saath|without driver)\b/i.test(lower)
  ) {
    targetService = 'HIRE_DRIVER';
  } else if (/\b(car|gaari|gari|rent|sedan|suv|hatchback|luxury)\b/i.test(lower)) {
    targetService = 'RENT_CAR';
  }

  if (targetService !== currentState.service) {
    patch.service = targetService;
    changed.add('service');
  }

  // 2. Cities extraction
  const matchedCities: string[] = [];
  for (const city of KNOWN_CITIES) {
    if (new RegExp(`\\b${city}\\b`, 'i').test(text)) {
      matchedCities.push(city);
    }
  }

  if (targetService === 'CITY_TO_CITY') {
    if (!patch.fromCity && matchedCities.length >= 2) {
      patch.fromCity = matchedCities[0];
      patch.toCity = matchedCities[1];
      changed.add('fromCity');
      changed.add('toCity');
    } else if (!patch.toCity && matchedCities.length === 1) {
      if (currentState.fromCity && currentState.fromCity.toLowerCase() !== matchedCities[0].toLowerCase()) {
        patch.toCity = matchedCities[0];
        changed.add('toCity');
      } else {
        patch.fromCity = matchedCities[0];
        changed.add('fromCity');
      }
    }
  } else if (matchedCities.length >= 1) {
    patch.city = matchedCities[0];
    changed.add('city');
  }

  // 3. Areas for Pick & Drop if not already set
  if (targetService === 'PICK_DROP' && !patch.pickupArea && !patch.dropArea) {
    const matchedAreas = KNOWN_AREAS.filter((a) => new RegExp(`\\b${a}\\b`, 'i').test(text));
    if (matchedAreas.length >= 2) {
      patch.pickupArea = matchedAreas[0];
      patch.dropArea = matchedAreas[1];
      changed.add('pickupArea');
      changed.add('dropArea');
    } else if (matchedAreas.length === 1) {
      patch.pickupArea = matchedAreas[0];
      changed.add('pickupArea');
    }
  }

  // 4. Date Range & Duration ("from tomorrow to 28 dec", "till 30 dec", "for 2 days", "3 din", "1 week")
  let startIso: string | null = null;
  let endIso: string | null = null;

  const fromToMatch = lower.match(
    /\bfrom\s+([a-z0-9\-\s]{3,20}?)\s+(?:to|till|until|-)\s+([a-z0-9\-\s]{3,20})\b/i
  );
  if (fromToMatch) {
    startIso = parseExplicitDateToken(fromToMatch[1], now);
    endIso = parseExplicitDateToken(fromToMatch[2], now);
  }

  if (!startIso) {
    const tillOnlyMatch = lower.match(/\b(?:till|until|to)\s+([a-z0-9\-\s]{3,18})\b/i);
    const parsedStart = parseExplicitDateToken(lower, now);
    if (parsedStart) {
      startIso = parsedStart;
    }
    if (tillOnlyMatch) {
      const parsedTill = parseExplicitDateToken(tillOnlyMatch[1], now);
      if (parsedTill && (!startIso || parsedTill >= startIso)) {
        if (!startIso) startIso = todayIso;
        endIso = parsedTill;
      }
    }
  }

  // Duration count ("1 day", "2 days", "3 din", "a week", "hafta", "month", "mahina")
  let durationDays: number | null = null;
  const daysMatch = lower.match(/\b(\d{1,2})\s*(?:day|days|din|d)\b/i);
  if (daysMatch) {
    durationDays = Math.max(1, Math.min(60, Number(daysMatch[1])));
  } else if (/\b(a week|1 week|one week|hafta|aik hafta)\b/i.test(lower)) {
    durationDays = 7;
  } else if (/\b(a month|1 month|one month|mahina|aik mahina)\b/i.test(lower)) {
    durationDays = 30;
  }

  if (startIso || durationDays !== null) {
    const effectiveStart = startIso || currentState.pickupDate || addDays(todayIso, 1);
    patch.pickupDate = effectiveStart;
    changed.add('pickupDate');

    if (endIso && endIso > effectiveStart) {
      patch.returnDate = endIso;
      changed.add('returnDate');
    } else if (durationDays !== null) {
      patch.returnDate = addDays(effectiveStart, durationDays);
      changed.add('returnDate');
    } else if (!currentState.returnDate || currentState.returnDate <= effectiveStart) {
      patch.returnDate = addDays(effectiveStart, 1);
      changed.add('returnDate');
    }
  }

  // 5. Self-drive vs With driver
  if (/\b(with a? ?driver|driver ke saath|driver k sath|with chauffeur|with captain)\b/i.test(lower)) {
    patch.driverMode = 'WITH_DRIVER';
    changed.add('driverMode');
  } else if (/\b(self[\s\-]?drive|without driver|i will drive|khud|bina driver)\b/i.test(lower)) {
    patch.driverMode = 'SELF_DRIVE';
    changed.add('driverMode');
  }

  // 6. Car Model & Body Category
  for (const cm of CAR_MODELS) {
    if (cm.match.test(text)) {
      patch.keyword = cm.model;
      changed.add('keyword');
      if (cm.category) {
        patch.vehicleCategory = cm.category;
        changed.add('vehicleCategory');
      }
      break;
    }
  }
  if (!patch.vehicleCategory) {
    if (/\bsuv\b|\b4x4\b|\bjeep\b/i.test(lower)) {
      patch.vehicleCategory = 'SUV';
      changed.add('vehicleCategory');
    } else if (/\bsedan\b/i.test(lower)) {
      patch.vehicleCategory = 'Sedan';
      changed.add('vehicleCategory');
    } else if (/\bhatchback\b|\bsmall car\b|\beconomy\b/i.test(lower)) {
      patch.vehicleCategory = 'Hatchback';
      changed.add('vehicleCategory');
    } else if (/\bluxury\b|\bwedding\b|\bvip\b/i.test(lower)) {
      patch.vehicleCategory = 'Luxury';
      changed.add('vehicleCategory');
    } else if (/\bvan\b/i.test(lower) && targetService === 'RENT_CAR') {
      patch.vehicleCategory = 'Van';
      changed.add('vehicleCategory');
    }
  }

  // 7. City-to-City Seats / Full Car
  if (/\b(whole car|full car|puri gaari|private car)\b/i.test(lower)) {
    patch.bookingMode = 'FULL_VEHICLE';
    changed.add('bookingMode');
  } else if (/\b(by seat|per seat|aik seat|seat)\b/i.test(lower)) {
    patch.bookingMode = 'SEAT';
    changed.add('bookingMode');
  }
  const seatsMatch = lower.match(/\b(\d{1,2})\s*(?:people|person|persons|log|banday|seats?|passengers?)\b/i);
  if (seatsMatch) {
    patch.seats = Math.max(1, Math.min(14, Number(seatsMatch[1])));
    changed.add('seats');
  }

  // 8. Pick & Drop School / Office
  if (/\b(school|college|university|student)\b/i.test(lower)) {
    patch.shuttlePurpose = 'SCHOOL';
    changed.add('shuttlePurpose');
  } else if (/\b(office|work|job|daftar)\b/i.test(lower)) {
    patch.shuttlePurpose = 'OFFICE';
    changed.add('shuttlePurpose');
  }

  // 9. Movers Truck Size, Distance (km), Helpers
  if (/\bloader\b|\brickshaw\b/i.test(lower)) {
    patch.truckSize = 'Loader';
    changed.add('truckSize');
  } else if (/\bravi\b|\bsuzuki pickup\b/i.test(lower)) {
    patch.truckSize = 'Ravi';
    changed.add('truckSize');
  } else if (/\bshehzore\b|\bshahzore\b/i.test(lower)) {
    patch.truckSize = 'Shehzore';
    changed.add('truckSize');
  } else if (/\bmazda\b/i.test(lower)) {
    patch.truckSize = 'Mazda';
    changed.add('truckSize');
  } else if (/\bcontainer\b/i.test(lower)) {
    patch.truckSize = 'Container';
    changed.add('truckSize');
  }

  const kmMatch = lower.match(/\b(\d{1,3})\s*km\b/i);
  if (kmMatch) {
    patch.distanceKm = Math.max(1, Math.min(500, Number(kmMatch[1])));
    changed.add('distanceKm');
  }

  const helperMatch = lower.match(/\b(\d{1,2})\s*(?:helpers?|mazdoors?|labour|labor|men)\b/i);
  if (helperMatch) {
    patch.helpers = Math.max(0, Math.min(12, Number(helperMatch[1])));
    changed.add('helpers');
  }

  const changedFields = Array.from(changed);
  return {
    patch,
    changedFields,
    matchedCount: changedFields.length,
  };
}

/**
 * Checks if a listing's `unavailable_dates` overlaps with `[pickupIso, returnIso)`.
 */
export function isListingBookedOnDates(
  unavailableDates: unknown,
  pickupIso?: string,
  returnIso?: string
): boolean {
  if (!pickupIso) return false;
  if (!Array.isArray(unavailableDates) || unavailableDates.length === 0) return false;

  const endIso = returnIso && returnIso >= pickupIso ? returnIso : pickupIso;
  const blockedSet = new Set(
    unavailableDates
      .map((d) => String(d || '').slice(0, 10))
      .filter((s) => /^\d{4}-\d{2}-\d{2}$/.test(s))
  );
  if (blockedSet.size === 0) return false;

  let cursor = pickupIso;
  let guard = 0;
  while (cursor <= endIso && guard < 90) {
    if (blockedSet.has(cursor)) {
      // Allow return day itself if range > 0 days unless pickup === return
      if (cursor === endIso && endIso > pickupIso) break;
      return true;
    }
    cursor = addDays(cursor, 1);
    guard++;
  }
  return false;
}
