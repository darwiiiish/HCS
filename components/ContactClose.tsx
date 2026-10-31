import Image from "next/image";
import { BRAND_FULL } from "@/content/site";
import type { copy, Lang } from "@/content/copy";
import { pagesFor } from "@/content/pages";
import { postsFor } from "@/lib/blog";
import ContactDialog from "./ContactDialog";

type Contact = (typeof copy)[Lang]["contact"];
type Footer = (typeof copy)[Lang]["footer"];

type ContactCloseProps = {
  contact: Contact;
  footer: Footer;
  navLabel: string;
  sections: readonly { label: string; href: string }[];
  lang: Lang;
};

// The page's sections, grouped into the footer's two link columns; Contact gets a column of its own.
const FOOTER_GROUPS = [
  ["#dual-view", "#features", "#demo", "#activity"],
  ["#app", "#hardware", "#plans", "#faq", "/blog"],
];

/** "/en/blog" → "/blog", so one list serves both languages. */
const unprefixed = (href: string) => href.replace(/^\/(en|ar)(?=\/)/, "");

export default function ContactClose({ contact, footer, navLabel, sections, lang }: ContactCloseProps) {
  return (
    <section className="contact" id="contact" aria-labelledby="contact-title">
      <div className="contact__ask">
        <h2 id="contact-title">{contact.title}</h2>
        <p className="contact__lede">{contact.lede}</p>
        <ContactDialog contact={contact} lang={lang} />

        <ul className="contact__channels">
          {contact.channels.map((channel) => (
            <li key={channel.key}>
              <a className="contact__value" href={channel.href}>{channel.value}</a>
            </li>
          ))}
        </ul>
      </div>

      <div className="contact__scene">
        <Image
          className="contact__photo"
          src="/assets/contact-horse-call-center-v1.webp"
          alt={contact.alt}
          fill
          sizes="(max-width: 720px) 100vw, 56vw"
          unoptimized
        />
      </div>

      <footer className="contact__footer">
        <div className="contact__footer-main">
          <div className="contact__footer-brand">
            <a href={`/${lang}`} aria-label="HCS">
              <Image className="contact__logo" src="/assets/hcs-capital-horse-logo-v5.webp" alt={BRAND_FULL} width={160} height={86} unoptimized />
            </a>
            <p>{footer.about}</p>
          </div>
          <nav className="contact__footer-nav" aria-label={navLabel}>
            {FOOTER_GROUPS.map((hrefs, index) => (
              <div className="contact__footer-column" key={footer.groups[index]}>
                <p className="contact__footer-heading">{footer.groups[index]}</p>
                <ul>
                  {sections.filter((item) => hrefs.includes(unprefixed(item.href))).map((item) => (
                    <li key={item.href}><a href={item.href}>{item.label}</a></li>
                  ))}
                </ul>
              </div>
            ))}
            {/* The product and topic pages, so every page of the site is one link from the home page. */}
            <div className="contact__footer-column">
              <p className="contact__footer-heading">{footer.product}</p>
              <ul>
                {pagesFor().filter((page) => page.status === "published").map((page) => (
                  <li key={page.slug}><a href={`/${lang}/${page.slug}`}>{page.text[lang].short}</a></li>
                ))}
                <li><a href={`/${lang}/about`}>{footer.aboutPage}</a></li>
              </ul>
            </div>
            {/* Links straight to each article, so the home page passes search engines on to them. */}
            <div className="contact__footer-column contact__footer-column--guides">
              <p className="contact__footer-heading">{footer.guides}</p>
              <ul>
                {postsFor(lang).map((post) => (
                  <li key={post.slug}><a href={`/${lang}/blog/${post.slug}`}>{post.title[lang].split(":")[0]}</a></li>
                ))}
              </ul>
            </div>
            <div className="contact__footer-column">
              <p className="contact__footer-heading">{footer.contact}</p>
              <ul>
                {contact.channels.map((channel) => (
                  <li key={channel.key}><a className="contact__footer-email" href={channel.href}>{channel.value}</a></li>
                ))}
                <li><a href="#contact">{footer.message}</a></li>
              </ul>
            </div>
          </nav>
        </div>
        <div className="contact__footer-bottom">
          <p>© {new Date().getFullYear()} HCS. {footer.rights} · <a href={`/${lang}/about`}>{footer.aboutPage}</a> · <a href={`/${lang}/privacy`}>{footer.privacy}</a></p>
          <p>{footer.disclosure}</p>
        </div>
      </footer>
    </section>
  );
}
