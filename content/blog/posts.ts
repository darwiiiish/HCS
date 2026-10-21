import type { Lang } from "@/content/copy";
import type { Reviewer } from "./authors";

/**
 * Every article, in both languages. The text lives in content/blog/<lang>/<slug>.md; this list holds
 * what the page and search engines need around it. Both languages share one slug, so /en/blog/x and
 * /ar/blog/x are each other's translation.
 *
 * status "review": built only for previews (BLOG_DRAFTS=1). Health articles stay here until a vet
 * has checked them and `reviewer` is filled in.
 */
export type Post = {
  slug: string;
  cluster: ClusterKey;
  /** The cluster's main guide; the others link up to it. */
  pillar?: boolean;
  status: "published" | "review";
  published: string;
  updated?: string;
  author: string;
  reviewer?: Reviewer;
  /** Needs a vet's check before it goes live. */
  health: boolean;
  /** focus: which part of the image to keep when it is cropped (CSS object-position); zoom: crop in further, towards focus. */
  image: { src: string; width: number; height: number; focus?: string; zoom?: number };
  title: Record<Lang, string>;
  description: Record<Lang, string>;
  imageAlt: Record<Lang, string>;
};

export type ClusterKey = "colic" | "behaviour" | "cameras";

export type Cluster = {
  name: Record<Lang, string>;
  blurb: Record<Lang, string>;
  /** One of the gold line drawings from the landing page's capabilities. */
  art: string;
};

export const CLUSTERS: Record<ClusterKey, Cluster> = {
  colic: {
    name: { en: "Colic", ar: "المغص" },
    blurb: { en: "The early signs, what to do before the vet arrives, and how to lower the risk.", ar: "العلامات المبكرة، وماذا تفعل قبل وصول الطبيب، وكيف تقلّل الخطر." },
    art: "/assets/capability-behavior-gold-v3.webp",
  },
  behaviour: {
    name: { en: "Horse behaviour", ar: "سلوك الخيل" },
    blurb: { en: "Sleep, rest and movement: what is normal for a horse, and what is a warning.", ar: "النوم والراحة والحركة: ما الطبيعي عند الحصان، وما الذي يُعدّ إنذارًا." },
    art: "/assets/capability-activity-gold-v3.webp",
  },
  cameras: {
    name: { en: "Stable cameras", ar: "كاميرات الإسطبل" },
    blurb: { en: "Choosing, mounting and connecting the camera that watches your horse at night.", ar: "اختيار الكاميرا التي تراقب حصانك ليلًا، وتركيبها وتوصيلها." },
    art: "/assets/capability-clips-gold-v3.webp",
  },
};

