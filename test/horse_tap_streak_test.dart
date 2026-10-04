import 'package:flutter_test/flutter_test.dart';
import 'package:hcs_app/models/horse_tap_streak.dart';

void main() {
  final start = DateTime(2026, 10, 3, 12);
  DateTime at(int ms) => start.add(Duration(milliseconds: ms));

  test('taps spaced apart go nudge, nudge, rear', () {
    final streak = HorseTapStreak();

    expect(streak.tap(at(0)), HorseTapReaction.nudge);
    expect(streak.tap(at(1000)), HorseTapReaction.nudge);
    expect(streak.tap(at(2000)), HorseTapReaction.rearUp);
    // Taps inside the rear-up are ignored, and the count starts again after.
    expect(streak.tap(at(3000)), isNull);
    expect(streak.tap(at(4500)), HorseTapReaction.nudge);
  });

  test('a double tap rears straight away', () {
    final streak = HorseTapStreak();

    expect(streak.tap(at(0)), HorseTapReaction.nudge);
    expect(streak.tap(at(300)), HorseTapReaction.rearUp);
  });

  test('reset makes the next tap a nudge', () {
    final streak = HorseTapStreak();

    streak
      ..tap(at(0))
      ..tap(at(1000))
      ..reset();

    expect(streak.tap(at(1200)), HorseTapReaction.nudge);
  });
}
