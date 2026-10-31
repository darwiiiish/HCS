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
    this.timeline = const [],
    this.outings = const [],
    this.thumbnails = const {},
    this.presentation = Presentation.none,
    this.goalNotes = const {},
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
    timeline: switch (json['timeline']) {
      final List entries => [
        for (final t in entries)
          TimelineEntry.fromJson(t as Map<String, dynamic>),
      ],
      // A server from before the timeline: its postures stand in.
      _ => [
        for (final p in json['behaviour'] as List)
          TimelineEntry.fromPosture(
            Posture.fromJson(p as Map<String, dynamic>),
          ),
      ],
    },
    outings: [
      for (final o in json['away'] as List? ?? const [])
        Outing.fromJson(o as Map<String, dynamic>),
    ],
    thumbnails: {
      for (final MapEntry(:key, :value)
          in (json['thumbnails'] as Map<String, dynamic>? ?? const {}).entries)
        key: value as String,
    },
    presentation: switch (json['presentation']) {
      final Map<String, dynamic> p => Presentation.fromJson(p),
      _ => Presentation.none,
    },
    goalNotes: {
      for (final MapEntry(:key, :value)
          in (json['goalNotes'] as Map<String, dynamic>? ?? const {}).entries)
        key: {
          for (final text in (value as Map<String, dynamic>).entries)
            text.key: text.value as String,
        },
    },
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

  /// What the horse has done since midnight, one thing at a time, oldest
  /// first: out of its stall, drinking, eating, or its posture. The last
  /// entry is now.
  final List<TimelineEntry> timeline;

  /// The horse's spells out of its stall, newest first.
  final List<Outing> outings;

  /// Each clip of the day that has a thumbnail, by its file name, with the
  /// link to it, relative to the API.
  final Map<String, String> thumbnails;

  /// How the server words the horse's state right now.
  final Presentation presentation;

  /// The horse's own words for its vitals' "why this goal?" sheets, by vital
  /// (`hydration`…) and then language (`en`, `ar`, `he`), where an admin set
  /// them; the stable's come with [VitalGuide.why].
  final Map<String, Map<String, String>> goalNotes;
}

/// What the server says to show about the horse right now, already in the
/// member's language: the line over the live camera, and notices. The app
/// draws them as they come, so what the stall's AI learns to see reaches
/// members without an app update.
class Presentation {
  const Presentation({this.live, this.notices = const []});

  factory Presentation.fromJson(Map<String, dynamic> json) => Presentation(
    live: json['live'] as String?,
    notices: [
      for (final n in json['notices'] as List? ?? const [])
        Notice.fromJson(n as Map<String, dynamic>),
    ],
  );

  static const none = Presentation();

  /// The line over the live camera; null leaves the app's own.
  final String? live;
  final List<Notice> notices;
}

/// Something to tell the member about the horse now.
class Notice {
  const Notice({required this.tone, required this.title, required this.body});

  factory Notice.fromJson(Map<String, dynamic> json) => Notice(
    tone: NoticeTone.fromApi(json['tone'] as String?),
    title: json['title'] as String? ?? '',
    body: json['body'] as String? ?? '',
  );

  final NoticeTone tone;
  final String title;
  final String body;
}

enum NoticeTone {
  /// Act now.
  alert,

  /// Something is off.
  warn,

  /// Good to know.
  info;

  static NoticeTone fromApi(String? name) =>
      values.firstWhere((t) => t.name == name, orElse: () => NoticeTone.info);
}

/// Water, as time spent drinking at the automatic waterer, one [DrinkEvent]
/// per visit, newest first, against a full day's drinking time.
class Hydration {
  const Hydration({this.targetSeconds = 360, required this.events});

  factory Hydration.fromJson(Map<String, dynamic> json) => Hydration(
    targetSeconds: (json['targetSeconds'] as num?)?.toInt() ?? 360,
    events: [
      for (final e in json['events'] as List)
        DrinkEvent.fromJson(e as Map<String, dynamic>),
    ],
  );

  /// A full day's drinking: the standard 6 minutes, as the API gives it.
  final int targetSeconds;
  final List<DrinkEvent> events;

  /// Time spent drinking so far today.
  int get seconds => events.fold(0, (sum, e) => sum + e.seconds);

  double get progress => _share(seconds.toDouble(), targetSeconds.toDouble());
}

class DrinkEvent {
  const DrinkEvent({required this.at, required this.seconds, this.clip});

