import 'dart:async';
import 'dart:convert';
import 'dart:io' show Platform;

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hcs_app/l10n/app_localizations.dart';
import 'package:hcs_app/main.dart';
import 'package:hcs_app/models/app_language.dart';
import 'package:hcs_app/models/member.dart';
import 'package:hcs_app/navigation/app_router.dart';
import 'package:hcs_app/services/horse_alerts.dart';
import 'package:package_info_plus/package_info_plus.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../../test/fixtures/fake_stable_viewer.dart';
import '../../test/fixtures/fake_support_alerts.dart';
import '../../test/fixtures/fixture_auth_service.dart';
import '../../test/fixtures/fixture_stable_repository.dart';

/// Firebase on a phone, as far as the app can tell: no permission prompt, no
/// token from Google, and a [tap] to act as the member touching one of HCS's
/// notifications.
class JourneyPush implements PhonePush {
  final _taps = StreamController<HorseAlert>.broadcast();
  final _refreshed = StreamController<String>.broadcast();

  /// Acts as the member tapping a notification about a horse.
  void tap(HorseAlert alert) => _taps.add(alert);

  @override
  Future<bool> start() async => true;

  @override
  String get platform => 'android';

  @override
  Future<String?> signIn() async => 'journey-token';

  @override
  Stream<String> get tokenRefreshed => _refreshed.stream;

  @override
  Stream<HorseAlert> get tapped => _taps.stream;

  @override
  Future<HorseAlert?> tappedAtLaunch() async => null;

  @override
  Stream<void> get supportTapped => const Stream.empty();

  @override
  Future<bool> supportTappedAtLaunch() async => false;
}

/// Everything a journey runs against: HCS's side (the fixture API and
/// sign-in) and the phone's (notifications), all within reach of the test.
class Journey {
  Journey({
    required this.tester,
    required this.stable,
    required this.auth,
    required this.alerts,
    required this.push,
  });

  final WidgetTester tester;
  final FixtureStableRepository stable;
  final FixtureAuthService auth;
  final FakeSupportAlerts alerts;
  final JourneyPush push;

  /// The app's own words, for checking what it says without copying the text.
  AppLocalizations get en => lookupAppLocalizations(const Locale('en'));
}

/// The member who signs in or is remembered in the journeys.
const journeyMember = Member(
  id: 'member-1',
  email: 'sara@example.com',
  fullName: 'Sara El Masry',
);

const everyLanguage = [
  AppLanguage.english,
  AppLanguage.arabic,
  AppLanguage.hebrew,
];

/// The same member, allowed every language HCS offers.
const polyglotMember = Member(
  id: 'member-1',
  email: 'sara@example.com',
  fullName: 'Sara El Masry',
  languages: everyLanguage,
);

/// What the phone's preferences held before the journeys, which they leave
/// as they found them: the journeys sign in as a made-up member and change
/// the language, the theme and the tours seen.
Map<String, Object> _kept = {};

Future<void> keepPhonePreferences() async {
  if (!isPhone) await _loadFonts();
  // Off a phone (the headless runner has no platform plugins) the
  // plugins' answers are stood in for.
  if (!isPhone) {
    SharedPreferences.setMockInitialValues({});
    PackageInfo.setMockInitialValues(
      appName: 'HCS',
      packageName: 'hcs',
      version: '1.0.0',
      buildNumber: '1',
      buildSignature: '',
    );
  }
  final preferences = await SharedPreferences.getInstance();
  _kept = {for (final key in preferences.getKeys()) key: preferences.get(key)!};
}

Future<void> restorePhonePreferences() async {
  final preferences = await SharedPreferences.getInstance();
  await preferences.clear();
  for (final MapEntry(:key, :value) in _kept.entries) {
    switch (value) {
      case bool():
        await preferences.setBool(key, value);
      case int():
        await preferences.setInt(key, value);
      case double():
        await preferences.setDouble(key, value);
      case String():
        await preferences.setString(key, value);
      case List<String>():
        await preferences.setStringList(key, value);
    }
  }
}

/// The app's real fonts, for a machine's test run: the test font's boxes are
/// wider than they are and would overflow screens laid out for the real ones.
Future<void> _loadFonts() async {
  final manifest = json.decode(
    await rootBundle.loadString('FontManifest.json'),
  ) as List<dynamic>;
  for (final family in manifest.cast<Map<String, dynamic>>()) {
    final loader = FontLoader(family['family'] as String);
    for (final font in (family['fonts'] as List).cast<Map<String, dynamic>>()) {
      loader.addFont(rootBundle.load(font['asset'] as String));
    }
    await loader.load();
  }
}

