import { getCountryCitiesList } from '@/data/countries';

export interface VehicleCardItem {
  id: string;
  name: string;
  price: string;
  priceNum: number;
  specs: string;
  owner: string;
  city: string;
  tint: string;
  image: string;
  category: 'Sedans' | 'SUVs & 4x4' | 'Luxury' | 'Vans & Hiace' | 'Economy';
  contacted?: string;
  phone: string;
  whatsapp: string;
  rating: number;
  blockedDates?: string[];
}

export interface DriverCardItem {
  id: string;
  name: string;
  initials: string;
  tint: string;
  exp: string;
  city: string;
  avail: 'Available' | 'Busy' | 'Offline';
  langs: string;
  city12: string;
  city12Num: number;
  out: string;
  monthly: string;
  tags: string[];
  police: boolean;
  category: 'Daily City' | 'Outstation' | 'Monthly' | 'VIP Executive';
  phone: string;
  whatsapp: string;
  contacted?: string;
  cnic?: string; // Verified NADRA CNIC: e.g. '35201-2123456-1'
  licenseNumber?: string; // Verified Driving Licence: e.g. 'LHR-DL-98210'
  rating: number;
  blockedDates?: string[];
}

export interface CityRideItem {
  id: string;
  op: string;
  car: string;
  fromCity: string;
  toCity: string;
  bag: string;
  time: string;
  duration: string;
  one: number;
  ret: number;
  ver: boolean;
  tags: string[];
  category: string;
  phone: string;
  whatsapp: string;
  contacted?: string;
  // Seat Sharing & Private Booking Options
  rideType?: 'SEAT_SHARING' | 'FULL_CAR' | 'BOTH';
  availableSeats?: number;
  totalSeats?: number;
  pricePerSeat?: number;
  departureDate?: string;
  departureTime?: string;
  pickupPoint?: string;
  dropPoint?: string;
  rating: number;
  blockedDates?: string[];
}

export interface ShuttleItem {
  id: string;
  providerId?: string;
  routeName?: string;
  pickupStops?: string[];
  dropoffStops?: string[];
  op: string;
  city: string;
  from: string;
  to: string;
  stops?: string[];
  timing?: string;
  tint?: string;
  ver?: boolean;
  pick: string;
  back: string;
  van: string;
  days: string;
  seats: number;
  total: number;
  fare: string;
  fareNum: number;
  tags: string[];
  category: string;
  phone: string;
  whatsapp: string;
  contacted?: string;
  rating: number;
  blockedDates?: string[];
}

export interface MoverItem {
  id: string;
  providerId?: string;
  serviceScope?: string;
  vehicleSizeTier?: string;
  maxHelpers?: number;
  name: string;
  city: string;
  trucks: string;
  base: string;
  baseNum: number;
  km: string;
  helper: string;
  tags: string[];
  category: string;
  phone: string;
  whatsapp: string;
  contacted?: string;
  rating: number;
  tint?: string;
  blockedDates?: string[];
}

export const SERVICE_CATEGORIES: Record<number, string[]> = {
  0: ['All cars', 'Sedans', 'SUVs & 4x4', 'Luxury', 'Vans & Hiace', 'Economy'],
  1: ['All drivers', 'Daily City', 'Outstation', 'Monthly', 'VIP Executive'],
  2: [
    'All routes',
    'Seat Sharing (Carpool)',
    'Private Car (Full Vehicle)',
    'Sedans (4 seats)',
    'Hiace (12-14 seats)',
    'SUVs & Fortuner',
  ],
  3: ['All shuttles', 'School & College', 'Corporate Office', 'Girls Only', 'Executive Vanpool'],
  4: ['All movers', 'Suzuki Ravi (Mini)', 'Shehzore (2.5 Ton)', 'Mazda (14-17ft)', 'Office Relocation'],
};

export const MAJOR_HUBS = [
  'Karachi',
  'Lahore',
  'Islamabad',
  'Rawalpindi',
  'Peshawar',
  'Multan',
  'Faisalabad',
] as const;

