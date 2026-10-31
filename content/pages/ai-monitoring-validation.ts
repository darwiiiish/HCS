import type { LandingPage } from "./types";

/**
 * DRAFT: how HCS is tested, and its results. Every ⟦…⟧ is a figure or fact the founders must
 * supply from real tests; publish (status "published") only when none remain. Never fill these in
 * from third-party research: that goes under "Published research", clearly separate.
 */
export const aiMonitoringValidation: LandingPage = {
  slug: "ai-monitoring-validation",
  status: "draft",
  updated: "2026-10-31",
  related: ["ai-horse-monitoring", "product-status", "horse-colic-monitoring"],
  text: {
    en: {
      short: "How HCS is tested",
      metaTitle: "How HCS AI Horse Monitoring Is Tested | HCS",
      description: "How Horse Care Solutions tests its AI horse monitoring: data, method, results by behaviour, false alarms, night versus day, and known limits.",
      h1: "How we test HCS, and what the results show",
      lede: [
        "This page explains how HCS's behaviour recognition is tested and what the results are, separating our own tests, results from stables using HCS, and other researchers' published work.",
      ],
      sections: [
        {
          heading: "The model, in brief",
          body: ["HCS finds the horse in each frame, tracks the position of its body, and classifies its behaviour over time. ⟦One or two sentences on the model family and what it was trained on, at a public level⟧"],
        },
        {
          heading: "Test data",
          list: [
            "Horses: ⟦number⟧, in ⟦number⟧ stables, ⟦countries⟧.",
            "Video: ⟦hours⟧ of footage, ⟦share⟧ at night under infrared.",
            "Labels: ⟦who labelled the behaviours, and how disagreements were settled⟧.",
            "Separation: test horses and stables ⟦were / were not⟧ seen during training.",
          ],
        },
        {
          heading: "Results by behaviour (HCS's own tests)",
          table: {
            head: ["Behaviour", "Precision", "Recall", "Test clips"],
            rows: [
              ["Lying down", "⟦%⟧", "⟦%⟧", "⟦n⟧"],
              ["Rolling", "⟦%⟧", "⟦%⟧", "⟦n⟧"],
              ["Cast", "⟦%⟧", "⟦%⟧", "⟦n⟧"],
              ["Out of the stall", "⟦%⟧", "⟦%⟧", "⟦n⟧"],
            ],
          },
          after: ["False alarms: ⟦alerts per stall per night that turned out to be nothing⟧. Time from behaviour to alert: ⟦seconds⟧."],
        },
        {
          heading: "Results in stables using HCS",
          body: ["⟦Only from real deployments, with the stables' permission: nights monitored, alerts sent, alerts confirmed by staff⟧"],
        },
        {
          heading: "Published research (not HCS results)",
          body: [
            "Other teams have studied camera-based recognition of horse behaviour; their results describe their systems, not HCS. See, for example, Giannone et al., *Monitoring horse behaviour with deep learning models*, Veterinary Quarterly 2026.",
          ],
        },
        {
          heading: "Known limits",
          list: [
            "⟦Conditions where accuracy drops: poor angle, darkness without infrared, more than one horse, obstructions⟧",
            "HCS does not diagnose; results describe behaviour recognition, not detection of illness.",
          ],
        },
      ],
      sources: [{ label: "Giannone C et al., Monitoring horse behaviour with deep learning models, Veterinary Quarterly 2026", url: "https://doi.org/10.1080/01652176.2026.2665442" }],
      cta: { title: "Questions about our testing?", body: "Write to us; we're glad to explain how HCS is measured.", action: "Contact our team" },
    },
    ar: {
      short: "كيف يُختبَر HCS",
      metaTitle: "كيف يُختبَر نظام HCS لمراقبة الخيول بالذكاء الاصطناعي",
      description: "كيف تختبر Horse Care Solutions نظامها لمراقبة الخيول بالذكاء الاصطناعي: البيانات، والمنهجية، والنتائج حسب السلوك، والإنذارات الكاذبة، والليل مقابل النهار، والحدود المعروفة.",
      h1: "كيف نختبر HCS، وماذا تُظهر النتائج",
      lede: ["⟦ترجمة الصفحة بعد اعتماد النسخة الإنجليزية والأرقام⟧"],
      sections: [],
      cta: { title: "أسئلة عن اختباراتنا؟", body: "راسلنا، ويسعدنا أن نشرح كيف يُقاس HCS.", action: "تواصل مع فريقنا" },
    },
  },
};
