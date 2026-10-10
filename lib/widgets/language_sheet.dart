import 'package:flutter/material.dart';

import '../l10n/labels.dart';
import '../services/language_controller.dart';
import '../theme/app_colors.dart';
import 'choice_sheet.dart';

/// Lists the languages the member may use the app in, each named in itself,
/// and switches the app to the one picked.
Future<void> showLanguageSheet(
  BuildContext context,
  LanguageController languages,
) async {
  final messenger = ScaffoldMessenger.maybeOf(context);
  final picked = await showChoiceSheet(
    context,
    title: context.l10n.languageSheetTitle,
    selected: languages.current,
    choices: [
      for (final language in languages.available)
        Choice(
          value: language,
          label: language.nativeName,
          // Its own name, in its own direction, whatever the app is in.
          textDirection: language.isRightToLeft
              ? TextDirection.rtl
              : TextDirection.ltr,
        ),
    ],
  );
  if (picked == null) return;
  try {
    await languages.choose(picked);
  } catch (error) {
    // Switched back by the controller; say why, in the language it is
    // back in.
    final screen = messenger?.context;
    if (screen == null || !screen.mounted) return;
    final l = screen.l10n;
    messenger!.showSnackBar(
      SnackBar(
        backgroundColor: AppColors.surfaceContainerHigh,
        content: Text(
          l.languageChangeFailed(describeFailure(l, error)),
          style: TextStyle(color: AppColors.onSurfaceVariant),
        ),
      ),
    );
  }
}
