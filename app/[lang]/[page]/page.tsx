import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { inline, plain } from "@/components/Prose";
import { POSTS } from "@/content/blog/posts";
import { LANGS, type Lang } from "@/content/copy";
import { findPage, pagesFor } from "@/content/pages";
import { BRAND_FULL, SITE_URL } from "@/content/site";
import { breadcrumbs, formatDate } from "@/lib/blog";
import "../../privacy.css";
import "../../landing.css";

export const dynamicParams = false;

export function generateStaticParams() {
  return LANGS.flatMap((lang) => pagesFor().map((page) => ({ lang, page: page.slug })));
}

type Props = { params: Promise<{ lang: string; page: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, page: slug } = await params;
  const page = findPage(slug);
  if (!page || !(LANGS as string[]).includes(lang)) return {};
  const t = page.text[lang as Lang];
  return {
    title: t.metaTitle,
    description: t.description,
    alternates: {
      canonical: `/${lang}/${slug}`,
      languages: { en: `/en/${slug}`, ar: `/ar/${slug}`, "x-default": `/en/${slug}` },
    },
    openGraph: {
      type: "website",
      siteName: BRAND_FULL,
      locale: lang === "ar" ? "ar_AR" : "en_US",
      url: `/${lang}/${slug}`,
      title: t.metaTitle,
      description: t.description,
      images: [{ url: "/assets/og-hcs.jpg", width: 1200, height: 630 }],
    },
    twitter: { card: "summary_large_image", title: t.metaTitle, description: t.description, images: ["/assets/og-hcs.jpg"] },
    ...(page.status === "draft" ? { robots: { index: false, follow: true } } : {}),
  };
}

/** A related page's name and address: another product page, or a blog article. */
function relatedLink(ref: string, lang: Lang) {
  if (ref === "about") return { label: lang === "ar" ? "عن HCS" : "About Horse Care Solutions", href: `/${lang}/about` };
  if (ref.startsWith("blog/")) {
    const post = POSTS.find((p) => p.slug === ref.slice(5) && p.status === "published");
    return post ? { label: post.title[lang], href: `/${lang}/${ref}` } : null;
  }
  const page = findPage(ref);
  return page ? { label: page.text[lang].short, href: `/${lang}/${ref}` } : null;
}