export const POSTS: Post[] = [
  {
    slug: "colic-signs-in-horses",
    cluster: "colic",
    pillar: true,
    status: "review",
    published: "2026-10-21",
    author: "ahmed-el-agamy",
    health: true,
    image: { src: "/assets/hcs-clinic-rolling-poster.jpg", width: 1280, height: 640, focus: "50% 80%" },
    title: {
      en: "Colic in Horses: Early Signs, Especially at Night, and What to Do",
      ar: "المغص عند الخيل: العلامات المبكرة خاصة في الليل، وماذا تفعل",
    },
    description: {
      en: "How to recognise colic early — pawing, rolling, looking at the flank, lying down and getting up — what to do while you wait for the vet, and why night is the hardest time to catch it.",
      ar: "كيف تتعرف على المغص مبكرًا: ضرب الأرض بالحافر، والتمرّغ، والالتفات نحو البطن، والرقود والنهوض المتكرر. وماذا تفعل حتى يصل الطبيب البيطري، ولماذا يصعب اكتشافه ليلًا.",
    },
    imageAlt: {
      en: "A horse rolling on its back in a stall, a common sign of colic.",
      ar: "حصان يتمرّغ على ظهره داخل البوكس، وهي علامة شائعة على المغص.",
    },
  },
  {
    slug: "how-long-should-a-horse-lie-down",
    cluster: "behaviour",
    pillar: true,
    status: "review",
    published: "2026-10-21",
    author: "ahmed-el-agamy",
    health: true,
    image: { src: "/assets/hcs-clinic-recumbency-poster.jpg", width: 960, height: 480 },
    title: {
      en: "How Long Should a Horse Lie Down? Normal Rest vs. Signs of Trouble",
      ar: "كم يجب أن يرقد الحصان؟ الراحة الطبيعية مقابل علامات المشكلة",
    },
    description: {
      en: "Horses need to lie down to get REM sleep, but too much lying, or lying the wrong way, can mean pain or a cast horse. What is normal, what is not, and how to tell on camera.",
      ar: "يحتاج الحصان إلى الرقود ليحصل على نوم الأحلام، لكن الرقود الزائد أو بطريقة غير معتادة قد يعني ألمًا أو حصانًا عالقًا. ما الطبيعي وما غير الطبيعي، وكيف تميّزه على الكاميرا.",
    },
    imageAlt: {
      en: "A horse lying flat on its side in a stall with its head down in the bedding.",
      ar: "حصان ممدّد على جنبه داخل البوكس ورأسه في الفرشة.",
    },
  },
  {
    slug: "choosing-a-stable-camera",
    cluster: "cameras",
    pillar: true,
    status: "published",
    published: "2026-10-21",
    author: "ahmed-el-agamy",
    health: false,
    image: { src: "/assets/stall-night.webp", width: 1672, height: 941, focus: "45% 90%", zoom: 1.35 },
    title: {
      en: "How to Choose a Stable Camera for Your Horse: Night Vision, Placement and Connection",
      ar: "كيف تختار كاميرا الإسطبل لحصانك: الرؤية الليلية والتركيب وطريقة الاتصال",
    },
    description: {
      en: "What makes a good horse stall camera: infrared night vision, the right angle, a wired or 4G connection, and an RTSP stream so software can watch it for you.",
      ar: "ما الذي يجعل كاميرا البوكس جيدة: رؤية ليلية بالأشعة تحت الحمراء، وزاوية صحيحة، واتصال سلكي أو عبر 4G، وبث RTSP ليراقبها البرنامج نيابةً عنك.",
    },
    imageAlt: {
      en: "A stable stall at night, lit by a single lamp over fresh bedding.",
      ar: "بوكس في الإسطبل ليلًا، يضيئه مصباح واحد فوق فرشة جديدة.",
    },
  },
  {
    slug: "find-your-camera-rtsp-link",
    cluster: "cameras",
    status: "published",
    published: "2026-10-21",
    author: "ahmed-el-agamy",
    health: false,
    image: { src: "/assets/features-watch-stall-v2.webp", width: 1448, height: 1086, focus: "35% 40%" },
    title: {
      en: "How to Find Your Camera's RTSP Link: Hikvision, Dahua and Reolink",
      ar: "كيف تجد رابط RTSP لكاميرتك: Hikvision و Dahua و Reolink",
    },
    description: {
      en: "The RTSP link formats for Hikvision, Dahua and Reolink cameras and recorders, how to test a link in two minutes with VLC, and how to fix the most common problems.",
      ar: "صيغ روابط RTSP لكاميرات Hikvision و Dahua و Reolink وأجهزة تسجيلها، وكيف تختبر الرابط في دقيقتين ببرنامج VLC، وكيف تحلّ أشهر المشكلات.",
    },
    imageAlt: {
      en: "A dome camera on a stable door looking into a stall where a bay horse eats from the bedding.",
      ar: "كاميرا قبّة مثبتة على باب الإسطبل تطل على بوكس يأكل فيه حصان بني من الفرشة.",
    },
  },
  {
    slug: "keeping-horses-hydrated-in-hot-weather",
    cluster: "colic",
    status: "review",
    published: "2026-10-21",
    author: "ahmed-el-agamy",
    health: true,
    image: { src: "/assets/feature-care-courtyard-v4.webp", width: 1672, height: 941, focus: "68% 45%", zoom: 1.15 },
    title: {
      en: "Keeping Horses Hydrated in Hot Weather: Water, Salt and Heat Stress",
      ar: "ترطيب الخيل في الطقس الحار: الماء والملح والإجهاد الحراري",
    },
    description: {
      en: "How much water a horse needs in the heat, how to spot dehydration and heat stress early, and what to do when a horse is too hot. Written for summers in Egypt and the Gulf.",
      ar: "كم يحتاج الحصان من الماء في الحرّ، وكيف تكتشف الجفاف والإجهاد الحراري مبكرًا، وماذا تفعل حين يكون الحصان شديد الحرارة. مكتوب لصيف مصر والخليج.",
    },
    imageAlt: {
      en: "A groom with his hand on a bay Arabian horse in a lamp-lit stone courtyard.",
      ar: "سائس يضع يده على حصان عربي بني في ساحة حجرية يضيئها فانوس.",
    },
  },
];
