import type { Lang } from "@/content/copy";

const en = {
  nav: { home: "HCS", blog: "Blog", contact: "Contact", language: "العربية", label: "Blog navigation" },
  index: {
    metaTitle: "Blog: Horse Health, Behaviour and Stable Cameras | HCS",
    metaDescription: "Practical guides for horse owners and stable managers on colic signs, normal and worrying behaviour, and choosing and using stable cameras, from the team behind HCS.",
    eyebrow: "The HCS blog",
    title: "Horse health, behaviour and stable cameras",
    lede: "Practical guides for owners and stable managers, written from what we see on stall cameras every night.",
    empty: "The first articles are on their way.",
    topics: "What we write about",
    latest: "Latest articles",
    featured: "Featured",
    read: "Read the article",
    soon: "Coming soon",
  },
  article: {
    by: "By",
    reviewedBy: "Reviewed by",
    reviewPending: "Awaiting veterinary review",
    published: "Published",
    updated: "Updated",
    minutes: (n: number) => `${n} min read`,
    contents: "In this article",
    guide: "Main guide",
    related: "Keep reading",
    allArticles: "All articles",
    health: "This article is general information, not veterinary advice. If you think your horse is unwell, call your vet.",
    cta: {
      title: "Want someone watching at 2 a.m.?",
      body: "HCS watches your stable camera through the night and alerts you, with the clip, when something looks wrong.",
      action: "Talk to us",
      more: "See how HCS works",
    },
  },
  author: { articles: "Articles" },
  footer: {
    about: "HCS watches your horse’s stall camera day and night and alerts you when something looks wrong.",
    disclosure: "HCS is a monitoring aid, not a veterinary diagnostic service.",
    rights: "All rights reserved.",
  },
};

const ar: typeof en = {
  nav: { home: "HCS", blog: "المدونة", contact: "تواصل معنا", language: "English", label: "تصفح المدونة" },
  index: {
    metaTitle: "مدونة HCS: صحة الخيل وسلوكها وكاميرات الإسطبل",
    metaDescription: "أدلة عملية لملاك الخيل ومديري الإسطبلات عن علامات المغص، والسلوك الطبيعي والمقلق، واختيار كاميرات الإسطبل واستخدامها، من فريق HCS.",
    eyebrow: "مدونة HCS",
    title: "صحة الخيل وسلوكها وكاميرات الإسطبل",
    lede: "أدلة عملية للمُلّاك ومديري الإسطبلات، مكتوبة مما نراه على كاميرات البوكس كل ليلة.",
    empty: "المقالات الأولى في الطريق.",
    topics: "عمّا نكتب",
    latest: "أحدث المقالات",
    featured: "مقال مميز",
    read: "اقرأ المقال",
    soon: "قريبًا",
  },
  article: {
    by: "بقلم",
    reviewedBy: "راجعه",
    reviewPending: "بانتظار مراجعة الطبيب البيطري",
    published: "نُشر في",
    updated: "حُدّث في",
    // Arabic counts take "دقائق" from 3 to 10 and "دقيقة" otherwise.
    minutes: (n: number) => `قراءة ${new Intl.NumberFormat("ar-EG").format(n)} ${n >= 3 && n <= 10 ? "دقائق" : "دقيقة"}`,
    contents: "في هذا المقال",
    guide: "الدليل الرئيسي",
    related: "تابع القراءة",
    allArticles: "كل المقالات",
    health: "هذا المقال معلومات عامة وليس استشارة بيطرية. إن شككت أن حصانك ليس على ما يرام، اتصل بطبيبك البيطري.",
    cta: {
      title: "تريد من يراقب في الثانية فجرًا؟",
      body: "يراقب HCS كاميرا إسطبلك طوال الليل وينبّهك، ومعه المقطع، حين يبدو أن شيئًا ليس على ما يرام.",
      action: "تحدّث إلينا",
      more: "اعرف كيف يعمل HCS",
    },
  },
  author: { articles: "المقالات" },
  footer: {
    about: "يراقب HCS كاميرا بوكس حصانك ليلًا ونهارًا وينبّهك حين يبدو أن شيئًا ليس على ما يرام.",
    disclosure: "HCS أداة مساعدة للمراقبة وليس خدمة تشخيص بيطري.",
    rights: "جميع الحقوق محفوظة.",
  },
};

export const BLOG_UI: Record<Lang, typeof en> = { en, ar };
