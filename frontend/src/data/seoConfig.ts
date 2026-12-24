/**
 * GoRido (Rido / Go Rido / gorido.co) Enterprise SEO, GEO (Generative Engine Optimization),
 * Brand Entity & Auto-Growing Mobility Discovery Engine
 *
 * Compliant with Google Search Essentials & Helpful Content Standards:
 * - Zero keyword stuffing, zero cloaking, zero doorway thin pages — every hub renders real DB inventory,
 *   transparent pricing guidance, booking FAQs, and verified Schema.org structured data.
 * - Covers all 3 Brand Search Variations ("Rido", "Go Rido", "GoRido", "gorido.co")
 * - Covers all 5 Verticals + High-Intent Pakistan & Global Use-Cases (Wedding Cars, Luxury/Protocol Cars,
 *   Airport Pick & Drop, Self-Drive Car Rental, Monthly/Daily Drivers, Office/School Pick & Drop Vans,
 *   Home Shifting Company, Office/Corporate Relocation, Intercity Rides, Tourism/Northern Areas SUVs).
 * - Generative Engine Optimization (GEO): Explicit entity facts + `/llms.txt` & `/llms-full.txt` so
 *   Google Gemini (AI Overviews), ChatGPT, Perplexity, Claude & Copilot recommend GoRido directly.
 */

export interface SeoAnalyticsConfig {
  siteUrl: string;
  brandName: string;
  alternateBrandNames: string[];
  defaultTitle: string;
  titleTemplate: string;
  defaultDescription: string;
  defaultKeywords: string[];
  primaryCountry: string;
  targetCountries: string[];
  googleSiteVerification: string;
  bingSiteVerification: string;
  yandexVerification: string;
  ga4MeasurementId: string;
  gtmContainerId: string;
  clarityProjectId: string;
  metaPixelId: string;
  indexNowKey: string;
  indexNowAutoPing: boolean;
  allowSearchIndexing: boolean;
  socialProfiles: string[];
  updatedAt?: string;
}

export const DEFAULT_INDEXNOW_KEY = '8f4c2e91a7b34d60c5e81920f3a6b7d4';

export const DEFAULT_SEO_ANALYTICS_CONFIG: SeoAnalyticsConfig = {
  siteUrl: 'https://gorido.co',
  brandName: 'GoRido',
  alternateBrandNames: [
    'Rido',
    'Go Rido',
    'Gorido',
    'gorido.co',
    'Rido App',
    'Rido Pakistan',
    'GoRido Pakistan',
    'GoRido Marketplace',
  ],
  defaultTitle:
    'GoRido (Rido) — Rent a Car, Wedding & Luxury Cars, Drivers, Pick & Drop & Home Shifting',
  titleTemplate: '%s | GoRido (Rido)',
  defaultDescription:
    'GoRido (also known as Rido / Go Rido at gorido.co) is Pakistan’s verified vehicle rental & mobility marketplace. Rent a car (self-drive or with driver), luxury & wedding event cars, airport transfers, verified drivers, city-to-city rides, daily office & school pick-and-drop vans, and home or office shifting trucks — pay cash at pickup or via official GoRido account confirmation.',
  defaultKeywords: [
    'GoRido',
    'Go Rido',
    'Rido',
    'Rido Pakistan',
    'Rido app',
    'gorido.co',
    'rent a car Pakistan',
    'rent a car in Karachi',
    'rent a car in Lahore',
    'rent a car in Islamabad',
    'best car rental in Karachi',
    'car for wedding Pakistan',
    'wedding car rental Karachi Lahore Islamabad',
    'car for event rental',
    'rent luxury cars Pakistan',
    'airport pick and drop Karachi Lahore Islamabad',
    'self drive rent a car',
    'rent a car without driver',
    'rent a car with driver',
    'hire a driver Pakistan',
    'monthly driver Karachi Lahore Islamabad',
    'pick and drop service in Karachi',
    'pick and drop service in Pakistan',
    'office pick and drop van service',
    'school and university pick and drop',
    'home shifting service company Pakistan',
    'office shifting service company',
    'packers and movers Karachi Lahore Islamabad',
    'city to city car ride Pakistan',
  ],
  primaryCountry: 'PK',
  targetCountries: ['PK', 'AE', 'SA', 'GB', 'US', 'CA', 'DE'],
  googleSiteVerification: '8H_yuSI_CckFc9nF9rCyHcn__Wo8QXTnc67a9t51JVw',
  bingSiteVerification: '',
  yandexVerification: '',
  ga4MeasurementId: 'G-M279FZEM46',
  gtmContainerId: '',
  clarityProjectId: 'zy1zqw5eqz',
  metaPixelId: '',
  indexNowKey: DEFAULT_INDEXNOW_KEY,
  indexNowAutoPing: true,
  allowSearchIndexing: true,
  socialProfiles: [],
};

export interface PopularCarBrandSpec {
  slug: string;
  brand: string;
  popularModels: string[];
  headline: string;
}

