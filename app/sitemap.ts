import type { MetadataRoute } from "next";
import { LANGS } from "@/content/copy";
import { AUTHORS } from "@/content/blog/authors";
import { SITE_URL } from "@/content/site";
import { languagesOf, postsFor } from "@/lib/blog";

export const dynamic = "force-static";

/** Every page in each language, listing its translations so search engines pair them. */
export default function sitemap(): MetadataRoute.Sitemap {
  const both = (path: string) => Object.fromEntries(LANGS.map((l) => [l, `${SITE_URL}/${l}${path}`]));

  const home = LANGS.map((lang) => ({
    url: `${SITE_URL}/${lang}`,
    changeFrequency: "monthly" as const,
    priority: 1,
    alternates: { languages: both("") },
  }));

  const blog = LANGS.map((lang) => ({
    url: `${SITE_URL}/${lang}/blog`,
    lastModified: postsFor(lang)[0]?.updated ?? postsFor(lang)[0]?.published,
    changeFrequency: "weekly" as const,
    priority: 0.8,
    alternates: { languages: both("/blog") },
  }));

  const posts = LANGS.flatMap((lang) =>
    postsFor(lang).map((post) => ({
      url: `${SITE_URL}/${lang}/blog/${post.slug}`,
      lastModified: post.updated ?? post.published,
      changeFrequency: "monthly" as const,
      priority: 0.7,
      alternates: { languages: Object.fromEntries(languagesOf(post.slug).map((l) => [l, `${SITE_URL}/${l}/blog/${post.slug}`])) },
    })),
  );

  const authors = LANGS.flatMap((lang) =>
    Object.keys(AUTHORS).map((id) => ({
      url: `${SITE_URL}/${lang}/blog/authors/${id}`,
      changeFrequency: "yearly" as const,
      priority: 0.3,
      alternates: { languages: both(`/blog/authors/${id}`) },
    })),
  );

  const privacy = LANGS.map((lang) => ({
    url: `${SITE_URL}/${lang}/privacy`,
    changeFrequency: "yearly" as const,
    priority: 0.3,
    alternates: { languages: both("/privacy") },
  }));

  return [...home, ...blog, ...posts, ...authors, ...privacy];
}
