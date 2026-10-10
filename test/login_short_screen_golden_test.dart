import 'dart:convert';
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hcs_app/l10n/app_localizations.dart';
import 'package:hcs_app/screens/login_screen.dart';

import 'fixtures/fixture_auth_service.dart';

import 'package:hcs_app/theme/app_colors.dart';

/// Renders the login screen at a realistic short-phone height (iPhone
/// 14/15-ish: 852 logical px, ~59 top / ~34 bottom safe-area insets, so
/// ~759 of usable content height) to confirm the whole screen — card and
/// "Request Access" included — fits in one viewport with no scrolling.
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

void main() {
  testWidgets('login screen fits without scrolling on a short phone', (
    tester,
  ) async {
    TestWidgetsFlutterBinding.ensureInitialized();
    await _loadFonts();

    const dpr = 3.0;
    tester.view.physicalSize = const Size(390 * dpr, 852 * dpr);
    tester.view.devicePixelRatio = dpr;
    tester.view.padding = const FakeViewPadding(
      top: 59 * dpr,
      bottom: 34 * dpr,
    );
    addTearDown(tester.view.reset);

    await tester.pumpWidget(
      MaterialApp(
        localizationsDelegates: AppLocalizations.localizationsDelegates,
        supportedLocales: AppLocalizations.supportedLocales,
        debugShowCheckedModeBanner: false,
        theme: ThemeData(
          brightness: Brightness.dark,
          fontFamily: 'Manrope',
          scaffoldBackgroundColor: AppColors.surface,
          colorScheme: ColorScheme.fromSeed(
            seedColor: AppColors.primary,
            brightness: Brightness.dark,
            surface: AppColors.surface,
            primary: AppColors.primary,
            onPrimary: AppColors.onPrimary,
          ),
        ),
        home: LoginPage(authService: FixtureAuthService()),
      ),
    );

    await tester.runAsync(() async {
      await precacheImage(
        const AssetImage('assets/images/login_horse.png'),
        tester.element(find.byType(LoginPage)),
      );
    });
    await tester.pumpAndSettle();

    // The whole card and the pill must already be on screen, with zero
    // scroll offset — i.e. nothing needed scrolling to become visible.
    expect(tester.takeException(), isNull);
    expect(find.text('REQUEST ACCESS'), findsOneWidget);
    expect(
      tester.getBottomLeft(find.text('REQUEST ACCESS')).dy,
      lessThanOrEqualTo(852.0),
    );

    final scrollable = find.byType(Scrollable).first;
    final scrollPosition = tester.state<ScrollableState>(scrollable).position;
    expect(scrollPosition.pixels, 0);
    expect(scrollPosition.maxScrollExtent, 0);

    Directory('test/goldens').createSync(recursive: true);
    await expectLater(
      find.byType(LoginPage),
      matchesGoldenFile('goldens/login_short_screen.png'),
    );
  });
}