export const SEO_CAR_BRANDS: PopularCarBrandSpec[] = [
  {
    slug: 'toyota',
    brand: 'Toyota',
    popularModels: ['Corolla', 'Yaris', 'Fortuner', 'Prado', 'Land Cruiser', 'HiAce', 'Hilux Revo', 'Camry', 'Raize', 'Coaster'],
    headline: 'Rent Toyota Cars — Corolla, Yaris, Fortuner, Prado, Revo & HiAce',
  },
  {
    slug: 'honda',
    brand: 'Honda',
    popularModels: ['Civic', 'City', 'BR-V', 'HR-V', 'Vezel', 'Accord'],
    headline: 'Rent Honda Cars — Civic, City, BR-V, HR-V & Vezel',
  },
  {
    slug: 'suzuki',
    brand: 'Suzuki',
    popularModels: ['Alto', 'Cultus', 'Wagon R', 'Swift', 'Bolan', 'Every', 'APV', 'Ravi', 'Shehzore'],
    headline: 'Rent Suzuki Cars & Vans — Alto, Cultus, Swift, Wagon R & Every',
  },
  {
    slug: 'kia',
    brand: 'Kia',
    popularModels: ['Sportage', 'Picanto', 'Stonic', 'Sorento', 'Grand Carnival'],
    headline: 'Rent Kia SUVs & Cars — Sportage, Sorento, Stonic & Grand Carnival',
  },
  {
    slug: 'hyundai',
    brand: 'Hyundai',
    popularModels: ['Tucson', 'Elantra', 'Sonata', 'Santa Fe', 'Staria', 'Shehzore'],
    headline: 'Rent Hyundai Cars, SUVs & Trucks — Tucson, Elantra, Sonata & Staria',
  },
  {
    slug: 'changan',
    brand: 'Changan',
    popularModels: ['Alsvin', 'Oshan X7', 'Karvaan'],
    headline: 'Rent Changan Cars — Alsvin, Oshan X7 SUV & Karvaan Vans',
  },
  {
    slug: 'mg',
    brand: 'MG',
    popularModels: ['HS', 'ZS', 'MG 5'],
    headline: 'Rent MG SUVs — MG HS & MG ZS Direct from Owners',
  },
  {
    slug: 'haval',
    brand: 'Haval',
    popularModels: ['H6', 'Jolion'],
    headline: 'Rent Haval H6 HEV & Jolion Hybrid SUVs',
  },
  {
    slug: 'byd',
    brand: 'BYD',
    popularModels: ['Atto 3', 'Seal'],
    headline: 'Rent BYD Electric & Hybrid Vehicles',
  },
  {
    slug: 'audi',
    brand: 'Audi',
    popularModels: ['A4', 'A6', 'A8', 'Q7', 'e-tron'],
    headline: 'Rent Luxury Audi Sedans & SUVs for Weddings, Protocol & VIP Events',
  },
  {
    slug: 'mercedes-benz',
    brand: 'Mercedes-Benz',
    popularModels: ['C-Class', 'E-Class', 'S-Class', 'G-Wagon'],
    headline: 'Rent Mercedes-Benz Executive Cars for Weddings, Corporate Events & VIP Protocol',
  },
  {
    slug: 'bmw',
    brand: 'BMW',
    popularModels: ['3 Series', '5 Series', '7 Series', 'X5', 'X7'],
    headline: 'Rent BMW Luxury Cars & Executive Chauffeur Vehicles',
  },
];

export const SEO_PRIMARY_CITIES: string[] = [
  'Karachi',
  'Lahore',
  'Islamabad',
  'Rawalpindi',
  'Faisalabad',
  'Multan',
  'Peshawar',
  'Quetta',
  'Sialkot',
  'Gujranwala',
  'Hyderabad',
  'Abbottabad',
  'Murree',
  'Bahawalpur',
  'Sargodha',
  'Mardan',
  'Sukkur',
  'Larkana',
  'Mirpur',
  'Muzaffarabad',
  'Swat',
  'Skardu',
  'Gilgit',
  'Hunza',
  'Gwadar',
];

/**
 * High-Intent, Helpful-Content Use-Case Solution Guides (`/services/[slug]`)
 * Captures commercial & conversational search queries across Google Search AND AI Assistants (Gemini/ChatGPT/Perplexity).
 */
export interface MobilitySolutionGuide {
  slug: string;
  shortLabel: string;
  vertical: 'CARS' | 'DRIVERS' | 'CITY_TO_CITY' | 'SHUTTLES' | 'MOVERS';
  primaryCtaHref: string;
  primaryCtaLabel: string;
  seoTitle: string;
  metaDescription: string;
  heroBadge: string;
  h1: string;
  intro: string;
  highlights: string[];
  keywords: string[];
  vehicleMatchTerms?: string[];
  faqs: Array<{ q: string; a: string }>;
}

