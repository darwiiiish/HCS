import type { LandingPage } from "./types";

/** Professional stables: studs, clubs, boarding and training yards with many stalls. */
export const horseMonitoringForStables: LandingPage = {
  slug: "horse-monitoring-for-stables",
  status: "published",
  updated: "2026-10-31",
  related: ["ai-horse-monitoring", "horse-stable-camera-monitoring", "horse-colic-monitoring", "product-status", "blog/horse-monitoring-egypt-middle-east"],
  text: {
    en: {
      short: "Monitoring for stables",
      metaTitle: "Horse Monitoring System for Stables and Studs | HCS",
      description:
        "AI horse monitoring for studs, riding clubs, boarding and training yards: every stall on one night board, alerts for the whole team, daily reports and clear rules for staff cameras.",
      h1: "A horse monitoring system for professional stables",
      lede: [
        "A stable with thirty stalls has a night groom, a manager and owners who all want to know their horse is fine. HCS watches every stall camera at once, shows the whole night on one board, and sends each alert with the clip to the people who need it.",
      ],
      sections: [
        {
          heading: "Who it is for",
          table: {
            head: ["Stable", "What HCS helps with"],
            rows: [
              ["Breeding farms and studs", "Valuable horses watched through the night; behaviour alerts and a record of every night"],
              ["Riding and racing clubs", "Many stalls, few people at night; one board for the duty groom"],
              ["Boarding (livery) yards", "Daily reports owners can trust: eating, drinking, rest, movement and visits"],
              ["Training yards", "A picture of each horse's rest and activity day to day"],
              ["Private owners", "One stall, the same alerts on your phone"],
            ],
          },
        },
        {
          heading: "One night board for every stall",
          body: [
            "The HCS Watch app shows each stall's night as a timeline: rest, health alerts, care visits and security events. The person on duty sees at a glance which horse needs them, and opens the clip from there.",
          ],
          image: {
            src: "/assets/watch-three-phones-warning-v2.webp",
            alt: "Three HCS Watch phone screens: a stall camera view, an activity warning at 02:14, and the alert clip ready to play.",
            width: 1672,
            height: 941,
          },
        },
        {
          heading: "Alerts that reach the right people",
          list: [
            "Each alert says what HCS noticed, in which stall and since when, and opens on the clip.",
            "The manager, the night groom and the owner can each be signed in to see their stalls.",
            "Daily reports per horse: drinking and feeding times, rest, movement outside the stall, and who visited.",
          ],
        },
        {
          heading: "Rolling it out across a yard",
          list: [
            "**Survey.** We check your cameras, stall layout and connection, and tell you which cameras can stay.",
            "**Cameras.** One camera per stall, high in a corner, with infrared for nights.",
            "**Connection.** Enough upload speed for all cameras; a UPS for short power cuts.",
            "**Accounts.** HCS creates accounts for your team and owners; each sees only their horses.",
            "**Staff.** Grooms are told where cameras are and why; access and retention are agreed.",
          ],
        },
        {
          heading: "Staff, consent and footage",
          body: [
            "Cameras in a workplace need clear rules. HCS notes that a person was in a stall and for how long, but does not identify them. Recordings are normally kept 30 days. Tell staff about the cameras, limit who can see footage, and agree how long it is kept. See our [privacy policy](/en/privacy).",
          ],
        },
        {
          heading: "Price",
          body: [
            "**$25 per camera per month**, or **$20 per camera per month billed yearly** ($240 per camera per year). Setup, and cameras from HCS if you need them, are quoted per stable. For a 20-stall yard with one camera per stall, that is $500 a month, or $400 a month billed yearly, plus setup.",
          ],
        },
      ],
      faq: [
        { q: "Can HCS monitor a whole stable at once?", a: "Yes. Every stall camera is watched on its own, and all stalls appear on one night board." },
        { q: "Is HCS suitable for breeding farms?", a: "Yes for night behaviour monitoring: rolling, restlessness, cast horses and rest. Foaling-specific alerts are not part of HCS today." },
        { q: "Can several people get the alerts?", a: "Yes. HCS sets up accounts for your team and owners, and each person sees the stalls they are responsible for." },
        { q: "Do you install it?", a: "We work with you on cameras, placement and connection during setup. Contact us to plan it for your stable." },
      ],
      cta: { title: "Plan HCS for your stable", body: "Tell us how many stalls you have and which cameras are installed. We'll show you a live demo and quote your setup.", action: "Request a demo" },
    },
    ar: {
      short: "المراقبة للإسطبلات",
      metaTitle: "نظام مراقبة الخيول للإسطبلات ومزارع الإنتاج | HCS",
      description:
        "مراقبة الخيول بالذكاء الاصطناعي لمزارع الإنتاج ونوادي الفروسية والإسطبلات: كل البوكسات على لوحة ليلية واحدة، وتنبيهات للفريق كله، وتقارير يومية، وقواعد واضحة لكاميرات العاملين.",
      h1: "نظام مراقبة الخيول للإسطبلات المحترفة",
      lede: [
        "إسطبل فيه ثلاثون بوكسًا فيه سايس ليلي ومدير وملّاك يريد كلٌّ منهم أن يطمئن على حصانه. يراقب HCS كل كاميرات البوكسات معًا، ويعرض الليل كله على لوحة واحدة، ويرسل كل تنبيه ومعه المقطع إلى من يحتاج إليه.",
      ],
      sections: [
        {
          heading: "لمن هو",
          table: {
            head: ["الإسطبل", "كيف يساعد HCS"],
            rows: [
              ["مزارع الإنتاج", "خيول ثمينة تُراقَب طوال الليل، مع تنبيهات السلوك وسجلّ لكل ليلة"],
              ["نوادي الفروسية والسباق", "بوكسات كثيرة وأشخاص قليلون ليلًا، ولوحة واحدة للسايس المناوب"],
              ["إسطبلات الإيواء", "تقارير يومية يثق بها الملّاك: الأكل والشرب والراحة والحركة والزيارات"],
              ["إسطبلات التدريب", "صورة يومية عن راحة كل حصان ونشاطه"],
              ["الملّاك الأفراد", "بوكس واحد، والتنبيهات نفسها على هاتفك"],
            ],
          },
        },
        {
          heading: "لوحة ليلية واحدة لكل البوكسات",
          body: [
            "يعرض تطبيق HCS Watch ليلة كل بوكس كخط زمني: الراحة، والتنبيهات الصحية، وزيارات الرعاية، وأحداث الأمان. يرى المناوب بنظرة واحدة أي حصان يحتاج إليه، ويفتح المقطع من هناك.",
          ],
          image: {
            src: "/assets/watch-three-phones-warning-v2.webp",
            alt: "ثلاث شاشات من تطبيق HCS Watch: صورة من كاميرا البوكس، وتحذير نشاط عند الساعة 02:14، ومقطع التنبيه جاهز للتشغيل.",
            width: 1672,
            height: 941,
          },
        },
        {
          heading: "تنبيهات تصل إلى الأشخاص المناسبين",
          list: [
            "يذكر كل تنبيه ما لاحظه HCS، وفي أي بوكس، ومنذ متى، ويفتح على المقطع.",
            "يمكن للمدير والسايس الليلي والمالك أن يدخل كلٌّ منهم ليرى البوكسات الخاصة به.",
            "تقارير يومية لكل حصان: أوقات الشرب والأكل، والراحة، والحركة خارج البوكس، ومن زاره.",
          ],
        },
        {
          heading: "تشغيله في الإسطبل كله",
          list: [
            "**المعاينة.** نفحص كاميراتك وتخطيط البوكسات والاتصال، ونخبرك بالكاميرات التي يمكن إبقاؤها.",
            "**الكاميرات.** كاميرا لكل بوكس، عاليًا في زاوية، بالأشعة تحت الحمراء لليل.",
            "**الاتصال.** سرعة رفع كافية لكل الكاميرات، وجهاز UPS لانقطاعات الكهرباء القصيرة.",
            "**الحسابات.** ينشئ HCS حسابات لفريقك والملّاك، ويرى كلٌّ منهم خيوله فقط.",
            "**العاملون.** يُعلَم السيّاس بمكان الكاميرات وسببها، ويُتَّفق على من يرى التسجيلات ومدة حفظها.",
          ],
        },
        {
          heading: "العاملون والموافقة والتسجيلات",
          body: [
            "الكاميرات في مكان العمل تحتاج إلى قواعد واضحة. يسجّل HCS أن شخصًا كان في البوكس وكم بقي، لكنه لا يتعرّف على هويته. وتُحفظ التسجيلات عادةً 30 يومًا. أعلِم العاملين بالكاميرات، وحدّد من يرى التسجيلات، واتفق على مدة حفظها. اطّلع على [سياسة الخصوصية](/ar/privacy).",
          ],
        },
        {
          heading: "السعر",
          body: [
            "**25 دولارًا لكل كاميرا شهريًا**، أو **20 دولارًا لكل كاميرا شهريًا عند الدفع السنوي** (240 دولارًا لكل كاميرا سنويًا). ويُسعَّر التجهيز، والكاميرات من HCS عند الحاجة، لكل إسطبل على حدة. فلإسطبل من 20 بوكسًا بكاميرا لكل بوكس، يكون ذلك 500 دولار شهريًا، أو 400 دولار شهريًا عند الدفع السنوي، إضافة إلى التجهيز.",
          ],
        },
      ],
      faq: [
        { q: "هل يراقب HCS الإسطبل كله معًا؟", a: "نعم. تُراقَب كل كاميرا بوكس على حدة، وتظهر كل البوكسات على لوحة ليلية واحدة." },
        { q: "هل يناسب HCS مزارع الإنتاج؟", a: "نعم لمراقبة السلوك ليلًا: التمرّغ، وعدم الاستقرار، والحصان العالق، والراحة. أما تنبيهات الولادة تحديدًا فليست جزءًا من HCS اليوم." },
        { q: "هل يمكن أن تصل التنبيهات لعدة أشخاص؟", a: "نعم. ينشئ HCS حسابات لفريقك والملّاك، ويرى كل شخص البوكسات المسؤول عنها." },
        { q: "هل تتولّون التركيب؟", a: "نعمل معك على الكاميرات ومكانها والاتصال أثناء التجهيز. تواصل معنا لنخطط له لإسطبلك." },
      ],
      cta: { title: "خطّط HCS لإسطبلك", body: "أخبرنا بعدد البوكسات والكاميرات المركّبة، وسنريك عرضًا توضيحيًا مباشرًا ونسعّر لك التجهيز.", action: "اطلب عرضًا توضيحيًا" },
    },
  },
};