export default async function LandingPage({ params }: Props) {
  const { lang, page: slug } = await params;
  const page = findPage(slug);
  if (!page || !(LANGS as string[]).includes(lang)) notFound();
  const active = lang as Lang;
  const other: Lang = active === "en" ? "ar" : "en";
  const t = page.text[active];
  const url = `${SITE_URL}/${active}/${slug}`;
  const related = page.related.map((ref) => relatedLink(ref, active)).filter((link) => link !== null);
  const ui =
    active === "ar"
      ? { home: "الرئيسية", updated: "آخر تحديث", sources: "المصادر", faq: "أسئلة شائعة", related: "اقرأ أيضًا", back: "العودة إلى HCS", crumbs: "مسار التنقل" }
      : { home: "Home", updated: "Last updated", sources: "Sources", faq: "Questions", related: "Read next", back: "Back to HCS", crumbs: "Breadcrumb" };

  return (
    <main className="privacy landing" id="main">
      <header className="privacy__bar">
        <a className="privacy__brand" href={`/${active}`} aria-label={ui.back}>
          <Image src="/assets/hcs-capital-horse-logo-v5.webp" alt={BRAND_FULL} width={120} height={64} unoptimized />
        </a>
        <a className="privacy__lang" href={`/${other}/${slug}`} lang={other} hrefLang={other}>
          {other === "ar" ? "العربية" : "English"}
        </a>
      </header>

      <article className="privacy__body">
        <nav className="landing__crumbs" aria-label={ui.crumbs}>
          <a href={`/${active}`}>{ui.home}</a> <span aria-hidden="true">{active === "ar" ? "‹" : "›"}</span> <span>{t.short}</span>
        </nav>
        <h1>{t.h1}</h1>
        <p className="privacy__updated">
          {ui.updated}: <time dateTime={page.updated}>{formatDate(page.updated, active)}</time>
        </p>
        {t.lede.map((paragraph) => (
          <p className="landing__lede" key={paragraph}>{inline(paragraph)}</p>
        ))}
        <p>
          <a className="landing__action" href={`/${active}#contact`}>{t.cta.action}</a>
        </p>

        {t.sections.map((section) => (
          <section key={section.heading}>
            <h2>{section.heading}</h2>
            {section.body?.map((paragraph) => <p key={paragraph}>{inline(paragraph)}</p>)}
            {section.image && (
              <figure className="landing__figure">
                <Image src={section.image.src} alt={section.image.alt} width={section.image.width} height={section.image.height} sizes="(max-width: 760px) 92vw, 46rem" />
              </figure>
            )}
            {section.list && (
              <ul>
                {section.list.map((item) => <li key={item}>{inline(item)}</li>)}
              </ul>
            )}
            {section.table && (
              <div className="landing__table" role="region" aria-label={section.table.caption ?? section.heading} tabIndex={0}>
                <table>
                  {section.table.caption && <caption>{section.table.caption}</caption>}
                  <thead>
                    <tr>{section.table.head.map((cell) => <th key={cell} scope="col">{cell}</th>)}</tr>
                  </thead>
                  <tbody>
                    {section.table.rows.map((row) => (
                      <tr key={row[0]}>
                        {row.map((cell, i) => (i === 0 ? <th key={i} scope="row">{inline(cell)}</th> : <td key={i}>{inline(cell)}</td>))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {section.after?.map((paragraph) => <p key={paragraph}>{inline(paragraph)}</p>)}
            {section.note && <p className="landing__note">{inline(section.note)}</p>}
          </section>
        ))}

        {t.faq && (
          <section>
            <h2>{ui.faq}</h2>
            {t.faq.map((item) => (
              <div className="landing__qa" key={item.q}>
                <h3>{item.q}</h3>
                <p>{inline(item.a)}</p>
              </div>
            ))}
          </section>
        )}

        <aside className="landing__cta">
          <h2>{t.cta.title}</h2>
          <p>{t.cta.body}</p>
          <a className="landing__action" href={`/${active}#contact`}>{t.cta.action}</a>
        </aside>

        {related.length > 0 && (
          <nav className="landing__related" aria-label={ui.related}>
            <h2>{ui.related}</h2>
            <ul>
              {related.map((link) => <li key={link.href}><a href={link.href}>{link.label}</a></li>)}
            </ul>
          </nav>
        )}

        {t.sources && (
          <section className="landing__sources">
            <h2>{ui.sources}</h2>
            <ol>
              {t.sources.map((source) => (
                <li key={source.url}><a href={source.url} rel="noopener" target="_blank">{source.label}</a></li>
              ))}
            </ol>
          </section>
        )}

        <p className="privacy__back">
          <a href={`/${active}`}>{active === "ar" ? "→" : "←"} {ui.back}</a>
        </p>
      </article>

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@graph": [
              {
                "@type": "WebPage",
                "@id": `${url}#webpage`,
                url,
                name: t.metaTitle,
                description: t.description,
                inLanguage: active,
                dateModified: page.updated,
                isPartOf: { "@id": `${SITE_URL}/#website` },
                about: page.schema === "software" ? { "@id": `${SITE_URL}/#app` } : { "@id": `${SITE_URL}/#organization` },
                publisher: { "@id": `${SITE_URL}/#organization` },
              },
              ...(page.schema === "software"
                ? [
                    {
                      // What visitors read on the page: the app, its platforms, what it does and its
                      // published price. No rating, because there are no customer reviews yet.
                      "@type": "SoftwareApplication",
                      "@id": `${SITE_URL}/#app`,
                      name: "HCS Watch",
                      alternateName: "HCS AI horse monitoring",
                      description: t.description,
                      applicationCategory: "BusinessApplication",
                      operatingSystem: "Android, iOS",
                      inLanguage: ["en", "ar"],
                      url,
                      image: `${SITE_URL}/assets/watch-three-phones-warning-v2.webp`,
                      publisher: { "@id": `${SITE_URL}/#organization` },
                      featureList: t.sections.find((s) => s.list && s.heading)?.list?.map(plain),
                      offers: [
                        { months: 1, price: "25", name: active === "ar" ? "اشتراك شهري لكل كاميرا" : "Monthly, per camera" },
                        { months: 12, price: "240", name: active === "ar" ? "اشتراك سنوي لكل كاميرا" : "Yearly, per camera" },
                      ].map((plan) => ({
                        "@type": "Offer",
                        name: plan.name,
                        price: plan.price,
                        priceCurrency: "USD",
                        availability: "https://schema.org/InStock",
                        url: `${SITE_URL}/${active}/product-status`,
                        priceSpecification: {
                          "@type": "UnitPriceSpecification",
                          price: plan.price,
                          priceCurrency: "USD",
                          unitText: "camera",
                          billingDuration: plan.months,
                          billingIncrement: 1,
                          unitCode: plan.months === 1 ? "MON" : "ANN",
                        },
                        eligibleRegion: ["EG", "SA", "AE", "QA", "KW", "BH", "OM"].map((c) => ({ "@type": "Country", name: c })),
                      })),
                    },
                  ]
                : []),
              ...(t.faq
                ? [
                    {
                      "@type": "FAQPage",
                      "@id": `${url}#faq`,
                      inLanguage: active,
                      mainEntity: t.faq.map((item) => ({
                        "@type": "Question",
                        name: item.q,
                        acceptedAnswer: { "@type": "Answer", text: plain(item.a) },
                      })),
                    },
                  ]
                : []),
              breadcrumbs(active, [{ name: t.short, url }]),
            ],
          }),
        }}
      />
    </main>
  );
}
