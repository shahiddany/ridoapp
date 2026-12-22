'use client';

import React, { useState, useEffect, useRef } from 'react';
import { BookOpen, ChevronDown, ChevronUp, Globe, CheckCircle2 } from 'lucide-react';
import { getRoleTheme, RoleThemeTone } from '@/lib/roleTheme';

/**
 * Invisible anchor placed at the top of a dashboard's <main> canvas.
 * Whenever `activeTab` changes (after initial mount), if the user is on mobile
 * or has scrolled past the top of <main>, smoothly scrolls the active tab content into view.
 */
export function DashboardTabScrollAnchor({ activeTab }: { activeTab: string }) {
  const anchorRef = useRef<HTMLDivElement | null>(null);
  const mountedRef = useRef(false);

  useEffect(() => {
    if (typeof window !== 'undefined' && activeTab) {
      window.dispatchEvent(new CustomEvent('safarpk_active_tab_changed', { detail: { tab: activeTab } }));
    }
    if (!mountedRef.current) {
      mountedRef.current = true;
      return;
    }
    const el = anchorRef.current;
    if (!el || typeof window === 'undefined') return;
    const rect = el.getBoundingClientRect();
    // Scroll into view if the top of the tab canvas is above viewport or far down on mobile
    if (rect.top < 0 || rect.top > window.innerHeight * 0.45) {
      const targetY = Math.max(0, window.scrollY + rect.top - 76);
      window.scrollTo({ top: targetY, behavior: 'smooth' });
    }
  }, [activeTab]);

  return <div ref={anchorRef} className="h-0 w-full" aria-hidden="true" />;
}

export type GuideRole =
  | 'SUPER_ADMIN'
  | 'AGENT'
  | 'LISTER'
  | 'DRIVER'
  | 'PROVIDER'
  | 'PICK_AND_DROP'
  | 'SHIFTING'
  | 'CITY_TO_CITY'
  | 'CUSTOMER';

type GuideLang = 'en' | 'ur';

interface GuideStep {
  title: string;
  desc: string;
}

