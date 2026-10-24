import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../l10n/labels.dart';
import '../../services/auth_scope.dart';
import '../../services/auth_service.dart';
import '../../theme/app_colors.dart';
import '../../theme/app_fonts.dart';
import '../../widgets/tappable.dart';
import 'portal_form.dart';

/// Slides up the form a visitor fills in to ask HCS for membership: their
/// name, email, an optional phone number and a message, sent to HCS from
/// the app itself and answered by email. [auth] is whatever the app signs in
/// with, which also carries the request.
Future<void> showRequestAccessSheet(
  BuildContext context, {
  required AuthService auth,
}) {
  HapticFeedback.selectionClick();
  return showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    backgroundColor: Colors.transparent,
    barrierColor: AppColors.scrim,
    builder: (_) => _RequestAccessSheet(auth: auth),
  );
}

/// Opens the request form, or, in a build with nothing to send it with,
/// does nothing.
void openRequestAccess(BuildContext context) {
  final auth = AuthScope.maybeOf(context);
  if (auth == null) return;
  showRequestAccessSheet(context, auth: auth);
}

final _plausibleEmail = RegExp(r'^[^\s@]+@[^\s@]+\.[^\s@]+$');

class _RequestAccessSheet extends StatefulWidget {
  const _RequestAccessSheet({required this.auth});

  final AuthService auth;

  @override
  State<_RequestAccessSheet> createState() => _RequestAccessSheetState();
}

class _RequestAccessSheetState extends State<_RequestAccessSheet> {
  final _name = TextEditingController();
  final _email = TextEditingController();
  final _phone = TextEditingController();
  final _message = TextEditingController();
  final _nameFocus = FocusNode();
  final _emailFocus = FocusNode();
  final _phoneFocus = FocusNode();
  final _messageFocus = FocusNode();

  var _sending = false;
  var _sent = false;
  String? _nameError;
  String? _emailError;
  String? _messageError;
  String? _sendError;

  @override
  void initState() {
    super.initState();
    // The fields lighten while focused, which they read when built.
    for (final focus in [_nameFocus, _emailFocus, _phoneFocus, _messageFocus]) {
      focus.addListener(_refresh);
    }
  }

  void _refresh() => setState(() {});

  @override
  void dispose() {
    for (final controller in [_name, _email, _phone, _message]) {
      controller.dispose();
    }
    for (final focus in [_nameFocus, _emailFocus, _phoneFocus, _messageFocus]) {
      focus.dispose();
    }
    super.dispose();
  }

  Future<void> _send() async {
    final l = context.l10n;
    final language = context.appLanguage;
    final name = _name.text.trim();
    final email = _email.text.trim();
    final message = _message.text.trim();
    setState(() {
      _nameError = name.isEmpty ? l.accessNameMissing : null;
      _emailError = _plausibleEmail.hasMatch(email)
          ? null
          : l.accessEmailInvalid;
      _messageError = message.isEmpty ? l.accessMessageMissing : null;
      _sendError = null;
    });
    if (_nameError != null || _emailError != null || _messageError != null) {
      return;
    }

    FocusScope.of(context).unfocus();
    setState(() => _sending = true);
    try {
      await widget.auth.requestAccess(
        name: name,
        email: email,
        phone: _phone.text.trim(),
        message: message,
        subject: l.membershipEmailSubject,
        language: language,
      );
      if (!mounted) return;
      HapticFeedback.mediumImpact();
      setState(() {
        _sending = false;
        _sent = true;
      });
    } on AuthException catch (error) {
      if (!mounted) return;
      setState(() {
        _sending = false;
        switch (error.reason) {
          case AuthFailure.badEmail:
            _emailError = l.accessEmailInvalid;
          case AuthFailure.tooManyAttempts:
            _sendError = l.accessTooMany;
          case AuthFailure.unreachable:
            _sendError = l.errorUnreachable;
          case AuthFailure.wrongCredentials || AuthFailure.unknown:
            _sendError = l.errorUnknown;
        }
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    return SafeArea(
      // Rides above the keyboard.
      child: AnimatedPadding(
        duration: const Duration(milliseconds: 100),
        padding: EdgeInsets.fromLTRB(
          12,
          0,
          12,
          12 + MediaQuery.viewInsetsOf(context).bottom,
        ),
        // A Material rather than a decoration, so the highlights show.
        child: Material(
          color: AppColors.surfaceContainerLow,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(24),
            side: BorderSide(
              color: AppColors.surfaceContainerHigh.withValues(alpha: 0.8),
            ),
          ),
          child: SingleChildScrollView(
            padding: const EdgeInsets.fromLTRB(20, 12, 20, 20),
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
                if (_sent) ..._sentView(l) else ..._formView(l),
              ],
            ),
          ),
        ),
      ),
    );
  }

