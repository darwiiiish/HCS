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
  | 'longLieTitle' | 'longLieBody' | 'h' | 'min',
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
    longLieBody: 'Longer than usual. Please ask HCS to check on {name}.',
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
    longLieBody: 'أطول من المعتاد. يُرجى أن تطلب من فريق HCS الاطمئنان على {name}.',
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
    longLieBody: 'יותר מהרגיל. כדאי לבקש מצוות HCS לבדוק את {name}.',
    h: 'ש׳',
    min: 'ד׳',
  },
};

/** [day] (today's) as the app should show it to a member reading [language]. */
export function present(
  day: HorseDayDto,
  horseName: string,
  language: Language,
): Presentation {
  const w = WORDS[language] ?? WORDS.en;
  const fill = (text: string, values: Record<string, string>) =>
    text.replace(/\{(\w+)\}/g, (_, key: string) => values[key] ?? '');
  const span = (minutes: number) => {
    const h = Math.floor(minutes / 60);
    const m = Math.round(minutes % 60);
    return h ? `${h} ${w.h}${m ? ` ${m} ${w.min}` : ''}` : `${m} ${w.min}`;
  };

  const vision = day.vision;
  // Only what needs the owner to act: the dashboard carries no information
  // notices (out of the stall, a visitor, the camera AI quiet).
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
  const watching = !!vision?.watching;
  const out = watching && vision?.inStall === false;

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
