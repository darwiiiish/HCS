import 'package:flutter/material.dart';

import '../../l10n/labels.dart';
import '../../models/horse_day.dart';
import '../../theme/app_colors.dart';
import '../../theme/app_fonts.dart';
import '../../theme/telemetry_text.dart';
import '../../data/video_links.dart';
import '../../widgets/hcs_contact_sheet.dart';
import '../../widgets/tint_dot.dart';
import 'sheet_parts.dart';
import 'vital.dart';

/// Plays the stall camera's [clip] of an event, under [title].
typedef PlayClip = void Function(String clip, String title);

/// Opens [vital]'s sheet over the dashboard, breaking [day] down event by
/// event.
void showVitalSheet(
  BuildContext context, {
  required Vital vital,
  required HorseDay day,
  PlayClip? onPlayClip,
}) {
  final sheet = switch (vital) {
    Vital.hydration => _HydrationSheet(day: day, onPlay: onPlayClip),
    Vital.nutrition => _NutritionSheet(day: day, onPlay: onPlayClip),
    Vital.activity => _ActivitySheet(day: day, onPlay: onPlayClip),
    Vital.care => _CareSheet(day: day, onPlay: onPlayClip),
  };
  showDashboardSheet(context, sheet);
}

/// The thumbnail of [clip] from [day], if it has one.
Uri? _thumb(HorseDay day, String? clip) =>
    switch (clip == null ? null : day.thumbnails[clip]) {
      final String url => recordingLink(url),
      null => null,
    };

/// What a card's watch button does: plays [clip], if there is one to play.
VoidCallback? _watch(PlayClip? play, String? clip, String title) =>
    play == null || clip == null ? null : () => play(clip, title);

class _HydrationSheet extends StatelessWidget {
  const _HydrationSheet({required this.day, this.onPlay});

  final HorseDay day;

  /// Plays a drink's clip; a tile shows as playable only with one.
  final PlayClip? onPlay;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final water = day.hydration;
    final tint = Vital.hydration.tint;
    final seconds = water.events.fold(0, (sum, e) => sum + e.seconds);
    return SheetFrame(
      title: l.hydrationTitle,
      description: l.hydrationDescription,
      tint: tint,
      children: [
        SummaryCard(
          label: l.drinkingTime,
          // An hour or more reads in hours and minutes, not 75m 3s.
          value: seconds >= 3600
              ? minutesLabel(l, seconds ~/ 60)
              : secondsLabel(l, seconds),
          sideLabel: l.frequency,
          sideValue: l.drinkingEvents(water.events.length),
          tint: tint,
          goal: l.goalValue(spanLabel(l, water.targetSeconds)),
          tapLabel: l.goalWhy,
          onTap: () => showDashboardSheet(
            context,
            _DrinkingGoalSheet(goalSeconds: water.targetSeconds),
            height: 0.7,
          ),
        ),
        if (water.events.isEmpty)
          _Quiet(text: l.drinksNone)
        else
          _TileGrid(
            tiles: [
              for (final drink in water.events)
                _ClipTile(
                  label: drink.time,
                  detail: secondsLabel(l, drink.seconds),
                  tint: tint,
                  thumbnail: _thumb(day, drink.clip),
                  onPlay: _watch(
                    onPlay,
                    drink.clip,
                    '${l.hydrationTitle} · ${drink.time}',
                  ),
                ),
            ],
          ),
      ],
    );
  }
}

class _NutritionSheet extends StatelessWidget {
  const _NutritionSheet({required this.day, this.onPlay});

  final HorseDay day;

  /// Plays a feed's clip; a tile shows as playable only with one.
  final PlayClip? onPlay;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final food = day.nutrition;
    final tint = Vital.nutrition.tint;
    return SheetFrame(
      title: l.nutritionTitle,
      description: l.nutritionDescription,
      tint: tint,
      children: [
        SummaryCard(
          label: l.eatingTime,
          // To the second, as the dashboard's tile reads it.
          value: spanLabel(l, food.seconds),
          sideLabel: l.frequency,
          sideValue: l.eatingEvents(food.feeds.length),
          tint: tint,
          goal: l.goalValue(spanLabel(l, food.targetSeconds)),
          tapLabel: l.goalWhy,
          onTap: () => showDashboardSheet(
            context,
            _EatingGoalSheet(goalSeconds: food.targetSeconds),
            height: 0.7,
          ),
        ),
        if (food.feeds.isEmpty)
          _Quiet(text: l.feedsNone)
        else
          _TileGrid(
            tiles: [
              for (final feed in food.feeds)
                _ClipTile(
                  label: feed.time,
                  detail: spanLabel(l, feed.seconds),
                  tint: tint,
                  thumbnail: _thumb(day, feed.clip),
                  onPlay: _watch(
                    onPlay,
                    feed.clip,
                    '${l.nutritionTitle} · ${feed.time}',
                  ),
                ),
            ],
          ),
      ],
    );
  }
}

