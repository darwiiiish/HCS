import type { Lang } from "./copy";

/**
 * /about: the plain facts about Horse Care Solutions, written as the questions people (and AI
 * assistants) ask about a company: what it is, who is behind it, where it is, what it does and
 * doesn't do, and how to reach it. Only what is settled and already said elsewhere on the site;
 * no founding date, address, named customers or price figures until those are real.
 */
export interface AboutSection {
  /** A question, so each section answers one thing on its own. */
  heading: string;
  body: string[];
  list?: string[];
}

export interface AboutPage {
  title: string;
  metaTitle: string;
  description: string;
  intro: string[];
  sections: AboutSection[];
  back: string;
}

const EMAIL = "HCS@horsecaresolutions.com";

export const about: Record<Lang, AboutPage> = {
  en: {
    title: "About Horse Care Solutions (HCS)",
    metaTitle: "About Horse Care Solutions (HCS): AI Horse Monitoring from Cairo, Egypt",
    description:
      "Horse Care Solutions (HCS) is a Cairo-based company building AI horse monitoring for stables across the Middle East: what it does, who is behind it, and how to reach the team.",
    back: "Back to HCS",
    intro: [
      "Horse Care Solutions (HCS) is a company based in Cairo, Egypt, that builds AI horse monitoring. HCS watches a horse’s stable camera day and night, reads the horse’s posture and movement, and alerts the owner on their phone when something needs a look, with the video clip that shows why.",
      "HCS is built for horse owners, studs, riding clubs and stables across Egypt and the Middle East, the Gulf included, and works in Arabic and English.",
    ],
    sections: [
      {
        heading: "What does HCS do?",
        body: ["HCS turns an ordinary stable camera into a night watch for the horse inside. Today it focuses on:"],
        list: [
          "Colic-related behaviour: repeated rolling, pawing, lying down and getting up again, turning to look at the flank. When a pattern keeps going, the owner gets an alert.",
          "A horse that is cast (stuck and unable to get up) or has left its stall.",
          "A daily report for every horse: when it drank and ate, how it rested and moved, and who visited.",
          "Alerts in the HCS Watch mobile app, each with the clip that prompted it.",
        ],
      },
      {
        heading: "What is HCS not?",
        body: [
          "HCS is a monitoring aid, not a veterinary diagnosis. It tells you when to go and check, so you or your vet see the horse sooner. It can only see what the camera sees, and it does not measure heart rate or breathing.",
        ],
      },
      {
        heading: "Which cameras does HCS work with?",
        body: [
          "Most IP cameras with an RTSP stream, such as Hikvision, Dahua and Reolink, including the cameras many stables already have. A camera with infrared night vision lets HCS keep watching after the lights go off. Consumer cloud cameras such as Ring, Arlo and Nest usually can’t share their stream. An HCS stable camera that streams over 4G is on the way.",
        ],
      },
      {
        heading: "What is coming next?",
        body: ["Coming next to HCS:"],
        list: [
          "Alerts for unexpected visitors at night, and a private record of care visits, with staff notice and consent.",
          "A girth band that adds heart rate, breathing and location to what the camera sees.",
        ],
      },
      {
        heading: "Who is behind HCS?",
        body: [
          "HCS was co-founded by Abdelrahman Mamdouh and Ahmed El-Agamy. The team builds the camera and AI system and works with horse owners, grooms and veterinarians on what it should notice.",
        ],
      },
      {
        heading: "Where is HCS, and can I get it?",
        body: [
          "HCS is based in Cairo, Egypt. HCS Watch is available to order in Egypt, Saudi Arabia, the UAE and the rest of the Gulf, with remote setup for stables elsewhere. **$25 per camera per month**, or **$20 per camera per month billed yearly** ($240 per camera per year). Setup, and cameras from HCS if you need them, are quoted per stable.",
        ],
      },
      {
        heading: "How do I contact HCS?",
        body: [`Email ${EMAIL}, or use the contact form on the homepage. We answer in Arabic or English.`],
      },
    ],
  },
  ar: {
    title: "عن Horse Care Solutions (HCS)",
    metaTitle: "عن Horse Care Solutions (HCS): مراقبة الخيول بالذكاء الاصطناعي من القاهرة",
    description:
      "Horse Care Solutions (HCS) شركة مقرها القاهرة تبني نظامًا لمراقبة الخيول بالذكاء الاصطناعي لإسطبلات الشرق الأوسط: ماذا تفعل، ومن وراءها، وكيف تتواصل مع الفريق.",
    back: "العودة إلى HCS",
    intro: [
      "Horse Care Solutions (HCS) شركة مقرها القاهرة، مصر، تبني نظامًا لمراقبة الخيول بالذكاء الاصطناعي. يراقب HCS كاميرا الإسطبل ليلًا ونهارًا، ويقرأ وضعية جسم الحصان وحركته، وينبّه المالك على هاتفه حين يستدعي أمرٌ ما أن يتفقّده، ومعه مقطع الفيديو الذي يُظهر السبب.",
      "صُمّم HCS لمُلّاك الخيول ومزارع الإنتاج ونوادي الفروسية والإسطبلات في مصر والشرق الأوسط، ومنها الخليج، ويعمل بالعربية والإنجليزية.",
    ],
    sections: [
      {
        heading: "ماذا يفعل HCS؟",
        body: ["يحوّل HCS كاميرا الإسطبل العادية إلى حارس ليلي للحصان. يركّز اليوم على:"],
        list: [
          "السلوك المرتبط بالمغص: التمرّغ المتكرر، والحفر بالحافر، والاستلقاء والنهوض مرارًا، والالتفات نحو الخاصرة. وحين يستمر النمط يصل المالكَ تنبيه.",
          "الحصان العالق الذي لا يستطيع النهوض، أو الذي خرج من البوكس.",
          "تقرير يومي لكل حصان: متى شرب وأكل، وكيف ارتاح وتحرّك، ومن زاره.",
          "تنبيهات في تطبيق HCS Watch على الهاتف، مع المقطع الذي أطلق كل تنبيه.",
        ],
      },
      {
        heading: "ما الذي ليس HCS؟",
        body: [
          "HCS أداة مساعدة للمراقبة، وليس تشخيصًا بيطريًا. يخبرك متى تذهب لتتفقّد الحصان، لتراه أنت أو طبيبك البيطري أسرع. ولا يرى إلا ما تراه الكاميرا، ولا يقيس نبض القلب أو التنفس.",
        ],
      },
      {
        heading: "مع أي كاميرات يعمل HCS؟",
        body: [
          "مع معظم كاميرات IP التي تبثّ عبر RTSP، مثل Hikvision وDahua وReolink، ومنها كاميرات كثيرة موجودة بالفعل في الإسطبلات. والكاميرا المزوّدة برؤية ليلية بالأشعة تحت الحمراء تتيح لـ HCS مواصلة المراقبة بعد إطفاء الأنوار. أما الكاميرات السحابية المنزلية مثل Ring وArlo وNest فلا تتيح بثّها عادةً. وكاميرا إسطبل خاصة بـ HCS تبثّ عبر شبكة 4G في الطريق.",
        ],
      },
      {
        heading: "ما القادم بعد ذلك؟",
        body: ["القادم في HCS:"],
        list: [
          "تنبيهات للزوّار غير المتوقعين ليلًا، وسجل خاص لزيارات الرعاية، مع إعلام العاملين وموافقتهم.",
          "حزام صدر يضيف نبض القلب والتنفس والموقع إلى ما تراه الكاميرا.",
        ],
      },
      {
        heading: "من وراء HCS؟",
        body: [
          "شارك في تأسيس HCS كلٌّ من عبد الرحمن ممدوح وأحمد العجمي. يبني الفريق الكاميرا ونظام الذكاء الاصطناعي، ويعمل مع مُلّاك الخيول والسيّاس والأطباء البيطريين على ما ينبغي أن يلاحظه النظام.",
        ],
      },
      {
        heading: "أين مقر HCS، وكيف أحصل عليه؟",
        body: [
          "مقر HCS في القاهرة، مصر. وHCS Watch متاح للطلب في مصر والسعودية والإمارات وبقية الخليج، مع تجهيز عن بُعد للإسطبلات في أماكن أخرى. **25 دولارًا لكل كاميرا شهريًا**، أو **20 دولارًا لكل كاميرا شهريًا عند الدفع السنوي** (240 دولارًا لكل كاميرا سنويًا). ويُسعَّر التجهيز، والكاميرات من HCS عند الحاجة، لكل إسطبل على حدة.",
        ],
      },
      {
        heading: "كيف أتواصل مع HCS؟",
        body: [`راسلنا على ${EMAIL}، أو استخدم نموذج التواصل في الصفحة الرئيسية. نردّ بالعربية أو الإنجليزية.`],
      },
    ],
  },
};

/** The founders, as named on the homepage; used in the Organization data on every page. */
export const FOUNDERS = [
  { en: "Abdelrahman Mamdouh", ar: "عبد الرحمن ممدوح" },
  { en: "Ahmed El-Agamy", ar: "أحمد العجمي" },
];
