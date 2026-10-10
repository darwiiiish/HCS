import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../theme/app_colors.dart';
import '../theme/app_fonts.dart';

/// One row of a [showChoiceSheet].
class Choice<T> {
  const Choice({
    required this.value,
    required this.label,
    this.icon,
    this.textDirection,
  });

  final T value;
  final String label;

  /// Shown before the label, when the options are easier told apart by one.
  final IconData? icon;

  /// The direction the label is set in, when it is not the app's: a
  /// language's name in its own script.
  final TextDirection? textDirection;
}

/// Slides up a sheet that lists [choices] under [title], the [selected] one
/// marked, and returns the value of the one picked; null when the member
/// closes it without picking.
Future<T?> showChoiceSheet<T>(
  BuildContext context, {
  required String title,
  required List<Choice<T>> choices,
  required T selected,
}) {
  HapticFeedback.selectionClick();
  return showModalBottomSheet<T>(
    context: context,
    isScrollControlled: true,
    backgroundColor: Colors.transparent,
    barrierColor: AppColors.scrim,
    builder: (_) =>
        _ChoiceSheet(title: title, choices: choices, selected: selected),
  );
}

class _ChoiceSheet<T> extends StatelessWidget {
  const _ChoiceSheet({
    required this.title,
    required this.choices,
    required this.selected,
  });

  final String title;
  final List<Choice<T>> choices;
  final T selected;

  @override
  Widget build(BuildContext context) {
    return SafeArea(
      child: Padding(
        padding: const EdgeInsets.fromLTRB(12, 0, 12, 12),
        // A Material rather than a decoration, so the rows' highlights show.
        child: Material(
          color: AppColors.surfaceContainerLow,
          clipBehavior: Clip.antiAlias,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(24),
            side: BorderSide(
              color: AppColors.surfaceContainerHigh.withValues(alpha: 0.8),
            ),
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Padding(
                padding: const EdgeInsetsDirectional.fromSTEB(20, 18, 20, 12),
                child: Text(
                  title,
                  style: TextStyle(
                    fontFamily: AppFonts.serif,
                    fontSize: 20,
                    height: 1.2,
                    fontWeight: FontWeight.w600,
                    color: AppColors.onSurface,
                  ),
                ),
              ),
              for (final choice in choices)
                _ChoiceRow(
                  choice: choice,
                  selected: choice.value == selected,
                  onTap: () => Navigator.of(context).pop(choice.value),
                ),
              const SizedBox(height: 8),
            ],
          ),
        ),
      ),
    );
  }
}

class _ChoiceRow<T> extends StatelessWidget {
  const _ChoiceRow({
    required this.choice,
    required this.selected,
    required this.onTap,
  });

  final Choice<T> choice;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final color = selected ? AppColors.primary : AppColors.onSurface;
    return ListTile(
      selected: selected,
      selectedTileColor: AppColors.primary.withValues(alpha: 0.08),
      contentPadding: const EdgeInsets.symmetric(horizontal: 20),
      leading: choice.icon == null
          ? null
          : Icon(choice.icon, size: 22, color: color),
      title: Text(
        choice.label,
        textDirection: choice.textDirection,
        style: TextStyle(
          fontSize: 16,
          fontWeight: FontWeight.w600,
          color: color,
        ),
      ),
      trailing: selected
          ? Icon(Icons.check, size: 20, color: AppColors.primary)
          : null,
      onTap: onTap,
    );
  }
}
