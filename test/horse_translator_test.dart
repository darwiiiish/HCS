import 'package:flutter_test/flutter_test.dart';
import 'package:hcs_app/controllers/horse_translator.dart';
import 'package:hcs_app/data/demo/demo_folio.dart';
import 'package:hcs_app/models/horse_report.dart';

void main() {
  group('HorseTranslator', () {
    // testWidgets for its fake clock: tester.pump moves the timers on.
    testWidgets('says lines now and later, then hushes, keeping a log', (
      tester,
    ) async {
      final translator = HorseTranslator();
      var changes = 0;
      translator.addListener(() => changes++);

      translator
        ..say('first')
        ..say('second', after: const Duration(seconds: 4))
        ..hushAfter(const Duration(seconds: 8));
      expect(translator.line, 'first');

      await tester.pump(const Duration(seconds: 4));
      expect(translator.line, 'second');
      expect(translator.history, ['second', 'first']);

      await tester.pump(const Duration(seconds: 4));
      expect(translator.line, isNull);
      expect(changes, 3);
      translator.dispose();
    });

    testWidgets('cancelPending drops queued lines but keeps what was said', (
      tester,
    ) async {
      final translator = HorseTranslator()
        ..say('first')
        ..say('second', after: const Duration(seconds: 1))
        ..cancelPending();

      await tester.pump(const Duration(seconds: 2));
      expect(translator.line, 'first');
      expect(translator.history, ['first']);

      translator.forgetHistory();
      expect(translator.history, isEmpty);
      translator.dispose();
    });
  });

  test('reportsInLastDays keeps the week ending today, newest first', () {
    final today = DateTime(2026, 10, 3);
    final folio = demoFolio(today, days: 10);

    final week = reportsInLastDays(folio, today: today, days: 7);

    expect(week, hasLength(7));
    expect(week.first.date, today);
    expect(week.last.date, DateTime(2026, 9, 27));
  });
}
