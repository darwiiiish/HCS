import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hcs_app/widgets/screen_scale.dart';

void main() {
  group('how much larger the app is drawn', () {
    double factor(double width, double height) =>
        ScreenScale.factorFor(Size(width, height));

    test('the Android phone it was made on stays exactly as it is', () {
      expect(factor(361, 794), 1);
      expect(factor(360, 780), 1);
    });

    test('short or narrow phones are never scaled', () {
      expect(factor(320, 568), 1);
      expect(factor(360, 640), 1);
      // As wide as an iPhone mini, but too short to lose any height.
      expect(factor(375, 667), 1);
    });

    test('iPhones are drawn as wide as the 360-wide layout', () {
      expect(factor(393, 852), closeTo(393 / 360, 1e-9));
      expect(factor(430, 932), closeTo(430 / 360, 1e-9));
      // Never past the cap, however wide.
      expect(factor(470, 1000), 1.25);
    });

    test('tablets and iPads scale from a 600-wide layout, not a phone one', () {
      expect(factor(600, 960), 1);
      expect(factor(800, 1280), closeTo(800 / 600, 1e-9));
      // Limited by the height it must keep.
      expect(factor(820, 1180), closeTo(1180 / 960, 1e-9));
      expect(factor(834, 1194), closeTo(1194 / 960, 1e-9));
      // Never past the cap, however large.
      expect(factor(1032, 1376), 1.4);
    });

    test('turned on its side, a tablet keeps the same factor', () {
      expect(factor(1180, 820), factor(820, 1180));
    });

    test('no screen yet is no scale', () {
      expect(factor(0, 0), 1);
    });
  });

  testWidgets('an iPhone sees the smaller screen, and taps land where drawn', (
    tester,
  ) async {
    tester.view
      ..devicePixelRatio = 3
      ..physicalSize = const Size(393, 852) * 3
      ..padding = const FakeViewPadding(top: 59 * 3, bottom: 34 * 3);
    addTearDown(tester.view.reset);
    const factor = 393 / 360;

    late MediaQueryData seen;
    var tapped = 0;
    await tester.pumpWidget(
      MaterialApp(
        builder: (context, child) => ScreenScale(child: child!),
        home: Builder(
          builder: (context) {
            seen = MediaQuery.of(context);
            return Scaffold(
              body: Align(
                alignment: Alignment.bottomRight,
                child: TextButton(
                  onPressed: () => tapped++,
                  child: const Text('tap'),
                ),
              ),
            );
          },
        ),
      ),
    );

    expect(seen.size.width, closeTo(360, 1e-9));
    expect(seen.size.height, closeTo(852 / factor, 1e-9));
    expect(seen.padding.top, closeTo(59 / factor, 1e-9));
    expect(seen.devicePixelRatio, closeTo(3 * factor, 1e-9));

    // Drawn in the real screen's bottom-right corner, at the larger size.
    final button = tester.getRect(find.byType(TextButton));
    expect(button.right, closeTo(393, 0.01));
    expect(button.bottom, closeTo(852, 0.01));
    final laidOut = tester.getSize(find.byType(TextButton));
    expect(button.width, closeTo(laidOut.width * factor, 0.01));

    await tester.tapAt(button.center);
    await tester.pump();
    expect(tapped, 1);
  });
}
