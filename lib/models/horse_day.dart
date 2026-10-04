/// Everything the stall's sensors and cameras recorded about one horse today:
/// what the horse dashboard shows, and what its four vitality sheets break
/// down clip by clip.
///
/// Placeholder data until the stable's telemetry API exists comes from
/// [StableRepository].
class HorseDay {
  const HorseDay({
    required this.wellness,
    required this.hydration,
    required this.nutrition,
    required this.activity,
    required this.care,
    required this.behaviour,
  });

  /// The overall score, 0–1, aggregated over the last 24 hours.
  final double wellness;

  final Hydration hydration;
  final Nutrition nutrition;
  final Activity activity;
  final DailyCare care;

  /// What the horse has been doing, oldest first; the last entry is what it
  /// is doing now.
  final List<Posture> behaviour;

  Posture get currentPosture => behaviour.last;
}

/// Water, measured as time spent at the automatic waterer and converted to
/// volume from its flow rate, one [DrinkEvent] per visit, newest first.
class Hydration {
  const Hydration({required this.target, required this.events});

  /// The day's intake target, in litres.
  final double target;
  final List<DrinkEvent> events;

  double get litres => events.fold(0, (sum, e) => sum + e.litres);

  double get progress => (litres / target).clamp(0, 1);
}

class DrinkEvent {
  const DrinkEvent({
    required this.time,
    required this.seconds,
    required this.litres,
  });

  final String time;
  final int seconds;
  final double litres;

  String get durationLabel => '${seconds ~/ 60}m ${seconds % 60}s';
}

/// Feeds at the manger, weighed by its scale, newest first.
class Nutrition {
  const Nutrition({required this.consumed, required this.feeds});

  /// Share of the day's ration eaten so far, 0–1.
  final double consumed;
  final List<FeedEvent> feeds;

  double get kilograms => feeds.fold(0, (sum, f) => sum + f.kilograms);
}

class FeedEvent {
  const FeedEvent({
    required this.name,
    required this.time,
    required this.minutes,
    required this.kilograms,
  });

  final String name;
  final String time;
  final int minutes;
  final double kilograms;
}

/// Movement picked up by the stall and paddock cameras, newest first.
class Activity {
  const Activity({
    required this.score,
    required this.goalHours,
    required this.sessions,
  });

  /// How good the movement was — gait, variety, no signs of distress — 0–1.
  /// Separate from time on the move, which is [hours].
  final double score;
  final double goalHours;
  final List<ActivitySession> sessions;

  double get hours => sessions.fold(0, (sum, s) => sum + s.minutes) / 60;

  double hoursIn(ActivityPlace place) =>
      sessions
          .where((s) => s.place == place)
          .fold(0, (sum, s) => sum + s.minutes) /
      60;

  bool get goalMet => hours >= goalHours;
}

enum ActivityPlace { paddock, stall }

class ActivitySession {
  const ActivitySession({
    required this.name,
    required this.time,
    required this.minutes,
    required this.place,
  });

  final String name;
  final String time;
  final int minutes;
  final ActivityPlace place;
}

/// The groom's visits to the box, each caught on the stall camera, newest
/// first.
class DailyCare {
  const DailyCare({
    required this.groom,
    required this.scheduled,
    required this.entries,
  });

  final String groom;

  /// How many visits the care plan asks for today.
  final int scheduled;
  final List<CareEntry> entries;

  double get progress => (entries.length / scheduled).clamp(0, 1);

  int get minutes => entries.fold(0, (sum, e) => sum + e.minutes);
}

class CareEntry {
  const CareEntry({
    required this.task,
    required this.note,
    required this.time,
    required this.minutes,
  });

  final String task;
  final String note;
  final String time;
  final int minutes;
}

enum PostureKind {
  standing('Standing', 'Resting upright'),
  rolling('Rolling', 'Rolling'),
  lyingDown('Lying down', 'Resting');

  const PostureKind(this.label, this.liveLabel);

  final String label;

  /// How the live feed describes a horse in this posture right now.
  final String liveLabel;
}

class Posture {
  const Posture({required this.kind, required this.time, this.minutes});

  final PostureKind kind;
  final String time;

  /// How long it lasted; null for the posture the horse is still in.
  final int? minutes;
}
