/// One of the four vitals as HCS sets it for the stable: its goal, which a
/// horse may have its own of (the horse's day carries the one it is
/// measured against), and the research and guidance it rests on, which the
/// app lists under the goal.
class VitalGuide {
  const VitalGuide({
    required this.vital,
    required this.target,
    required this.unit,
    required this.sources,
  });

  factory VitalGuide.fromJson(Map<String, dynamic> json) => VitalGuide(
    vital: json['vital'] as String,
    target: (json['target'] as num).toDouble(),
    unit: json['unit'] as String,
    sources: [
      for (final s in json['sources'] as List<dynamic>)
        VitalSource.fromJson(s as Map<String, dynamic>),
    ],
  );

  /// `hydration`, `nutrition`, `activity` or `care`.
  final String vital;

  /// The stable's goal, in [unit]: minutes, hours or visits.
  final double target;
  final String unit;

  /// In the order HCS lists them.
  final List<VitalSource> sources;
}

/// Who published a piece of research or guidance, what it says, and where
/// to read it.
class VitalSource {
  const VitalSource({
    required this.name,
    required this.url,
    required this.summary,
  });

  factory VitalSource.fromJson(Map<String, dynamic> json) => VitalSource(
    name: json['name'] as String,
    url: json['url'] as String,
    summary: {
      for (final entry in (json['summary'] as Map<String, dynamic>).entries)
        entry.key: entry.value as String,
    },
  );

  /// As it is published: never translated.
  final String name;
  final String url;

  /// What it says, by language code (`en`, `ar`, `he`).
  final Map<String, String> summary;

  /// What it says in [language], or in English where HCS left that blank.
  String summaryIn(String language) {
    final text = summary[language]?.trim() ?? '';
    return text.isNotEmpty ? text : summary['en'] ?? '';
  }
}
