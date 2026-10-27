import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'package:hcs_app/services/stable_soundscape.dart';
import 'horse_selection_test.dart' show pumpStable;

/// The yard's speaker button, by what it shows.
final _soundOn = find.byIcon(Icons.volume_up);
final _soundOff = find.byIcon(Icons.volume_off);

/// Whether the member's choice of sound is saved as on.
Future<bool?> _savedOn() async =>
    (await SharedPreferences.getInstance()).getBool('hcs.soundEnabled');

void main() {
  // Muted the last time the app was open. The choice is read once per run,
  // so every test here starts from it in turn.
  setUpAll(
    () => SharedPreferences.setMockInitialValues({
      'hcs.soundEnabled': false,
      'hcs.stableTipsSeen': true,
    }),
  );

  testWidgets('a volume button brings a muted yard\'s sound back, and '
      'never mutes it', (tester) async {
    await pumpStable(tester);
    expect(_soundOff, findsOneWidget);

    // Down as well as up: either one means the member wants to hear it.
    await simulateKeyDownEvent(LogicalKeyboardKey.audioVolumeDown);
    await simulateKeyUpEvent(LogicalKeyboardKey.audioVolumeDown);
    await tester.pump();
    expect(_soundOn, findsOneWidget);
    expect(await _savedOn(), isTrue);

    // Pressed again with the sound on, it stays on.
    await simulateKeyDownEvent(LogicalKeyboardKey.audioVolumeDown);
    await simulateKeyUpEvent(LogicalKeyboardKey.audioVolumeDown);
    await tester.pump();
    expect(_soundOn, findsOneWidget);

    // Muted by hand, up brings it back too.
    await tester.tap(_soundOn);
    await tester.pump();
    expect(_soundOff, findsOneWidget);
    await simulateKeyDownEvent(LogicalKeyboardKey.audioVolumeUp);
    await simulateKeyUpEvent(LogicalKeyboardKey.audioVolumeUp);
    await tester.pump();
    expect(_soundOn, findsOneWidget);
  });

  testWidgets('a volume press the Android activity reports unmutes it too, '
      'though the yard\'s webview has the key focus', (tester) async {
    await pumpStable(tester);
    if (_soundOn.evaluate().isNotEmpty) await tester.tap(_soundOn);
    await tester.pump();
    expect(_soundOff, findsOneWidget);

    await tester.binding.defaultBinaryMessenger.handlePlatformMessage(
      'hcs/volume_keys',
      const StandardMethodCodec().encodeMethodCall(
        const MethodCall('pressed', 'up'),
      ),
      (_) {},
    );
    await tester.pump();
    expect(_soundOn, findsOneWidget);
    expect(await _savedOn(), isTrue);
  });

  testWidgets('away from the yard, a volume button leaves it muted', (
    tester,
  ) async {
    await pumpStable(tester);
    if (_soundOn.evaluate().isNotEmpty) await tester.tap(_soundOn);
    await tester.pump();
    expect(_soundOff, findsOneWidget);

    await tester.tap(find.text('OPEN DASHBOARD'));
    for (var i = 0; i < 10; i++) {
      await tester.pump(const Duration(milliseconds: 100));
    }
    await simulateKeyDownEvent(LogicalKeyboardKey.audioVolumeUp);
    await simulateKeyUpEvent(LogicalKeyboardKey.audioVolumeUp);
    await tester.pump();
    expect(await _savedOn(), isFalse);
  });

  group('unmuted part-way through, the horse is heard at once', () {
    final t0 = DateTime(2026, 10, 22, 12);
    Duration? lengths(HorseSound? sound) => switch (sound) {
      HorseSound.greeting => const Duration(seconds: 6),
      HorseSound.nudge => const Duration(seconds: 2),
      HorseSound.rearUp => const Duration(seconds: 3),
      null => const Duration(seconds: 8), // the idle's steps
    };

    test('mid-greeting: the greeting, from where it has got to', () {
      expect(
        resumePoint(
          saying: (HorseSound.greeting, t0),
          idleSince: null,
          now: t0.add(const Duration(milliseconds: 2500)),
          lengthOf: lengths,
        ),
        (HorseSound.greeting, const Duration(milliseconds: 2500)),
      );
    });

    test("mid-idle, after a nudge: the idle's steps, not the old nudge", () {
      expect(
        resumePoint(
          saying: (HorseSound.nudge, t0),
          idleSince: t0.add(const Duration(seconds: 2)),
          now: t0.add(const Duration(seconds: 5)),
          lengthOf: lengths,
        ),
        (null, const Duration(seconds: 3)),
      );
    });

    test('a rear-up started over an idle is the one picked up', () {
      expect(
        resumePoint(
          saying: (HorseSound.rearUp, t0.add(const Duration(seconds: 4))),
          idleSince: t0,
          now: t0.add(const Duration(seconds: 5)),
          lengthOf: lengths,
        ),
        (HorseSound.rearUp, const Duration(seconds: 1)),
      );
    });

    test('nothing once it has run its length, or before anything', () {
      expect(
        resumePoint(
          saying: (HorseSound.nudge, t0),
          idleSince: null,
          now: t0.add(const Duration(seconds: 2)),
          lengthOf: lengths,
        ),
        isNull,
      );
      expect(
        resumePoint(saying: null, idleSince: null, now: t0, lengthOf: lengths),
        isNull,
      );
    });
  });
}