const GUIDE_CONTENT: Record<GuideRole, Record<GuideLang, { heading: string; subtitle: string; steps: GuideStep[] }>> = {
  SUPER_ADMIN: {
    en: {
      heading: 'Super Admin Control Guide',
      subtitle: 'Manage platform revenue, white-glove partner concierge operations, Featured & #1 Top Trusted ads, agent RBAC, and brand settings from one unified console.',
      steps: [
        { title: '1. Overview & Quick Partner Concierge', desc: 'Track live Neon DB revenue and pick any partner to extend days, assign a paid package, activate Featured Ads + Blue Verified Star, or post listings on their behalf.' },
        { title: '2. Approvals & Mandatory TID Check', desc: 'Verify partner payment slips with duplicate-TID fraud protection and approve pending listings across all 5 categories.' },
        { title: '3. Featured Ads & #1 Top Trusted', desc: 'Pin 1 Top Trusted Partner per category permanently at Rank #1, manage Featured duration tiers (7d/15d/30d), and grant Featured slots.' },
        { title: '4. Packages, Promos & Audience', desc: 'Create category-specific packages (Rent-a-Car, Drivers, Pick & Drop, Movers, City to City), target New vs. Existing subscribers, and configure bank/wallet accounts.' },
        { title: '5. Staff Agents & Concierge RBAC', desc: 'Create staff agents and toggle permissions for package activation, Featured/Verified grants, and posting/editing partner listings.' },
      ],
    },
    ur: {
      heading: 'Super Admin Rehnumai',
      subtitle: 'Ek hi unified console se live revenue, partner concierge management, Featured aur #1 Top Trusted ads, aur agent permissions chalaein.',
      steps: [
        { title: '1. Overview aur Partner Concierge Desk', desc: 'Kisi bhi partner ka package khud select/activate karein, Featured Ads + Blue Verified Badge lagayein, ya unke liye listings post aur manage karein.' },
        { title: '2. Approvals aur Duplicate TID Check', desc: 'Payment slip se Transaction ID verify karein (duplicate TID fraud check ke sath) aur pending listings approve karein.' },
        { title: '3. Featured Ads aur #1 Top Trusted', desc: 'Har category mein 1 Top Trusted Partner ko hamesha #1 par pin karein aur Featured ads (7d/15d/30d) manage karein.' },
        { title: '4. Packages, Promos aur Bank Accounts', desc: 'Har service ke alag packages banayein, New vs Existing subscribers set karein, aur receiving accounts dynamic update karein.' },
        { title: '5. Staff Agents aur RBAC Permissions', desc: 'Agents ko package activate karne, Featured/Verified dene, aur partners ki listings post/manage karne ki permissions dein.' },
      ],
    },
  },
  AGENT: {
    en: {
      heading: 'Staff Agent Desk Guide',
      subtitle: 'Your workspace is dynamically controlled by Super Admin RBAC permissions.',
      steps: [
        { title: '1. Assigned Leads & Renewal Follow-Ups', desc: 'Follow up with unsubscribed or expiring partners and assigned customer inquiries.' },
        { title: '2. White-Glove Partner Concierge', desc: 'When permitted, record direct partner payments (with mandatory TID), activate packages, turn on paid Featured Ads & Verified badges, and post/edit listings for busy partners.' },
        { title: '3. Approvals & Ticket Resolution', desc: 'Verify KYC documents, approve payment slips, moderate listings, and resolve tickets with clear remarks.' },
      ],
    },
    ur: {
      heading: 'Staff Agent Desk Rehnumai',
      subtitle: 'Aapka portal Super Admin ki di hui permissions ke mutabiq live database par kaam karta hai.',
      steps: [
        { title: '1. Assigned Leads aur Follow-ups', desc: 'Expiring ya unsubscribed partners se rabta karein aur leads convert karein.' },
        { title: '2. Partner Concierge Management', desc: 'Agar permission ho to partners ki company payment (Transaction ID ke sath) enter kar ke package activate karein, Featured/Verified on karein, aur unke liye listings post karein.' },
        { title: '3. Approvals aur Ticket Solve', desc: 'Payment slips aur listings verify karein aur complaints remarks ke sath solve karein.' },
      ],
    },
  },
  LISTER: {
    en: {
      heading: 'Fleet Partner Guide',
      subtitle: 'List vehicles, manage availability, track leads, and grow with Featured slots.',
      steps: [
        { title: '1. Subscription & Quota', desc: 'Your active plan, expiry date, and vehicle quota load live from the database. Renew early anytime to stack extra days.' },
        { title: '2. Add & Manage Vehicles', desc: 'Post vehicles with clear photos, city, and daily/monthly rates. New ads go live after moderation approval.' },
        { title: '3. Featured Spotlight', desc: 'Use Featured slots from your plan or checkout add-ons to pin your top vehicles at the top of search.' },
        { title: '4. Leads & Analytics', desc: 'Monitor views, WhatsApp clicks, and booking requests in real time.' },
      ],
    },
    ur: {
      heading: 'Fleet Partner Rehnumai',
      subtitle: 'Apni gaariyan list karein, leads track karein aur Featured slots se zyada bookings hasil karein.',
      steps: [
        { title: '1. Subscription aur Quota', desc: 'Aapka active plan, expiry date aur gaariyon ka quota live database se show hota hai. Renewal lene par naye din purani date mein add ho jate hain.' },
        { title: '2. Gaari Add Karein', desc: 'Saaf tasweerein, shehar aur kiraya daal kar vehicle add karein. Approval ke baad gaari live ho jati hai.' },
        { title: '3. Featured Spotlight', desc: 'Apne package ke mutabiq apni best gaariyon ko Featured mark karein taake woh search mein sab se upar nazar aayein.' },
        { title: '4. Leads aur Analytics', desc: 'Apni har gaari ke views, WhatsApp clicks aur booking requests live dekhein.' },
      ],
    },
  },
  DRIVER: {
    en: {
      heading: 'Chauffeur Partner Guide',
      subtitle: 'Keep your profile verified, toggle duty status, and receive direct hiring calls.',
      steps: [
        { title: '1. Duty & Availability', desc: 'Switch between Online and Offline anytime. Keep your rates and operating city updated.' },
        { title: '2. KYC & Documents', desc: 'Upload valid CNIC and Driving License to earn the Verified Chauffeur badge.' },
        { title: '3. Subscription & Featured Boost', desc: 'Activate your Chauffeur Pass and use Featured boost to appear first in driver searches.' },
      ],
    },
    ur: {
      heading: 'Chauffeur Partner Rehnumai',
      subtitle: 'Apni profile verified rakhein aur direct customer calls hasil karein.',
      steps: [
        { title: '1. Online / Offline Status', desc: 'Jab kaam ke liye available hon to Online rakhein, aur apna kiraya aur city update rakhein.' },
        { title: '2. CNIC aur License Verification', desc: 'Apna CNIC aur Driving License upload karein taake Verified badge mile.' },
        { title: '3. Plan aur Featured Boost', desc: 'Apna Chauffeur Pass active rakhein aur Featured boost se search mein top par aayein.' },
      ],
    },
  },
  PICK_AND_DROP: {
    en: {
      heading: 'Pick & Drop Shuttle Guide',
      subtitle: 'Manage daily commuter routes, intermediate stops, live seat occupancy, and passenger passes.',
      steps: [
        { title: '1. Routes & Stops', desc: 'Publish school, university, and office shuttle routes with scheduled intermediate stops and monthly/daily fares.' },
        { title: '2. Shuttles & Captains', desc: 'Register passenger vans/coasters, allot in-house drivers, or hire Rido-listed captains.' },
        { title: '3. Featured & Pass Log', desc: 'Feature your top commuter routes in search and record direct monthly passenger passes in Pass Log.' },
      ],
    },
    ur: {
      heading: 'Pick & Drop Shuttle Rehnumai',
      subtitle: 'Daily school, university aur office shuttle routes, stops aur seats aasani se manage karein.',
      steps: [
        { title: '1. Routes aur Stops', desc: 'Apne pickup/dropoff stops, subah/shaam timings aur monthly/daily kiraya add karein.' },
        { title: '2. Shuttles aur Drivers', desc: 'Apni passenger vans/coasters add karein aur company drivers ya Rido-listed captains allot karein.' },
        { title: '3. Featured aur Pass Log', desc: 'Apne best routes ko Featured karein aur direct monthly passengers ka record Pass Log mein rakhein.' },
      ],
    },
  },
  SHIFTING: {
    en: {
      heading: 'Movers & Cargo Partner Guide',
      subtitle: 'Manage moving trucks, base/per-km & helper tariffs, customer quotes, and direct shifting jobs.',
      steps: [
        { title: '1. Trucks & Fare Calculator', desc: 'Register moving vehicles (Shehzore, Ravi, Mazda) and set base fare, per-km distance rate, and helper charges.' },
        { title: '2. Shifting Quotes & Drivers', desc: 'Respond to incoming moving quotations, allot drivers, and hire Rido-listed captains when needed.' },
        { title: '3. Featured & Job Log', desc: 'Feature your moving fleet at the top of search and log direct shifting/cargo jobs with client IDs.' },
      ],
    },
    ur: {
      heading: 'Movers aur Cargo Rehnumai',
      subtitle: 'Moving trucks, per-km aur labour rates, customer quotes aur direct jobs manage karein.',
      steps: [
        { title: '1. Trucks aur Rates', desc: 'Apne moving trucks register karein aur base fare, per-km aur helper charges set karein.' },
        { title: '2. Shifting Quotes aur Drivers', desc: 'Customers ke shifting quotes check karein, drivers assign karein ya Rido captains hire karein.' },
        { title: '3. Featured aur Job Log', desc: 'Apni service ko Featured karein aur direct home/cargo shifting jobs Job Log mein save karein.' },
      ],
    },
  },
  PROVIDER: {
    en: {
      heading: 'Shuttles & Movers Partner Guide',
      subtitle: 'Manage Pick & Drop routes, seat availability, and Home Shifting / Cargo quotes.',
      steps: [
        { title: '1. Routes & Fleet', desc: 'Add pickup/dropoff stops, timings, and monthly fares for shuttles, or base/per-km rates for movers.' },
        { title: '2. Featured Spotlight', desc: 'Feature your top routes or moving service using your subscription Featured quota.' },
        { title: '3. Billing & Early Renewal', desc: 'View verified invoices and renew before expiry without losing remaining days.' },
      ],
    },
    ur: {
      heading: 'Shuttles aur Movers Rehnumai',
      subtitle: 'Pick & Drop routes, seats aur Home Shifting / Cargo quotes aasani se manage karein.',
      steps: [
        { title: '1. Routes aur Fleet', desc: 'Apne stops, timings aur monthly kiraya add karein ya movers ke per-km rates set karein.' },
        { title: '2. Featured Spotlight', desc: 'Apne package ke Featured quota se apni service ko top search mein lagayein.' },
        { title: '3. Billing aur Renewal', desc: 'Apni invoices dekhein aur expiry se pehle renew karein — bache hue din zaya nahi honge.' },
      ],
    },
  },
  CITY_TO_CITY: {
    en: {
      heading: 'Intercity Operator Guide',
      subtitle: 'Publish city-to-city carpool and private highway routes.',
      steps: [
        { title: '1. Publish Highway Routes', desc: 'Set origin, destination, motorway route, seat count, and per-seat or full-car fares.' },
        { title: '2. Feature Top Routes', desc: 'Highlight your busiest routes at the top of City-to-City search.' },
        { title: '3. Passenger Inquiries', desc: 'Respond quickly to WhatsApp and call inquiries from travelers.' },
      ],
    },
    ur: {
      heading: 'City-to-City Operator Rehnumai',
      subtitle: 'Intercity carpool aur private highway routes publish karein.',
      steps: [
        { title: '1. Highway Routes Banayein', desc: 'Origin, destination, motorway route, seats aur per-seat/full-car kiraya set karein.' },
        { title: '2. Route Featured Karein', desc: 'Apne behtareen routes ko City-to-City search mein sab se upar show karwayein.' },
        { title: '3. Passenger Inquiries', desc: 'Musafiron ki WhatsApp aur phone calls par foran jawab dein.' },
      ],
    },
  },
  CUSTOMER: {
    en: {
      heading: 'Customer Portal Guide',
      subtitle: 'Track bookings, saved vehicles, driver requests, and support tickets.',
      steps: [
        { title: '1. Browse & Book', desc: 'Explore verified vehicles, chauffeurs, shuttles, city-to-city rides, and movers across your city.' },
        { title: '2. Saved Wishlist & History', desc: 'View your saved vehicles and past WhatsApp/call/booking inquiries.' },
        { title: '3. Support & Notifications', desc: 'Submit complaints or support tickets and track agent updates right in your notifications.' },
      ],
    },
    ur: {
      heading: 'Customer Portal Rehnumai',
      subtitle: 'Apni bookings, saved gaariyan aur support tickets yahan dekhein.',
      steps: [
        { title: '1. Search aur Book Karein', desc: 'Apne shehar mein verified gaariyan, drivers, shuttles, intercity rides aur movers talash karein.' },
        { title: '2. Wishlist aur History', desc: 'Apni pasandida gaariyan save karein aur purani booking requests dekhein.' },
        { title: '3. Support aur Notifications', desc: 'Koi bhi complaint darj karein aur agent ka jawab apni notifications mein dekhein.' },
      ],
    },
  },
};

