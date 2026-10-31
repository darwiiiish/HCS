import 'dart:async';

import 'package:audioplayers/audioplayers.dart';
import 'package:flutter/foundation.dart';

import 'app_preferences.dart';

/// The stable ambience, a seamless loop.
const String _kAmbienceAsset = 'audio/stable_ambience.m4a';

/// Loud enough to set the scene, quiet enough to sit under everything else.
const double _kAmbienceVolume = 0.3;

/// The horse greeting its owner: the neighs and hoof steps of the
/// Greeting_Owner clip, mixed out of the .blend's timeline by
/// `tool/export_horse_sound.py` so it starts on the clip's first frame.
const String _kGreetingAsset = 'audio/horse_greeting.mp3';

/// The horse answering a tap: the snort of the Nudge clip, mixed out of the
/// .blend's timeline by the same script, from the clip's first frame.
const String _kNudgeAsset = 'audio/horse_nudge.mp3';

/// The horse rearing: the neigh of the Rear_Up clip, mixed out of the .blend's
/// timeline by the same script, from the clip's first frame.
const String _kRearUpAsset = 'audio/horse_rear_up.mp3';

/// The horse idling: the hoof steps of the Idle_Loop clip, mixed out of the
/// .blend's timeline by the same script, from the clip's first frame. Started
/// over each time the idle does; see [StableSoundscape.restartIdle].
const String _kIdleAsset = 'audio/horse_idle.mp3';

/// The idle's steps play at the level of the greeting's steps. Both files are
/// normalised, but the greeting's loudest moment is a neigh and the idle's is
/// a step, so the idle's steps arrive about five times hotter: measured by
/// peak, a greeting step reaches about 0.19 and an idle step about 0.99.
const double _kIdleVolume = 0.2;

/// The horse's sounds are the sounds the screen is about, so they play at full
/// volume; the files themselves are normalised as loud as they go without
/// clipping.
const double _kHorseVolume = 1.0;

/// Where the ambience drops to while a horse is greeting, so the greeting
/// stands in front of the yard rather than in it.
const double _kAmbienceDuckedVolume = 0.1;

/// How long the ambience takes to dip under a greeting and come back after it:
/// quick enough to be down before the first neigh, slow enough not to pump.
const Duration _kAmbienceDuck = Duration(milliseconds: 400);

/// One of the things the horse says out loud, each tied to a clip.
enum HorseSound { greeting, nudge, rearUp }

/// Where to pick the horse up when the sound comes back on at [now], so it
/// is heard at once, in step with what it is doing: what it started last,
/// [saying] or the idle's steps (from [idleSince]), as `(sound, how far in)`,
/// with a null sound for the idle. Null when that has already run its
/// length ([lengthOf]; unknown counts as still going).
(HorseSound?, Duration)? resumePoint({
  required (HorseSound, DateTime)? saying,
  required DateTime? idleSince,
  required DateTime now,
  required Duration? Function(HorseSound? sound) lengthOf,
}) {
  final (HorseSound?, DateTime)? latest = switch ((saying, idleSince)) {
    (null, null) => null,
    (final s?, null) => s,
    (null, final idle?) => (null, idle),
    (final s?, final idle?) => s.$2.isAfter(idle) ? s : (null, idle),
  };
  if (latest == null) return null;
  final (sound, since) = latest;
  final at = now.difference(since);
  final length = lengthOf(sound);
  if (at.isNegative || (length != null && at >= length)) return null;
  return (sound, at);
}

/// Everything the stable yard sounds like: the ambience looping under it, and
/// the horse's own sounds over it.
///
/// The ambience mixes with whatever else the phone is playing rather than
/// taking audio focus from it. It plays with the iPhone's silent switch on:
/// the yard has its own speaker button to turn it off, and an iPhone on
/// silent otherwise left it mute with the volume up. When the horse says
/// something the ambience ducks under it and comes back up when it ends, so
/// the horse is always the sound in front and the yard the one behind. Only
/// one horse sound is ever heard at once.
///
/// The idle's hoof steps are the exception: they do not duck the yard, because
/// they are part of the yard's life rather than something the horse is saying.
class StableSoundscape {
  final AudioPlayer _ambience = AudioPlayer();
  final AudioPlayer _idle = AudioPlayer();
  final Map<HorseSound, AudioPlayer> _horse = {
    for (final sound in HorseSound.values) sound: AudioPlayer(),
  };
  final List<StreamSubscription<void>> _horseSoundsDone = [];

