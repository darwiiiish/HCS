import 'package:flutter/material.dart';

import '../../theme/app_colors.dart';
import '../../l10n/labels.dart';
import '../../widgets/round_icon_button.dart';
import '../../widgets/tappable.dart';
import '../../theme/telemetry_text.dart';
import '../../widgets/support_badge.dart';

/// The page behind the dashboard: the stable's obsidian with a little lantern
/// warmth falling on the top of it, the same light the selection screen
/// hangs over the yard.
class DashboardBackdrop extends StatelessWidget {
  const DashboardBackdrop({super.key});

  @override
  Widget build(BuildContext context) {
    return IgnorePointer(
      child: Stack(
        fit: StackFit.expand,
        children: [
          DecoratedBox(
            decoration: BoxDecoration(
              gradient: LinearGradient(
                begin: Alignment.topCenter,
                end: Alignment.bottomCenter,
                colors: [AppColors.surface, AppColors.surfaceContainerLowest],
              ),
            ),
          ),
          DecoratedBox(
            decoration: BoxDecoration(
              gradient: RadialGradient(
                center: Alignment(0, -1.1),
                radius: 1.1,
                colors: [Color(0x1FECBF84), Color(0x00ECBF84)],
              ),
            ),
          ),
        ],
      ),
    );
  }
}

/// The member menu on the left and the horse's name in the middle.
class DashboardHeader extends StatelessWidget {
  const DashboardHeader({super.key, required this.name});

  final String name;

  @override
  Widget build(BuildContext context) {
    // Trimmed by the button's inset, so its circle sits 16px in from the
    // edge and 8px down while its tap target reaches past that.
    const inset = RoundIconButton.inset;
    return Padding(
      padding: const EdgeInsets.fromLTRB(
        16 - inset,
        8 - inset,
        16 - inset,
        8 - inset,
      ),
      child: Row(
        children: [
          // With a red count of support's unread answers.
          SupportBadge(
            child: RoundIconButton(
              icon: Icons.menu,
              label: context.l10n.menu,
              onTap: () => Scaffold.of(context).openDrawer(),
            ),
          ),
          const SizedBox(width: 10),
          Expanded(
            child: Center(
              child: FittedBox(
                fit: BoxFit.scaleDown,
                child: Text(
                  name.toUpperCase(),
                  maxLines: 1,
                  style: TelemetryText.serif(
                    20,
                    weight: FontWeight.w700,
                    spacing: 1.4,
                  ),
                ),
              ),
            ),
          ),
          // As wide as the menu button and its gap, so the name stays
          // centred on the screen.
          const SizedBox(width: kMinTapTarget + 10),
        ],
      ),
    );
  }
}

class SectionTitle extends StatelessWidget {
  const SectionTitle(this.text, {super.key});

  final String text;

  @override
  Widget build(BuildContext context) {
    return Text(
      text,
      textAlign: TextAlign.center,
      style: TelemetryText.serif(24, weight: FontWeight.w500),
    );
  }
}

/// The dark card every block on the dashboard sits in.
class DashboardPanel extends StatelessWidget {
  const DashboardPanel({
    super.key,
    required this.child,
    this.padding = const EdgeInsets.all(16),
    this.onTap,
    this.radius = 20,
  });

  final Widget child;
  final EdgeInsetsGeometry padding;
  final VoidCallback? onTap;
  final double radius;

  @override
  Widget build(BuildContext context) {
    final shape = RoundedRectangleBorder(
      borderRadius: BorderRadius.circular(radius),
      side: BorderSide(
        color: AppColors.surfaceContainerHigh.withValues(alpha: 0.9),
      ),
    );
    return Material(
      color: AppColors.surfaceContainerLow.withValues(alpha: 0.92),
      shape: shape,
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: onTap,
        splashColor: AppColors.primary.withValues(alpha: 0.06),
        highlightColor: AppColors.primary.withValues(alpha: 0.04),
        child: Padding(padding: padding, child: child),
      ),
    );
  }
}

/// A small label in a rounded box, in the telemetry type: the bay plate in
/// the header, and the place and time on a clip.
class MonoChip extends StatelessWidget {
  const MonoChip({super.key, required this.label, this.dark = false});

  final String label;

  /// Drawn over a camera frame rather than on the page.
  final bool dark;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
      decoration: BoxDecoration(
        color: dark
            ? Colors.black.withValues(alpha: 0.6)
            : AppColors.surfaceContainerHigh.withValues(alpha: 0.7),
        borderRadius: BorderRadius.circular(8),
        border: Border.all(
          color: dark
              ? Colors.white.withValues(alpha: 0.1)
              : AppColors.outline.withValues(alpha: 0.25),
        ),
      ),
      child: Text(
        label,
        style: TelemetryText.mono(
          9.5,
          color: dark ? Colors.white : AppColors.onSurfaceVariant,
          weight: FontWeight.w700,
          spacing: 1,
        ),
      ),
    );
  }
}

/// A square button laid over the camera frame, drawn 36px and laid out in a
/// [kMinTapTarget] box, [inset] wider on each side.
class GlassSquareButton extends StatelessWidget {
  const GlassSquareButton({
    super.key,
    required this.icon,
    required this.label,
    required this.onTap,
  });

  /// How far the drawn square sits inside the button's box on each side.
  static const double inset = (kMinTapTarget - 36) / 2;

  final IconData icon;

  /// What a screen reader calls it.
  final String label;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Tappable(
      label: label,
      onTap: onTap,
      child: Container(
        width: 36,
        height: 36,
        alignment: Alignment.center,
        decoration: BoxDecoration(
          color: Colors.black.withValues(alpha: 0.55),
          borderRadius: BorderRadius.circular(10),
          border: Border.all(color: Colors.white.withValues(alpha: 0.14)),
        ),
        child: Icon(icon, size: 20, color: Colors.white),
      ),
    );
  }
}
