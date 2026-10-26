import 'package:flutter/services.dart';

import '../models/app_language.dart';
import '../models/horse.dart';
import '../models/horse_dialogue.dart';
import '../models/horse_tap_streak.dart';
import '../services/stable_soundscape.dart';
import '../widgets/stable_viewer/stable_stage.dart';
import 'horse_translator.dart';

/// What the horse at the front does, said three ways at once: the clip it
/// plays on the stage, the sound it makes, and the line the translator box
/// captions it with.
///
/// Which bay is in front and when to act is the screen's call; this keeps the
/// three in step. Only one horse sound is ever heard at once: each reaction
/// cuts the last short.
class HorsePerformance {
  HorsePerformance({
    required this._stage,
    required this._sounds,
    required this._dialogue,
    HorseTranslator? translator,
    HorseTapStreak? taps,
  }) : translator = translator ?? HorseTranslator(),
       _taps = taps ?? HorseTapStreak();

  /// How long into the nine-second greeting the horse's second neigh lands, so
  /// the translator box's second line arrives on the beat of that neigh rather
  /// than the first one still showing.
  static const Duration secondNeighDelay = Duration(milliseconds: 4500);

  /// How long the translator box keeps showing a greeting line before falling
  /// quiet again, timed to clear just before the greeting hands off to idle.
  static const Duration greetingCaptionLasts = Duration(milliseconds: 8000);

  /// How long the translator box shows a nudge or rear-up line — roughly the
  /// length of those clips, so the caption clears with the sound.
  static const Duration reactionCaptionLasts = Duration(milliseconds: 2200);

  final StableStage _stage;
  final StableSoundscape _sounds;
  final HorseDialogue _dialogue;
  final HorseTapStreak _taps;

  /// What the translator box is saying, and its log for the horse at the
  /// front. The log is forgotten the moment a different bay is brought
  /// forward, so it never carries one horse's lines under another's name.
  final HorseTranslator translator;

  /// Has the horse in [bay] greet its owner, then settle into its idle for as
  /// long as it stays in front. With no horse ([hasHorse] false) the yard is
  /// left to settle instead.
  ///
  /// model-viewer plays a single clip at a time, and the GLB carries its clips
  /// per bay, so starting this bay's greeting inherently stops the previous
  /// bay's clip. three.js then restores the bones that clip was driving back
  /// to their rest pose, which is exactly the behaviour wanted: the horse being
  /// turned away from stands still until the turn ends and the stage takes it
  /// out of the yard. See [StableStage].
  void present(
    RingBay bay, {
    required bool hasHorse,
    required AppLanguage language,
  }) {
    forget();
    if (!hasHorse) {
      _stage.rest();
      _sounds.stopHorseSounds();
      translator.hush();
      return;
    }
    _stage.perform(bay.greetingClip, thenIdle: bay.idleClip);
    _sounds.play(HorseSound.greeting);
    // The greeting neighs twice, so the translator box gets a fresh line for
    // each one rather than repeating itself.
    final lines = _dialogue.twoGreetings(language);
    translator
      ..say(lines[0])
      ..say(lines[1], after: secondNeighDelay)
      ..hushAfter(greetingCaptionLasts);
  }

  /// A tap on the horse in the [front] bay: it answers as [HorseTapStreak]
  /// says — a nudge and a snort, or a rear-up and a neigh — then settles back
  /// into its idle. It starts from the first frame even part-way through a
  /// greeting or an earlier nudge, which it cuts short. Null when the tap
  /// brought no answer (a rearing horse ignores taps).
  HorseTapReaction? answerTap(RingBay front, AppLanguage language) {
    final reaction = _taps.tap(DateTime.now());
    switch (reaction) {
      case null:
        return null;
      case HorseTapReaction.rearUp:
        HapticFeedback.mediumImpact();
        _stage.perform(front.rearUpClip, thenIdle: front.idleClip);
        _sounds.play(HorseSound.rearUp);
        _caption(_dialogue.randomAngry(language));
      case HorseTapReaction.nudge:
        HapticFeedback.lightImpact();
        _stage.perform(front.nudgeClip, thenIdle: front.idleClip);
        _sounds.play(HorseSound.nudge);
        _caption(_dialogue.randomNudge(language));
    }
    return reaction;
  }

  /// The member has gone into the horse's stall: the horse stops, and the
  /// yard's sound with it, rather than neighing and stepping behind a screen
  /// about something else.
  void restForStall() {
    translator.cancelPending();
    _stage.rest();
    _sounds
      ..stopHorseSounds()
      ..pauseAmbience();
  }

  /// Forgets the taps so far and what the box said for the last horse, so
  /// nothing carries over to the next one in front.
  void forget() {
    _taps.reset();
    translator
      ..cancelPending()
      ..forgetHistory();
  }

  /// A different horse is in front but the yard is not there to show it: the
  /// card moves on, and the box falls quiet.
  void forgetAndHush() {
    forget();
    translator.hush();
  }

  /// Puts [line] in the translator box in place of whatever was pending, and
  /// clears it once the nudge or rear-up it captions has finished.
  void _caption(String line) {
    translator
      ..cancelPending()
      ..say(line)
      ..hushAfter(reactionCaptionLasts);
  }

  void dispose() => translator.dispose();
}