export const INTERCITY_CITIES: string[] = getCountryCitiesList('PK');

export interface CityOption {
  name: string;
  tint: string;
  isFamous?: boolean;
  isPartnerCity?: boolean;
}

// 7 Famous Major Hub Cities in Priority Order (Karachi first, Hyderabad, Lahore, Islamabad, Multan, Faisalabad, Peshawar)
export const FAMOUS_PAKISTAN_CITIES: CityOption[] = [
  { name: 'Karachi', tint: '#DDE3EF', isFamous: true },
  { name: 'Hyderabad', tint: '#F4F6FA', isFamous: true },
  { name: 'Lahore', tint: '#F3E6D3', isFamous: true },
  { name: 'Islamabad', tint: '#DDE6F3', isFamous: true },
  { name: 'Multan', tint: '#F2E4DC', isFamous: true },
  { name: 'Faisalabad', tint: '#E5ECE3', isFamous: true },
  { name: 'Peshawar', tint: '#F1E9DF', isFamous: true },
];

export const formatShortDate = (dateStr: string) => {
  if (!dateStr) return '';
  try {
    const parts = dateStr.split('-');
    if (parts.length === 3) {
      const year = parseInt(parts[0], 10);
      const month = parseInt(parts[1], 10) - 1;
      const day = parseInt(parts[2], 10);
      const d = new Date(year, month, day);
      return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
    }
  } catch (e) {}
  return dateStr;
};

// 1. CAR RENTAL FLEET
export const CARS_DATA: VehicleCardItem[] = [];

// 2. CHAUFFEURS & DRIVERS
export const DRIVERS_DATA: DriverCardItem[] = [];

// 3. INTERCITY CITY-TO-CITY RIDES
export const CITY_RIDES_DATA: CityRideItem[] = [];

// Helper functions for Lister-added custom intercity rides
export function getCustomCityRides(): CityRideItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem('safarpk_custom_city_rides');
    return raw ? JSON.parse(raw) : [];
  } catch (e) {
    return [];
  }
}

export function saveCustomCityRide(ride: CityRideItem): void {
  if (typeof window === 'undefined') return;
  try {
    const existing = getCustomCityRides();
    const sanitizedRide: CityRideItem = {
      ...ride,
      rating: typeof ride.rating === 'number' ? ride.rating : 4.8,
    };
    const updated = [sanitizedRide, ...existing.filter((r) => r.id !== ride.id)];
    localStorage.setItem('safarpk_custom_city_rides', JSON.stringify(updated));
    window.dispatchEvent(new Event('safarpk_city_rides_updated'));
  } catch (e) {}
}

export function deleteCustomCityRide(id: string): void {
  if (typeof window === 'undefined') return;
  try {
    const existing = getCustomCityRides();
    const updated = existing.filter((r) => r.id !== id);
    localStorage.setItem('safarpk_custom_city_rides', JSON.stringify(updated));
    window.dispatchEvent(new Event('safarpk_city_rides_updated'));
  } catch (e) {}
}

