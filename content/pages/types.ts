import type { Lang } from "@/content/copy";

/**
 * A product or topic page (/en/<slug>, /ar/<slug>): plain, server-rendered reading pages that
 * answer one search intent each. Text may carry **bold** and [links](/en/...); nothing else.
 * Keep every claim to what HCS really does today, and label what is coming next as such.
 */
export type Table = { caption?: string; head: string[]; rows: string[][] };

export type Section = {
  heading: string;
  body?: string[];
  list?: string[];
  table?: Table;
  /** A short highlighted aside, e.g. a veterinary disclaimer. */
  note?: string;
  image?: { src: string; alt: string; width: number; height: number };
  /** Text after the list or table. */
  after?: string[];
};

export type PageText = {
  /** Under ~60 characters: the search-result title. */
  metaTitle: string;
  description: string;
  h1: string;
  lede: string[];
  sections: Section[];
  faq?: { q: string; a: string }[];
  /** Sources for any health or third-party fact, shown at the end. */
  sources?: { label: string; url: string }[];
  cta: { title: string; body: string; action: string };
  /** The short name used in breadcrumbs and "related" links. */
  short: string;
};

export type LandingPage = {
  slug: string;
  /** "draft" pages build only with BLOG_DRAFTS=1 and stay out of the sitemap. */
  status: "published" | "draft";
  updated: string;
  /** Extra structured data: the HCS Watch app, or nothing. */
  schema?: "software";
  /** Other pages to suggest at the end, by slug ("blog/<slug>" for articles). */
  related: string[];
  text: Record<Lang, PageText>;
};
