import { RidoSearchService } from '@/components/search/NaturalSearchParser';

export type NodeLabelPlacement = 'u' | 'b' | 'e' | 'g' | 'br';
export type MapPointSpec = readonly [number, number, NodeLabelPlacement];
export type RoadEdgeSpec =
  | readonly [string, string]
  | readonly [string, string, readonly [number, number]];

export const SERVICE_ICON_PATHS: Record<RidoSearchService, string> = {
  RENT_CAR:
    'M5 12l2-5h10l2 5M4 12h16v5H4zM7 17v2M17 17v2M7.5 14.5h.1M16.500 14.500h.1',
  HIRE_DRIVER:
    'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM3.500 10.500L10 12M20.500 10.500L14 12M12 14v7',
  CITY_TO_CITY:
    'M6 20a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM18 8a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM8 18h7a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h7',
  PICK_DROP:
    'M4 6h14l2 6v5H4zM4 12h16M10 6v6M7.500 19a1.500 1.500 0 1 0 0-3 1.500 1.500 0 0 0 0 3zM16.500 19a1.500 1.500 0 1 0 0-3 1.500 1.500 0 0 0 0 3z',
  MOVERS:
    'M3 6h11v11H3zM14 10h4l3 3v4h-7zM7 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM17.500 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
};

export const CITY_LANDMARK_PATHS: Record<string, string> = {
  'All of Pakistan':
    'M33 5A20 20 0 1 0 52 32A17 17 0 1 1 33 5ZM46 7L48.200 12.600 54.200 12.900 49.500 16.700 51.100 22.500 46 19.200 40.900 22.500 42.500 16.700 37.800 12.900 43.800 12.600Z',
  Karachi:
    'M14 46L18 25H46L50 46H39V39C39 34 35 32 32 29C29 32 25 34 25 39V46ZM19 23C19 13 27 10 32 3C37 10 45 13 45 23Z',
  Lahore:
    'M14 46V42H20V38H44V42H50V46ZM24 36C24 30 27 28 29 27L30.200 12H33.800L35 27C37 28 40 30 40 36ZM28.500 10.500V8H31L32 1L33 8H35.500V10.500Z',
  Islamabad:
    'M32 12L54 46H10ZM32 22L25 46H29L32 32L35 46H39ZM3 46V14L5 5L7 14V46ZM57 46V14L59 5L61 14V46Z',
  Rawalpindi:
    'M6 46V27H12V17L17 9L22 17V24H42V17L47 9L52 17V27H58V46H39V39A7 7 0 0 0 25 39V46ZM25 22L32 13L39 22Z',
  Hyderabad:
    'M6 46V33H58V46H37V40A5 5 0 0 0 27 40V46ZM11 31V18L22 11V31ZM26 31V11L37 4V31ZM41 31V18L52 11V31Z',
  Faisalabad:
    'M23 46V18H41V46H36V40A4 4 0 0 0 28 40V46ZM32 21A5.500 5.500 0 1 0 32 32A5.500 5.500 0 1 0 32 21ZM20 16L25 10H39L44 16ZM27 8.500C27 5 30 4 32 0C34 4 37 5 37 8.500ZM10 46V37H21V46ZM43 46V37H54V46Z',
  Peshawar:
    'M5 46V15H8V11H11V15H14V11H17V15H20V23H44V15H47V11H50V15H53V11H56V15H59V46H41V39A9 9 0 0 0 23 39V46Z',
  Murree:
    'M2 46L22 12L33 29L42 18L62 46ZM22 12L17 21L22 24L27 21Z',
  area: 'M32 4C22 4 16 11 16 19C16 30 32 46 32 46S48 30 48 19C48 11 42 4 32 4ZM32 13A6 6 0 1 1 32 25A6 6 0 1 1 32 13Z',
};

export function getCityLandmarkPath(name: string): string {
  return CITY_LANDMARK_PATHS[name] || CITY_LANDMARK_PATHS.area;
}

export const CITY_MAP_POINTS: Record<string, MapPointSpec> = {
  Peshawar: [10, 42, 'u'],
  Islamabad: [42, 42, 'u'],
  Murree: [76, 33, 'e'],
  Rawalpindi: [30, 60, 'g'],
  Faisalabad: [64, 72, 'b'],
  Lahore: [88, 58, 'b'],
  Hyderabad: [34, 77, 'br'],
  Karachi: [9, 81, 'b'],
};

export const AREA_POINTS_BY_CITY: Record<string, Record<string, MapPointSpec>> = {
  Karachi: {
    Malir: [88, 50, 'b'],
    Johar: [72, 38, 'e'],
    Gulshan: [52, 46, 'u'],
    Saddar: [32, 58, 'g'],
    Clifton: [22, 84, 'g'],
    DHA: [52, 80, 'e'],
  },
  Lahore: {
    'Johar Town': [32, 78, 'g'],
    'Model Town': [52, 62, 'b'],
    Gulberg: [52, 46, 'u'],
    Cantt: [76, 44, 'e'],
    DHA: [72, 78, 'e'],
    'Bahria Town': [20, 84, 'g'],
  },
  Islamabad: {
    'F-10': [26, 52, 'g'],
    'F-8': [46, 44, 'u'],
    'Blue Area': [64, 42, 'e'],
    'G-9': [36, 68, 'b'],
    'G-11': [20, 74, 'g'],
    Saddar: [64, 80, 'e'],
  },
};

export const CITY_ROAD_EDGES: readonly RoadEdgeSpec[] = [
  ['Peshawar', 'Islamabad'],
  ['Islamabad', 'Murree'],
  ['Islamabad', 'Lahore', [62, 42]],
  ['Islamabad', 'Rawalpindi'],
  ['Lahore', 'Faisalabad'],
  ['Faisalabad', 'Hyderabad'],
  ['Hyderabad', 'Karachi'],
];

