import type { MetadataRoute } from "next";
import { SITE_URL } from "@/content/site";

export const dynamic = "force-static";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      // Design experiments in public/, not pages meant for search.
      disallow: ["/lab/", "/promo/"],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
