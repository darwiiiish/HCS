import Image from "next/image";
import { BRAND_FULL } from "@/content/site";
import type { Lang } from "@/content/copy";
import { BLOG_UI } from "@/content/blog/ui";
import { businessEmail } from "@/content/company-review";

type BlogChromeProps = {
  lang: Lang;
  /** Where the language switch goes: the same page in the other language when it exists. */
  otherHref: string;
  children: React.ReactNode;
};

/** The header and footer around every blog page. The header floats over each page's banner. */
export default function BlogChrome({ lang, otherHref, children }: BlogChromeProps) {
  const t = BLOG_UI[lang];
  const other: Lang = lang === "en" ? "ar" : "en";
  return (
    <div className="blog-page">
      <a className="skip-link" href="#main">{lang === "en" ? "Skip to the main content" : "تخطَّ إلى المحتوى الرئيسي"}</a>
      <header className="blog-nav">
        <a className="blog-nav__brand" href={`/${lang}`} >
          <Image src="/assets/hcs-capital-horse-logo-v5.webp" alt={BRAND_FULL} width={160} height={86} unoptimized priority />
        </a>
        <nav className="blog-nav__links" aria-label={t.nav.label}>
          <a href={`/${lang}/blog`}>{t.nav.blog}</a>
          <a href={`/${lang}#contact`}>{t.nav.contact}</a>
          <a className="blog-nav__lang" href={otherHref} lang={other} hrefLang={other}>{t.nav.language}</a>
        </nav>
      </header>

      <main id="main">{children}</main>

      <footer className="blog-footer">
        <Image className="blog-footer__backdrop" src="/assets/watch-night-courtyard-bg-v1.webp" alt="" fill sizes="100vw" unoptimized />
        <div className="blog-footer__inner">
          <a className="blog-footer__brand" href={`/${lang}`} >
            <Image src="/assets/hcs-capital-horse-logo-v5.webp" alt={BRAND_FULL} width={160} height={86} unoptimized />
          </a>
          <p>{t.footer.about}</p>
          <ul>
            <li><a href={`/${lang}`}>HCS</a></li>
            <li><a href={`/${lang}/blog`}>{t.nav.blog}</a></li>
            <li><a href={`/${lang}/ai-horse-monitoring`}>{lang === "ar" ? "مراقبة الخيول بالذكاء الاصطناعي" : "AI horse monitoring"}</a></li>
            <li><a href={`/${lang}/ai-horse-monitoring-comparison`}>{lang === "ar" ? "مقارنة الأنظمة" : "Systems compared"}</a></li>
            <li><a href={`/${lang}/about`}>{lang === "ar" ? "عن HCS" : "About HCS"}</a></li>
            <li><a href={`/${lang}#contact`}>{t.nav.contact}</a></li>
            <li><a href={`mailto:${businessEmail}`}>{businessEmail}</a></li>
          </ul>
          <p className="blog-footer__fine">{t.footer.disclosure} © {new Date().getFullYear()} HCS. {t.footer.rights}</p>
        </div>
      </footer>
    </div>
  );
}