class _ActivitySheet extends StatelessWidget {
  const _ActivitySheet({required this.day, this.onPlay});

  final HorseDay day;

  /// Plays an outing's clips; a tile shows as playable only with one.
  final PlayClip? onPlay;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final move = day.activity;
    final tint = Vital.activity.tint;
    return SheetFrame(
      title: l.activityTitle,
      description: l.activityDescription,
      tint: tint,
      children: [
        SummaryCard(
          label: l.activeTime,
          value: activeLabel(l, move.hours, l.hoursTotal),
          sideLabel: l.goalHours(move.goalHours.toStringAsFixed(1)),
          sideValue: move.goalMet ? l.goalMet : l.goalNotYet,
          tint: tint,
          sideTint: move.goalMet ? Vital.care.tint : Vital.nutrition.tint,
          tapLabel: l.goalWhy,
          onTap: () => showDashboardSheet(
            context,
            _GoalSheet(goalHours: move.goalHours),
            height: 0.7,
          ),
        ),
        if (day.outings.isEmpty)
          _Quiet(text: l.outingsNone)
        else
          for (final outing in day.outings)
            _OutingCard(outing: outing, day: day, tint: tint, onPlay: onPlay),
      ],
    );
  }
}

/// One spell out of the stall: how long it lasted, and the stall camera's
/// clips of the horse walking out and walking back in.
class _OutingCard extends StatelessWidget {
  const _OutingCard({
    required this.outing,
    required this.day,
    required this.tint,
    this.onPlay,
  });

