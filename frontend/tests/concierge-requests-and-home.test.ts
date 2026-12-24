import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import {
  normalizeCarStandCategory,
  computeInclusiveDays,
  buildCardWhatsAppUrl,
} from '../src/hooks/useHomeMarketplace';
import { computeRoutePathAndMidpoint, CITY_MAP_POINTS } from '../src/components/home/shapes';

const ROOT = path.resolve(__dirname, '..');
const readSrc = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

describe('Home Page Redesign & Concierge Event Booking Flow', () => {
  it('switches Desktop (.gr-d) and Mobile (.gr-m) via pure CSS responsive classes without window.innerWidth branching', () => {
    const pageSrc = readSrc('src/app/page.tsx');
    expect(pageSrc).toContain('className="hidden md:block"');
    expect(pageSrc).toContain('<HomeDesktop home={home} />');
    expect(pageSrc).toContain('className="md:hidden"');
    expect(pageSrc).toContain('<HomeMobile home={home} />');
    expect(pageSrc).not.toContain('window.innerWidth');
  });

  it('keeps home-desktop.css and home-mobile.css imported untouched and maps vehicles without guessed facts', () => {
    const desktopSrc = readSrc('src/components/home/HomeDesktop.tsx');
    const mobileSrc = readSrc('src/components/home/HomeMobile.tsx');
    const hookSrc = readSrc('src/hooks/useHomeMarketplace.ts');

    expect(desktopSrc).toContain("import '@/styles/home-desktop.css'");
    expect(mobileSrc).toContain("import '@/styles/home-mobile.css'");
    // Zero guessed fallback facts ('2024', 'Automatic', 'Petrol') when DB fields are null
    expect(hookSrc).not.toMatch(/model_year\s*\|\|\s*['"]202\d['"]/);
    expect(hookSrc).not.toMatch(/transmission\s*\|\|\s*['"]Automatic['"]/);
    expect(hookSrc).not.toMatch(/fuel_type\s*\|\|\s*['"]Petrol['"]/);
  });

  it('normalizes car stand categories, inclusive rental days, WhatsApp prefill, and intercity road paths', () => {
    expect(normalizeCarStandCategory('Hatchback', 'Suzuki Alto')).toBe('Hatchback');
    expect(normalizeCarStandCategory('Sedan', 'Toyota HiAce Grand Cabin')).toBe('Van & HiAce');
    expect(normalizeCarStandCategory('SUV', 'Toyota Fortuner')).toBe('Luxury');
    expect(normalizeCarStandCategory('SUV', 'KIA Sportage')).toBe('SUV & 4×4');
    expect(normalizeCarStandCategory('', 'Honda City')).toBe('Sedan');

    expect(computeInclusiveDays('2026-12-30', '2026-12-31')).toBe(2);
    expect(computeInclusiveDays('2026-12-30', '2026-12-30')).toBe(1);
    expect(computeInclusiveDays('2026-12-31', '2026-12-30')).toBe(0);

    const waUrl = buildCardWhatsAppUrl({
      phone: '0300 1234567',
      service: 'car',
      title: 'Toyota Yaris ATIV X',
      facts: ['2024', 'Automatic', 'Petrol'],
      priceText: 'Rs 5,500',
      unitText: 'a day',
      placeLine: 'Shahrah-e-Faisal, Karachi',
      pickupDate: '2026-12-25',
      returnDate: '2026-12-27',
      href: '/listing/test-1',
    });
    expect(waUrl).toContain('https://wa.me/923001234567?text=');
    expect(decodeURIComponent(waUrl)).toContain('Car: Toyota Yaris ATIV X');
    expect(decodeURIComponent(waUrl)).toContain('Dates:');

    const route = computeRoutePathAndMidpoint(true, 'Karachi', 'Lahore', CITY_MAP_POINTS);
    expect(route.pts.length).toBeGreaterThan(2);
    expect(route.pathD.startsWith('M')).toBe(true);
  });

  it('wires PostgreSQL concierge_requests API into Home modal, Super Admin desk, and Agent desk', () => {
    const apiSrc = readSrc('src/app/api/concierge-requests/route.ts');
    const deskSrc = readSrc('src/components/ConciergeEventRequestsDesk.tsx');
    const adminSrc = readSrc('src/app/admin/page.tsx');
    const agentSrc = readSrc('src/app/agent/page.tsx');

    expect(apiSrc).toContain('CREATE TABLE IF NOT EXISTS concierge_requests');
    expect(apiSrc).toContain('assigned_agent_id');
    expect(deskSrc).toContain('/api/concierge-requests');
    expect(adminSrc).toContain("activeTab === 'event_requests'");
    expect(adminSrc).toContain('ConciergeEventRequestsDesk');
    expect(agentSrc).toContain("activeTab === 'event_requests'");
    expect(agentSrc).toContain('ConciergeEventRequestsDesk');
  });
});