  factory DrinkEvent.fromJson(Map<String, dynamic> json) => DrinkEvent(
    at: _time(json['at']),
    seconds: (json['seconds'] as num).toInt(),
    clip: json['clip'] as String?,
  );

  final DateTime at;
  final int seconds;

  /// The stall camera's clip of it, if it kept one.
  final String? clip;

  /// When, on the phone's clock: `14:22`.
  String get time => clockLabel(at);
}

/// Feed, as time spent eating at the feeder, newest first, against a full
/// day's eating time.
class Nutrition {
  const Nutrition({this.targetSeconds = 18000, required this.feeds});

  factory Nutrition.fromJson(Map<String, dynamic> json) => Nutrition(
    targetSeconds: (json['targetSeconds'] as num?)?.toInt() ?? 18000,
    feeds: [
      for (final f in json['feeds'] as List)
        FeedEvent.fromJson(f as Map<String, dynamic>),
    ],
  );

  /// A full day's eating: the standard 5 hours, as the API gives it.
  final int targetSeconds;
  final List<FeedEvent> feeds;

  /// Time spent eating so far today.
  int get seconds => feeds.fold(0, (sum, f) => sum + f.seconds);

  double get progress => _share(seconds.toDouble(), targetSeconds.toDouble());
}

class FeedEvent {
  const FeedEvent({
    required this.name,
    required this.at,
    required this.minutes,
    int? seconds,
    this.clip,
  }) : seconds = seconds ?? minutes * 60;

  factory FeedEvent.fromJson(Map<String, dynamic> json) => FeedEvent(
    name: json['name'] as String,
    at: _time(json['at']),
    minutes: (json['minutes'] as num).toInt(),
    seconds: (json['seconds'] as num?)?.toInt(),
    clip: json['clip'] as String?,
  );

  final String name;
  final DateTime at;
  final int minutes;

  /// How long, to the second; an older API gives only [minutes].
  final int seconds;

  /// The stall camera's clip of it, if it kept one.
  final String? clip;

  String get time => clockLabel(at);
}

/// Time out of the stall, one session per spell out, newest first: the
/// same spells as [HorseDay.outings]. Moving about inside the stall is not
/// activity.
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

  /// Share of the day's goal, 0–1; 1 when there is no goal to reach.
  final double score;
  final double goalHours;
  final List<ActivitySession> sessions;

  double get hours => sessions.fold(0, (sum, s) => sum + s.seconds) / 3600;

  bool get goalMet => hours >= goalHours;
}

enum ActivityPlace { paddock, stall }

class ActivitySession {
  const ActivitySession({
    required this.name,
    required this.at,
    required this.minutes,
    int? seconds,
    required this.place,
  }) : seconds = seconds ?? minutes * 60;

  factory ActivitySession.fromJson(Map<String, dynamic> json) =>
      ActivitySession(
        name: json['name'] as String,
        at: _time(json['at']),
        minutes: (json['minutes'] as num).toInt(),
        seconds: (json['seconds'] as num?)?.toInt(),
        place: json['place'] == 'paddock'
            ? ActivityPlace.paddock
            : ActivityPlace.stall,
      );

  final String name;
  final DateTime at;
  final int minutes;

  /// How long, to the second; an older API gives only [minutes].
  final int seconds;
  final ActivityPlace place;

  String get time => clockLabel(at);
}

/// A spell of the horse out of its stall: it left at [at] and came back at
/// [until], each caught by the stall camera. One across midnight starts, or
/// ends, at midnight, without the clip of its end on the other day.
class Outing {
  const Outing({
    required this.at,
    required this.until,
    required this.minutes,
    int? seconds,
    this.ongoing = false,
    this.clip,
    this.returnClip,
  }) : seconds = seconds ?? minutes * 60;

  factory Outing.fromJson(Map<String, dynamic> json) => Outing(
    at: _time(json['at']),
    until: _time(json['until']),
    minutes: (json['minutes'] as num).toInt(),
    seconds: (json['seconds'] as num?)?.toInt(),
    ongoing: json['ongoing'] as bool? ?? false,
    clip: json['clip'] as String?,
    returnClip: json['returnClip'] as String?,
  );

  final DateTime at;

  /// When it came back; while it is still out ([ongoing]), now.
  final DateTime until;
  final int minutes;

  /// How long, to the second; an older API gives only [minutes].
  final int seconds;

