import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:url_launcher/url_launcher.dart';

import '../config/club_contact.dart';
import '../l10n/labels.dart';
import '../theme/app_colors.dart';
import '../theme/app_fonts.dart';

/// Slides up a way to reach the club office: [title] and [message] say why
/// the member would, and under them are a call and an email button for
/// whichever of [ClubContact]'s details this build was given. A signed-in
/// member is also offered [onWriteMessage], writing to the office from the
/// app. With none of these, the message is all there is.
Future<void> showClubContactSheet(
  BuildContext context, {
  required String title,
  required String message,
  String? emailSubject,
  VoidCallback? onWriteMessage,
}) {
  HapticFeedback.selectionClick();
  return showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    backgroundColor: Colors.transparent,
    barrierColor: AppColors.scrim,
    builder: (_) => _ClubContactSheet(
      title: title,
      message: message,
      emailSubject: emailSubject,
      onWriteMessage: onWriteMessage,
    ),
  );
}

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

class _ClubContactSheet extends StatelessWidget {
  const _ClubContactSheet({
    required this.title,
    required this.message,
    this.emailSubject,
    this.onWriteMessage,
  });

  final String title;
  final String message;
  final String? emailSubject;
  final VoidCallback? onWriteMessage;

  @override
  Widget build(BuildContext context) {
    final phone = ClubContact.phoneUri;
    final email = ClubContact.emailUri(subject: emailSubject);
    void open(Uri uri) {
      Navigator.of(context).pop();
      openExternal(context, uri);
    }

    return SafeArea(
      // A Material rather than a decoration, so the actions' highlights show.
      child: Padding(
        padding: const EdgeInsets.fromLTRB(12, 0, 12, 12),
        child: Material(
          color: AppColors.surfaceContainerLow,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(24),
            side: BorderSide(
              color: AppColors.surfaceContainerHigh.withValues(alpha: 0.8),
            ),
          ),
          child: Padding(
            padding: const EdgeInsets.fromLTRB(20, 12, 20, 16),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Center(
                  child: Container(
                    width: 36,
                    height: 4,
                    decoration: BoxDecoration(
                      color: AppColors.surfaceContainerHigh,
                      borderRadius: BorderRadius.circular(2),
                    ),
                  ),
                ),
                const SizedBox(height: 20),
                Text(
                  title,
                  style: TextStyle(
                    fontFamily: AppFonts.serif,
                    fontSize: 20,
                    height: 1.2,
                    fontWeight: FontWeight.w600,
                    color: AppColors.onSurface,
                  ),
                ),
                const SizedBox(height: 8),
                Text(
                  message,
                  style: TextStyle(
                    fontFamily: AppFonts.sans,
                    fontSize: 14,
                    height: 20 / 14,
                    color: AppColors.onSurfaceVariant,
                  ),
                ),
                if (phone != null || email != null || onWriteMessage != null)
                  const SizedBox(height: 12),
                if (onWriteMessage case final write?)
                  _ContactAction(
                    icon: Icons.forum_outlined,
                    label: context.l10n.writeToClub,
                    detail: context.l10n.writeToClubDetail,
                    onTap: () {
                      Navigator.of(context).pop();
                      write();
                    },
                  ),
                if (phone != null)
                  _ContactAction(
                    icon: Icons.call_outlined,
                    label: context.l10n.callOffice,
                    detail: ClubContact.phone,
                    onTap: () => open(phone),
                  ),
                if (email != null)
                  _ContactAction(
                    icon: Icons.mail_outline,
                    label: context.l10n.emailOffice,
                    detail: ClubContact.email,
                    onTap: () => open(email),
                  ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _ContactAction extends StatelessWidget {
  const _ContactAction({
    required this.icon,
    required this.label,
    required this.detail,
    required this.onTap,
  });

  final IconData icon;
  final String label;
  final String detail;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return ListTile(
      contentPadding: EdgeInsets.zero,
      leading: Icon(icon, color: AppColors.primary),
      title: Text(
        label,
        style: TextStyle(
          fontFamily: AppFonts.sans,
          fontSize: 15,
          fontWeight: FontWeight.w600,
          color: AppColors.onSurface,
        ),
      ),
      subtitle: Text(
        detail,
        style: TextStyle(
          fontFamily: AppFonts.sans,
          fontSize: 13,
          color: AppColors.outline,
        ),
      ),
      onTap: onTap,
    );
  }
}
