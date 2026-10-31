import fs from "node:fs";
import path from "node:path";
import type { MetadataRoute } from "next";
import { LANGS } from "@/content/copy";
import { AUTHORS } from "@/content/blog/authors";
import { SITE_URL } from "@/content/site";
import { pagesFor } from "@/content/pages";
import { languagesOf, postsFor } from "@/lib/blog";

export const dynamic = "force-static";

/** Every page in each language, listing its translations so search engines pair them. */
/**
 * The pictures that show what HCS is, listed so image search files them under the site rather
 * than skipping them as decoration. The app screens are named in components/AppScreens.tsx (a
 * client file, so its list can't be imported here); keep the two in step.
 */
const HOME_IMAGES = [
  "/assets/og-hcs.jpg",
  "/assets/hcs-capital-horse-logo-v5.png",
  ...["out", "cast", "intake", "colic"].map((name) => `/assets/vision-${name}-charcoal-v3.webp`),
  ...["1-login", "2-dashboard", "3-daily-report", "6-reports"].map((name) => `/assets/app-screens/${name}.webp`),
  "/assets/component-camera-v3.webp",
  "/assets/component-band-v2.webp",
].map((src) => `${SITE_URL}${src}`);

/** An article's picture, plus its JPEG share copy when there is one. */
function postImages(src: string): string[] {
  const jpg = `/assets/share/${path.basename(src).replace(/\.\w+$/, ".jpg")}`;
  const share = jpg !== src && fs.existsSync(path.join(process.cwd(), "public", jpg)) ? [jpg] : [];
  return [src, ...share].map((s) => `${SITE_URL}${s}`);
}

export default function sitemap(): MetadataRoute.Sitemap {
  const both = (path: string) => Object.fromEntries(LANGS.map((l) => [l, `${SITE_URL}/${l}${path}`]));

  const home = LANGS.map((lang) => ({
    url: `${SITE_URL}/${lang}`,
    changeFrequency: "monthly" as const,
    priority: 1,
    alternates: { languages: both("") },
    images: HOME_IMAGES,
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
      images: postImages(post.image.src),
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

  const aboutPages = LANGS.map((lang) => ({
    url: `${SITE_URL}/${lang}/about`,
    changeFrequency: "monthly" as const,
    priority: 0.6,
    alternates: { languages: both("/about") },
  }));

  const productPages = LANGS.flatMap((lang) =>
    pagesFor()
      .filter((page) => page.status === "published")
      .map((page) => ({
        url: `${SITE_URL}/${lang}/${page.slug}`,
        lastModified: page.updated,
        changeFrequency: "monthly" as const,
        priority: 0.9,
        alternates: { languages: both(`/${page.slug}`) },
      })),
  );

  const privacy = LANGS.map((lang) => ({
    url: `${SITE_URL}/${lang}/privacy`,
    changeFrequency: "yearly" as const,
    priority: 0.3,
    alternates: { languages: both("/privacy") },
  }));

  return [...home, ...productPages, ...aboutPages, ...blog, ...posts, ...authors, ...privacy];
}
