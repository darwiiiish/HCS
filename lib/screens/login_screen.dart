import '../theme/app_fonts.dart';

import 'dart:async';

import 'package:flutter/material.dart';

import '../models/member.dart';
import '../navigation/app_routes.dart';
import '../services/auth_service.dart';
import '../theme/app_colors.dart';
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
const double _kPasswordRememberGap = 18;
const double _kRememberButtonGap = 20;
const double _kCardPillGap = 44;
const double _kBottomGap = 32;

/// Fixed (non-scaling) sizing used for the landscape layout, where the hero
/// photo sits beside the form instead of above it, so the tall-screen
/// vertical rhythm above doesn't apply.
const double _kLandscapeWordmarkSize = 52;
const double _kLandscapeCardPaddingV = 14;
const double _kLandscapeLabelInputGap = 4;
const double _kLandscapeInterFieldGap = 12;
const double _kLandscapePasswordRememberGap = 10;
const double _kLandscapeRememberButtonGap = 12;

/// Height taken by content that must not shrink (text lines, the button and
/// pill, which need to stay legible and keep a real tap target), and the sum
/// of every *scalable* gap above — both measured at scale 1. A screen this
/// tall or taller renders pixel-identical to the original design; anything
/// shorter scales the gaps down so the layout still fits without scrolling.
const double _kFixedContentHeight = 380;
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

class _LoginPageState extends State<LoginPage> with TickerProviderStateMixin {
  final _emailController = TextEditingController();
  final _passwordController = TextEditingController();
  final _emailFocus = FocusNode();
  final _passwordFocus = FocusNode();

  late final AnimationController _pulseController;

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

  /// The pause after unlocking, before the stable opens. It is held so
  /// [dispose] can cancel it: without that, leaving the portal mid-unlock
  /// would fire `setState`/`Navigator` against a dead element.
  Timer? _openStableTimer;

  bool _obscurePassword = true;
  bool _rememberMe = true;
  PortalState _portalState = PortalState.idle;

  @override
  void initState() {
    super.initState();
    _pulseController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 300),
    );
    _entranceController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 450),
    )..forward();
    // Both fields tint their container while focused, so rebuild on any change.
    _emailFocus.addListener(_onFocusChanged);
    _passwordFocus.addListener(_onFocusChanged);
  }

  void _onFocusChanged() => setState(() {});

  @override
  void dispose() {
    _openStableTimer?.cancel();
    _pulseController.dispose();
    _entranceController.dispose();
    _emailFocus.removeListener(_onFocusChanged);
    _passwordFocus.removeListener(_onFocusChanged);
    _emailFocus.dispose();
    _passwordFocus.dispose();
    _emailController.dispose();
    _passwordController.dispose();
    super.dispose();
  }

  Future<void> _onEnterStable() async {
    if (_portalState != PortalState.idle) return;

    if (_emailController.text.isEmpty || _passwordController.text.isEmpty) {
      _pulseController.forward(from: 0).then((_) => _pulseController.reverse());
      return;
    }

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
      setState(() => _portalState = PortalState.idle);
      _pulseController.forward(from: 0).then((_) => _pulseController.reverse());
      _tell(error.message);
      return;
    }
    if (!mounted) return;
    setState(() => _portalState = PortalState.unlocked);
    // Let "SANCTUM UNLOCKED" be read before the stable opens.
    _openStableTimer = Timer(const Duration(milliseconds: 650), () {
      Navigator.of(context).openStable(member);
      // Reset, so coming back from the stable shows a usable portal again
      // rather than a button still claiming it is unlocked.
      setState(() => _portalState = PortalState.idle);
    });
  }

  /// Members are given their keys by the club, so a lost one is reset there.
  void _onForgotKey() {
    _tell(
      'Ask the club office to reset your password; they will give you a '
      'new one to sign in with.',
    );
  }

  void _tell(String message) {
    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(
        SnackBar(
          backgroundColor: AppColors.surfaceContainerHigh,
          content: Text(
            message,
            style: const TextStyle(color: AppColors.onSurfaceVariant),
          ),
        ),
      );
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
                    // cases (e.g. very large system text scale), never needed
                    // in normal use.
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
                builder: (context, child) => Transform.translate(
                  offset: Offset((1 - _entranceCurve.value) * 28, 0),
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
                        const SizedBox(height: 16),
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
    double gap(double reference) => reference * scale;
    return Container(
      clipBehavior: Clip.antiAlias,
      decoration: BoxDecoration(
        color: AppColors.surfaceContainerLow,
        borderRadius: BorderRadius.circular(14),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.45),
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
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                const FieldLabel(label: 'EMAIL OR ID', letterSpacing: 1.3),
                SizedBox(
                  height: compact
                      ? _kLandscapeLabelInputGap
                      : gap(_kLabelInputGap),
                ),
                PortalField(
                  controller: _emailController,
                  focusNode: _emailFocus,
                  icon: Icons.badge_outlined,
                  hint: 'Enter your email or membership ID',
                  keyboardType: TextInputType.emailAddress,
                  textInputAction: TextInputAction.next,
                  onSubmitted: (_) => _passwordFocus.requestFocus(),
                ),
                SizedBox(
                  height: compact
                      ? _kLandscapeInterFieldGap
                      : gap(_kInterFieldGap),
                ),
                FieldLabel(
                  label: 'Password',
                  letterSpacing: 1.04,
                  trailing: GestureDetector(
                    onTap: _onForgotKey,
                    behavior: HitTestBehavior.opaque,
                    child: const Text(
                      'Forgot Key?',
                      style: TextStyle(
                        fontFamily: AppFonts.sans,
                        fontSize: 11,
                        height: 14 / 11,
                        fontWeight: FontWeight.w600,
                        letterSpacing: 1.32,
                        color: AppColors.primary,
                      ),
                    ),
                  ),
                ),
                SizedBox(
                  height: compact
                      ? _kLandscapeLabelInputGap
                      : gap(_kLabelInputGap),
                ),
                PortalField(
                  controller: _passwordController,
                  focusNode: _passwordFocus,
                  icon: Icons.lock_outline,
                  hint: '••••••••••••',
                  obscureText: _obscurePassword,
                  letterSpacing: 2,
                  textInputAction: TextInputAction.done,
                  onSubmitted: (_) => _onEnterStable(),
                  suffix: GestureDetector(
                    onTap: () =>
                        setState(() => _obscurePassword = !_obscurePassword),
                    behavior: HitTestBehavior.opaque,
                    child: Icon(
                      _obscurePassword
                          ? Icons.visibility_outlined
                          : Icons.visibility_off_outlined,
                      size: 20,
                      color: AppColors.onSurfaceVariant.withValues(alpha: 0.7),
                    ),
                  ),
                ),
                SizedBox(
                  height: compact
                      ? _kLandscapePasswordRememberGap
                      : gap(_kPasswordRememberGap),
                ),
                RememberMeToggle(
                  value: _rememberMe,
                  onChanged: (value) => setState(() => _rememberMe = value),
                ),
                SizedBox(
                  height: compact
                      ? _kLandscapeRememberButtonGap
                      : gap(_kRememberButtonGap),
                ),
                EnterStableButton(
                  state: _portalState,
                  pulse: _pulseController,
                  compact: compact,
                  onTap: _onEnterStable,
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