export const PRICE_PIN_POSITIONS: ReadonlyArray<readonly [number, number]> = [
  [13, 50],
  [42, 43],
  [27, 70],
  [52, 66],
  [11, 90],
  [42, 92],
];

export const PRIMARY_SEVEN_CITIES = [
  'Karachi',
  'Lahore',
  'Islamabad',
  'Rawalpindi',
  'Hyderabad',
  'Faisalabad',
  'Peshawar',
] as const;

export const MORE_PAKISTAN_CITIES = [
  'Multan',
  'Quetta',
  'Sialkot',
  'Gujranwala',
  'Sukkur',
  'Bahawalpur',
  'Abbottabad',
  'Murree',
  'Gwadar',
] as const;

export const DEFAULT_CITY_AREAS: Record<string, string[]> = {
  Karachi: ['Malir', 'Gulshan', 'Johar', 'Saddar', 'Clifton', 'DHA', 'North Nazimabad', 'PECHS', 'Korangi'],
  Lahore: ['Johar Town', 'Gulberg', 'DHA', 'Model Town', 'Cantt', 'Bahria Town'],
  Islamabad: ['F-10', 'F-8', 'Blue Area', 'G-9', 'G-11', 'Saddar'],
  Rawalpindi: ['Saddar', 'Bahria Town', 'Satellite Town', 'Chaklala'],
  Hyderabad: ['Latifabad', 'Qasimabad', 'Saddar'],
  Faisalabad: ['D Ground', 'Peoples Colony', 'Canal Road'],
  Peshawar: ['Hayatabad', 'University Town', 'Saddar'],
};

export const TRUCK_SIZE_SPECS: ReadonlyArray<{
  key: string;
  label: string;
  shortLabel: string;
  sub: string;
  baseRate: number;
  img: string;
  zClass: 'z0' | 'z1' | 'z2';
}> = [
  {
    key: 'Loader',
    label: 'Loader rickshaw (0.5 ton)',
    shortLabel: 'Loader rickshaw',
    sub: 'Single items, small rooms',
    baseRate: 1500,
    img: '/vehicles/truck-yellow.webp',
    zClass: 'z0',
  },
  {
    key: 'Ravi',
    label: 'Suzuki Ravi (0.8 ton)',
    shortLabel: 'Suzuki Ravi, small',
    sub: '1 bedroom or studio',
    baseRate: 3000,
    img: '/vehicles/truck-blue.webp',
    zClass: 'z0',
  },
  {
    key: 'Shehzore',
    label: 'Shehzore (2.5 ton)',
    shortLabel: 'Shehzore, medium',
    sub: '2 to 3 bedrooms',
    baseRate: 4500,
    img: '/vehicles/truck-yellow.webp',
    zClass: 'z1',
  },
  {
    key: 'Mazda',
    label: 'Mazda (5 ton)',
    shortLabel: 'Mazda, large',
    sub: 'Full house or office',
    baseRate: 8000,
    img: '/vehicles/truck-blue.webp',
    zClass: 'z2',
  },
  {
    key: 'Container',
    label: 'Container (10 ton)',
    shortLabel: 'Container',
    sub: 'Large house, shop or cargo',
    baseRate: 15000,
    img: '/vehicles/truck-blue.webp',
    zClass: 'z2',
  },
];

export function computeRoutePathAndMidpoint(
  isRide: boolean,
  a: string,
  b: string,
  pointsMap: Record<string, MapPointSpec>
): { pts: number[][]; pathD: string; midX: number; midY: number } {
  if (!a || !b || a === b || !pointsMap[a] || !pointsMap[b]) {
    return { pts: [], pathD: 'M0 0', midX: 50, midY: 50 };
  }

  const walk = (x: string, y: string, seen: string[]): number[][] | null => {
    if (x === y) return [[pointsMap[x][0], pointsMap[x][1]]];
    for (const edge of CITY_ROAD_EDGES) {
      const [p, q, mid] = edge;
      const z = p === x ? q : q === x ? p : null;
      if (!z || seen.includes(z) || !pointsMap[z]) continue;
      const tail = walk(z, y, [...seen, z]);
      if (tail) {
        return [
          [pointsMap[x][0], pointsMap[x][1]],
          ...(mid ? [[mid[0], mid[1]]] : []),
          ...tail,
        ];
      }
    }
    return null;
  };

  const pts = isRide
    ? walk(a, b, [a]) || []
    : [
        [pointsMap[a][0], pointsMap[a][1]],
        [pointsMap[b][0], pointsMap[b][1]],
      ];

  if (pts.length < 2) {
    return { pts: [], pathD: 'M0 0', midX: 50, midY: 50 };
  }

  const seg = pts
    .slice(1)
    .map((q, i) => Math.hypot((q[0] - pts[i][0]) * 1.8, q[1] - pts[i][1]));
  const half = seg.reduce((acc, val) => acc + val, 0) / 2;

  let mid = [50, 50];
  let run = 0;
  for (let i = 0; i < seg.length; i++) {
    if (run + seg[i] >= half && seg[i] > 0) {
      const ratio = (half - run) / seg[i];
      mid = [
        pts[i][0] + (pts[i + 1][0] - pts[i][0]) * ratio,
        pts[i][1] + (pts[i + 1][1] - pts[i][1]) * ratio,
      ];
      break;
    }
    run += seg[i];
  }

  return {
    pts,
    pathD: `M${pts.map((p) => `${p[0]} ${p[1]}`).join('L')}`,
    midX: mid[0],
    midY: mid[1],
  };
}

