import { aiHorseMonitoring } from "./ai-horse-monitoring";
import { aiHorseMonitoringComparison } from "./ai-horse-monitoring-comparison";
import { aiMonitoringValidation } from "./ai-monitoring-validation";
import { horseColicMonitoring } from "./horse-colic-monitoring";
import { horseMonitoringForStables } from "./horse-monitoring-for-stables";
import { horseStableCameraMonitoring } from "./horse-stable-camera-monitoring";
import { productStatus } from "./product-status";
import type { LandingPage } from "./types";

export type { LandingPage } from "./types";

/** Every product and topic page, in the order the footer lists them. */
export const PAGES: LandingPage[] = [
  aiHorseMonitoring,
  horseColicMonitoring,
  horseStableCameraMonitoring,
  horseMonitoringForStables,
  aiHorseMonitoringComparison,
  productStatus,
  aiMonitoringValidation,
];

/** Preview builds (BLOG_DRAFTS=1) also build draft pages, as the blog does. */
const showDrafts = process.env.BLOG_DRAFTS === "1";

export function pagesFor(): LandingPage[] {
  return PAGES.filter((page) => showDrafts || page.status === "published");
}

export function findPage(slug: string): LandingPage | undefined {
  return pagesFor().find((page) => page.slug === slug);
}
