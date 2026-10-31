import type { LandingPage } from "./types";

/**
 * What HCS offers today, what comes next, and what it doesn't do. Status values come from the
 * founders (October 2026); change this page first whenever a feature ships or a plan changes.
 */
export const productStatus: LandingPage = {
  slug: "product-status",
  status: "published",
  updated: "2026-10-31",
  related: ["ai-horse-monitoring", "ai-monitoring-validation", "horse-monitoring-for-stables", "horse-stable-camera-monitoring", "about"],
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
              ["Live demo before ordering", "Available", "On our test cameras or yours"],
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
            "**Where:** HCS is based in Cairo, Egypt. HCS Watch is available to order in Egypt, Saudi Arabia, the UAE and the rest of the Gulf, with remote setup for stables elsewhere.",
            "**Price:** **$25 per camera per month**, or **$20 per camera per month billed yearly** ($240 per camera per year). Setup, and cameras from HCS if you need them, are quoted per stable.",
            "**Try it first:** we show you HCS working in a live demo before you order.",
            "**Getting started:** contact us; HCS checks your cameras and connection, then creates the accounts for you and your team.",
            "**Support:** in Arabic and English, through Support in the app and by email at HCS@horsecaresolutions.com.",
          ],
        },
        {
          heading: "Evidence",
          body: [
            "The homepage shows recorded model output on published research footage, labelled as recorded results. Our first verification test, on six clips, is published with its method, results and errors: see [how HCS is tested](/en/ai-monitoring-validation). We don't publish accuracy percentages until a larger test supports them.",
          ],
        },
      ],
      faq: [
        { q: "Is HCS available commercially?", a: "Yes. HCS Watch is available to order in Egypt, Saudi Arabia, the UAE and the rest of the Gulf, with remote setup for stables elsewhere, from $25 per camera per month." },
        { q: "What is HCS Watch?", a: "HCS Watch is Horse Care Solutions' AI horse monitoring product and app: behaviour alerts with clips, daily reports and a night board for every stall." },
        { q: "How much does HCS cost?", a: "$25 per camera per month, or $20 per camera per month billed yearly ($240 per camera per year). Setup, and cameras from HCS if you need them, are quoted per stable." },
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
              ["عرض توضيحي مباشر قبل الطلب", "متاح", "على كاميراتنا التجريبية أو كاميراتك"],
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
            "**أين:** مقر HCS في القاهرة، مصر. وHCS Watch متاح للطلب في مصر والسعودية والإمارات وبقية الخليج، مع تجهيز عن بُعد للإسطبلات في أماكن أخرى.",
            "**السعر:** **25 دولارًا لكل كاميرا شهريًا**، أو **20 دولارًا لكل كاميرا شهريًا عند الدفع السنوي** (240 دولارًا لكل كاميرا سنويًا). ويُسعَّر التجهيز، والكاميرات من HCS عند الحاجة، لكل إسطبل على حدة.",
            "**جرّبه أولًا:** نريك HCS وهو يعمل في عرض توضيحي مباشر قبل أن تطلبه.",
            "**البدء:** تواصل معنا؛ يفحص HCS كاميراتك واتصالك، ثم ينشئ الحسابات لك ولفريقك.",
            "**الدعم:** بالعربية والإنجليزية، عبر الدعم في التطبيق وبالبريد على HCS@horsecaresolutions.com.",
          ],
        },
        {
          heading: "الأدلة",
          body: [
            "تعرض الصفحة الرئيسية مخرجات النموذج المسجّلة على لقطات من بحث منشور، وموسومة بأنها نتائج مسجّلة. ونشرنا أول اختبار تحقّق على ستة مقاطع، بمنهجيته ونتائجه وأخطائه: اطّلع على [كيف يُختبَر HCS](/ar/ai-monitoring-validation). ولا ننشر نسب دقة قبل أن يدعمها اختبار أكبر.",
          ],
        },
      ],
      faq: [
        { q: "هل HCS متاح تجاريًا؟", a: "نعم. HCS Watch متاح للطلب في مصر والسعودية والإمارات وبقية الخليج، مع تجهيز عن بُعد للإسطبلات في أماكن أخرى، بدءًا من 25 دولارًا لكل كاميرا شهريًا." },
        { q: "ما هو HCS Watch؟", a: "HCS Watch هو منتج وتطبيق مراقبة الخيول بالذكاء الاصطناعي من Horse Care Solutions: تنبيهات السلوك مع المقاطع، وتقارير يومية، ولوحة ليلية لكل البوكسات." },
        { q: "كم يكلّف HCS؟", a: "25 دولارًا لكل كاميرا شهريًا، أو 20 دولارًا لكل كاميرا شهريًا عند الدفع السنوي (240 دولارًا لكل كاميرا سنويًا). ويُسعَّر التجهيز، والكاميرات من HCS عند الحاجة، لكل إسطبل على حدة." },
      ],
      cta: { title: "اسألنا عن أي شيء في HCS اليوم", body: "حدّثنا عن إسطبلك، وسنخبرك بالضبط بما يستطيع HCS فعله هناك وكم يكلّف.", action: "تواصل مع فريقنا" },
    },
  },
};
