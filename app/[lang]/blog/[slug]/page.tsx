import fs from "node:fs";
import path from "node:path";
import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import BlogChrome from "@/components/blog/BlogChrome";
import CtaBand from "@/components/blog/CtaBand";
import PostCard from "@/components/blog/PostCard";
import { LANGS, type Lang } from "@/content/copy";
import { AUTHORS } from "@/content/blog/authors";
import { CLUSTERS } from "@/content/blog/posts";
import { BLOG_UI } from "@/content/blog/ui";
import { BRAND_FULL, SITE_URL } from "@/content/site";
import { breadcrumbs, findPost, formatDate, languagesOf, postsFor, renderPost } from "@/lib/blog";
import "../../../blog.css";

export const dynamicParams = false;

export function generateStaticParams() {
  return LANGS.flatMap((lang) => postsFor(lang).map((post) => ({ lang, slug: post.slug })));
}

async function load(params: PageProps<"/[lang]/blog/[slug]">["params"]) {
  const { lang, slug } = await params;
  if (!(LANGS as string[]).includes(lang)) return null;
  const post = findPost(lang as Lang, slug);
  return post ? { lang: lang as Lang, post } : null;
}

/** hreflang for the languages this article exists in; English is the default when it has one. */
function languageLinks(slug: string) {
  const langs = languagesOf(slug);
  const links: Record<string, string> = Object.fromEntries(langs.map((l) => [l, `/${l}/blog/${slug}`]));
  links["x-default"] = `/${langs.includes("en") ? "en" : langs[0]}/blog/${slug}`;
  return links;
}

/** Link previews use a 1200×630 JPEG from public/assets/share/ when there is one: some apps don't show WebP. */
function shareImage(post: { image: { src: string; width: number; height: number } }) {
  const jpg = `/assets/share/${path.basename(post.image.src).replace(/\.\w+$/, ".jpg")}`;
  return fs.existsSync(path.join(process.cwd(), "public", jpg))
    ? { url: jpg, width: 1200, height: 630 }
    : { url: post.image.src, width: post.image.width, height: post.image.height };
}

export async function generateMetadata({ params }: PageProps<"/[lang]/blog/[slug]">): Promise<Metadata> {
  const found = await load(params);
  if (!found) return {};
  const { lang, post } = found;
  const author = AUTHORS[post.author];
  const share = shareImage(post);
  return {
    title: `${(post.seoTitle ?? post.title)[lang]} | HCS`,
    description: post.description[lang],
    alternates: { canonical: `/${lang}/blog/${post.slug}`, languages: languageLinks(post.slug) },
    authors: [{ name: author.name[lang], url: `/${lang}/blog/authors/${author.id}` }],
    openGraph: {
      type: "article",
      siteName: BRAND_FULL,
      url: `/${lang}/blog/${post.slug}`,
      title: post.title[lang],
      description: post.description[lang],
      locale: lang === "ar" ? "ar_AR" : "en_US",
      publishedTime: post.published,
      modifiedTime: post.updated ?? post.published,
      authors: [`${SITE_URL}/${lang}/blog/authors/${author.id}`],
      section: CLUSTERS[post.cluster].name[lang],
      images: [{ ...share, alt: post.imageAlt[lang] }],
    },
    twitter: { card: "summary_large_image", title: post.title[lang], description: post.description[lang], images: [share.url] },
  };
}

