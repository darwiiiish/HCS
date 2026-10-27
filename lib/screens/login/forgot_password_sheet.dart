import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../l10n/labels.dart';
import '../../services/auth_service.dart';
import '../../theme/app_colors.dart';
import '../../theme/app_fonts.dart';
import 'portal_form.dart';

/// Slides up the steps of a forgotten password: the member's email, the code
/// HCS emails to it, then the new password, typed twice. [initialEmail] is
/// what was already typed on the sign-in screen. Resolves to the email of the
/// member whose password was changed once they ask to go back and sign in, or
/// to null if the sheet was closed before.
Future<String?> showForgotPasswordSheet(
  BuildContext context, {
  required AuthService auth,
  String initialEmail = '',
}) {
  HapticFeedback.selectionClick();
  return showModalBottomSheet<String>(
    context: context,
    isScrollControlled: true,
    backgroundColor: Colors.transparent,
    barrierColor: AppColors.scrim,
    builder: (_) =>
        _ForgotPasswordSheet(auth: auth, initialEmail: initialEmail),
  );
}

final _plausibleEmail = RegExp(r'^[^\s@]+@[^\s@]+\.[^\s@]+$');

enum _Step { email, code, password, done }

class _ForgotPasswordSheet extends StatefulWidget {
  const _ForgotPasswordSheet({required this.auth, required this.initialEmail});

  final AuthService auth;
  final String initialEmail;

  @override
  State<_ForgotPasswordSheet> createState() => _ForgotPasswordSheetState();
}

class _ForgotPasswordSheetState extends State<_ForgotPasswordSheet> {
  late final _email = TextEditingController(
    text: _plausibleEmail.hasMatch(widget.initialEmail.trim())
        ? widget.initialEmail.trim()
        : '',
  );
  final _code = TextEditingController();
  final _password = TextEditingController();
  final _confirm = TextEditingController();
  final _emailFocus = FocusNode();
  final _codeFocus = FocusNode();
  final _passwordFocus = FocusNode();
  final _confirmFocus = FocusNode();

  var _step = _Step.email;
  var _busy = false;
  var _obscure = true;

  /// The address the code was sent to, which the later steps use even if the
  /// email field is edited meanwhile.
  var _sentTo = '';

  String? _emailError;
  String? _codeError;
  String? _passwordError;
  String? _confirmError;

  /// What went wrong that no single field is to blame for, and, in the
  /// calmer case, a passing note such as "a new code is on its way".
  String? _formError;
  String? _note;

  List<FocusNode> get _focuses => [
    _emailFocus,
    _codeFocus,
    _passwordFocus,
    _confirmFocus,
  ];

  @override
  void initState() {
    super.initState();
    // The fields lighten while focused, which they read when built.
    for (final focus in _focuses) {
      focus.addListener(_refresh);
    }
  }

  void _refresh() => setState(() {});

  @override
  void dispose() {
    for (final controller in [_email, _code, _password, _confirm]) {
      controller.dispose();
    }
    for (final focus in _focuses) {
      focus.dispose();
    }
    super.dispose();
  }

  /// Runs [action] with the button busy. True when HCS took it; otherwise
  /// [fail] is told why, and anything it leaves unexplained is put in words
  /// under the form.
  Future<bool> _attempt(
    Future<void> Function() action,
    void Function(AuthFailure reason) fail,
  ) async {
    FocusScope.of(context).unfocus();
    setState(() {
      _busy = true;
      _emailError = _codeError = _formError = _note = null;
    });
    try {
      await action();
      if (!mounted) return false;
      setState(() => _busy = false);
      return true;
    } on AuthException catch (error) {
      if (!mounted) return false;
      final l = context.l10n;
      setState(() {
        _busy = false;
        fail(error.reason);
        if (_emailError == null &&
            _codeError == null &&
            _passwordError == null) {
          _formError = switch (error.reason) {
            AuthFailure.tooManyAttempts => l.errorTooManyAttempts,
            AuthFailure.unreachable => l.errorUnreachable,
            _ => l.errorUnknown,
          };
        }
      });
      return false;
    }
  }

