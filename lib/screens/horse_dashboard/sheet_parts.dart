import 'dart:math' as math;

import 'package:flutter/material.dart';

import '../../theme/app_colors.dart';
import '../../l10n/labels.dart';
import '../../theme/app_fonts.dart';
import '../../theme/telemetry_text.dart';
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
    barrierColor: AppColors.scrim,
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
/// its vital's dot, the sensor it comes from (or what the sheet is about), a
/// close button, and below them a scrolling column of [children].
class SheetFrame extends StatelessWidget {
  const SheetFrame({
    super.key,
    required this.title,
    this.source,
    this.description,
    required this.tint,
    required this.children,
  });

  final String title;

  /// Where the figures come from, set in small caps under the title.
  final String? source;

  /// What the sheet is about, in a plain sentence under the title.
  final String? description;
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
            // The close button's tap target reaches past its circle; trimmed
            // by that, the circle sits where the padding says.
            padding: const EdgeInsetsDirectional.fromSTEB(
              22,
              18 - RoundIconButton.inset,
              16 - RoundIconButton.inset,
              16 - RoundIconButton.inset,
            ),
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
                      if (source case final source?) ...[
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
                      if (description case final description?) ...[
                        const SizedBox(height: 6),
                        Text(
                          description,
                          maxLines: 2,
                          overflow: TextOverflow.ellipsis,
                          style: TextStyle(
                            fontFamily: AppFonts.sans,
                            fontSize: 12.5,
                            height: 17 / 12.5,
                            color: AppColors.onSurfaceVariant,
                          ),
                        ),
                      ],
                    ],
                  ),
                ),
                const SizedBox(width: 12),
                RoundIconButton(
                  icon: Icons.close,
                  label: context.l10n.close,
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
    this.onTap,
    this.tapLabel,
  });

  final String label;
  final String value;
  final String sideLabel;
  final String sideValue;
  final Color tint;
  final Color? sideTint;

  /// Explains the figure; a small info mark beside [sideLabel] says so.
  final VoidCallback? onTap;

  /// What [onTap] does, for screen readers.
  final String? tapLabel;

  @override
  Widget build(BuildContext context) {
    final radius = BorderRadius.circular(20);
    final card = Container(
      padding: const EdgeInsets.fromLTRB(18, 18, 18, 20),
      decoration: BoxDecoration(
        borderRadius: radius,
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
                  alignment: AlignmentDirectional.centerStart,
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
              Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text(
                    sideLabel.toUpperCase(),
                    style: TelemetryText.mono(
                      9.5,
                      color: AppColors.onSurfaceVariant,
                      spacing: 1.2,
                    ),
                  ),
                  if (onTap != null) ...[
                    const SizedBox(width: 5),
                    Icon(
                      Icons.info_outline,
                      size: 12,
                      color: AppColors.onSurfaceVariant,
                    ),
                  ],
                ],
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
    final explain = onTap;
    if (explain == null) return card;
    return Semantics(
      button: true,
      label: tapLabel,
      child: Material(
        type: MaterialType.transparency,
        borderRadius: radius,
        clipBehavior: Clip.antiAlias,
        child: InkWell(onTap: explain, child: card),
      ),
    );
  }
}

/// One recorded event in a sheet: a title line with its figure, the
/// where-and-when chips, and, when the stall camera kept a clip of it, a
/// button to watch it.
class ClipCard extends StatelessWidget {
  const ClipCard({
    super.key,
    required this.title,
    this.duration,
    this.figure,
    required this.tint,
    required this.tags,
    this.note,
    this.onWatch,
  });

  final String title;

  /// How long the event lasted, set small beside [title].
  final String? duration;

  /// What it came to — litres, kilograms, hours — on the right.
  final String? figure;
  final Color tint;

  /// The small chips under the title: where, then when.
  final List<String> tags;
  final String? note;

  /// Plays the event's clip; null when there is none.
  final VoidCallback? onWatch;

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
                        style: TextStyle(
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
          if (tags.isNotEmpty) ...[
            const SizedBox(height: 10),
            Wrap(
              spacing: 6,
              runSpacing: 6,
              children: [for (final tag in tags) MonoChip(label: tag)],
            ),
          ],
          if (note != null || onWatch != null) ...[
            const SizedBox(height: 10),
            Row(
              children: [
                Expanded(
                  child: note == null
                      ? const SizedBox.shrink()
                      : Text(
                          note!,
                          maxLines: 2,
                          overflow: TextOverflow.ellipsis,
                          style: TelemetryText.mono(10, spacing: 0.2),
                        ),
                ),
                if (onWatch != null) ...[
                  const SizedBox(width: 10),
                  TextButton.icon(
                    onPressed: onWatch,
                    icon: Icon(
                      Icons.play_circle_outline,
                      size: 16,
                      color: tint,
                    ),
                    label: Text(
                      context.l10n.watchRecording,
                      style: TelemetryText.mono(
                        10,
                        color: tint,
                        weight: FontWeight.w700,
                      ),
                    ),
                  ),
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
