import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import BlogChrome from "@/components/blog/BlogChrome";
import CtaBand from "@/components/blog/CtaBand";
import PostCard from "@/components/blog/PostCard";
import { LANGS, type Lang } from "@/content/copy";
import { AUTHORS } from "@/content/blog/authors";
import { BLOG_UI } from "@/content/blog/ui";
import { BRAND_FULL, SITE_URL } from "@/content/site";
import { breadcrumbs, postsFor } from "@/lib/blog";
import "../../../../blog.css";

export const dynamicParams = false;

export function generateStaticParams() {
  return LANGS.flatMap((lang) => Object.keys(AUTHORS).map((author) => ({ lang, author })));
}

async function load(params: PageProps<"/[lang]/blog/authors/[author]">["params"]) {
  const { lang, author } = await params;
  if (!(LANGS as string[]).includes(lang) || !AUTHORS[author]) return null;
  return { lang: lang as Lang, author: AUTHORS[author] };
}

export async function generateMetadata({ params }: PageProps<"/[lang]/blog/authors/[author]">): Promise<Metadata> {
  const found = await load(params);
  if (!found) return {};
  const { lang, author } = found;
  return {
    title: `${author.name[lang]}${lang === "ar" ? "، " : ", "}${author.role[lang]}`,
    description: author.bio[lang],
    alternates: {
      canonical: `/${lang}/blog/authors/${author.id}`,
      languages: { en: `/en/blog/authors/${author.id}`, ar: `/ar/blog/authors/${author.id}`, "x-default": `/en/blog/authors/${author.id}` },
    },
    openGraph: {
      type: "profile",
      siteName: BRAND_FULL,
      url: `/${lang}/blog/authors/${author.id}`,
      title: author.name[lang],
      description: author.bio[lang],
      images: [{ url: "/assets/og-hcs.jpg", width: 1200, height: 630 }],
    },
    // Without this, link previews on X fall back to the home page's title and description.
    twitter: { card: "summary_large_image", title: author.name[lang], description: author.bio[lang], images: ["/assets/og-hcs.jpg"] },
  };
}

export default async function AuthorPage({ params }: PageProps<"/[lang]/blog/authors/[author]">) {
  const found = await load(params);
  if (!found) notFound();
  const { lang, author } = found;
  const posts = postsFor(lang).filter((post) => post.author === author.id);
  const other: Lang = lang === "en" ? "ar" : "en";
  const url = `${SITE_URL}/${lang}/blog/authors/${author.id}`;

  const data = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "ProfilePage",
        "@id": `${url}#page`,
        url,
        inLanguage: lang,
        mainEntity: {
          "@type": "Person",
          "@id": `${SITE_URL}/#${author.id}`,
          name: author.name[lang],
          jobTitle: author.role[lang],
          description: author.bio[lang],
          worksFor: { "@id": `${SITE_URL}/#organization` },
          ...(author.links.length ? { sameAs: author.links } : {}),
        },
      },
      breadcrumbs(lang, [
        { name: BLOG_UI[lang].nav.blog, url: `${SITE_URL}/${lang}/blog` },
        { name: author.name[lang], url },
      ]),
    ],
  };

  return (
    <BlogChrome lang={lang} otherHref={`/${other}/blog/authors/${author.id}`}>
      <section className="blog-hero blog-hero--short">
        <Image className="blog-hero__backdrop" src="/assets/hero-background-room-v1.webp" alt="" fill priority sizes="100vw" unoptimized />
        <Image className="blog-hero__roses" src="/assets/preloader-frame-wide-v2.webp" alt="" width={1915} height={821} priority unoptimized />
        <div className="blog-hero__text">
          <p className="blog-eyebrow">{author.role[lang]}</p>
          <h1>{author.name[lang]}</h1>
          <p className="blog-hero__lede">{author.bio[lang]}</p>
        </div>
      </section>
      {posts.length > 0 && (
        <section className="blog-latest" aria-labelledby="author-articles">
          <header className="blog-section-head">
            <span className="blog-ornament" aria-hidden="true"><i /></span>
            <h2 id="author-articles">{BLOG_UI[lang].author.articles}</h2>
          </header>
          <div className="blog-index__grid">
            {posts.map((post) => <PostCard key={post.slug} post={post} lang={lang} />)}
          </div>
        </section>
      )}
      <CtaBand lang={lang} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }} />
    </BlogChrome>
  );
}
