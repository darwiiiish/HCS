import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { Marked } from "marked";
import type { Lang } from "@/content/copy";
import { POSTS, type Post } from "@/content/blog/posts";
import { SITE_URL } from "@/content/site";

const CONTENT = path.join(process.cwd(), "content", "blog");

/** Preview builds (BLOG_DRAFTS=1) also show articles still waiting for review. */
const showDrafts = process.env.BLOG_DRAFTS === "1";

const bodyPath = (lang: Lang, slug: string) => path.join(CONTENT, lang, `${slug}.md`);

/** The articles that exist in this language, newest first. */
export function postsFor(lang: Lang): Post[] {
  return POSTS.filter((post) => (showDrafts || post.status === "published") && existsSync(bodyPath(lang, post.slug)))
    .sort((a, b) => (b.updated ?? b.published).localeCompare(a.updated ?? a.published));
}

export function findPost(lang: Lang, slug: string): Post | undefined {
  return postsFor(lang).find((post) => post.slug === slug);
}

/** The languages this article is published in, for hreflang. */
export function languagesOf(slug: string): Lang[] {
  return (["en", "ar"] as Lang[]).filter((lang) => findPost(lang, slug));
}

// Clips an article can place with {{clip:key}} on a line of its own. The research clips are
// CC BY 4.0 and must keep their credit; the stall clips are HCS's own camera.
type Clip = { src: string; poster: string; width: number; height: number; caption: Record<Lang, string>; credit?: string };

const ETHOGRAM = 'Torcivia &amp; McDonnell, <a href="https://doi.org/10.3390/ani11020580" rel="noopener" target="_blank"><cite>Equine Discomfort Ethogram</cite></a> (2021), <a href="https://creativecommons.org/licenses/by/4.0/" rel="noopener license" target="_blank">CC BY 4.0</a>';

const CLIPS: Record<string, Clip> = {
  rolling: {
    src: "/assets/hcs-clinic-rolling.mp4", poster: "/assets/hcs-clinic-rolling-poster.jpg", width: 1280, height: 640,
    caption: { en: "Rolling: the horse goes down, rolls onto its back and gets up again.", ar: "التمرّغ: ينزل الحصان ويتقلّب على ظهره ثم ينهض." },
    credit: `${ETHOGRAM}, video S28`,
  },
  recumbency: {
    src: "/assets/hcs-clinic-recumbency.mp4", poster: "/assets/hcs-clinic-recumbency-poster.jpg", width: 960, height: 480,
    caption: { en: "Lying flat with the head pressed into the bedding: an atypical way to lie down.", ar: "رقود ممدّد والرأس مضغوط في الفرشة: طريقة غير معتادة للرقود." },
    credit: `${ETHOGRAM}, video S15`,
  },
  repositioning: {
    src: "/assets/hcs-clinic-repositioning.mp4", poster: "/assets/hcs-clinic-repositioning-poster.jpg", width: 1280, height: 640,
    caption: { en: "Restless lying: the horse keeps shifting position instead of settling.", ar: "رقود قلق: يظل الحصان يغيّر وضعيته بدل أن يستقر." },
    credit: `${ETHOGRAM}, video S61`,
  },
  rising: {
    src: "/assets/hcs-clinic-rising.mp4", poster: "/assets/hcs-clinic-rising-poster.jpg", width: 1280, height: 640,
    caption: { en: "Difficulty rising: several attempts before the horse gets its legs under it.", ar: "صعوبة النهوض: عدة محاولات قبل أن يتمكن الحصان من الوقوف." },
    credit: `${ETHOGRAM}, video S16`,
  },
  "stall-raw": {
    src: "/assets/stall-dual-raw.mp4", poster: "/assets/stall-dual-raw-poster.jpg", width: 1280, height: 714,
    caption: { en: "A real HCS stall camera at night, as the owner sees it.", ar: "كاميرا بوكس حقيقية من HCS ليلًا، كما يراها المالك." },
  },
  "stall-hcs": {
    src: "/assets/stall-dual-hcs.mp4", poster: "/assets/stall-dual-hcs-poster.jpg", width: 1280, height: 714,
    caption: { en: "The same footage as HCS reads it: the horse found, its body tracked, its behaviour named.", ar: "اللقطات نفسها كما يقرؤها HCS: يجد الحصان، ويتتبع جسده، ويسمّي سلوكه." },
  },
};

const SOURCE = { en: "Source: ", ar: "المصدر: " };

function clipHtml(key: string, lang: Lang): string {
  const clip = CLIPS[key];
  if (!clip) throw new Error(`Unknown clip "${key}"`);
  const credit = clip.credit ? `<span class="article__credit">${SOURCE[lang]}${clip.credit}</span>` : "";
  return `<figure class="article__figure"><video controls muted playsinline preload="none" poster="${clip.poster}" width="${clip.width}" height="${clip.height}"><source src="${clip.src}" type="video/mp4"></video><figcaption>${clip.caption[lang]}${credit}</figcaption></figure>`;
}

const ENTITIES: Record<string, string> = { quot: '"', "#39": "'", lt: "<", gt: ">", amp: "&" };

export type Rendered = { html: string; toc: { id: string; text: string }[]; minutes: number };

/** The article body as HTML, with ids on its sections for the table of contents. */
export function renderPost(lang: Lang, slug: string): Rendered {
  const source = readFileSync(bodyPath(lang, slug), "utf8");
  const toc: Rendered["toc"] = [];
  const marked = new Marked({
    renderer: {
      heading({ tokens, depth }) {
        const text = this.parser.parseInline(tokens);
        if (depth !== 2) return `<h${depth}>${text}</h${depth}>\n`;
        const id = `s${toc.length + 1}`;
        // Plain text for React, which escapes it again: undo marked's entities, or "can't" shows as "can&#39;t".
        const plain = text.replace(/<[^>]+>/g, "").replace(/&(quot|#39|lt|gt|amp);/g, (_, e: string) => ENTITIES[e]);
        toc.push({ id, text: plain });
        return `<h2 id="${id}">${text}</h2>\n`;
      },
      link({ href, title, tokens }) {
        const text = this.parser.parseInline(tokens);
        // A link to an article that isn't published yet stays plain text until it is.
        const article = href.match(/^\/(en|ar)\/blog\/([\w-]+)$/);
        if (article && !findPost(article[1] as Lang, article[2])) return text;
        const external = /^https?:\/\//.test(href);
        const attrs = external ? ' rel="noopener" target="_blank"' : "";
        return `<a href="${href}"${title ? ` title="${title}"` : ""}${attrs}>${text}</a>`;
      },
    },
  });
  const withClips = source.replace(/^\{\{clip:([\w-]+)\}\}$/gm, (_, key: string) => clipHtml(key, lang));
  const html = marked.parse(withClips, { async: false });
  const words = source.replace(/\{\{[^}]+\}\}/g, "").split(/\s+/).filter(Boolean).length;
  return { html, toc, minutes: Math.max(1, Math.round(words / (lang === "ar" ? 180 : 230))) };
}

export function formatDate(date: string, lang: Lang): string {
  return new Intl.DateTimeFormat(lang === "ar" ? "ar-EG" : "en-GB", { day: "numeric", month: "long", year: "numeric" }).format(new Date(`${date}T00:00:00Z`));
}

/** Home › … as BreadcrumbList; `trail` is everything after the home page. */
export function breadcrumbs(lang: Lang, trail: { name: string; url: string }[]) {
  return {
    "@type": "BreadcrumbList",
    itemListElement: [{ name: "HCS", url: `${SITE_URL}/${lang}` }, ...trail].map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: item.url,
    })),
  };
}
