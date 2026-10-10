import 'dart:convert';
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hcs_app/l10n/app_localizations.dart';
import 'package:hcs_app/screens/login_screen.dart';

import 'fixtures/fixture_auth_service.dart';

import 'package:hcs_app/theme/app_colors.dart';

/// Renders the login screen to `test/goldens/login.png` so the layout can be
/// eyeballed against the design without booting a device.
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
  testWidgets('login screen golden', (tester) async {
    TestWidgetsFlutterBinding.ensureInitialized();
    await _loadFonts();

    tester.view.physicalSize = const Size(390 * 3, 900 * 3);
    tester.view.devicePixelRatio = 3;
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
    // Image decoding needs real async, otherwise the hero paints empty.
    await tester.runAsync(() async {
      await precacheImage(
        const AssetImage('assets/images/login_horse.png'),
        tester.element(find.byType(LoginPage)),
      );
    });
    await tester.pumpAndSettle();

    Directory('test/goldens').createSync(recursive: true);
    await expectLater(
      find.byType(LoginPage),
      matchesGoldenFile('goldens/login.png'),
    );
  });
}
