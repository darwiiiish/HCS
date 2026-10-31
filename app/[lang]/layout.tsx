import type { Metadata } from "next";
import { Archivo, Aref_Ruqaa, Almarai, Bodoni_Moda } from "next/font/google";
import { copy, LANGS, type Lang } from "@/content/copy";
import { FOUNDERS } from "@/content/about";
import { businessEmail } from "@/content/company-review";
import { BRAND, BRAND_FULL, SITE_URL } from "@/content/site";
import "../globals.css";
import "../navigation.css";
import "../contact-form.css";
import "../faq.css";

const archivo = Archivo({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-archivo",
});

// The Arabic faces are only used on /ar; preloading them made every English visit fetch them too.
const arefRuqaa = Aref_Ruqaa({
  subsets: ["arabic"],
  weight: ["400", "700"],
  display: "swap",
  preload: false,
  variable: "--font-aref",
});

const almarai = Almarai({
  subsets: ["arabic"],
  weight: ["300", "400", "700"],
  display: "swap",
  preload: false,
  variable: "--font-almarai",
});

const folio = Bodoni_Moda({
  subsets: ["latin"],
  weight: ["400", "500"],
  display: "swap",
  variable: "--font-folio",
});

export function generateStaticParams() {
  return LANGS.map((lang) => ({ lang }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  const t = copy[(LANGS as string[]).includes(lang) ? (lang as Lang) : "en"];
  const active: Lang = (LANGS as string[]).includes(lang) ? (lang as Lang) : "en";
  return {
    metadataBase: new URL(SITE_URL),
    // Search results show this title; shared-link previews keep the shorter one below.
    title: t.meta.searchTitle,
    description: t.meta.description,
    alternates: {
      canonical: `/${active}`,
      // "/" only redirects, so it can't be a hreflang target; English is the default.
      languages: { en: "/en", ar: "/ar", "x-default": "/en" },
    },
    openGraph: {
      type: "website",
      siteName: BRAND_FULL,
      // Plain Arabic, not one country's: the page is for Egypt and the rest of the Middle East alike.
      locale: active === "ar" ? "ar_AR" : "en_US",
      alternateLocale: active === "ar" ? "en_US" : "ar_AR",
      url: `/${active}`,
      title: t.meta.title,
      description: t.meta.description,
      images: [{ url: "/assets/og-hcs.jpg", width: 1200, height: 630, alt: t.hero.alt }],
    },
    twitter: {
      card: "summary_large_image",
      title: t.meta.title,
      description: t.meta.description,
      images: ["/assets/og-hcs.jpg"],
    },
  };
}

export default async function RootLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  const active: Lang = (LANGS as string[]).includes(lang) ? (lang as Lang) : "en";
  const t = copy[active];

  const fontVars =
    active === "ar"
      ? { "--font-display": "var(--font-aref)", "--font-body": "var(--font-almarai)" }
      : { "--font-display": "var(--font-folio)", "--font-body": "var(--font-archivo)" };

  return (
    <html lang={active} dir={t.dir} data-intro="loading" suppressHydrationWarning>
      <head>
        <noscript>
          <style>{`html[data-intro] { overflow: auto; } .preloader { display: none !important; } html[data-intro] .horse-reveal__image { scale: 1; filter: none; } html[data-intro] .horse-reveal__shadow { opacity: 1; } html[data-intro] .horse-reveal__wordmark-ink > span { opacity: 1; transform: none; clip-path: none; } html[data-intro] .site-nav, html[data-intro] .hero-quote, html[data-intro] .hero-end-rule { opacity: 1; translate: none; }`}</style>
        </noscript>
      </head>
      <body
        className={`${archivo.variable} ${arefRuqaa.variable} ${almarai.variable} ${folio.variable}`}
        style={fontVars as React.CSSProperties}
      >
        {children}
        {/* Only what is settled: the name, the two languages, the description, the email,
            the country and region, and what the product does. No street address, rating,
            founding date or price, because none of those are decided. Search engines need
            absolute URLs here. */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@graph": [
                {
                  "@type": "Organization",
                  "@id": `${SITE_URL}/#organization`,
                  name: BRAND,
                  alternateName: ["HCS", BRAND_FULL],
                  description: t.meta.description,
                  url: SITE_URL,
                  logo: {
                    "@type": "ImageObject",
                    "@id": `${SITE_URL}/#logo`,
                    url: `${SITE_URL}/assets/hcs-capital-horse-logo-v5.png`,
                    contentUrl: `${SITE_URL}/assets/hcs-capital-horse-logo-v5.png`,
                    width: 800,
                    height: 428,
                    caption: `${BRAND_FULL} logo`,
                  },
                  image: {
                    "@type": "ImageObject",
                    url: `${SITE_URL}/assets/og-hcs.jpg`,
                    contentUrl: `${SITE_URL}/assets/og-hcs.jpg`,
                    width: 1200,
                    height: 630,
                    caption: t.hero.alt,
                  },
                  email: businessEmail,
                  address: { "@type": "PostalAddress", addressLocality: "Cairo", addressRegion: "Cairo Governorate", addressCountry: "EG" },
                  areaServed: [
                    { "@type": "Country", name: "Egypt" },
                    { "@type": "City", name: "Cairo" },
                    { "@type": "Country", name: "Saudi Arabia" },
                    { "@type": "Country", name: "United Arab Emirates" },
                    { "@type": "Place", name: "Gulf Cooperation Council countries" },
                  ],
                  contactPoint: {
                    "@type": "ContactPoint",
                    contactType: "sales",
                    email: businessEmail,
                    availableLanguage: ["English", "Arabic"],
                  },
                  founder: FOUNDERS.map((f) => ({ "@type": "Person", name: f[active] })),
                  // Lets assistants file the brand under the right subject, not the other "HCS"s.
                  knowsAbout: ["AI horse monitoring", "Stable cameras", "Equine colic", "Horse behaviour", "Stable security"],
                },
                {
                  "@type": "WebSite",
                  "@id": `${SITE_URL}/#website`,
                  // Google shows this as the site name above results.
                  name: BRAND,
                  alternateName: ["HCS", BRAND_FULL],
                  url: SITE_URL,
                  inLanguage: ["en", "ar"],
                  publisher: { "@id": `${SITE_URL}/#organization` },
                },
              ],
            }),
          }}
        />
      </body>
    </html>
  );
}