  List<Widget> _formView(AppLocalizations l) => [
    _heading(l.membershipTitle),
    const SizedBox(height: 8),
    _body(l.membershipMessage),
    const SizedBox(height: 16),
    PortalField(
      controller: _name,
      focusNode: _nameFocus,
      icon: Icons.person_outline,
      hint: l.accessNameHint,
      keyboardType: TextInputType.name,
      textInputAction: TextInputAction.next,
      autofillHints: const [AutofillHints.name],
      errorText: _nameError,
      onChanged: (_) {
        if (_nameError != null) setState(() => _nameError = null);
      },
      onSubmitted: (_) => _emailFocus.requestFocus(),
    ),
    const SizedBox(height: 12),
    PortalField(
      controller: _email,
      focusNode: _emailFocus,
      icon: Icons.mail_outline,
      hint: l.accessEmailHint,
      keyboardType: TextInputType.emailAddress,
      textInputAction: TextInputAction.next,
      autofillHints: const [AutofillHints.email],
      errorText: _emailError,
      onChanged: (_) {
        if (_emailError != null) setState(() => _emailError = null);
      },
      onSubmitted: (_) => _phoneFocus.requestFocus(),
    ),
    const SizedBox(height: 12),
    PortalField(
      controller: _phone,
      focusNode: _phoneFocus,
      icon: Icons.call_outlined,
      hint: l.accessPhoneHint,
      keyboardType: TextInputType.phone,
      textInputAction: TextInputAction.next,
      autofillHints: const [AutofillHints.telephoneNumber],
      onSubmitted: (_) => _messageFocus.requestFocus(),
    ),
    const SizedBox(height: 12),
    PortalField(
      controller: _message,
      focusNode: _messageFocus,
      icon: Icons.chat_bubble_outline,
      hint: l.accessMessageHint,
      keyboardType: TextInputType.multiline,
      textInputAction: TextInputAction.newline,
      maxLines: 4,
      errorText: _messageError,
      onChanged: (_) {
        if (_messageError != null) setState(() => _messageError = null);
      },
    ),
    if (_sendError case final error?) ...[
      const SizedBox(height: 12),
      FormMessage(error),
    ],
    const SizedBox(height: 16),
    SignInButton(
      state: _sending ? PortalState.authenticating : PortalState.idle,
      onTap: _send,
      label: l.accessSend,
      busyLabel: l.accessSending,
    ),
  ];

  List<Widget> _sentView(AppLocalizations l) => [
    Icon(Icons.check_circle_outline, size: 44, color: AppColors.primary),
    const SizedBox(height: 12),
    _heading(l.accessSentTitle, centred: true),
    const SizedBox(height: 8),
    _body(l.accessSentMessage, centred: true),
    const SizedBox(height: 16),
    Center(
      child: Tappable(
        onTap: () => Navigator.of(context).pop(),
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16),
          child: Text(
            l.close,
            style: TextStyle(
              fontFamily: AppFonts.sans,
              fontSize: 14,
              fontWeight: FontWeight.w600,
              color: AppColors.primary,
            ),
          ),
        ),
      ),
    ),
  ];

  Widget _heading(String text, {bool centred = false}) => Text(
    text,
    textAlign: centred ? TextAlign.center : null,
    style: TextStyle(
      fontFamily: AppFonts.serif,
      fontSize: 20,
      height: 1.2,
      fontWeight: FontWeight.w600,
      color: AppColors.onSurface,
    ),
  );

  Widget _body(String text, {bool centred = false}) => Text(
    text,
    textAlign: centred ? TextAlign.center : null,
    style: TextStyle(
      fontFamily: AppFonts.sans,
      fontSize: 14,
      height: 20 / 14,
      color: AppColors.onSurfaceVariant,
    ),
  );
}
