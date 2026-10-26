import 'package:flutter/material.dart';

import '../../../l10n/labels.dart';
import '../../../models/horse_day.dart';
import '../../../theme/app_colors.dart';
import '../../../theme/app_fonts.dart';
import '../../../theme/telemetry_text.dart';
import '../../../data/video_links.dart';

/// Plays the stall camera's [clip] of an event, under [title].
typedef PlayClip = void Function(String clip, String title);

/// The thumbnail of [clip] from [day], if it has one.
Uri? clipThumbnail(HorseDay day, String? clip) =>
    switch (clip == null ? null : day.thumbnails[clip]) {
      final String url => recordingLink(url),
      null => null,
    };

/// What a card's watch button does: plays [clip], if there is one to play.
VoidCallback? watchAction(PlayClip? play, String? clip, String title) =>
    play == null || clip == null ? null : () => play(clip, title);

/// Clip tiles two to a row; an odd last one keeps its half.
class ClipTileGrid extends StatelessWidget {
  const ClipTileGrid({super.key, required this.tiles});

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
class ClipTile extends StatelessWidget {
  const ClipTile({
    super.key,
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
            // A little taller when the phone's text is large, for its caption.
            aspectRatio: MediaQuery.textScalerOf(context).scale(10) > 15
                ? 16 / 13
                : 16 / 11,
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
class StillOutTile extends StatelessWidget {
  const StillOutTile({super.key, required this.tint});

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
class QuietLine extends StatelessWidget {
  const QuietLine({super.key, required this.text});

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
