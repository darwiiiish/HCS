import type { LandingPage } from "./types";

/**
 * Colic behaviour monitoring. Health content: every health fact carries a source, the page says
 * plainly that HCS does not diagnose, and the advice stops at "call your vet". Have a vet read it
 * when one reviews the blog's health articles.
 */
export const horseColicMonitoring: LandingPage = {
  slug: "horse-colic-monitoring",
  status: "published",
  updated: "2026-10-31",
  related: ["ai-horse-monitoring", "horse-stable-camera-monitoring", "product-status", "blog/colic-alarms-and-horse-monitors-compared", "blog/ai-horse-monitoring"],
  text: {
    en: {
      short: "Colic behaviour monitoring",
      metaTitle: "Horse Colic Monitoring with AI Cameras | HCS",
      description:
        "How AI camera monitoring watches for behaviour linked to colic, such as repeated rolling, pawing and flank-watching, what it can't diagnose, and what to do when it alerts.",
      h1: "Colic behaviour monitoring with a stable camera",
      lede: [
        "Colic often shows in a horse's behaviour before anything else, and it doesn't wait for daylight. An episode that starts after the evening check can go unseen until morning. HCS watches the stall camera through the night for the behaviours linked to colic and alerts you with the clip, so you or your vet can see the horse sooner.",
        "HCS does not diagnose colic. It tells you that a behaviour is worth checking, and shows you why.",
      ],
      sections: [
        {
          heading: "Why colic matters",
          body: [
            "Colic means pain in the abdomen. It is one of the most common reasons horses need a vet. In the largest US survey of horse health, by the USDA, there were about **4.2 colic episodes for every 100 horses each year**, and about **11% of those episodes were fatal**. Many cases are mild; some need urgent treatment, and time matters.",
          ],
        },
        {
          heading: "Behaviours linked to colic",
          body: ["Extension and veterinary guides list these signs. A horse may show one or several:"],
          list: [
            "Pawing at the ground.",
            "Turning to look at or bite at the flank.",
            "Lying down more than usual, or lying down and getting up again and again.",
            "Rolling, especially repeatedly or violently.",
            "Stretching out as if to urinate, without doing so.",
            "Restlessness, sweating, a raised heart rate, or not eating and fewer droppings.",
          ],
          after: ["The last group (sweating, heart rate, appetite, droppings) needs a person or a sensor to check. The first four are behaviours a camera can see."],
        },
        {
          heading: "What HCS watches for",
          table: {
            head: ["Behaviour", "Does HCS recognise it?", "How it is used"],
            rows: [
              ["Rolling", "Yes", "Each roll is noted; repeated rolling raises an alert"],
              ["Lying down and getting up again", "Yes", "Restless lying and rising, against the horse's usual rest"],
              ["Turning to look at the flank", "Yes", "Noted as part of the pattern"],
              ["Cast (down and unable to get up)", "Yes", "Alerts on its own"],
              ["Eating and drinking", "Yes", "Feeding and drinking times appear in the daily report"],
              ["Sweating, heart rate, gut sounds, droppings", "No", "Needs a person, a vet or a sensor"],
            ],
          },
          body: [
            "One roll is normal: horses roll to scratch and after work. HCS alerts when a colic-related pattern **keeps going**, and sends the clip so you can see it for yourself.",
          ],
        },
        {
          heading: "What to do when HCS alerts",
          list: [
            "Open the clip and look at what the horse did.",
            "If the behaviour is still going on, or you are unsure, go and check the horse, or ask someone at the stable to.",
            "Call your vet if you think the horse may have colic. Describe what you saw; the clip can help.",
            "Don't give medication unless your vet tells you to.",
          ],
          note: "HCS is a monitoring aid, not a veterinary diagnosis. It can miss things and it can alert when nothing is wrong. Repeated rolling or restless lying always warrants a call to your vet.",
        },
        {
          heading: "What a camera can't tell you",
          body: [
            "A camera sees behaviour, not what is happening inside the horse. Some colic cases show few outward signs, and some horses are stoic. HCS adds a watcher at night; it does not replace evening checks, good feeding and water routines, or your vet. Where you want vital signs too, a wearable sensor measures heart rate and breathing; see [colic alarms and horse monitors compared](/en/blog/colic-alarms-and-horse-monitors-compared).",
          ],
        },
      ],
      faq: [
        { q: "Can AI detect colic in horses?", a: "AI can recognise behaviours linked to colic on camera, such as repeated rolling, pawing, flank-watching and lying down and getting up again. It cannot diagnose colic. Diagnosis needs a vet's examination." },
        { q: "Does HCS replace night checks?", a: "No. It watches between checks, especially at night, and tells you when to go and look sooner." },
        { q: "Will HCS alert every time my horse rolls?", a: "No. A single roll is normal. HCS alerts when a colic-related pattern keeps going, and sends the clip so you can judge it." },
        { q: "Does HCS work in the dark?", a: "Yes, with a camera that has infrared night vision." },
      ],
      sources: [
        { label: "USDA APHIS, Colic in horses (National Animal Health Monitoring System, Equine '98)", url: "https://www.aphis.usda.gov/sites/default/files/equine98_is_colic.pdf" },
        { label: "Penn State Extension, Colic: what are the signs and how to manage", url: "https://extension.psu.edu/colic-what-are-the-signs-and-how-to-manage" },
        { label: "Penn State Extension, When to call the equine vet", url: "https://extension.psu.edu/when-to-call-the-equine-vet" },
        { label: "University of Florida IFAS Extension, Colic in horses (VM275)", url: "https://edis.ifas.ufl.edu/publication/VM275" },
      ],
      cta: { title: "Watch for colic signs through the night", body: "Tell us about your stable and cameras, and we'll show you how HCS watches for colic-related behaviour.", action: "Request a demo" },
    },
    ar: {
      short: "مراقبة سلوك المغص",
      metaTitle: "مراقبة المغص عند الخيول بكاميرات الذكاء الاصطناعي | HCS",
      description:
        "كيف تراقب الكاميرات بالذكاء الاصطناعي السلوك المرتبط بالمغص، مثل التمرّغ المتكرر والحفر بالحافر والالتفات نحو الخاصرة، وما لا تستطيع تشخيصه، وماذا تفعل عند التنبيه.",
      h1: "مراقبة سلوك المغص بكاميرا الإسطبل",
      lede: [
        "كثيرًا ما يظهر المغص في سلوك الحصان قبل أي شيء آخر، ولا ينتظر النهار. نوبة تبدأ بعد الجولة المسائية قد تمرّ دون أن يراها أحد حتى الصباح. يراقب HCS كاميرا البوكس طوال الليل بحثًا عن السلوكيات المرتبطة بالمغص، وينبّهك ومعه المقطع، لترى أنت أو طبيبك البيطري الحصان أسرع.",
        "HCS لا يشخّص المغص. يخبرك أن سلوكًا ما يستحق التفقّد، ويُريك السبب.",
      ],
      sections: [
        {
          heading: "لماذا يهم المغص",
          body: [
            "المغص يعني ألمًا في البطن، وهو من أكثر أسباب حاجة الخيول إلى الطبيب البيطري. في أكبر مسح أمريكي لصحة الخيول، أجرته وزارة الزراعة الأمريكية، سُجّلت نحو **4.2 نوبة مغص لكل 100 حصان سنويًا**، وانتهت نحو **11% منها بنفوق الحصان**. كثير من الحالات خفيفة، وبعضها يحتاج إلى علاج عاجل، والوقت مهم.",
          ],
        },
        {
          heading: "سلوكيات مرتبطة بالمغص",
          body: ["تذكر أدلة الإرشاد البيطري هذه العلامات، وقد يُظهر الحصان واحدة منها أو أكثر:"],
          list: [
            "الحفر بالحافر في الأرض.",
            "الالتفات نحو الخاصرة أو عضّها.",
            "الاستلقاء أكثر من المعتاد، أو الاستلقاء والنهوض مرة بعد مرة.",
            "التمرّغ، خاصة إن تكرر أو كان عنيفًا.",
            "التمدّد كأنه سيتبوّل دون أن يفعل.",
            "القلق، والتعرّق، وارتفاع نبض القلب، أو الامتناع عن الأكل وقلّة الروث.",
          ],
          after: ["المجموعة الأخيرة (التعرّق والنبض والشهية والروث) تحتاج إلى شخص أو مستشعر ليتحقق منها. أما الأربع الأولى فسلوكيات تراها الكاميرا."],
        },
        {
          heading: "ما الذي يراقبه HCS",
          table: {
            head: ["السلوك", "هل يتعرّف عليه HCS؟", "كيف يُستخدم"],
            rows: [
              ["التمرّغ", "نعم", "تُسجَّل كل مرة، والتمرّغ المتكرر يطلق تنبيهًا"],
              ["الاستلقاء والنهوض مرارًا", "نعم", "الرقود والنهوض بلا استقرار، مقارنة براحة الحصان المعتادة"],
              ["الالتفات نحو الخاصرة", "نعم", "يُسجَّل ضمن النمط"],
              ["الحصان العالق (مستلقٍ لا يستطيع النهوض)", "نعم", "يطلق تنبيهًا وحده"],
              ["الأكل والشرب", "نعم", "تظهر أوقات الأكل والشرب في التقرير اليومي"],
              ["التعرّق ونبض القلب وأصوات الأمعاء والروث", "لا", "تحتاج إلى شخص أو طبيب بيطري أو مستشعر"],
            ],
          },
          body: [
            "التمرّغ مرة واحدة أمر طبيعي: تتمرّغ الخيول لتحكّ جسمها وبعد العمل. ينبّهك HCS حين **يستمر** نمط مرتبط بالمغص، ويرسل المقطع لترى بنفسك.",
          ],
        },
        {
          heading: "ماذا تفعل حين ينبّهك HCS",
          list: [
            "افتح المقطع وانظر ماذا فعل الحصان.",
            "إن كان السلوك مستمرًا، أو لم تكن متأكدًا، فاذهب وتفقّد الحصان، أو اطلب ذلك من أحد في الإسطبل.",
            "اتصل بطبيبك البيطري إن ظننت أن الحصان مصاب بالمغص. صِف ما رأيت؛ والمقطع قد يساعد.",
            "لا تعطِ الحصان دواءً إلا بتوجيه من طبيبك البيطري.",
          ],
          note: "HCS أداة مساعدة للمراقبة وليس تشخيصًا بيطريًا. قد تفوته أمور، وقد ينبّه حين لا يكون هناك خطب. التمرّغ المتكرر أو الاستلقاء القلق يستدعي دائمًا الاتصال بطبيبك البيطري.",
        },
        {
          heading: "ما لا تستطيع الكاميرا أن تخبرك به",
          body: [
            "الكاميرا ترى السلوك، لا ما يجري داخل الحصان. بعض حالات المغص تظهر بعلامات خارجية قليلة، وبعض الخيول صبورة على الألم. يضيف HCS حارسًا في الليل، لكنه لا يغني عن الجولات المسائية، ولا عن عادات جيدة في العلف والماء، ولا عن طبيبك البيطري. وإن أردت العلامات الحيوية أيضًا، فالمستشعر الذي يرتديه الحصان يقيس النبض والتنفس؛ اطّلع على [مقارنة أجهزة إنذار المغص ومراقبة الخيول](/ar/blog/colic-alarms-and-horse-monitors-compared).",
          ],
        },
      ],
      faq: [
        { q: "هل يستطيع الذكاء الاصطناعي اكتشاف المغص عند الخيول؟", a: "يستطيع الذكاء الاصطناعي التعرّف بالكاميرا على سلوكيات مرتبطة بالمغص، مثل التمرّغ المتكرر والحفر بالحافر والالتفات نحو الخاصرة والاستلقاء والنهوض مرارًا. لكنه لا يشخّص المغص؛ فالتشخيص يحتاج إلى فحص الطبيب البيطري." },
        { q: "هل يغني HCS عن الجولات الليلية؟", a: "لا. يراقب بين الجولات، خاصة ليلًا، ويخبرك متى تذهب وتتفقّد أسرع." },
        { q: "هل سينبّهني HCS كلما تمرّغ حصاني؟", a: "لا. التمرّغ مرة واحدة طبيعي. ينبّهك HCS حين يستمر نمط مرتبط بالمغص، ويرسل المقطع لتحكم بنفسك." },
        { q: "هل يعمل HCS في الظلام؟", a: "نعم، مع كاميرا مزوّدة برؤية ليلية بالأشعة تحت الحمراء." },
      ],
      sources: [
        { label: "USDA APHIS، المغص عند الخيول (النظام الوطني لرصد صحة الحيوان، Equine '98)", url: "https://www.aphis.usda.gov/sites/default/files/equine98_is_colic.pdf" },
        { label: "Penn State Extension، المغص: علاماته وكيف تتعامل معه", url: "https://extension.psu.edu/colic-what-are-the-signs-and-how-to-manage" },
        { label: "Penn State Extension، متى تتصل بالطبيب البيطري للخيول", url: "https://extension.psu.edu/when-to-call-the-equine-vet" },
        { label: "University of Florida IFAS Extension، المغص عند الخيول (VM275)", url: "https://edis.ifas.ufl.edu/publication/VM275" },
      ],
      cta: { title: "راقب علامات المغص طوال الليل", body: "حدّثنا عن إسطبلك وكاميراتك، وسنريك كيف يراقب HCS السلوك المرتبط بالمغص.", action: "اطلب عرضًا توضيحيًا" },
    },
  },
};
