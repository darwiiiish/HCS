import type { Metadata } from "next";
import { notFound } from "next/navigation";
import BlogChrome from "@/components/blog/BlogChrome";
import PostCard from "@/components/blog/PostCard";
import { LANGS, type Lang } from "@/content/copy";
import { AUTHORS } from "@/content/blog/authors";
import { BLOG_UI } from "@/content/blog/ui";
import { SITE_URL } from "@/content/site";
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
    openGraph: { type: "profile", siteName: "HCS", url: `/${lang}/blog/authors/${author.id}`, title: author.name[lang], description: author.bio[lang] },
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
      <section className="blog-index">
        <header className="blog-index__intro">
          <p className="blog-eyebrow">{author.role[lang]}</p>
          <h1>{author.name[lang]}</h1>
          <p className="blog-index__lede">{author.bio[lang]}</p>
        </header>
        {posts.length > 0 && (
          <>
            <h2 className="blog-index__heading">{BLOG_UI[lang].author.articles}</h2>
            <div className="blog-index__grid">
              {posts.map((post) => <PostCard key={post.slug} post={post} lang={lang} />)}
            </div>
          </>
        )}
      </section>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }} />
    </BlogChrome>
  );
}
