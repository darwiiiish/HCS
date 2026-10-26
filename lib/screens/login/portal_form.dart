import '../../theme/app_fonts.dart';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../theme/app_colors.dart';
import '../../l10n/labels.dart';
import '../../theme/type_face.dart';
import '../../widgets/tappable.dart';

/// Where the portal is in signing a member in, which the CTA reads out.
enum PortalState { idle, authenticating }

/// A field's caption.
class FieldLabel extends StatelessWidget {
  const FieldLabel({super.key, required this.label});

  final String label;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 4),
      child: Text(
        label,
        style: TextStyle(
          fontFamily: AppFonts.sans,
          fontSize: 13,
          height: 18 / 13,
          fontWeight: FontWeight.w600,
          letterSpacing: tracking(1.3),
          color: AppColors.onSurfaceVariant,
        ),
      ),
    );
  }
}

/// One of the portal's text fields: an icon on the left, an optional
/// [suffix] on the right, and a container that lightens while focused. With
/// [errorText] it is outlined in the error colour and says what is wrong
/// underneath.
///
/// It reads [FocusNode.hasFocus] when built, so whoever owns [focusNode]
/// rebuilds it when focus moves.
class PortalField extends StatelessWidget {
  const PortalField({
    super.key,
    required this.controller,
    required this.focusNode,
    required this.icon,
    required this.hint,
    this.obscureText = false,
    this.letterSpacing = 0,
    this.suffix,
    this.keyboardType,
    this.textInputAction,
    this.autofillHints,
    this.maxLines = 1,
    this.inputFormatters,
    this.errorText,
    this.onChanged,
    this.onSubmitted,
  });

  final TextEditingController controller;
  final FocusNode focusNode;
  final IconData icon;
  final String hint;
  final bool obscureText;

  /// Spacing between typed characters; the hint is always set plainly.
  final double letterSpacing;
  final Widget? suffix;
  final TextInputType? keyboardType;
  final TextInputAction? textInputAction;
  final Iterable<String>? autofillHints;

  /// More than one makes a taller field for a message, its icon at the top.
  final int maxLines;

  /// Limits what can be typed, such as to digits.
  final List<TextInputFormatter>? inputFormatters;
  final String? errorText;
  final ValueChanged<String>? onChanged;
  final ValueChanged<String>? onSubmitted;

  @override
  Widget build(BuildContext context) {
    final error = errorText;
    final field = AnimatedContainer(
      duration: const Duration(milliseconds: 300),
      decoration: BoxDecoration(
        color: focusNode.hasFocus
            ? AppColors.surfaceContainerHigh
            : AppColors.surfaceContainerLowest,
        borderRadius: BorderRadius.circular(10),
        border: Border.all(
          color: error == null
              ? Colors.transparent
              : AppColors.error.withValues(alpha: 0.8),
        ),
      ),
      child: Stack(
        alignment: AlignmentDirectional.centerStart,
        children: [
          TextField(
            controller: controller,
            focusNode: focusNode,
            obscureText: obscureText,
            obscuringCharacter: '•',
            keyboardType: keyboardType,
            textInputAction: textInputAction,
            autofillHints: autofillHints,
            inputFormatters: inputFormatters,
            minLines: maxLines,
            maxLines: maxLines,
            onChanged: onChanged,
            onSubmitted: onSubmitted,
            cursorColor: AppColors.primary,
            cursorWidth: 1.5,
            style: TextStyle(
              fontFamily: AppFonts.sans,
              fontSize: 14,
              height: 22 / 14,
              letterSpacing: tracking(letterSpacing),
              color: focusNode.hasFocus
                  ? AppColors.primaryFixed
                  : AppColors.onSurface,
            ),
            decoration: InputDecoration(
              isCollapsed: true,
              border: InputBorder.none,
              contentPadding: EdgeInsetsDirectional.only(
                start: 44,
                end: suffix == null ? 16 : 44,
                top: 14,
                bottom: 14,
              ),
              hintText: hint,
              hintMaxLines: maxLines,
              // Set plainly: the hint takes the typed text's spacing
              // otherwise.
              hintStyle: TextStyle(
                fontFamily: AppFonts.sans,
                fontSize: 14,
                height: 22 / 14,
                letterSpacing: 0,
                color: AppColors.outline,
              ),
            ),
          ),
          PositionedDirectional(
            start: 14,
            top: maxLines > 1 ? 16 : null,
            child: Icon(
              icon,
              size: 19,
              color: AppColors.onSurfaceVariant.withValues(alpha: 0.6),
            ),
          ),
          // A tap-target-wide slot at the field's end, so a 20px icon in it
          // sits 14px in from the edge.
          if (suffix != null)
            PositionedDirectional(
              end: 0,
              width: kMinTapTarget,
              child: Center(child: suffix),
            ),
        ],
      ),
    );
    if (error == null) return field;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      mainAxisSize: MainAxisSize.min,
      children: [
        field,
        Padding(
          padding: const EdgeInsets.fromLTRB(4, 6, 4, 0),
          child: FormMessage(error),
        ),
      ],
    );
  }
}

/// What is wrong with a field, or with the sign-in as a whole, in the error
/// colour.
class FormMessage extends StatelessWidget {
  const FormMessage(this.message, {super.key});

