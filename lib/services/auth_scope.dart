import 'package:flutter/widgets.dart';

import 'auth_service.dart';

/// Makes the app's [AuthService] reachable from anywhere under it, for the
/// menu's log out. Screens built without one (widget tests) simply have no
/// session to end.
class AuthScope extends InheritedWidget {
  const AuthScope({super.key, required this.auth, required super.child});

  final AuthService auth;

  static AuthService? maybeOf(BuildContext context) =>
      context.dependOnInheritedWidgetOfExactType<AuthScope>()?.auth;

  @override
  bool updateShouldNotify(AuthScope oldWidget) => auth != oldWidget.auth;
}
