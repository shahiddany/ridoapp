import rawCopy from './copy.json';

export type UiLanguage = 'en' | 'ur';

interface RawCopySchema {
  strings?: Array<{ en: string; ur: string }>;
  fields?: Array<{ en: string; ur: string }>;
  tableActions?: Array<{ en: string; ur: string }>;
}

const EXTRA_ROMAN_URDU_MAP: Record<string, string> = {
  // Navigation & Global
  'Book': 'Book',
  'Trips': 'Rides',
  'Saved': 'Pasand',
  'Inbox': 'Inbox',
  'Profile': 'Profile',
  'Account': 'Account',
  'More': 'Aur',
  'Home': 'Home',
  'Sign in': 'Sign in',
  'Sign In': 'Sign in',
  'Sign out': 'Sign out',
  'Register': 'Account banayein',
  'Earn with GoRido': 'GoRido se kamayein',
  'Post a Service': 'Service lagayein',
  'Dark mode': 'Dark mode',
  'Light mode': 'Light mode',
  'Language': 'Zubaan',
  'Help': 'Madad',
  'Help centre': 'Help centre',
  'Settings': 'Settings',
  'Notifications': 'Notifications',
  'Search': 'Talash karein',
  'Change': 'Badlein',
  'Reset': 'Reset karein',
  'Done': 'Theek hai',
  'Close': 'Band karein',
  'Back': 'Wapas',
  'Back to results': 'Wapas list par',
  'Continue': 'Aagay',
  'Save': 'Save karein',
  'Cancel': 'Rehne dein',
  'See all': 'Sab dekhein',
  'All': 'Sab',
  'Both': 'Dono',

  // 5 Services & Search
  'Rent car': 'Rent car',
  'Rent a car': 'Gaari kiraye par',
  'Driver': 'Driver',
  'Hire a driver': 'Driver lein',
  'City to city': 'Sheher se sheher',
  'Pick & drop': 'Pick & drop',
  'Movers': 'Shifting',
  'Home shifting': 'Ghar shifting',
  'Cars, drivers and rides across Pakistan.': ' Gaariyan, drivers aur rides har sheher mein.',
  'A driver for your car or trip.': 'Aap ki gaari ya ride ke liye driver.',
  'Rides to another city, by seat or whole car.': 'Doosre sheher ki ride, seat ya puri gaari.',
  'Daily school and office vans on your road.': 'Rozana school aur office ki vans aap ke rastay par.',
  'Trucks and helpers to shift your home.': 'Ghar shift karne ke liye truck aur mazdoor.',
  'You talk to the owner and pay in hand.': 'Malik se direct baat karein aur haath mein paise dein.',
  'Where': 'Kahan',
  'Pick-up': 'Kab lena hai',
  'Return': 'Wapsi',
  'Start': 'Shuru',
  'End': 'Khatam',
  'Any dates': 'Koi bhi tareekh',
  'All of Pakistan': 'Poora Pakistan',
  'I will drive': 'Main khud chalaunga',
  'With a driver': 'Driver ke saath',
  'Self-drive': 'Khud chalayein',
  'With driver': 'Driver ke saath',
  'From': 'Kahan se',
  'To': 'Kahan tak',
  'Day': 'Din',
  'Booking': 'Booking',
  'People': 'Log',
  'For': 'Kis liye',
  'School': 'School',
  'Office': 'Office',
  'Pick up near': 'Kahan se baithna hai',
  'Drop near': 'Kahan utarna hai',
  'Any area': 'Koi bhi ilaqa',
  'City': 'Sheher',
  'Moving day': 'Shifting ka din',
  'Truck size': 'Truck ka size',
  'Distance': 'Faasla',
  'Helpers': 'Mazdoor',
  'Popular cities': 'Mashhoor sheher',
  'Popular routes': 'Mashhoor rastay',
  'Go again?': 'Phir jana hai?',
  'Other services': 'Doosri services',
  'How it works': 'Kaise kaam karta hai',
  'Pick a city': 'Sheher chunein',
  'Choose': 'Chunein',
  'See the real price and the plate before you message.': 'Message se pehle asli kiraya aur number plate dekhein.',
  'Talk': 'Baat karein',
  'Call or WhatsApp the host directly.': 'Host se call ya WhatsApp par rabta karein.',
  'Go and pay': 'Pickup par cash dein',
  'Check the car or truck when it comes, then pay in hand.': 'Pickup par cash dein, ya advance sirf GoRido ke official account mein tasdeeq par bhejein.',
  'Pay cash at pickup, or transfer advance only to an official GoRido account when confirmed by GoRido.': 'Pickup par cash dein, ya advance sirf GoRido ke official account mein GoRido ki tasdeeq par bhejein.',

  // Cards, Detail & Booking
  'Call': 'Call',
  'WhatsApp': 'WhatsApp',
  'Chat': 'Baat karein',
  'Booked on your dates': 'In tareekhon mein book hai',
  'Top Trusted': 'Top Trusted',
  'Featured': 'Featured',
  'Verified': 'Tasdeeq shuda',
  'a day': 'rozana',
  'per day': 'rozana',
  'a seat': 'aik seat',
  'whole car': 'puri gaari',
  'a month': 'mahina',
  'start fare': 'shuru ka kiraya',
  'Pay in hand': 'Haath mein dein',
  'Send request': 'Request bhejein',
  'Request sent': 'Request bhej di',
  'Follow my trip': 'Meri ride dekhein',
  'Your trips': 'Aap ki rides',
  'No trip yet': 'Abhi koi ride nahi',
  'Nothing saved': 'Kuch save nahi',
  'Sent': 'Bheji',
  'Confirmed': 'Confirm',
  'Going': 'Jari',
  'Cancel this trip': 'Ride cancel karein',

  // Partner, Staff & Admin
  'Cars': 'Gaariyan',
  'Rates': 'Rates',
  'Routes': 'Routes',
  'Trucks': 'Trucks',
  'Log': 'Hisaab',
  'Leads': 'Leads',
  'Lookup': 'Talash',
  'Complaints': 'Shikayat',
  'Approvals': 'Manzoori',
  'Users': 'Log',
  'Packages': 'Packages',
  'Online': 'Online',
  'On a trip': 'On trip',
  'Offline': 'Offline',
  'Accept': 'Manzoor',
  'No': 'Nahi',
  'Approve': 'Manzoor',
  'Reject': 'Radd',
  'Waiting': 'Check ho rahi',
  'Live': 'Live',
  'Received': 'Mil gaye',
  'Still to come': 'Abhi baqi',
  'Add a sale': 'Entry likhein',
};

