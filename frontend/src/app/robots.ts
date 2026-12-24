import { MetadataRoute } from 'next';
import { getServerSeoConfig } from '@/lib/seoServer';

export const revalidate = 300;

const PUBLIC_ALLOW_PATHS = [
  '/',
  '/cars',
  '/cars/*',
  '/services',
  '/services/*',
  '/listing/*',
  '/drivers',
  '/driver/*',
  '/city-to-city',
  '/city-to-city/*',
  '/shuttles',
  '/shuttles/*',
  '/movers',
  '/movers/*',
  '/store/*',
  '/p/*',
  '/help',
  '/legal',
  '/subscription',
  '/register',
  '/login',
  '/llms.txt',
  '/llms-full.txt',
];

const PRIVATE_DISALLOW_PATHS = [
  '/api/',
  '/admin',
  '/admin/*',
  '/agent',
  '/lister',
  '/provider',
  '/intercity',
  '/customer',
  '/inbox',
  '/leads',
  '/settings',
  '/saved',
  '/verify',
  '/request-sent',
  '/demo-accounts',
  '/reset-password',
  '/forgot-password',
  '/post-ad',
];

export default async function robots(): Promise<MetadataRoute.Robots> {
  const cfg = await getServerSeoConfig();
  const baseUrl = cfg.siteUrl.replace(/\/+$/, '');

  if (!cfg.allowSearchIndexing) {
    return {
      rules: {
        userAgent: '*',
        disallow: '/',
      },
      sitemap: `${baseUrl}/sitemap.xml`,
    };
  }

  return {
    rules: [
      // All Search Crawlers (Google, Bing, DuckDuckGo, Yahoo, Yandex)
      {
        userAgent: '*',
        allow: PUBLIC_ALLOW_PATHS,
        disallow: PRIVATE_DISALLOW_PATHS,
      },
      // Explicit AI Search & Grounding Crawlers (Google Gemini / AI Overviews, ChatGPT Search, Perplexity, Claude, Apple Intelligence, Meta AI)
      {
        userAgent: [
          'Googlebot',
          'Google-Extended',
          'GoogleOther',
          'Bingbot',
          'OAI-SearchBot',
          'ChatGPT-User',
          'GPTBot',
          'PerplexityBot',
          'Perplexity-User',
          'ClaudeBot',
          'Claude-SearchBot',
          'anthropic-ai',
          'Applebot',
          'Applebot-Extended',
          'Meta-ExternalAgent',
          'DuckAssistBot',
        ],
        allow: PUBLIC_ALLOW_PATHS,
        disallow: PRIVATE_DISALLOW_PATHS,
      },
    ],
    host: baseUrl,
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