// 4. PICK & DROP COMMUTER SHUTTLES
export const CITY_COMMUTE_AREAS: Record<string, string[]> = {
  Karachi: [
    'Gulshan-e-Iqbal',
    'Clifton',
    'DHA (Defence)',
    'Gulistan-e-Johar',
    'I.I. Chundrigar Road',
    'Saddar',
    'North Nazimabad',
    'Malir Cantt',
    'Shahrah-e-Faisal',
    'Federal B Area (FB Area)',
    'Korangi Industrial Area',
    'Bahria Town Karachi',
    'Karachi University / NED',
    'Airport / Star Gate',
    'NIPA',
    'Hassan Square',
    'Tower / Kemari',
    'Nazimabad',
    'PECHS',
    'Gulshan-e-Hadeed',
  ],
  Lahore: [
    'DHA Phase 5 & 6',
    'Gulberg III',
    'Johar Town',
    'Model Town',
    'Bahria Town Lahore',
    'Canal Road',
    'Wapda Town',
    'Faisal Town',
    'Mall Road',
    'Kalma Chowk / IT Park',
    'Cavalry Ground',
    'Thokar Niaz Baig',
    'Punjab University Campus',
    'Allama Iqbal Town',
    'Shadman',
  ],
  Islamabad: [
    'Blue Area',
    'F-10 / F-11 Markaz',
    'F-8 Markaz',
    'F-6 / F-7 Markaz',
    'G-10 / G-11 Markaz',
    'Pak Secretariat',
    'I-8 Markaz',
    'NUST H-12',
    'DHA Phase 2 Islamabad',
    'Bahria Town Phase 1-8',
    'Zero Point',
    'FAST / H-9',
  ],
  Rawalpindi: [
    'Saddar Rawalpindi',
    'Chandni Chowk / Murree Rd',
    'Faizabad Interchange',
    'Adyala Road',
    'Bahria Town Rawalpindi',
    'Chaklala Scheme 3',
    'Peshawar Road',
    'Westridge',
  ],
  Faisalabad: [
    'Kohinoor City',
    'D-Ground People’s Colony',
    'Khurrianwala Industrial Zone',
    'Clock Tower Bazaar',
    'Canal Road',
    'University of Agriculture',
  ],
  Peshawar: [
    'Hayatabad Phase 3',
    'University Town',
    'Saddar Peshawar',
    'Khyber Medical University',
    'Warsak Road',
    'Ring Road',
  ],
};

// 5. RESIDENTIAL & COMMERCIAL HOME SHIFTING AREAS (MOVERS)
export const CITY_MOVERS_AREAS: Record<string, string[]> = {
  Karachi: [
    'DHA (Defence Phases 1-8)',
    'Clifton (Blocks 1-9)',
    'Gulshan-e-Iqbal',
    'Gulistan-e-Johar',
    'PECHS (Blocks 2, 6)',
    'Bahria Town Karachi',
    'North Nazimabad',
    'Malir Cantt',
    'Saddar & Preedy',
    'Federal B Area (FB Area)',
    'KDA Scheme 1',
    'Askari 4 & 5',
    'Scheme 33',
    'Korangi Industrial Area',
    'Nazimabad',
    'Shahrah-e-Faisal',
  ],
  Lahore: [
    'DHA (Phases 1 - 9)',
    'Gulberg (I - III)',
    'Bahria Town',
    'Johar Town',
    'Model Town',
    'Lahore Cantt & Askari',
    'WAPDA Town',
    'Faisal Town',
    'Garden Town',
    'Lake City',
    'Valencia Town',
    'Allama Iqbal Town',
    'Cavalry Ground',
  ],
  Islamabad: [
    'DHA Islamabad (Phases 1-5)',
    'Bahria Town (Phases 1-8)',
    'Sector F-6, F-7, F-8',
    'Sector E-7, E-11',
    'Sector G-10, G-11, G-13',
    'Sector I-8, I-9',
    'PWD & Pakistan Town',
    'Bani Gala',
    'Chak Shahzad',
    'Blue Area',
  ],
  Rawalpindi: [
    'Saddar Rawalpindi',
    'Bahria Town Rawalpindi',
    'Chaklala Scheme III',
    'Westridge',
    'Askari 14',
    'Adyala Road',
    'Satellite Town',
    'Gulraiz Housing',
  ],
  Faisalabad: [
    'DHA Faisalabad',
    'Madina Town',
    'People’s Colony',
    'Kohinoor City',
    'Canal Road',
    'Civil Lines',
    'Samanabad',
  ],
  Peshawar: [
    'Hayatabad',
    'University Town',
    'Peshawar Cantt',
    'Warsak Road',
    'Regi Model Town',
    'Gulbahar',
  ],
  Multan: [
    'DHA Multan',
    'Cantt Multan',
    'Bosan Road',
    'Gulgasht Colony',
    'Model Town Multan',
    'WAPDA Town',
  ],
  Hyderabad: [
    'Latifabad',
    'Qasimabad',
    'Defence Hyderabad',
    'Citizen Colony',
    'Saddar Hyderabad',
  ],
};

