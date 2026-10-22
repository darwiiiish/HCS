import { Language } from '@prisma/client';
import { DateTime } from 'luxon';
import { VitalName } from '../days/day-summary';

/** A notification's words, in the member's language. */
export interface PushText {
  title: string;
  body: string;
}

/**
 * What a horse's owner is told, short and light: the title says what
 * happened, one line smiles about it. {name} is the horse; {day} the
 * weekday a report is about (in Hebrew "יום שלישי", so it takes no "יום"
 * of its own).
 */
const VITAL_FULL: Record<Language, Record<VitalName, PushText>> = {
  en: {
    hydration: { title: '{name} hit 100% hydration 💧', body: 'Water goal done. Cheers!' },
    nutrition: { title: '{name} hit 100% nutrition 🌾', body: 'Plate cleared. Not a crumb left.' },
    activity: { title: '{name} hit 100% activity 🏇', body: 'Goal smashed. Showing off likely.' },
    care: { title: '{name} hit 100% care ✨', body: 'Fully pampered. The mane looks great.' },
  },
  ar: {
    hydration: { title: 'ترطيب {name} 100% 💧', body: 'هدف الماء تحقق. في صحتك!' },
    nutrition: { title: 'تغذية {name} 100% 🌾', body: 'الطبق نظيف تمامًا. ولا فتات.' },
    activity: { title: 'نشاط {name} 100% 🏇', body: 'الهدف تحقق، مع قليل من الاستعراض.' },
    care: { title: 'عناية {name} 100% ✨', body: 'دلال كامل. والعُرف في أبهى حال.' },
  },
  he: {
    hydration: { title: 'השתייה של {name}: 100% 💧', body: 'יעד המים הושג. לחיים!' },
    nutrition: { title: 'התזונה של {name}: 100% 🌾', body: 'הצלחת נקייה. אף פירור.' },
    activity: { title: 'הפעילות של {name}: 100% 🏇', body: 'היעד הושג, עם קצת שוויץ.' },
    care: { title: 'הטיפוח של {name}: 100% ✨', body: 'פינוק מלא. הרעמה מושלמת.' },
  },
};

const REPORT_READY: Record<Language, PushText> = {
  en: { title: "{name}'s {day} report is ready 📋", body: 'The whole day on one page. Hay features heavily.' },
  ar: { title: 'تقرير {name} ليوم {day} جاهز 📋', body: 'اليوم كله في صفحة واحدة. البطولة للتبن.' },
  he: { title: 'הדוח של {name} ל{day} מוכן 📋', body: 'כל היום בעמוד אחד. החציר בתפקיד הראשי.' },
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
