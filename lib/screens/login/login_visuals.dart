import '../../theme/app_fonts.dart';

import 'package:flutter/material.dart';

import '../../config/hcs_contact.dart';
import '../../theme/app_colors.dart';
import '../../l10n/labels.dart';
import '../../theme/type_face.dart';
import '../../widgets/hcs_contact_sheet.dart';
import '../../widgets/tappable.dart';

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
                // In landscape the photo fades towards the form beside it,
                // which is on its right in English and its left in Arabic
                // and Hebrew.
                begin: landscape
                    ? AlignmentDirectional.centerEnd
                    : Alignment.bottomCenter,
                end: landscape
                    ? AlignmentDirectional.centerStart
                    : Alignment.topCenter,
                colors: [
                  AppColors.surface,
                  AppColors.surface.withAlpha(0xCC),
                  AppColors.surface.withAlpha(0x33),
                  AppColors.surface.withAlpha(0x00),
                ],
                stops: const [0, 0.18, 0.40, 0.65],
              ),
            ),
          ),
          // Vignette pressing down from the top of the stage.
          DecoratedBox(
            decoration: BoxDecoration(
              gradient: LinearGradient(
                begin: Alignment.topCenter,
                end: Alignment.bottomCenter,
                colors: [
                  AppColors.surfaceContainerLowest.withAlpha(0x80),
                  AppColors.surfaceContainerLowest.withAlpha(0x00),
                ],
                stops: const [0, 0.55],
              ),
            ),
          ),
          // Golden filament of light spilling in from above: lamplight, the
          // same gold in either theme.
          Align(
            alignment: Alignment.topCenter,
            child: Container(
              width: 320,
              height: 144,
              decoration: BoxDecoration(
                gradient: RadialGradient(
                  colors: [
                    AppPalette.dark.primary.withValues(alpha: 0.18),
                    AppPalette.dark.primary.withValues(alpha: 0.0),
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
                  color: AppColors.shadow(0.9),
                  offset: const Offset(0, 10),
                  blurRadius: 25,
                ),
              ],
            ),
          ),
          ShaderMask(
            shaderCallback: (bounds) => LinearGradient(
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

/// Bottom syndicate badge: "Request Access", which opens an email to HCS
/// about membership, as the landing page's contact button does.
class RequestAccessPill extends StatelessWidget {
  const RequestAccessPill({super.key});

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    return Tappable(
      onTap: () {
        final email = HcsContact.emailUri(subject: l.membershipEmailSubject);
        if (email != null) {
          openExternal(context, email);
          return;
        }
        showHcsContactSheet(
          context,
          title: l.membershipTitle,
          message: l.membershipMessage,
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
              l.requestAccess,
              style: TextStyle(
                fontFamily: AppFonts.sans,
                fontSize: 11,
                height: 14 / 11,
                fontWeight: FontWeight.w600,
                letterSpacing: tracking(2.2),
                color: AppColors.primary.withValues(alpha: 0.9),
              ),
            ),
            const SizedBox(width: 6),
            Icon(
              Directionality.of(context) == TextDirection.ltr
                  ? Icons.chevron_right
                  : Icons.chevron_left,
              size: 14,
              color: AppColors.primary.withValues(alpha: 0.7),
            ),
          ],
        ),
      ),
    );
  }
}
