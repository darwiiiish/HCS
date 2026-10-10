import 'package:flutter/material.dart';

import '../l10n/labels.dart';
import '../theme/app_colors.dart';
import '../theme/app_fonts.dart';
import '../theme/type_face.dart';
import 'tappable.dart';

/// What a screen shows while its first read is out.
class LoadingView extends StatelessWidget {
  const LoadingView({super.key});

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Padding(
        padding: EdgeInsets.all(32),
        child: SizedBox(
          width: 28,
          height: 28,
          child: CircularProgressIndicator(
            strokeWidth: 2.4,
            color: AppColors.primary,
          ),
        ),
      ),
    );
  }
}

/// What a screen shows when its first read failed: why, in the member's
/// words, and a way to try again.
class LoadFailureView extends StatelessWidget {
  const LoadFailureView({
    super.key,
    required this.error,
    required this.onRetry,
  });

  final Object error;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(32),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(
              Icons.cloud_off_outlined,
              size: 32,
              color: AppColors.outline.withValues(alpha: 0.9),
            ),
            const SizedBox(height: 14),
            Text(
              describeFailure(context.l10n, error),
              textAlign: TextAlign.center,
              style: TextStyle(
                fontFamily: AppFonts.sans,
                fontSize: 14,
                height: 20 / 14,
                color: AppColors.onSurfaceVariant,
              ),
            ),
            const SizedBox(height: 18),
            OutlinedButton(
              onPressed: onRetry,
              style: OutlinedButton.styleFrom(
                foregroundColor: AppColors.primary,
                side: BorderSide(
                  color: AppColors.primary.withValues(alpha: 0.5),
                ),
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(14),
                ),
              ),
              child: Text(
                context.l10n.tryAgain,
                style: TextStyle(
                  fontFamily: AppFonts.sans,
                  fontSize: 12,
                  fontWeight: FontWeight.w700,
                  letterSpacing: tracking(2),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// Pull-down-to-refresh for a screen's scrolling content, in the app's
/// colours. [child] must be scrollable even when its content is short, which
/// [LiveRefresh.physics] gives it.
class LiveRefresh extends StatelessWidget {
  const LiveRefresh({super.key, required this.onRefresh, required this.child});

  /// For [child]'s scroll view: it can always be pulled, however short.
  static const ScrollPhysics physics = AlwaysScrollableScrollPhysics();

  final Future<void> Function() onRefresh;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    return RefreshIndicator(
      onRefresh: onRefresh,
      color: AppColors.primary,
      backgroundColor: AppColors.surfaceContainerHigh,
      child: child,
    );
  }
}

/// A slim strip over content that could not be brought up to date: why, and
/// a way to try again. What is under it is the last good read.
class RefreshFailedBanner extends StatelessWidget {
  const RefreshFailedBanner({
    super.key,
    required this.error,
    required this.onRetry,
  });

  final Object error;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      liveRegion: true,
      child: Container(
        margin: const EdgeInsets.fromLTRB(16, 0, 16, 8),
        padding: const EdgeInsetsDirectional.only(start: 14),
        decoration: BoxDecoration(
          color: AppColors.surfaceContainerHigh,
          borderRadius: BorderRadius.circular(12),
        ),
        child: Row(
          children: [
            Icon(
              Icons.cloud_off_outlined,
              size: 16,
              color: AppColors.onSurfaceVariant,
            ),
            const SizedBox(width: 10),
            Expanded(
              child: Text(
                context.l10n.notUpToDate(describeFailure(context.l10n, error)),
                style: TextStyle(
                  fontFamily: AppFonts.sans,
                  fontSize: 12,
                  height: 16 / 12,
                  color: AppColors.onSurfaceVariant,
                ),
              ),
            ),
            TextButton(
              onPressed: onRetry,
              style: TextButton.styleFrom(
                foregroundColor: AppColors.primary,
                minimumSize: const Size(kMinTapTarget, kMinTapTarget),
              ),
              child: Text(
                context.l10n.retry,
                style: TextStyle(
                  fontFamily: AppFonts.sans,
                  fontSize: 12,
                  fontWeight: FontWeight.w700,
                  letterSpacing: tracking(1.5),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
