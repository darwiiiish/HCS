import { Language } from '@prisma/client';
import { reportReadyText, vitalFullText } from './push-text';

describe('push text', () => {
  it('names the horse and the vital in every language', () => {
    for (const language of Object.values(Language)) {
      for (const vital of ['hydration', 'nutrition', 'activity', 'care'] as const) {
        const { title, body } = vitalFullText(vital, 'Saffron', language);
        expect(title).toContain('Saffron');
        expect(title + body).not.toMatch(/[{}]/);
        // Short enough to read at a glance on a lock screen.
        expect(title.length).toBeLessThan(40);
        expect(body.length).toBeGreaterThan(10);
        expect(body.length).toBeLessThan(50);
      }
    }
  });

  it("names the report's weekday in the member's language", () => {
    // 2026-10-20 was a Tuesday.
    expect(reportReadyText('Saffron', '2026-10-20', Language.en).title).toBe(
      "Saffron's Tuesday report is ready 📋",
    );
    expect(reportReadyText('Saffron', '2026-10-20', Language.ar).title).toBe(
      'تقرير Saffron ليوم الثلاثاء جاهز 📋',
    );
    expect(reportReadyText('Saffron', '2026-10-20', Language.he).title).toBe(
      'הדוח של Saffron ליום שלישי מוכן 📋',
    );
  });

  it('never says "club"', () => {
    for (const language of Object.values(Language)) {
      const words = [
        ...(['hydration', 'nutrition', 'activity', 'care'] as const).map((v) => vitalFullText(v, 'X', language)),
        reportReadyText('X', '2026-10-20', language),
      ]
        .map((t) => t.title + t.body)
        .join(' ');
      expect(words).not.toMatch(/club|النادي|המועדון/i);
    }
  });
});
