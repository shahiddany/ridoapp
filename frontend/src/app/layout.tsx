import type { Metadata, Viewport } from "next";
import Script from "next/script";
import { Inter, Outfit, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { Providers } from "./providers";
import { getServerSeoConfig } from "@/lib/seoServer";
import { buildGlobalGoRidoJsonLd } from "@/data/seoConfig";
import { ClarityAnalyticsBoot } from "@/components/ClarityAnalyticsBoot";

const fontInter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-inter",
  display: "swap",
});
const fontHeading = Outfit({
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  variable: "--font-heading",
  display: "swap",
});
const fontMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "700"],
  variable: "--font-mono",
  display: "swap",
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#14213D" },
    { media: "(prefers-color-scheme: dark)", color: "#0B1120" },
  ],
  colorScheme: "light dark",
};

export async function generateMetadata(): Promise<Metadata> {
  const cfg = await getServerSeoConfig();
  const baseUrl = cfg.siteUrl.replace(/\/+$/, "");

  const otherVerification: Record<string, string> = {};
  if (cfg.bingSiteVerification) {
    otherVerification["msvalidate.01"] = cfg.bingSiteVerification;
  }

  return {
    metadataBase: new URL(baseUrl),
    applicationName: cfg.brandName,
    title: {
      default: cfg.defaultTitle,
      template: cfg.titleTemplate,
    },
    description: cfg.defaultDescription,
    keywords: cfg.defaultKeywords,
    authors: [{ name: cfg.brandName, url: baseUrl }],
    creator: cfg.brandName,
    publisher: cfg.brandName,
    category: "transportation",
    manifest: "/manifest.json",
    alternates: {
      canonical: baseUrl,
      languages: {
        "en": baseUrl,
        "en-PK": baseUrl,
        "x-default": baseUrl,
      },
    },
    robots: cfg.allowSearchIndexing
      ? {
          index: true,
          follow: true,
          googleBot: {
            index: true,
            follow: true,
            "max-image-preview": "large",
            "max-snippet": -1,
            "max-video-preview": -1,
          },
        }
      : {
          index: false,
          follow: false,
        },
    verification: {
      ...(cfg.googleSiteVerification ? { google: cfg.googleSiteVerification } : {}),
      ...(cfg.yandexVerification ? { yandex: cfg.yandexVerification } : {}),
      ...(Object.keys(otherVerification).length > 0 ? { other: otherVerification } : {}),
    },
    openGraph: {
      type: "website",
      url: baseUrl,
      siteName: cfg.brandName,
      title: cfg.defaultTitle,
      description: cfg.defaultDescription,
      locale: "en_US",
    },
    twitter: {
      card: "summary_large_image",
      title: cfg.defaultTitle,
      description: cfg.defaultDescription,
    },
    icons: {
      icon: [
        { url: "/favicon-32.png", sizes: "32x32", type: "image/png" },
        { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
        { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
        { url: "/icon.svg", type: "image/svg+xml" },
      ],
      apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
    },
    appleWebApp: {
      capable: true,
      statusBarStyle: "default",
      title: cfg.brandName,
    },
  };
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const seoCfg = await getServerSeoConfig();
  const globalJsonLd = buildGlobalGoRidoJsonLd(seoCfg);

  const ga4Id = /^G-[A-Z0-9]+$/i.test(seoCfg.ga4MeasurementId)
    ? seoCfg.ga4MeasurementId
    : "";
  const gtmId = /^GTM-[A-Z0-9]+$/i.test(seoCfg.gtmContainerId)
    ? seoCfg.gtmContainerId
    : "";
  const clarityId = /^[a-z0-9]{6,24}$/i.test(seoCfg.clarityProjectId)
    ? seoCfg.clarityProjectId
    : "";

  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(globalJsonLd) }}
        />
        {clarityId && (
          <script
            id="clarity-head-bootstrap"
            dangerouslySetInnerHTML={{
              __html: `(function(c,l,a,r,i,t,y){if(l.getElementById("clarity-script"))return;c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};t=l.createElement(r);t.async=1;t.id="clarity-script";t.src="https://www.clarity.ms/tag/"+i+"?ref=npm";y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);})(window,document,"clarity","script","${clarityId}");`,
            }}
          />
        )}
      </head>
      <body
        suppressHydrationWarning
        className={`${fontInter.variable} ${fontHeading.variable} ${fontMono.variable} antialiased`}
      >
        {/* Google Analytics 4 (GA4) */}
        {ga4Id && (
          <>
            <Script
              src={`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(ga4Id)}`}
              strategy="afterInteractive"
            />
            <Script id="gorido-ga4-init" strategy="afterInteractive">
              {`window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());
gtag('config', '${ga4Id}', { send_page_view: true });`}
            </Script>
          </>
        )}

        {/* Google Tag Manager (GTM) */}
        {gtmId && (
          <Script id="gorido-gtm-init" strategy="afterInteractive">
            {`(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':
new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],
j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src=
'https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);
})(window,document,'script','dataLayer','${gtmId}');`}
          </Script>
        )}

        {/* Official @microsoft/clarity SDK + SPA Route Tracker */}
        {(clarityId || ga4Id) && (
          <ClarityAnalyticsBoot clarityId={clarityId} ga4Id={ga4Id} />
        )}

            {/* Static SSR Brand & Core Services Crawlable Summary for Googlebot & AI Search Grounding */}
            <noscript>
              <section aria-label="GoRido Direct Mobility Marketplace Overview">
                <h1>GoRido (Rido) — Rent a Car, Drivers, City-to-City Rides, Pick &amp; Drop Shuttles &amp; Home/Office Movers</h1>
                <p>
                  GoRido (gorido.co) connects customers with verified car owners, wedding and luxury car showrooms, airport pick and drop chauffeurs, licensed daily and monthly private drivers, intercity ride operators, office and school pick-and-drop vans, and home or office shifting companies across Karachi, Lahore, Islamabad, Rawalpindi, Faisalabad, Multan, Peshawar, and worldwide. Pay cash at pickup, or transfer advance only to an official GoRido account when confirmed by GoRido.
                </p>
              </section>
            </noscript>
            <div id="rido-app-root" suppressHydrationWarning>
              <Providers>{children}</Providers>
            </div>
      </body>
    </html>
  );
}
