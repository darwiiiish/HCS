import Image from "next/image";
import type { Lang } from "@/content/copy";
import { BLOG_UI } from "@/content/blog/ui";

/** The close of every blog page: the stable at night, and a way to reach us. */
export default function CtaBand({ lang }: { lang: Lang }) {
  const t = BLOG_UI[lang].article.cta;
  return (
    <section className="blog-cta" aria-labelledby="blog-cta-title">
      <Image className="blog-cta__backdrop" src="/assets/hero-background-room-v1.webp" alt="" fill sizes="100vw" unoptimized />
      <div className="blog-cta__inner">
        <span className="blog-cta__plate">
          <Image src="/assets/plan-watch-v2.webp" alt="" width={1122} height={1402} sizes="(max-width: 760px) 60vw, 22rem" unoptimized />
        </span>
        <div className="blog-cta__text">
          <span className="blog-ornament" aria-hidden="true"><i /></span>
          <h2 id="blog-cta-title">{t.title}</h2>
          <p>{t.body}</p>
          <div className="blog-cta__actions">
            <a className="blog-button" href={`/${lang}#contact`}>{t.action}</a>
            <a className="blog-cta__more" href={`/${lang}`}>{t.more}</a>
          </div>
        </div>
      </div>
    </section>
  );
}
