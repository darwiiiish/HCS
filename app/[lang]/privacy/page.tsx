import type { Metadata } from "next";
import Image from "next/image";
import { BRAND_FULL } from "@/content/site";
import { notFound } from "next/navigation";
import { LANGS, type Lang } from "@/content/copy";
import { privacy } from "@/content/privacy";
import "../../privacy.css";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  if (!(LANGS as string[]).includes(lang)) return {};
  const t = privacy[lang as Lang];
  return {
    title: `${t.title} · Horse Care Solutions (HCS)`,
    alternates: {
      canonical: `/${lang}/privacy`,
      languages: { en: "/en/privacy", ar: "/ar/privacy" },
    },
  };
}

export default async function PrivacyPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!(LANGS as string[]).includes(lang)) notFound();
  const active = lang as Lang;
  const other: Lang = active === "en" ? "ar" : "en";
  const t = privacy[active];

  return (
    <main className="privacy" id="main">
      <header className="privacy__bar">
        <a className="privacy__brand" href={`/${active}`} aria-label={t.back}>
          <Image
            src="/assets/hcs-capital-horse-logo-v5.webp"
            alt={BRAND_FULL}
            width={120}
            height={64}
            unoptimized
          />
        </a>
        <a className="privacy__lang" href={`/${other}/privacy`} lang={other} hrefLang={other}>
          {other === "ar" ? "العربية" : "English"}
        </a>
      </header>

      <article className="privacy__body">
        <h1>{t.title}</h1>
        <p className="privacy__updated">{t.updated}</p>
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
    </main>
  );
}
