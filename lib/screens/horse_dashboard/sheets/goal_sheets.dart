import 'package:flutter/material.dart';

import '../../../l10n/labels.dart';
import '../../../services/vital_guides.dart';
import '../../../theme/app_colors.dart';
import '../../../theme/app_fonts.dart';
import '../../../theme/telemetry_text.dart';
import '../../../utils/open_external.dart';
import '../sheet_parts.dart';
import '../vital.dart';

/// One piece of research or guidance behind a goal: who published it (a
/// name of its own, never translated), what it says, and where to read it.
typedef _Source = (String name, String says, String url);

/// A whole number of hours or minutes as a goal reads it: 4.0 reads as 4;
/// 3.5 stays 3.5.
String _goalNumber(double n) =>
    n == n.roundToDouble() ? n.toInt().toString() : n.toStringAsFixed(1);

/// Where the daily movement goal comes from, with the welfare guidance it
/// rests on.
class MovementGoalSheet extends StatelessWidget {
  const MovementGoalSheet({super.key, required this.goalHours, this.note});

  final double goalHours;

  /// The horse's own words for it, by language; the stable's otherwise.
  final Map<String, String>? note;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final hours = _goalNumber(goalHours);
    return _SourcesSheet(
      goal: hours,
      note: note,
      vital: Vital.activity,
      title: l.goalWhyTitle(hours),
      body: l.goalWhyBody(hours),
      sources: [
        (
          'British Horse Society',
          l.sourceBhs,
          'https://www.bhs.org.uk/horse-care-and-welfare/ownership-loaning/where-to-keep-your-horse/',
        ),
        (
          'RSPCA UK',
          l.sourceRspcaUk,
          'https://www.rspca.org.uk/en/adviceandwelfare/pets/horses/environment',
        ),
        (
          'RSPCA Australia',
          l.sourceRspcaAuExercise,
          'https://kb.rspca.org.au/categories/sport-entertainment-and-work/recreational-horses/caring-for-your-horse/how-much-should-i-exercise-my-horse',
        ),
        (
          'RSPCA Australia',
          l.sourceRspcaAuStabling,
          'https://kb.rspca.org.au/categories/sport-entertainment-and-work/recreational-horses/caring-for-your-horse/should-i-stable-my-horse',
        ),
      ],
    );
  }
}

/// Where the day's drinking time goal comes from, with the studies it rests
/// on.
class DrinkingGoalSheet extends StatelessWidget {
  const DrinkingGoalSheet({super.key, required this.goalSeconds, this.note});

  final int goalSeconds;

  /// The horse's own words for it, by language; the stable's otherwise.
  final Map<String, String>? note;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final minutes = _goalNumber(goalSeconds / 60);
    return _SourcesSheet(
      goal: minutes,
      note: note,
      vital: Vital.hydration,
      title: l.goalWhyMinutesTitle(minutes),
      body: l.drinkingGoalBody(minutes),
      // Newest first.
      sources: [
        (
          'Giannone et al., 2026 · Veterinary Quarterly',
          l.sourceGiannone,
          'https://doi.org/10.1080/01652176.2026.2665442',
        ),
        (
          'Nyman & Dahlborn, 2001 · Physiology & Behavior',
          l.sourceNymanDahlborn,
          'https://pubmed.ncbi.nlm.nih.gov/11399288/',
        ),
        (
          'Iowa State University Extension',
          l.sourceIowaState,
          'https://www.extension.iastate.edu/equine/water-quality-horses',
        ),
      ],
    );
  }
}

/// Why the horse has the care visits it has a day, with the guidance it
/// rests on, as HCS lists it.
class CareGoalSheet extends StatelessWidget {
  const CareGoalSheet({super.key, required this.visits, this.note});

  final int visits;

  /// The horse's own words for it, by language; the stable's otherwise.
  final Map<String, String>? note;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    return _SourcesSheet(
      goal: '$visits',
      note: note,
      vital: Vital.care,
      title: l.careGoalTitle(visits),
      body: l.careGoalBody(visits),
      sources: const [],
    );
  }
}

/// Where the day's eating time goal comes from, with the studies it rests
/// on.
class EatingGoalSheet extends StatelessWidget {
  const EatingGoalSheet({super.key, required this.goalSeconds, this.note});

  final int goalSeconds;

