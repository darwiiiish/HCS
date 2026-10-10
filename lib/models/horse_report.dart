import '../utils/formatters.dart';

/// One day in a horse's archive folio: the name the stable gave the day, the
/// figures its dashboard showed by the end of it, and the moments the stall
/// camera kept. Filed by the API after each day ends; today's is built live.
class DailyReport {
  const DailyReport({
    required this.date,
    required this.title,
    required this.mood,
    required this.wellness,
    required this.litres,
    required this.litresTarget,
    required this.kilograms,
    required this.eaten,
    required this.activeHours,
    required this.activeGoalHours,
    required this.careVisits,
    required this.careScheduled,
    required this.moments,
    this.narrative,
  });

  factory DailyReport.fromJson(Map<String, dynamic> json) {
    final date = DateTime.parse(json['date'] as String);
    return DailyReport(
      // The club's calendar day, as a local midnight.
      date: DateTime(date.year, date.month, date.day),
      title: json['title'] as String,
      mood: json['mood'] as String,
      narrative: ReportNarrative.fromApi(json['narrative'] as String?),
      wellness: _double(json['wellness']),
      litres: _double(json['litres']),
      litresTarget: _double(json['litresTarget']),
      kilograms: _double(json['kilograms']),
      eaten: _double(json['eaten']),
      activeHours: _double(json['activeHours']),
      activeGoalHours: _double(json['activeGoalHours']),
      careVisits: (json['careVisits'] as num).toInt(),
      careScheduled: (json['careScheduled'] as num).toInt(),
      moments: [
        for (final m in json['moments'] as List)
          ReportMoment.fromJson(m as Map<String, dynamic>),
      ],
    );
  }

  /// The day, at midnight.
  final DateTime date;

  final String title;

  /// How the horse was, to finish "Marzouk was … today":
  /// `vibrant, calm, and in peak form`.
  final String mood;

  /// Which of the club's stock narratives [title] and [mood] are, so the app
  /// can show them in the member's language; null for words an admin wrote,
  /// which are shown as written.
  final ReportNarrative? narrative;

  /// The overall score, 0–1, as the dashboard's wellness ring showed it.
  final double wellness;

  /// Water drunk, in litres, against the day's target.
  final double litres;
  final double litresTarget;

  /// Feed weighed out of the manger, in kilograms.
  final double kilograms;

  /// Share of the day's ration eaten, 0–1.
  final double eaten;

  /// Time on the move, paddock and stall together, against the day's goal.
  final double activeHours;
  final double activeGoalHours;

  final int careVisits;
  final int careScheduled;

  /// The day's highlights from the stall camera, earliest first.
  final List<ReportMoment> moments;

  double get hydration =>
      litresTarget > 0 ? (litres / litresTarget).clamp(0, 1).toDouble() : 0;
}

/// A clip the stall camera kept from the day.
class ReportMoment {
  const ReportMoment({
    required this.at,
    required this.place,
    required this.title,
  });

  factory ReportMoment.fromJson(Map<String, dynamic> json) => ReportMoment(
    at: DateTime.parse(json['at'] as String).toLocal(),
    place: json['place'] as String,
    title: json['title'] as String,
  );

  final DateTime at;
  final String place;
  final String title;

  /// When, on the phone's clock: `09:00`.
  String get time => clockLabel(at);
}

/// The reports in [reports] dated within the [days] days ending on [today],
/// today included, in the order they were given.
List<DailyReport> reportsInLastDays(
  Iterable<DailyReport> reports, {
  required DateTime today,
  required int days,
}) {
  final start = DateTime(today.year, today.month, today.day + 1 - days);
  return [
    for (final r in reports)
      if (!r.date.isBefore(start) && !r.date.isAfter(today)) r,
  ];
}

/// Mean wellness of [reports], 0–1; null when there are none.
double? meanWellness(Iterable<DailyReport> reports) {
  if (reports.isEmpty) return null;
  return reports.fold<double>(0, (sum, r) => sum + r.wellness) / reports.length;
}

double _double(Object? value) => (value as num?)?.toDouble() ?? 0;

/// The stock narratives the club's API names a day with
/// (backend/src/reports/narrative.ts).
enum ReportNarrative {
  restless('restless'),
  lightOnWater('light_on_water'),
  offFeed('off_feed'),
  highEnergy('high_energy'),
  deepRest('deep_rest'),
  vibrant('vibrant'),
  settled('settled'),
  quiet('quiet');

  const ReportNarrative(this.apiName);

  /// How the API spells it.
  final String apiName;

  static ReportNarrative? fromApi(String? name) {
    for (final narrative in values) {
      if (narrative.apiName == name) return narrative;
    }
    return null;
  }
}