  StableSoundscape({DateTime Function()? now}) : _now = now ?? DateTime.now;

  final DateTime Function() _now;

  /// What the horse said last and when it started, and when the idle's
  /// steps last started over: kept while the sound is off as well, so that
  /// turning it back on picks the horse up where it has got to.
  (HorseSound, DateTime)? _saying;
  DateTime? _idleSince;

  /// How long each of the horse's sounds runs, once loaded.
  final Map<AudioPlayer, Duration> _lengths = {};

  /// The ambience's current volume, and the ramp moving it; see [_duck].
  double _ambienceLevel = _kAmbienceVolume;
  Timer? _duckTimer;
  bool _disposed = false;

  /// Whether sound is wanted. Static so that every screen sees the same
  /// answer, and kept in [AppPreferences] so that turning it off holds the
  /// next time the app is opened too.
  static bool _enabled = true;

  /// The saved choice being read, once per launch.
  static Future<void>? _savedChoice;

  bool get enabled => _enabled;

  /// Every player that carries the horse, the idle's steps included.
  Iterable<AudioPlayer> get _horsePlayers => [..._horse.values, _idle];

  /// Reads whether sound is wanted, then loads the ambience and starts it if
  /// it is, and loads the horse's sounds ready to be started without a wait.
  /// Completes once [enabled] holds the member's saved choice.
  Future<void> load() async {
    await (_savedChoice ??= AppPreferences.soundEnabled().then(
      (enabled) => _enabled = enabled,
    ));
    if (_disposed) return;
    _startAmbience();
    _loadHorseSound(_horse[HorseSound.greeting]!, _kGreetingAsset);
    _loadHorseSound(_horse[HorseSound.nudge]!, _kNudgeAsset);
    _loadHorseSound(_horse[HorseSound.rearUp]!, _kRearUpAsset);
    _loadHorseSound(_idle, _kIdleAsset, volume: _kIdleVolume);
  }

  /// Turns all sound off or back on: the ambience resumes, and the horse is
  /// heard at once wherever it has got to in what it is doing; or it and the
  /// horse fall silent.
  void toggle() {
    _enabled = !_enabled;
    AppPreferences.setSoundEnabled(_enabled);
    if (_enabled) {
      playAmbience();
      _catchUp();
    } else {
      pauseAmbience();
      _silenceHorse();
    }
  }

  /// Plays the horse's sound from where its clip has got to.
  Future<void> _catchUp() async {
    final point = resumePoint(
      saying: _saying,
      idleSince: _idleSince,
      now: _now(),
      lengthOf: (sound) => _lengths[sound == null ? _idle : _horse[sound]!],
    );
    if (point == null) return;
    final (sound, at) = point;
    final player = sound == null ? _idle : _horse[sound]!;
    // The idle's steps never duck the yard; what the horse says does.
    if (sound != null) _duck(true);
    try {
      await player.seek(at);
      if (_enabled && !_disposed) await player.resume();
    } catch (e) {
      debugPrint('Horse sound could not pick up: $e');
      if (sound != null) _duck(false);
    }
  }

  Future<void> _startAmbience() async {
    try {
      await _ambience.setAudioContext(_mixingContext());
      await _ambience.setReleaseMode(ReleaseMode.loop);
      await _ambience.setVolume(_kAmbienceVolume);
      await _ambience.setSource(AssetSource(_kAmbienceAsset));
    } catch (e) {
      debugPrint('Stable ambience could not be loaded: $e');
      return;
    }
    if (!_disposed && _enabled && !_ambienceHeld) playAmbience();
  }

  /// Paused before the loop had loaded (the member went straight into a
  /// stall, from a notification): it waits to be played.
  bool _ambienceHeld = false;

  /// Resumes the loop, swallowing the refusal a browser gives to audio that
  /// starts before the page has had a tap; the speaker button is that tap.
  Future<void> playAmbience() async {
    _ambienceHeld = false;
    try {
      await _ambience.resume();
    } catch (e) {
      debugPrint('Stable ambience could not start: $e');
    }
  }

