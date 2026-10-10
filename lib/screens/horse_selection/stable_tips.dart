import 'package:flutter/material.dart';

import '../../theme/app_colors.dart';
import '../../theme/type_face.dart';
import '../../l10n/labels.dart';
import '../../theme/app_fonts.dart';

/// How to get about the stable, shown over the stage the first time it is
/// opened, until the member dismisses it: none of the stage's gestures has a
/// button of its own to give it away.
class StableTips extends StatelessWidget {
  const StableTips({
    super.key,
    required this.canChangeHorse,
    required this.onDismiss,
  });

  /// Whether the member has more than one horse, so stepping between them
  /// is worth a line.
  final bool canChangeHorse;
  final VoidCallback onDismiss;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    return Semantics(
      container: true,
      liveRegion: true,
      child: Container(
        margin: const EdgeInsets.symmetric(horizontal: 24),
        padding: const EdgeInsetsDirectional.fromSTEB(16, 14, 8, 6),
        constraints: const BoxConstraints(maxWidth: 360),
        decoration: BoxDecoration(
          color: AppColors.surface.withValues(alpha: 0.92),
          borderRadius: BorderRadius.circular(18),
          border: Border.all(color: AppColors.primary.withValues(alpha: 0.25)),
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            _Tip(icon: Icons.swipe, text: l.tipDrag),
            _Tip(icon: Icons.pinch, text: l.tipPinch),
            _Tip(icon: Icons.touch_app_outlined, text: l.tipTapHorse),
            if (canChangeHorse)
              _Tip(icon: Icons.format_list_bulleted, text: l.tipChangeHorse),
            Align(
              alignment: AlignmentDirectional.centerEnd,
              child: TextButton(
                onPressed: onDismiss,
                style: TextButton.styleFrom(foregroundColor: AppColors.primary),
                child: Text(
                  l.gotIt,
                  style: TextStyle(
                    fontFamily: AppFonts.sans,
                    fontSize: 12,
                    fontWeight: FontWeight.w700,
                    letterSpacing: tracking(1.5),
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _Tip extends StatelessWidget {
  const _Tip({required this.icon, required this.text});

  final IconData icon;
  final String text;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsetsDirectional.only(bottom: 8, end: 8),
      child: Row(
        children: [
          Icon(icon, size: 18, color: AppColors.primary),
          const SizedBox(width: 12),
          Expanded(
            child: Text(
              text,
              style: TextStyle(
                fontFamily: AppFonts.sans,
                fontSize: 13,
                height: 18 / 13,
                color: AppColors.onSurface,
              ),
            ),
          ),
        ],
      ),
    );
  }
}
