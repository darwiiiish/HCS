// The App Store screenshots: the screens the Play listing shows, on the
// fixture API, held still while tool/ios_store_screenshots.sh captures the
// simulator's screen. Not a journey; run it through that script.
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:integration_test/integration_test.dart';

import 'support/journey.dart';

/// Says which screenshot is on screen, for the script to capture, and holds
/// it there while it does.
Future<void> _shot(WidgetTester tester, String name) async {
  await settle(tester, const Duration(seconds: 2));
  // ignore: avoid_print
  print('STORE_SHOT $name');
  await settle(tester, const Duration(seconds: 4));
}

void main() {
  IntegrationTestWidgetsFlutterBinding.ensureInitialized();
  setUpAll(keepPhonePreferences);
  tearDownAll(restorePhonePreferences);

  journeyTest('store screenshots', (tester) async {
    await launch(tester, realStage: true);
    await waitFor(
      tester,
      find.text('Obsidian Crown'),
      timeout: const Duration(seconds: 30),
    );
    var waited = 0;
    while (find.text('LOADING THE STABLE').evaluate().isNotEmpty &&
        waited++ < 600) {
      await tester.pump(const Duration(milliseconds: 100));
    }
    await _shot(tester, '1-stable');

    await press(
      tester,
      find.text('OPEN DASHBOARD'),
      then: const Duration(seconds: 2),
    );
    await press(tester, find.text('HYDRATION').last);
    await _shot(tester, '5-hydration');
    await press(tester, find.byIcon(Icons.close));

    await pressTab(tester, 'Reports');
    await _shot(tester, '3-reports');

    await press(
      tester,
      find.text('Vibrant & Calm').first,
      then: const Duration(seconds: 2),
    );
    await _shot(tester, '4-daily-report');

    await launch(tester, remembered: false);
    await _shot(tester, '2-sign-in');
  });
}
