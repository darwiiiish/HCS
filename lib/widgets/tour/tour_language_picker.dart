import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../l10n/labels.dart';
import '../../models/app_language.dart';
import '../../services/language_controller.dart';
import '../../theme/app_colors.dart';
import '../../theme/app_fonts.dart';
import '../tappable.dart';

/// The languages the member may have the tour in, each named in itself
/// and asking, in itself, for a choice, so every member can read their own.
/// Picking one switches the whole app to it and moves on to the welcome.
class TourLanguagePicker extends StatefulWidget {
  const TourLanguagePicker({
    super.key,
    required this.languages,
    required this.onPicked,
  });

  final LanguageController languages;
  final VoidCallback onPicked;

  @override
  State<TourLanguagePicker> createState() => _TourLanguagePickerState();
}

class _TourLanguagePickerState extends State<TourLanguagePicker> {
  AppLanguage? _switching;
  String? _failure;

  Future<void> _pick(AppLanguage language) async {
    if (_switching != null) return;
    HapticFeedback.selectionClick();
    setState(() {
      _switching = language;
      _failure = null;
    });
    try {
      await widget.languages.choose(language);
      if (mounted) widget.onPicked();
    } catch (error) {
      // Switched back by the controller; say why, in the language it is
      // back in.
      if (!mounted) return;
      final l = context.l10n;
      setState(
        () => _failure = l.languageChangeFailed(describeFailure(l, error)),
      );
    } finally {
      if (mounted) setState(() => _switching = null);
    }
  }

  @override
  Widget build(BuildContext context) {
    final current = widget.languages.current;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        for (final language in widget.languages.available) ...[
          TourLanguageOption(
            key: ValueKey('tour-language-${language.code}'),
            language: language,
            selected: language == current,
            switching: language == _switching,
            onTap: () => _pick(language),
          ),
          const SizedBox(height: 8),
        ],
        if (_failure case final failure?)
          Text(
            failure,
            style: TextStyle(
              fontFamily: AppFonts.sans,
              fontSize: 13,
              color: AppColors.error,
            ),
          ),
      ],
    );
  }
}

class TourLanguageOption extends StatelessWidget {
  const TourLanguageOption({
    super.key,
    required this.language,
    required this.selected,
    required this.switching,
    required this.onTap,
  });

  final AppLanguage language;
  final bool selected;
  final bool switching;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final own = lookupAppLocalizations(language.locale);
    return Tappable(
      label: language.nativeName,
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
        decoration: BoxDecoration(
          color: selected
              ? AppColors.primary.withValues(alpha: 0.12)
              : AppColors.surfaceContainer,
          borderRadius: BorderRadius.circular(14),
          border: Border.all(
            color: selected
                ? AppColors.primary.withValues(alpha: 0.7)
                : AppColors.surfaceContainerHigh,
          ),
        ),
        // In its own direction, whatever the app is in.
        child: Directionality(
          textDirection: language.isRightToLeft
              ? TextDirection.rtl
              : TextDirection.ltr,
          child: Row(
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      language.nativeName,
                      style: TextStyle(
                        fontFamily: AppFonts.sans,
                        fontSize: 15,
                        fontWeight: FontWeight.w700,
                        color: AppColors.onSurface,
                      ),
                    ),
                    Text(
                      own.tourLanguageTitle,
                      style: TextStyle(
                        fontFamily: AppFonts.sans,
                        fontSize: 12,
                        color: AppColors.onSurfaceVariant,
                      ),
                    ),
                  ],
                ),
              ),
              if (switching)
                SizedBox.square(
                  dimension: 18,
                  child: CircularProgressIndicator(
                    strokeWidth: 2,
                    color: AppColors.primary,
                  ),
                )
              else if (selected)
                Icon(Icons.check_circle, size: 20, color: AppColors.action),
            ],
          ),
        ),
      ),
    );
  }
}
