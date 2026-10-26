import 'package:flutter/widgets.dart';

import '../models/member.dart';

/// The signed-in member as HCS has them right now, for the menu and profile.
///
/// A screen is given the member who signed in; when HCS changes them (an admin
/// moving them to another plan, say) the app reads them again and this holds
/// the newer one, so what the menu shows follows without signing in again.
class MemberScope extends InheritedWidget {
  const MemberScope({super.key, required this.member, required super.child});

  /// The latest member the app was told of; null before anyone signed in.
  final Member? member;

  /// The latest of [member] (the one a screen was given): the app's newest
  /// picture of them when it has one for the same member, [member] itself
  /// otherwise (a screen without the app around it, or a member who has since
  /// been replaced by another signing in).
  static Member latest(BuildContext context, Member member) {
    final current = context
        .dependOnInheritedWidgetOfExactType<MemberScope>()
        ?.member;
    return current != null && current.id == member.id ? current : member;
  }

  @override
  bool updateShouldNotify(MemberScope oldWidget) => member != oldWidget.member;
}
