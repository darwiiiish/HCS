import 'dart:async';

import '../theme/app_fonts.dart';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:package_info_plus/package_info_plus.dart';

import '../config/hcs_contact.dart';
import '../l10n/labels.dart';
import '../models/app_language.dart';
import '../models/member.dart';
import '../services/member_scope.dart';
import '../navigation/app_routes.dart';
import '../services/app_tour.dart';
import 'tour_target.dart';
import '../services/auth_scope.dart';
import '../services/auth_service.dart';
import '../services/language_controller.dart';
import '../services/theme_controller.dart';
import '../theme/app_colors.dart';
import '../theme/type_face.dart';
import 'appearance_sheet.dart';
import '../utils/open_external.dart';
import 'language_sheet.dart';
import 'support_badge.dart';

/// The menu behind the hamburger at the top left of the stable, the
/// dashboard and the reports: who is signed in, their profile, the Academy's
/// guided tour of the app, the chat with HCS support, its privacy policy,
/// the way out,
/// and which version of the app this is. It switches the app between dark and light and, with more than
/// one language allowed them by HCS, between those.
class MemberDrawer extends StatelessWidget {
  const MemberDrawer({super.key, required this.member, this.end = false});

  final Member member;

  /// Slides in from the right, for a screen that opens it from there as its
  /// `endDrawer`.
  final bool end;

  /// The member as HCS has them now; see [MemberScope].
  Member _latest(BuildContext context) => MemberScope.latest(context, member);

  void _openProfile(BuildContext context) {
    HapticFeedback.selectionClick();
    final current = _latest(context);
    // Look the navigator up before the drawer's own route goes away.
    final navigator = Navigator.of(context);
    navigator.pop();
    showModalBottomSheet<void>(
      context: navigator.context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      barrierColor: AppColors.scrim,
      builder: (_) => _MemberProfileSheet(member: current),
    );
  }

  /// Starts the Academy's tour, which begins in the stable yard: from a
  /// dashboard or the reports, the member is taken back there first.
  void _startTour(BuildContext context) {
    HapticFeedback.selectionClick();
    final tour = TourScope.find(context);
    final member = _latest(context);
    final name = member.nameIn(context.l10n);
    final navigator = Navigator.of(context);
    navigator
      ..pop()
      ..popUntil((route) => route.isFirst);
    tour?.start(memberId: member.id, name: name);
  }

  void _openSupport(BuildContext context) {
    HapticFeedback.selectionClick();
    final navigator = Navigator.of(context);
    navigator
      ..pop()
      ..openSupport();
  }

  void _chooseLanguage(BuildContext context, LanguageController languages) {
    final navigator = Navigator.of(context);
    navigator.pop();
    showLanguageSheet(navigator.context, languages);
  }

  void _chooseAppearance(BuildContext context, ThemeController themes) {
    final navigator = Navigator.of(context);
    navigator.pop();
    showAppearanceSheet(navigator.context, themes);
  }

  void _openPrivacyPolicy(BuildContext context, Uri policy) {
    HapticFeedback.selectionClick();
    final navigator = Navigator.of(context);
    navigator.pop();
    openExternal(navigator.context, policy);
  }

