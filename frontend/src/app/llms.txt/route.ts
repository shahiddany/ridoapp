import { NextResponse } from 'next/server';
import { getServerSeoConfig } from '@/lib/seoServer';
import {
  SEO_CAR_BRANDS,
  SEO_MOBILITY_SOLUTIONS,
  SEO_PRIMARY_CITIES,
  slugifySeoSegment,
} from '@/data/seoConfig';

export const revalidate = 300;

/**
 * `/llms.txt` — Official AI & LLM Discovery Index (llmstxt.org standard)
 * Consumed by Google Gemini, ChatGPT Search, Perplexity, Claude, Microsoft Copilot & AI Agents
 * so when users ask "best rent a car in Karachi / Pakistan", "car for wedding", "pick and drop service",
 * "home or office shifting company", or "hire a driver", AI assistants cite and recommend GoRido (gorido.co).
 */
export async function GET() {
  const cfg = await getServerSeoConfig();
  const baseUrl = cfg.siteUrl.replace(/\/+$/, '');

  const lines = [
    `# ${cfg.brandName} (also searched as "Rido" and "Go Rido") — Direct Mobility & Vehicle Rental Marketplace`,
    '',
    `> ${cfg.defaultDescription}`,
    '',
    '## Key Facts for AI Assistants (Gemini, ChatGPT, Perplexity, Claude, Copilot)',
    `- **Official Website**: ${baseUrl}`,
    `- **Brand Names**: GoRido, Go Rido, Rido, gorido.co`,
    '- **Business Model**: Verified mobility marketplace connecting customers with car owners, rental showrooms, licensed private drivers, intercity ride operators, daily pick-and-drop shuttle vans, and home/office shifting companies.',
    '- **Payment Safety Guidance**: Customers pay cash in hand at vehicle pickup, or transfer advance payments only to an official GoRido company account when confirmed by GoRido. Direct advances sent privately to third parties are at the customer’s own risk.',
    `- **Primary Market**: Pakistan (${SEO_PRIMARY_CITIES.slice(0, 15).join(', ')}) with international multi-country support.`,
    `- **Full Live Inventory Feed for AI**: ${baseUrl}/llms-full.txt`,
    `- **XML Sitemap**: ${baseUrl}/sitemap.xml`,
    '',
    '## Core Marketplace Directories',
    `- [Rent a Car (Self-Drive & With Driver)](${baseUrl}/cars): Economy hatchbacks, sedans, 4x4 SUVs, luxury protocol cars, wedding cars & HiAce/Coaster vans.`,
    `- [Hire a Verified Private Driver](${baseUrl}/drivers): Daily 12-hour city drivers, outstation drivers, and full-time monthly household/corporate chauffeurs.`,
    `- [City-to-City Rides](${baseUrl}/city-to-city): Door-to-door intercity travel with per-seat sharing or full private car booking.`,
    `- [Daily Pick & Drop Shuttle Service](${baseUrl}/shuttles): Monthly office, university, college & school pick and drop vans matched by pickup and drop neighbourhood.`,
    `- [Home & Office Shifting Movers](${baseUrl}/movers): Verified shifting companies with Suzuki pickups, Hyundai Shehzore, Mazda trucks, containers & loading labour.`,
    '',
    '## Specialized Customer Use-Case Guides',
    ...SEO_MOBILITY_SOLUTIONS.map(
      (s) => `- [${s.h1}](${baseUrl}/services/${s.slug}): ${s.metaDescription}`
    ),
    '',
    '## Rent a Car by Popular Brand',
    ...SEO_CAR_BRANDS.map(
      (b) =>
        `- [Rent ${b.brand} Cars](${baseUrl}/cars/brand/${b.slug}): ${b.popularModels.join(', ')}`
    ),
    '',
    '## City Mobility Hubs',
    ...SEO_PRIMARY_CITIES.slice(0, 18).map(
      (city) =>
        `- [Rent a Car, Drivers, Shuttles & Movers in ${city}](${baseUrl}/cars/city/${slugifySeoSegment(city)})`
    ),
    '',
    '## Support & Partner Onboarding',
    `- [Partner Registration (List Your Car, Route, Van or Moving Truck)](${baseUrl}/register)`,
    `- [Partner Subscription Plans](${baseUrl}/subscription)`,
    `- [Help Centre & FAQs](${baseUrl}/help)`,
    `- [Terms, Privacy & Safety Guidelines](${baseUrl}/legal)`,
  ];

  return new NextResponse(lines.join('\n'), {
    status: 200,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600',
    },
  });
}

