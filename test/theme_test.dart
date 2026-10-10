import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'package:hcs_app/main.dart';
import 'package:hcs_app/models/member.dart';
import 'package:hcs_app/screens/horse_selection_screen.dart';
import 'package:hcs_app/services/app_preferences.dart';
import 'package:hcs_app/theme/app_colors.dart';

import 'fixtures/fixture_app.dart';
import 'fixtures/fixture_auth_service.dart';

const _member = Member(id: 'member-1', email: 'sara@example.com');

/// Opens the app on a remembered session, at the stable.
Future<void> _pumpApp(
  WidgetTester tester, {
  ThemeMode mode = ThemeMode.dark,
}) async {
  tester.view.physicalSize = const Size(390 * 3, 844 * 3);
  tester.view.devicePixelRatio = 3;
  addTearDown(tester.view.reset);
  await tester.pumpWidget(
    MyApp(
      router: fixtureRouter(
        authService: FixtureAuthService(remembered: _member),
      ),
      initialThemeMode: mode,
    ),
  );
  await tester.pumpAndSettle();
}

Future<void> _choose(WidgetTester tester, String appearance) async {
  await tester.tap(find.byIcon(Icons.menu).first);
  await tester.pumpAndSettle();
  await tester.tap(find.text('Appearance'));
  await tester.pumpAndSettle();
  await tester.tap(find.text(appearance));
  await tester.pumpAndSettle();
}

Color _stableBackground(WidgetTester tester) => tester
    .widget<Scaffold>(
      find.descendant(
        of: find.byType(HorseSelectionScreen),
        matching: find.byType(Scaffold),
      ),
    )
    .backgroundColor!;

void main() {
  // A member who has already taken the Academy's tour, so the stable is
  // not covered by it.
  setUp(
    () => SharedPreferences.setMockInitialValues({
      'hcs.academySeen.${_member.id}': true,
    }),
  );
  tearDown(() => AppColors.palette = AppPalette.dark);

  testWidgets('opens dark, as the stable always has', (tester) async {
    await _pumpApp(tester);

    expect(AppColors.palette, AppPalette.dark);
    expect(_stableBackground(tester), AppPalette.dark.surface);
  });

  testWidgets('the menu switches the whole app to light and back', (
    tester,
  ) async {
    await _pumpApp(tester);

    await _choose(tester, 'Light');
    expect(AppColors.palette, AppPalette.light);
    expect(_stableBackground(tester), AppPalette.light.surface);
    expect(
      Theme.of(tester.element(find.byType(HorseSelectionScreen))).brightness,
      Brightness.light,
    );

    await _choose(tester, 'Dark');
    expect(_stableBackground(tester), AppPalette.dark.surface);
  });

  testWidgets('the menu shows the appearance in use', (tester) async {
    await _pumpApp(tester, mode: ThemeMode.light);
    await tester.tap(find.byIcon(Icons.menu).first);
    await tester.pumpAndSettle();

    expect(find.text('Appearance'), findsOneWidget);
    expect(find.text('Light'), findsOneWidget);
  });

  testWidgets('the choice is kept on the phone', (tester) async {
    await _pumpApp(tester);
    await _choose(tester, 'Light');

    expect(await AppPreferences.themeMode(), ThemeMode.light);
  });

  testWidgets('match phone follows the phone as it changes', (tester) async {
    tester.platformDispatcher.platformBrightnessTestValue = Brightness.dark;
    addTearDown(tester.platformDispatcher.clearPlatformBrightnessTestValue);
    await _pumpApp(tester);
    await _choose(tester, 'Match phone');
    expect(AppColors.palette, AppPalette.dark);

    tester.platformDispatcher.platformBrightnessTestValue = Brightness.light;
    await tester.pumpAndSettle();

    expect(_stableBackground(tester), AppPalette.light.surface);
  });
}