export function InAppUserGuide({
  role,
  themeTone,
  dark = false,
}: {
  role: GuideRole;
  themeTone?: RoleThemeTone;
  dark?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [lang, setLang] = useState<GuideLang>('en');
  const content = GUIDE_CONTENT[role][lang];
  const resolvedTone: RoleThemeTone =
    themeTone ||
    (role === 'CITY_TO_CITY'
      ? 'teal'
      : role === 'DRIVER'
      ? 'sky'
      : role === 'PICK_AND_DROP'
      ? 'violet'
      : role === 'PROVIDER' || role === 'SHIFTING'
      ? 'orange'
      : 'emerald');
  const theme = getRoleTheme(resolvedTone);

  return (
    <div
      className={`mt-6 rounded-2xl border transition ${
        dark
          ? 'bg-slate-900/70 border-slate-800 text-slate-100'
          : 'bg-slate-50/90 border-slate-200/90 text-slate-900'
      }`}
    >
      <div className="px-4 py-3 flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="flex items-center gap-2 text-left cursor-pointer"
        >
          <span
            className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
              dark ? 'bg-emerald-950 text-emerald-400 border border-emerald-800' : theme.iconBox
            }`}
          >
            <BookOpen className="w-4 h-4" />
          </span>
          <div>
            <span className="text-xs sm:text-sm font-extrabold block leading-tight">
              {content.heading}
            </span>
            <span className={`text-[11px] block ${dark ? 'text-slate-400' : 'text-slate-500'}`}>
              {lang === 'en' ? 'Quick step-by-step guide' : 'Aasan rehnumai (Roman Urdu)'}
            </span>
          </div>
          {open ? <ChevronUp className="w-4 h-4 ml-1 opacity-70" /> : <ChevronDown className="w-4 h-4 ml-1 opacity-70" />}
        </button>

        <div className="flex items-center gap-1.5">
          <Globe className={`w-3.5 h-3.5 ${dark ? 'text-slate-400' : 'text-slate-500'}`} />
          <div className={`inline-flex rounded-lg p-0.5 border text-[11px] font-bold ${dark ? 'bg-slate-950 border-slate-800' : 'bg-slate-100 border-slate-200'}`}>
            <button
              type="button"
              onClick={() => { setLang('en'); setOpen(true); }}
              className={`px-2 py-1 rounded-md transition cursor-pointer ${
                lang === 'en'
                  ? `${theme.btnBg} text-white`
                  : dark ? 'text-slate-400 hover:text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              English
            </button>
            <button
              type="button"
              onClick={() => { setLang('ur'); setOpen(true); }}
              className={`px-2 py-1 rounded-md transition cursor-pointer ${
                lang === 'ur'
                  ? `${theme.btnBg} text-white`
                  : dark ? 'text-slate-400 hover:text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Roman Urdu
            </button>
          </div>
        </div>
      </div>

      {open && (
        <div className={`px-4 pb-4 pt-2 border-t space-y-3 ${dark ? 'border-slate-800' : 'border-slate-100'}`}>
          <p className={`text-xs ${dark ? 'text-slate-300' : 'text-slate-600'}`}>{content.subtitle}</p>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {content.steps.map((s) => (
              <div
                key={s.title}
                className={`p-3 rounded-xl border space-y-1 ${
                  dark ? 'bg-slate-950/80 border-slate-800' : 'bg-slate-50 border-slate-200/80'
                }`}
              >
                <div className="flex items-center gap-1.5 text-xs font-extrabold">
                  <CheckCircle2 className={`w-3.5 h-3.5 shrink-0 ${dark ? 'text-emerald-500' : theme.btnText}`} />
                  <span>{s.title}</span>
                </div>
                <p className={`text-[11px] leading-relaxed ${dark ? 'text-slate-400' : 'text-slate-600'}`}>{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

