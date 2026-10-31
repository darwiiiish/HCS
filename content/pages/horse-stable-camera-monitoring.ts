import type { LandingPage } from "./types";

/** Camera monitoring: AI versus plain CCTV, which cameras work, setup, connection and privacy. */
export const horseStableCameraMonitoring: LandingPage = {
  slug: "horse-stable-camera-monitoring",
  status: "published",
  updated: "2026-10-31",
  related: ["ai-horse-monitoring", "horse-monitoring-for-stables", "blog/choosing-a-stable-camera", "blog/find-your-camera-rtsp-link", "blog/horse-monitoring-egypt-middle-east"],
  text: {
    en: {
      short: "Stable camera monitoring",
      metaTitle: "Horse Stable Camera Monitoring with AI | HCS",
      description:
        "Turn your stable cameras into AI horse monitoring: which IP cameras work with HCS, RTSP, night vision, placement, internet needs, and who can see the footage.",
      h1: "Horse stable camera monitoring, with AI watching for you",
      lede: [
        "A camera in the stall lets you look in on your horse. But nobody watches eight hours of night footage, and the moment that matters is easy to miss. HCS connects to your stable cameras and watches every one of them for you, then alerts you with the clip when a horse needs a look.",
      ],
      sections: [
        {
          heading: "AI monitoring versus ordinary CCTV",
          table: {
            head: ["", "CCTV on its own", "CCTV with HCS"],
            rows: [
              ["Who watches", "You, when you open the app", "HCS, all the time"],
              ["Alerts", "Motion alerts, which fire all night because horses always move", "Behaviour alerts: repeated rolling, cast, out of the stall"],
              ["Finding the moment", "Scrub through hours of recording", "The alert opens on the clip"],
              ["Many stalls", "A grid of small feeds", "One night board that shows which horse needs you"],
              ["Daily picture", "None", "A daily report of eating, drinking, rest, movement and visits"],
            ],
          },
        },
        {
          heading: "Which cameras work",
          body: [
            "HCS reads a camera's **RTSP stream**, the standard video link most IP cameras provide. That includes most models from Hikvision, Dahua and Reolink, which are widely sold in Egypt and the Gulf. If your stable already has IP cameras, HCS can often use them as they are.",
            "Home cloud cameras such as Ring, Arlo and Nest, and some older DVR systems, usually don't share a stream. If some of your cameras aren't up to it, we keep the good ones and replace the rest. An HCS camera that streams over 4G is on the way for yards with no cameras or no fixed internet.",
            "Not sure what you have? Our guide shows [how to find your camera's RTSP link](/en/blog/find-your-camera-rtsp-link).",
          ],
        },
        {
          heading: "What makes a good stall camera for AI",
          list: [
            "**Infrared night vision** that reaches the far corner of the stall, so HCS keeps watching after the lights go off.",
            "**Mounted high in a corner**, out of the horse's reach, showing the whole floor: a lying or rolling horse must be in view.",
            "**One camera per stall**, so each horse is followed on its own.",
            "**A steady 2–4 MP stream** rather than the highest resolution; smooth video beats sharp stills.",
            "**Weather and dust rating IP66 or IP67**, and an operating range that suits a hot summer.",
          ],
          after: ["More detail in our guide to [choosing the best stable camera](/en/blog/choosing-a-stable-camera)."],
        },
        {
          heading: "Connection and power",
          body: [
            "HCS needs each camera's stream to reach HCS's servers, so the stable needs an internet connection with enough **upload** speed for its cameras. Wired Ethernet with power over the same cable (PoE) is the most reliable; 4G works for remote yards. A small UPS for the router and camera switch keeps the system watching through short power cuts.",
          ],
        },
        {
          heading: "Privacy and footage",
          list: [
            "The video is analysed on HCS's own servers; it is not sent to an outside AI service.",
            "Recordings are kept for a limited time, normally 30 days, then deleted.",
            "When a person enters a stall, HCS notes that someone was there and for how long. It does not identify who they are.",
            "Footage is visible to you and to the HCS staff who set up and support your stable; other members can't see it.",
            "Staff should be told where cameras are and why. See our [privacy policy](/en/privacy).",
          ],
        },
      ],
      faq: [
        { q: "Can HCS use the cameras my stable already has?", a: "Usually, yes. IP cameras that provide an RTSP stream, such as most Hikvision, Dahua and Reolink models, can connect to HCS." },
        { q: "What is RTSP?", a: "RTSP (Real Time Streaming Protocol) is the standard link an IP camera uses to share live video with other software. HCS reads this stream." },
        { q: "Does HCS work at night?", a: "Yes, with a camera that has infrared night vision covering the whole stall." },
        { q: "What internet speed do I need?", a: "It depends on the number of cameras; upload speed is what matters. We check this with you during setup." },
      ],
      cta: { title: "Check your cameras with us", body: "Send us the camera brands and the number of stalls. We'll tell you what works as it is, and what to change.", action: "Talk to our team" },
    },
    ar: {
      short: "مراقبة الإسطبل بالكاميرات",
      metaTitle: "مراقبة إسطبل الخيل بالكاميرات والذكاء الاصطناعي | HCS",
      description:
        "حوّل كاميرات إسطبلك إلى مراقبة للخيول بالذكاء الاصطناعي: ما كاميرات IP التي تعمل مع HCS، وبث RTSP، والرؤية الليلية، والتركيب، والإنترنت، ومن يرى التسجيلات.",
      h1: "مراقبة إسطبل الخيل بالكاميرات، والذكاء الاصطناعي يراقب بدلًا منك",
      lede: [
        "الكاميرا في البوكس تتيح لك أن تطمئن على حصانك. لكن لا أحد يشاهد ثماني ساعات من تسجيل الليل، واللحظة المهمة سهلة الفوات. يتصل HCS بكاميرات إسطبلك ويراقبها كلها بدلًا منك، ثم ينبّهك ومعه المقطع حين يحتاج حصان إلى أن تتفقّده.",
      ],
      sections: [
        {
          heading: "المراقبة بالذكاء الاصطناعي مقارنةً بكاميرات المراقبة العادية",
          table: {
            head: ["", "كاميرات المراقبة وحدها", "كاميرات المراقبة مع HCS"],
            rows: [
              ["من يشاهد", "أنت، حين تفتح التطبيق", "HCS، طوال الوقت"],
              ["التنبيهات", "تنبيهات الحركة، ولا تتوقف طوال الليل لأن الخيل تتحرك دائمًا", "تنبيهات السلوك: التمرّغ المتكرر، والحصان العالق، والخروج من البوكس"],
              ["الوصول إلى اللحظة", "البحث في ساعات من التسجيل", "يفتح التنبيه على المقطع مباشرة"],
              ["بوكسات كثيرة", "شبكة من البثوث الصغيرة", "لوحة ليلية واحدة تُظهر أي حصان يحتاج إليك"],
              ["الصورة اليومية", "لا شيء", "تقرير يومي عن الأكل والشرب والراحة والحركة والزيارات"],
            ],
          },
        },
        {
          heading: "ما الكاميرات التي تعمل",
          body: [
            "يقرأ HCS **بث RTSP** للكاميرا، وهو رابط الفيديو القياسي الذي توفّره معظم كاميرات IP، ومنها معظم طرازات Hikvision وDahua وReolink المنتشرة في مصر والخليج. وإن كان في إسطبلك كاميرات IP بالفعل، فكثيرًا ما يستطيع HCS استخدامها كما هي.",
            "أما الكاميرات السحابية المنزلية مثل Ring وArlo وNest وبعض أجهزة DVR القديمة فلا تتيح البث عادةً. وإن كانت بعض كاميراتك لا تكفي، نُبقي الصالح منها ونستبدل الباقي. وكاميرا HCS التي تبث عبر 4G في الطريق للإسطبلات التي لا كاميرات فيها أو لا إنترنت ثابتًا.",
            "لست متأكدًا مما لديك؟ يشرح دليلنا [كيف تجد رابط RTSP لكاميرتك](/ar/blog/find-your-camera-rtsp-link).",
          ],
        },
        {
          heading: "ما الذي يجعل كاميرا البوكس مناسبة للذكاء الاصطناعي",
          list: [
            "**رؤية ليلية بالأشعة تحت الحمراء** تصل إلى أبعد زاوية في البوكس، ليواصل HCS المراقبة بعد إطفاء الأنوار.",
            "**مثبّتة عاليًا في زاوية**، بعيدًا عن متناول الحصان، وتُظهر الأرضية كلها؛ فالحصان المستلقي أو المتمرّغ يجب أن يكون في الصورة.",
            "**كاميرا لكل بوكس**، ليُتابَع كل حصان على حدة.",
            "**بث ثابت بدقة 2 إلى 4 ميجابكسل** بدل أعلى دقة ممكنة؛ الفيديو السلس أفضل من الصور الحادة.",
            "**مقاومة للماء والغبار بتصنيف IP66 أو IP67**، ونطاق تشغيل يناسب صيفًا حارًا.",
          ],
          after: ["مزيد من التفاصيل في دليلنا [لاختيار أفضل كاميرا للإسطبل](/ar/blog/choosing-a-stable-camera)."],
        },
        {
          heading: "الاتصال والكهرباء",
          body: [
            "يحتاج HCS إلى أن يصل بث كل كاميرا إلى خوادمه، لذا يحتاج الإسطبل إلى اتصال إنترنت بسرعة **رفع** كافية لكاميراته. كابل الإيثرنت الذي يحمل الكهرباء أيضًا (PoE) هو الأكثر اعتمادية، وشبكة 4G تصلح للإسطبلات البعيدة. وجهاز UPS صغير للراوتر ومحوّل الكاميرات يُبقي النظام يعمل خلال انقطاعات الكهرباء القصيرة.",
          ],
        },
        {
          heading: "الخصوصية والتسجيلات",
          list: [
            "يُحلَّل الفيديو على خوادم HCS نفسها، ولا يُرسَل إلى أي خدمة ذكاء اصطناعي خارجية.",
            "تُحفظ التسجيلات لمدة محدودة، 30 يومًا عادةً، ثم تُحذف.",
            "حين يدخل شخص إلى البوكس، يسجّل HCS أن أحدًا كان هناك وكم بقي، ولا يتعرّف على هويته.",
            "التسجيلات مرئية لك ولفريق HCS الذي يجهّز إسطبلك ويدعمه، ولا يراها الأعضاء الآخرون.",
            "يجب إعلام العاملين بمكان الكاميرات وسببها. اطّلع على [سياسة الخصوصية](/ar/privacy).",
          ],
        },
      ],
      faq: [
        { q: "هل يستطيع HCS استخدام الكاميرات الموجودة في إسطبلي؟", a: "غالبًا نعم. كاميرات IP التي توفّر بث RTSP، مثل معظم طرازات Hikvision وDahua وReolink، يمكن ربطها بـ HCS." },
        { q: "ما هو RTSP؟", a: "RTSP (بروتوكول البث في الوقت الحقيقي) هو الرابط القياسي الذي تشارك به كاميرا IP الفيديو المباشر مع البرامج الأخرى، وHCS يقرأ هذا البث." },
        { q: "هل يعمل HCS ليلًا؟", a: "نعم، مع كاميرا برؤية ليلية بالأشعة تحت الحمراء تغطي البوكس كله." },
        { q: "ما سرعة الإنترنت التي أحتاجها؟", a: "تعتمد على عدد الكاميرات، والمهم سرعة الرفع. نتحقق من ذلك معك أثناء التجهيز." },
      ],
      cta: { title: "افحص كاميراتك معنا", body: "أرسل لنا أنواع الكاميرات وعدد البوكسات، وسنخبرك بما يعمل كما هو وما يجب تغييره.", action: "تحدّث مع فريقنا" },
    },
  },
};
