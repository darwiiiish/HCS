import type { Lang } from "@/content/copy";

export type Author = {
  id: string;
  name: Record<Lang, string>;
  role: Record<Lang, string>;
  bio: Record<Lang, string>;
  /** Profiles elsewhere (LinkedIn and so on), listed as sameAs so search engines can tell who this is. */
  links: string[];
};

export const AUTHORS: Record<string, Author> = {
  "ahmed-el-agamy": {
    id: "ahmed-el-agamy",
    name: { en: "Ahmed El-Agamy", ar: "أحمد العجمي" },
    role: { en: "Co-founder, HCS", ar: "شريك مؤسس، HCS" },
    bio: {
      en: "Ahmed is a co-founder of HCS. He works on the camera and AI system that watches horses through the night, and on turning what it sees into alerts an owner can act on.",
      ar: "أحمد شريك مؤسس في HCS. يعمل على نظام الكاميرا والذكاء الاصطناعي الذي يراقب الخيول طوال الليل، وعلى تحويل ما يراه إلى تنبيهات يستطيع المالك التصرف بناءً عليها.",
    },
    links: [],
  },
};

/** A vet who checked a health article. Shown on the page and sent as reviewedBy. */
export type Reviewer = {
  name: Record<Lang, string>;
  credentials: Record<Lang, string>;
  url?: string;
};
