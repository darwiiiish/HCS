import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { about } from "@/content/about";
import { LANGS, type Lang } from "@/content/copy";
import { BRAND_FULL, SITE_URL } from "@/content/site";
import { breadcrumbs } from "@/lib/blog";
import "../../privacy.css";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  if (!(LANGS as string[]).includes(lang)) return {};
  const t = about[lang as Lang];
  return {
    title: t.metaTitle,
    description: t.description,
    alternates: {
      canonical: `/${lang}/about`,
      languages: { en: "/en/about", ar: "/ar/about", "x-default": "/en/about" },
    },
    openGraph: {
      type: "website",
      siteName: BRAND_FULL,
      url: `/${lang}/about`,
      title: t.metaTitle,
      description: t.description,
      images: [{ url: "/assets/og-hcs.jpg", width: 1200, height: 630 }],
    },
  };
}

/** The about page reuses the privacy page's quiet reading layout. */
export default async function AboutPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!(LANGS as string[]).includes(lang)) notFound();
  const active = lang as Lang;
  const other: Lang = active === "en" ? "ar" : "en";
  const t = about[active];
  const url = `${SITE_URL}/${active}/about`;

  return (
    <main className="privacy" id="main">
      <header className="privacy__bar">
        <a className="privacy__brand" href={`/${active}`} aria-label={t.back}>
          <Image src="/assets/hcs-capital-horse-logo-v5.webp" alt={BRAND_FULL} width={120} height={64} unoptimized />
        </a>
        <a className="privacy__lang" href={`/${other}/about`} lang={other} hrefLang={other}>
          {other === "ar" ? "العربية" : "English"}
        </a>
      </header>

      <article className="privacy__body">
        <h1>{t.title}</h1>
        {t.intro.map((paragraph) => (
          <p key={paragraph}>{paragraph}</p>
        ))}

        {t.sections.map((section) => (
          <section key={section.heading}>
            <h2>{section.heading}</h2>
            {section.body.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
            {section.list && (
              <ul>
                {section.list.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            )}
          </section>
        ))}

        <p className="privacy__back">
          <a href={`/${active}`}>{active === "ar" ? "→" : "←"} {t.back}</a>
        </p>
      </article>

      {/* The page is about the company, and each question is answered on it. */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@graph": [
              {
                "@type": "AboutPage",
                "@id": `${url}#webpage`,
                url,
                name: t.metaTitle,
                description: t.description,
                inLanguage: active,
                isPartOf: { "@id": `${SITE_URL}/#website` },
                about: { "@id": `${SITE_URL}/#organization` },
                mainEntity: { "@id": `${SITE_URL}/#organization` },
              },
              {
                "@type": "FAQPage",
                "@id": `${url}#faq`,
                inLanguage: active,
                mainEntity: t.sections.map((section) => ({
                  "@type": "Question",
                  name: section.heading,
                  acceptedAnswer: { "@type": "Answer", text: [...section.body, ...(section.list ?? [])].join(" ") },
                })),
              },
              breadcrumbs(active, [{ name: t.title, url }]),
            ],
          }),
        }}
      />
    </main>
  );
}