  void pauseAmbience() {
    _ambienceHeld = true;
    _ambience.pause().catchError((Object e) {
      debugPrint('Stable ambience could not pause: $e');
    });
  }

  Future<void> _loadHorseSound(
    AudioPlayer sound,
    String asset, {
    double volume = _kHorseVolume,
  }) async {
    try {
      await sound.setAudioContext(_mixingContext());
      // Kept loaded after it ends, so the next play is a seek, not a load.
      await sound.setReleaseMode(ReleaseMode.stop);
      await sound.setVolume(volume);
      await sound.setSource(AssetSource(asset));
      final length = await sound.getDuration();
      if (length != null) _lengths[sound] = length;
    } catch (e) {
      debugPrint('Horse sound $asset could not be loaded: $e');
      return;
    }
    if (_disposed || sound == _idle) return;
    _horseSoundsDone.add(
      sound.onPlayerComplete.listen((_) {
        if (_disposed) return;
        if (_saying case (final said, _) when _horse[said] == sound) {
          _saying = null;
        }
        _duck(false);
      }),
    );
  }

  /// Plays [sound] from its start over a ducked ambience, stopping the horse's
  /// other sound if it is still going. Called on the same beat as the clip it
  /// belongs to starts, so the calls land on the clip's.
  Future<void> play(HorseSound sound) async {
    _saying = (sound, _now());
    if (!_enabled) return;
    final player = _horse[sound]!;
    for (final other in _horsePlayers) {
      if (other != player) _stop(other);
    }
    _duck(true);
    try {
      await player.seek(Duration.zero);
      await player.resume();
    } catch (e) {
      // A browser refuses sound before the page has had a tap; the yard just
      // stays quiet this time.
      debugPrint('Horse sound could not start: $e');
      _duck(false);
    }
  }

  /// The idle has just started, or come back round to its first frame: its
  /// hoof steps start over with it. Not ducked, and nothing else is stopped
  /// for it — the greeting or nudge before it has already finished by the
  /// time the idle takes over.
  Future<void> restartIdle() async {
    _idleSince = _now();
    if (!_enabled) return;
    try {
      await _idle.seek(Duration.zero);
      await _idle.resume();
    } catch (e) {
      debugPrint('Idle sound could not start: $e');
    }
  }

  /// Silences the horse and forgets what it was doing: the yard is being
  /// left, or the horse has gone, so there is nothing to pick up again.
  void stopHorseSounds() {
    _saying = null;
    _idleSince = null;
    _silenceHorse();
  }

  /// Silences the horse, remembering what it was doing for [_catchUp].
  void _silenceHorse() {
    for (final player in _horsePlayers) {
      _stop(player);
    }
    _duck(false);
  }

  void _stop(AudioPlayer sound) {
    sound.stop().catchError((Object e) {
      debugPrint('Horse sound could not stop: $e');
    });
  }

  /// Ramps the ambience down under the horse, or back up after it.
  void _duck(bool down) {
    final from = _ambienceLevel;
    final to = down ? _kAmbienceDuckedVolume : _kAmbienceVolume;
    _duckTimer?.cancel();
    if (from == to) return;
    // Every step is a volume call into the audio plugin on Android's main
    // thread, so the ramp takes as few as still sound like a fade rather than
    // a jump: four, not the ten a 40ms step made.
    const step = Duration(milliseconds: 100);
    final steps = _kAmbienceDuck.inMilliseconds ~/ step.inMilliseconds;
    var done = 0;
    _duckTimer = Timer.periodic(step, (timer) {
      done++;
      _ambienceLevel = from + (to - from) * done / steps;
      if (done >= steps) {
        _ambienceLevel = to;
        timer.cancel();
      }
      _ambience.setVolume(_ambienceLevel).catchError((Object e) {
        debugPrint('Stable ambience volume could not be set: $e');
      });
    });
  }

  static AudioContext _mixingContext() => AudioContextConfig(
    focus: AudioContextConfigFocus.mixWithOthers,
    respectSilence: false,
  ).build();

  void dispose() {
    _disposed = true;
    _duckTimer?.cancel();
    for (final done in _horseSoundsDone) {
      done.cancel();
    }
    for (final player in _horsePlayers) {
      player.dispose();
    }
    _ambience.dispose();
  }
}
