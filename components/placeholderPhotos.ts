// The closing plate still uses a Wikimedia placeholder — replace with HCS photography before launch.
export type PlaceholderPhoto = { src: string; credit: string; page: string };

/** Generated in-house for the full-bleed feature rows, so they carry no credit line. */
export const FEATURE_PHOTOS: Record<string, string> = {
  behaviour: "/assets/feature-behaviour-pawing-v1.webp",
  // Stand-in until a security plate is generated: an empty stable aisle at night, the door lit at the end.
  security: "/assets/partner-night-v1.webp",
  body: "/assets/feature-body-wearable-v2.webp",
  alerts: "/assets/feature-alerts-rolling-v2.webp",
  care: "/assets/feature-care-courtyard-v4.webp",
  foaling: "/assets/feature-foaling-mare-foal-v2.webp",
};

/** Background-free horse from the matching plate, laid over the word so the word reads behind it. Add one per feature key as the cutouts land. */
export const FEATURE_CUTOUTS: Record<string, string> = {
  behaviour: "/assets/feature-behaviour-pawing-v1-horse.webp",
  body: "/assets/feature-body-wearable-v2-horse.webp",
  alerts: "/assets/feature-alerts-rolling-v2-horse.webp",
  care: "/assets/feature-care-courtyard-v4-horse.webp",
  foaling: "/assets/feature-foaling-mare-foal-v2-horse.webp",
};

export const ABOUT_PHOTO: PlaceholderPhoto = {
  src: "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b1/Horses_in_fog.jpg/1920px-Horses_in_fog.jpg",
  credit: "Refondata, CC BY 4.0",
  page: "https://commons.wikimedia.org/wiki/File:Horses_in_fog.jpg",
};
