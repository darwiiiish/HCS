import { Language } from '@prisma/client';
import { DateTime } from 'luxon';
import { VitalName } from '../days/day-summary';

/** A notification's words, in the member's language. */
export interface PushText {
  title: string;
  body: string;
}

/** What a notification is about: one of the four vitals, or a report. */
export type PushKind = VitalName | 'report';

/**
 * What a horse's owner is told, short and light: the title says what
 * happened, one line smiles about it. Each kind has several wordings, so
 * the owner does not read the same words every day ([variantOf]); the
 * languages have as many each, but are worded for their own readers, not
 * translated line by line. {name} is the horse; {day} the weekday a report
 * is about (in Hebrew "יום שלישי", so it takes no "יום" of its own).
 */
const WORDS: Record<Language, Record<PushKind, PushText[]>> = {
  en: {
    hydration: [
      { title: '{name} hit 100% hydration 💧', body: 'Water goal done. Cheers!' },
      { title: 'Hydration: 100% for {name} 💧', body: 'Every sip counted. Bottoms up!' },
      { title: '{name} is fully hydrated 💧', body: "Today's water goal, done and dusted." },
      { title: '100% hydration for {name} 💧', body: 'Drank like a pro. Stayed classy.' },
      { title: '{name} nailed hydration 💧', body: 'Water goal reached. Glowing, frankly.' },
    ],
    nutrition: [
      { title: '{name} hit 100% nutrition 🌾', body: 'Plate cleared. Not a crumb left.' },
      { title: 'Nutrition: 100% for {name} 🌾', body: 'Hay today, gone today.' },
      { title: '{name} ate like a champion 🌾', body: "A full day's eating. Chef's kiss." },
      { title: '100% nutrition for {name} 🌾', body: 'Every last bite. Zero regrets.' },
      { title: '{name} finished the menu 🌾', body: 'Eating goal met. Seconds, anyone?' },
    ],
    activity: [
      { title: '{name} hit 100% activity 🏇', body: 'Goal smashed. Showing off likely.' },
      { title: 'Activity: 100% for {name} 🏇', body: 'Legs stretched. Paddock conquered.' },
      { title: "{name} crushed today's activity 🏇", body: 'Goal met. Fitness level: enviable.' },
      { title: '100% activity for {name} 🏇', body: "Today's goal done, with style." },
      { title: '{name} earned a lazy evening 🏇', body: 'Activity goal met. Rest well earned.' },
    ],
    care: [
      { title: '{name} hit 100% care ✨', body: 'Fully pampered. The mane looks great.' },
      { title: 'Care: 100% for {name} ✨', body: 'Every visit done. Spa day complete.' },
      { title: '{name} is fully pampered ✨', body: 'All care visits done. Looking sharp.' },
      { title: '100% care for {name} ✨', body: 'Groomed, checked, adored. All done.' },
      { title: '{name} got the VIP treatment ✨', body: "Today's care plan, fully done." },
    ],
    report: [
      { title: "{name}'s {day} report is ready 📋", body: 'The whole day on one page. Hay features heavily.' },
      { title: '{day} report: {name} 📋', body: 'Fresh off the press. Spoiler: hay.' },
      { title: "{name}'s {day}, all written up 📋", body: 'Water, feed, activity, care. Read on.' },
      { title: 'New report for {name} 📋', body: '{day}, minute by minute. Worth a look.' },
      { title: "{name}'s {day} recap is in 📋", body: 'One page, one horse, zero drama.' },
    ],
  },
  ar: {
    hydration: [
      { title: 'ترطيب {name} 100% 💧', body: 'هدف الماء تحقق. في صحتك!' },
      { title: '{name}: ترطيب كامل 💧', body: 'كل رشفة كانت في محلها.' },
      { title: '100% ترطيب لـ{name} 💧', body: 'هدف الماء اكتمل بأناقة.' },
      { title: 'اكتمل ترطيب {name} 💧', body: 'شُرب اليوم بمستوى المحترفين.' },
      { title: 'ترطيب {name} في القمة 💧', body: 'هدف الماء تحقق. بالهناء!' },
    ],
    nutrition: [
      { title: 'تغذية {name} 100% 🌾', body: 'الطبق نظيف تمامًا. ولا فتات.' },
      { title: '{name}: تغذية كاملة 🌾', body: 'تبن اليوم؟ اختفى تمامًا.' },
      { title: '100% تغذية لـ{name} 🌾', body: 'يوم أكل كامل. بالهناء والشفاء!' },
      { title: 'اكتملت تغذية {name} 🌾', body: 'حتى آخر لقمة. بلا ندم.' },
      { title: 'تغذية {name} في القمة 🌾', body: 'هدف الأكل تحقق. من يطلب المزيد؟' },
    ],
    activity: [
      { title: 'نشاط {name} 100% 🏇', body: 'الهدف تحقق، مع قليل من الاستعراض.' },
      { title: '{name}: نشاط كامل 🏇', body: 'سيقان ممدودة وساحة مفتوحة.' },
      { title: '100% نشاط لـ{name} 🏇', body: 'هدف اليوم تحقق بأسلوب.' },
      { title: 'اكتمل نشاط {name} 🏇', body: 'حان وقت مساء هادئ ومستحق.' },
      { title: 'نشاط {name} في القمة 🏇', body: 'الهدف تحقق. لياقة تُحسد عليها.' },
    ],
    care: [
      { title: 'عناية {name} 100% ✨', body: 'دلال كامل. والعُرف في أبهى حال.' },
      { title: '{name}: عناية كاملة ✨', body: 'كل الزيارات تمت. يوم سبا مثالي.' },
      { title: '100% عناية لـ{name} ✨', body: 'تمشيط وفحص ودلال. كله تم.' },
      { title: 'اكتملت عناية {name} ✨', body: 'خطة العناية لليوم اكتملت.' },
      { title: 'عناية {name} في القمة ✨', body: 'معاملة كبار الشخصيات، بلا نقص.' },
    ],
    report: [
      { title: 'تقرير {name} ليوم {day} جاهز 📋', body: 'اليوم كله في صفحة واحدة. البطولة للتبن.' },
      { title: 'تقرير {day}: {name} 📋', body: 'طازج من المطبعة. تلميح: فيه تبن.' },
      { title: '{name}: ملخص {day} جاهز 📋', body: 'ماء وعلف ونشاط وعناية. تفضّل.' },
      { title: 'تقرير جديد لـ{name} 📋', body: 'يوم {day} دقيقة بدقيقة. يستحق النظرة.' },
      { title: 'ملخص {day} لـ{name} وصل 📋', body: 'صفحة واحدة، حصان واحد، بلا دراما.' },
    ],
  },
  he: {
    hydration: [
      { title: 'השתייה של {name}: 100% 💧', body: 'יעד המים הושג. לחיים!' },
      { title: '{name}: שתייה מלאה 💧', body: 'כל לגימה נספרה. לבריאות!' },
      { title: '100% שתייה ל-{name} 💧', body: 'יעד המים הושלם בסטייל.' },
      { title: 'השתייה של {name} הושלמה 💧', body: 'שתייה ברמה מקצועית היום.' },
      { title: '{name} בשיא ההידרציה 💧', body: 'יעד המים הושג. זוהר, בכנות.' },
    ],
    nutrition: [
      { title: 'התזונה של {name}: 100% 🌾', body: 'הצלחת נקייה. אף פירור.' },
      { title: '{name}: תזונה מלאה 🌾', body: 'החציר של היום? נעלם.' },
      { title: '100% תזונה ל-{name} 🌾', body: 'יום אכילה מלא. בתיאבון!' },
      { title: 'התזונה של {name} הושלמה 🌾', body: 'עד הביס האחרון. בלי חרטות.' },
      { title: '{name} בשיא התזונה 🌾', body: 'יעד האכילה הושג. מישהו רוצה עוד?' },
    ],
    activity: [
      { title: 'הפעילות של {name}: 100% 🏇', body: 'היעד הושג, עם קצת שוויץ.' },
      { title: '{name}: פעילות מלאה 🏇', body: 'רגליים מתוחות, המכלאה נכבשה.' },
      { title: '100% פעילות ל-{name} 🏇', body: 'יעד היום הושג, בסטייל.' },
      { title: 'הפעילות של {name} הושלמה 🏇', body: 'ערב רגוע? מגיע ביושר.' },
      { title: '{name} בשיא הכושר 🏇', body: 'יעד הפעילות הושג. כושר מעורר קנאה.' },
    ],
    care: [
      { title: 'הטיפוח של {name}: 100% ✨', body: 'פינוק מלא. הרעמה מושלמת.' },
      { title: '{name}: טיפוח מלא ✨', body: 'כל הביקורים בוצעו. יום ספא מושלם.' },
      { title: '100% טיפוח ל-{name} ✨', body: 'הוברש, נבדק, פונק. הכול בוצע.' },
      { title: 'הטיפוח של {name} הושלם ✨', body: 'תוכנית הטיפול של היום הושלמה.' },
      { title: 'יחס VIP ל-{name} ✨', body: 'שום פרט לא נשכח היום.' },
    ],
    report: [
      { title: 'הדוח של {name} ל{day} מוכן 📋', body: 'כל היום בעמוד אחד. החציר בתפקיד הראשי.' },
      { title: 'דוח {day}: {name} 📋', body: 'טרי מהדפוס. רמז: יש חציר.' },
      { title: 'הסיכום של {name} מוכן 📋', body: '{day}, דקה אחרי דקה. שווה הצצה.' },
      { title: 'דוח חדש ל-{name} 📋', body: 'מים, מזון, פעילות וטיפול. לקריאה.' },
      { title: 'סיכום {day} של {name} הגיע 📋', body: 'עמוד אחד, סוס אחד, אפס דרמה.' },
    ],
  },
};

