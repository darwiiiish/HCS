import type { Lang } from "./copy";

/**
 * The privacy policy of the HCS app and website, kept to what the service
 * really does: what it collects, why, who else touches it, how long it is kept
 * and how to have it removed. Keep it in step with the product: a new
 * provider, a new kind of data or a longer retention changes this page first.
 */
export interface PrivacySection {
  heading: string;
  /** Paragraphs, then an optional list. */
  body: string[];
  list?: string[];
}

export interface PrivacyPolicy {
  title: string;
  updated: string;
  intro: string[];
  sections: PrivacySection[];
  back: string;
  nav: string;
}

const EMAIL = "HCS@horsecaresolutions.com";

export const privacy: Record<Lang, PrivacyPolicy> = {
  en: {
    title: "Privacy Policy",
    updated: "Last updated: 26 October 2026",
    back: "Back to HCS",
    nav: "Privacy policy",
    intro: [
      "HCS (Horse Care Solutions) watches your horse through stall cameras and tells you what happened, in the HCS app. This page explains what information the HCS app, website and service collect, why, who else handles it, and the choices you have.",
      `Questions about this policy or your information: ${EMAIL}.`,
    ],
    sections: [
      {
        heading: "What we collect",
        body: ["We collect only what the service needs to work."],
        list: [
          "Your account: your name, your email address, your language, and your password, which we keep only as a one-way scrambled value (a hash) that nobody at HCS can read. HCS creates member accounts; you do not sign up inside the app.",
          "Your horse and its stall: the horse’s details (name, breed, age and similar) and which stall it stands in.",
          "Stall camera data: video from the camera in your horse’s stall and what our AI system detects in it, such as eating, drinking, lying down, leaving the stall, and people entering (see “How our AI reads the camera stream” below). From this we build your horse’s daily reports. A camera can also record a person who is in the stall.",
          "Your messages: what you write in the app’s Support chat, and what you send through our website’s contact form or Request Access form (name, email address, subject and message).",
          "Notification details: if you allow notifications, a code that identifies your phone to Google (Android) or Apple (iPhone) so HCS can send you alerts about your horse.",
          "Technical information: your internet (IP) address and the time of requests, used to keep the service secure and to slow down abuse, and a sign-in token on your phone that keeps you signed in.",
        ],
      },
      {
        heading: "What we do not do",
        body: [
          "We do not sell your information. We do not show advertising. We do not track you across other apps or websites, and the HCS app contains no advertising or analytics tools. The app does not ask for your location, contacts, photos, camera or microphone.",
        ],
      },
      {
        heading: "How we use it",
        list: [
          "To sign you in and keep your account secure.",
          "To show you your horse’s live view, daily reports and recordings.",
          "To send you alerts and the answers of HCS Support.",
          "To reply to the messages you send us, and to email you a code when you ask to reset your password.",
          "To look after the service: finding faults, preventing misuse and keeping it safe.",
        ],
        body: [],
      },
      {
        heading: "How our AI reads the camera stream",
        body: [
          "HCS uses an artificial intelligence (computer vision) system that watches the stream from the camera in your horse’s stall and learns what your horse is doing: whether it is standing or lying down, eating, drinking, moving about, or out of its stall, and when a person comes in. From this it builds your horse’s daily reports and sends you alerts, for example when a horse has been lying down for a long time.",
        ],
        list: [
          "The analysis is automatic and runs on HCS’s own servers. The stream is not sent to any outside AI service.",
          "When a person comes into the stall, it only notes that someone was there and for how long. It does not identify who they are.",
          "It is a monitoring aid and can make mistakes. It is not a veterinary diagnosis: if you are worried about your horse, call your vet.",
        ],
      },
      {
        heading: "Who else handles it",
        body: [
          "We use a small number of providers to run the service. They handle your information only on our behalf and to do that job:",
        ],
        list: [
          "Cloud hosting, where HCS’s servers and database run.",
          "Brevo, which sends and receives HCS’s emails (confirmations, support replies and reset codes).",
          "Google Firebase Cloud Messaging and Apple’s push notification service, which deliver notifications to your phone.",
        ],
      },
      {
        heading: "Who can see your horse’s footage",
        body: [
          "Your horse’s live view, recordings and reports are visible to you, signed in to your account, and to HCS staff who set up and support the service. Other members cannot see them. Video links are time-limited. We may disclose information if the law requires it.",
        ],
      },
      {
        heading: "How long we keep it",
        body: [
          "Camera recordings are kept for a limited time, normally 30 days, and then deleted. Your account, your horse’s daily reports and your messages are kept while your membership is active. When you ask us to delete your account, we delete it and the personal information tied to it, except what we must keep by law. Sign-in sessions expire after 30 days without use.",
        ],
      },
      {
        heading: "How we protect it",
        body: [
          "All traffic between the app, the website and our servers is encrypted. Passwords are stored as hashes. The sign-in token is kept in your phone’s secure storage, and on Android the app’s data is excluded from device backups. Members see only their own horses. No system is perfectly secure, but we work to keep yours safe, and we update the software regularly.",
        ],
      },
      {
        heading: "Your choices and rights",
        body: [
          `You can ask us to show you the information we hold about you, correct it, or delete your account and its data. You can do this by writing to ${EMAIL}, or by messaging Support in the app (Menu, then Support). You can turn off notifications in your phone’s settings at any time, and sign out in the app’s menu, which also stops notifications to that phone.`,
        ],
      },
      {
        heading: "Children",
        body: [
          "HCS is for horse owners and stable managers. It is not directed at children, and we do not knowingly collect information from them.",
        ],
      },
      {
        heading: "Changes to this policy",
        body: [
          "If we change this policy, we will update this page and its date. If a change matters to you, we will tell you in the app or by email.",
        ],
      },
    ],
  },
  ar: {
    title: "سياسة الخصوصية",
    updated: "آخر تحديث: 26 أكتوبر 2026",
    back: "العودة إلى HCS",
    nav: "سياسة الخصوصية",
    intro: [
      "تراقب HCS (Horse Care Solutions) حصانك عبر كاميرات الإسطبل وتخبرك بما حدث داخل تطبيق HCS. توضّح هذه الصفحة المعلومات التي يجمعها تطبيق HCS وموقعها وخدمتها، ولماذا، ومن يتعامل معها غيرنا، وما هي خياراتك.",
      `لأي سؤال عن هذه السياسة أو عن معلوماتك: ${EMAIL}.`,
    ],
    sections: [
      {
        heading: "ما الذي نجمعه",
        body: ["نجمع فقط ما تحتاجه الخدمة لتعمل."],
        list: [
          "حسابك: اسمك وبريدك الإلكتروني ولغتك وكلمة مرورك، ونحتفظ بها في صورة مشفّرة باتجاه واحد (hash) لا يستطيع أحد في HCS قراءتها. تنشئ HCS حسابات الأعضاء، فلا تُسجّل حسابًا بنفسك داخل التطبيق.",
          "حصانك وإسطبله: بيانات الحصان (الاسم والسلالة والعمر وما شابه) ومكان وقوفه.",
          "بيانات كاميرا الإسطبل: الفيديو من كاميرا إسطبل حصانك وما يرصده نظام الذكاء الاصطناعي لدينا فيه، مثل الأكل والشرب والاستلقاء ومغادرة الإسطبل ودخول الأشخاص (انظر «كيف يقرأ الذكاء الاصطناعي بث الكاميرا» أدناه). ومنها نُعدّ التقارير اليومية لحصانك. وقد تسجّل الكاميرا شخصًا موجودًا في الإسطبل.",
          "رسائلك: ما تكتبه في دردشة الدعم داخل التطبيق، وما ترسله عبر نموذج التواصل أو نموذج طلب العضوية في موقعنا (الاسم والبريد والموضوع والرسالة).",
          "بيانات الإشعارات: إن سمحت بالإشعارات، رمز يعرّف هاتفك لدى Google (أندرويد) أو Apple (آيفون) كي ترسل HCS تنبيهات عن حصانك.",
          "معلومات تقنية: عنوان الإنترنت (IP) ووقت الطلبات، ونستخدمها لحماية الخدمة والحدّ من إساءة الاستخدام، ورمز دخول على هاتفك يُبقيك مسجّلًا.",
        ],
      },
      {
        heading: "ما لا نفعله",
        body: [
          "لا نبيع معلوماتك، ولا نعرض إعلانات، ولا نتتبّعك عبر تطبيقات أو مواقع أخرى، وليس في تطبيق HCS أدوات إعلانات أو تحليلات. ولا يطلب التطبيق موقعك أو جهات اتصالك أو صورك أو الكاميرا أو الميكروفون.",
        ],
      },
      {
        heading: "كيف نستخدمها",
        list: [
          "لتسجيل دخولك وحماية حسابك.",
          "لنعرض لك البث المباشر لحصانك وتقاريره اليومية وتسجيلاته.",
          "لنرسل لك التنبيهات وردود دعم HCS.",
          "للرد على رسائلك، ولنرسل لك رمزًا بالبريد عند طلب إعادة تعيين كلمة المرور.",
          "للعناية بالخدمة: اكتشاف الأعطال ومنع إساءة الاستخدام وحفظ الأمان.",
        ],
        body: [],
      },
      {
        heading: "كيف يقرأ الذكاء الاصطناعي بث الكاميرا",
        body: [
          "تستخدم HCS نظام ذكاء اصطناعي (رؤية حاسوبية) يراقب البث القادم من كاميرا إسطبل حصانك ويتعلّم ما يفعله حصانك: هل هو واقف أم مستلقٍ، وهل يأكل أو يشرب أو يتحرك، وهل هو خارج إسطبله، ومتى يدخل شخص. ومن ذلك يُعدّ التقارير اليومية لحصانك ويرسل لك تنبيهات، مثل أن يبقى الحصان مستلقيًا مدة طويلة.",
        ],
        list: [
          "التحليل تلقائي ويعمل على خوادم HCS نفسها. ولا يُرسل البث إلى أي خدمة ذكاء اصطناعي خارجية.",
          "حين يدخل شخص إلى الإسطبل، يسجّل النظام فقط أن شخصًا كان هناك وكم بقي، ولا يتعرّف على هويته.",
          "هو أداة مساعدة للمراقبة وقد يخطئ، وليس تشخيصًا بيطريًا: إن كنت قلقًا على حصانك فاتصل بطبيبك البيطري.",
        ],
      },
      {
        heading: "من يتعامل معها غيرنا",
        body: [
          "نستعين بعدد قليل من مزوّدي الخدمة لتشغيل الخدمة. يتعاملون مع معلوماتك نيابةً عنا ولهذه المهمة فقط:",
        ],
        list: [
          "الاستضافة السحابية التي تعمل عليها خوادم HCS وقاعدة بياناتها.",
          "Brevo، التي ترسل رسائل HCS الإلكترونية وتستقبلها (التأكيدات وردود الدعم ورموز إعادة التعيين).",
          "خدمة Google Firebase Cloud Messaging وخدمة الإشعارات من Apple، وهما توصلان الإشعارات إلى هاتفك.",
        ],
      },
      {
        heading: "من يرى تسجيلات حصانك",
        body: [
          "البث المباشر لحصانك وتسجيلاته وتقاريره يراها أنت بعد تسجيل الدخول إلى حسابك، وفريق HCS الذي يجهّز الخدمة ويدعمها. ولا يراها الأعضاء الآخرون. وروابط الفيديو محدودة المدة. وقد نكشف معلومات إذا أوجب القانون ذلك.",
        ],
      },
      {
        heading: "كم نحتفظ بها",
        body: [
          "تُحفظ تسجيلات الكاميرا مدة محدودة، عادةً 30 يومًا، ثم تُحذف. أما حسابك وتقارير حصانك اليومية ورسائلك فتبقى ما دامت عضويتك فعّالة. وعند طلبك حذف حسابك نحذفه مع المعلومات الشخصية المرتبطة به، عدا ما يوجب القانون حفظه. وتنتهي جلسات الدخول بعد 30 يومًا دون استخدام.",
        ],
      },
      {
        heading: "كيف نحميها",
        body: [
          "كل ما يمرّ بين التطبيق والموقع وخوادمنا مشفّر. وتُحفظ كلمات المرور في صورة hash. ويُحفظ رمز الدخول في التخزين الآمن لهاتفك، وعلى أندرويد تُستثنى بيانات التطبيق من النسخ الاحتياطي للجهاز. ولا يرى الأعضاء إلا خيولهم. لا يوجد نظام آمن تمامًا، لكننا نعمل على حماية معلوماتك ونحدّث البرامج باستمرار.",
        ],
      },
      {
        heading: "خياراتك وحقوقك",
        body: [
          `يمكنك أن تطلب منا إطلاعك على المعلومات التي نحتفظ بها عنك، أو تصحيحها، أو حذف حسابك وبياناته. راسلنا على ${EMAIL}، أو اكتب إلى الدعم داخل التطبيق (القائمة ثم الدعم). ويمكنك إيقاف الإشعارات من إعدادات هاتفك في أي وقت، وتسجيل الخروج من قائمة التطبيق، وهذا يوقف الإشعارات عن ذلك الهاتف أيضًا.`,
        ],
      },
      {
        heading: "الأطفال",
        body: [
          "HCS مخصّصة لأصحاب الخيل ومديري الإسطبلات، وليست موجّهة للأطفال، ولا نجمع معلومات منهم عن علم.",
        ],
      },
      {
        heading: "تغييرات هذه السياسة",
        body: [
          "إذا غيّرنا هذه السياسة فسنحدّث هذه الصفحة وتاريخها. وإن كان التغيير مهمًا لك أخبرناك داخل التطبيق أو بالبريد.",
        ],
      },
    ],
  },
};
