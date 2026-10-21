import type { Metadata } from "next";
import { notFound } from "next/navigation";
import BlogChrome from "@/components/blog/BlogChrome";
import PostCard from "@/components/blog/PostCard";
import { LANGS, type Lang } from "@/content/copy";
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

  return (
    <BlogChrome lang={lang} otherHref={`/${other}/blog`}>
      <section className="blog-index">
        <header className="blog-index__intro">
          <p className="blog-eyebrow">{t.eyebrow}</p>
          <h1>{t.title}</h1>
          <p className="blog-index__lede">{t.lede}</p>
        </header>
        {posts.length ? (
          <div className="blog-index__grid">
            {posts.map((post) => <PostCard key={post.slug} post={post} lang={lang} />)}
          </div>
        ) : (
          <p className="blog-index__empty">{t.empty}</p>
        )}
      </section>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }} />
    </BlogChrome>
  );
}