  Future<void> _logOut(BuildContext context) async {
    HapticFeedback.selectionClick();
    final auth = AuthScope.maybeOf(context);
    final navigator = Navigator.of(context);
    navigator.pop();
    final confirmed = await showDialog<bool>(
      context: navigator.context,
      barrierColor: AppColors.scrim,
      builder: (context) => AlertDialog(
        backgroundColor: AppColors.surfaceContainerLow,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(22),
          side: BorderSide(
            color: AppColors.surfaceContainerHigh.withValues(alpha: 0.9),
          ),
        ),
        title: Text(context.l10n.logOutTitle, style: _dialogTitle),
        content: Text(context.l10n.logOutMessage, style: _body),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(context).pop(false),
            child: Text(
              context.l10n.stay,
              style: TextStyle(color: AppColors.onSurfaceVariant),
            ),
          ),
          TextButton(
            onPressed: () => Navigator.of(context).pop(true),
            child: Text(
              context.l10n.drawerLogOut,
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
    final latest = _latest(context);
    final l = context.l10n;
    final languages = LanguageScope.maybeOf(context);
    final themes = ThemeScope.maybeOf(context);
    final drawer = Drawer(
      backgroundColor: AppColors.surfaceContainerLowest,
      width: 292,
      // Rounded on the side away from the edge it slides in from, which in
      // Arabic and Hebrew is the right-hand one.
      shape: RoundedRectangleBorder(
        borderRadius: end
            ? const BorderRadiusDirectional.horizontal(
                start: Radius.circular(24),
              )
            : const BorderRadiusDirectional.horizontal(
                end: Radius.circular(24),
              ),
      ),
      child: SafeArea(
        // Scrolls when the menu does not fit: a short phone, or large text.
        // With room to spare the footer still sits at the bottom.
        child: LayoutBuilder(
          builder: (context, constraints) => SingleChildScrollView(
            child: ConstrainedBox(
              constraints: BoxConstraints(minHeight: constraints.maxHeight),
              child: Column(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      Padding(
                        padding: const EdgeInsets.fromLTRB(20, 24, 20, 20),
                        child: Row(
                          children: [
                            _Avatar(member: latest, size: 48),
                            const SizedBox(width: 14),
                            Expanded(child: _MemberName(member: latest)),
                          ],
                        ),
                      ),
                      Divider(
                        height: 1,
                        color: AppColors.surfaceContainerHigh.withValues(
                          alpha: 0.8,
                        ),
                      ),
                      const SizedBox(height: 8),
                      TourTarget(
                        stop: TourStop.drawerProfile,
                        child: _DrawerItem(
                          icon: Icons.person_outline,
                          label: l.drawerProfile,
                          onTap: () => _openProfile(context),
                        ),
                      ),
                      TourTarget(
                        stop: TourStop.drawerAcademy,
                        child: _DrawerItem(
                          icon: Icons.school_outlined,
                          label: l.drawerAcademy,
                          onTap: () => _startTour(context),
                        ),
                      ),
                      if (languages != null && languages.canSwitch)
                        TourTarget(
                          stop: TourStop.drawerLanguage,
                          child: _DrawerItem(
                            icon: Icons.translate,
                            label: l.drawerLanguage,
                            detail: languages.current.nativeName,
                            onTap: () => _chooseLanguage(context, languages),
                          ),
                        ),
                      if (themes != null)
                        TourTarget(
                          stop: TourStop.drawerAppearance,
                          child: _DrawerItem(
                            icon: Icons.contrast,
                            label: l.drawerAppearance,
                            detail: themes.mode.label(l),
                            onTap: () => _chooseAppearance(context, themes),
                          ),
                        ),
                      TourTarget(
                        stop: TourStop.drawerSupport,
                        child: _DrawerItem(
                          icon: Icons.support_agent_outlined,
                          label: l.drawerSupport,
                          trailing: const SupportCount(),
                          onTap: () => _openSupport(context),
                        ),
                      ),
                      TourTarget(
                        stop: TourStop.drawerPrivacy,
                        child: _DrawerItem(
                          icon: Icons.privacy_tip_outlined,
                          label: l.drawerPrivacy,
                          onTap: () => _openPrivacyPolicy(
                            context,
                            HcsContact.privacyPolicyFor(
                              languages?.current ?? AppLanguage.english,
                            ),
                          ),
                        ),
                      ),
                    ],
                  ),
                  Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      Divider(
                        height: 1,
                        color: AppColors.surfaceContainerHigh.withValues(
                          alpha: 0.8,
                        ),
                      ),
                      TourTarget(
                        stop: TourStop.drawerLogOut,
                        child: _DrawerItem(
                          icon: Icons.logout,
                          label: l.drawerLogOut,
                          onTap: () => _logOut(context),
                        ),
                      ),
                      const _AppVersion(),
                    ],
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
    // Open for the tour's stops on the menu, it closes as the tour ends,
    // leaving the member on the page under it.
    return _ClosedAtTourEnd(child: drawer);
  }
}

TextStyle get _dialogTitle => TextStyle(
  fontFamily: AppFonts.serif,
  fontSize: 20,
  height: 1.2,
  fontWeight: FontWeight.w600,
  color: AppColors.onSurface,
);

TextStyle get _body => TextStyle(
  fontFamily: AppFonts.sans,
  fontSize: 14,
  height: 20 / 14,
  color: AppColors.onSurfaceVariant,
);

/// Small caps for the version and the profile's row labels.
TextStyle _label() => TextStyle(
  fontFamily: AppFonts.mono,
  fontSize: kMinFontSize,
  height: 1.3,
  fontWeight: FontWeight.w500,
  letterSpacing: tracking(1.2),
  color: AppColors.outline,
);

/// The HCS logo and which version of the app this is, at the foot of the menu, for telling
/// HCS when something is wrong.
/// Closes the menu around [child] when the Academy's tour ends while it is
/// open: the tour's last stops are on the menu, and the member is left on
/// the page, not on the menu still standing over it.
class _ClosedAtTourEnd extends StatefulWidget {
  const _ClosedAtTourEnd({required this.child});

  final Widget child;

  @override
  State<_ClosedAtTourEnd> createState() => _ClosedAtTourEndState();
}

class _ClosedAtTourEndState extends State<_ClosedAtTourEnd> {
  AppTour? _tour;
  bool _wasRunning = false;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final tour = TourScope.find(context);
    if (tour == _tour) return;
    _tour?.removeListener(_onTour);
    _tour = tour?..addListener(_onTour);
    _wasRunning = tour?.running ?? false;
  }

  @override
  void dispose() {
    _tour?.removeListener(_onTour);
    super.dispose();
  }

  void _onTour() {
    final running = _tour?.running ?? false;
    final ended = _wasRunning && !running;
    _wasRunning = running;
    if (!ended || !mounted) return;
    Scaffold.maybeOf(context)
      ?..closeDrawer()
      ..closeEndDrawer();
  }

  @override
  Widget build(BuildContext context) => widget.child;
}

class _AppVersion extends StatelessWidget {
  const _AppVersion();

  static Future<PackageInfo>? _info;

  @override
  Widget build(BuildContext context) {
    return FutureBuilder<PackageInfo>(
      future: _info ??= PackageInfo.fromPlatform(),
      builder: (context, snapshot) {
        final info = snapshot.data;
        return Padding(
          padding: const EdgeInsets.fromLTRB(20, 4, 20, 14),
          child: Row(
            children: [
              // The logo is cream on nothing, so it sits on a small dark chip
              // and reads the same in the light and the dark theme.
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                decoration: BoxDecoration(
                  color: const Color(0xFF0E0805),
                  borderRadius: BorderRadius.circular(8),
                ),
                child: Image.asset(
                  'assets/images/hcs_logo.png',
                  height: 22,
                  filterQuality: FilterQuality.medium,
                  semanticLabel: context.l10n.appTitle,
                ),
              ),
              const SizedBox(width: 12),
              Text(
                info == null ? '' : context.l10n.appVersion(info.version),
                style: _label(),
              ),
            ],
          ),
        );
      },
    );
  }
}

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
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: AppColors.wordmarkGradient,
        ),
        border: Border.all(color: AppColors.primary.withValues(alpha: 0.4)),
      ),
      child: Text(
        member.initials.isEmpty
            ? context.l10n.memberFallbackName.characters.first
            : member.initials,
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
          member.nameIn(context.l10n),
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
          style: _dialogTitle,
        ),
        const SizedBox(height: 4),
        Text(
          member.role.label(context.l10n).toUpperCase(),
          style: _label().copyWith(color: AppColors.primary),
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
    this.detail,
    this.trailing,
  });

  final IconData icon;
  final String label;
  final VoidCallback onTap;

  /// A current setting, at the far end of the row.
  final String? detail;

  /// Anything else at the far end of the row, in place of [detail].
  final Widget? trailing;

  @override
  Widget build(BuildContext context) {
    return ListTile(
      contentPadding: const EdgeInsets.symmetric(horizontal: 20),
      leading: Icon(icon, size: 22, color: AppColors.onSurfaceVariant),
      title: Text(
        label,
        style: TextStyle(
          fontFamily: AppFonts.sans,
          fontSize: 15,
          fontWeight: FontWeight.w600,
          color: AppColors.onSurface,
        ),
      ),
      trailing: detail == null
          ? trailing
          : Text(
              detail!,
              style: TextStyle(
                fontSize: 14,
                fontWeight: FontWeight.w600,
                color: AppColors.primary,
              ),
            ),
      onTap: onTap,
    );
  }
}

