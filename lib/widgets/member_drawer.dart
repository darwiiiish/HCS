import '../theme/app_fonts.dart';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../models/member.dart';
import '../navigation/app_routes.dart';
import '../services/auth_scope.dart';
import '../theme/app_colors.dart';

/// The menu behind the hamburger at the top left of the stable and the
/// dashboard, and the avatar at the top right of the reports: who is signed
/// in, their profile, and the way out.
class MemberDrawer extends StatelessWidget {
  const MemberDrawer({super.key, required this.member, this.end = false});

  final Member member;

  /// Slides in from the right, for a screen that opens it from there as its
  /// `endDrawer`.
  final bool end;

  void _openProfile(BuildContext context) {
    HapticFeedback.selectionClick();
    // Look the navigator up before the drawer's own route goes away.
    final navigator = Navigator.of(context);
    navigator.pop();
    showModalBottomSheet<void>(
      context: navigator.context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      barrierColor: Colors.black.withValues(alpha: 0.72),
      builder: (_) => _MemberProfileSheet(member: member),
    );
  }

  Future<void> _logOut(BuildContext context) async {
    HapticFeedback.selectionClick();
    final auth = AuthScope.maybeOf(context);
    final navigator = Navigator.of(context);
    navigator.pop();
    final confirmed = await showDialog<bool>(
      context: navigator.context,
      barrierColor: Colors.black.withValues(alpha: 0.72),
      builder: (context) => AlertDialog(
        backgroundColor: AppColors.surfaceContainerLow,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(22),
          side: BorderSide(
            color: AppColors.surfaceContainerHigh.withValues(alpha: 0.9),
          ),
        ),
        title: const Text('Leave the stable?', style: _dialogTitle),
        content: const Text(
          'You will need to sign in again to see your horses.',
          style: _body,
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(context).pop(false),
            child: const Text(
              'Stay',
              style: TextStyle(color: AppColors.onSurfaceVariant),
            ),
          ),
          TextButton(
            onPressed: () => Navigator.of(context).pop(true),
            child: const Text(
              'Log out',
              style: TextStyle(
                color: AppColors.primary,
                fontWeight: FontWeight.w700,
              ),
            ),
          ),
        ],
      ),
    );
    if (confirmed != true) return;
    await auth?.signOut();
    navigator.returnToLogin();
  }

  @override
  Widget build(BuildContext context) {
    return Drawer(
      backgroundColor: AppColors.surfaceContainerLowest,
      width: 292,
      shape: RoundedRectangleBorder(
        borderRadius: end
            ? const BorderRadius.horizontal(left: Radius.circular(24))
            : const BorderRadius.horizontal(right: Radius.circular(24)),
      ),
      child: SafeArea(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(20, 24, 20, 20),
              child: Row(
                children: [
                  _Avatar(member: member, size: 48),
                  const SizedBox(width: 14),
                  Expanded(child: _MemberName(member: member)),
                ],
              ),
            ),
            Divider(
              height: 1,
              color: AppColors.surfaceContainerHigh.withValues(alpha: 0.8),
            ),
            const SizedBox(height: 8),
            _DrawerItem(
              icon: Icons.person_outline,
              label: 'Profile',
              onTap: () => _openProfile(context),
            ),
            const Spacer(),
            Divider(
              height: 1,
              color: AppColors.surfaceContainerHigh.withValues(alpha: 0.8),
            ),
            _DrawerItem(
              icon: Icons.logout,
              label: 'Log out',
              onTap: () => _logOut(context),
            ),
            const SizedBox(height: 8),
          ],
        ),
      ),
    );
  }
}

const _dialogTitle = TextStyle(
  fontFamily: AppFonts.serif,
  fontSize: 20,
  height: 1.2,
  fontWeight: FontWeight.w600,
  color: AppColors.onSurface,
);

const _body = TextStyle(
  fontFamily: AppFonts.sans,
  fontSize: 14,
  height: 20 / 14,
  color: AppColors.onSurfaceVariant,
);

