import Image from "next/image";
import { notFound } from "next/navigation";
import Capabilities from "@/components/Capabilities";
import ContactClose from "@/components/ContactClose";
import DualView from "@/components/DualView";
import FaqSection from "@/components/FaqSection";
import HardwareStage from "@/components/HardwareStage";
import HeroParallax from "@/components/HeroParallax";
import HorseReveal from "@/components/HorseReveal";
import NavMenu from "@/components/NavMenu";
import PlanLedger from "@/components/PlanLedger";
import Preloader from "@/components/Preloader";
import ProcessedDemo from "@/components/ProcessedDemo";
import ShowcaseStage from "@/components/ShowcaseStage";
import VisionStory from "@/components/VisionStory";
import { copy, LANGS, type Lang } from "@/content/copy";
import { companyReview } from "@/content/company-review";
import { BRAND_FULL, SITE_URL } from "@/content/site";

export default async function Page({ params }: PageProps<"/[lang]">) {
  const { lang } = await params;
  if (!(LANGS as readonly string[]).includes(lang)) notFound();

  const active = lang as Lang;
  const other = active === "en" ? "ar" : "en";
  const t = copy[active];
  const review = companyReview[active];

  return (
    <>
      <Preloader label={t.accessibility.loading} />
      <a className="skip-link" href="#main">{t.accessibility.skip}</a>
      <main className="folio-page" id="main">
        <div className="hero-stack">
          <section className="folio-hero" aria-labelledby="hero-title">
            <div className="folio-hero__pin">
            <HorseReveal alt={t.hero.alt} mark={t.hero.mark} />
            <span className="hero-night" aria-hidden="true" />
            <HeroParallax />
            <header className="site-nav">
              <a className="site-nav__brand" href={`/${active}`} aria-label={t.nav.home}>
                <Image
                  className="site-nav__mark"
                  src="/assets/hcs-capital-horse-logo-v5.webp"
                  alt={BRAND_FULL}
                  aria-hidden="true"
                  width={160}
                  height={86}
                  priority
                  unoptimized
                />
              </a>
              <a className="site-nav__lang-quick" href={`/${other}`} lang={other} hrefLang={other} aria-label={t.nav.language}>{other.toUpperCase()}</a>
              <NavMenu
                openLabel={t.nav.menuOpen}
                closeLabel={t.nav.menuClose}
                navLabel={t.nav.primaryLabel}
                homeLabel={active === "en" ? "Home" : "الرئيسية"}
                homeHref={`/${active}`}
                items={review.navigation}
                languageLabel={t.nav.language}
                otherLang={other}
                dir={t.dir}
              />
            </header>
            <h1 className="hero-story__lines" id="hero-title">
              <span className="hero-story__kicker" style={{ "--at": 0.12 } as React.CSSProperties}>{t.hero.story.kicker}</span>
              {t.hero.story.lines.map((line, i) => (
                <span className="hero-story__line" key={line} style={{ "--at": 0.2 + i * 0.17 } as React.CSSProperties}>
                  {line.split(/\{(.+?)\}/).map((part, j) => (j % 2 ? <em className="hero-story__danger" key={j}>{part}</em> : part))}
                </span>
              ))}
            </h1>
            <div className="hero-story__answer">
              <p className="hero-story__reply" style={{ "--at": 0.56 } as React.CSSProperties}>{t.hero.story.answer}</p>
              <p className="hero-story__lede" style={{ "--at": 0.66 } as React.CSSProperties}>{t.hero.story.lede}</p>
              <a className="hero-story__action" href="#contact" style={{ "--at": 0.72 } as React.CSSProperties}>{review.heroAction}</a>
            </div>
            </div>
          </section>
          <DualView dualView={t.dualView} />
          <VisionStory vision={t.vision} />
        </div>

        <ProcessedDemo demo={t.demo} evidence={review.demo} />

        <Capabilities capabilities={t.capabilities} />

        <ShowcaseStage showcase={t.showcase} dir={t.dir} />

        <HardwareStage hardware={t.hardware} />

        <PlanLedger plans={t.plans} />

        <FaqSection faq={t.faq} lang={active} />

        <ContactClose
          contact={t.contact}
          footer={t.footer}
          navLabel={t.nav.footerLabel}
          sections={review.navigation}
          lang={active}
        />

      </main>
      {/* The home page itself; the layout carries the organisation and site every page shares. */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "WebPage",
            "@id": `${SITE_URL}/${active}#webpage`,
            url: `${SITE_URL}/${active}`,
            name: t.meta.searchTitle,
            description: t.meta.description,
            inLanguage: active,
            isPartOf: { "@id": `${SITE_URL}/#website` },
            about: { "@id": `${SITE_URL}/#organization` },
            primaryImageOfPage: `${SITE_URL}/assets/og-hcs.jpg`,
          }),
        }}
      />
    </>
  );
}