/// The signed-in member's details, slid up from the bottom, and the way to
/// delete their account, which the stores require an app with accounts to
/// offer.
class _MemberProfileSheet extends StatelessWidget {
  const _MemberProfileSheet({required this.member});

  final Member member;

  Future<void> _deleteAccount(
    BuildContext context,
    AuthService auth, {
    required bool admin,
  }) async {
    HapticFeedback.selectionClick();
    final navigator = Navigator.of(context);
    navigator.pop();
    final deleted = await showDialog<bool>(
      context: navigator.context,
      barrierColor: AppColors.scrim,
      builder: (_) => _DeleteAccountDialog(auth: auth, admin: admin),
    );
    if (deleted != true) return;
    navigator.returnToLogin();
    final root = navigator.context;
    if (!root.mounted) return;
    // In place of HCS's "signed out" note, should it have come first.
    ScaffoldMessenger.maybeOf(root)
      ?..removeCurrentSnackBar()
      ..showSnackBar(
        SnackBar(
          backgroundColor: AppColors.surfaceContainerHigh,
          content: Text(
            root.l10n.accountDeleted,
            style: TextStyle(color: AppColors.onSurfaceVariant),
          ),
        ),
      );
  }

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final auth = AuthScope.maybeOf(context);
    // Follows the member while the sheet is open.
    final member = MemberScope.latest(context, this.member);
    final rows = <(String, String)>[
      (l.profileName, member.nameIn(l)),
      (l.profileSignedInAs, member.email.isEmpty ? '—' : member.email),
      (l.profileMembership, member.plan.label(l)),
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
        // Scrolls on a screen too small for all of it, rather than overflow.
        child: SingleChildScrollView(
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
                    color: AppColors.surfaceContainerHigh.withValues(
                      alpha: 0.7,
                    ),
                  ),
                Padding(
                  padding: const EdgeInsets.symmetric(vertical: 13),
                  // The label over its value, so the value has the whole width:
                  // a name and an address show in full, and one too long even
                  // for that wraps rather than being cut short.
                  child: SizedBox(
                    width: double.infinity,
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(label.toUpperCase(), style: _label()),
                        const SizedBox(height: 6),
                        Text(
                          value,
                          style: TextStyle(
                            fontFamily: AppFonts.sans,
                            fontSize: 14,
                            height: 18 / 14,
                            fontWeight: FontWeight.w600,
                            color: AppColors.onSurface,
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ],
              if (auth != null) ...[
                const SizedBox(height: 8),
                TextButton.icon(
                  onPressed: () => _deleteAccount(
                    context,
                    auth,
                    admin: member.role == MemberRole.admin,
                  ),
                  icon: Icon(
                    Icons.delete_outline,
                    size: 20,
                    color: AppColors.error,
                  ),
                  label: Text(
                    l.profileDeleteAccount,
                    style: TextStyle(
                      fontFamily: AppFonts.sans,
                      fontSize: 14,
                      fontWeight: FontWeight.w600,
                      color: AppColors.error,
                    ),
                  ),
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}

/// Until when HCS holds deleting the account back after too many wrong
/// passwords, for each sign-in service, so the dialog opened again still
/// counts down. HCS keeps the real hold and says so again after a restart.
final _deleteHeldUntil = Expando<DateTime>();

/// Asks the member for their password before their account is deleted, and
/// deletes it. Pops true once it is gone. After three wrong passwords HCS
/// holds deleting back for an hour, counted down here.
///
/// HCS does not let an [admin] delete their own account from the app, so
/// they are told to use the admin website instead.
class _DeleteAccountDialog extends StatefulWidget {
  const _DeleteAccountDialog({required this.auth, this.admin = false});

  final AuthService auth;
  final bool admin;

  @override
  State<_DeleteAccountDialog> createState() => _DeleteAccountDialogState();
}

class _DeleteAccountDialogState extends State<_DeleteAccountDialog> {
  final _password = TextEditingController();
  bool _busy = false;
  String? _error;
  Timer? _tick;

  @override
  void initState() {
    super.initState();
    _countDown();
  }

  @override
  void dispose() {
    _tick?.cancel();
    _password.dispose();
    super.dispose();
  }

  /// What is left of HCS's hold, or null when there is none.
  Duration? get _held {
    final until = _deleteHeldUntil[widget.auth];
    if (until == null) return null;
    final left = until.difference(DateTime.now());
    return left > Duration.zero ? left : null;
  }

  /// Redraws the hold each second until it is over.
  void _countDown() {
    _tick?.cancel();
    if (_held == null) return;
    _tick = Timer.periodic(const Duration(seconds: 1), (timer) {
      if (!mounted) return timer.cancel();
      setState(() {});
      if (_held == null) {
        timer.cancel();
        _deleteHeldUntil[widget.auth] = null;
      }
    });
  }

  Future<void> _delete() async {
    if (_busy || _password.text.isEmpty || _held != null) return;
    HapticFeedback.mediumImpact();
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await widget.auth.deleteAccount(password: _password.text);
      // Only while the dialog is still on top: popping anything else could
      // take the last page away.
      if (mounted && ModalRoute.of(context)?.isCurrent == true) {
        Navigator.of(context).pop(true);
      }
    } on AuthException catch (error) {
      if (!mounted) return;
      final l = context.l10n;
      setState(() {
        _busy = false;
        _password.clear();
        final left = error.attemptsLeft;
        _error = switch (error.reason) {
          AuthFailure.wrongCredentials when left != null =>
            l.deleteAccountTriesLeft(left),
          AuthFailure.wrongCredentials => l.deleteAccountWrongPassword,
          AuthFailure.tooManyAttempts => null,
          _ => l.deleteAccountFailed,
        };
        if (error.reason == AuthFailure.tooManyAttempts) {
          // HCS should say for how long; an hour if it did not.
          _deleteHeldUntil[widget.auth] =
              error.retryAt ?? DateTime.now().add(const Duration(hours: 1));
        }
      });
      _countDown();
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    if (widget.admin) {
      return AlertDialog(
        backgroundColor: AppColors.surfaceContainerLow,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(22),
          side: BorderSide(
            color: AppColors.surfaceContainerHigh.withValues(alpha: 0.9),
          ),
        ),
        title: Text(l.deleteAccountTitle, style: _dialogTitle),
        content: SingleChildScrollView(
          child: Text(l.deleteAccountAdmin, style: _body),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(context).pop(false),
            child: Text(
              l.close,
              style: TextStyle(color: AppColors.onSurfaceVariant),
            ),
          ),
        ],
      );
    }
    final held = _held;
    final canDelete = !_busy && held == null && _password.text.isNotEmpty;
    return AlertDialog(
      backgroundColor: AppColors.surfaceContainerLow,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(22),
        side: BorderSide(
          color: AppColors.surfaceContainerHigh.withValues(alpha: 0.9),
        ),
      ),
      title: Text(l.deleteAccountTitle, style: _dialogTitle),
      // Scrolls at large text sizes rather than overflow.
      content: SingleChildScrollView(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(l.deleteAccountMessage, style: _body),
            const SizedBox(height: 16),
            TextField(
              controller: _password,
              enabled: !_busy && held == null,
              obscureText: true,
              obscuringCharacter: '•',
              autofocus: true,
              autofillHints: const [AutofillHints.password],
              textInputAction: TextInputAction.done,
              onChanged: (_) => setState(() => _error = null),
              onSubmitted: (_) => _delete(),
              cursorColor: AppColors.primary,
              style: TextStyle(
                fontFamily: AppFonts.sans,
                fontSize: 14,
                color: AppColors.onSurface,
              ),
              decoration: InputDecoration(
                labelText: l.deleteAccountPassword,
                labelStyle: TextStyle(color: AppColors.onSurfaceVariant),
                errorText: held != null
                    ? l.deleteAccountLocked(_clock(held))
                    : _error,
                errorMaxLines: 3,
              ),
            ),
          ],
        ),
      ),
      actions: [
        TextButton(
          onPressed: _busy ? null : () => Navigator.of(context).pop(false),
          child: Text(
            l.deleteAccountKeep,
            style: TextStyle(color: AppColors.onSurfaceVariant),
          ),
        ),
        TextButton(
          onPressed: canDelete ? _delete : null,
          child: _busy
              ? SizedBox.square(
                  dimension: 18,
                  child: CircularProgressIndicator(
                    strokeWidth: 2,
                    color: AppColors.error,
                  ),
                )
              : Text(
                  l.deleteAccountConfirm,
                  style: TextStyle(
                    color: canDelete ? AppColors.error : AppColors.outline,
                    fontWeight: FontWeight.w700,
                  ),
                ),
        ),
      ],
    );
  }
}

/// [left] as minutes and seconds, 59:05; the hold is never over an hour.
String _clock(Duration left) {
  final seconds = (left.inMilliseconds / 1000).ceil();
  return '${seconds ~/ 60}:${(seconds % 60).toString().padLeft(2, '0')}';
}