  Future<void> _sendCode({bool again = false}) async {
    final l = context.l10n;
    final email = _email.text.trim();
    if (!_plausibleEmail.hasMatch(email)) {
      setState(() => _emailError = l.accessEmailInvalid);
      return;
    }
    setState(() => _emailError = null);
    final sent = await _attempt(
      () => widget.auth.requestPasswordReset(email: email),
      (reason) {
        if (reason == AuthFailure.badEmail) _emailError = l.accessEmailInvalid;
      },
    );
    if (!sent || !mounted) return;
    HapticFeedback.mediumImpact();
    setState(() {
      _sentTo = email;
      _step = _Step.code;
      _code.clear();
      _codeError = null;
      if (again) _note = l.forgotResent;
    });
    _codeFocus.requestFocus();
  }

  Future<void> _checkCode() async {
    final l = context.l10n;
    final code = _code.text.trim();
    if (code.length != resetCodeLength) {
      setState(() => _codeError = l.forgotCodeMissing);
      return;
    }
    setState(() => _codeError = null);
    final right = await _attempt(
      () => widget.auth.checkResetCode(email: _sentTo, code: code),
      (reason) {
        if (reason == AuthFailure.badCode) _codeError = l.forgotCodeWrong;
      },
    );
    if (!right || !mounted) return;
    setState(() => _step = _Step.password);
    _passwordFocus.requestFocus();
  }

  Future<void> _save() async {
    final l = context.l10n;
    final password = _password.text;
    setState(() {
      _passwordError = password.length < minPasswordLength
          ? l.forgotPasswordShort(minPasswordLength)
          : null;
      _confirmError = _passwordError == null && _confirm.text != password
          ? l.forgotPasswordMismatch
          : null;
    });
    if (_passwordError != null) {
      _passwordFocus.requestFocus();
      return;
    }
    if (_confirmError != null) {
      _confirmFocus.requestFocus();
      return;
    }
    final changed = await _attempt(
      () => widget.auth.resetPassword(
        email: _sentTo,
        code: _code.text.trim(),
        password: password,
      ),
      (reason) {
        // The code ran out meanwhile: back to ask for another.
        if (reason == AuthFailure.badCode) {
          _step = _Step.code;
          _codeError = l.forgotCodeWrong;
        }
      },
    );
    if (!mounted) return;
    if (!changed) {
      if (_step == _Step.code) _codeFocus.requestFocus();
      return;
    }
    HapticFeedback.mediumImpact();
    setState(() => _step = _Step.done);
  }