export default async function ArticlePage({ params }: PageProps<"/[lang]/blog/[slug]">) {
  const found = await load(params);
  if (!found) notFound();
  const { lang, post } = found;
  const t = BLOG_UI[lang].article;
  const author = AUTHORS[post.author];
  const body = renderPost(lang, post.slug);
  const other: Lang = lang === "en" ? "ar" : "en";
  const url = `${SITE_URL}/${lang}/blog/${post.slug}`;
  const authorUrl = `/${lang}/blog/authors/${author.id}`;

  // Same topic first, then the newest of the rest; the topic's main guide always leads.
  const others = postsFor(lang).filter((p) => p.slug !== post.slug);
  const related = [...others.filter((p) => p.cluster === post.cluster), ...others.filter((p) => p.cluster !== post.cluster)].slice(0, 3);
  const guide = post.pillar ? undefined : others.find((p) => p.cluster === post.cluster && p.pillar);

  const data = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BlogPosting",
        "@id": `${url}#article`,
        headline: post.title[lang],
        description: post.description[lang],
        image: [`${SITE_URL}${post.image.src}`],
        datePublished: post.published,
        dateModified: post.updated ?? post.published,
        inLanguage: lang,
        articleSection: CLUSTERS[post.cluster].name[lang],
        author: { "@type": "Person", name: author.name[lang], jobTitle: author.role[lang], url: `${SITE_URL}${authorUrl}`, ...(author.links.length ? { sameAs: author.links } : {}) },
        publisher: { "@id": `${SITE_URL}/#organization` },
        mainEntityOfPage: { "@id": `${url}#webpage` },
      },
      {
        "@type": "WebPage",
        "@id": `${url}#webpage`,
        url,
        name: post.title[lang],
        inLanguage: lang,
        isPartOf: { "@id": `${SITE_URL}/#website` },
        ...(post.reviewer ? { reviewedBy: { "@type": "Person", name: post.reviewer.name[lang], description: post.reviewer.credentials[lang], ...(post.reviewer.url ? { url: post.reviewer.url } : {}) }, lastReviewed: post.updated ?? post.published } : {}),
      },
      breadcrumbs(lang, [
        { name: BLOG_UI[lang].nav.blog, url: `${SITE_URL}/${lang}/blog` },
        { name: post.title[lang], url },
      ]),
    ],
  };

  return (
    <BlogChrome lang={lang} otherHref={languagesOf(post.slug).includes(other) ? `/${other}/blog/${post.slug}` : `/${other}/blog`}>
      <article className="article">
        <header className="article__banner">
          <Image className="article__backdrop" src="/assets/hero-background-room-v1.webp" alt="" fill priority sizes="100vw" unoptimized />
          <Image className="article__roses" src="/assets/preloader-frame-wide-v2.webp" alt="" width={1915} height={821} priority unoptimized />
          <div className="article__banner-inner">
          <div className="article__header">
          <nav className="article__crumbs" aria-label="Breadcrumb">
            <a href={`/${lang}`}>HCS</a>
            <span aria-hidden="true">/</span>
            <a href={`/${lang}/blog`}>{BLOG_UI[lang].nav.blog}</a>
            <span aria-hidden="true">/</span>
            <span>{CLUSTERS[post.cluster].name[lang]}</span>
          </nav>
          <h1>{post.title[lang]}</h1>
          <p className="article__lede">{post.description[lang]}</p>
          <dl className="article__meta">
            <div>
              <dt>{t.by}</dt>
              <dd><a href={authorUrl}>{author.name[lang]}</a></dd>
            </div>
            {post.health && (
              <div>
                <dt>{t.reviewedBy}</dt>
                <dd>{post.reviewer ? `${post.reviewer.name[lang]}, ${post.reviewer.credentials[lang]}` : <span className="article__pending">{t.reviewPending}</span>}</dd>
              </div>
            )}
            <div>
              <dt>{post.updated ? t.updated : t.published}</dt>
              <dd><time dateTime={post.updated ?? post.published}>{formatDate(post.updated ?? post.published, lang)}</time></dd>
            </div>
            <div>
              <dt className="sr-only">{t.minutes(body.minutes)}</dt>
              <dd>{t.minutes(body.minutes)}</dd>
            </div>
          </dl>
          </div>
          <figure className="article__plate">
            <Image src={post.image.src} alt={post.imageAlt[lang]} width={post.image.width} height={post.image.height} style={{ objectPosition: post.image.focus, transformOrigin: post.image.focus, "--zoom": post.image.zoom } as React.CSSProperties} sizes="(max-width: 900px) 80vw, 26rem" priority unoptimized />
          </figure>
          </div>
        </header>

        <div className="article__layout">
          {body.toc.length > 2 && (
            <aside className="article__toc" aria-labelledby="toc-title">
              <p id="toc-title">{t.contents}</p>
              <ol>
                {body.toc.map((item) => <li key={item.id}><a href={`#${item.id}`}>{item.text}</a></li>)}
              </ol>
            </aside>
          )}

          <div className="article__body">
            {guide && (
              <p className="article__guide">
                {t.guide}: <a href={`/${lang}/blog/${guide.slug}`}>{guide.title[lang]}</a>
              </p>
            )}
            <div className="prose" dangerouslySetInnerHTML={{ __html: body.html }} />
            {post.health && <p className="article__health">{t.health}</p>}

            <aside className="article__author">
              <a href={authorUrl}>{author.name[lang]}</a>
              <span>{author.role[lang]}</span>
              <p>{author.bio[lang]}</p>
            </aside>
          </div>
        </div>

        {related.length > 0 && (
          <section className="article__related" aria-labelledby="related-title">
            <header className="blog-section-head">
              <span className="blog-ornament" aria-hidden="true"><i /></span>
              <h2 id="related-title">{t.related}</h2>
            </header>
            <div className="blog-index__grid">
              {related.map((p) => <PostCard key={p.slug} post={p} lang={lang} />)}
            </div>
            <a className="article__all" href={`/${lang}/blog`}>{t.allArticles}</a>
          </section>
        )}
      </article>
      <CtaBand lang={lang} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }} />
    </BlogChrome>
  );
}
