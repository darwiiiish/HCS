import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import BlogChrome from "@/components/blog/BlogChrome";
import CtaBand from "@/components/blog/CtaBand";
import PostCard from "@/components/blog/PostCard";
import { LANGS, type Lang } from "@/content/copy";
import { CLUSTERS, type ClusterKey } from "@/content/blog/posts";
import { BLOG_UI } from "@/content/blog/ui";
import { SITE_URL } from "@/content/site";
import { breadcrumbs, postsFor } from "@/lib/blog";
import "../../blog.css";

const isLang = (lang: string): lang is Lang => (LANGS as string[]).includes(lang);

export async function generateMetadata({ params }: PageProps<"/[lang]/blog">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  const t = BLOG_UI[lang].index;
  return {
    title: t.metaTitle,
    description: t.metaDescription,
    alternates: {
      canonical: `/${lang}/blog`,
      languages: { en: "/en/blog", ar: "/ar/blog", "x-default": "/en/blog" },
    },
    openGraph: {
      type: "website",
      siteName: "HCS",
      url: `/${lang}/blog`,
      title: t.metaTitle,
      description: t.metaDescription,
      locale: lang === "ar" ? "ar_AR" : "en_US",
      images: [{ url: "/assets/og-hcs.jpg", width: 1200, height: 630 }],
    },
  };
}

export default async function BlogIndex({ params }: PageProps<"/[lang]/blog">) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const t = BLOG_UI[lang].index;
  const posts = postsFor(lang);
  const other: Lang = lang === "en" ? "ar" : "en";

  const data = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Blog",
        "@id": `${SITE_URL}/${lang}/blog#blog`,
        name: t.title,
        description: t.metaDescription,
        url: `${SITE_URL}/${lang}/blog`,
        inLanguage: lang,
        publisher: { "@id": `${SITE_URL}/#organization` },
        blogPost: posts.map((post) => ({ "@type": "BlogPosting", headline: post.title[lang], url: `${SITE_URL}/${lang}/blog/${post.slug}`, datePublished: post.published })),
      },
      breadcrumbs(lang, [{ name: BLOG_UI[lang].nav.blog, url: `${SITE_URL}/${lang}/blog` }]),
    ],
  };

  const [featured, ...rest] = posts;
  // Each topic opens its main guide, or its newest article until it has one.
  const topicLink = (key: ClusterKey) => {
    const inTopic = posts.filter((post) => post.cluster === key);
    const target = inTopic.find((post) => post.pillar) ?? inTopic[0];
    return target && `/${lang}/blog/${target.slug}`;
  };

  return (
    <BlogChrome lang={lang} otherHref={`/${other}/blog`}>
      <section className="blog-hero">
        <Image className="blog-hero__backdrop" src="/assets/navigation-stable-night-v1.webp" alt="" fill priority sizes="100vw" unoptimized />
        <Image className="blog-hero__roses" src="/assets/preloader-frame-wide-v2.webp" alt="" width={1915} height={821} priority unoptimized />
        <div className="blog-hero__text">
          <p className="blog-eyebrow">{t.eyebrow}</p>
          <h1>{t.title}</h1>
          <p className="blog-hero__lede">{t.lede}</p>
        </div>
      </section>

      <section className="blog-topics" aria-labelledby="topics-title">
        <header className="blog-section-head">
          <span className="blog-ornament" aria-hidden="true"><i /></span>
          <h2 id="topics-title">{t.topics}</h2>
        </header>
        <ul className="blog-topics__list">
          {(Object.keys(CLUSTERS) as ClusterKey[]).map((key) => {
            const href = topicLink(key);
            const inner = (
              <>
                <Image className="blog-topic__art" src={CLUSTERS[key].art} alt="" width={960} height={720} sizes="(max-width: 760px) 80vw, 24rem" unoptimized />
                <span className="blog-topic__name">{CLUSTERS[key].name[lang]}</span>
                <span className="blog-topic__blurb">{CLUSTERS[key].blurb[lang]}</span>
                {!href && <span className="blog-topic__soon">{t.soon}</span>}
              </>
            );
            return (
              <li className="blog-topic" key={key} data-soon={!href || undefined}>
                {href ? <a href={href}>{inner}</a> : <div>{inner}</div>}
              </li>
            );
          })}
        </ul>
      </section>

      <section className="blog-latest" aria-labelledby="latest-title">
        <header className="blog-section-head">
          <span className="blog-ornament" aria-hidden="true"><i /></span>
          <h2 id="latest-title">{t.latest}</h2>
        </header>
        {featured ? (
          <>
            <PostCard post={featured} lang={lang} featured />
            {rest.length > 0 && (
              <div className="blog-index__grid">
                {rest.map((post) => <PostCard key={post.slug} post={post} lang={lang} />)}
              </div>
            )}
          </>
        ) : (
          <p className="blog-index__empty">{t.empty}</p>
        )}
      </section>

      <CtaBand lang={lang} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }} />
    </BlogChrome>
  );
}