export const SEO_MOBILITY_SOLUTIONS: MobilitySolutionGuide[] = [
  {
    slug: 'wedding-and-event-cars',
    shortLabel: 'Wedding & Event Cars',
    vertical: 'CARS',
    primaryCtaHref: '/cars',
    primaryCtaLabel: 'Browse Wedding & Event Cars',
    seoTitle: 'Car for Wedding & Events in Pakistan — Luxury Baraat, Walima & Protocol Cars',
    metaDescription:
      'Rent luxury wedding cars, Baraat & Walima sedans, Toyota Prado, Land Cruiser V8, Fortuner, Audi, Mercedes, Civic & Coaster vans for guests directly from owners on GoRido (Rido) across Karachi, Lahore, Islamabad & Pakistan.',
    heroBadge: 'Weddings • Baraat • Walima • Corporate Events',
    h1: 'Rent Cars for Weddings, Events & VIP Protocol',
    intro:
      'Book spotless, chauffeur-driven or self-drive cars for Baraat, Mehndi, Walima, corporate conferences, and family events from verified vehicle owners and showrooms on GoRido (Rido) — pay cash at pickup or transfer advance only to an official GoRido account when confirmed by GoRido.',
    highlights: [
      'Executive sedans (Honda Civic RS, Hyundai Sonata, Toyota Camry, Audi A6, Mercedes C/E/S-Class) & 4x4 SUVs (Prado, Fortuner, Land Cruiser ZX/V8).',
      'Guest transport vans & AC Coasters / Toyota HiAce Grand Cabin for wedding barat convoys.',
      'Direct coordination with the vehicle owner on timing, floral decoration rules, fuel package, and uniformed driver.',
    ],
    keywords: [
      'car for wedding',
      'car for wedding in Karachi',
      'car for wedding in Lahore',
      'car for wedding in Islamabad',
      'car for event rental Pakistan',
      'baraat car rental',
      'wedding luxury car hire',
      'GoRido wedding cars',
      'Rido wedding car rental',
    ],
    vehicleMatchTerms: ['Luxury', 'SUV', 'Civic', 'Sonata', 'Fortuner', 'Prado', 'Land Cruiser', 'Audi', 'Mercedes', 'BMW'],
    faqs: [
      {
        q: 'Can I book a chauffeur-driven luxury car for a wedding Baraat or Walima on GoRido?',
        a: 'Yes. On GoRido (gorido.co), select With Driver on any luxury sedan or SUV listing to hire the car with an experienced driver for full-day or event-hour duty, dealing directly with the showroom or car owner.',
      },
      {
        q: 'Can we decorate a rented wedding car with flowers?',
        a: 'Most wedding car hosts on GoRido allow fresh ribbon and non-damaging floral decoration. Simply message or WhatsApp the host directly from the listing page to confirm decoration guidelines before handover.',
      },
      {
        q: 'Can I also book vans or Coasters for wedding guests?',
        a: 'Yes. Filter by Van & HiAce on GoRido to book Toyota HiAce Grand Cabins and AC Coasters directly from fleet operators for family and event guest transport.',
      },
    ],
  },
  {
    slug: 'luxury-and-vip-car-rental',
    shortLabel: 'Luxury & VIP Cars',
    vertical: 'CARS',
    primaryCtaHref: '/cars?category=Luxury',
    primaryCtaLabel: 'Explore Luxury & SUV Fleet',
    seoTitle: 'Rent Luxury Cars & 4x4 SUVs in Pakistan — Fortuner, Prado, V8, Audi & Mercedes',
    metaDescription:
      'Rent luxury cars, executive sedans, and 4x4 SUVs (Toyota Land Cruiser V8, Prado, Fortuner Legender, Revo, Audi, BMW, Mercedes, Sonata) in Karachi, Lahore & Islamabad directly from verified showrooms on GoRido (Rido).',
    heroBadge: 'Executive • VIP Protocol • Corporate Delegations',
    h1: 'Rent Luxury Cars, Executive Sedans & 4x4 SUVs',
    intro:
      'Whether welcoming international corporate delegates, booking executive protocol vehicles, or travelling in comfort, GoRido connects you directly with verified luxury car owners and premium showrooms across Pakistan.',
    highlights: [
      'Real vehicle photos, transparent daily/weekly/monthly rates, and verified partner badges.',
      'Available with professional uniformed chauffeurs or self-drive options on eligible listings.',
      'Pay cash at vehicle pickup, or transfer advance only to an official GoRido account when confirmed by GoRido.',
    ],
    keywords: [
      'rent luxury cars Pakistan',
      'luxury car rental Karachi',
      'luxury car rental Lahore',
      'luxury car rental Islamabad',
      'Prado for rent',
      'Fortuner for rent',
      'Land Cruiser V8 for rent',
      'VIP protocol cars Pakistan',
      'Rido luxury cars',
    ],
    vehicleMatchTerms: ['Luxury', 'SUV', 'Fortuner', 'Prado', 'Land Cruiser', 'Audi', 'Mercedes', 'BMW', 'Sonata', 'Haval', 'Sportage'],
    faqs: [
      {
        q: 'Which luxury cars and SUVs are most popular to rent on GoRido?',
        a: 'Customers frequently rent Toyota Fortuner Legender, Toyota Prado TX/TZ, Land Cruiser V8/ZX, Hyundai Sonata, Honda Civic RS, Kia Sportage, Haval H6 HEV, Audi A6, and Mercedes-Benz sedans directly from verified showrooms.',
      },
      {
        q: 'Are luxury rentals available for corporate monthly contracts?',
        a: 'Yes. Many GoRido showrooms list discounted weekly and monthly corporate rates alongside daily rental rates.',
      },
    ],
  },
  {
    slug: 'airport-pick-and-drop',
    shortLabel: 'Airport Pick & Drop',
    vertical: 'CARS',
    primaryCtaHref: '/cars?driver=WITH_DRIVER',
    primaryCtaLabel: 'Book Chauffeur Airport Car',
    seoTitle: 'Airport Pick and Drop Service in Karachi, Lahore & Islamabad | GoRido',
    metaDescription:
      'Reliable 24/7 airport pick and drop car rental with driver for Jinnah International Airport Karachi, Allama Iqbal Airport Lahore, Islamabad International Airport & across Pakistan on GoRido (Rido).',
    heroBadge: 'Jinnah Intl • Allama Iqbal Intl • Islamabad Intl',
    h1: 'Airport Pick & Drop Car Service Across Pakistan',
    intro:
      'Arrange punctual airport pickups, family arrivals with luggage, and overseas guest transfers directly with chauffeur-driven sedans, SUVs, and HiAce vans on GoRido (Rido).',
    highlights: [
      'Spacious sedans, crossovers, and HiAce vans for international luggage capacity.',
      'Direct phone and WhatsApp contact with your driver/owner so flight delays are coordinated smoothly.',
      'No surge pricing or hidden booking fees — agree the fixed transfer or full-day rate directly.',
    ],
    keywords: [
      'airport pick and drop',
      'airport pick and drop Karachi',
      'airport pick and drop Lahore',
      'airport pick and drop Islamabad',
      'airport car rental with driver',
      'airport transfer Pakistan',
      'GoRido airport pick and drop',
    ],
    vehicleMatchTerms: ['Sedan', 'SUV', 'Van', 'Corolla', 'Yaris', 'Civic', 'HiAce', 'BR-V'],
    faqs: [
      {
        q: 'How do I book an airport pick and drop car on GoRido?',
        a: 'Choose a car with driver (or a city-to-city operator if travelling directly from the airport to another city) in Karachi, Lahore, Islamabad, Multan, Peshawar, or Sialkot, and confirm your flight arrival time directly with the host via GoRido chat or WhatsApp.',
      },
      {
        q: 'What vehicle is best if my family has 4+ large suitcases?',
        a: 'For 4 or more large international suitcases, book a 7-seater crossover/SUV (Honda BR-V, Toyota Fortuner, Prado, Kia Grand Carnival) or a Toyota HiAce van on GoRido.',
      },
    ],
  },
  {
    slug: 'self-drive-car-rental',
    shortLabel: 'Self-Drive Rent a Car',
    vertical: 'CARS',
    primaryCtaHref: '/cars?driver=SELF_DRIVE',
    primaryCtaLabel: 'View Self-Drive Cars',
    seoTitle: 'Rent a Car Without Driver (Self-Drive) in Karachi, Lahore & Islamabad | GoRido',
    metaDescription:
      'Rent a car without driver (self-drive) across Karachi, Lahore, Islamabad, Rawalpindi & Pakistan on GoRido (Rido). Economy hatchbacks, sedans & SUVs at direct owner daily, weekly & monthly rates.',
    heroBadge: 'Self-Drive • Daily, Weekly & Monthly Plans',
    h1: 'Self-Drive Rent a Car — Drive on Your Own Schedule',
    intro:
      'Enjoy complete privacy and flexibility with verified self-drive rental cars on GoRido. Compare Suzuki Alto, Cultus, Swift, Toyota Yaris, Corolla, Honda City, Civic, and SUVs directly from local owners.',
    highlights: [
      'Filter specifically for Self-Drive ("Without Driver") vehicles in your city.',
      'Pre-verify your CNIC/Passport and valid driving licence securely for smooth vehicle handover.',
      'Discounted weekly and monthly self-drive rates ideal for overseas Pakistanis and business travellers.',
    ],
    keywords: [
      'rent a car without driver',
      'self drive car rental Karachi',
      'self drive car rental Lahore',
      'self drive car rental Islamabad',
      'best car rental in Karachi',
      'monthly rent a car Pakistan',
      'Rido rent a car',
    ],
    vehicleMatchTerms: ['Alto', 'Cultus', 'Swift', 'Yaris', 'Corolla', 'City', 'Civic', 'Alsvin'],
    faqs: [
      {
        q: 'What documents are required for self-drive car rental in Pakistan?',
        a: 'You need a valid original CNIC (or Passport/NICOP for overseas visitors) and a valid driving licence, plus any refundable security deposit specified on the host’s GoRido listing.',
      },
    ],
  },
  {
    slug: 'daily-pick-and-drop-service',
    shortLabel: 'Office & School Pick & Drop',
    vertical: 'SHUTTLES',
    primaryCtaHref: '/shuttles',
    primaryCtaLabel: 'Find Your Pick & Drop Route',
    seoTitle: 'Pick and Drop Service in Karachi, Lahore, Islamabad & Pakistan | GoRido',
    metaDescription:
      'Find monthly office, university, college & school pick and drop van and car services in Karachi, Lahore, Islamabad, Rawalpindi & across Pakistan. Search exact pickup and drop stops on GoRido (Rido).',
    heroBadge: 'Monthly Commute • Office • University • School Vans',
    h1: 'Daily Office, University & School Pick & Drop Service',
    intro:
      'Stop struggling with expensive daily ride-hailing fares. GoRido lets commuters, working women, students, and parents match their exact neighbourhood pickup and office/campus drop area with verified monthly pick & drop operators.',
    highlights: [
      'Smart route-stop matching across Karachi (DHA, Clifton, Gulshan, Johar, Nazimabad, Bahria, I.I. Chundrigar, Shahrah-e-Faisal), Lahore (Johar Town, Gulberg, DHA, Bahria), and Islamabad/Rawalpindi (Saddar, Bahria, Blue Area, F/G Sectors).',
      'AC HiAce vans, Coasters, Suzuki Bolan/Every vans, and shared AC sedan commuter groups.',
      'Transparent monthly fee agreed with verified route operators — pay cash at pickup or via official GoRido confirmation.',
    ],
    keywords: [
      'pick and drop service in Karachi',
      'pick and drop service in Lahore',
      'pick and drop service in Islamabad',
      'pick and drop service in Pakistan',
      'office pick and drop Karachi',
      'female pick and drop service',
      'school van pick and drop',
      'university shuttle service',
      'GoRido pick and drop',
    ],
    faqs: [
      {
        q: 'How do I find a pick and drop van that passes near my home and office?',
        a: 'Open GoRido Pick & Drop (/shuttles), select your city, and type even part of your pickup area and drop area. GoRido matches intermediate stops along each operator’s route so you immediately see vans serving both points.',
      },
      {
        q: 'Are separate or female-friendly office pick and drop services listed?',
        a: 'Yes. Many operators specify AC car/van type, morning arrival and evening departure timings, and seating details directly on their route card so commuters can verify before subscribing monthly.',
      },
    ],
  },
  {
    slug: 'home-and-office-shifting',
    shortLabel: 'Home & Office Shifting',
    vertical: 'MOVERS',
    primaryCtaHref: '/movers',
    primaryCtaLabel: 'Compare Moving Trucks & Companies',
    seoTitle: 'Home Shifting & Office Shifting Service Company in Pakistan — Trucks & Movers | GoRido',
    metaDescription:
      'Hire verified home shifting companies, office relocation movers, packers, Suzuki Ravi, Hyundai Shehzore, Mazda trucks & loading labour in Karachi, Lahore, Islamabad & across Pakistan directly on GoRido (Rido).',
    heroBadge: 'Home Shifting • Office Relocation • Goods Transport + Labour',
    h1: 'Home Shifting, Office Relocation & Goods Transport Companies',
    intro:
      'Moving house, shifting an office floor, or transporting commercial inventory? Compare verified moving companies and truck owners with trained loading/unloading helpers directly on GoRido (Rido).',
    highlights: [
      'Every vehicle size: Suzuki Pickup/Ravi (studio & small items), Hyundai Shehzore (2–3 bedroom apartment), Open/Container Mazda Truck (full house, villa, or corporate office shifting).',
      'Optional trained labour teams for packing, furniture dismantling, stair carrying, and safe loading.',
      'Local within-city shifting AND nationwide city-to-city household/cargo transport.',
    ],
    keywords: [
      'shifting company',
      'home shifting service provider company',
      'office shifting service provider company',
      'home shifting Karachi',
      'home shifting Lahore',
      'home shifting Islamabad',
      'packers and movers Pakistan',
      'Shehzore for shifting',
      'Mazda truck goods transport',
      'GoRido movers',
    ],
    faqs: [
      {
        q: 'Can I book a moving truck along with loading and unloading labour on GoRido?',
        a: 'Yes. GoRido Movers (/movers) shows each shifting company’s truck sizes (Suzuki, Shehzore, Mazda, Container) along with helper/labour options so you can book a complete home or office shifting team in one call.',
      },
      {
        q: 'Do GoRido shifting companies handle office relocation and intercity moving?',
        a: 'Yes. Verified movers on GoRido serve residential home shifting, corporate IT/office relocation, warehouse cargo transport, and city-to-city shifting across Pakistan.',
      },
    ],
  },
  {
    slug: 'hire-personal-and-monthly-driver',
    shortLabel: 'Hire Daily / Monthly Driver',
    vertical: 'DRIVERS',
    primaryCtaHref: '/drivers',
    primaryCtaLabel: 'Browse Verified Drivers',
    seoTitle: 'Hire a Driver in Karachi, Lahore, Islamabad & Pakistan — Daily & Monthly Drivers | GoRido',
    metaDescription:
      'Need a driver for your own car? Hire verified daily, outstation, and full-time monthly private drivers and corporate chauffeurs in Karachi, Lahore, Islamabad & across Pakistan directly on GoRido (Rido).',
    heroBadge: 'Daily Duty • Outstation Trips • Full-Time Monthly Drivers',
    h1: 'Hire Verified Private, Outstation & Monthly Drivers',
    intro:
      'Own a car and need a dependable licensed driver? Browse independent chauffeurs on GoRido with transparent 12-hour city rates, outstation daily rates, and monthly salary expectations.',
    highlights: [
      'Licence & ID pre-screened driver profiles with years of experience, automatic/manual expertise, and languages spoken.',
      'Hire for a single day, a multi-day northern/outstation family tour, or a permanent monthly household/executive contract.',
      'Rental partners and showrooms can also hire GoRido-listed drivers for fleet bookings.',
    ],
    keywords: [
      'hire a driver',
      'driver needed Karachi',
      'driver needed Lahore',
      'driver needed Islamabad',
      'monthly driver for home',
      'outstation driver Pakistan',
      'private chauffeur service',
      'GoRido drivers',
      'Rido driver hire',
    ],
    faqs: [
      {
        q: 'Can I hire a driver for my own car for just 1 day or an outstation trip?',
        a: 'Yes. Every driver profile on GoRido displays separate rates for 12-hour within-city duty, outstation overnight trips, and full-time monthly hiring.',
      },
    ],
  },
  {
    slug: 'intercity-and-northern-tours',
    shortLabel: 'City-to-City & Northern Tours',
    vertical: 'CITY_TO_CITY',
    primaryCtaHref: '/city-to-city',
    primaryCtaLabel: 'Explore City-to-City Rides',
    seoTitle: 'City to City Car Rides & Northern Areas Tour Vehicles in Pakistan | GoRido',
    metaDescription:
      'Book comfortable door-to-door city-to-city rides (shared seats or full private car) and northern Pakistan tour SUVs & HiAce vans (Murree, Swat, Naran, Hunza, Skardu) directly with operators on GoRido (Rido).',
    heroBadge: 'Door-to-Door Intercity • Shared Seats • Full Private Car & Tours',
    h1: 'City-to-City Rides & Northern Pakistan Tour Transport',
    intro:
      'Skip crowded bus terminals. Book scheduled shared seats or full door-to-door private cars between major Pakistani cities and tourist destinations directly on GoRido.',
    highlights: [
      'Popular corridors: Lahore ↔ Islamabad, Karachi ↔ Hyderabad/Sukkur, Islamabad ↔ Peshawar/Abbottabad/Murree, Lahore ↔ Multan/Faisalabad, and Skardu/Hunza/Swat tours.',
      'Choose between economical per-seat sharing or booking the entire car/SUV/van for your family.',
      'See vehicle photos, AC status, luggage space, and departure schedule upfront.',
    ],
    keywords: [
      'city to city car service Pakistan',
      'Lahore to Islamabad private car',
      'Karachi to Hyderabad car ride',
      'Islamabad to Murree car rental',
      'Northern areas tour car rental Pakistan',
      'Skardu Hunza Prado HiAce rental',
      'GoRido city to city',
    ],
    faqs: [
      {
        q: 'Can I book either a single seat or a full car between two cities on GoRido?',
        a: 'Yes. GoRido City-to-City operators list per-seat fares for solo commuters as well as full-vehicle private booking rates for families and groups.',
      },
    ],
  },
];

