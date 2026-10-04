import '../../theme/app_fonts.dart';

import 'package:flutter/material.dart';

import '../../theme/app_colors.dart';

/// Where the portal is in signing a member in, which the CTA reads out.
enum PortalState { idle, authenticating, unlocked }

/// A field's caption, with an optional link set at the far end of the row.
class FieldLabel extends StatelessWidget {
  const FieldLabel({
    super.key,
    required this.label,
    required this.letterSpacing,
    this.trailing,
  });

  final String label;
  final double letterSpacing;
  final Widget? trailing;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 4),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Text(
            label,
            style: TextStyle(
              fontFamily: AppFonts.sans,
              fontSize: 13,
              height: 18 / 13,
              fontWeight: FontWeight.w600,
              letterSpacing: letterSpacing,
              color: AppColors.onSurfaceVariant,
            ),
          ),
          ?trailing,
        ],
      ),
    );
  }
}

/// One of the portal's text fields: an icon on the left, an optional
/// [suffix] on the right, and a container that lightens while focused.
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
    this.onSubmitted,
  });

  final TextEditingController controller;
  final FocusNode focusNode;
  final IconData icon;
  final String hint;
  final bool obscureText;
  final double letterSpacing;
  final Widget? suffix;
  final TextInputType? keyboardType;
  final TextInputAction? textInputAction;
  final ValueChanged<String>? onSubmitted;

  @override
  Widget build(BuildContext context) {
    return AnimatedContainer(
      duration: const Duration(milliseconds: 300),
      decoration: BoxDecoration(
        color: focusNode.hasFocus
            ? AppColors.surfaceContainerHigh
            : AppColors.surfaceContainerLowest,
        borderRadius: BorderRadius.circular(10),
      ),
      child: Stack(
        alignment: Alignment.centerLeft,
        children: [
          TextField(
            controller: controller,
            focusNode: focusNode,
            obscureText: obscureText,
            obscuringCharacter: '•',
            keyboardType: keyboardType,
            textInputAction: textInputAction,
            onSubmitted: onSubmitted,
            cursorColor: AppColors.primary,
            cursorWidth: 1.5,
            style: TextStyle(
              fontFamily: AppFonts.sans,
              fontSize: 14,
              height: 22 / 14,
              letterSpacing: letterSpacing,
              color: focusNode.hasFocus
                  ? AppColors.primaryFixed
                  : AppColors.onSurface,
            ),
            decoration: InputDecoration(
              isCollapsed: true,
              border: InputBorder.none,
              contentPadding: EdgeInsets.only(
                left: 44,
                right: suffix == null ? 16 : 44,
                top: 14,
                bottom: 14,
              ),
              hintText: hint,
              hintStyle: TextStyle(
                fontFamily: AppFonts.sans,
                fontSize: 14,
                height: 22 / 14,
                letterSpacing: letterSpacing,
                color: AppColors.outline.withValues(alpha: 0.5),
              ),
            ),
          ),
          Positioned(
            left: 14,
            child: Icon(
              icon,
              size: 19,
              color: AppColors.onSurfaceVariant.withValues(alpha: 0.6),
            ),
          ),
          if (suffix != null) Positioned(right: 14, child: suffix!),
        ],
      ),
    );
  }
}

/// The "Remember me" checkbox.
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
    return Align(
      alignment: Alignment.centerLeft,
      child: GestureDetector(
        onTap: () => onChanged(!value),
        behavior: HitTestBehavior.opaque,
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
                    ? const Icon(
                        Icons.check,
                        size: 14,
                        weight: 700,
                        color: AppColors.surfaceContainerLowest,
                      )
                    : null,
              ),
              const SizedBox(width: 12),
              const Text(
                'Remember me',
                style: TextStyle(
                  fontFamily: AppFonts.sans,
                  fontSize: 13,
                  height: 18 / 13,
                  fontWeight: FontWeight.w600,
                  letterSpacing: 1.04,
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

/// ENTER STABLE: the gold CTA that reads out where the portal is in signing
/// the member in, presses in slightly under a finger, and fades with [pulse]
/// when it is tapped with a field still empty.
class EnterStableButton extends StatefulWidget {
  const EnterStableButton({
    super.key,
    required this.state,
    required this.pulse,
    required this.onTap,
    this.compact = false,
  });

  final PortalState state;

  /// 0 at rest, 1 at the bottom of the "fill both fields" pulse.
  final Animation<double> pulse;
  final VoidCallback onTap;

  /// The shorter landscape form.
  final bool compact;

  /// Height of the [compact] form.
  static const double compactHeight = 46;

  @override
  State<EnterStableButton> createState() => _EnterStableButtonState();
}

class _EnterStableButtonState extends State<EnterStableButton> {
  bool _pressed = false;

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTapDown: (_) => setState(() => _pressed = true),
      onTapUp: (_) => setState(() => _pressed = false),
      onTapCancel: () => setState(() => _pressed = false),
      onTap: widget.onTap,
      child: AnimatedScale(
        scale: _pressed ? 0.99 : 1,
        duration: const Duration(milliseconds: 200),
        child: FadeTransition(
          // Empty fields make the CTA pulse rather than throw up an error.
          opacity: Tween<double>(begin: 1, end: 0.45).animate(widget.pulse),
          child: Container(
            height: widget.compact ? EnterStableButton.compactHeight : 54,
            alignment: Alignment.center,
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(10),
              gradient: const LinearGradient(
                colors: [
                  AppColors.primaryContainer,
                  AppColors.primary,
                  AppColors.primaryContainer,
                ],
              ),
              boxShadow: [
                BoxShadow(
                  color: Colors.black.withValues(alpha: 0.35),
                  blurRadius: 18,
                  spreadRadius: -8,
                  offset: const Offset(0, 8),
                ),
              ],
            ),
            child: _content(),
          ),
        ),
      ),
    );
  }

  Widget _content() {
    const labelStyle = TextStyle(
      fontFamily: AppFonts.sans,
      fontSize: 13,
      height: 18 / 13,
      fontWeight: FontWeight.w600,
      letterSpacing: 1.82,
      color: AppColors.onPrimary,
    );

    switch (widget.state) {
      case PortalState.authenticating:
        return const Row(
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
            SizedBox(width: 10),
            Text('AUTHENTICATING…', style: labelStyle),
          ],
        );
      case PortalState.unlocked:
        return const Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(Icons.verified, size: 20, color: AppColors.onPrimary),
            SizedBox(width: 10),
            Text('SANCTUM UNLOCKED', style: labelStyle),
          ],
        );
      case PortalState.idle:
        return const Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Text('ENTER STABLE', style: labelStyle),
            SizedBox(width: 10),
            Icon(Icons.arrow_forward, size: 18, color: AppColors.onPrimary),
          ],
        );
    }
  }
}
