import { Language } from '@prisma/client';
import { HorseDayDto } from './day-summary';

/**
 * What the app shows about a horse right now, worded by the server in the
 * member's language. The app draws it as it comes, so a new detection the
 * AI learns needs a server change only, never an app release.
 */
export interface Presentation {
  /** The line over the live camera ("Standing", "Eating"); null for the app's own. */
  live: string | null;
  notices: Notice[];
}

export interface Notice {
  /** alert: act now; warn: something is off; info: good to know. */
  tone: 'alert' | 'warn' | 'info';
  title: string;
  body: string;
}

type Words = Record<
  | 'standing' | 'lying' | 'rolling' | 'eating' | 'drinking' | 'out'
  | 'longLieTitle' | 'longLieBody' | 'outTitle' | 'outBody' | 'visitorTitle' | 'visitorBody'
  | 'offlineTitle' | 'offlineBody' | 'awayTitle' | 'h' | 'min',
  string
>;

const WORDS: Record<Language, Words> = {
  en: {
    standing: 'Standing',
    lying: 'Lying down',
    rolling: 'Rolling',
    eating: 'Eating',
    drinking: 'Drinking',
    out: 'Out of the stall',
    longLieTitle: 'Lying down for {d}',
    longLieBody: 'Longer than usual. Please ask the club to check on {name}.',
    outTitle: 'Out of the stall',
    outBody: '{name} left the stall at {t}.',
    visitorTitle: 'Someone is in the stall',
    visitorBody: 'The camera sees a person with {name} now.',
    offlineTitle: 'Camera AI offline',
    offlineBody: 'Not heard from since {t}. What you see may be out of date.',
    awayTitle: 'In and out today',
    h: 'h',
    min: 'min',
  },
  ar: {
    standing: 'واقف',
    lying: 'مستلقٍ',
    rolling: 'يتمرّغ',
    eating: 'يأكل',
    drinking: 'يشرب',
    out: 'خارج المربط',
    longLieTitle: 'مستلقٍ منذ {d}',
    longLieBody: 'أطول من المعتاد. يُرجى أن يطلب من النادي الاطمئنان على {name}.',
    outTitle: 'خارج المربط',
    outBody: 'خرج {name} من المربط الساعة {t}.',
    visitorTitle: 'يوجد شخص في المربط',
    visitorBody: 'ترى الكاميرا شخصًا مع {name} الآن.',
    offlineTitle: 'ذكاء الكاميرا متوقف',
    offlineBody: 'لم يصل منه شيء منذ {t}. قد لا يكون ما تراه محدّثًا.',
    awayTitle: 'الدخول والخروج اليوم',
    h: 'س',
    min: 'د',
  },
  he: {
    standing: 'עומד',
    lying: 'שוכב',
    rolling: 'מתגלגל',
    eating: 'אוכל',
    drinking: 'שותה',
    out: 'מחוץ לתא',
    longLieTitle: 'שוכב כבר {d}',
    longLieBody: 'יותר מהרגיל. כדאי לבקש מהמועדון לבדוק את {name}.',
    outTitle: 'מחוץ לתא',
    outBody: '{name} יצא מהתא בשעה {t}.',
    visitorTitle: 'יש מישהו בתא',
    visitorBody: 'המצלמה רואה אדם עם {name} עכשיו.',
    offlineTitle: 'הבינה של המצלמה מנותקת',
    offlineBody: 'אין ממנה עדכון מאז {t}. ייתכן שהמידע אינו עדכני.',
    awayTitle: 'כניסות ויציאות היום',
    h: 'ש׳',
    min: 'ד׳',
  },
};

/** [day] (today's) as the app should show it to a member reading [language]. */
export function present(
  day: HorseDayDto,
  horseName: string,
  language: Language,
  timeZone: string,
): Presentation {
  const w = WORDS[language] ?? WORDS.en;
  const fill = (text: string, values: Record<string, string>) =>
    text.replace(/\{(\w+)\}/g, (_, key: string) => values[key] ?? '');
  const clock = (iso: string) =>
    new Intl.DateTimeFormat(language, { hour: '2-digit', minute: '2-digit', timeZone }).format(new Date(iso));
  const span = (minutes: number) => {
    const h = Math.floor(minutes / 60);
    const m = Math.round(minutes % 60);
    return h ? `${h} ${w.h}${m ? ` ${m} ${w.min}` : ''}` : `${m} ${w.min}`;
  };

  const vision = day.vision;
  const notices: Notice[] = [];
  for (const alert of day.alerts) {
    if (alert.kind === 'long_lie') {
      notices.push({
        tone: 'alert',
        title: fill(w.longLieTitle, { d: span(alert.minutes) }),
        body: fill(w.longLieBody, { name: horseName }),
      });
    }
  }
  if (vision && !vision.watching && vision.lastSeenAt) {
    notices.push({
      tone: 'warn',
      title: w.offlineTitle,
      body: fill(w.offlineBody, { t: clock(vision.lastSeenAt) }),
    });
  }
  const watching = !!vision?.watching;
  const out = watching && vision?.inStall === false;
  if (out) {
    // The spell still going started when the camera last saw the horse.
    const since = day.behaviour.at(-1)?.at ?? vision?.lastSeenAt;
    notices.push({
      tone: 'info',
      title: w.outTitle,
      body: since ? fill(w.outBody, { name: horseName, t: clock(since) }) : '',
    });
  }
  if (watching && vision?.person) {
    notices.push({ tone: 'info', title: w.visitorTitle, body: fill(w.visitorBody, { name: horseName }) });
  }
  if (day.away.length) {
    notices.push({
      tone: 'info',
      title: w.awayTitle,
      body: [...day.away]
        .reverse()
        .map((a) => `${clock(a.at)}–${clock(a.until)} (${span(a.minutes)})`)
        .join(' · '),
    });
  }

  let live: string | null = null;
  if (watching) {
    const posture = day.behaviour.at(-1)?.kind;
    live = out
      ? w.out
      : vision?.doing === 'eating'
        ? w.eating
        : vision?.doing === 'drinking'
          ? w.drinking
          : posture === 'lying_down'
            ? w.lying
            : posture === 'rolling'
              ? w.rolling
              : posture === 'standing'
                ? w.standing
                : null;
  }
  return { live, notices };
}