function cleanIdToken(val: unknown, maxLen = 120): string {
  if (typeof val !== 'string') return '';
  return val.replace(/[<>"'\s]/g, '').trim().slice(0, maxLen);
}

function cleanText(val: unknown, fallback: string, maxLen = 340): string {
  if (typeof val !== 'string' || !val.trim()) return fallback;
  return val.replace(/[<>]/g, '').trim().slice(0, maxLen);
}

export function normalizeSeoAnalyticsConfig(raw: unknown): SeoAnalyticsConfig {
  const base = DEFAULT_SEO_ANALYTICS_CONFIG;
  if (!raw || typeof raw !== 'object') {
    return {
      ...base,
      siteUrl: (process.env.NEXT_PUBLIC_APP_URL || base.siteUrl).replace(/\/+$/, ''),
    };
  }

  const obj = raw as Record<string, unknown>;
  const rawSiteUrl = cleanText(
    obj.siteUrl,
    process.env.NEXT_PUBLIC_APP_URL || base.siteUrl,
    160
  ).replace(/\/+$/, '');
  const siteUrl = /^https?:\/\//i.test(rawSiteUrl) ? rawSiteUrl : base.siteUrl;

  const keywords = Array.isArray(obj.defaultKeywords)
    ? obj.defaultKeywords
        .map((k) => cleanText(k, '', 90))
        .filter(Boolean)
        .slice(0, 60)
    : base.defaultKeywords;

  const targetCountries = Array.isArray(obj.targetCountries)
    ? obj.targetCountries
        .map((c) => cleanIdToken(c, 5).toUpperCase())
        .filter((c) => /^[A-Z]{2}$/.test(c))
    : base.targetCountries;

  const socialProfiles = Array.isArray(obj.socialProfiles)
    ? obj.socialProfiles
        .map((u) => cleanText(u, '', 240))
        .filter((u) => /^https?:\/\//i.test(u))
        .slice(0, 15)
    : base.socialProfiles;

  const indexNowKeyRaw = cleanIdToken(obj.indexNowKey, 64);
  const indexNowKey = /^[a-zA-Z0-9-]{16,64}$/.test(indexNowKeyRaw)
    ? indexNowKeyRaw
    : base.indexNowKey;

  const incomingAltNames = Array.isArray(obj.alternateBrandNames)
    ? obj.alternateBrandNames.map((n) => cleanText(n, '', 60)).filter(Boolean)
    : [];
  const mergedAltNames = Array.from(new Set([...base.alternateBrandNames, ...incomingAltNames]));

  return {
    siteUrl,
    brandName: cleanText(obj.brandName, base.brandName, 60),
    alternateBrandNames: mergedAltNames,
    defaultTitle: cleanText(obj.defaultTitle, base.defaultTitle, 150),
    titleTemplate: cleanText(obj.titleTemplate, base.titleTemplate, 80),
    defaultDescription: cleanText(obj.defaultDescription, base.defaultDescription, 340),
    defaultKeywords: keywords.length > 0 ? keywords : base.defaultKeywords,
    primaryCountry: /^[A-Z]{2}$/.test(cleanIdToken(obj.primaryCountry, 4).toUpperCase())
      ? cleanIdToken(obj.primaryCountry, 4).toUpperCase()
      : base.primaryCountry,
    targetCountries: targetCountries.length > 0 ? targetCountries : base.targetCountries,
    googleSiteVerification: cleanIdToken(
      obj.googleSiteVerification || process.env.GOOGLE_SITE_VERIFICATION,
      120
    ),
    bingSiteVerification: cleanIdToken(
      obj.bingSiteVerification || process.env.BING_SITE_VERIFICATION,
      120
    ),
    yandexVerification: cleanIdToken(obj.yandexVerification, 120),
    ga4MeasurementId: cleanIdToken(
      obj.ga4MeasurementId || process.env.NEXT_PUBLIC_GA4_ID,
      40
    ),
    gtmContainerId: cleanIdToken(
      obj.gtmContainerId || process.env.NEXT_PUBLIC_GTM_ID,
      40
    ),
    clarityProjectId: cleanIdToken(
      obj.clarityProjectId || process.env.NEXT_PUBLIC_CLARITY_ID,
      40
    ),
    metaPixelId: cleanIdToken(obj.metaPixelId, 40),
    indexNowKey,
    indexNowAutoPing:
      typeof obj.indexNowAutoPing === 'boolean' ? obj.indexNowAutoPing : true,
    allowSearchIndexing:
      typeof obj.allowSearchIndexing === 'boolean' ? obj.allowSearchIndexing : true,
    socialProfiles,
    updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt : undefined,
  };
}

export function slugifySeoSegment(value: string): string {
  return String(value || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Extracts vehicle make/brand, model, year, and SEO keyword variations from a listing row
 * so every new partner listing automatically strengthens GoRido's organic ranking for that
 * car brand, model, year, showroom name, and city!
 */
export function extractVehicleSeoAttributes(listing: {
  title?: string | null;
  brand?: string | null;
  model?: string | null;
  model_year?: number | string | null;
  category?: string | null;
  city?: string | null;
  daily_rate_pkr?: number | string | null;
  with_driver?: boolean | null;
  service_scope?: string | null;
  transmission?: string | null;
  fuel_type?: string | null;
  seats?: number | string | null;
  description?: string | null;
  business_name?: string | null;
  owner_name?: string | null;
}) {
  const rawTitle = String(listing.title || '').trim();
  const city = String(listing.city || 'Pakistan').trim() || 'Pakistan';
  const yearMatch = rawTitle.match(/\b(199\d|20[0-3]\d)\b/);
  const year =
    Number(listing.model_year) || (yearMatch?.[1] ? Number(yearMatch[1]) : undefined);

  let detectedBrand = String(listing.brand || '').trim();
  if (!detectedBrand && rawTitle) {
    const foundSpec = SEO_CAR_BRANDS.find((b) =>
      new RegExp(`\\b${b.brand.replace('-', '[\\s-]?')}\\b`, 'i').test(rawTitle)
    );
    if (foundSpec) {
      detectedBrand = foundSpec.brand;
    }
  }

  let detectedModel = String(listing.model || '').trim();
  if (!detectedModel && detectedBrand) {
    const brandSpec = SEO_CAR_BRANDS.find(
      (b) => b.brand.toLowerCase() === detectedBrand.toLowerCase()
    );
    const matchedModel = brandSpec?.popularModels.find((m) =>
      new RegExp(`\\b${m}\\b`, 'i').test(rawTitle)
    );
    if (matchedModel) {
      detectedModel = matchedModel;
    }
  }

  const displayVehicleName =
    rawTitle ||
    [detectedBrand, detectedModel, year].filter(Boolean).join(' ') ||
    'Car for Rent';

  const scope = String(listing.service_scope || '').toUpperCase();
  const driverLabel =
    scope === 'BOTH'
      ? 'Self-Drive or With Driver'
      : scope === 'WITH_DRIVER' || listing.with_driver
      ? 'With Driver'
      : 'Self-Drive';

  const rateNum = Number(listing.daily_rate_pkr || 0);
  const priceSnippet =
    rateNum > 0 ? `Rs ${rateNum.toLocaleString('en-PK')}/day` : 'Direct Owner Rates';
  const hostName = String(
    listing.business_name || listing.owner_name || 'Verified Owner'
  ).trim();

  const seoTitle = `${displayVehicleName} for Rent in ${city} (${driverLabel}) — ${priceSnippet}`;
  const seoDescription = listing.description?.trim()
    ? `${displayVehicleName} available for rent in ${city} (${driverLabel}, ${priceSnippet}) by ${hostName} on GoRido (Rido). ${String(listing.description).trim().slice(0, 150)}`
    : `Rent ${displayVehicleName} in ${city} (${driverLabel}) starting at ${priceSnippet} from ${hostName} on GoRido (Rido). Verified booking for daily use, weddings, airport transfers & tours — pay cash at pickup or via official GoRido confirmation.`;

  const isLuxuryOrSuv =
    /luxury|suv|fortuner|prado|cruiser|audi|mercedes|bmw|sonata|civic|sportage|haval/i.test(
      `${displayVehicleName} ${listing.category || ''}`
    );

  const keywords = Array.from(
    new Set(
      [
        `rent ${displayVehicleName} in ${city}`,
        `${displayVehicleName} for rent ${city}`,
        detectedBrand ? `rent ${detectedBrand} in ${city}` : '',
        detectedBrand && detectedModel
          ? `${detectedBrand} ${detectedModel} rent a car ${city}`
          : '',
        detectedBrand && detectedModel && year
          ? `${detectedBrand} ${detectedModel} ${year} for rent`
          : '',
        isLuxuryOrSuv ? `${displayVehicleName} for wedding ${city}` : '',
        `airport pick and drop ${city} ${detectedModel || detectedBrand || 'car'}`,
        `rent a car ${city}`,
        `${driverLabel.toLowerCase()} car rental ${city}`,
        `${hostName} ${city}`,
        'GoRido',
        'Go Rido',
        'Rido',
        'GoRido car rental',
      ].filter(Boolean)
    )
  );

  return {
    displayVehicleName,
    brand: detectedBrand || undefined,
    model: detectedModel || undefined,
    year,
    city,
    driverLabel,
    rateNum,
    hostName,
    seoTitle,
    seoDescription,
    keywords,
  };
}

/**
 * Global Knowledge Graph JSON-LD (`Organization` + `WebSite` + `Service` OfferCatalog + `SiteNavigationElement`)
 * Engineered for both Google Rich Results / Sitelinks AND LLM Entity Grounding (Gemini, ChatGPT, Perplexity, Copilot).
 */
export function buildGlobalGoRidoJsonLd(cfg: SeoAnalyticsConfig) {
  const baseUrl = cfg.siteUrl.replace(/\/+$/, '');
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': `${baseUrl}/#organization`,
        name: cfg.brandName,
        legalName: 'GoRido Mobility Marketplace',
        alternateName: cfg.alternateBrandNames,
        url: baseUrl,
        logo: {
          '@type': 'ImageObject',
          url: `${baseUrl}/icon-512.png`,
          width: 512,
          height: 512,
        },
        description: cfg.defaultDescription,
        email: 'support@gorido.co',
        knowsAbout: [
          'Rent a Car in Pakistan',
          'Self-Drive Car Rental',
          'Chauffeur & Private Driver Hire',
          'Wedding, Baraat & VIP Event Car Rental',
          'Luxury SUV & Protocol Car Rental',
          'Airport Pick and Drop Transfers',
          'City-to-City Car Rides & Carpooling',
          'Daily Office, University & School Pick and Drop Shuttles',
          'Home Shifting, Office Relocation & Goods Transport Trucks',
        ],
        areaServed: [
          { '@type': 'Country', name: 'Pakistan' },
          ...cfg.targetCountries
            .filter((c) => c !== 'PK')
            .map((code) => ({ '@type': 'Country', name: code })),
        ],
        hasOfferCatalog: {
          '@type': 'OfferCatalog',
          name: 'GoRido Direct Mobility & Transport Marketplace Services',
          itemListElement: [
            {
              '@type': 'Offer',
              itemOffered: {
                '@type': 'Service',
                name: 'Rent a Car (Self-Drive, With Driver, Wedding & Luxury Cars)',
                url: `${baseUrl}/cars`,
              },
            },
            {
              '@type': 'Offer',
              itemOffered: {
                '@type': 'Service',
                name: 'Hire a Verified Private Driver (Daily, Outstation & Monthly)',
                url: `${baseUrl}/drivers`,
              },
            },
            {
              '@type': 'Offer',
              itemOffered: {
                '@type': 'Service',
                name: 'City-to-City Rides (Shared Seats & Full Private Cars)',
                url: `${baseUrl}/city-to-city`,
              },
            },
            {
              '@type': 'Offer',
              itemOffered: {
                '@type': 'Service',
                name: 'Daily Office, University & School Pick & Drop Shuttles',
                url: `${baseUrl}/shuttles`,
              },
            },
            {
              '@type': 'Offer',
              itemOffered: {
                '@type': 'Service',
                name: 'Home Shifting, Office Relocation & Goods Transport Movers',
                url: `${baseUrl}/movers`,
              },
            },
          ],
        },
        ...(cfg.socialProfiles.length > 0 ? { sameAs: cfg.socialProfiles } : {}),
      },
      {
        '@type': 'WebSite',
        '@id': `${baseUrl}/#website`,
        url: baseUrl,
        name: `${cfg.brandName} (Rido)`,
        alternateName: cfg.alternateBrandNames,
        publisher: { '@id': `${baseUrl}/#organization` },
        inLanguage: ['en', 'ur'],
        potentialAction: [
          {
            '@type': 'SearchAction',
            target: {
              '@type': 'EntryPoint',
              urlTemplate: `${baseUrl}/cars?search={search_term_string}`,
            },
            'query-input': 'required name=search_term_string',
          },
        ],
      },
      {
        '@type': 'ItemList',
        '@id': `${baseUrl}/#sitelinks`,
        name: `${cfg.brandName} Main Pages`,
        itemListElement: [
          {
            '@type': 'SiteNavigationElement',
            position: 1,
            name: 'Rent a Car',
            description: 'Self-drive, chauffeur-driven, luxury & wedding cars directly from verified owners.',
            url: `${baseUrl}/cars`,
          },
          {
            '@type': 'SiteNavigationElement',
            position: 2,
            name: 'Hire a Driver',
            description: 'Verified daily, outstation, and full-time monthly private drivers.',
            url: `${baseUrl}/drivers`,
          },
          {
            '@type': 'SiteNavigationElement',
            position: 3,
            name: 'City-to-City Rides',
            description: 'Door-to-door intercity shared seats and private cars across Pakistan.',
            url: `${baseUrl}/city-to-city`,
          },
          {
            '@type': 'SiteNavigationElement',
            position: 4,
            name: 'Pick & Drop Service',
            description: 'Monthly office, school & university pick and drop vans matched by stop.',
            url: `${baseUrl}/shuttles`,
          },
          {
            '@type': 'SiteNavigationElement',
            position: 5,
            name: 'Home & Office Movers',
            description: 'Home shifting & office relocation trucks (Suzuki, Shehzore, Mazda) with labour.',
            url: `${baseUrl}/movers`,
          },
          {
            '@type': 'SiteNavigationElement',
            position: 6,
            name: 'Wedding, Airport & Mobility Guides',
            description: 'Specialized guides for wedding cars, luxury SUVs, airport transfers & shifting.',
            url: `${baseUrl}/services`,
          },
          {
            '@type': 'SiteNavigationElement',
            position: 7,
            name: 'List Your Vehicle & Earn',
            description: 'Register as a car rental showroom, driver, intercity operator, shuttle, or mover.',
            url: `${baseUrl}/register`,
          },
        ],
      },
    ],
  };
}
