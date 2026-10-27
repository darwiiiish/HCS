import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../models/member.dart';
import '../navigation/app_routes.dart';
import '../services/auth_service.dart';
import '../theme/app_colors.dart';
import '../l10n/labels.dart';
import '../widgets/motion.dart';
import 'login/forgot_password_sheet.dart';
import 'login/login_visuals.dart';
import 'login/portal_form.dart';

/// Height of the chiaroscuro stage behind the wordmark, and the offset at
/// which the "HCS" lettering starts so it straddles the bottom of the photo.
/// These are the values used on a "reference" phone tall enough to fit the
/// whole screen with room to spare; on shorter screens every value below is
/// scaled down by the portrait layout's vertical scale so the entire login
/// screen — card and "Request Access" included — always fits in one
/// viewport with no scrolling.
const double _kHeroHeightMax = 460;
const double _kHeroHeightMin = 260;
const double _kTopGap = 320;
const double _kWordmarkGap = 8;
const double _kCardPaddingV = 20;
const double _kLabelInputGap = 6;
const double _kInterFieldGap = 20;

/// The remember-me row and the pill are a whole tap target tall, taller than
/// either is drawn, so the gaps either side of them are that much less than
/// the design's: the row's 28px more come out of the gaps above and below it,
/// and the pill's 12px more out of the gaps around it.
const double _kPasswordRememberGap = 4;
const double _kRememberButtonGap = 6;
const double _kCardPillGap = 38;
const double _kBottomGap = 26;

/// Fixed (non-scaling) sizing used for the landscape layout, where the hero
/// photo sits beside the form instead of above it, so the tall-screen
/// vertical rhythm above doesn't apply.
const double _kLandscapeWordmarkSize = 52;
const double _kLandscapeCardPaddingV = 14;
const double _kLandscapeLabelInputGap = 4;
const double _kLandscapeInterFieldGap = 12;
const double _kLandscapePasswordRememberGap = 0;
const double _kLandscapeRememberButtonGap = 2;

/// Height taken by content that must not shrink (text lines, the button and
/// pill, which need to stay legible and keep a real tap target), and the sum
/// of every *scalable* gap above — both measured at scale 1. A screen this
/// tall or taller renders pixel-identical to the original design; anything
/// shorter scales the gaps down so the layout still fits without scrolling.
const double _kFixedContentHeight = 420;
const double _kScalableGapsTotal =
    _kTopGap +
    _kWordmarkGap +
    _kCardPaddingV * 2 +
    _kLabelInputGap * 2 +
    _kInterFieldGap +
    _kPasswordRememberGap +
    _kRememberButtonGap +
    _kCardPillGap +
    _kBottomGap;

class LoginPage extends StatefulWidget {
  const LoginPage({super.key, required this.authService});

  /// Checks the credentials typed into the portal.
  final AuthService authService;

  @override
  State<LoginPage> createState() => _LoginPageState();
}

