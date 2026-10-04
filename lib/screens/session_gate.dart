import 'package:flutter/material.dart';

import '../models/member.dart';
import '../services/auth_service.dart';
import '../theme/app_colors.dart';

/// The first page: picks a remembered session back up if there is one, and
/// opens the stable for it, or the portal if not. While it asks it shows
/// the app's background, so the launch is one steady colour.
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

class _SessionGateState extends State<SessionGate> {
  late final Future<Member?> _restored = widget.authService.restore();

  @override
  Widget build(BuildContext context) {
    return FutureBuilder<Member?>(
      future: _restored,
      builder: (context, snapshot) {
        if (snapshot.connectionState != ConnectionState.done) {
          return const ColoredBox(color: AppColors.surface);
        }
        final member = snapshot.data;
        return member == null ? widget.signedOut() : widget.signedIn(member);
      },
    );
  }
}
