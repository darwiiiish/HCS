/// One day in a horse's archive folio: the name the stable gave the day, the
/// figures its dashboard showed by the end of it, and the moments the stall
/// camera kept.
///
/// Placeholder data until the stable's telemetry API keeps a history comes
/// from [StableRepository].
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
  });

  /// The day, at midnight.
  final DateTime date;

  final String title;

  /// How the horse was, to finish "Marzouk was … today":
  /// `vibrant, calm, and in peak form`.
  final String mood;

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

  double get hydration => (litres / litresTarget).clamp(0, 1);
}

/// A clip the stall camera kept from the day.
class ReportMoment {
  const ReportMoment(this.time, this.place, this.title);

  final String time;
  final String place;
  final String title;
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
