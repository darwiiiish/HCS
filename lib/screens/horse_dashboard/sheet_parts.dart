import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../theme/app_colors.dart';
import '../../theme/app_fonts.dart';
import '../../theme/telemetry_text.dart';
import '../../widgets/camera/footage_viewer.dart';
import '../../widgets/round_icon_button.dart';
import '../../widgets/tint_dot.dart';
import 'dashboard_chrome.dart';

/// Opens [sheet] over the dashboard as a draggable panel [height] of the
/// screen tall.
void showDashboardSheet(
  BuildContext context,
  Widget sheet, {
  double height = 0.88,
}) {
  showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    backgroundColor: Colors.transparent,
    barrierColor: Colors.black.withValues(alpha: 0.72),
    builder: (context) => DraggableScrollableSheet(
      expand: false,
      initialChildSize: height,
      minChildSize: math.min(0.45, height),
      maxChildSize: math.max(0.95, height),
      builder: (context, controller) =>
          PrimaryScrollController(controller: controller, child: sheet),
    ),
  );
}

/// The frame all four vitality sheets share: a grab handle, the title with
/// its vital's dot, the sensor it comes from, a close button, and below them
/// a scrolling column of [children].
class SheetFrame extends StatelessWidget {
  const SheetFrame({
    super.key,
    required this.title,
    required this.source,
    required this.tint,
    required this.children,
  });

  final String title;

  /// Where the figures come from, set in small caps under the title.
  final String source;
  final Color tint;
  final List<Widget> children;

