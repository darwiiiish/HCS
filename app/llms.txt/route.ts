import { FOUNDERS } from "@/content/about";
import { copy } from "@/content/copy";
import { businessEmail } from "@/content/company-review";
import { BRAND_FULL, SITE_URL } from "@/content/site";
import { pagesFor } from "@/content/pages";
import { postsFor } from "@/lib/blog";

export const dynamic = "force-static";

/**
 * /llms.txt (llmstxt.org): a plain summary of the site for AI assistants, built from the same
 * copy and article list as the pages so it never says something the site doesn't.
 */
export function GET() {
  const t = copy.en;
  const ar = copy.ar;
  const posts = (lang: "en" | "ar") =>
    postsFor(lang).map((p) => `- [${p.title[lang]}](${SITE_URL}/${lang}/blog/${p.slug}): ${p.description[lang]}`);

  const body = [
    `# ${BRAND_FULL}`,
    "",
    `> ${t.meta.description}`,
    "",
    `${BRAND_FULL} is an AI horse monitoring system. It reads a stable (stall) camera feed, recognises the horse's posture and behaviour, and sends the owner a phone alert with the clip that shows why, for example repeated rolling and other colic-related behaviour. It supports monitoring; it is not a veterinary diagnosis. The company is based in Cairo, Egypt, and builds HCS for stables across Egypt and the Middle East, the Gulf included. The website and app are in English and Arabic.`,
    "",
    `- Website: ${SITE_URL}/en (Arabic: ${SITE_URL}/ar)`,
    "- Product: HCS Watch, an AI horse monitoring system and mobile app (Android, iPhone)",
    "- Category: AI horse monitoring software; computer vision on stable camera video",
    "- Price: $25 per camera per month, or $20 per camera per month billed yearly ($240/year); setup and HCS-supplied cameras quoted per stable. Live demo before ordering.",
    `- Based in: Cairo, Egypt. Available to order in Egypt, Saudi Arabia, the UAE and the rest of the Gulf; remote setup elsewhere`,
    `- Founders: ${FOUNDERS.map((f) => f.en).join(" and ")}`,
    `- Contact: ${businessEmail}`,
    "",
    "## Product and topics",
    "",
    ...pagesFor()
      .filter((p) => p.status === "published")
      .map((p) => `- [${p.text.en.h1}](${SITE_URL}/en/${p.slug}): ${p.text.en.description}`),
    "",
    "## Questions owners ask",
    "",
    ...t.faq.items.flatMap((item) => [`### ${item.q}`, "", item.a, ""]),
    "## Articles",
    "",
    ...posts("en"),
    "",
    "## Arabic",
    "",
    `- [${ar.meta.searchTitle}](${SITE_URL}/ar)`,
    ...posts("ar"),
    "",
    "## Optional",
    "",
    `- [About Horse Care Solutions](${SITE_URL}/en/about): who is behind HCS, where it is, what it does and doesn't do`,
    `- [Blog](${SITE_URL}/en/blog)`,
    `- [Privacy policy](${SITE_URL}/en/privacy)`,
    `- [Sitemap](${SITE_URL}/sitemap.xml)`,
    "",
  ].join("\n");

  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
