import type { MetadataRoute } from "next";
import { LANGS } from "@/content/copy";
import { SITE_URL } from "@/content/site";

export const dynamic = "force-static";

/** Each language's page, listing its translation so search engines pair them. */
export default function sitemap(): MetadataRoute.Sitemap {
  const languages = Object.fromEntries(LANGS.map((l) => [l, `${SITE_URL}/${l}`]));
  return LANGS.map((lang) => ({
    url: `${SITE_URL}/${lang}`,
    lastModified: new Date(),
    changeFrequency: "monthly",
    priority: 1,
    alternates: { languages },
  }));
}
