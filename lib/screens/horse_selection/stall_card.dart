import '../../theme/app_fonts.dart';

import 'package:flutter/material.dart';

import '../../models/horse.dart';
import '../../theme/app_colors.dart';
import '../../theme/horse_status_tint.dart';
import 'translator_box.dart';

/// The sheet under the yard, showing whoever is standing in the bay in front.
class StallCard extends StatelessWidget {
  const StallCard({
    super.key,
    required this.stall,
    required this.compact,
    required this.translation,
    required this.onShowTranslationHistory,
  });

  final Stall stall;
  final bool compact;

  /// The translator box's current line for this stall's horse, or null when
  /// it has nothing to say right now.
  final String? translation;

  /// Opens the log of everything the translator box has shown this visit.
  final VoidCallback onShowTranslationHistory;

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
            color: Colors.black.withValues(alpha: 0.5),
            blurRadius: 34,
            spreadRadius: -10,
            offset: const Offset(0, 16),
          ),
        ],
      ),
      // Keyed on the bay so moving round the ring cross-fades the details
      // instead of snapping them.
      child: AnimatedSwitcher(
        duration: const Duration(milliseconds: 280),
        switchInCurve: Curves.easeOut,
        child: stall.isVacant
            ? _VacantDetails(
                key: ValueKey('vacant-${stall.index}'),
                stall: stall,
              )
            : _HorseDetails(
                key: ValueKey('horse-${stall.index}'),
                stall: stall,
                compact: compact,
                translation: translation,
                onShowTranslationHistory: onShowTranslationHistory,
              ),
      ),
    );
  }
}

class _HorseDetails extends StatelessWidget {
  const _HorseDetails({
    super.key,
    required this.stall,
    required this.compact,
    required this.translation,
    required this.onShowTranslationHistory,
  });

  final Stall stall;
  final bool compact;
  final String? translation;
  final VoidCallback onShowTranslationHistory;

  @override
  Widget build(BuildContext context) {
    final horse = stall.horse!;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.center,
      mainAxisSize: MainAxisSize.min,
      children: [
        _BayPlate(plate: stall.plate),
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
            letterSpacing: -0.2,
            color: AppColors.onSurface,
          ),
        ),
        const SizedBox(height: 3),
        Text(
          horse.breed,
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
          textAlign: TextAlign.center,
          style: const TextStyle(
            fontFamily: AppFonts.sans,
            fontSize: 12,
            height: 16 / 12,
            letterSpacing: 0.2,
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
              horse.status.label.toUpperCase(),
              style: const TextStyle(
                fontFamily: AppFonts.sans,
                fontSize: 11,
                height: 14 / 11,
                fontWeight: FontWeight.w700,
                letterSpacing: 1,
                color: AppColors.onSurface,
              ),
            ),
          ],
        ),
        SizedBox(height: compact ? 12 : 16),
        TranslatorBox(line: translation, onTap: onShowTranslationHistory),
      ],
    );
  }
}

class _VacantDetails extends StatelessWidget {
  const _VacantDetails({super.key, required this.stall});

  final Stall stall;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.center,
      mainAxisSize: MainAxisSize.min,
      children: [
        Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            _BayPlate(plate: stall.plate),
            const SizedBox(width: 12),
            const _NeutralChip(label: 'EMPTY'),
          ],
        ),
        const SizedBox(height: 14),
        Text(
          'Vacant',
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
          'This bay is bedded down and waiting. Speak to the secretary to '
          'move a horse in.',
          textAlign: TextAlign.center,
          style: TextStyle(
            fontFamily: AppFonts.sans,
            fontSize: 12,
            height: 18 / 12,
            color: AppColors.outline.withValues(alpha: 0.9),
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
      style: const TextStyle(
        fontFamily: AppFonts.sans,
        fontSize: 11,
        height: 14 / 11,
        fontWeight: FontWeight.w700,
        letterSpacing: 2.2,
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

  static const labelStyle = TextStyle(
    fontFamily: AppFonts.sans,
    fontSize: 9,
    height: 12 / 9,
    fontWeight: FontWeight.w600,
    letterSpacing: 1.6,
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
