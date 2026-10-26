import 'dart:math' as math;

import 'package:flutter/material.dart';

import '../../theme/app_colors.dart';
import '../../l10n/labels.dart';
import '../../theme/app_fonts.dart';
import '../../theme/telemetry_text.dart';
import '../../widgets/round_icon_button.dart';
import '../../widgets/tint_dot.dart';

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
                          maxLines: 3,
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
    this.goal,
    this.onTap,
    this.tapLabel,
  });

  final String label;
  final String value;
  final String sideLabel;
  final String sideValue;
  final Color tint;
  final Color? sideTint;

  /// The goal [value] is measured against, under it; the info mark sits
  /// beside it rather than beside [sideLabel].
  final String? goal;

  /// Explains the figure; a small info mark beside [goal], or else
  /// [sideLabel], says so.
  final VoidCallback? onTap;

  /// What [onTap] does, for screen readers.
  final String? tapLabel;

  @override
  Widget build(BuildContext context) {
    final radius = BorderRadius.circular(20);
    final info = Icon(
      Icons.info_outline,
      size: 12,
      color: AppColors.onSurfaceVariant,
    );
    final goal = this.goal;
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
      child: LayoutBuilder(
        builder: (context, box) => Row(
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
                  if (goal != null) ...[
                    const SizedBox(height: 6),
                    Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        // Wraps rather than overflows at large text sizes.
                        Flexible(
                          child: Text(
                            goal.toUpperCase(),
                            style: TelemetryText.mono(
                              9.5,
                              color: AppColors.onSurfaceVariant,
                              spacing: 1.2,
                            ),
                          ),
                        ),
                        if (onTap != null) ...[const SizedBox(width: 5), info],
                      ],
                    ),
                  ],
                ],
              ),
            ),
            const SizedBox(width: 12),
            // At most half the card, so large text wraps here instead of
            // pushing the figure on the left out of it.
            ConstrainedBox(
              constraints: BoxConstraints(maxWidth: box.maxWidth * 0.5),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.end,
                children: [
                  Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Flexible(
                        child: Text(
                          sideLabel.toUpperCase(),
                          textAlign: TextAlign.end,
                          style: TelemetryText.mono(
                            9.5,
                            color: AppColors.onSurfaceVariant,
                            spacing: 1.2,
                          ),
                        ),
                      ),
                      if (onTap != null && goal == null) ...[
                        const SizedBox(width: 5),
                        info,
                      ],
                    ],
                  ),
                  const SizedBox(height: 6),
                  Text(
                    sideValue,
                    textAlign: TextAlign.end,
                    style: TelemetryText.mono(
                      12,
                      color: sideTint ?? tint,
                      weight: FontWeight.w700,
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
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
