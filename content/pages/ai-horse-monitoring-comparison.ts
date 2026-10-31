import type { LandingPage } from "./types";

/**
 * A fair comparison of horse monitoring products. Competitor details are what each vendor
 * publishes (checked October 2026), labelled as such; anything not found says so. Re-check the
 * sources before each update: products, prices and availability change.
 */
export const aiHorseMonitoringComparison: LandingPage = {
  slug: "ai-horse-monitoring-comparison",
  status: "published",
  updated: "2026-10-31",
  related: ["ai-horse-monitoring", "horse-colic-monitoring", "product-status", "blog/colic-alarms-and-horse-monitors-compared", "blog/horse-monitoring-egypt-middle-east"],
  text: {
    en: {
      short: "AI horse monitoring compared",
      metaTitle: "AI Horse Monitoring Systems Compared (2026) | HCS",
      description:
        "ACARiS, Horcery, NOVOSTABLE, Stable1, Atlas Alert, NIGHTWATCH, HoofStep, Sleip, Equimetre and HCS compared: camera or wearable, main use, existing cameras, pricing and region.",
      h1: "AI horse monitoring systems compared",
      lede: [
        "Horse monitoring products do very different jobs: some watch the stall through a camera, some are worn by the horse, and some analyse movement for lameness or training. This page compares the main ones on what they use, what they are for, and how you buy them, so you can shortlist the right kind first.",
        "We make one of these products, HCS. We have tried to describe every product, ours included, by what its maker publishes. Details about other products are **the vendor's own claims**, checked in October 2026; none of these products, ours included, has published independent accuracy results that we could find.",
      ],
      sections: [
        {
          heading: "Stall camera systems (nothing on the horse)",
          table: {
            caption: "As published by each vendor, checked October 2026",
            head: ["Product", "Hardware", "Main use (vendor claims)", "Existing cameras?", "Published pricing"],
            rows: [
              ["**ACARiS Horse Protector** (Germany)", "ACARiS camera, infrared light and app", "Colic and health monitoring, foaling (birth) alerts; alarm by phone call and push", "Own system", "Yes, hardware packages and a monthly option"],
              ["**Horcery Stall Monitor** (USA)", "Horcery camera with on-device AI; option for existing CCTV in barns", "Behaviour, unusual activity, water and feed intake, alerts to the care team", "Yes, for barns", "Yes, unit price plus subscription"],
              ["**NOVOSTABLE** (Novo Senso, France)", "SmartBox connecting existing cameras", "Unusual behaviour per horse profile, colic, foaling, cast", "Yes (Hikvision, Dahua, Reolink, INSTAR listed)", "Subscription; sold through partners"],
              ["**Stable1**", "App with cameras", "Pose recognition, horse leaving the stall, temperature alerts", "Not clearly stated", "App free; hardware price not found"],
              ["**Atlas Alert AI**", "Atlas Alert cameras, iPhone app", "Posture, eating, drinking, restlessness patterns linked to colic risk", "No, own cameras", "Monthly subscription per camera; amount not found"],
              ["**HCS Watch** (Cairo, Egypt)", "Your IP cameras (RTSP); app for Android and iPhone", "Rolling, lying and rising, flank-watching, cast, out of stall, eating, drinking; daily reports; night board", "Yes (most Hikvision, Dahua, Reolink)", "Yes: $25 per camera per month ($20 billed yearly), plus setup"],
            ],
          },
        },
        {
          heading: "Wearables and movement analysis",
          table: {
            caption: "As published by each vendor, checked October 2026",
            head: ["Product", "What the horse wears", "Main use (vendor claims)", "Continuous stall monitoring?", "Published pricing"],
            rows: [
              ["**NIGHTWATCH Smart Halter** (Protequus, USA)", "A halter with sensors", "Heart rate, breathing and activity; alerts on signs of distress", "Yes", "Yes, halter plus monitoring plan (has changed over time)"],
              ["**HoofStep** (Sweden)", "A sensor in a halter", "Head movement analysed for lameness, colic and stress", "Yes", "Not found; current availability unclear"],
              ["**Sleip** (Sweden)", "Nothing; smartphone video", "Lameness and gait analysis, mainly for vets and professionals", "No, on demand", "Not published in sources we found"],
              ["**Arioneo Equimetre** (France)", "A girth sensor during exercise", "Training and racing: heart rate, breathing, speed, recovery", "No, during work", "Not found"],
            ],
          },
          after: ["Sleip and Equimetre are excellent at what they do, but they answer a different question (how a horse moves or performs) from stall monitoring (what happens at night)."],
        },
        {
          heading: "How to choose",
          list: [
            "**What do you need to know?** Night behaviour such as rolling and being cast: a stall camera system. Heart rate and breathing: a wearable. Lameness or fitness: gait or training tools.",
            "**Will your horse wear something?** Many yards don't leave halters on stabled horses. Camera systems need nothing on the horse.",
            "**What cameras do you have?** If your stable already has IP cameras, systems that read them (Horcery for barns, NOVOSTABLE, HCS) avoid buying new hardware.",
            "**How many horses?** Per-horse devices get expensive across many stalls; check how each system handles a whole barn.",
            "**Who gets the alert, and in which language?** Alerts must reach the person on duty, and they must understand them.",
            "**Does it sell and support in your country?** Check delivery, installation, support hours and currency.",
            "**What evidence does the vendor share?** Ask how accuracy and false alarms were measured, on how many horses, in which conditions.",
          ],
        },
        {
          heading: "Where HCS fits",
          body: [
            "HCS is a stall camera system. It suits stables that already have IP cameras, or are ready to install them, and want behaviour alerts with clips, daily reports and one board for many stalls, with support in Arabic and English in Egypt and the Middle East. It does not measure vital signs and has no foaling-specific alerts; if those are your priority, a wearable or a foaling system may suit you better. See [what HCS offers today](/en/product-status).",
          ],
        },
      ],
      faq: [
        { q: "What is the best AI horse monitoring system?", a: "It depends on what you need to know. For night behaviour such as rolling and being cast, choose a stall camera system; for heart rate and breathing, a wearable; for lameness, a gait analysis tool. Compare on hardware, coverage of a whole barn, alerts, support in your region and the evidence each vendor shares." },
        { q: "Camera or wearable for colic monitoring?", a: "Cameras see behaviour linked to colic, such as rolling and pawing, with nothing on the horse. Wearables can measure heart rate and breathing but must be worn and charged. Some owners use both." },
        { q: "Which systems work with existing stable cameras?", a: "According to their makers, NOVOSTABLE and Horcery (for barns) can use existing cameras, and HCS works with most IP cameras that provide an RTSP stream." },
      ],
      sources: [
        { label: "ACARiS, Horse Protector (vendor site)", url: "https://eu.acaris.net/en/health-monitoring/" },
        { label: "ACARiS, foal monitoring (vendor site)", url: "https://eu.acaris.net/en/foal-monitoring" },
        { label: "Horcery, Stall Monitor (vendor site)", url: "https://www.horcery.com/products/stall-monitor" },
        { label: "Horcery, for barns and facilities (vendor site)", url: "https://www.horcery.com/pages/for-barns-facilities" },
        { label: "Videor, NOVOSTABLE 24/7 stable monitoring (distributor)", url: "https://www.videor.com/en/horse-welfare-monitoring" },
        { label: "NOVOSTABLE, App Store listing", url: "https://apps.apple.com/app/id1558682973" },
        { label: "Stable 1, App Store listing", url: "https://apps.apple.com/py/app/stable-1/id6504496504" },
        { label: "Atlas Alert AI, App Store listing", url: "https://apps.apple.com/app/id6758597359" },
        { label: "US Equestrian, NIGHTWATCH Smart Halter", url: "https://www.usef.org/media/newsletter/equestrian-weekly/nightwatch-smart-halter-because-you-cant" },
        { label: "New Atlas, HoofStep horse monitoring", url: "https://newatlas.com/hoofstep-horse-monitoring/58698" },
        { label: "Boehringer Ingelheim and Sleip collaboration (The Horse)", url: "https://thehorse.com/?p=125242" },
        { label: "Equimetre, App Store listing", url: "https://apps.apple.com/app/id1261881562" },
      ],
      cta: { title: "See whether HCS fits your stable", body: "Tell us what you need to watch for, and which cameras you have. We'll tell you honestly whether HCS is the right kind of system.", action: "Talk to our team" },
    },
    ar: {
      short: "مقارنة أنظمة مراقبة الخيول",
      metaTitle: "مقارنة أنظمة مراقبة الخيول بالذكاء الاصطناعي (2026)",
      description:
        "مقارنة بين ACARiS وHorcery وNOVOSTABLE وStable1 وAtlas Alert وNIGHTWATCH وHoofStep وSleip وEquimetre وHCS: كاميرا أم جهاز يرتديه الحصان، والاستخدام، والكاميرات الموجودة، والأسعار، والمنطقة.",
      h1: "مقارنة أنظمة مراقبة الخيول بالذكاء الاصطناعي",
      lede: [
        "منتجات مراقبة الخيول تؤدي مهامًّا مختلفة جدًا: بعضها يراقب البوكس عبر كاميرا، وبعضها يرتديه الحصان، وبعضها يحلّل الحركة للعرج أو التدريب. تقارن هذه الصفحة أهمها في ما تستخدمه، والغرض منها، وطريقة شرائها، لتختار النوع المناسب أولًا.",
        "نحن نصنع أحد هذه المنتجات، HCS. حاولنا أن نصف كل منتج، ومنه منتجنا، بما ينشره صانعه. تفاصيل المنتجات الأخرى هي **ادعاءات الشركات نفسها**، وراجعناها في أكتوبر 2026، ولم نجد لأي منها، ومنها منتجنا، نتائج دقة مستقلة منشورة.",
      ],
      sections: [
        {
          heading: "أنظمة كاميرات البوكس (لا شيء على الحصان)",
          table: {
            caption: "كما تنشرها كل شركة، مراجَعة في أكتوبر 2026",
            head: ["المنتج", "الأجهزة", "الاستخدام الرئيسي (ادعاءات الشركة)", "الكاميرات الموجودة؟", "أسعار منشورة"],
            rows: [
              ["**ACARiS Horse Protector** (ألمانيا)", "كاميرا ACARiS وإضاءة تحت حمراء وتطبيق", "مراقبة المغص والصحة، وتنبيهات الولادة، وإنذار باتصال هاتفي وإشعار", "نظام خاص", "نعم، باقات أجهزة وخيار شهري"],
              ["**Horcery Stall Monitor** (أمريكا)", "كاميرا Horcery بذكاء اصطناعي داخلي، وخيار لكاميرات المراقبة الموجودة في الإسطبلات", "السلوك، والنشاط غير المعتاد، والماء والعلف، وتنبيهات لفريق الرعاية", "نعم، للإسطبلات", "نعم، سعر الجهاز واشتراك"],
              ["**NOVOSTABLE** (Novo Senso، فرنسا)", "جهاز SmartBox يربط الكاميرات الموجودة", "السلوك غير المعتاد حسب ملف كل حصان، والمغص، والولادة، والحصان العالق", "نعم (مذكور Hikvision وDahua وReolink وINSTAR)", "اشتراك، ويُباع عبر شركاء"],
              ["**Stable1**", "تطبيق مع كاميرات", "التعرّف على الوضعية، وخروج الحصان من البوكس، وتنبيهات الحرارة", "غير مذكور بوضوح", "التطبيق مجاني، وسعر الأجهزة غير منشور"],
              ["**Atlas Alert AI**", "كاميرات Atlas Alert وتطبيق آيفون", "الوضعية، والأكل، والشرب، وأنماط القلق المرتبطة بخطر المغص", "لا، كاميرات خاصة", "اشتراك شهري لكل كاميرا، والمبلغ غير منشور"],
              ["**HCS Watch** (القاهرة، مصر)", "كاميرات IP لديك (RTSP)، وتطبيق لأندرويد وآيفون", "التمرّغ، والاستلقاء والنهوض، والالتفات نحو الخاصرة، والحصان العالق، والخروج من البوكس، والأكل والشرب، وتقارير يومية، ولوحة ليلية", "نعم (معظم Hikvision وDahua وReolink)", "نعم: 25 دولارًا لكل كاميرا شهريًا (20 عند الدفع السنوي)، إضافة إلى التجهيز"],
            ],
          },
        },
        {
          heading: "الأجهزة القابلة للارتداء وتحليل الحركة",
          table: {
            caption: "كما تنشرها كل شركة، مراجَعة في أكتوبر 2026",
            head: ["المنتج", "ما يرتديه الحصان", "الاستخدام الرئيسي (ادعاءات الشركة)", "مراقبة مستمرة للبوكس؟", "أسعار منشورة"],
            rows: [
              ["**NIGHTWATCH Smart Halter** (Protequus، أمريكا)", "رسن بمستشعرات", "نبض القلب والتنفس والنشاط، وتنبيهات عند علامات الضيق", "نعم", "نعم، الرسن وخطة مراقبة (تغيّرت مع الوقت)"],
              ["**HoofStep** (السويد)", "مستشعر في رسن", "تحليل حركة الرأس للعرج والمغص والتوتر", "نعم", "غير منشور، والتوفّر الحالي غير واضح"],
              ["**Sleip** (السويد)", "لا شيء؛ فيديو بالهاتف", "تحليل العرج والمشية، أساسًا للأطباء البيطريين والمحترفين", "لا، عند الطلب", "غير منشور في المصادر التي وجدناها"],
              ["**Arioneo Equimetre** (فرنسا)", "مستشعر في الحزام أثناء التمرين", "التدريب والسباق: نبض القلب والتنفس والسرعة والتعافي", "لا، أثناء العمل", "غير منشور"],
            ],
          },
          after: ["Sleip وEquimetre ممتازان فيما يفعلانه، لكنهما يجيبان عن سؤال مختلف (كيف يتحرك الحصان أو يؤدي) عن سؤال مراقبة البوكس (ماذا يحدث ليلًا)."],
        },
        {
          heading: "كيف تختار",
          list: [
            "**ماذا تحتاج أن تعرف؟** سلوك الليل مثل التمرّغ والعلوق: نظام كاميرات للبوكس. نبض القلب والتنفس: جهاز يرتديه الحصان. العرج أو اللياقة: أدوات المشية أو التدريب.",
            "**هل سيرتدي حصانك شيئًا؟** كثير من الإسطبلات لا تترك الرسن على الخيل في البوكس، وأنظمة الكاميرات لا تحتاج شيئًا على الحصان.",
            "**ما الكاميرات الموجودة لديك؟** إن كان في إسطبلك كاميرات IP، فالأنظمة التي تقرؤها (Horcery للإسطبلات وNOVOSTABLE وHCS) تغنيك عن شراء أجهزة جديدة.",
            "**كم حصانًا لديك؟** الأجهزة الخاصة بكل حصان تصبح مكلفة عبر بوكسات كثيرة؛ تحقّق من طريقة تعامل كل نظام مع إسطبل كامل.",
            "**من يتلقى التنبيه، وبأي لغة؟** يجب أن تصل التنبيهات إلى المناوب، وأن يفهمها.",
            "**هل يُباع ويُدعَم في بلدك؟** تحقّق من التوصيل والتركيب وساعات الدعم والعملة.",
            "**ما الأدلة التي تشاركها الشركة؟** اسأل كيف قيست الدقة والإنذارات الكاذبة، وعلى كم حصانًا، وفي أي ظروف.",
          ],
        },
        {
          heading: "أين يقع HCS",
          body: [
            "HCS نظام كاميرات للبوكس. يناسب الإسطبلات التي لديها كاميرات IP أو مستعدة لتركيبها، وتريد تنبيهات السلوك مع المقاطع وتقارير يومية ولوحة واحدة لبوكسات كثيرة، مع دعم بالعربية والإنجليزية في مصر والشرق الأوسط. لا يقيس العلامات الحيوية ولا يقدّم تنبيهات خاصة بالولادة؛ فإن كانت هذه أولويتك فقد يناسبك جهاز يرتديه الحصان أو نظام للولادة أكثر. اطّلع على [ما يقدّمه HCS اليوم](/ar/product-status).",
          ],
        },
      ],
      faq: [
        { q: "ما أفضل نظام لمراقبة الخيول بالذكاء الاصطناعي؟", a: "يعتمد على ما تحتاج أن تعرفه. لسلوك الليل مثل التمرّغ والعلوق اختر نظام كاميرات للبوكس، ولنبض القلب والتنفس جهازًا يرتديه الحصان، وللعرج أداة لتحليل المشية. قارن الأجهزة، وتغطية الإسطبل كله، والتنبيهات، والدعم في منطقتك، والأدلة التي تشاركها كل شركة." },
        { q: "كاميرا أم جهاز يرتديه الحصان لمراقبة المغص؟", a: "الكاميرات ترى السلوك المرتبط بالمغص، مثل التمرّغ والحفر بالحافر، دون شيء على الحصان. والأجهزة القابلة للارتداء تقيس النبض والتنفس لكنها تحتاج إلى أن تُرتدى وتُشحن. وبعض الملّاك يستخدمون الاثنين." },
        { q: "ما الأنظمة التي تعمل مع كاميرات الإسطبل الموجودة؟", a: "بحسب صانعيها، يستطيع NOVOSTABLE وHorcery (للإسطبلات) استخدام الكاميرات الموجودة، ويعمل HCS مع معظم كاميرات IP التي توفّر بث RTSP." },
      ],
      sources: [
        { label: "ACARiS، Horse Protector (موقع الشركة)", url: "https://eu.acaris.net/en/health-monitoring/" },
        { label: "ACARiS، مراقبة الولادة (موقع الشركة)", url: "https://eu.acaris.net/en/foal-monitoring" },
        { label: "Horcery، Stall Monitor (موقع الشركة)", url: "https://www.horcery.com/products/stall-monitor" },
        { label: "Horcery، للإسطبلات والمنشآت (موقع الشركة)", url: "https://www.horcery.com/pages/for-barns-facilities" },
        { label: "Videor، مراقبة الإسطبل NOVOSTABLE (موزّع)", url: "https://www.videor.com/en/horse-welfare-monitoring" },
        { label: "NOVOSTABLE، صفحة App Store", url: "https://apps.apple.com/app/id1558682973" },
        { label: "Stable 1، صفحة App Store", url: "https://apps.apple.com/py/app/stable-1/id6504496504" },
        { label: "Atlas Alert AI، صفحة App Store", url: "https://apps.apple.com/app/id6758597359" },
        { label: "US Equestrian، NIGHTWATCH Smart Halter", url: "https://www.usef.org/media/newsletter/equestrian-weekly/nightwatch-smart-halter-because-you-cant" },
        { label: "New Atlas، مراقبة الخيول HoofStep", url: "https://newatlas.com/hoofstep-horse-monitoring/58698" },
        { label: "تعاون Boehringer Ingelheim وSleip (The Horse)", url: "https://thehorse.com/?p=125242" },
        { label: "Equimetre، صفحة App Store", url: "https://apps.apple.com/app/id1261881562" },
      ],
      cta: { title: "اعرف هل يناسب HCS إسطبلك", body: "أخبرنا بما تحتاج أن تراقبه وما الكاميرات لديك، وسنخبرك بصراحة هل HCS هو النوع المناسب.", action: "تحدّث مع فريقنا" },
    },
  },
};