/// Whether this is a real phone, rather than the desktop standing in for one.
final bool isPhone = Platform.isAndroid || Platform.isIOS;

/// Opens the app, as it opens on a phone, on the fixture API.
///
/// By default [member] is remembered, so the app opens inside the stable;
/// pass `remembered: false` to open on the portal. [tourSeen] and [tipsSeen]
/// say whether this phone has already been through the Academy and the
/// stable's tips. [realStage] draws the real 3D yard in a WebView instead of
/// a stand-in.
Future<Journey> launch(
  WidgetTester tester, {
  Member member = journeyMember,
  bool remembered = true,
  bool tourSeen = true,
  bool tipsSeen = true,
  bool realStage = false,
  Object? unreachable,
  FixtureStableRepository? stable,
  FixtureAuthService? auth,
  AppLanguage language = AppLanguage.english,
}) async {
  // On a desktop the window is landscape; give the app a phone's screen.
  if (!isPhone) {
    tester.view
      ..devicePixelRatio = 2
      ..physicalSize = const Size(390 * 2, 844 * 2);
    addTearDown(tester.view.reset);
  }
  final preferences = await SharedPreferences.getInstance();
  await preferences.clear();
  if (tourSeen) await preferences.setBool('hcs.academySeen.${member.id}', true);
  if (tipsSeen) await preferences.setBool('hcs.stableTipsSeen', true);

  final api = stable ?? FixtureStableRepository();
  final signIn =
      auth ??
      FixtureAuthService(
        remembered: remembered ? member : null,
        languages: member.languages,
        unreachable: unreachable,
      );
  final alerts = FakeSupportAlerts();
  final push = JourneyPush();

  // Whatever the previous journey left on screen goes first, so its
  // timers and streams are disposed before this one starts.
  await tester.pumpWidget(const SizedBox.shrink());
  await tester.pumpWidget(
    MyApp(
      router: AppRouter(
        repository: api,
        authService: signIn,
        stableViewer: realStage ? null : fakeStableViewer,
      ),
      initialLanguage: language,
      supportAlerts: alerts,
      phonePush: push,
    ),
  );
  await settle(tester);
  return Journey(
    tester: tester,
    stable: api,
    auth: signIn,
    alerts: alerts,
    push: push,
  );
}

/// Lets the app run on for [time] of real time. Not `pumpAndSettle`: the
/// dashboard's camera, the tour's ring and the chat's dots never stop
/// moving, so the frame would never settle.
Future<void> settle(
  WidgetTester tester, [
  Duration time = const Duration(milliseconds: 1200),
]) async {
  const frame = Duration(milliseconds: 100);
  for (var waited = Duration.zero; waited < time; waited += frame) {
    await tester.pump(frame);
  }
}

/// Runs the app until [finder] finds something, failing after [timeout].
Future<void> waitFor(
  WidgetTester tester,
  Finder finder, {
  Duration timeout = const Duration(seconds: 20),
  String? reason,
}) async {
  const frame = Duration(milliseconds: 100);
  for (var waited = Duration.zero; waited < timeout; waited += frame) {
    if (finder.evaluate().isNotEmpty) return;
    await tester.pump(frame);
  }
  fail('Waited ${timeout.inSeconds}s for ${reason ?? finder.toString()}');
}

/// Taps [finder] as a thumb would and lets the app answer.
Future<void> press(
  WidgetTester tester,
  Finder finder, {
  Duration then = const Duration(milliseconds: 900),
}) async {
  await tester.ensureVisible(finder);
  await tester.tap(finder);
  await settle(tester, then);
}

/// Opens the menu from the hamburger at the top left.
Future<void> openMenu(WidgetTester tester) =>
    press(tester, find.byIcon(Icons.menu).last);

/// A tab of the bar at the foot of the stable, the dashboard and the reports.
Future<void> pressTab(WidgetTester tester, String tab) => press(
  tester,
  find.bySemanticsLabel('$tab tab').last,
  then: const Duration(milliseconds: 1500),
);

/// A journey: [body] on the app, then the app closed and given a moment to
/// let go of its sound players, which a phone releases asynchronously. Ending
/// the test with them still winding down fails it with "an animation is still
/// running" though nothing the member does is wrong.
void journeyTest(
  String description,
  Future<void> Function(WidgetTester tester) body,
) {
  testWidgets(description, (tester) async {
    await body(tester);
    await tester.pumpWidget(const SizedBox.shrink());
    await settle(tester, const Duration(seconds: 1));
  });
}
