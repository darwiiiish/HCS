import type { LandingPage } from "./types";

/**
 * What HCS offers today, what comes next, and what it doesn't do. Status values come from the
 * founders (October 2026); change this page first whenever a feature ships or a plan changes.
 */
export const productStatus: LandingPage = {
  slug: "product-status",
  status: "published",
  updated: "2026-10-31",
  related: ["ai-horse-monitoring", "horse-monitoring-for-stables", "horse-stable-camera-monitoring", "about"],
  text: {
    en: {
      short: "Product status",
      metaTitle: "HCS Product Status: What Is Available Today",
      description:
        "What HCS Watch does today, what is coming next, and what it does not do: camera support, behaviour alerts, night monitoring, reports, the night board, regions and pricing.",
      h1: "HCS product status: what is available today",
      lede: [
        "A plain account of what Horse Care Solutions (HCS) offers right now, what we are adding next, and what HCS does not do, so you know exactly what you are getting.",
      ],
      sections: [
        {
          heading: "Available now",
          table: {
            head: ["Capability", "Status", "Details"],
            rows: [
              ["Camera integration", "Available", "IP cameras with an RTSP stream (most Hikvision, Dahua, Reolink)"],
              ["Behaviour recognition", "Available", "Standing, lying down, rolling, flank-watching, eating, drinking, moving, out of the stall, cast, person in the stall"],
              ["Behaviour alerts with the clip", "Available", "In the HCS Watch app when a concerning pattern keeps going"],
              ["Night monitoring", "Available", "With infrared cameras"],
              ["Daily report per horse", "Available", "Drinking and feeding times, rest, movement, visits"],
              ["Night board for many stalls", "Available", "Every stall on one screen"],
              ["Mobile app", "Available", "HCS Watch for Android and iPhone"],
              ["Languages", "Available", "Arabic and English"],
            ],
          },
        },
        {
          heading: "Coming next",
          table: {
            head: ["Capability", "Status", "Details"],
            rows: [
              ["HCS Care", "Coming next", "A private timeline of care visits with clips, with staff notice and consent"],
              ["Night visitor alerts", "Coming next", "An alert when someone enters a stall at an unexpected hour"],
              ["HCS 4G camera", "Coming next", "A stable camera that streams over 4G, for yards without cameras or fixed internet"],
              ["Girth band (HCS Complete)", "Coming next", "Heart rate, breathing and location alongside camera behaviour"],
            ],
          },
        },
        {
          heading: "What HCS does not do",
          list: [
            "It does not diagnose colic or any other illness, and it is not a veterinary device.",
            "It does not measure heart rate, breathing or temperature today.",
            "It does not identify people; it notes that someone was in the stall and for how long.",
            "It does not have foaling-specific alerts.",
          ],
        },
        {
          heading: "Where, how much, and support",
          list: [
            "**Where:** HCS is based in Egypt and works with stables across Egypt and the Middle East, the Gulf included.",
            "**Price:** depends on the number of stalls and cameras. Each stable receives its own offer; there is no public price list.",
            "**Getting started:** contact us; HCS checks your cameras and connection, then creates the accounts for you and your team.",
            "**Support:** in Arabic and English, through Support in the app and by email at HCS@horsecaresolutions.com.",
          ],
        },
        {
          heading: "Evidence",
          body: [
            "The homepage shows recorded model output on published research footage, labelled as recorded results. We will publish HCS's own test results, with how they were measured, on a dedicated page once they are ready. We don't publish accuracy figures we can't back with a method.",
          ],
        },
      ],
      faq: [
        { q: "Is HCS available commercially?", a: "Yes. HCS Watch is available now for stables in Egypt and the Middle East. Pricing is by offer, based on stalls and cameras." },
        { q: "What is HCS Watch?", a: "HCS Watch is Horse Care Solutions' AI horse monitoring product and app: behaviour alerts with clips, daily reports and a night board for every stall." },
        { q: "Is there a public price list?", a: "No. The price depends on the number of stalls and cameras, so each stable gets its own offer." },
      ],
      cta: { title: "Ask us anything about HCS today", body: "Tell us about your stable, and we'll tell you exactly what HCS can do there and what it costs.", action: "Contact our team" },
    },
    ar: {
      short: "حالة المنتج",
      metaTitle: "حالة منتج HCS: ما المتاح اليوم",
      description:
        "ما يفعله HCS Watch اليوم، وما القادم، وما لا يفعله: دعم الكاميرات، وتنبيهات السلوك، والمراقبة الليلية، والتقارير، واللوحة الليلية، والمناطق، والأسعار.",
      h1: "حالة منتج HCS: ما المتاح اليوم",
      lede: [
        "عرض واضح لما تقدّمه Horse Care Solutions (HCS) الآن، وما نضيفه بعد ذلك، وما لا يفعله HCS، لتعرف بالضبط ما الذي تحصل عليه.",
      ],
      sections: [
        {
          heading: "متاح الآن",
          table: {
            head: ["القدرة", "الحالة", "التفاصيل"],
            rows: [
              ["ربط الكاميرات", "متاح", "كاميرات IP التي توفّر بث RTSP (معظم Hikvision وDahua وReolink)"],
              ["التعرّف على السلوك", "متاح", "الوقوف، والاستلقاء، والتمرّغ، والالتفات نحو الخاصرة، والأكل، والشرب، والحركة، والخروج من البوكس، والحصان العالق، ووجود شخص في البوكس"],
              ["تنبيهات السلوك مع المقطع", "متاح", "في تطبيق HCS Watch حين يستمر نمط مقلق"],
              ["المراقبة الليلية", "متاح", "بكاميرات الأشعة تحت الحمراء"],
              ["تقرير يومي لكل حصان", "متاح", "أوقات الشرب والأكل، والراحة، والحركة، والزيارات"],
              ["لوحة ليلية لبوكسات كثيرة", "متاح", "كل البوكسات على شاشة واحدة"],
              ["تطبيق الهاتف", "متاح", "HCS Watch لأندرويد وآيفون"],
              ["اللغات", "متاح", "العربية والإنجليزية"],
            ],
          },
        },
        {
          heading: "القادم",
          table: {
            head: ["القدرة", "الحالة", "التفاصيل"],
            rows: [
              ["HCS Care", "قادم", "خط زمني خاص لزيارات الرعاية مع المقاطع، مع إعلام العاملين وموافقتهم"],
              ["تنبيهات الزوّار ليلًا", "قادم", "تنبيه حين يدخل أحد البوكس في ساعة غير متوقعة"],
              ["كاميرا HCS بشريحة 4G", "قادم", "كاميرا إسطبل تبث عبر 4G للإسطبلات التي لا كاميرات فيها أو لا إنترنت ثابتًا"],
              ["حزام الصدر (HCS Complete)", "قادم", "نبض القلب والتنفس والموقع إلى جانب سلوك الكاميرا"],
            ],
          },
        },
        {
          heading: "ما لا يفعله HCS",
          list: [
            "لا يشخّص المغص أو أي مرض آخر، وليس جهازًا بيطريًا.",
            "لا يقيس نبض القلب أو التنفس أو الحرارة حاليًا.",
            "لا يتعرّف على هوية الأشخاص؛ يسجّل أن أحدًا كان في البوكس وكم بقي.",
            "لا يقدّم تنبيهات خاصة بالولادة.",
          ],
        },
        {
          heading: "أين، وبكم، والدعم",
          list: [
            "**أين:** مقر HCS في مصر، ويعمل مع إسطبلات في مصر والشرق الأوسط، ومنها الخليج.",
            "**السعر:** يعتمد على عدد البوكسات والكاميرات. يتلقّى كل إسطبل عرضه الخاص، ولا توجد قائمة أسعار عامة.",
            "**البدء:** تواصل معنا؛ يفحص HCS كاميراتك واتصالك، ثم ينشئ الحسابات لك ولفريقك.",
            "**الدعم:** بالعربية والإنجليزية، عبر الدعم في التطبيق وبالبريد على HCS@horsecaresolutions.com.",
          ],
        },
        {
          heading: "الأدلة",
          body: [
            "تعرض الصفحة الرئيسية مخرجات النموذج المسجّلة على لقطات من بحث منشور، وموسومة بأنها نتائج مسجّلة. وسننشر نتائج اختبارات HCS الخاصة، مع طريقة قياسها، على صفحة مستقلة حين تجهز. ولا ننشر أرقام دقة لا نستطيع إثباتها بمنهجية.",
          ],
        },
      ],
      faq: [
        { q: "هل HCS متاح تجاريًا؟", a: "نعم. HCS Watch متاح الآن لإسطبلات مصر والشرق الأوسط، والسعر بعرض حسب عدد البوكسات والكاميرات." },
        { q: "ما هو HCS Watch؟", a: "HCS Watch هو منتج وتطبيق مراقبة الخيول بالذكاء الاصطناعي من Horse Care Solutions: تنبيهات السلوك مع المقاطع، وتقارير يومية، ولوحة ليلية لكل البوكسات." },
        { q: "هل توجد قائمة أسعار عامة؟", a: "لا. يعتمد السعر على عدد البوكسات والكاميرات، لذا يحصل كل إسطبل على عرضه الخاص." },
      ],
      cta: { title: "اسألنا عن أي شيء في HCS اليوم", body: "حدّثنا عن إسطبلك، وسنخبرك بالضبط بما يستطيع HCS فعله هناك وكم يكلّف.", action: "تواصل مع فريقنا" },
    },
  },
};
