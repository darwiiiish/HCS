import 'package:flutter/material.dart';

import '../l10n/labels.dart';
import '../services/support_inbox.dart';
import '../theme/app_fonts.dart';

/// The red of the unread counters.
const unreadRed = Color(0xFFE53935);

/// [child] (the menu button) with a red count of support's unread answers
/// on its corner; nothing when there are none.
class SupportBadge extends StatelessWidget {
  const SupportBadge({super.key, required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) {
    final count = SupportInboxScope.maybeOf(context)?.unread ?? 0;
    return Badge(
      isLabelVisible: count > 0,
      backgroundColor: unreadRed,
      textColor: Colors.white,
      offset: const Offset(2, -2),
      label: Text(_label(count), style: _style),
      child: child,
    );
  }
}

/// The same count on its own, for the end of the Support row in the menu.
class SupportCount extends StatelessWidget {
  const SupportCount({super.key});

  @override
  Widget build(BuildContext context) {
    final count = SupportInboxScope.maybeOf(context)?.unread ?? 0;
    if (count == 0) return const SizedBox.shrink();
    return Semantics(
      label: context.l10n.supportUnread(count),
      child: ExcludeSemantics(
        child: Container(
          constraints: const BoxConstraints(minWidth: 22),
          height: 22,
          padding: const EdgeInsets.symmetric(horizontal: 7),
          decoration: BoxDecoration(
            color: unreadRed,
            borderRadius: BorderRadius.circular(11),
          ),
          // As wide as the number, not the whole row.
          child: Center(
            widthFactor: 1,
            child: Text(_label(count), style: _style.copyWith(fontSize: 12.5)),
          ),
        ),
      ),
    );
  }
}

String _label(int count) => count > 99 ? '99+' : '$count';

const _style = TextStyle(
  fontFamily: AppFonts.sans,
  fontSize: 11,
  fontWeight: FontWeight.w700,
  color: Colors.white,
);