  void _changeEmail() {
    setState(() {
      _step = _Step.email;
      _code.clear();
      _codeError = _formError = _note = null;
    });
    _emailFocus.requestFocus();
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
                ...switch (_step) {
                  _Step.email => _emailView(l),
                  _Step.code => _codeView(l),
                  _Step.password => _passwordView(l),
                  _Step.done => _doneView(l),
                },
              ],
            ),
          ),
        ),
      ),
    );
  }

  List<Widget> _emailView(AppLocalizations l) => [
    _heading(l.forgotTitle),
    const SizedBox(height: 8),
    _body(l.forgotEmailMessage),
    const SizedBox(height: 16),
    PortalField(
      controller: _email,
      focusNode: _emailFocus,
      icon: Icons.mail_outline,
      hint: l.loginEmailHint,
      keyboardType: TextInputType.emailAddress,
      textInputAction: TextInputAction.done,
      autofillHints: const [AutofillHints.email],
      errorText: _emailError,
      onChanged: (_) {
        if (_emailError != null) setState(() => _emailError = null);
      },
      onSubmitted: (_) => _sendCode(),
    ),
    ..._messages(),
    const SizedBox(height: 16),
    _button(l.forgotSendCode, l.forgotSending, _sendCode),
  ];

  List<Widget> _codeView(AppLocalizations l) => [
    _heading(l.forgotCodeTitle),
    const SizedBox(height: 8),
    _body(l.forgotCodeMessage(_sentTo)),
    const SizedBox(height: 16),
    PortalField(
      controller: _code,
      focusNode: _codeFocus,
      icon: Icons.pin_outlined,
      hint: l.forgotCodeHint,
      letterSpacing: 4,
      keyboardType: TextInputType.number,
      textInputAction: TextInputAction.done,
      autofillHints: const [AutofillHints.oneTimeCode],
      inputFormatters: [
        FilteringTextInputFormatter.digitsOnly,
        LengthLimitingTextInputFormatter(resetCodeLength),
      ],
      errorText: _codeError,
      onChanged: (_) {
        if (_codeError != null) setState(() => _codeError = null);
      },
      onSubmitted: (_) => _checkCode(),
    ),
    ..._messages(),
    const SizedBox(height: 16),
    _button(l.forgotContinue, l.forgotChecking, _checkCode),
    const SizedBox(height: 4),
    Wrap(
      alignment: WrapAlignment.spaceBetween,
      crossAxisAlignment: WrapCrossAlignment.center,
      children: [
        PortalLink(label: l.forgotResend, onTap: () => _sendCode(again: true)),
        PortalLink(label: l.forgotWrongEmail, onTap: _changeEmail),
      ],
    ),
  ];

  List<Widget> _passwordView(AppLocalizations l) => [
    _heading(l.forgotNewTitle),
    const SizedBox(height: 8),
    _body(l.forgotNewMessage(minPasswordLength)),
    const SizedBox(height: 16),
    PortalField(
      controller: _password,
      focusNode: _passwordFocus,
      icon: Icons.lock_outline,
      hint: l.forgotNewPasswordHint,
      obscureText: _obscure,
      letterSpacing: 2,
      textInputAction: TextInputAction.next,
      autofillHints: const [AutofillHints.newPassword],
      errorText: _passwordError,
      onChanged: (_) {
        if (_passwordError != null) setState(() => _passwordError = null);
      },
      onSubmitted: (_) => _confirmFocus.requestFocus(),
      suffix: PasswordVisibilityToggle(
        obscured: _obscure,
        onToggle: () => setState(() => _obscure = !_obscure),
      ),
    ),
    const SizedBox(height: 12),
    PortalField(
      controller: _confirm,
      focusNode: _confirmFocus,
      icon: Icons.lock_outline,
      hint: l.forgotConfirmHint,
      obscureText: _obscure,
      letterSpacing: 2,
      textInputAction: TextInputAction.done,
      autofillHints: const [AutofillHints.newPassword],
      errorText: _confirmError,
      onChanged: (_) {
        if (_confirmError != null) setState(() => _confirmError = null);
      },
      onSubmitted: (_) => _save(),
    ),
    ..._messages(),
    const SizedBox(height: 16),
    _button(l.forgotSave, l.forgotSaving, _save),
  ];

  List<Widget> _doneView(AppLocalizations l) => [
    Icon(Icons.check_circle_outline, size: 44, color: AppColors.primary),
    const SizedBox(height: 12),
    _heading(l.forgotDoneTitle, centred: true),
    const SizedBox(height: 8),
    _body(l.forgotDoneMessage, centred: true),
    const SizedBox(height: 16),
    SignInButton(
      state: PortalState.idle,
      onTap: () => Navigator.of(context).pop(_sentTo),
      label: l.forgotBackToSignIn,
    ),
  ];

  /// What went wrong with the step as a whole, or a passing note, under its
  /// fields.
  List<Widget> _messages() => [
    if (_formError case final error?) ...[
      const SizedBox(height: 12),
      FormMessage(error),
    ],
    if (_note case final note?) ...[const SizedBox(height: 12), _body(note)],
  ];

  Widget _button(String label, String busyLabel, VoidCallback onTap) =>
      SignInButton(
        state: _busy ? PortalState.authenticating : PortalState.idle,
        onTap: onTap,
        label: label,
        busyLabel: busyLabel,
      );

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
