/** The live address. NEXT_PUBLIC_SITE_URL overrides it for a preview deploy. */
/**
 * The full name goes first wherever search engines and AI assistants read the brand: "HCS"
 * alone is shared by hundreds of companies, so it can't be found or told apart on its own.
 */
export const BRAND = "Horse Care Solutions";
export const BRAND_FULL = "Horse Care Solutions (HCS)";

export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://horsecaresolutions.com").replace(/\/$/, "");
