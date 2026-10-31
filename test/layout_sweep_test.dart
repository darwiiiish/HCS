import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hcs_app/l10n/app_localizations.dart';
import 'package:hcs_app/l10n/labels.dart';
import 'package:hcs_app/models/app_language.dart';
import 'package:hcs_app/models/member.dart';
import 'package:hcs_app/screens/daily_report_screen.dart';
import 'package:hcs_app/screens/horse_dashboard_screen.dart';
import 'package:hcs_app/screens/horse_reports_screen.dart';
import 'package:hcs_app/screens/support_chat_screen.dart';
import 'package:hcs_app/screens/login_screen.dart';
import 'package:hcs_app/screens/horse_selection_screen.dart';
import 'package:hcs_app/screens/horse_dashboard/vital_grid.dart';
import 'package:hcs_app/screens/horse_selection/enter_stall_button.dart';
import 'package:hcs_app/screens/reports/report_feed.dart';
import 'package:hcs_app/widgets/app_nav_bar.dart';
import 'package:hcs_app/screens/horse_dashboard/dashboard_chrome.dart';

import '../integration_test/support/journey.dart';

/// Every screen a member reaches, at the phone sizes, font sizes and
/// languages members really have: a screen that does not fit throws an
/// overflow, and that fails the walk. Phones set their font size in their
/// own settings, up to twice the usual, and the app must stay usable.
void main() {
  setUpAll(keepPhonePreferences);
  tearDownAll(restorePhonePreferences);

  // With the notch (or status bar) and home indicator each really has, which
  // the app keeps clear of, scaled up or not (see ScreenScale).
  const phones = <(String, Size, EdgeInsets)>[
    ('320x568 small phone', Size(320, 568), EdgeInsets.zero),
    ('360x640 older Android', Size(360, 640), EdgeInsets.zero),
    ('360x780 common Android', Size(360, 780), EdgeInsets.zero),
    ('361x794 Android', Size(361, 794), EdgeInsets.only(top: 40, bottom: 16)),
    ('375x667 iPhone SE', Size(375, 667), EdgeInsets.only(top: 20)),
    ('393x852 iPhone', Size(393, 852), EdgeInsets.only(top: 59, bottom: 34)),
    (
      '440x956 iPhone Pro Max',
      Size(440, 956),
      EdgeInsets.only(top: 62, bottom: 34),
    ),
    ('412x915 large Android', Size(412, 915), EdgeInsets.zero),
    ('600x960 foldable / small tablet', Size(600, 960), EdgeInsets.zero),
    ('800x1280 tablet', Size(800, 1280), EdgeInsets.zero),
    (
      '744x1133 iPad mini',
      Size(744, 1133),
      EdgeInsets.only(top: 24, bottom: 20),
    ),
    ('820x1180 iPad', Size(820, 1180), EdgeInsets.only(top: 24, bottom: 20)),
    (
      '1032x1376 iPad Pro',
      Size(1032, 1376),
      EdgeInsets.only(top: 24, bottom: 20),
    ),
  ];
  const scales = [1.0, 1.3, 2.0];

  for (final (name, size, insets) in phones) {
    for (final scale in scales) {
      testWidgets('English · $name · text ×$scale', (tester) async {
        await _walk(tester, size, insets, scale, AppLanguage.english);
      });
    }
  }

  // The right-to-left languages, where a layout most often goes wrong.
  for (final language in [AppLanguage.arabic, AppLanguage.hebrew]) {
    for (final (name, size, insets) in [phones[0], phones[5], phones[11]]) {
      for (final scale in [1.0, 2.0]) {
        testWidgets('${language.code} · $name · text ×$scale', (tester) async {
          await _walk(tester, size, insets, scale, language);
        });
      }
    }
  }
}

