import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

import '../l10n/labels.dart';
import '../theme/app_colors.dart';

/// Opens [uri] outside the app, saying so in a snack bar if nothing on the
/// phone can.
Future<void> openExternal(BuildContext context, Uri uri) async {
  final messenger = ScaffoldMessenger.maybeOf(context);
  final l = context.l10n;
  var opened = false;
  try {
    opened = await launchUrl(uri, mode: LaunchMode.externalApplication);
  } catch (_) {
    opened = false;
  }
  if (opened) return;
  messenger?.showSnackBar(
    SnackBar(
      backgroundColor: AppColors.surfaceContainerHigh,
      content: Text(
        l.errorNoApp(uri.path),
        style: TextStyle(color: AppColors.onSurfaceVariant),
      ),
    ),
  );
}
