import '../utils/formatters.dart';

/// Everything the stall's cameras and sensors recorded about one horse today:
/// what the horse dashboard shows, and what its four vitality sheets break
/// down clip by clip. Built by the API from the vision pipeline's detections.
class HorseDay {
  const HorseDay({
    required this.wellness,
    required this.hydration,
    required this.nutrition,
    required this.activity,
    required this.care,
    required this.behaviour,
  });

  factory HorseDay.fromJson(Map<String, dynamic> json) => HorseDay(
    wellness: _double(json['wellness']),
    hydration: Hydration.fromJson(json['hydration'] as Map<String, dynamic>),
    nutrition: Nutrition.fromJson(json['nutrition'] as Map<String, dynamic>),
    activity: Activity.fromJson(json['activity'] as Map<String, dynamic>),
    care: DailyCare.fromJson(json['care'] as Map<String, dynamic>),
    behaviour: [
      for (final p in json['behaviour'] as List)
        Posture.fromJson(p as Map<String, dynamic>),
    ],
  );

  /// The overall score, 0–1, so far today.
  final double wellness;

  final Hydration hydration;
  final Nutrition nutrition;
  final Activity activity;
  final DailyCare care;

  /// What the horse has been doing, oldest first; the last entry is what it
  /// is doing now.
  final List<Posture> behaviour;

  /// What the horse is doing now; null until a camera has seen it today.
  Posture? get currentPosture => behaviour.isEmpty ? null : behaviour.last;
}

/// Water, measured as time spent at the automatic waterer and converted to
/// volume from its flow rate, one [DrinkEvent] per visit, newest first.
class Hydration {
  const Hydration({required this.target, required this.events});

  factory Hydration.fromJson(Map<String, dynamic> json) => Hydration(
    target: _double(json['target']),
    events: [
      for (final e in json['events'] as List)
        DrinkEvent.fromJson(e as Map<String, dynamic>),
    ],
  );

  /// The day's intake target, in litres.
  final double target;
  final List<DrinkEvent> events;

  double get litres => events.fold(0, (sum, e) => sum + e.litres);

  double get progress => _share(litres, target);
}

class DrinkEvent {
  const DrinkEvent({
    required this.at,
    required this.seconds,
    required this.litres,
  });

  factory DrinkEvent.fromJson(Map<String, dynamic> json) => DrinkEvent(
    at: _time(json['at']),
    seconds: (json['seconds'] as num).toInt(),
    litres: _double(json['litres']),
  );

  final DateTime at;
  final int seconds;
  final double litres;

  /// When, on the phone's clock: `14:22`.
  String get time => clockLabel(at);

  String get durationLabel => '${seconds ~/ 60}m ${seconds % 60}s';
}

/// Feeds at the manger, weighed by its scale, newest first.
class Nutrition {
  const Nutrition({required this.consumed, required this.feeds});

  factory Nutrition.fromJson(Map<String, dynamic> json) => Nutrition(
    consumed: _double(json['consumed']),
    feeds: [
      for (final f in json['feeds'] as List)
        FeedEvent.fromJson(f as Map<String, dynamic>),
    ],
  );

  /// Share of the day's ration eaten so far, 0–1.
  final double consumed;
  final List<FeedEvent> feeds;

  double get kilograms => feeds.fold(0, (sum, f) => sum + f.kilograms);
}

class FeedEvent {
  const FeedEvent({
    required this.name,
    required this.at,
    required this.minutes,
    required this.kilograms,
  });

  factory FeedEvent.fromJson(Map<String, dynamic> json) => FeedEvent(
    name: json['name'] as String,
    at: _time(json['at']),
    minutes: (json['minutes'] as num).toInt(),
    kilograms: _double(json['kilograms']),
  );

  final String name;
  final DateTime at;
  final int minutes;
  final double kilograms;

  String get time => clockLabel(at);
}

/// Movement picked up by the stall and paddock cameras, newest first.
class Activity {
  const Activity({
    required this.score,
    required this.goalHours,
    required this.sessions,
  });

  factory Activity.fromJson(Map<String, dynamic> json) => Activity(
    score: _double(json['score']),
    goalHours: _double(json['goalHours']),
    sessions: [
      for (final s in json['sessions'] as List)
        ActivitySession.fromJson(s as Map<String, dynamic>),
    ],
  );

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
    required this.at,
    required this.minutes,
    required this.place,
  });

  factory ActivitySession.fromJson(Map<String, dynamic> json) =>
      ActivitySession(
        name: json['name'] as String,
        at: _time(json['at']),
        minutes: (json['minutes'] as num).toInt(),
        place: json['place'] == 'paddock'
            ? ActivityPlace.paddock
            : ActivityPlace.stall,
      );

  final String name;
  final DateTime at;
  final int minutes;
  final ActivityPlace place;

  String get time => clockLabel(at);
}

/// The groom's visits to the box, each caught on the stall camera, newest
/// first.
class DailyCare {
  const DailyCare({
    required this.groom,
    required this.scheduled,
    required this.entries,
  });

  factory DailyCare.fromJson(Map<String, dynamic> json) => DailyCare(
    groom: json['groom'] as String? ?? '',
    scheduled: (json['scheduled'] as num).toInt(),
    entries: [
      for (final e in json['entries'] as List)
        CareEntry.fromJson(e as Map<String, dynamic>),
    ],
  );

  final String groom;

  /// How many visits the care plan asks for today.
  final int scheduled;
  final List<CareEntry> entries;

  double get progress => _share(entries.length.toDouble(), scheduled.toDouble());

  int get minutes => entries.fold(0, (sum, e) => sum + e.minutes);
}

class CareEntry {
  const CareEntry({
    required this.task,
    required this.note,
    required this.at,
    required this.minutes,
  });

  factory CareEntry.fromJson(Map<String, dynamic> json) => CareEntry(
    task: json['task'] as String,
    note: json['note'] as String? ?? '',
    at: _time(json['at']),
    minutes: (json['minutes'] as num).toInt(),
  );

  final String task;
  final String note;
  final DateTime at;
  final int minutes;

  String get time => clockLabel(at);
}

enum PostureKind {
  standing('Standing', 'Resting upright', 'standing'),
  rolling('Rolling', 'Rolling', 'rolling'),
  lyingDown('Lying down', 'Resting', 'lying_down');

  const PostureKind(this.label, this.liveLabel, this.apiName);

  final String label;

  /// How the live feed describes a horse in this posture right now.
  final String liveLabel;

  /// How the API spells it.
  final String apiName;

  static PostureKind fromApi(String? name) => values.firstWhere(
    (kind) => kind.apiName == name,
    orElse: () => PostureKind.standing,
  );
}

class Posture {
  const Posture({required this.kind, required this.at, this.minutes});

  factory Posture.fromJson(Map<String, dynamic> json) => Posture(
    kind: PostureKind.fromApi(json['kind'] as String?),
    at: _time(json['at']),
    minutes: (json['minutes'] as num?)?.toInt(),
  );

  final PostureKind kind;
  final DateTime at;

  /// How long it lasted; null for the posture the horse is still in.
  final int? minutes;

  String get time => clockLabel(at);
}

double _double(Object? value) => (value as num?)?.toDouble() ?? 0;

/// An instant from the API, on the phone's clock.
DateTime _time(Object? value) => DateTime.parse(value! as String).toLocal();

/// [part] of [whole], 0–1; 0 when there is no whole to measure against.
double _share(double part, double whole) =>
    whole > 0 ? (part / whole).clamp(0, 1).toDouble() : 0;
