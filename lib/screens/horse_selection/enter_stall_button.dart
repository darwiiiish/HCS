import '../../theme/app_fonts.dart';

import 'package:flutter/material.dart';

import '../../models/horse.dart';
import '../../theme/app_colors.dart';

/// Gold gradient CTA for an occupied bay; a quieter outlined variant when the
/// bay is empty and there is nothing to walk out.
class EnterStallButton extends StatelessWidget {
  const EnterStallButton({
    super.key,
    required this.stall,
    required this.onPressed,
  });

  final Stall stall;
  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) {
    const labelStyle = TextStyle(
      fontFamily: AppFonts.sans,
      fontSize: 12,
      height: 16 / 12,
      fontWeight: FontWeight.w700,
      letterSpacing: 2.6,
      color: AppColors.surfaceContainerLowest,
    );

    if (stall.isVacant) {
      return GestureDetector(
        onTap: onPressed,
        child: Container(
          height: 56,
          alignment: Alignment.center,
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(16),
            border: Border.all(
              color: AppColors.primary.withValues(alpha: 0.35),
            ),
          ),
          child: Text(
            'ENQUIRE ABOUT THIS BAY',
            style: labelStyle.copyWith(
              color: AppColors.primary.withValues(alpha: 0.9),
            ),
          ),
        ),
      );
    }

    return GestureDetector(
      onTap: onPressed,
      child: Container(
        height: 56,
        alignment: Alignment.center,
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(16),
          gradient: const LinearGradient(
            begin: Alignment.topLeft,
            end: Alignment.bottomRight,
            colors: [Color(0xFFD3A469), Color(0xFFB88B50)],
          ),
          boxShadow: [
            BoxShadow(
              color: AppColors.primaryContainer.withValues(alpha: 0.28),
              blurRadius: 20,
              spreadRadius: -2,
              offset: const Offset(0, 4),
            ),
          ],
        ),
        child: const Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Text('ENTER STALL', style: labelStyle),
            SizedBox(width: 10),
            Icon(
              Icons.arrow_forward,
              size: 17,
              color: AppColors.surfaceContainerLowest,
            ),
          ],
        ),
      ),
    );
  }
}