  @override
  Widget build(BuildContext context) {
    return Container(
      decoration: BoxDecoration(
        color: AppColors.surfaceContainerLow,
        borderRadius: const BorderRadius.vertical(top: Radius.circular(28)),
        border: Border.all(
          color: AppColors.surfaceContainerHigh.withValues(alpha: 0.9),
        ),
      ),
      child: Column(
        children: [
          const SizedBox(height: 10),
          Container(
            width: 40,
            height: 4,
            decoration: BoxDecoration(
              color: AppColors.outline.withValues(alpha: 0.45),
              borderRadius: BorderRadius.circular(999),
            ),
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(22, 18, 16, 16),
            child: Row(
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          TintDot(color: tint, size: 7),
                          const SizedBox(width: 10),
                          Flexible(
                            child: Text(
                              title,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: TelemetryText.serif(
                                20,
                                weight: FontWeight.w700,
                              ),
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 6),
                      Text(
                        source.toUpperCase(),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: TelemetryText.mono(
                          9.5,
                          color: tint,
                          weight: FontWeight.w500,
                          spacing: 1.2,
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(width: 12),
                RoundIconButton(
                  icon: Icons.close,
                  label: 'Close',
                  onTap: () => Navigator.of(context).maybePop(),
                ),
              ],
            ),
          ),
          Divider(
            height: 1,
            color: AppColors.surfaceContainerHigh.withValues(alpha: 0.9),
          ),
          Expanded(
            child: ListView(
              primary: true,
              padding: EdgeInsets.fromLTRB(
                16,
                18,
                16,
                24 + MediaQuery.of(context).padding.bottom,
              ),
              children: [
                for (var i = 0; i < children.length; i++) ...[
                  if (i > 0) const SizedBox(height: 14),
                  children[i],
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }
}

/// The headline at the top of a sheet: the day's figure large on the left,
/// a supporting count on the right.
class SummaryCard extends StatelessWidget {
  const SummaryCard({
    super.key,
    required this.label,
    required this.value,
    required this.sideLabel,
    required this.sideValue,
    required this.tint,
    this.sideTint,
  });

  final String label;
  final String value;
  final String sideLabel;
  final String sideValue;
  final Color tint;
  final Color? sideTint;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.fromLTRB(18, 18, 18, 20),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(20),
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [
            tint.withValues(alpha: 0.10),
            AppColors.surfaceContainerLowest.withValues(alpha: 0.6),
          ],
        ),
        border: Border.all(color: tint.withValues(alpha: 0.35)),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.end,
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  label.toUpperCase(),
                  style: TelemetryText.mono(9.5, color: tint, spacing: 1.4),
                ),
                const SizedBox(height: 8),
                FittedBox(
                  fit: BoxFit.scaleDown,
                  alignment: Alignment.centerLeft,
                  child: Text(
                    value,
                    maxLines: 1,
                    style: TelemetryText.serif(30),
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(width: 12),
          Column(
            crossAxisAlignment: CrossAxisAlignment.end,
            children: [
              Text(
                sideLabel.toUpperCase(),
                style: TelemetryText.mono(
                  9.5,
                  color: AppColors.onSurfaceVariant,
                  spacing: 1.2,
                ),
              ),
              const SizedBox(height: 6),
              Text(
                sideValue,
                style: TelemetryText.mono(
                  12,
                  color: sideTint ?? tint,
                  weight: FontWeight.w700,
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

/// One recorded event in a sheet: a title line with its figure, and the clip
/// the stall camera caught of it underneath.
class ClipCard extends StatelessWidget {
  const ClipCard({
    super.key,
    required this.title,
    this.duration,
    this.figure,
    required this.tint,
    required this.frame,
    required this.frameAlignment,
    required this.tags,
    required this.viewerTitle,
    this.note,
    this.noteTrailing,
  });

  final String title;

  /// How long the event lasted, set small beside [title].
  final String? duration;

  /// What it came to — litres, kilograms, hours — on the right.
  final String? figure;
  final Color tint;
  final String frame;

  /// Which part of the still this clip's thumbnail is zoomed in on, so a
  /// sheet of clips from the one camera does not repeat the same picture.
  final Alignment frameAlignment;

  /// The small chips in the thumbnail's corner: where, then when.
  final List<String> tags;
  final String viewerTitle;
  final String? note;
  final Widget? noteTrailing;

  void _play(BuildContext context) {
    HapticFeedback.selectionClick();
    Navigator.of(context).push(
      FootageViewer.route(
        frame: frame,
        title: viewerTitle,
        detail: tags.join(' · '),
        live: false,
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.fromLTRB(14, 14, 14, 14),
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
              // The title takes whatever the figure leaves, with the
              // duration riding just after it.
              Expanded(
                child: Row(
                  children: [
                    Flexible(
                      child: Text(
                        title,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                          fontFamily: AppFonts.sans,
                          fontSize: 14,
                          height: 18 / 14,
                          fontWeight: FontWeight.w700,
                          color: AppColors.onSurface,
                        ),
                      ),
                    ),
                    if (duration != null) ...[
                      const SizedBox(width: 8),
                      Text(duration!, style: TelemetryText.mono(10)),
                    ],
                  ],
                ),
              ),
              if (figure != null) ...[
                const SizedBox(width: 10),
                Text(
                  figure!,
                  style: TelemetryText.mono(
                    13,
                    color: tint,
                    weight: FontWeight.w700,
                  ),
                ),
              ],
            ],
          ),
          const SizedBox(height: 12),
          Semantics(
            label: 'Play clip: $title',
            button: true,
            child: GestureDetector(
              onTap: () => _play(context),
              child: ClipRRect(
                borderRadius: BorderRadius.circular(14),
                child: AspectRatio(
                  aspectRatio: 16 / 8,
                  child: Stack(
                    fit: StackFit.expand,
                    children: [
                      // The still is already the thumbnail's shape, so a
                      // crop only moves if it is zoomed in first.
                      Transform.scale(
                        scale: 1.35,
                        alignment: frameAlignment,
                        child: Image.asset(frame, fit: BoxFit.cover),
                      ),
                      const DecoratedBox(
                        decoration: BoxDecoration(
                          gradient: LinearGradient(
                            begin: Alignment.topCenter,
                            end: Alignment.bottomCenter,
                            colors: [Color(0x1A000000), Color(0x73000000)],
                          ),
                        ),
                      ),
                      Center(
                        child: Container(
                          width: 44,
                          height: 44,
                          decoration: BoxDecoration(
                            shape: BoxShape.circle,
                            color: Colors.black.withValues(alpha: 0.55),
                            border: Border.all(
                              color: Colors.white.withValues(alpha: 0.18),
                            ),
                          ),
                          child: const Icon(
                            Icons.play_arrow_rounded,
                            size: 24,
                            color: AppColors.primaryFixed,
                          ),
                        ),
                      ),
                      Positioned(
                        left: 10,
                        bottom: 10,
                        child: Row(
                          children: [
                            for (var i = 0; i < tags.length; i++) ...[
                              if (i > 0) const SizedBox(width: 6),
                              MonoChip(label: tags[i], dark: true),
                            ],
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),
          if (note != null) ...[
            const SizedBox(height: 10),
            Row(
              children: [
                Expanded(
                  child: Text(
                    note!,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: TelemetryText.mono(10, spacing: 0.2),
                  ),
                ),
                if (noteTrailing != null) ...[
                  const SizedBox(width: 10),
                  noteTrailing!,
                ],
              ],
            ),
          ],
        ],
      ),
    );
  }
}

/// Crops for successive clips, walked in turn so neighbours differ.
const List<Alignment> _kClipCrops = [
  Alignment(0, -0.1),
  Alignment(-0.7, 0.2),
  Alignment(0.6, -0.3),
  Alignment(-0.3, 0.6),
  Alignment(0.3, 0.4),
];

Alignment clipCropFor(int index) => _kClipCrops[index % _kClipCrops.length];