  final Outing outing;
  final HorseDay day;
  final Color tint;
  final PlayClip? onPlay;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: AppColors.surfaceContainer.withValues(alpha: 0.7),
        borderRadius: BorderRadius.circular(20),
        border: Border.all(
          color: AppColors.surfaceContainerHigh.withValues(alpha: 0.9),
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              TintDot(color: tint, size: 6),
              const SizedBox(width: 9),
              Expanded(
                child: Text(
                  l.outingTitle,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    fontFamily: AppFonts.sans,
                    fontSize: 14,
                    height: 18 / 14,
                    fontWeight: FontWeight.w700,
                    color: AppColors.onSurface,
                  ),
                ),
              ),
              const SizedBox(width: 10),
              Text(
                minutesLabel(l, (outing.seconds / 60).round()),
                style: TelemetryText.mono(
                  13,
                  color: tint,
                  weight: FontWeight.w700,
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              Expanded(
                child: _ClipTile(
                  label: l.outingLeaving,
                  detail: outing.time,
                  tint: tint,
                  thumbnail: _thumb(day, outing.clip),
                  onPlay: _watch(
                    onPlay,
                    outing.clip,
                    '${l.outingLeaving} · ${outing.time}',
                  ),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                // Still out: nothing yet to show of it coming back.
                child: outing.ongoing
                    ? _StillOut(tint: tint)
                    : _ClipTile(
                        label: l.outingBack,
                        detail: outing.backTime,
                        tint: tint,
                        thumbnail: _thumb(day, outing.returnClip),
                        onPlay: _watch(
                          onPlay,
                          outing.returnClip,
                          '${l.outingBack} · ${outing.backTime}',
                        ),
                      ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

/// Clip tiles two to a row; an odd last one keeps its half.
class _TileGrid extends StatelessWidget {
  const _TileGrid({required this.tiles});

  final List<Widget> tiles;

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        for (var i = 0; i < tiles.length; i += 2) ...[
          if (i > 0) const SizedBox(height: 10),
          Row(
            children: [
              Expanded(child: tiles[i]),
              const SizedBox(width: 10),
              Expanded(
                child: i + 1 < tiles.length
                    ? tiles[i + 1]
                    : const SizedBox.shrink(),
              ),
            ],
          ),
        ],
      ],
    );
  }
}

/// A short clip to play: what it shows ([label]) and a line more about it
/// ([detail]: when, or how long), over a play button and the clip's
/// [thumbnail] where it has one; dimmed, saying so, when the camera kept none.
class _ClipTile extends StatelessWidget {
  const _ClipTile({
    required this.label,
    required this.detail,
    required this.tint,
    this.thumbnail,
    this.onPlay,
  });

  final String label;
  final String detail;
  final Color tint;
  final Uri? thumbnail;
  final VoidCallback? onPlay;

  @override
  Widget build(BuildContext context) {
    final playable = onPlay != null;
    // Over a picture the tile is a dark screen, whatever the theme, so its
    // words stay light and readable while the picture loads, or if it fails.
    final picture = playable ? thumbnail : null;
    return Semantics(
      button: playable,
      label: '$label $detail',
      child: Material(
        color: picture != null
            ? Colors.black
            : AppColors.surfaceContainerLowest.withValues(alpha: 0.8),
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(14),
          side: BorderSide(
            color: playable
                ? tint.withValues(alpha: 0.35)
                : AppColors.surfaceContainerHigh,
          ),
        ),
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: onPlay,
          child: AspectRatio(
            aspectRatio: 16 / 11,
            child: Stack(
              fit: StackFit.expand,
              children: [
                if (picture != null) ...[
                  Image.network(
                    picture.toString(),
                    fit: BoxFit.cover,
                    errorBuilder: (_, _, _) => const SizedBox.shrink(),
                  ),
                  // Shade at the foot, under the words.
                  const DecoratedBox(
                    decoration: BoxDecoration(
                      gradient: LinearGradient(
                        begin: Alignment.topCenter,
                        end: Alignment.bottomCenter,
                        colors: [Color(0x14000000), Color(0xB3000000)],
                        stops: [0.35, 1],
                      ),
                    ),
                  ),
                ],
                Padding(
                  padding: const EdgeInsets.fromLTRB(12, 10, 12, 10),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Expanded(
                        child: Center(
                          child: Icon(
                            picture != null
                                ? Icons.play_circle_fill
                                : playable
                                ? Icons.play_circle_outline
                                : Icons.videocam_off_outlined,
                            size: playable ? 30 : 22,
                            color: picture != null
                                ? Colors.white.withValues(alpha: 0.92)
                                : playable
                                ? tint
                                : AppColors.outline,
                            shadows: picture != null
                                ? const [
                                    Shadow(
                                      color: Color(0x99000000),
                                      blurRadius: 10,
                                    ),
                                  ]
                                : null,
                          ),
                        ),
                      ),
                      Text(
                        label.toUpperCase(),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: TelemetryText.mono(
                          9.5,
                          color: picture != null
                              ? Colors.white
                              : playable
                              ? AppColors.onSurface
                              : AppColors.outline,
                          weight: FontWeight.w700,
                          spacing: 1.2,
                        ),
                      ),
                      const SizedBox(height: 3),
                      Text(
                        playable
                            ? detail
                            : '$detail · ${context.l10n.outingNoVideo}',
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: TelemetryText.mono(
                          10,
                          color: picture != null
                              ? Colors.white.withValues(alpha: 0.8)
                              : AppColors.outline,
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// Where an outing's coming-back clip will be, while the horse is still out.
class _StillOut extends StatelessWidget {
  const _StillOut({required this.tint});

  final Color tint;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    return Semantics(
      label: l.outingStillOut,
      child: Container(
        decoration: BoxDecoration(
          color: AppColors.surfaceContainerLowest.withValues(alpha: 0.8),
          borderRadius: BorderRadius.circular(14),
          border: Border.all(color: tint.withValues(alpha: 0.35)),
        ),
        child: AspectRatio(
          aspectRatio: 16 / 11,
          child: Padding(
            padding: const EdgeInsets.fromLTRB(12, 10, 12, 10),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Expanded(
                  child: Center(
                    child: Icon(Icons.timelapse, size: 24, color: tint),
                  ),
                ),
                Text(
                  l.outingBack.toUpperCase(),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TelemetryText.mono(
                    9.5,
                    color: AppColors.onSurface,
                    weight: FontWeight.w700,
                    spacing: 1.2,
                  ),
                ),
                const SizedBox(height: 3),
                Text(
                  l.outingStillOut,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TelemetryText.mono(10, color: tint),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// A sheet's single line when there is nothing yet to list.
class _Quiet extends StatelessWidget {
  const _Quiet({required this.text});

  final String text;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 24, horizontal: 12),
      child: Text(
        text,
        textAlign: TextAlign.center,
        style: TextStyle(
          fontFamily: AppFonts.sans,
          fontSize: 13,
          height: 18 / 13,
          color: AppColors.onSurfaceVariant,
        ),
      ),
    );
  }
}

/// One piece of research or guidance behind a goal: who published it (a
/// name of its own, never translated), what it says, and where to read it.
typedef _Source = (String name, String says, String url);

/// A whole number of hours or minutes as a goal reads it: 4.0 reads as 4;
/// 3.5 stays 3.5.
String _goalNumber(double n) =>
    n == n.roundToDouble() ? n.toInt().toString() : n.toStringAsFixed(1);

/// Where the daily movement goal comes from, with the welfare guidance it
/// rests on.
class _GoalSheet extends StatelessWidget {
  const _GoalSheet({required this.goalHours});

  final double goalHours;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final hours = _goalNumber(goalHours);
    return _SourcesSheet(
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
class _DrinkingGoalSheet extends StatelessWidget {
  const _DrinkingGoalSheet({required this.goalSeconds});

  final int goalSeconds;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final minutes = _goalNumber(goalSeconds / 60);
    return _SourcesSheet(
      vital: Vital.hydration,
      title: l.goalWhyMinutesTitle(minutes),
      body: l.drinkingGoalBody(minutes),
      sources: [
        (
          'Nyman & Dahlborn, 2001 · Physiology & Behavior',
          l.sourceNymanDahlborn,
          'https://pubmed.ncbi.nlm.nih.gov/11399288/',
        ),
        (
          'McDonnell et al., 1999 · American Journal of Veterinary Research',
          l.sourceMcDonnell,
          'https://pubmed.ncbi.nlm.nih.gov/?term=Behavior+of+stabled+horses+provided+continuous+or+intermittent+access+to+drinking+water',
        ),
        (
          'NFACC Equine Code Scientists’ Committee, 2012',
          l.sourceWaterNeed,
          'https://www.nfacc.ca/resources/codes-of-practice/equine/Equine_SCReport_Aug23.pdf',
        ),
      ],
    );
  }
}

/// Where the day's eating time goal comes from, with the studies it rests
/// on.
class _EatingGoalSheet extends StatelessWidget {
  const _EatingGoalSheet({required this.goalSeconds});

  final int goalSeconds;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final hours = _goalNumber(goalSeconds / 3600);
    return _SourcesSheet(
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
/// it rests on, each opening where it was published.
class _SourcesSheet extends StatelessWidget {
  const _SourcesSheet({
    required this.vital,
    required this.title,
    required this.body,
    required this.sources,
  });

  final Vital vital;
  final String title;
  final String body;
  final List<_Source> sources;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final tint = vital.tint;
    return SheetFrame(
      title: title,
      tint: tint,
      children: [
        Text(
          body,
          style: TextStyle(
            fontFamily: AppFonts.sans,
            fontSize: 14,
            height: 21 / 14,
            color: AppColors.onSurface,
          ),
        ),
        Padding(
          padding: const EdgeInsetsDirectional.only(start: 4, top: 6),
          child: Text(
            l.goalSources.toUpperCase(),
            style: TelemetryText.mono(9.5, color: tint, spacing: 1.4),
          ),
        ),
        for (final (name, says, url) in sources)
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

class _CareSheet extends StatelessWidget {
  const _CareSheet({required this.day, this.onPlay});

  final HorseDay day;

  /// Plays a visit's clip; a tile shows as playable only with one.
  final PlayClip? onPlay;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final care = day.care;
    final tint = Vital.care.tint;
    return SheetFrame(
      title: l.careTitle,
      description: l.careDescription,
      tint: tint,
      children: [
        SummaryCard(
          label: l.boxEntries,
          value: l.careOf(care.entries.length, care.scheduled),
          sideLabel: l.timeInBox,
          sideValue: minutesLabel(l, care.minutes),
          tint: tint,
        ),
        if (care.entries.isEmpty)
          _Quiet(text: l.careNone)
        else
          _TileGrid(
            tiles: [
              for (final entry in care.entries)
                _ClipTile(
                  label: entry.time,
                  detail: minutesLabel(l, entry.minutes),
                  tint: tint,
                  thumbnail: _thumb(day, entry.clip),
                  onPlay: _watch(
                    onPlay,
                    entry.clip,
                    '${l.careTitle} · ${entry.time}',
                  ),
                ),
            ],
          ),
      ],
    );
  }
}
