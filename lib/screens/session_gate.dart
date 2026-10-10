import 'dart:async';

import 'package:flutter/material.dart';

import '../models/member.dart';
import '../services/auth_service.dart';
import '../theme/app_colors.dart';
import '../widgets/load_states.dart';

/// The first page: picks a remembered session back up if there is one, and
/// opens the stable for it, or the portal if not. While it asks it shows
/// the app's background, so the launch is one steady colour, with a spinner
/// added only if the club is slow to answer.
///
/// If the club cannot be reached, the member is not sent to the portal: their
/// session is still good, and signing in would need the club too. They are
/// told so and can try again.
class SessionGate extends StatefulWidget {
  const SessionGate({
    super.key,
    required this.authService,
    required this.signedIn,
    required this.signedOut,
  });

  final AuthService authService;
  final Widget Function(Member member) signedIn;
  final Widget Function() signedOut;

  @override
  State<SessionGate> createState() => _SessionGateState();
}

/// How long the launch shows nothing but the background before saying it
/// is still working.
const _kSpinnerDelay = Duration(milliseconds: 700);

class _SessionGateState extends State<SessionGate> {
  late Future<Member?> _restored;
  Timer? _spinnerTimer;
  bool _slow = false;

  @override
  void initState() {
    super.initState();
    _restore();
  }

  @override
  void dispose() {
    _spinnerTimer?.cancel();
    super.dispose();
  }

  void _restore() {
    _slow = false;
    _spinnerTimer?.cancel();
    _spinnerTimer = Timer(_kSpinnerDelay, () {
      if (mounted) setState(() => _slow = true);
    });
    _restored = widget.authService.restore().whenComplete(
      () => _spinnerTimer?.cancel(),
    );
  }

  @override
  Widget build(BuildContext context) {
    return FutureBuilder<Member?>(
      future: _restored,
      builder: (context, snapshot) {
        if (snapshot.connectionState != ConnectionState.done) {
          return ColoredBox(
            color: AppColors.surface,
            child: _slow ? const LoadingView() : null,
          );
        }
        final error = snapshot.error;
        if (error != null) {
          return Scaffold(
            backgroundColor: AppColors.surface,
            body: LoadFailureView(
              error: error is ClubUnreachable ? error.cause : error,
              onRetry: () => setState(_restore),
            ),
          );
        }
        final member = snapshot.data;
        return member == null ? widget.signedOut() : widget.signedIn(member);
      },
    );
  }
}
