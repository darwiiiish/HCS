import '../../theme/app_fonts.dart';

import 'package:flutter/material.dart';

import '../../theme/app_colors.dart';

/// Size of the "HCS" lettering on a tall portrait screen.
const double kLoginWordmarkSize = 94;

/// The theatrical stage at the top: the noble horse, lit from above and
/// dissolved into the surface colour along its lower edge.
class LoginHeroStage extends StatelessWidget {
  const LoginHeroStage({super.key, this.landscape = false});

  /// When true, the photo occupies its own side column (landscape layout)
  /// so it dissolves into the surface at its trailing edge instead of at
  /// its bottom edge.
  final bool landscape;

  @override
  Widget build(BuildContext context) {
    return ColoredBox(
      color: AppColors.surfaceContainerLowest,
      child: Stack(
        fit: StackFit.expand,
        children: [
          Image.asset(
            'assets/images/login_horse.png',
            fit: BoxFit.cover,
            // Mirrors `background-position: center 25%`.
            alignment: landscape
                ? const Alignment(-0.2, -0.2)
                : const Alignment(0, -0.5),
          ),
          // Dissolve the photo into the page background.
          DecoratedBox(
            decoration: BoxDecoration(
              gradient: LinearGradient(
                begin: landscape
                    ? Alignment.centerRight
                    : Alignment.bottomCenter,
                end: landscape ? Alignment.centerLeft : Alignment.topCenter,
                colors: const [
                  AppColors.surface,
                  Color(0xCC161311),
                  Color(0x33161311),
                  Color(0x00161311),
                ],
                stops: const [0, 0.18, 0.40, 0.65],
              ),
            ),
          ),
          // Vignette pressing down from the top of the stage.
          const DecoratedBox(
            decoration: BoxDecoration(
              gradient: LinearGradient(
                begin: Alignment.topCenter,
                end: Alignment.bottomCenter,
                colors: [Color(0x80110E0C), Color(0x00110E0C)],
                stops: [0, 0.55],
              ),
            ),
          ),
          // Golden filament of light spilling in from above.
          Align(
            alignment: Alignment.topCenter,
            child: Container(
              width: 320,
              height: 144,
              decoration: BoxDecoration(
                gradient: RadialGradient(
                  colors: [
                    AppColors.primary.withValues(alpha: 0.18),
                    AppColors.primary.withValues(alpha: 0.0),
                  ],
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

/// The oversized "HCS" lettering that straddles the photo and the form.
class LoginWordmark extends StatelessWidget {
  const LoginWordmark({super.key, this.fontSize = kLoginWordmarkSize});

  final double fontSize;

  @override
  Widget build(BuildContext context) {
    final tracking = fontSize * 0.24;
    final style = TextStyle(
      fontFamily: AppFonts.serif,
      fontSize: fontSize,
      height: 1,
      fontWeight: FontWeight.w700,
      letterSpacing: tracking,
    );

    return Padding(
      // Letter spacing trails the final glyph, so nudge back to stay centred.
      padding: EdgeInsets.only(left: tracking),
      child: Stack(
        alignment: Alignment.center,
        children: [
          Text(
            'HCS',
            style: style.copyWith(
              color: Colors.transparent,
              shadows: [
                Shadow(
                  color: Colors.black.withValues(alpha: 0.9),
                  offset: const Offset(0, 10),
                  blurRadius: 25,
                ),
              ],
            ),
          ),
          ShaderMask(
            shaderCallback: (bounds) => const LinearGradient(
              begin: Alignment.topCenter,
              end: Alignment.bottomCenter,
              colors: AppColors.wordmarkGradient,
            ).createShader(bounds),
            child: Text('HCS', style: style),
          ),
        ],
      ),
    );
  }
}

/// Bottom syndicate badge: "Request Access ↗".
class RequestAccessPill extends StatelessWidget {
  const RequestAccessPill({super.key});

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: () {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            backgroundColor: AppColors.surfaceContainerHigh,
            content: Text(
              'Membership enquiries are reviewed by the club secretary.',
              style: TextStyle(color: AppColors.onSurfaceVariant),
            ),
          ),
        );
      },
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 11),
        decoration: BoxDecoration(
          color: AppColors.surfaceContainerLow.withValues(alpha: 0.4),
          borderRadius: BorderRadius.circular(14),
          border: Border.all(color: AppColors.primary.withValues(alpha: 0.2)),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(
              'REQUEST ACCESS',
              style: TextStyle(
                fontFamily: AppFonts.sans,
                fontSize: 11,
                height: 14 / 11,
                fontWeight: FontWeight.w600,
                letterSpacing: 2.2,
                color: AppColors.primary.withValues(alpha: 0.9),
              ),
            ),
            const SizedBox(width: 6),
            Icon(
              Icons.north_east,
              size: 13,
              color: AppColors.primary.withValues(alpha: 0.7),
            ),
          ],
        ),
      ),
    );
  }
}
