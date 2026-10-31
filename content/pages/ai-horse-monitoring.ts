import type { LandingPage } from "./types";

/** The product page: what HCS Watch is, how it works, what it recognises, and its limits. */
export const aiHorseMonitoring: LandingPage = {
  slug: "ai-horse-monitoring",
  status: "published",
  updated: "2026-10-31",
  schema: "software",
  related: ["ai-monitoring-validation", "horse-colic-monitoring", "horse-stable-camera-monitoring", "horse-monitoring-for-stables", "product-status", "ai-horse-monitoring-comparison", "blog/ai-horse-monitoring"],
  text: {
    en: {
      short: "AI horse monitoring",
      metaTitle: "AI Horse Monitoring System: HCS Watch | Horse Care Solutions",
      description:
        "HCS Watch is an AI horse monitoring system: it reads your stable camera day and night, recognises your horse's behaviour, and alerts your phone with the clip.",
      h1: "AI horse monitoring that watches the stall camera for you",
      lede: [
        "**HCS Watch** is the AI horse monitoring system from Horse Care Solutions (HCS). It connects to the cameras in your stable, recognises what each horse is doing, day and night, and sends an alert to your phone with the video clip when a behaviour needs a look, such as repeated rolling or a horse that can't get up.",
        "Nothing is fitted to the horse. HCS works from the camera alone, in Arabic and English, for single owners and for stables with many stalls.",
      ],
      sections: [
        {
          heading: "What HCS Watch does",
          list: [
            "Watches each stall camera around the clock, including at night with an infrared camera.",
            "Recognises posture and behaviour: standing, lying down, rolling, turning to look at the flank, eating, drinking and moving about.",
            "Notices when a horse is cast (down and unable to get up), when it has left its stall, and when a person comes in.",
            "Sends an alert to the HCS Watch app (Android and iPhone) with the clip that shows what happened, in which stall and since when.",
            "Builds a daily report for every horse: when it drank and ate, how it rested and moved, and who visited.",
            "Shows every stall on one night board, so the person on duty sees at a glance which horse needs them.",
          ],
        },
        {
          heading: "How it works",
          body: ["HCS turns a camera feed into a few alerts that matter, in three steps:"],
          list: [
            "**See.** HCS reads the live video stream (RTSP) from your stall camera. Most IP cameras from Hikvision, Dahua and Reolink provide one.",
            "**Understand.** A computer vision model finds the horse, tracks the position of its body and names its behaviour frame by frame. The analysis runs on HCS's own servers; the stream is not sent to an outside AI service.",
            "**Alert.** When a concerning pattern keeps going, such as rolling again and again, HCS sends an alert with the clip. You watch the moment and decide what to do.",
          ],
          image: {
            src: "/assets/stall-dual-hcs-poster.jpg",
            alt: "An infrared stall camera frame with the HCS overlay: the horse is boxed as Horse ID 01, its legs and back are tracked as a skeleton, and the posture is labelled standing.",
            width: 1280,
            height: 714,
          },
        },
        {
          heading: "What HCS recognises",
          table: {
            head: ["Behaviour", "What HCS notes", "Why it matters"],
            rows: [
              ["Standing and lying down", "When and how long the horse rests", "A change from the horse's usual rest can be an early sign it is unwell or uncomfortable"],
              ["Rolling", "Each roll, and whether it repeats", "Repeated rolling is one of the behaviours linked to colic"],
              ["Watching the flank", "The horse turning its head to its side", "Also a behaviour often seen with abdominal pain"],
              ["Going down and getting up again", "Restless lying and rising", "Restlessness can mean discomfort"],
              ["Cast", "A horse down and unable to get up", "A cast horse can injure itself and needs help"],
              ["Eating and drinking", "Feeding and drinking times", "Less drinking or eating is worth knowing about, especially in hot weather"],
              ["Out of the stall", "The horse leaving its stall", "A loose horse can get hurt or lost"],
              ["Person in the stall", "That someone came in, and for how long (not who it was)", "A record of care visits and of anyone there at night"],
            ],
          },
          note: "HCS is a monitoring aid, not a veterinary diagnosis. It tells you when to go and check. If you are worried about your horse, call your vet.",
        },
        {
          heading: "Cameras and setup",
          body: [
            "HCS works with most IP cameras that provide an RTSP stream, including many cameras stables already have. A camera with infrared night vision, mounted high in a corner so it sees the whole floor, gives the best results. Consumer cloud cameras such as Ring, Arlo and Nest usually can't share their stream.",
            "See [stable camera monitoring](/en/horse-stable-camera-monitoring) for camera requirements, or our guide to [finding your camera's RTSP link](/en/blog/find-your-camera-rtsp-link).",
          ],
        },
        {
          heading: "HCS compared with CCTV and wearables",
          table: {
            head: ["", "Ordinary CCTV", "Wearable sensor", "HCS Watch"],
            rows: [
              ["Someone has to watch", "Yes, all night", "No", "No"],
              ["On the horse", "Nothing", "Halter, band or sensor", "Nothing"],
              ["Heart rate, breathing", "No", "Some devices", "No"],
              ["Behaviour (rolling, lying, cast)", "Only if you see it", "Some devices", "Yes, with the clip"],
              ["One screen for many stalls", "Grid of feeds", "Usually one device per horse", "Yes"],
            ],
          },
          after: ["For a fuller comparison of the products on the market, see [AI horse monitoring systems compared](/en/ai-horse-monitoring-comparison)."],
        },
        {
          heading: "What HCS can't do",
          list: [
            "It only sees what the camera sees. A badly placed or dark camera means missed behaviour.",
            "It does not measure heart rate, breathing or temperature.",
            "It can make mistakes, in both directions: an alert that turns out to be nothing, or a moment it misses.",
            "It does not diagnose colic or any illness, and it does not replace checks by people or your vet.",
            "It needs power and an internet connection at the stable.",
          ],
        },
        {
          heading: "See it working",
          body: [
            "The homepage shows [recorded model output on real stall footage](/en#demo): the same frames as you would watch them, and as HCS reads them, with each behaviour named as it happens. The footage comes from published research (Torcivia & McDonnell, 2021, CC BY 4.0) and is labelled as recorded results, not a live feed. For our own test results, including where HCS went wrong, see [how HCS is tested](/en/ai-monitoring-validation). To see HCS on your own cameras, ask us for a demo.",
          ],
        },
        {
          heading: "Price and plans",
          body: [
            "**HCS Watch** is available to order: behaviour alerts with clips, daily reports and the night board. **$25 per camera per month**, or **$20 per camera per month billed yearly** ($240 per camera per year). Setup, and cameras from HCS if you need them, are quoted per stable. Before you order, we show you HCS working in a live demo. Coming next are HCS Care, with a private timeline of care visits, and HCS Complete, which adds a girth band for heart rate, breathing and location. See [what is available today](/en/product-status).",
          ],
        },
      ],
      faq: [
        { q: "Is HCS an AI horse monitoring system?", a: "Yes. HCS (Horse Care Solutions) makes HCS Watch, an AI horse monitoring system that uses computer vision on stable camera video to recognise a horse's behaviour and alert the owner." },
        { q: "Does HCS need a wearable sensor on the horse?", a: "No. HCS works from the stall camera alone; nothing is fitted to the horse. A girth band that adds heart rate and breathing is coming next as an option." },
        { q: "Can HCS monitor horses overnight?", a: "Yes. Night is when it matters most. With an infrared camera, HCS keeps watching after the stable lights go off." },
        { q: "Does HCS detect colic?", a: "HCS recognises behaviours linked to colic, such as repeated rolling, pawing, going down and getting up again and watching the flank, and alerts you when they keep going. It does not diagnose colic; only a vet can. See [colic behaviour monitoring](/en/horse-colic-monitoring)." },
        { q: "Can HCS monitor several horses?", a: "Yes. Each stall camera is watched on its own, and all stalls appear on one night board in the app." },
        { q: "Where is HCS available?", a: "HCS is based in Cairo, Egypt. HCS Watch is available to order in Egypt, Saudi Arabia, the UAE and the rest of the Gulf, with remote setup for stables elsewhere." },
      ],
      cta: { title: "See HCS on your own cameras", body: "Tell us about your stable: how many stalls, and which cameras you have. We'll show you HCS working in a live demo and quote your setup.", action: "Request a demo" },
    },
    ar: {
      short: "مراقبة الخيول بالذكاء الاصطناعي",
      metaTitle: "نظام مراقبة الخيول بالذكاء الاصطناعي: HCS Watch",
      description:
        "HCS Watch نظام لمراقبة الخيول بالذكاء الاصطناعي: يقرأ كاميرا الإسطبل ليلًا ونهارًا، ويتعرّف على سلوك حصانك، وينبّه هاتفك ومعه المقطع.",
      h1: "مراقبة الخيول بالذكاء الاصطناعي تتابع كاميرا الإسطبل بدلًا منك",
      lede: [
        "**HCS Watch** هو نظام مراقبة الخيول بالذكاء الاصطناعي من Horse Care Solutions (HCS). يتصل بكاميرات إسطبلك، ويتعرّف على ما يفعله كل حصان ليلًا ونهارًا، ويرسل تنبيهًا إلى هاتفك ومعه مقطع الفيديو حين يستدعي سلوكٌ ما أن تتفقّده، مثل التمرّغ المتكرر أو حصان لا يستطيع النهوض.",
        "لا يُثبَّت شيء على الحصان. يعمل HCS من الكاميرا وحدها، بالعربية والإنجليزية، للمالك الفرد وللإسطبلات ذات البوكسات الكثيرة.",
      ],
      sections: [
        {
          heading: "ماذا يفعل HCS Watch",
          list: [
            "يراقب كاميرا كل بوكس على مدار الساعة، ومنها الليل بكاميرا تعمل بالأشعة تحت الحمراء.",
            "يتعرّف على الوضعية والسلوك: الوقوف، والاستلقاء، والتمرّغ، والالتفات نحو الخاصرة، والأكل، والشرب، والحركة.",
            "يلاحظ الحصان العالق الذي لا يستطيع النهوض، وخروج الحصان من البوكس، ودخول شخص إليه.",
            "يرسل تنبيهًا إلى تطبيق HCS Watch (أندرويد وآيفون) ومعه المقطع الذي يُظهر ما حدث، وفي أي بوكس، ومنذ متى.",
            "يُعدّ تقريرًا يوميًا لكل حصان: متى شرب وأكل، وكيف ارتاح وتحرّك، ومن زاره.",
            "يعرض كل البوكسات على لوحة ليلية واحدة، ليرى المناوب بنظرة واحدة أي حصان يحتاج إليه.",
          ],
        },
        {
          heading: "كيف يعمل",
          body: ["يحوّل HCS بث الكاميرا إلى تنبيهات قليلة مهمة، في ثلاث خطوات:"],
          list: [
            "**يرى.** يقرأ HCS بث الفيديو المباشر (RTSP) من كاميرا البوكس، ومعظم كاميرات IP من Hikvision وDahua وReolink توفّره.",
            "**يفهم.** يجد نموذج رؤية حاسوبية الحصانَ، ويتتبّع وضع جسمه، ويسمّي سلوكه لقطةً بلقطة. يجري التحليل على خوادم HCS نفسها، ولا يُرسَل البث إلى أي خدمة ذكاء اصطناعي خارجية.",
            "**ينبّه.** حين يستمر نمط مقلق، مثل التمرّغ مرة بعد مرة، يرسل HCS تنبيهًا ومعه المقطع، فتشاهد اللحظة وتقرّر ماذا تفعل.",
          ],
          image: {
            src: "/assets/stall-dual-hcs-poster.jpg",
            alt: "لقطة من كاميرا بوكس بالأشعة تحت الحمراء مع طبقة HCS: الحصان محاط بإطار باسم Horse ID 01، وأرجله وظهره متتبَّعة كهيكل، ووضعيته موسومة بالوقوف.",
            width: 1280,
            height: 714,
          },
        },
        {
          heading: "ما الذي يتعرّف عليه HCS",
          table: {
            head: ["السلوك", "ما يسجّله HCS", "لماذا يهم"],
            rows: [
              ["الوقوف والاستلقاء", "متى يرتاح الحصان وكم من الوقت", "تغيّر راحة الحصان عن عادته قد يكون علامة مبكرة على توعّك أو انزعاج"],
              ["التمرّغ", "كل مرة يتمرّغ، وهل يتكرر", "التمرّغ المتكرر من السلوكيات المرتبطة بالمغص"],
              ["الالتفات نحو الخاصرة", "التفات الحصان برأسه نحو جنبه", "سلوك يُرى كثيرًا مع ألم البطن"],
              ["الاستلقاء والنهوض مرارًا", "الرقود والنهوض بلا استقرار", "عدم الاستقرار قد يعني انزعاجًا"],
              ["الحصان العالق", "حصان مستلقٍ لا يستطيع النهوض", "الحصان العالق قد يؤذي نفسه ويحتاج إلى مساعدة"],
              ["الأكل والشرب", "أوقات الأكل والشرب", "قلّة الشرب أو الأكل أمر يستحق المعرفة، خاصة في الحرّ"],
              ["الخروج من البوكس", "خروج الحصان من بوكسه", "الحصان الطليق قد يتأذّى أو يضيع"],
              ["شخص في البوكس", "أن شخصًا دخل، وكم بقي (لا هويته)", "سجلّ لزيارات الرعاية ولمن كان هناك ليلًا"],
            ],
          },
          note: "HCS أداة مساعدة للمراقبة وليس تشخيصًا بيطريًا. يخبرك متى تذهب وتتفقّد. وإن كنت قلقًا على حصانك فاتصل بطبيبك البيطري.",
        },
        {
          heading: "الكاميرات والتركيب",
          body: [
            "يعمل HCS مع معظم كاميرات IP التي توفّر بث RTSP، ومنها كاميرات كثيرة موجودة بالفعل في الإسطبلات. أفضل النتائج تأتي من كاميرا برؤية ليلية بالأشعة تحت الحمراء، مثبّتة عاليًا في زاوية لترى الأرضية كلها. أما الكاميرات السحابية المنزلية مثل Ring وArlo وNest فلا تتيح بثّها عادةً.",
            "اطّلع على [مراقبة الإسطبل بالكاميرات](/ar/horse-stable-camera-monitoring) لمتطلبات الكاميرا، أو على دليلنا [للعثور على رابط RTSP لكاميرتك](/ar/blog/find-your-camera-rtsp-link).",
          ],
        },
        {
          heading: "HCS مقارنةً بكاميرات المراقبة العادية والأجهزة القابلة للارتداء",
          table: {
            head: ["", "كاميرات المراقبة العادية", "مستشعر يرتديه الحصان", "HCS Watch"],
            rows: [
              ["يحتاج إلى من يشاهد", "نعم، طوال الليل", "لا", "لا"],
              ["على الحصان", "لا شيء", "رسن أو حزام أو مستشعر", "لا شيء"],
              ["نبض القلب والتنفس", "لا", "بعض الأجهزة", "لا"],
              ["السلوك (التمرّغ، الاستلقاء، العلوق)", "فقط إن رأيته", "بعض الأجهزة", "نعم، مع المقطع"],
              ["شاشة واحدة لبوكسات كثيرة", "شبكة من البثوث", "غالبًا جهاز لكل حصان", "نعم"],
            ],
          },
          after: ["ولمقارنة أشمل بين المنتجات المتاحة في السوق، اطّلع على [مقارنة أنظمة مراقبة الخيول بالذكاء الاصطناعي](/ar/ai-horse-monitoring-comparison)."],
        },
        {
          heading: "ما لا يستطيعه HCS",
          list: [
            "لا يرى إلا ما تراه الكاميرا. الكاميرا السيئة التركيب أو المظلمة تعني سلوكًا فائتًا.",
            "لا يقيس نبض القلب أو التنفس أو الحرارة.",
            "قد يخطئ في الاتجاهين: تنبيه يتبيّن أنه لا شيء، أو لحظة تفوته.",
            "لا يشخّص المغص أو أي مرض، ولا يغني عن تفقّد الناس أو الطبيب البيطري.",
            "يحتاج إلى كهرباء واتصال إنترنت في الإسطبل.",
          ],
        },
        {
          heading: "شاهده يعمل",
          body: [
            "تعرض الصفحة الرئيسية [مخرجات النموذج المسجّلة على لقطات حقيقية من البوكس](/ar#demo): اللقطات نفسها كما تشاهدها أنت، وكما يقرؤها HCS، مع تسمية كل سلوك لحظة حدوثه. اللقطات من بحث منشور (Torcivia & McDonnell، 2021، رخصة CC BY 4.0) وموسومة بأنها نتائج مسجّلة لا بث مباشر. ولنتائج اختباراتنا، ومنها مواضع خطأ HCS، اطّلع على [كيف يُختبَر HCS](/ar/ai-monitoring-validation). ولترى HCS على كاميراتك أنت، اطلب عرضًا.",
          ],
        },
        {
          heading: "الخطط والسعر",
          body: [
            "**HCS Watch** متاح للطلب: تنبيهات السلوك مع المقاطع، والتقارير اليومية، واللوحة الليلية. **25 دولارًا لكل كاميرا شهريًا**، أو **20 دولارًا لكل كاميرا شهريًا عند الدفع السنوي** (240 دولارًا لكل كاميرا سنويًا). ويُسعَّر التجهيز، والكاميرات من HCS عند الحاجة، لكل إسطبل على حدة. وقبل الطلب نريك HCS وهو يعمل في عرض توضيحي مباشر. والقادم: HCS Care بخط زمني خاص لزيارات الرعاية، وHCS Complete الذي يضيف حزامًا لنبض القلب والتنفس والموقع. اطّلع على [ما المتاح اليوم](/ar/product-status).",
          ],
        },
      ],
      faq: [
        { q: "هل HCS نظام لمراقبة الخيول بالذكاء الاصطناعي؟", a: "نعم. تصنع HCS (Horse Care Solutions) نظام HCS Watch، وهو نظام لمراقبة الخيول بالذكاء الاصطناعي يستخدم الرؤية الحاسوبية على فيديو كاميرا الإسطبل ليتعرّف على سلوك الحصان وينبّه المالك." },
        { q: "هل يحتاج HCS إلى مستشعر يرتديه الحصان؟", a: "لا. يعمل HCS من كاميرا البوكس وحدها، ولا يُثبَّت شيء على الحصان. والحزام الذي يضيف نبض القلب والتنفس قادم كخيار إضافي." },
        { q: "هل يراقب HCS الخيول ليلًا؟", a: "نعم، فالليل هو أهم وقت. مع كاميرا بالأشعة تحت الحمراء يواصل HCS المراقبة بعد إطفاء أنوار الإسطبل." },
        { q: "هل يكتشف HCS المغص؟", a: "يتعرّف HCS على سلوكيات مرتبطة بالمغص، مثل التمرّغ المتكرر والحفر بالحافر والاستلقاء والنهوض مرارًا والالتفات نحو الخاصرة، وينبّهك حين تستمر. لكنه لا يشخّص المغص؛ هذا عمل الطبيب البيطري وحده. اطّلع على [مراقبة سلوك المغص](/ar/horse-colic-monitoring)." },
        { q: "هل يراقب HCS عدة خيول؟", a: "نعم. تُراقَب كل كاميرا بوكس على حدة، وتظهر كل البوكسات على لوحة ليلية واحدة في التطبيق." },
        { q: "أين يتوفّر HCS؟", a: "مقر HCS في القاهرة، مصر. وHCS Watch متاح للطلب في مصر والسعودية والإمارات وبقية الخليج، مع تجهيز عن بُعد للإسطبلات في أماكن أخرى." },
      ],
      cta: { title: "شاهد HCS على كاميراتك", body: "حدّثنا عن إسطبلك: كم بوكسًا لديك، وما الكاميرات الموجودة. سنريك HCS وهو يعمل في عرض توضيحي مباشر ونسعّر لك التجهيز.", action: "اطلب عرضًا توضيحيًا" },
    },
  },
};