  final String message;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      liveRegion: true,
      child: Text(
        message,
        style: TextStyle(
          fontFamily: AppFonts.sans,
          fontSize: 12,
          height: 16 / 12,
          fontWeight: FontWeight.w600,
          color: AppColors.error,
        ),
      ),
    );
  }
}

/// The eye at the end of the password field, which shows or hides what has
/// been typed.
class PasswordVisibilityToggle extends StatelessWidget {
  const PasswordVisibilityToggle({
    super.key,
    required this.obscured,
    required this.onToggle,
  });

  final bool obscured;
  final VoidCallback onToggle;

  @override
  Widget build(BuildContext context) {
    return Tappable(
      label: obscured ? context.l10n.showPassword : context.l10n.hidePassword,
      onTap: onToggle,
      child: Icon(
        obscured ? Icons.visibility_outlined : Icons.visibility_off_outlined,
        size: 20,
        color: AppColors.onSurfaceVariant.withValues(alpha: 0.7),
      ),
    );
  }
}

/// The "Remember me" checkbox. Its row is a whole [kMinTapTarget] tall.
class RememberMeToggle extends StatelessWidget {
  const RememberMeToggle({
    super.key,
    required this.value,
    required this.onChanged,
  });

  final bool value;
  final ValueChanged<bool> onChanged;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      checked: value,
      child: Tappable(
        onTap: () => onChanged(!value),
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 4),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              AnimatedContainer(
                duration: const Duration(milliseconds: 150),
                width: 20,
                height: 20,
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  color: value
                      ? AppColors.primary
                      : AppColors.surfaceContainerLowest,
                  borderRadius: BorderRadius.circular(4),
                ),
                child: value
                    ? Icon(
                        Icons.check,
                        size: 14,
                        weight: 700,
                        color: AppColors.surfaceContainerLowest,
                      )
                    : null,
              ),
              const SizedBox(width: 12),
              Text(
                context.l10n.rememberMe,
                style: TextStyle(
                  fontFamily: AppFonts.sans,
                  fontSize: 13,
                  height: 18 / 13,
                  fontWeight: FontWeight.w600,
                  letterSpacing: tracking(1.04),
                  color: AppColors.onSurfaceVariant,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// A gold text link, such as "Forgot password?", with a full-size tap target.
class PortalLink extends StatelessWidget {
  const PortalLink({super.key, required this.label, required this.onTap});

  final String label;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Tappable(
      onTap: onTap,
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 4),
        child: Text(
          label,
          style: TextStyle(
            fontFamily: AppFonts.sans,
            fontSize: 12,
            height: 16 / 12,
            fontWeight: FontWeight.w600,
            letterSpacing: tracking(0.6),
            color: AppColors.primary,
          ),
        ),
      ),
    );
  }
}

/// SIGN IN: the gold CTA, which reads out where the portal is in signing the
/// member in.
class SignInButton extends StatelessWidget {
  const SignInButton({
    super.key,
    required this.state,
    required this.onTap,
    this.compact = false,
    this.label,
    this.busyLabel,
  });

  final PortalState state;
  final VoidCallback onTap;

  /// What it says in place of SIGN IN, and while [state] is busy in place
  /// of SIGNING IN.
  final String? label;
  final String? busyLabel;

  /// The shorter landscape form.
  final bool compact;

  /// Height of the [compact] form.
  static const double compactHeight = 46;

  @override
  Widget build(BuildContext context) {
    return Tappable(
      onTap: state == PortalState.idle ? onTap : null,
      child: Container(
        height: compact ? compactHeight : 54,
        alignment: Alignment.center,
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(10),
          gradient: LinearGradient(
            colors: [
              AppColors.primaryContainer,
              AppColors.primary,
              AppColors.primaryContainer,
            ],
          ),
          boxShadow: [
            BoxShadow(
              color: AppColors.shadow(0.35),
              blurRadius: 18,
              spreadRadius: -8,
              offset: const Offset(0, 8),
            ),
          ],
        ),
        child: _content(context.l10n),
      ),
    );
  }

  Widget _content(AppLocalizations l) {
    final labelStyle = TextStyle(
      fontFamily: AppFonts.sans,
      fontSize: 13,
      height: 18 / 13,
      fontWeight: FontWeight.w600,
      letterSpacing: tracking(1.82),
      color: AppColors.onPrimary,
    );

    switch (state) {
      case PortalState.authenticating:
        return Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            SizedBox(
              width: 18,
              height: 18,
              child: CircularProgressIndicator(
                strokeWidth: 2,
                color: AppColors.onPrimary,
              ),
            ),
            const SizedBox(width: 10),
            Flexible(
              child: Text(
                busyLabel ?? l.signingIn,
                textAlign: TextAlign.center,
                style: labelStyle,
              ),
            ),
          ],
        );
      case PortalState.idle:
        return Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            // Wraps rather than overflows at large text sizes.
            Flexible(
              child: Text(
                label ?? l.signIn,
                textAlign: TextAlign.center,
                style: labelStyle,
              ),
            ),
            const SizedBox(width: 10),
            // Points the way the text reads: right in English, left in
            // Arabic and Hebrew.
            Icon(Icons.arrow_forward, size: 18, color: AppColors.onPrimary),
          ],
        );
    }
  }
}