const _label = TextStyle(
  fontFamily: AppFonts.mono,
  fontSize: 10,
  height: 1.3,
  fontWeight: FontWeight.w500,
  letterSpacing: 1.2,
  color: AppColors.outline,
);

class _Avatar extends StatelessWidget {
  const _Avatar({required this.member, required this.size});

  final Member member;
  final double size;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: size,
      height: size,
      alignment: Alignment.center,
      decoration: BoxDecoration(
        shape: BoxShape.circle,
        gradient: const LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: AppColors.wordmarkGradient,
        ),
        border: Border.all(color: AppColors.primary.withValues(alpha: 0.4)),
      ),
      child: Text(
        member.initials,
        style: TextStyle(
          fontFamily: AppFonts.serif,
          fontSize: size * 0.38,
          fontWeight: FontWeight.w700,
          color: AppColors.onPrimary,
        ),
      ),
    );
  }
}

class _MemberName extends StatelessWidget {
  const _MemberName({required this.member, this.center = false});

  final Member member;
  final bool center;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: center
          ? CrossAxisAlignment.center
          : CrossAxisAlignment.start,
      mainAxisSize: MainAxisSize.min,
      children: [
        Text(
          member.displayName,
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
          style: _dialogTitle,
        ),
        const SizedBox(height: 4),
        Text(
          member.role.label.toUpperCase(),
          style: _label.copyWith(color: AppColors.primary),
        ),
      ],
    );
  }
}

class _DrawerItem extends StatelessWidget {
  const _DrawerItem({
    required this.icon,
    required this.label,
    required this.onTap,
  });

  final IconData icon;
  final String label;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return ListTile(
      contentPadding: const EdgeInsets.symmetric(horizontal: 20),
      leading: Icon(icon, size: 22, color: AppColors.onSurfaceVariant),
      title: Text(
        label,
        style: const TextStyle(
          fontFamily: AppFonts.sans,
          fontSize: 15,
          fontWeight: FontWeight.w600,
          color: AppColors.onSurface,
        ),
      ),
      onTap: onTap,
    );
  }
}

/// The signed-in member's details, slid up from the bottom.
class _MemberProfileSheet extends StatelessWidget {
  const _MemberProfileSheet({required this.member});

  final Member member;

  @override
  Widget build(BuildContext context) {
    final rows = <(String, String)>[
      ('Name', member.displayName),
      ('Signed in as', member.email.isEmpty ? '—' : member.email),
      ('Membership', member.role.label),
    ];
    return SafeArea(
      child: Container(
        margin: const EdgeInsets.fromLTRB(12, 0, 12, 12),
        padding: const EdgeInsets.fromLTRB(20, 12, 20, 20),
        decoration: BoxDecoration(
          color: AppColors.surfaceContainerLow,
          borderRadius: BorderRadius.circular(24),
          border: Border.all(
            color: AppColors.surfaceContainerHigh.withValues(alpha: 0.8),
          ),
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              width: 36,
              height: 4,
              decoration: BoxDecoration(
                color: AppColors.surfaceContainerHigh,
                borderRadius: BorderRadius.circular(2),
              ),
            ),
            const SizedBox(height: 20),
            _Avatar(member: member, size: 72),
            const SizedBox(height: 14),
            _MemberName(member: member, center: true),
            const SizedBox(height: 20),
            for (final (i, (label, value)) in rows.indexed) ...[
              if (i > 0)
                Divider(
                  height: 1,
                  color: AppColors.surfaceContainerHigh.withValues(alpha: 0.7),
                ),
              Padding(
                padding: const EdgeInsets.symmetric(vertical: 13),
                child: Row(
                  children: [
                    Text(label.toUpperCase(), style: _label),
                    const SizedBox(width: 16),
                    Expanded(
                      child: Text(
                        value,
                        textAlign: TextAlign.right,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                          fontFamily: AppFonts.sans,
                          fontSize: 14,
                          height: 18 / 14,
                          fontWeight: FontWeight.w600,
                          color: AppColors.onSurface,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }
}
