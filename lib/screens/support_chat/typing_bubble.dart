import 'package:flutter/material.dart';

import '../../l10n/labels.dart';
import '../../theme/app_colors.dart';

/// Support's three dots, rising in turn while they write.
class TypingBubble extends StatefulWidget {
  const TypingBubble({super.key});

  @override
  State<TypingBubble> createState() => _TypingBubbleState();
}

class _TypingBubbleState extends State<TypingBubble>
    with SingleTickerProviderStateMixin {
  late final _beat = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 1200),
  )..repeat();

  @override
  void dispose() {
    _beat.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Semantics(
      label: context.l10n.supportTypingLabel,
      liveRegion: true,
      child: Align(
        alignment: AlignmentDirectional.centerStart,
        child: Padding(
          padding: const EdgeInsets.only(top: 8),
          child: DecoratedBox(
            decoration: BoxDecoration(
              color: AppColors.surfaceContainerLow,
              borderRadius: BorderRadius.circular(12),
            ),
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
              child: SizedBox(
                height: 16,
                child: AnimatedBuilder(
                  animation: _beat,
                  builder: (context, _) => Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [for (var i = 0; i < 3; i++) _dot(i)],
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }

  Widget _dot(int i) {
    // Each dot lifts for a third of the beat, one after the other.
    final t = (_beat.value - i / 3) % 1;
    final lift = t < 1 / 3 ? 1 - (t * 6 - 1).abs() : 0.0;
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 2.5),
      child: Transform.translate(
        offset: Offset(0, -4 * lift),
        child: Container(
          width: 7,
          height: 7,
          decoration: BoxDecoration(
            shape: BoxShape.circle,
            color: AppColors.outline.withValues(alpha: 0.5 + 0.5 * lift),
          ),
        ),
      ),
    );
  }
}
