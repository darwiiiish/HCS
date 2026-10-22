import { Language } from '@prisma/client';
import { DateTime } from 'luxon';
import { VitalName } from '../days/day-summary';

/** A notification's words, in the member's language. */
export interface PushText {
  title: string;
  body: string;
}

/**
 * What a horse's owner is told, worded light but to the point: the title
 * says what happened, the body smiles about it. {name} is the horse;
 * {day} the weekday a report is about (in Hebrew
 * "יום שלישי", so it takes no "יום" of its own).
 */
const VITAL_FULL: Record<Language, Record<VitalName, PushText>> = {
  en: {
    hydration: {
      title: '{name} hit 100% hydration 💧',
      body: "A full day's drinking, done. Someone here takes staying hydrated very seriously.",
    },
    nutrition: {
      title: '{name} cleared the plate 🌾',
      body: "Nutrition is at 100%: a full day's eating, done with total dedication and zero table manners.",
    },
    activity: {
      title: "{name} smashed today's activity goal 🏇",
      body: 'Activity is at 100%. Legs well stretched, and very possibly some showing off.',
    },
    care: {
      title: '{name} has been fully pampered ✨',
      body: "Every care visit planned for today is done. Spa day complete; the mane looks fantastic.",
    },
  },
  ar: {
    hydration: {
      title: 'ترطيب {name} اكتمل 100% 💧',
      body: 'اكتمل وقت الشرب الكامل لليوم. هناك من يأخذ الترطيب بجدية تامة.',
    },
    nutrition: {
      title: 'تغذية {name} اكتملت 100% 🌾',
      body: 'يوم أكل كامل، بإخلاص تام ومن دون أي آداب للمائدة.',
    },
    activity: {
      title: 'نشاط {name} اكتمل 100% 🏇',
      body: 'تحقق هدف اليوم. هناك من مدّد ساقيه جيدًا… وربما استعرض قليلًا.',
    },
    care: {
      title: 'عناية {name} اكتملت 100% ✨',
      body: 'تمت كل زيارات العناية المخططة لليوم. انتهى يوم السبا، والعُرف يبدو رائعًا.',
    },
  },
  he: {
    hydration: {
      title: 'השתייה של {name} הגיעה ל-100% 💧',
      body: 'זמן השתייה המלא של היום הושלם. מישהו פה לוקח הידרציה ברצינות.',
    },
    nutrition: {
      title: 'התזונה של {name} הגיעה ל-100% 🌾',
      body: 'יום אכילה מלא, במסירות מלאה ובלי שום נימוסי שולחן.',
    },
    activity: {
      title: 'הפעילות של {name} הגיעה ל-100% 🏇',
      body: 'יעד הפעילות של היום הושג. הרגליים נמתחו כמו שצריך, וכנראה היה גם קצת שוויץ.',
    },
    care: {
      title: 'הטיפוח של {name} הגיע ל-100% ✨',
      body: 'כל ביקורי הטיפול שתוכננו להיום בוצעו. יום הספא הסתיים, והרעמה נראית מעולה.',
    },
  },
};

const REPORT_READY: Record<Language, PushText> = {
  en: {
    title: "{name}'s {day} report is ready 📋",
    body: "The whole day on one page: water, feed, activity and care. Spoiler: there's hay involved.",
  },
  ar: {
    title: 'تقرير {name} ليوم {day} جاهز 📋',
    body: 'اليوم كله في صفحة واحدة: الماء والعلف والنشاط والعناية. تنبيه: القصة فيها الكثير من التبن.',
  },
  he: {
    title: 'הדוח של {name} ל{day} מוכן 📋',
    body: 'כל היום בעמוד אחד: מים, מזון, פעילות וטיפול. ספוילר: יש בו הרבה חציר.',
  },
};

/** [horse] has filled [vital] to 100% today. */
export function vitalFullText(vital: VitalName, horse: string, language: Language): PushText {
  return fill(VITAL_FULL[language][vital], { name: horse });
}

/** [horse]'s report for [date] (YYYY-MM-DD) is filed. */
export function reportReadyText(horse: string, date: string, language: Language): PushText {
  const day = DateTime.fromISO(date).setLocale(language).toFormat('cccc');
  return fill(REPORT_READY[language], { name: horse, day });
}

function fill(text: PushText, values: Record<string, string>): PushText {
  const put = (s: string) => s.replace(/\{(\w+)\}/g, (all, key: string) => values[key] ?? all);
  return { title: put(text.title), body: put(text.body) };
}
