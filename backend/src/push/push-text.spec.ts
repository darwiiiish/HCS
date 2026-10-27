import { Language } from '@prisma/client';
import { DateTime } from 'luxon';
import {
  PushKind,
  reportReadyText,
  variantOf,
  VARIANTS,
  vitalFullText,
  wordingsOf,
} from './push-text';

const VITALS = ['hydration', 'nutrition', 'activity', 'care'] as const;
const KINDS: PushKind[] = [...VITALS, 'report'];
const LANGUAGES = Object.values(Language);

/** Every wording of every kind in [language], filled in for Saffron. */
function everything(language: Language) {
  return [
    ...VITALS.flatMap((v) =>
      [...Array(VARIANTS).keys()].map((i) => vitalFullText(v, 'Saffron', language, i)),
    ),
    ...[...Array(VARIANTS).keys()].map((i) =>
      reportReadyText('Saffron', '2026-10-21', language, i),
    ),
  ];
}

describe('push text', () => {
  it('has the same number of wordings for every kind in every language', () => {
    for (const language of LANGUAGES) {
      for (const kind of KINDS) expect(wordingsOf(kind, language)).toHaveLength(VARIANTS);
    }
    expect(VARIANTS).toBeGreaterThanOrEqual(5);
  });

  it('keeps every wording short, filled in, and different from the others', () => {
    for (const language of LANGUAGES) {
      const texts = everything(language);
      for (const { title, body } of texts) {
        expect(title).toContain('Saffron');
        expect(title + body).not.toMatch(/[{}]/);
        // Short enough to read at a glance on a lock screen.
        expect(title.length).toBeLessThan(40);
        expect(body.length).toBeGreaterThan(10);
        expect(body.length).toBeLessThan(50);
      }
      expect(new Set(texts.map((t) => t.title + t.body)).size).toBe(texts.length);
    }
  });

  it('is written by the horse: every title opens with who it is from', () => {
    const from = { en: 'Saffron: ', ar: 'من Saffron: ', he: 'מ-Saffron: ' };
    for (const language of LANGUAGES) {
      for (const { title } of everything(language)) {
        expect(title.startsWith(from[language])).toBe(true);
      }
    }
  });

  it('never repeats a wording on two days running', () => {
    for (const kind of KINDS) {
      let day = DateTime.fromISO('2026-01-01');
      let last = variantOf('horse-1', day.toISODate()!, kind);
      for (let i = 0; i < 400; i++) {
        day = day.plus({ days: 1 });
        const next = variantOf('horse-1', day.toISODate()!, kind);
        expect(next).not.toBe(last);
        expect(next).toBeGreaterThanOrEqual(0);
        expect(next).toBeLessThan(VARIANTS);
        last = next;
      }
    }
  });

  it('gives different horses different wordings on the same day', () => {
    const horses = ['a1', 'b2', 'c3', 'd4', 'e5', 'f6', 'g7', 'h8'];
    const used = new Set(horses.map((h) => variantOf(h, '2026-10-22', 'care')));
    expect(used.size).toBeGreaterThan(1);
  });

  it("names the report's weekday in the member's language", () => {
    // 2026-10-20 was a Tuesday.
    expect(reportReadyText('Saffron', '2026-10-20', Language.en).title).toBe(
      'Saffron: My Tuesday report is in 📋',
    );
    expect(reportReadyText('Saffron', '2026-10-20', Language.ar).title).toBe(
      'من Saffron: تقرير الثلاثاء جاهز 📋',
    );
    expect(reportReadyText('Saffron', '2026-10-20', Language.he).title).toBe(
      'מ-Saffron: הדוח ליום שלישי מוכן 📋',
    );
  });

  it('never says "club"', () => {
    for (const language of LANGUAGES) {
      const words = everything(language)
        .map((t) => t.title + t.body)
        .join(' ');
      expect(words).not.toMatch(/club|النادي|המועדון/i);
    }
  });
});
