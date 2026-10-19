import type { Metadata } from "next";
import { Archivo, Aref_Ruqaa, Almarai, Bodoni_Moda } from "next/font/google";
import { copy, LANGS, type Lang } from "@/content/copy";
import "../globals.css";
import "../navigation.css";
import "../contact-form.css";

const archivo = Archivo({
  subsets: ["latin"],
  axes: ["wdth"],
  display: "swap",
  variable: "--font-archivo",
});

const arefRuqaa = Aref_Ruqaa({
  subsets: ["arabic"],
  weight: ["400", "700"],
  display: "swap",
  variable: "--font-aref",
});

const almarai = Almarai({
  subsets: ["arabic"],
  weight: ["300", "400", "700"],
  display: "swap",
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
    // Set NEXT_PUBLIC_SITE_URL in the deploy environment so shared links resolve absolutely.
    metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "https://hcs.example.com"),
    // The browser tab reads just the brand; shared-link previews keep the full title below.
    title: "HCS",
    description: t.meta.description,
    alternates: {
      canonical: `/${active}`,
      languages: { en: "/en", ar: "/ar" },
    },
    openGraph: {
      type: "website",
      siteName: "HCS",
      locale: active === "ar" ? "ar_EG" : "en_US",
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
        {/* Only what is settled: the name, the two languages and the description. No
            address, rating, founding date or price, because none of those are decided. */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "Organization",
              name: "HCS",
              description: t.meta.description,
              url: `/${active}`,
              logo: "/assets/hcs-capital-horse-logo-v5.png",
              image: "/assets/og-hcs.jpg",
              }),
          }}
        />
      </body>
    </html>
  );
}
