import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hcs_app/data/stable_update.dart';
import 'package:hcs_app/l10n/app_localizations.dart';
import 'package:hcs_app/models/horse_day.dart';
import 'package:hcs_app/models/vital_guide.dart';
import 'package:hcs_app/screens/horse_dashboard/sheets/care_sheet.dart';
import 'package:hcs_app/screens/horse_dashboard/sheets/goal_sheets.dart';
import 'package:hcs_app/services/vital_guides.dart';

import 'fixtures/fixture_auth_service.dart';
import 'fixtures/fixture_horse_day.dart';
import 'fixtures/fixture_stable_repository.dart';

/// Lets the sheet move on; a clip tile's spinner never settles.
Future<void> _settle(WidgetTester tester) async {
  for (var i = 0; i < 20; i++) {
    await tester.pump(const Duration(milliseconds: 50));
  }
}

VitalGuide _guide(
  String vital,
  List<String> names, {
  double target = 6,
  Map<String, String> why = const {},
}) => VitalGuide(
  vital: vital,
  target: target,
  unit: 'minutes',
  why: why,
  sources: [
    for (final name in names)
      VitalSource(
        name: name,
        url: 'https://doi.org/10.1000/$name',
        summary: {'en': '$name in English', 'ar': '', 'he': '$name בעברית'},
      ),
  ],
);

/// [sheet] over the app's guides, read from [repository] once signed in.
Future<VitalGuides> _pump(
  WidgetTester tester,
  FixtureStableRepository repository,
  Widget sheet, {
  Locale locale = const Locale('en'),
}) async {
  final auth = FixtureAuthService(delay: Duration.zero);
  final guides = VitalGuides(repository: repository, auth: auth)..start();
  addTearDown(guides.dispose);
  await tester.pumpWidget(
    VitalGuidesScope(
      guides: guides,
      child: MaterialApp(
        locale: locale,
        localizationsDelegates: AppLocalizations.localizationsDelegates,
        supportedLocales: AppLocalizations.supportedLocales,
        home: Scaffold(body: sheet),
      ),
    ),
  );
  final signedIn = auth.signIn(login: 'alice@hcs.test', password: 'pw');
  await tester.pump(auth.delay);
  await signedIn;
  await _settle(tester);
  return guides;
}

