import '../../theme/app_fonts.dart';

import 'package:flutter/material.dart';

import '../../models/horse.dart';
import '../../services/app_tour.dart';
import '../../l10n/labels.dart';
import '../../theme/app_colors.dart';
import '../../theme/horse_status_tint.dart';
import '../../theme/type_face.dart';
import 'translator_box.dart';

/// The sheet under the yard, showing the member's horse in the bay in front.
class StallCard extends StatelessWidget {
  const StallCard({
    super.key,
    required this.horse,
    required this.compact,
    required this.translation,
    required this.onShowTranslationHistory,
  });

  final Horse horse;
  final bool compact;

  /// The translator box's current line for this horse, or null when it has
  /// nothing to say right now.
  final String? translation;

  /// Opens the log of everything the translator box has shown this visit.
  final VoidCallback onShowTranslationHistory;

  @override
  Widget build(BuildContext context) {
    return _CardShell(
      compact: compact,
      // Keyed on the horse so moving round the ring cross-fades the details
      // instead of snapping them.
      child: _HorseDetails(
        key: ValueKey('horse-${horse.id}'),
        horse: horse,
        compact: compact,
        translation: translation,
        onShowTranslationHistory: onShowTranslationHistory,
      ),
    );
  }
}

/// The sheet under the yard when there is no horse to show: none assigned
/// yet, the stable still being read, or the read having failed.
class StableNoticeCard extends StatelessWidget {
  const StableNoticeCard({
    super.key,
    required this.compact,
    required this.title,
    required this.message,
    this.chip,
  });

  final bool compact;
  final String title;
  final String message;

  /// A small label beside the title's plate, e.g. "EMPTY".
  final String? chip;

  @override
  Widget build(BuildContext context) {
    return _CardShell(
      compact: compact,
      child: Column(
        key: ValueKey('notice-$title'),
        crossAxisAlignment: CrossAxisAlignment.center,
        mainAxisSize: MainAxisSize.min,
        children: [
          if (chip != null) _NeutralChip(label: chip!),
          if (chip != null) const SizedBox(height: 14),
          Text(
            title,
            textAlign: TextAlign.center,
            style: TextStyle(
              fontFamily: AppFonts.serif,
              fontSize: 28,
              height: 1.15,
              fontWeight: FontWeight.w500,
              color: AppColors.onSurface.withValues(alpha: 0.55),
            ),
          ),
          const SizedBox(height: 8),
          Text(
            message,
            textAlign: TextAlign.center,
            style: TextStyle(
              fontFamily: AppFonts.sans,
              fontSize: 12,
              height: 18 / 12,
              color: AppColors.outline.withValues(alpha: 0.9),
            ),
          ),
        ],
      ),
    );
  }
}

/// The card itself: a raised sheet that cross-fades whatever it holds.
class _CardShell extends StatelessWidget {
  const _CardShell({required this.compact, required this.child});

  final bool compact;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: EdgeInsets.fromLTRB(
        20,
        compact ? 16 : 20,
        20,
        compact ? 16 : 20,
      ),
      decoration: BoxDecoration(
        color: AppColors.surfaceContainerLow.withValues(alpha: 0.95),
        borderRadius: BorderRadius.circular(24),
        border: Border.all(
          color: AppColors.surfaceContainerHigh.withValues(alpha: 0.8),
        ),
        boxShadow: [
          BoxShadow(
            color: AppColors.shadow(0.5),
            blurRadius: 34,
            spreadRadius: -10,
            offset: const Offset(0, 16),
          ),
        ],
      ),
      child: AnimatedSwitcher(
        duration: const Duration(milliseconds: 280),
        switchInCurve: Curves.easeOut,
        child: child,
      ),
    );
  }
}

class _HorseDetails extends StatelessWidget {
  const _HorseDetails({
    super.key,
    required this.horse,
    required this.compact,
    required this.translation,
    required this.onShowTranslationHistory,
  });

  final Horse horse;
  final bool compact;
  final String? translation;
  final VoidCallback onShowTranslationHistory;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.center,
      mainAxisSize: MainAxisSize.min,
      children: [
        _BayPlate(plate: horse.plate(l)),
        SizedBox(height: compact ? 10 : 14),
        Text(
          horse.name,
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
          textAlign: TextAlign.center,
          style: TextStyle(
            fontFamily: AppFonts.serif,
            fontSize: compact ? 25 : 28,
            height: 1.15,
            fontWeight: FontWeight.w500,
            letterSpacing: tracking(-0.2),
            color: AppColors.onSurface,
          ),
        ),
        const SizedBox(height: 3),
        Text(
          horse.breed,
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
          textAlign: TextAlign.center,
          style: TextStyle(
            fontFamily: AppFonts.sans,
            fontSize: 12,
            height: 16 / 12,
            letterSpacing: tracking(0.2),
            color: AppColors.outline,
          ),
        ),
        SizedBox(height: compact ? 12 : 16),
        Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              width: 7,
              height: 7,
              decoration: BoxDecoration(
                color: horse.status.tint,
                shape: BoxShape.circle,
              ),
            ),
            const SizedBox(width: 8),
            Text(
              horse.status.label(l).toUpperCase(),
              style: TextStyle(
                fontFamily: AppFonts.sans,
                fontSize: 11,
                height: 14 / 11,
                fontWeight: FontWeight.w700,
                letterSpacing: tracking(1),
                color: AppColors.onSurface,
              ),
            ),
          ],
        ),
        SizedBox(height: compact ? 12 : 16),
        TourTarget(
          stop: TourStop.translator,
          child: TranslatorBox(
            line: translation,
            onTap: onShowTranslationHistory,
          ),
        ),
      ],
    );
  }
}

/// The bay number, set the way it is painted on a real stable door.
class _BayPlate extends StatelessWidget {
  const _BayPlate({required this.plate});

  final String plate;

  @override
  Widget build(BuildContext context) {
    return Text(
      plate,
      style: TextStyle(
        fontFamily: AppFonts.sans,
        fontSize: 11,
        height: 14 / 11,
        fontWeight: FontWeight.w700,
        letterSpacing: tracking(2.2),
        color: AppColors.outline,
      ),
    );
  }
}

/// A status pill with no light in it, for a bay with no horse to report on.
class _NeutralChip extends StatelessWidget {
  const _NeutralChip({required this.label});

  final String label;

  @override
  Widget build(BuildContext context) {
    return _ChipShell(child: Text(label, style: _ChipShell.labelStyle));
  }
}

class _ChipShell extends StatelessWidget {
  const _ChipShell({required this.child});

  static TextStyle get labelStyle => TextStyle(
    fontFamily: AppFonts.sans,
    fontSize: kMinFontSize,
    height: 14 / 11,
    fontWeight: FontWeight.w600,
    letterSpacing: tracking(1.6),
    color: AppColors.onSurfaceVariant,
  );

  final Widget child;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 11, vertical: 6),
      decoration: BoxDecoration(
        color: AppColors.surfaceContainerLowest.withValues(alpha: 0.9),
        borderRadius: BorderRadius.circular(999),
        border: Border.all(color: AppColors.surfaceContainerHigh),
      ),
      child: child,
    );
  }
}