const COPY_DICTIONARY: Map<string, string> = (() => {
  const map = new Map<string, string>();
  const data = rawCopy as RawCopySchema & Record<string, unknown>;
  for (const list of [data.strings, data.fields, data.tableActions]) {
    if (!Array.isArray(list)) continue;
    for (const item of list) {
      if (item?.en && item?.ur) {
        map.set(item.en.trim(), item.ur.trim());
        map.set(item.en.trim().toLowerCase(), item.ur.trim());
      }
    }
  }
  for (const [en, ur] of Object.entries(data)) {
    if (typeof ur === 'string' && en.trim()) {
      map.set(en.trim(), ur.trim());
      map.set(en.trim().toLowerCase(), ur.trim());
    }
  }
  for (const [en, ur] of Object.entries(EXTRA_ROMAN_URDU_MAP)) {
    map.set(en.trim(), ur.trim());
    map.set(en.trim().toLowerCase(), ur.trim());
  }
  return map;
})();

export function translateUi(
  enText: string,
  lang: UiLanguage,
  urOverride?: string,
  vars?: Record<string, string | number>
): string {
  if (!enText) return '';
  let out = enText;
  if (lang !== 'en') {
    if (urOverride) {
      out = urOverride;
    } else {
      const trimmed = enText.trim();
      out =
        COPY_DICTIONARY.get(trimmed) ||
        COPY_DICTIONARY.get(trimmed.toLowerCase()) ||
        enText;
    }
  }
  if (vars) {
    for (const [k, v] of Object.entries(vars)) {
      out = out.split(`{${k}}`).join(String(v));
    }
  }
  return out;
}

export function formatShortHumanDate(isoOrDate: string | Date | null | undefined, lang: UiLanguage = 'en'): string {
  if (!isoOrDate) return lang === 'ur' ? 'Koi bhi din' : 'Any day';
  const d = typeof isoOrDate === 'string' ? new Date(isoOrDate.includes('T') ? isoOrDate : `${isoOrDate}T00:00:00`) : isoOrDate;
  if (Number.isNaN(d.getTime())) return String(isoOrDate);

  const now = new Date();
  const todayMid = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const targetMid = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diffDays = Math.round((targetMid - todayMid) / 86_400_000);

  if (diffDays === 0) return lang === 'ur' ? 'Aaj' : 'Today';
  if (diffDays === 1) return lang === 'ur' ? 'Kal' : 'Tomorrow';

  return d.toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
}