  /// Still out of its stall.
  final bool ongoing;

  /// The stall camera's clip of the horse walking out, if it kept one.
  final String? clip;

  /// And of it walking back in.
  final String? returnClip;

  String get time => clockLabel(at);
  String get backTime => clockLabel(until);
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

  double get progress =>
      _share(entries.length.toDouble(), scheduled.toDouble());

  /// Time in the box, all visits together, to the nearest minute.
  int get minutes =>
      (entries.fold(0, (sum, e) => sum + e.seconds) / 60).round();
}

class CareEntry {
  const CareEntry({
    required this.task,
    required this.note,
    required this.at,
    required this.minutes,
    int? seconds,
    this.clip,
  }) : seconds = seconds ?? minutes * 60;

  factory CareEntry.fromJson(Map<String, dynamic> json) => CareEntry(
    task: json['task'] as String,
    note: json['note'] as String? ?? '',
    at: _time(json['at']),
    minutes: (json['minutes'] as num).toInt(),
    seconds: (json['seconds'] as num?)?.toInt(),
    clip: json['clip'] as String?,
  );

  final String task;
  final String note;

  /// The stall camera's clip of the visit, if it kept one.
  final String? clip;
  final DateTime at;
  final int minutes;

  /// How long, to the second; an older API gives only [minutes].
  final int seconds;

  String get time => clockLabel(at);
}

enum PostureKind {
  standing('standing'),
  rolling('rolling'),
  lyingDown('lying_down');

  const PostureKind(this.apiName);

  /// How the API spells it.
  final String apiName;

  static PostureKind fromApi(String? name) => values.firstWhere(
    (kind) => kind.apiName == name,
    orElse: () => PostureKind.standing,
  );
}

class Posture {
  const Posture({
    required this.kind,
    required this.at,
    this.minutes,
    this.clip,
  });

  factory Posture.fromJson(Map<String, dynamic> json) => Posture(
    kind: PostureKind.fromApi(json['kind'] as String?),
    at: _time(json['at']),
    minutes: (json['minutes'] as num?)?.toInt(),
    clip: json['clip'] as String?,
  );

  final PostureKind kind;
  final DateTime at;

  /// How long it lasted; null for the posture the horse is still in.
  final int? minutes;

  /// The stall camera's clip of the horse settling into it, if it kept one.
  final String? clip;

  String get time => clockLabel(at);
}

/// What the horse was doing, on the behaviour timeline.
enum BehaviourKind {
  standing('standing'),
  rolling('rolling'),
  lyingDown('lying_down'),
  out('out'),

  /// Back in the stall: a moment, not a spell; it always follows [out].
  back('in'),
  drinking('drinking'),
  eating('eating');

  const BehaviourKind(this.apiName);

  /// How the API spells it.
  final String apiName;

  static BehaviourKind fromApi(String? name) => values.firstWhere(
    (kind) => kind.apiName == name,
    orElse: () => BehaviourKind.standing,
  );
}

/// One spell on the behaviour timeline.
class TimelineEntry {
  const TimelineEntry({
    required this.kind,
    required this.at,
    this.seconds,
    this.clip,
  });

  factory TimelineEntry.fromJson(Map<String, dynamic> json) => TimelineEntry(
    kind: BehaviourKind.fromApi(json['kind'] as String?),
    at: _time(json['at']),
    seconds: (json['seconds'] as num?)?.toInt(),
    clip: json['clip'] as String?,
  );

  factory TimelineEntry.fromPosture(Posture posture) => TimelineEntry(
    kind: BehaviourKind.fromApi(posture.kind.apiName),
    at: posture.at,
    seconds: posture.minutes == null ? null : posture.minutes! * 60,
    clip: posture.clip,
  );

  final BehaviourKind kind;
  final DateTime at;

  /// How long it lasted; null while it is still going on.
  final int? seconds;

  /// The stall camera's clip of it starting, if it kept one.
  final String? clip;

  String get time => clockLabel(at);
}

double _double(Object? value) => (value as num?)?.toDouble() ?? 0;

/// An instant from the API, on the phone's clock.
DateTime _time(Object? value) => DateTime.parse(value! as String).toLocal();

/// [part] of [whole], 0–1; with no whole to reach nothing is due, so it is
/// all done.
double _share(double part, double whole) =>
    whole > 0 ? (part / whole).clamp(0, 1).toDouble() : 1;