void main() {
  test('reads the vitals as the API sends them', () {
    final guide = VitalGuide.fromJson({
      'vital': 'hydration',
      'target': 8,
      'unit': 'minutes',
      'min': 1,
      'max': 120,
      'updatedAt': '2026-11-01T09:00:00.000Z',
      'sources': [
        {
          'name': 'Iowa State University Extension',
          'url':
              'https://www.extension.iastate.edu/equine/water-quality-horses',
          'summary': {
            'en': 'Five to six minutes.',
            'ar': '',
            'he': 'חמש עד שש דקות.',
          },
        },
      ],
    });
    expect(guide.target, 8);
    final source = guide.sources.single;
    expect(source.summaryIn('he'), 'חמש עד שש דקות.');
    // Left blank in Arabic: the English reads instead.
    expect(source.summaryIn('ar'), 'Five to six minutes.');
  });

  test("a change to the vitals reads every horse's day and reports again", () {
    const update = VitalsChanged();
    expect(update.touchesVitals, isTrue);
    expect(update.touchesDayOf('any-horse'), isTrue);
    expect(update.touchesReportsOf('any-horse'), isTrue);
    expect(const HorsesChanged().touchesVitals, isFalse);
  });

  testWidgets('a goal sheet lists the sources HCS set, and changes as an '
      'admin saves new ones', (tester) async {
    final repository = FixtureStableRepository()
      ..guides = [
        _guide('hydration', ['Study A']),
      ];
    await _pump(tester, repository, const DrinkingGoalSheet(goalSeconds: 480));
    expect(find.text('Why 8 minutes?'), findsOneWidget);
    expect(find.text('Study A'), findsOneWidget);
    expect(find.text('Study A in English'), findsOneWidget);
    // The app's own are replaced, not added to.
    expect(find.text('Iowa State University Extension'), findsNothing);

    repository.changeVitals([
      _guide('hydration', ['Study B', 'Study C']),
    ]);
    await _settle(tester);
    expect(find.text('Study A'), findsNothing);
    expect(find.text('Study B'), findsOneWidget);
    expect(find.text('Study C'), findsOneWidget);
  });

  testWidgets('in Hebrew, each source in Hebrew', (tester) async {
    final repository = FixtureStableRepository()
      ..guides = [
        _guide('hydration', ['Study A']),
      ];
    await _pump(
      tester,
      repository,
      const DrinkingGoalSheet(goalSeconds: 360),
      locale: const Locale('he'),
    );
    expect(find.text('Study A בעברית'), findsOneWidget);
  });

  testWidgets("until HCS's are read, the sources the app was built with", (
    tester,
  ) async {
    await _pump(
      tester,
      FixtureStableRepository(),
      const DrinkingGoalSheet(goalSeconds: 360),
    );
    expect(find.text('Iowa State University Extension'), findsOneWidget);
  });

  testWidgets('care explains its visits, with the sources HCS set for it', (
    tester,
  ) async {
    final repository = FixtureStableRepository()
      ..guides = [
        _guide('care', ['Groom guide'], target: 5),
      ];
    await _pump(tester, repository, CareSheet(day: kFixtureHorseDay));
    final visits = kFixtureHorseDay.care.scheduled;
    await tester.tap(find.byIcon(Icons.info_outline).first);
    await _settle(tester);
    expect(find.text('Why $visits visits?'), findsOneWidget);
    expect(find.text('Groom guide'), findsOneWidget);
  });

  group('the words above the sources', () {
    const stable = {
      'en': 'Every horse here drinks {goal} minutes.',
      'ar': 'كل خيل هنا تشرب {goal} دقائق.',
      'he': '',
    };

    testWidgets("are the stable's, with the goal in them, and change as an "
        'admin saves', (tester) async {
      final repository = FixtureStableRepository()
        ..guides = [
          _guide('hydration', ['Study A'], why: stable),
        ];
      await _pump(
        tester,
        repository,
        const DrinkingGoalSheet(goalSeconds: 480),
      );
      expect(find.text('Every horse here drinks 8 minutes.'), findsOneWidget);

      repository.changeVitals([
        _guide('hydration', ['Study A'], why: {'en': 'Now {goal}, as agreed.'}),
      ]);
      await _settle(tester);
      expect(find.text('Now 8, as agreed.'), findsOneWidget);
    });

    testWidgets("are the horse's own where it has them", (tester) async {
      final repository = FixtureStableRepository()
        ..guides = [
          _guide('hydration', ['Study A'], why: stable),
        ];
      await _pump(
        tester,
        repository,
        const DrinkingGoalSheet(
          goalSeconds: 300,
          note: {
            'en': 'Saffron drinks little: {goal} minutes.',
            'ar': '',
            'he': '',
          },
        ),
      );
      expect(find.text('Saffron drinks little: 5 minutes.'), findsOneWidget);
      expect(find.textContaining('Every horse here'), findsNothing);
    });

    testWidgets('are in the app language, or English where it is left empty', (
      tester,
    ) async {
      final repository = FixtureStableRepository()
        ..guides = [
          _guide('hydration', ['Study A'], why: stable),
        ];
      await _pump(
        tester,
        repository,
        const DrinkingGoalSheet(goalSeconds: 360),
        locale: const Locale('he'),
      );
      expect(find.text('Every horse here drinks 6 minutes.'), findsOneWidget);
    });

    testWidgets("are the app's own when HCS left them empty", (tester) async {
      final repository = FixtureStableRepository()
        ..guides = [
          _guide('hydration', ['Study A']),
        ];
      await _pump(
        tester,
        repository,
        const DrinkingGoalSheet(goalSeconds: 360),
      );
      expect(
        find.textContaining('Horses drink in short bouts'),
        findsOneWidget,
      );
    });

    test("the horse's own come with its day", () {
      final day = HorseDay.fromJson({
        'wellness': 0,
        'hydration': {'target': 30, 'events': []},
        'nutrition': {'consumed': 0, 'ration': 10, 'feeds': []},
        'activity': {'score': 0, 'goalHours': 4, 'sessions': []},
        'care': {'groom': '', 'scheduled': 2, 'entries': []},
        'behaviour': [],
        'goalNotes': {
          'care': {'en': 'Two grooms a day.', 'ar': 'سائسان يوميًا.', 'he': ''},
        },
      });
      expect(day.goalNotes['care']!['ar'], 'سائسان يوميًا.');
      expect(day.goalNotes['hydration'], isNull);
    });
  });
}