Future<void> _walk(
  WidgetTester tester,
  Size size,
  EdgeInsets insets,
  double scale,
  AppLanguage language,
) async {
  final problems = <String>[];
  final l = lookupAppLocalizations(language.locale);

  // The details of each error, which say which widget it was.
  final details = <FlutterErrorDetails>[];
  final previous = FlutterError.onError;
  FlutterError.onError = (d) {
    details.add(d);
    previous?.call(d);
  };

  String where(FlutterErrorDetails d) {
    final lines = d.toString().split('\n');
    final at = lines.indexWhere((s) => s.contains('error-causing widget'));
    final place = at < 0
        ? ''
        : lines
              .skip(at + 1)
              .take(4)
              .map((s) => s.trim().replaceAll(RegExp(r'^.*lib[\/]'), ''))
              .join(' ');
    return place;
  }

  Future<void> check(String step) async {
    for (var i = 0; i < 5; i++) {
      final error = tester.takeException();
      if (error == null) return;
      final first = '$error'.split('\n').first;
      final d = details.isEmpty ? null : details.removeAt(0);
      problems.add('$step: $first [${d == null ? '?' : where(d)}]');
    }
  }

  Future<void> shape() async {
    tester.view
      ..devicePixelRatio = 2
      ..physicalSize = size * 2
      ..padding = FakeViewPadding(
        top: insets.top * 2,
        bottom: insets.bottom * 2,
      )
      ..viewPadding = FakeViewPadding(
        top: insets.top * 2,
        bottom: insets.bottom * 2,
      );
    tester.platformDispatcher.textScaleFactorTestValue = scale;
    addTearDown(() {
      tester.view.reset();
      tester.platformDispatcher.clearTextScaleFactorTestValue();
    });
    await settle(tester, const Duration(milliseconds: 500));
  }

  Future<void> goBack() async {
    tester.state<NavigatorState>(find.byType(Navigator).first).pop();
    await settle(tester, const Duration(milliseconds: 600));
  }

  Future<void> scrollThrough(String step) async {
    final scrollable = find.byType(Scrollable).hitTestable();
    if (scrollable.evaluate().isEmpty) return;
    for (var i = 0; i < 4; i++) {
      await tester.drag(scrollable.first, const Offset(0, -400));
      await settle(tester, const Duration(milliseconds: 300));
      await check('$step (scrolled ${i + 1})');
    }
  }

  // 1 · the portal and its two sheets.
  await launch(tester, remembered: false, language: language);
  await shape();
  await check('portal');
  expect(find.byType(LoginPage), findsOneWidget, reason: 'the portal opened');
  await press(tester, find.text(l.requestAccess));
  await check('request access sheet');
  await goBack();
  await press(tester, find.text(l.forgotPassword));
  await check('forgot password sheet');
  await goBack();

  // 2 · the stable, and the menu with its sheets.
  await launch(
    tester,
    member: Member(
      id: polyglotMember.id,
      email: polyglotMember.email,
      fullName: polyglotMember.fullName,
      languages: everyLanguage,
      language: language,
    ),
    language: language,
  );
  await shape();
  await check('stable');
  expect(find.byType(HorseSelectionScreen), findsOneWidget);
  final chevrons = find.byIcon(Icons.chevron_right);
  if (chevrons.evaluate().isNotEmpty) {
    await press(tester, chevrons.first);
    await check('stable, next horse');
  }
  for (final (item, step) in [
    (l.drawerProfile, 'profile sheet'),
    (l.drawerLanguage, 'language sheet'),
    (l.drawerAppearance, 'appearance sheet'),
  ]) {
    await openMenu(tester);
    await check('menu');
    await press(tester, find.text(item));
    await check(step);
    await goBack();
  }
  await openMenu(tester);
  await press(tester, find.text(l.drawerSupport));
  await settle(tester, const Duration(seconds: 1));
  await check('support chat');
  expect(find.byType(SupportChatScreen), findsOneWidget);
  await scrollThrough('support chat');
  await goBack();

  // 3 · the dashboard, each vital's sheet, the reports and a day's report.
  await press(
    tester,
    find.byType(EnterStallButton).first,
    then: const Duration(seconds: 2),
  );
  await check('dashboard');
  expect(find.byType(HorseDashboardScreen), findsOneWidget);
  await scrollThrough('dashboard');
  final vitals = find.descendant(
    of: find.byType(VitalGrid),
    matching: find.byType(DashboardPanel),
  );
  expect(vitals.evaluate().length, 4, reason: 'the four vitals');
  for (var i = 0; i < vitals.evaluate().length; i++) {
    await press(tester, vitals.at(i));
    await check('vital sheet ${i + 1}');
    await scrollThrough('vital sheet ${i + 1}');
    await goBack();
  }
  await press(
    tester,
    find.bySemanticsLabel(AppTab.reports.semanticLabel(l)).last,
    then: const Duration(milliseconds: 1500),
  );
  await check('reports');
  expect(find.byType(HorseReportsScreen), findsOneWidget);
  await scrollThrough('reports');
  final days = find.descendant(
    of: find.byType(ReportFeed),
    matching: find.byType(InkWell),
  );
  expect(days.evaluate(), isNotEmpty, reason: 'days in the feed');
  {
    await press(tester, days.first, then: const Duration(seconds: 2));
    expect(find.byType(DailyReportScreen), findsOneWidget);
    {
      await check('daily report');
      await scrollThrough('daily report');
    }
  }

  await tester.pumpWidget(const SizedBox.shrink());
  await settle(tester, const Duration(seconds: 1));
  await check('closing');

  expect(problems, isEmpty, reason: problems.join('\n'));
}
