import type { LandingPage } from "./types";

/**
 * How HCS is tested and what the results are. Results come from the founders' verification run of
 * 31 October 2026 (six clips, reviewed frame by frame, then played through a test camera into the
 * live system). Six clips is a small test: no percentages until a larger, labelled set exists.
 * Keep third-party research in its own section; it is never HCS's result.
 */
export const aiMonitoringValidation: LandingPage = {
  slug: "ai-monitoring-validation",
  status: "published",
  updated: "2026-10-31",
  related: ["ai-horse-monitoring", "product-status", "horse-colic-monitoring", "ai-horse-monitoring-comparison"],
  text: {
    en: {
      short: "How HCS is tested",
      metaTitle: "How HCS AI Horse Monitoring Is Tested: Results | HCS",
      description:
        "Our first verification test of HCS on six stable clips: what the AI reported, what it got right, where it went wrong, and what we have not tested yet.",
      h1: "How we test HCS, and what the first results show",
      lede: [
        "Anyone choosing a horse monitoring system should be able to see how it performs, including where it fails. This page reports our first verification test of HCS, on 31 October 2026: six video clips with a known answer, run through the same AI model and system our customers use.",
        "Six clips is a small test. It shows that the system recognises these behaviours on these clips; it is **not** an accuracy rate, and we don't publish one until we have tested a much larger set.",
      ],
      sections: [
        {
          heading: "How we tested",
          list: [
            "**Clips with a known answer.** We cut six clips where it is clear what the horse is doing: standing, moving, leaving the stall and coming back, lying down, and getting up. Three are our own stable camera recordings (day and infrared night); three are from published research footage (Torcivia & McDonnell, 2021, CC BY 4.0).",
            "**Frame-by-frame check.** We ran the live HCS model on every clip and compared its answer with what the horse was actually doing, second by second.",
            "**Through the real system.** We then played each clip into a test camera, as if it were a stall camera, and watched what HCS recorded and alerted in the app.",
            "**Confidence.** For each behaviour the model gives a confidence from 0 to 1. HCS records an event only when the confidence is at least 0.5.",
          ],
        },
        {
          heading: "Results",
          table: {
            caption: "HCS verification test, 31 October 2026",
            head: ["Clip", "What the horse does", "Frame-by-frame check", "In the live system"],
            rows: [
              ["Camera 01, standing (3 min, day)", "Standing and moving about", "Matched", "Standing; then 'moving about the stall'"],
              ["Camera 01, away and back (13 min, day)", "Walks out, stall empty about 9 min, comes back", "Matched", "Standing at the start; the out-of-stall part was not observed in the live run"],
              ["Night camera, lying (11 min, infrared)", "Standing, then lying flat", "Matched", "Standing (0.72), then lying down at **0.50**, just at the threshold"],
              ["Research clip S61 (105 s, day)", "Lying on straw", "Matched", "Lying down (0.90)"],
              ["Research clip S14 (40 s, day)", "Lying, gets up, stands", "Matched", "Standing (0.88) and lying down (0.85) as the clip repeats"],
              ["Research clip S58 (90 s, day)", "Restless, standing", "Matched", "Standing (0.90)"],
            ],
          },
        },
        {
          heading: "Where HCS went wrong",
          list: [
            "**Lying at night is borderline.** On the infrared clip, lying down scored about 0.50 to 0.54, just above the 0.5 needed to record an event. Some lying events at night may be missed.",
            "**Head down eating read as lying.** On the full, uncut night recording, the model said 'lying' at about 0.8 at times when the horse was standing with its head down, eating. These moments were left out of the test clips, but the weakness is real.",
            "**The horse's head read as a person.** In the first two minutes of the night recording, the model reported a person in the stall; it was the horse's own head.",
          ],
          note: "We are publishing these errors on purpose. HCS is a monitoring aid: it can miss things and it can alert when nothing is wrong. It does not diagnose, and it doesn't replace checks by people or your vet.",
        },
        {
          heading: "What this test did not cover",
          list: [
            "**People and care visits.** None of the footage in this test contains a real person, so visit detection was not tested.",
            "**Rolling, cast horses and flank-watching.** These are not in this set. The homepage shows recorded model output for rolling on published research footage.",
            "**Many stables, many horses.** Six clips from a few cameras can't show how HCS performs across different stalls, lighting and horses.",
          ],
        },
        {
          heading: "What we test next",
          body: [
            "A larger labelled set across more stables, day and night, including people, rolling and cast horses, with the number of clips, horses and hours stated, and results by behaviour once there are enough examples to make them meaningful. We will update this page with each test.",
          ],
        },
        {
          heading: "Published research (not HCS results)",
          body: [
            "Other teams have studied camera-based recognition of horse behaviour, for example Giannone et al., *Monitoring horse behaviour with deep learning models* (Veterinary Quarterly, 2026). Their results describe their own systems and data, not HCS.",
          ],
        },
      ],
      faq: [
        { q: "How accurate is HCS?", a: "We don't publish an accuracy rate yet: our first test used six clips, too few for a meaningful percentage. On those six, HCS recognised what the horse was doing on every clip, with known weak points: lying at night scored only just above the threshold, and head-down eating was sometimes read as lying." },
        { q: "Has HCS been independently validated?", a: "Not yet. The tests on this page were run by the HCS team. We will add independent testing when it happens." },
      ],
      sources: [
        { label: "Torcivia C, McDonnell S. Equine Discomfort Ethogram. Animals 2021, 11(2), 580 (clips S14, S58, S61; CC BY 4.0, cut and re-encoded)", url: "https://doi.org/10.3390/ani11020580" },
        { label: "Giannone C et al. Monitoring horse behaviour with deep learning models. Veterinary Quarterly 2026", url: "https://doi.org/10.1080/01652176.2026.2665442" },
      ],
      cta: { title: "See HCS on a live demo", body: "We'll show you HCS reading a stall camera, including what it gets right and wrong.", action: "Request a demo" },
    },
    ar: {
      short: "كيف يُختبَر HCS",
      metaTitle: "كيف يُختبَر نظام HCS لمراقبة الخيول: النتائج",
      description:
        "أول اختبار تحقّق لنظام HCS على ستة مقاطع من الإسطبل: ماذا رصد الذكاء الاصطناعي، وأين أصاب، وأين أخطأ، وما الذي لم نختبره بعد.",
      h1: "كيف نختبر HCS، وماذا تُظهر النتائج الأولى",
      lede: [
        "من يختار نظامًا لمراقبة الخيول يجب أن يستطيع رؤية أدائه، ومنه مواضع خطئه. تعرض هذه الصفحة أول اختبار تحقّق لنظام HCS، في 31 أكتوبر 2026: ستة مقاطع فيديو معروفة الإجابة، مرّت عبر نموذج الذكاء الاصطناعي والنظام نفسيهما اللذين يستخدمهما عملاؤنا.",
        "ستة مقاطع اختبار صغير. يُظهر أن النظام يتعرّف على هذه السلوكيات في هذه المقاطع، لكنه **ليس** نسبة دقة، ولن ننشر نسبة قبل أن نختبر مجموعة أكبر بكثير.",
      ],
      sections: [
        {
          heading: "كيف اختبرنا",
          list: [
            "**مقاطع معروفة الإجابة.** اقتطعنا ستة مقاطع يتّضح فيها ما يفعله الحصان: الوقوف، والحركة، والخروج من البوكس والعودة، والاستلقاء، والنهوض. ثلاثة منها من تسجيلات كاميرات إسطبل خاصة بنا (نهارًا وليلًا بالأشعة تحت الحمراء)، وثلاثة من لقطات بحث منشور (Torcivia & McDonnell، 2021، رخصة CC BY 4.0).",
            "**فحص لقطة بلقطة.** شغّلنا نموذج HCS المستخدم فعليًا على كل مقطع، وقارنّا إجابته بما كان الحصان يفعله فعلًا، ثانية بثانية.",
            "**عبر النظام الحقيقي.** ثم بثثنا كل مقطع إلى كاميرا اختبار كأنها كاميرا بوكس، وراقبنا ما سجّله HCS ونبّه إليه في التطبيق.",
            "**الثقة.** يعطي النموذج لكل سلوك درجة ثقة من 0 إلى 1، ولا يسجّل HCS حدثًا إلا إذا بلغت الثقة 0.5 على الأقل.",
          ],
        },
        {
          heading: "النتائج",
          table: {
            caption: "اختبار التحقّق من HCS، 31 أكتوبر 2026",
            head: ["المقطع", "ما يفعله الحصان", "الفحص لقطة بلقطة", "في النظام الفعلي"],
            rows: [
              ["الكاميرا 01، وقوف (3 دقائق، نهار)", "واقف ويتحرك", "مطابق", "وقوف، ثم «يتحرك في البوكس»"],
              ["الكاميرا 01، خروج وعودة (13 دقيقة، نهار)", "يخرج، ويبقى البوكس فارغًا نحو 9 دقائق، ثم يعود", "مطابق", "وقوف في البداية؛ لم نرصد جزء الخروج في التشغيل الفعلي"],
              ["كاميرا ليلية، استلقاء (11 دقيقة، أشعة تحت حمراء)", "واقف، ثم مستلقٍ تمامًا", "مطابق", "وقوف (0.72)، ثم استلقاء عند **0.50**، على الحدّ تمامًا"],
              ["مقطع البحث S61 (105 ثوانٍ، نهار)", "مستلقٍ على القش", "مطابق", "استلقاء (0.90)"],
              ["مقطع البحث S14 (40 ثانية، نهار)", "مستلقٍ، ثم ينهض ويقف", "مطابق", "وقوف (0.88) واستلقاء (0.85) مع تكرار المقطع"],
              ["مقطع البحث S58 (90 ثانية، نهار)", "قلِق، واقف", "مطابق", "وقوف (0.90)"],
            ],
          },
        },
        {
          heading: "أين أخطأ HCS",
          list: [
            "**الاستلقاء ليلًا على الحدّ.** في المقطع الليلي، سجّل الاستلقاء نحو 0.50 إلى 0.54، أي فوق الحدّ المطلوب (0.5) بقليل. قد تفوت بعض أحداث الاستلقاء ليلًا.",
            "**الأكل والرأس منخفض قُرئ استلقاءً.** في التسجيل الليلي الكامل غير المقتطع، قال النموذج «استلقاء» بثقة نحو 0.8 في لحظات كان فيها الحصان واقفًا ورأسه منخفض يأكل. استبعدنا هذه اللحظات من مقاطع الاختبار، لكن نقطة الضعف حقيقية.",
            "**رأس الحصان قُرئ شخصًا.** في أول دقيقتين من التسجيل الليلي، رصد النموذج شخصًا في البوكس، وكان ذلك رأس الحصان نفسه.",
          ],
          note: "ننشر هذه الأخطاء عن قصد. HCS أداة مساعدة للمراقبة: قد تفوته أمور، وقد ينبّه حين لا يكون هناك خطب. لا يشخّص، ولا يغني عن تفقّد الناس أو طبيبك البيطري.",
        },
        {
          heading: "ما لم يغطّه هذا الاختبار",
          list: [
            "**الأشخاص وزيارات الرعاية.** لا يظهر شخص حقيقي في أي من لقطات هذا الاختبار، لذا لم نختبر رصد الزيارات.",
            "**التمرّغ، والحصان العالق، والالتفات نحو الخاصرة.** ليست في هذه المجموعة. تعرض الصفحة الرئيسية مخرجات النموذج المسجّلة للتمرّغ على لقطات بحث منشور.",
            "**إسطبلات وخيول كثيرة.** ستة مقاطع من كاميرات قليلة لا تُظهر أداء HCS عبر بوكسات وإضاءات وخيول مختلفة.",
          ],
        },
        {
          heading: "ما نختبره بعد ذلك",
          body: [
            "مجموعة أكبر معنونة من إسطبلات أكثر، نهارًا وليلًا، تشمل الأشخاص والتمرّغ والحصان العالق، مع ذكر عدد المقاطع والخيول والساعات، ونتائج لكل سلوك حين تكفي الأمثلة لتكون ذات معنى. وسنحدّث هذه الصفحة مع كل اختبار.",
          ],
        },
        {
          heading: "أبحاث منشورة (ليست نتائج HCS)",
          body: [
            "درست فرق أخرى التعرّف على سلوك الخيل بالكاميرات، مثل Giannone وزملائه، *Monitoring horse behaviour with deep learning models* (Veterinary Quarterly، 2026). نتائجهم تصف أنظمتهم وبياناتهم، لا HCS.",
          ],
        },
      ],
      faq: [
        { q: "ما مدى دقة HCS؟", a: "لا ننشر نسبة دقة بعد: اختبارنا الأول استخدم ستة مقاطع، وهي أقل من أن تعطي نسبة ذات معنى. في هذه المقاطع الستة تعرّف HCS على ما يفعله الحصان في كل مقطع، مع نقاط ضعف معروفة: الاستلقاء ليلًا جاء فوق الحدّ بقليل، والأكل والرأس منخفض قُرئ أحيانًا استلقاءً." },
        { q: "هل خضع HCS لتحقّق مستقل؟", a: "ليس بعد. أجرى فريق HCS الاختبارات في هذه الصفحة، وسنضيف الاختبار المستقل حين يحدث." },
      ],
      sources: [
        { label: "Torcivia C, McDonnell S. Equine Discomfort Ethogram. Animals 2021, 11(2), 580 (المقاطع S14 وS58 وS61؛ رخصة CC BY 4.0، مقتطعة ومعاد ترميزها)", url: "https://doi.org/10.3390/ani11020580" },
        { label: "Giannone C وزملاؤه. Monitoring horse behaviour with deep learning models. Veterinary Quarterly 2026", url: "https://doi.org/10.1080/01652176.2026.2665442" },
      ],
      cta: { title: "شاهد HCS في عرض توضيحي مباشر", body: "سنريك HCS وهو يقرأ كاميرا بوكس، ومنه ما يصيب فيه وما يخطئ.", action: "اطلب عرضًا توضيحيًا" },
    },
  },
};