/** How many wordings each kind has, in every language. */
export const VARIANTS = WORDS.en.hydration.length;

/**
 * Which wording [horseId]'s notification of [kind] about [date] (YYYY-MM-DD)
 * gets: the next one each day, so it never repeats on two days running, and
 * starting at a different one for each horse and kind.
 */
export function variantOf(horseId: string, date: string, kind: PushKind): number {
  const day = Math.floor(Date.parse(`${date}T00:00:00Z`) / 86_400_000);
  let hash = 0;
  for (const c of `${horseId}:${kind}`) hash = (hash * 31 + c.charCodeAt(0)) >>> 0;
  return (day + hash) % VARIANTS;
}

/** [horse] has filled [vital] to 100% today, in wording [variant]. */
export function vitalFullText(
  vital: VitalName,
  horse: string,
  language: Language,
  variant = 0,
): PushText {
  return fill(pick(WORDS[language][vital], variant), { name: horse });
}

/** [horse]'s report for [date] (YYYY-MM-DD) is filed, in wording [variant]. */
export function reportReadyText(
  horse: string,
  date: string,
  language: Language,
  variant = 0,
): PushText {
  const day = DateTime.fromISO(date).setLocale(language).toFormat('cccc');
  return fill(pick(WORDS[language].report, variant), { name: horse, day });
}

/** Every wording of [kind] in [language], for tests and previews. */
export function wordingsOf(kind: PushKind, language: Language): readonly PushText[] {
  return WORDS[language][kind];
}

function pick(texts: PushText[], variant: number): PushText {
  return texts[((variant % texts.length) + texts.length) % texts.length];
}

function fill(text: PushText, values: Record<string, string>): PushText {
  const put = (s: string) => s.replace(/\{(\w+)\}/g, (all, key: string) => values[key] ?? all);
  return { title: put(text.title), body: put(text.body) };
}
