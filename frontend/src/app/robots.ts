import { MetadataRoute } from 'next';
import { getServerSeoConfig } from '@/lib/seoServer';

export const revalidate = 300;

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
      {
        userAgent: '*',
        allow: [
          '/',
          '/cars',
          '/cars/*',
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
        ],
        disallow: [
          '/api/',
          '/admin',
          '/admin/*',
          '/agent',
          '/lister',
          '/provider',
          '/customer',
          '/inbox',
          '/leads',
          '/settings',
          '/saved',
          '/verify',
          '/request-sent',
          '/demo-accounts',
          '/reset-password',
        ],
      },
    ],
    host: baseUrl,
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