/**
 * Normalize text into alphanumeric tokens (drops hyphens, dots, parens, extra spaces)
 * and strips common Urdu/Pakistani area connector particles ('e', 'ul', 'phase', 'block', 'sector')
 * when matching multi-word partial queries like "Gulshan Iqbal", "Nazimabad", or "DHA 6".
 */
export function normalizeAreaSearchText(raw: string): string {
  return String(raw || '')
    .toLowerCase()
    .replace(/[-–—/.,()']/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function areaQueryMatchesStopText(query: string, candidateText: string): boolean {
  const normQuery = normalizeAreaSearchText(query);
  if (!normQuery) return true;
  const normCandidate = normalizeAreaSearchText(candidateText);
  if (!normCandidate) return false;

  // Direct substring match after punctuation normalization
  if (normCandidate.includes(normQuery) || normQuery.includes(normCandidate)) {
    return true;
  }

  // Tokenized in-between word match: every meaningful query word appears anywhere inside candidateText
  const connectorWords = new Set(['e', 'i', 'o', 'ul', 'al', 'to', 'and', '&']);
  const tokens = normQuery
    .split(' ')
    .filter((tok) => tok.length > 0 && !connectorWords.has(tok));
  if (tokens.length === 0) return false;

  return tokens.every((tok) => normCandidate.includes(tok));
}

export function getShuttleCorridorTexts(shuttle: ShuttleItem): string[] {
  const rawList: string[] = [
    shuttle.from,
    ...(shuttle.pickupStops || []),
    ...(shuttle.stops || []),
    ...(shuttle.dropoffStops || []),
    shuttle.to,
    shuttle.routeName || '',
  ].filter((s): s is string => typeof s === 'string' && s.trim().length > 0);
  return Array.from(new Set(rawList));
}

export function shuttleMatchesAreaPoint(shuttle: ShuttleItem, pointQuery?: string): boolean {
  const cleanPoint = (pointQuery || '').trim();
  if (!cleanPoint) return true;
  const stops = getShuttleCorridorTexts(shuttle);
  if (stops.some((stop) => areaQueryMatchesStopText(cleanPoint, stop))) {
    return true;
  }
  // Also allow multi-stop combined text match if user typed e.g. "North Nazimabad Block H"
  const joinedCorridor = stops.join(' ');
  return areaQueryMatchesStopText(cleanPoint, joinedCorridor);
}

export function matchesShuttleRoute(
  shuttle: ShuttleItem,
  fromQuery?: string,
  toQuery?: string,
  cityQuery?: string
): boolean {
  if (cityQuery && cityQuery.trim() && cityQuery !== 'All Cities' && cityQuery !== 'All') {
    const qCity = normalizeAreaSearchText(cityQuery);
    const sCity = normalizeAreaSearchText(shuttle.city);
    if (!sCity.includes(qCity) && !qCity.includes(sCity)) {
      return false;
    }
  }

  const cleanFrom = (fromQuery || '').trim();
  const cleanTo = (toQuery || '').trim();

  if (!cleanFrom && !cleanTo) return true;

  // Same-provider both-side match: BOTH pickup AND dropoff must be served by this single provider route
  if (cleanFrom && cleanTo) {
    return shuttleMatchesAreaPoint(shuttle, cleanFrom) && shuttleMatchesAreaPoint(shuttle, cleanTo);
  }

  if (cleanFrom) {
    return shuttleMatchesAreaPoint(shuttle, cleanFrom);
  }

  if (cleanTo) {
    return shuttleMatchesAreaPoint(shuttle, cleanTo);
  }

  return true;
}

export const SHUTTLES_DATA: ShuttleItem[] = [];

// 5. HOME & OFFICE CARGO MOVERS
export const MOVERS_DATA: MoverItem[] = [];
