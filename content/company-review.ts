import type { Lang } from "./copy";

export const businessEmail = "HCS@horsecaresolutions.com";

export const companyReview = {
  en: {
    navigation: [{ label: "What HCS sees", href: "#dual-view" }, { label: "Product", href: "#features" }, { label: "AI horse monitoring", href: "/en/ai-horse-monitoring" }, { label: "Systems compared", href: "/en/ai-horse-monitoring-comparison" }, { label: "See it work", href: "#demo" }, { label: "Capabilities", href: "#activity" }, { label: "App", href: "#app" }, { label: "Hardware", href: "#hardware" }, { label: "Plans", href: "#plans" }, { label: "FAQ", href: "#faq" }, { label: "Blog", href: "/en/blog" }, { label: "Contact", href: "#contact" }],
    heroAction: "Request a demo",
    readiness: {
      title: "A clear view of where we are.",
      intro: "The recordings demonstrate our camera-based approach; the app and hardware show the HCS experience.",
      rows: [
        { title: "Recorded behaviour recognition", status: "Demonstrated here", body: "Review horse detection, pose tracking and posture labels on selected recordings. These are recorded results, rather than a live connection to your stable." },
        { title: "Monitoring and alert experience", status: "Product preview", body: "The app screens illustrate how a warning, its supporting clip and a horse’s activity history come together. Live alert delivery is not demonstrated on this page." },
        { title: "Connected care and wearable", status: "Planned", body: "Care visits, location, heart rate and breathing extend the vision. The wearable and hardware shown are concepts; final specifications and availability are not announced." },
      ],
    },
    evidence: {
      title: "Evidence first. Then the next test.",
      intro: "The recordings let you inspect what the model sees. A working-stable evaluation is the next step toward understanding how useful those observations are overnight.",
      shownTitle: "What you can inspect today",
      shown: ["The same stall recording, with and without a processed overlay.", "Selected behaviour recordings with playback-linked model labels.", "The model’s uncertain state when a posture does not clear its threshold."],
      nextTitle: "What an evaluation should establish",
      next: ["Agreement with independently reviewed behaviour annotations, across ordinary and concerning activity.", "False alerts and missed events across full nights, different horses and camera conditions.", "Time from an event to an alert, clip availability and delivery during connection interruptions."],
      note: "Selected clips are not a field-validation study. We do not publish an accuracy percentage, clinical outcome claim or guaranteed warning time here.",
      footage: "About the recordings",
      footageBody: "The stall comparison is processed footage, with tracking smoothed for presentation. Behaviour clips are excerpts from the Equine Discomfort Ethogram; labels are replayed from recorded model results. Footage sources are credited alongside the demonstration.",
    },
    setup: {
      title: "Start with the stable you have.",
      intro: "Before proposing a deployment, we need to understand your stalls, cameras and overnight routine. Compatibility and installation are assessed with you.",
      steps: [
        { title: "Review the camera view", body: "Check coverage of the full horse, night visibility, obstructions and access to the camera feed. Existing-camera compatibility needs confirmation; the HCS camera shown is a concept." },
        { title: "Agree the operating setup", body: "Establish power, connectivity, processing location, footage retention and who may access recordings. These form part of the deployment scope." },
        { title: "Test the response together", body: "Identify who receives a warning, who checks the horse and what happens if the camera or connection stops. Agree evaluation criteria before relying on the system." },
      ],
      note: "Camera-based monitoring is the starting point. The planned wearable is a separate development path, rather than a requirement for the demonstrations shown here.",
    },
    team: {
      title: "The people behind the night watch.",
      intro: "We built Horse Care Solutions around one question: how can an owner know when their horse needs attention, even when they cannot be there?",
      people: [{ name: "Abdelrahman Mamdouh", role: "Co-founder" }, { name: "Ahmed El-Agamy", role: "Co-founder" }],
      body: "We welcome conversations with horse owners, stable operators, investors and teams who can help develop and evaluate HCS in practice.",
      action: "Meet the team",
    },
    partnership: {
      title: "A place for your ambition, too.",
      intro: "Whether you want HCS in your stable, want to invest in its future, or want to help build it, start with a conversation about the evidence and the next milestone.",
      routes: [
        { title: "For your stable", body: "Discuss a proposed pilot or future deployment: the horses and stalls involved, your camera setup, the monitoring need and what success would look like.", action: "Discuss a deployment", subject: "HCS — deployment enquiry" },
        { title: "For investors", body: "Meet the founders to discuss the product, current development stage, commercial direction and the milestones you would like to evaluate.", action: "Discuss investment", subject: "HCS — investment enquiry" },
        { title: "For development partners", body: "Explore a collaboration in computer vision, equine expertise, hardware or product development, with an agreed scope and responsibilities.", action: "Explore a collaboration", subject: "HCS — development partnership" },
      ],
      guide: "Download the discussion guide",
      guideNote: "A short overview of the product, current evidence and questions for a first meeting.",
      note: "Availability, scope, pricing and any pilot terms are agreed directly. The page is an introduction to HCS, rather than an offer of a finished monitoring service.",
    },
    faq: {
      title: "Before you put it in your stable.",
      items: [
        { question: "Can we buy and deploy HCS today?", answer: "Yes. Contact the team to discuss your stable and get an offer. Deployment availability, pricing and support terms need to be agreed directly." },
        { question: "Does HCS diagnose colic?", answer: "HCS is intended to help people notice behaviour that warrants checking a horse. The demonstration does not establish a diagnosis. Veterinary decisions remain with the responsible people and their veterinarian." },
        { question: "Will it work with our cameras?", answer: "Compatibility has to be assessed against your feed access, view of the horse, night image quality and site connectivity. The camera concept on this page is not a published compatibility specification." },
        { question: "How are false alerts and missed events assessed?", answer: "They should be measured against independently reviewed footage, including ordinary rest and movement as well as concerning behaviour. The selected demonstration clips do not establish a whole-night false-alert or missed-event rate." },
        { question: "What happens if power or internet is lost?", answer: "Connection-loss behaviour, local processing, recovery and any escalation route need to be verified for the agreed setup. This page does not demonstrate offline monitoring or guaranteed delivery. Existing care routines should remain in place during evaluation." },
        { question: "Who can see our recordings?", answer: "Access, processing location, retention and deletion arrangements must be agreed before recording or deployment. Recording staff visits also requires appropriate notice and permissions. No footage is uploaded by viewing this landing page." },
        { question: "Can it monitor several horses or stalls?", answer: "A proposed deployment should identify each stall, the camera views and how horses are identified. Multi-stall performance and alert routing need evaluation; the illustrated app is not evidence of a tested capacity limit." },
        { question: "Do we need the wearable?", answer: "The demonstrations shown use camera footage. Heart rate, breathing and location from a wearable are planned capabilities, with specifications and availability still to be established." },
      ],
    },
    contact: { title: "Let’s talk about what comes next.", body: "Tell us about your stable, your investment interest or the expertise you would bring to a collaboration. We’ll start with the right conversation.", action: "Write to the HCS team", subject: "HCS — let’s talk", footer: "Horse Care Solutions · Egypt", disclosure: "Monitoring support. Not veterinary diagnosis.", back: "Back to top" },
    demo: { recorded: "Recorded model output", timeline: "Inspect the recorded sequence", jump: "Jump to", note: "Labels follow recorded model results as you play or seek. This is not live inference or a delivered alert.", source: "Model output is not a diagnosis or a vet-reviewed assessment." },
  },
  ar: {
    navigation: [{ label: "ما يراه HCS", href: "#dual-view" }, { label: "المنتج", href: "#features" }, { label: "مراقبة الخيول بالذكاء الاصطناعي", href: "/ar/ai-horse-monitoring" }, { label: "مقارنة الأنظمة", href: "/ar/ai-horse-monitoring-comparison" }, { label: "شاهد التجربة", href: "#demo" }, { label: "القدرات", href: "#activity" }, { label: "التطبيق", href: "#app" }, { label: "الأجهزة", href: "#hardware" }, { label: "الخطط", href: "#plans" }, { label: "الأسئلة الشائعة", href: "#faq" }, { label: "المدونة", href: "/ar/blog" }, { label: "تواصل معنا", href: "#contact" }],
    heroAction: "اطلب عرضًا توضيحيًا",
    readiness: {
      title: "صورة واضحة لما وصلنا إليه.",
      intro: "توضح التسجيلات نهجنا في المراقبة بالكاميرا، ويعرض التطبيق والأجهزة التجربة التي نعمل على بنائها.",
      rows: [
        { title: "التعرّف على السلوك في التسجيلات", status: "معروض هنا", body: "راجع اكتشاف الحصان وتتبع وضعيته وتسميات سلوكه في تسجيلات مختارة. هذه نتائج مسجلة، وليست اتصالًا مباشرًا بإسطبلك." },
        { title: "تجربة المراقبة والتنبيه", status: "تصوّر للمنتج", body: "توضح شاشات التطبيق كيف يجتمع التنبيه والمقطع المرتبط به وسجل نشاط الحصان. لا تعرض هذه الصفحة اختبارًا لوصول تنبيه فعلي." },
        { title: "الرعاية المتصلة والجهاز القابل للارتداء", status: "مخطط له", body: "توسّع زيارات الرعاية والموقع والنبض والتنفس رؤيتنا. الأجهزة المعروضة تصاميم مبدئية، ولم تُعلن المواصفات النهائية أو مواعيد التوفر." },
      ],
    },
    evidence: {
      title: "الدليل أولًا. ثم الاختبار التالي.",
      intro: "تتيح لك التسجيلات فحص ما يراه النموذج. والتقييم داخل إسطبل عامل هو الخطوة التالية لفهم فائدة هذه الملاحظات على مدار الليل.",
      shownTitle: "ما يمكنك فحصه اليوم",
      shown: ["التسجيل نفسه من الإسطبل، مع طبقة المعالجة وبدونها.", "تسجيلات مختارة للسلوك مع تسميات تتبع وقت التشغيل.", "حالة عدم اليقين حين لا تتجاوز الوضعية عتبة النموذج."],
      nextTitle: "ما ينبغي أن يثبته التقييم",
      next: ["التوافق مع توصيف مستقل للسلوك، في النشاط العادي والسلوك المقلق.", "التنبيهات الخاطئة والأحداث الفائتة خلال ليالٍ كاملة ومع خيول وظروف تصوير مختلفة.", "الوقت بين الحدث والتنبيه، وتوفر المقطع ووصوله عند انقطاع الاتصال."],
      note: "المقاطع المختارة ليست دراسة تحقق ميداني. لا ننشر هنا نسبة دقة أو ادعاء بنتيجة طبية أو زمن إنذار مضمون.",
      footage: "عن التسجيلات",
      footageBody: "المقارنة من الإسطبل لقطات معالجة، مع تنعيم التتبع للعرض. مقاطع السلوك مقتطفات من دراسة توصيف انزعاج الخيل؛ وتُعرض التسميات من نتائج مسجلة للنموذج. تظهر مصادر اللقطات بجوار التجربة.",
    },
    setup: {
      title: "نبدأ من إسطبلك كما هو.",
      intro: "قبل اقتراح التشغيل، نحتاج إلى فهم البوكسات والكاميرات وروتين الرعاية الليلي. نقيّم التوافق والتركيب معك.",
      steps: [
        { title: "نراجع زاوية الكاميرا", body: "نتحقق من ظهور الحصان كاملًا والرؤية الليلية والعوائق وإمكانية الوصول إلى البث. يحتاج توافق الكاميرات الحالية إلى تأكيد، وكاميرا HCS المعروضة تصميم مبدئي." },
        { title: "نتفق على متطلبات التشغيل", body: "نحدد الكهرباء والاتصال ومكان المعالجة ومدة الاحتفاظ بالمقاطع ومن يمكنه الوصول إليها، ضمن نطاق التشغيل المتفق عليه." },
        { title: "نختبر الاستجابة معًا", body: "نحدد من يتلقى التنبيه ومن يتفقد الحصان وما يحدث عند توقف الكاميرا أو الاتصال. نتفق على معايير التقييم قبل الاعتماد على النظام." },
      ],
      note: "المراقبة بالكاميرا هي نقطة البداية. الجهاز القابل للارتداء مسار تطوير مستقل، وليس شرطًا للتجارب المعروضة هنا.",
    },
    team: {
      title: "الفريق وراء مراقبة الليل.",
      intro: "بنينا Horse Care Solutions حول سؤال واحد: كيف يعرف المالك أن حصانه يحتاج إلى انتباهه، حتى حين لا يستطيع الحضور؟",
      people: [{ name: "Abdelrahman Mamdouh", role: "شريك مؤسس" }, { name: "Ahmed El-Agamy", role: "شريك مؤسس" }],
      body: "نرحب بالحوار مع مُلّاك الخيول ومديري الإسطبلات والمستثمرين والفرق القادرة على تطوير HCS وتقييمه عمليًا.",
      action: "تواصل مع الفريق",
    },
    partnership: {
      title: "ولطموحك مكان معنا.",
      intro: "سواء أردت HCS في إسطبلك، أو الاستثمار في مستقبله، أو المساهمة في تطويره، نبدأ بحوار عن الدليل والخطوة التالية.",
      routes: [
        { title: "لإسطبلك", body: "ناقش تجربة مقترحة أو تشغيلًا مستقبلًا: الخيول والبوكسات والكاميرات واحتياجات المراقبة ومعايير النجاح.", action: "ناقش التشغيل", subject: "HCS — deployment enquiry" },
        { title: "للمستثمرين", body: "تعرّف إلى المؤسسين وناقش المنتج ومرحلة تطويره والتوجه التجاري والمحطات التي ترغب في تقييمها.", action: "ناقش الاستثمار", subject: "HCS — investment enquiry" },
        { title: "لشركاء التطوير", body: "استكشف التعاون في الرؤية الحاسوبية أو خبرة الخيل أو الأجهزة أو تطوير المنتج، بنطاق ومسؤوليات واضحة.", action: "استكشف التعاون", subject: "HCS — development partnership" },
      ],
      guide: "حمّل دليل اللقاء الأول",
      guideNote: "نظرة موجزة على المنتج والدليل الحالي وأسئلة اللقاء الأول.",
      note: "يُتفق مباشرة على التوفر والنطاق والأسعار وشروط أي تجربة. تعرّف هذه الصفحة بـ HCS، ولا تمثل عرضًا لخدمة مراقبة مكتملة.",
    },
    faq: {
      title: "قبل أن يبدأ العمل في إسطبلك.",
      items: [
        { question: "هل يمكن شراء HCS وتشغيله اليوم؟", answer: "نعم. تواصل مع الفريق لمناقشة احتياجات إسطبلك والحصول على عرض. يجب الاتفاق مباشرة على التوفر والأسعار وشروط الدعم." },
        { question: "هل يشخّص HCS المغص؟", answer: "الهدف هو مساعدة الناس على ملاحظة سلوك يستدعي تفقد الحصان. لا تثبت التجربة تشخيصًا طبيًا. تبقى القرارات البيطرية مع المسؤولين عن الحصان والطبيب البيطري." },
        { question: "هل يعمل مع كاميراتنا؟", answer: "يُقيّم التوافق حسب الوصول إلى البث وزاوية رؤية الحصان وجودة الصورة الليلية واتصال الموقع. تصميم الكاميرا المعروض ليس مواصفة توافق منشورة." },
        { question: "كيف تُقيّم التنبيهات الخاطئة والأحداث الفائتة؟", answer: "ينبغي قياسها مقابل لقطات يراجعها طرف مستقل، تشمل الراحة والحركة العادية والسلوك المقلق. لا تحدد مقاطع العرض المختارة معدلًا لليلة كاملة." },
        { question: "ماذا يحدث إذا انقطعت الكهرباء أو الإنترنت؟", answer: "يجب التحقق من سلوك النظام عند الانقطاع والمعالجة المحلية والاستعادة ومسار التصعيد وفق الإعداد المتفق عليه. لا تعرض الصفحة مراقبة دون اتصال أو وصولًا مضمونًا للتنبيهات. تستمر الرعاية المعتادة أثناء التقييم." },
        { question: "من يمكنه مشاهدة التسجيلات؟", answer: "يجب الاتفاق على صلاحيات الوصول ومكان المعالجة والاحتفاظ والحذف قبل التسجيل أو التشغيل. يتطلب تسجيل زيارات العاملين إخطارهم والحصول على التصاريح المناسبة. لا تُرفع أي لقطات بمجرد زيارة صفحة التعريف هذه." },
        { question: "هل يراقب عدة خيول أو بوكسات؟", answer: "ينبغي أن يحدد مقترح التشغيل كل بوكس وزوايا الكاميرات وطريقة تعريف الخيول. يحتاج الأداء وتوجيه التنبيهات إلى تقييم؛ ولا تثبت شاشات التطبيق التوضيحية سعة تشغيل مختبرة." },
        { question: "هل نحتاج إلى الجهاز القابل للارتداء؟", answer: "تعتمد التجارب المعروضة على لقطات الكاميرا. قياس النبض والتنفس والموقع بالجهاز القابل للارتداء قدرات مخطط لها، ولم تُحسم مواصفاتها أو مواعيد توفرها." },
      ],
    },
    contact: { title: "لنتحدث عن الخطوة التالية.", body: "حدّثنا عن إسطبلك أو اهتمامك بالاستثمار أو الخبرة التي تضيفها إلى التعاون. نبدأ بالحوار المناسب.", action: "راسل فريق HCS", subject: "HCS — let’s talk", footer: "Horse Care Solutions · مصر", disclosure: "دعم للمراقبة، وليس تشخيصًا بيطريًا.", back: "العودة إلى البداية" },
    demo: { recorded: "نتائج مسجلة للنموذج", timeline: "افحص تسلسل التسجيل", jump: "انتقل إلى", note: "تتبع التسميات نتائج مسجلة عند التشغيل أو الانتقال داخل الفيديو. ليس هذا تحليلًا مباشرًا أو تنبيهًا وصل فعليًا.", source: "مخرجات النموذج ليست تشخيصًا أو تقييمًا راجعه طبيب بيطري." },
  },
} as const satisfies Record<Lang, unknown>;

export type CompanyReview = (typeof companyReview)[Lang];

export function enquiryHref(subject: string) {
  return `mailto:${businessEmail}?subject=${encodeURIComponent(subject)}`;
}
