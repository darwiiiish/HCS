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
 * What a horse's owner is told, as if the horse were writing to them: the
 * title names the horse and says what happened, one short line in its own
 * voice smiles about it. Each kind has several wordings, so the owner does
 * not read the same words every day ([variantOf]); the languages have as
 * many each, worded for their own readers rather than translated line by
 * line. In Arabic and Hebrew the horse speaks in the past tense, which is
 * the same for whoever reads it, and says nothing to the owner that would
 * need their gender. {name} is the horse; {day} the weekday a report is
 * about (in Hebrew "יום שלישי", so it takes no "יום" of its own).
 */
const WORDS: Record<Language, Record<PushKind, PushText[]>> = {
  en: {
    hydration: [
      { title: '{name}: Hydration 100% 💧', body: 'Drank every drop I needed today. Cheers!' },
      { title: '{name}: Water goal done 💧', body: 'Six whole minutes of sipping. Iconic.' },
      { title: "{name}: I'm fully hydrated 💧", body: 'Staying fresh for you. Bottoms up!' },
      { title: '{name}: 100% hydrated 💧', body: 'Hit the waterer like a pro today.' },
      { title: '{name}: Sip goal smashed 💧', body: "Water goal done. I'm glowing, honestly." },
    ],
    nutrition: [
      { title: '{name}: Nutrition 100% 🌾', body: 'I cleared my plate. Not a crumb left.' },
      { title: '{name}: Ate it all 🌾', body: "Hay today, gone today. You're welcome." },
      { title: '{name}: Food goal done 🌾', body: "A full day of eating. Chef's kiss." },
      { title: '{name}: 100% fed 🌾', body: 'Every last bite. Zero regrets.' },
      { title: '{name}: Plate cleared 🌾', body: 'Eating goal met. Seconds, maybe?' },
    ],
    activity: [
      { title: '{name}: Activity 100% 🏇', body: 'Goal smashed. I may have shown off.' },
      { title: '{name}: Legs stretched 🏇', body: 'Paddock conquered. Activity goal done.' },
      { title: '{name}: Workout done 🏇', body: 'Activity goal met. My fitness: enviable.' },
      { title: '{name}: 100% active 🏇', body: 'Did my laps in style today.' },
      { title: '{name}: Goal done, nap next 🏇', body: 'Activity at 100%. I earned my rest.' },
    ],
    care: [
      { title: '{name}: Care 100% ✨', body: 'Fully pampered. My mane looks great.' },
      { title: '{name}: Spa day done ✨', body: 'Every care visit done. I feel brand new.' },
      { title: '{name}: All groomed ✨', body: 'Brushed, checked, adored. Thank you!' },
      { title: '{name}: 100% pampered ✨', body: "Today's care plan, all done. Looking sharp." },
      { title: '{name}: VIP treatment ✨', body: 'All visits done. I could get used to this.' },
    ],
    report: [
      { title: '{name}: My {day} report is in 📋', body: 'I wrote up my whole day. Mostly hay.' },
      { title: '{name}: {day}, all written up 📋', body: 'Water, feed, activity, care. Have a read.' },
      { title: "{name}: Report's ready 📋", body: 'My {day}, minute by minute. Worth a look.' },
      { title: '{name}: Fresh report for you 📋', body: 'All about my {day}. Spoiler: hay.' },
      { title: '{name}: My diary for {day} 📋', body: 'One page, one horse, zero drama.' },
    ],
  },
  ar: {
    hydration: [
      { title: 'من {name}: ترطيب 100% 💧', body: 'شربت كل ما أحتاجه اليوم. في صحتك!' },
      { title: 'من {name}: هدف الماء تم 💧', body: 'ست دقائق من الرشفات. أداء أسطوري.' },
      { title: 'من {name}: ارتويت تمامًا 💧', body: 'حافظت على انتعاشي اليوم. بالهناء!' },
      { title: 'من {name}: شربت 100% 💧', body: 'زرت المشرب كالمحترفين اليوم.' },
      { title: 'من {name}: الماء؟ تم! 💧', body: 'هدف الماء تحقق. وأنا في قمة التألق.' },
    ],
    nutrition: [
      { title: 'من {name}: تغذية 100% 🌾', body: 'أنهيت طبقي. ولا فتات.' },
      { title: 'من {name}: أكلت كل شيء 🌾', body: 'تبن اليوم؟ اختفى تمامًا.' },
      { title: 'من {name}: هدف الأكل تم 🌾', body: 'يوم أكل كامل. لذيذ جدًا.' },
      { title: 'من {name}: شبعت 100% 🌾', body: 'حتى آخر لقمة. بلا ندم.' },
      { title: 'من {name}: الطبق نظيف 🌾', body: 'هدف الأكل تحقق. هل من مزيد؟' },
    ],
    activity: [
      { title: 'من {name}: نشاط 100% 🏇', body: 'حققت الهدف، وربما استعرضت قليلًا.' },
      { title: 'من {name}: مددت ساقيّ 🏇', body: 'غزوت الساحة. هدف النشاط تم.' },
      { title: 'من {name}: التمرين تم 🏇', body: 'هدف النشاط تحقق. لياقتي تُحسد.' },
      { title: 'من {name}: نشاط كامل 🏇', body: 'أنهيت جولاتي بأناقة اليوم.' },
      { title: 'من {name}: حان وقت الراحة 🏇', body: 'نشاطي 100%. استحققت راحتي.' },
    ],
    care: [
      { title: 'من {name}: عناية 100% ✨', body: 'دلال كامل. عُرفي في أبهى حال.' },
      { title: 'من {name}: يوم السبا تم ✨', body: 'كل زيارات العناية تمت. أشعر بالتجدد.' },
      { title: 'من {name}: تمشيط كامل ✨', body: 'مُشّطت وفُحصت ودُلّلت. شكرًا!' },
      { title: 'من {name}: دلال 100% ✨', body: 'خطة العناية اليوم اكتملت. وأبدو رائعًا.' },
      { title: 'من {name}: معاملة VIP ✨', body: 'كل الزيارات تمت. قد أعتاد على هذا.' },
    ],
    report: [
      { title: 'من {name}: تقرير {day} جاهز 📋', body: 'كتبت يومي كله. معظمه عن التبن.' },
      { title: 'من {name}: يومياتي جاهزة 📋', body: 'ماء وعلف ونشاط وعناية. كله هنا.' },
      { title: 'من {name}: تقريري جاهز 📋', body: 'يوم {day} دقيقة بدقيقة. يستحق النظرة.' },
      { title: 'من {name}: تقرير جديد 📋', body: 'كل شيء عن يوم {day}. تلميح: تبن.' },
      { title: 'من {name}: مذكرات {day} 📋', body: 'صفحة واحدة، حصان واحد، بلا دراما.' },
    ],
  },
  he: {
    hydration: [
      { title: 'מ-{name}: שתייה 100% 💧', body: 'שתיתי כל מה שהייתי צריך. לחיים!' },
      { title: 'מ-{name}: יעד המים הושג 💧', body: 'שש דקות של לגימות. אגדי.' },
      { title: 'מ-{name}: שתיתי מספיק 💧', body: 'נשארתי רענן היום. לבריאות!' },
      { title: 'מ-{name}: 100% שתייה 💧', body: 'ביקרתי בשוקת כמו מקצוען היום.' },
      { title: 'מ-{name}: מים? סגור! 💧', body: 'יעד המים הושג. אני זוהר, באמת.' },
    ],
    nutrition: [
      { title: 'מ-{name}: תזונה 100% 🌾', body: 'ניקיתי את הצלחת. אף פירור.' },
      { title: 'מ-{name}: אכלתי הכול 🌾', body: 'החציר של היום? נעלם.' },
      { title: 'מ-{name}: יעד האוכל הושג 🌾', body: 'יום אכילה מלא. נשיקת שף.' },
      { title: 'מ-{name}: שבע 100% 🌾', body: 'עד הביס האחרון. בלי חרטות.' },
      { title: 'מ-{name}: הצלחת נקייה 🌾', body: 'יעד האכילה הושג. יש עוד?' },
    ],
    activity: [
      { title: 'מ-{name}: פעילות 100% 🏇', body: 'השגתי את היעד, ואולי קצת השוויצתי.' },
      { title: 'מ-{name}: מתחתי רגליים 🏇', body: 'כבשתי את המכלאה. יעד הפעילות הושג.' },
      { title: 'מ-{name}: האימון הושלם 🏇', body: 'יעד הפעילות הושג. כושר מעורר קנאה.' },
      { title: 'מ-{name}: 100% פעיל 🏇', body: 'עשיתי את הסיבובים שלי בסטייל.' },
      { title: 'מ-{name}: זמן לנוח 🏇', body: 'פעילות 100%. הרווחתי את המנוחה.' },
    ],
    care: [
      { title: 'מ-{name}: טיפוח 100% ✨', body: 'פינוק מלא. הרעמה שלי מושלמת.' },
      { title: 'מ-{name}: יום ספא הושלם ✨', body: 'כל ביקורי הטיפול בוצעו. אני כמו חדש.' },
      { title: 'מ-{name}: טיפוח מלא ✨', body: 'הוברשתי, נבדקתי ופונקתי. תודה!' },
      { title: 'מ-{name}: מפונק 100% ✨', body: 'תוכנית הטיפול של היום הושלמה.' },
      { title: 'מ-{name}: יחס VIP ✨', body: 'כל הביקורים בוצעו. יכול להתרגל לזה.' },
    ],
    report: [
      { title: 'מ-{name}: הדוח ל{day} מוכן 📋', body: 'כתבתי את כל היום שלי. בעיקר חציר.' },
      { title: 'מ-{name}: היומן שלי מוכן 📋', body: 'מים, מזון, פעילות וטיפול. הכול כאן.' },
      { title: 'מ-{name}: הדוח שלי מוכן 📋', body: '{day}, דקה אחרי דקה. שווה הצצה.' },
      { title: 'מ-{name}: דוח חדש 📋', body: 'סיכום {day}. רמז: יש חציר.' },
      { title: 'מ-{name}: יומן {day} 📋', body: 'עמוד אחד, סוס אחד, אפס דרמה.' },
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

/**
 * Support's answer [text] to a member, under the name the app gives HCS
 * Support in their language; [text] is support's own words, as written.
 */
export function supportAnswerText(language: Language, text: string): PushText {
  const title = { en: 'HCS Support', ar: 'دعم HCS', he: 'תמיכת HCS' }[language];
  return { title, body: text };
}