  /// The horse's own words for it, by language; the stable's otherwise.
  final Map<String, String>? note;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final hours = _goalNumber(goalSeconds / 3600);
    return _SourcesSheet(
      goal: hours,
      note: note,
      vital: Vital.nutrition,
      title: l.goalWhyTitle(hours),
      body: l.eatingGoalBody(hours),
      sources: [
        (
          'Ragnarsson, Víkingsdóttir & Stefánsdóttir, 2024 · Animals',
          l.sourceRagnarsson,
          'https://doi.org/10.3390/ani14081211',
        ),
        (
          'Auer, Kelemen, Engl & Jenner, 2021 · Animals',
          l.sourceAuer,
          'https://doi.org/10.3390/ani11030850',
        ),
        (
          'NFACC Equine Code Scientists’ Committee, 2012',
          l.sourceFreeHay,
          'https://www.nfacc.ca/resources/codes-of-practice/equine/Equine_SCReport_Aug23.pdf',
        ),
      ],
    );
  }
}

/// Why a goal is what it is: a word on it, then the research or guidance
/// it rests on, each opening where it was published. The sources are HCS's
/// for the vital as an admin last set them ([VitalGuides]), in the app's
/// language; until they have been read, the ones the app was built with. Its
/// words above them are the horse's own where an admin set them, else the
/// stable's, else the app's.
class _SourcesSheet extends StatelessWidget {
  const _SourcesSheet({
    required this.vital,
    required this.title,
    required this.body,
    required this.sources,
    required this.goal,
    this.note,
  });

  final Vital vital;
  final String title;

  /// The app's own words, for when HCS has set none.
  final String body;
  final List<_Source> sources;

  /// The goal's number as the title shows it, for `{goal}` in HCS's words.
  final String goal;

  /// The horse's own words, by language.
  final Map<String, String>? note;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final tint = vital.tint;
    final language = Localizations.localeOf(context).languageCode;
    final guide = VitalGuidesScope.maybeOf(context)?.of(vital.name);
    final shown = guide == null
        ? sources
        : [
            for (final s in guide.sources)
              (s.name, s.summaryIn(language), s.url),
          ];
    // The horse's own words, the stable's, or the app's own.
    String? wordsOf(Map<String, String>? texts) {
      final own = texts?[language]?.trim() ?? '';
      if (own.isNotEmpty) return own;
      final english = texts?['en']?.trim() ?? '';
      return english.isNotEmpty ? english : null;
    }

    final said =
        (wordsOf(note) ?? wordsOf(guide?.why))?.replaceAll('{goal}', goal) ??
        body;
    return SheetFrame(
      title: title,
      tint: tint,
      children: [
        Text(
          said,
          style: TextStyle(
            fontFamily: AppFonts.sans,
            fontSize: 14,
            height: 21 / 14,
            color: AppColors.onSurface,
          ),
        ),
        if (shown.isNotEmpty)
          Padding(
            padding: const EdgeInsetsDirectional.only(start: 4, top: 6),
            child: Text(
              l.goalSources.toUpperCase(),
              style: TelemetryText.mono(9.5, color: tint, spacing: 1.4),
            ),
          ),
        for (final (name, says, url) in shown)
          _SourceRow(
            name: name,
            says: says,
            onOpen: () => openExternal(context, Uri.parse(url)),
          ),
      ],
    );
  }
}

/// One piece of guidance: who published it and what it says, opening the
/// page itself.
class _SourceRow extends StatelessWidget {
  const _SourceRow({
    required this.name,
    required this.says,
    required this.onOpen,
  });

  final String name;
  final String says;
  final VoidCallback onOpen;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: AppColors.surfaceContainer.withValues(alpha: 0.7),
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(16),
        side: BorderSide(
          color: AppColors.surfaceContainerHigh.withValues(alpha: 0.9),
        ),
      ),
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: onOpen,
        child: Padding(
          padding: const EdgeInsetsDirectional.fromSTEB(14, 12, 12, 12),
          child: Row(
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      name,
                      style: TextStyle(
                        fontFamily: AppFonts.sans,
                        fontSize: 13.5,
                        height: 18 / 13.5,
                        fontWeight: FontWeight.w700,
                        color: AppColors.onSurface,
                      ),
                    ),
                    const SizedBox(height: 3),
                    Text(
                      says,
                      style: TextStyle(
                        fontFamily: AppFonts.sans,
                        fontSize: 12.5,
                        height: 17 / 12.5,
                        color: AppColors.onSurfaceVariant,
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 10),
              Icon(Icons.open_in_new, size: 16, color: AppColors.outline),
            ],
          ),
        ),
      ),
    );
  }
}