class _LoginPageState extends State<LoginPage>
    with SingleTickerProviderStateMixin {
  final _emailController = TextEditingController();
  final _passwordController = TextEditingController();
  final _emailFocus = FocusNode();
  final _passwordFocus = FocusNode();

  /// Drives the form content rising into place on first appearance. The
  /// hero photo above it arrives via its own Hero flight from the intro
  /// screen, so only the wordmark/card/pill need this — keeping the two
  /// animations independent is what makes the combined entrance feel smooth
  /// instead of the two fighting over the same motion.
  late final AnimationController _entranceController;
  late final Animation<double> _entranceCurve = CurvedAnimation(
    parent: _entranceController,
    curve: Curves.easeOutCubic,
  );

  bool _obscurePassword = true;
  bool _rememberMe = true;
  PortalState _portalState = PortalState.idle;

  /// What is wrong with each field, and with the sign-in as a whole (the
  /// HCS refused it, or could not be reached); null when nothing is.
  String? _emailError;
  String? _passwordError;
  String? _formError;

  @override
  void initState() {
    super.initState();
    _entranceController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 450),
    );
    // Both fields tint their container while focused, so rebuild on any change.
    _emailFocus.addListener(_onFocusChanged);
    _passwordFocus.addListener(_onFocusChanged);
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_entranceController.isDismissed) {
      _entranceController.enter(context);
    }
  }

  void _onFocusChanged() => setState(() {});

  @override
  void dispose() {
    _entranceController.dispose();
    _emailFocus.removeListener(_onFocusChanged);
    _passwordFocus.removeListener(_onFocusChanged);
    _emailFocus.dispose();
    _passwordFocus.dispose();
    _emailController.dispose();
    _passwordController.dispose();
    super.dispose();
  }

  /// Checks what can be checked before asking HCS, and says what is
  /// wrong under the field it is wrong in. True when both fields will do.
  bool _validate() {
    final l = context.l10n;
    final email = _emailController.text.trim();
    final password = _passwordController.text;
    setState(() {
      _emailError = email.isEmpty
          ? l.loginEmailMissing
          : !email.contains('@')
          ? l.errorBadEmail
          : null;
      _passwordError = password.isEmpty ? l.loginPasswordMissing : null;
      _formError = null;
    });
    if (_emailError != null) {
      _emailFocus.requestFocus();
    } else if (_passwordError != null) {
      _passwordFocus.requestFocus();
    }
    return _emailError == null && _passwordError == null;
  }

  Future<void> _onSignIn() async {
    if (_portalState != PortalState.idle || !_validate()) return;

    FocusScope.of(context).unfocus();
    setState(() => _portalState = PortalState.authenticating);
    final Member member;
    try {
      member = await widget.authService.signIn(
        login: _emailController.text,
        password: _passwordController.text,
        remember: _rememberMe,
      );
    } on AuthException catch (error) {
      if (!mounted) return;
      HapticFeedback.heavyImpact();
      setState(() {
        _portalState = PortalState.idle;
        _formError = error.reason.message(context.l10n);
      });
      return;
    }
    if (!mounted) return;
    // Lets the phone's password manager offer to save what was typed.
    TextInput.finishAutofillContext();
    Navigator.of(context).enterStable(member);
  }

  /// A lost password is replaced by proving the email is theirs, with a code
  /// HCS sends to it. Afterwards the sign-in is ready for the new password.
  Future<void> _onForgotPassword() async {
    final changedFor = await showForgotPasswordSheet(
      context,
      auth: widget.authService,
      initialEmail: _emailController.text,
    );
    if (changedFor == null || !mounted) return;
    setState(() {
      _emailController.text = changedFor;
      _passwordController.clear();
      _emailError = _passwordError = _formError = null;
    });
    _passwordFocus.requestFocus();
  }

  @override
  Widget build(BuildContext context) {
    final mediaQuery = MediaQuery.of(context);
    final isLandscape = mediaQuery.size.width > mediaQuery.size.height;

    return Scaffold(
      backgroundColor: AppColors.surface,
      resizeToAvoidBottomInset: true,
      // Tapping anywhere outside a focusable field (the fields' own
      // GestureDetector/TextField wins the tap first) drops focus and closes
      // the keyboard.
      body: GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTap: () => FocusScope.of(context).unfocus(),
        child: isLandscape
            ? _buildLandscapeBody(mediaQuery)
            : _buildPortraitBody(mediaQuery),
      ),
    );
  }

  /// Tall/narrow layout: hero photo stacked above the form, scaled per
  /// its vertical scale so everything fits one viewport without scrolling.
  Widget _buildPortraitBody(MediaQueryData mediaQuery) {
    // The area actually available for the card + pill, ignoring the notch
    // and home indicator (the hero image is allowed to run behind those).
    final availableHeight =
        mediaQuery.size.height -
        mediaQuery.padding.top -
        mediaQuery.padding.bottom;
    // 0..1 scale applied to every scalable gap, from how much vertical room
    // this screen has against the reference design: 1 on a tall screen
    // (nothing shrinks), down to 0.35 on a very short one.
    final scale =
        ((availableHeight - _kFixedContentHeight) / _kScalableGapsTotal).clamp(
          0.35,
          1.0,
        );
    double gap(double reference) => reference * scale;
    final heroHeight =
        _kHeroHeightMin + (_kHeroHeightMax - _kHeroHeightMin) * scale;

    return Stack(
      children: [
        Positioned(
          top: 0,
          left: 0,
          right: 0,
          height: heroHeight,
          child: const LoginHeroStage(),
        ),
        Positioned.fill(
          child: FadeTransition(
            opacity: _entranceCurve,
            child: AnimatedBuilder(
              animation: _entranceCurve,
              builder: (context, child) => Transform.translate(
                offset: Offset(0, (1 - _entranceCurve.value) * 28),
                child: child,
              ),
              child: SafeArea(
                child: LayoutBuilder(
                  builder: (context, constraints) {
                    final content = Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        SizedBox(height: gap(_kTopGap)),
                        const LoginWordmark(),
                        SizedBox(height: gap(_kWordmarkGap)),
                        Padding(
                          padding: const EdgeInsets.symmetric(horizontal: 24),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.stretch,
                            children: [
                              _buildAuthCard(scale: scale),
                              SizedBox(height: gap(_kCardPillGap)),
                              const Center(child: RequestAccessPill()),
                            ],
                          ),
                        ),
                        SizedBox(height: gap(_kBottomGap)),
                      ],
                    );

                    // `scale` is sized so this content fits `constraints.maxHeight`
                    // exactly; the scroll view is only a safety net for extreme
                    // cases (e.g. very large system text scale, or an error
                    // under each field), never needed in normal use.
                    return SingleChildScrollView(
                      physics: const ClampingScrollPhysics(),
                      child: ConstrainedBox(
                        constraints: BoxConstraints(
                          minHeight: constraints.maxHeight,
                        ),
                        child: content,
                      ),
                    );
                  },
                ),
              ),
            ),
          ),
        ),
      ],
    );
  }

  /// Wide/short layout (phone rotated to landscape): the hero photo keeps
  /// its own column on the left instead of being squeezed above the form,
  /// and the form sits in a scrollable column on the right so nothing
  /// overflows on short landscape heights.
  Widget _buildLandscapeBody(MediaQueryData mediaQuery) {
    return SafeArea(
      child: Row(
        children: [
          const Expanded(flex: 4, child: LoginHeroStage(landscape: true)),
          Expanded(
            flex: 5,
            child: FadeTransition(
              opacity: _entranceCurve,
              child: AnimatedBuilder(
                animation: _entranceCurve,
                // Rises in from the end of the line, away from the photo.
                builder: (context, child) => Transform.translate(
                  offset: Offset(
                    (1 - _entranceCurve.value) *
                        28 *
                        (Directionality.of(context) == TextDirection.ltr
                            ? 1
                            : -1),
                    0,
                  ),
                  child: child,
                ),
                child: Center(
                  child: SingleChildScrollView(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 20,
                      vertical: 12,
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        const Center(
                          child: LoginWordmark(
                            fontSize: _kLandscapeWordmarkSize,
                          ),
                        ),
                        const SizedBox(height: 10),
                        _buildAuthCard(compact: true),
                        const SizedBox(height: 10),
                        const Center(child: RequestAccessPill()),
                      ],
                    ),
                  ),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }

  /// The sign-in card. Portrait gaps are its reference gaps times [scale];
  /// [compact] is the landscape form, on fixed gaps.
  Widget _buildAuthCard({double scale = 1, bool compact = false}) {
    final l = context.l10n;
    double gap(double reference) => reference * scale;
    final formError = _formError;
    return Container(
      clipBehavior: Clip.antiAlias,
      decoration: BoxDecoration(
        color: AppColors.surfaceContainerLow,
        borderRadius: BorderRadius.circular(14),
        boxShadow: [
          BoxShadow(
            color: AppColors.shadow(0.45),
            blurRadius: 30,
            spreadRadius: -12,
            offset: const Offset(0, 14),
          ),
        ],
      ),
      child: Stack(
        children: [
          // Ambient golden filament along the card's top edge.
          Positioned(
            top: 0,
            left: 0,
            right: 0,
            child: Container(
              height: 1,
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  colors: [
                    Colors.transparent,
                    AppColors.primary.withValues(alpha: 0.5),
                    Colors.transparent,
                  ],
                ),
              ),
            ),
          ),
          Padding(
            padding: EdgeInsets.symmetric(
              horizontal: 20,
              vertical: compact ? _kLandscapeCardPaddingV : gap(_kCardPaddingV),
            ),
            child: AutofillGroup(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  FieldLabel(label: l.loginEmailLabel),
                  SizedBox(
                    height: compact
                        ? _kLandscapeLabelInputGap
                        : gap(_kLabelInputGap),
                  ),
                  PortalField(
                    controller: _emailController,
                    focusNode: _emailFocus,
                    icon: Icons.mail_outline,
                    hint: l.loginEmailHint,
                    keyboardType: TextInputType.emailAddress,
                    textInputAction: TextInputAction.next,
                    autofillHints: const [
                      AutofillHints.email,
                      AutofillHints.username,
                    ],
                    errorText: _emailError,
                    onChanged: (_) {
                      if (_emailError != null || _formError != null) {
                        setState(() => _emailError = _formError = null);
                      }
                    },
                    onSubmitted: (_) => _passwordFocus.requestFocus(),
                  ),
                  SizedBox(
                    height: compact
                        ? _kLandscapeInterFieldGap
                        : gap(_kInterFieldGap),
                  ),
                  FieldLabel(label: l.loginPasswordLabel),
                  SizedBox(
                    height: compact
                        ? _kLandscapeLabelInputGap
                        : gap(_kLabelInputGap),
                  ),
                  PortalField(
                    controller: _passwordController,
                    focusNode: _passwordFocus,
                    icon: Icons.lock_outline,
                    hint: l.loginPasswordHint,
                    obscureText: _obscurePassword,
                    letterSpacing: 2,
                    textInputAction: TextInputAction.done,
                    autofillHints: const [AutofillHints.password],
                    errorText: _passwordError,
                    onChanged: (_) {
                      if (_passwordError != null || _formError != null) {
                        setState(() => _passwordError = _formError = null);
                      }
                    },
                    onSubmitted: (_) => _onSignIn(),
                    suffix: PasswordVisibilityToggle(
                      obscured: _obscurePassword,
                      onToggle: () =>
                          setState(() => _obscurePassword = !_obscurePassword),
                    ),
                  ),
                  SizedBox(
                    height: compact
                        ? _kLandscapePasswordRememberGap
                        : gap(_kPasswordRememberGap),
                  ),
                  // One row, the link at the far end; under large text the
                  // link drops to its own line rather than overflowing.
                  Wrap(
                    alignment: WrapAlignment.spaceBetween,
                    crossAxisAlignment: WrapCrossAlignment.center,
                    children: [
                      RememberMeToggle(
                        value: _rememberMe,
                        onChanged: (value) =>
                            setState(() => _rememberMe = value),
                      ),
                      PortalLink(
                        label: l.forgotPassword,
                        onTap: _onForgotPassword,
                      ),
                    ],
                  ),
                  if (formError != null) ...[
                    Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 4),
                      child: FormMessage(formError),
                    ),
                    const SizedBox(height: 10),
                  ],
                  SizedBox(
                    height: compact
                        ? _kLandscapeRememberButtonGap
                        : gap(_kRememberButtonGap),
                  ),
                  SignInButton(
                    state: _portalState,
                    compact: compact,
                    onTap: _onSignIn,
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}
