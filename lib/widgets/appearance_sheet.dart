import 'package:flutter/material.dart';

import '../l10n/labels.dart';
import '../services/theme_controller.dart';
import 'choice_sheet.dart';

/// Offers the app dark, light, or as the phone is set, and switches it to
/// the one picked.
Future<void> showAppearanceSheet(
  BuildContext context,
  ThemeController themes,
) async {
  final l = context.l10n;
  final picked = await showChoiceSheet(
    context,
    title: l.appearanceSheetTitle,
    selected: themes.mode,
    choices: [
      for (final mode in const [
        ThemeMode.dark,
        ThemeMode.light,
        ThemeMode.system,
      ])
        Choice(value: mode, label: mode.label(l), icon: mode.icon),
    ],
  );
  if (picked != null) themes.choose(picked);
}
