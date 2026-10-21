/** The live address. NEXT_PUBLIC_SITE_URL overrides it for a preview deploy. */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://horsecaresolutions.com").replace(/\/$/, "");
