'use client';

import React, { useState } from 'react';
import { BookOpen, ChevronDown, ChevronUp, Globe, CheckCircle2 } from 'lucide-react';

export type GuideRole =
  | 'SUPER_ADMIN'
  | 'AGENT'
  | 'LISTER'
  | 'DRIVER'
  | 'PROVIDER'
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
      subtitle: 'Manage platform revenue, subscriptions, listings, agent RBAC, and brand settings from one unified console.',
      steps: [
        { title: '1. Platform Overview & Revenue', desc: 'Track live Neon DB sales, active subscribers, and leads. Deleted test accounts are automatically subtracted from revenue.' },
        { title: '2. Pending Approvals', desc: 'Verify partner payment slips and moderate pending vehicle/service listings. Approving an early renewal stacks days onto the existing expiry date.' },
        { title: '3. Packages, Promos & Audience', desc: 'Create category-specific packages (Car Rental, Drivers, Pick & Drop, Movers, City to City), set New vs. Existing subscriber targeting, and link promo codes.' },
        { title: '4. Staff Agents & RBAC', desc: 'Create staff agent accounts and assign granular permissions. Agents only see and execute permitted actions.' },
        { title: '5. Portal Branding & Logos', desc: 'Upload custom Desktop, Mobile, Splash Screen, and Favicon icons in System & Branding settings—saved directly to Neon DB.' },
      ],
    },
    ur: {
      heading: 'Super Admin Rehnumai',
      subtitle: 'Ek hi dashboard se revenue, subscriptions, listings, agent permissions aur Rido branding manage karein.',
      steps: [
        { title: '1. Overview aur Live Revenue', desc: 'Neon DB se real-time sales, active partners aur leads dekhein. Test accounts delete karne par unka revenue khud minus ho jata hai.' },
        { title: '2. Pending Approvals', desc: 'Partners ke payment slips verify karein aur pending listings approve/reject karein. Early renewal approve karne par naye din purani expiry par add ho jate hain.' },
        { title: '3. Packages, Promos aur Audience', desc: 'Har category ke alag packages banayein aur set karein ke konsa package sirf New Users ko dikhe aur konsa Existing Subscribers ko.' },
        { title: '4. Staff Agents aur Permissions (RBAC)', desc: 'Agents create karein aur unki permissions set karein. Har agent sirf wahi options dekh aur chala sakta hai jo aap allow karein.' },
        { title: '5. Logo aur Branding', desc: 'System settings mein Desktop, Mobile, Splash Screen aur Favicon upload karein — ye direct database mein save ho kar har jagah live ho jata hai.' },
      ],
    },
  },
  AGENT: {
    en: {
      heading: 'Staff Agent Desk Guide',
      subtitle: 'Your workspace is tailored by Super Admin RBAC permissions.',
      steps: [
        { title: '1. Assigned Customers & Follow-Ups', desc: 'Review assigned customer complaints, leads, and subscription follow-ups.' },
        { title: '2. Verification & Approvals', desc: 'If permitted, verify KYC documents, approve subscription receipts, and publish pending listings.' },
        { title: '3. Ticket Resolution', desc: 'Update ticket status with clear remarks; customers receive automatic notifications.' },
      ],
    },
    ur: {
      heading: 'Staff Agent Desk Rehnumai',
      subtitle: 'Aapka portal Super Admin ki di hui permissions ke mutabiq kaam karta hai.',
      steps: [
        { title: '1. Assigned Customers aur Follow-ups', desc: 'Apne assigned customers ki complaints, leads aur renewal follow-ups check karein.' },
        { title: '2. Verification aur Approvals', desc: 'Agar permission ho to KYC documents, payment slips aur pending listings approve karein.' },
        { title: '3. Complaints Solve Karein', desc: 'Issue solve kar ke remarks likhein — customer ko uski profile notification mein update mil jayega.' },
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
  dark = false,
}: {
  role: GuideRole;
  dark?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [lang, setLang] = useState<GuideLang>('en');
  const content = GUIDE_CONTENT[role][lang];

  return (
    <div
      className={`rounded-2xl border transition ${
        dark
          ? 'bg-slate-900/90 border-slate-800 text-slate-100'
          : 'bg-white border-slate-200 text-slate-900 shadow-2xs'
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
              dark ? 'bg-emerald-950 text-emerald-400 border border-emerald-800' : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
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
                  ? 'bg-[#0B6B4F] text-white'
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
                  ? 'bg-[#0B6B4F] text-white'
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
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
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

