import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../l10n/labels.dart';
import '../../models/support_chat.dart';
import '../../theme/app_colors.dart';
import '../../theme/app_fonts.dart';

/// What the member picked after a long press on a message.
sealed class MessageAction {
  const MessageAction();
}

class ReplyAction extends MessageAction {
  const ReplyAction();
}

class CopyAction extends MessageAction {
  const CopyAction();
}

class ReactAction extends MessageAction {
  const ReactAction(this.emoji);

  final String emoji;
}

/// Over a dimmed chat, next to the message at [anchor] (on the screen):
/// a row of emoji to react with, [current] lit, and below it what else can
/// be done with the message. Null if the member taps away.
Future<MessageAction?> showMessageActions(
  BuildContext context, {
  required Rect anchor,
  required String? current,
}) {
  HapticFeedback.mediumImpact();
  return Navigator.of(context).push(
    PageRouteBuilder<MessageAction>(
      opaque: false,
      barrierDismissible: true,
      barrierLabel: MaterialLocalizations.of(context).modalBarrierDismissLabel,
      barrierColor: AppColors.scrim.withValues(alpha: 0.45),
      transitionDuration: const Duration(milliseconds: 160),
      reverseTransitionDuration: const Duration(milliseconds: 120),
      pageBuilder: (context, animation, _) => FadeTransition(
        opacity: animation,
        child: ScaleTransition(
          scale: Tween(begin: 0.92, end: 1.0).animate(
            CurvedAnimation(parent: animation, curve: Curves.easeOutBack),
          ),
          alignment: Alignment(
            anchor.center.dx / MediaQuery.sizeOf(context).width * 2 - 1,
            anchor.center.dy / MediaQuery.sizeOf(context).height * 2 - 1,
          ),
          child: _MessageActions(anchor: anchor, current: current),
        ),
      ),
    ),
  );
}

class _MessageActions extends StatelessWidget {
  const _MessageActions({required this.anchor, required this.current});

  final Rect anchor;
  final String? current;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final navigator = Navigator.of(context);
    final onRight = anchor.center.dx > MediaQuery.sizeOf(context).width / 2;
    return CustomSingleChildLayout(
      delegate: _NextTo(anchor: anchor, padding: MediaQuery.paddingOf(context)),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: onRight
            ? CrossAxisAlignment.end
            : CrossAxisAlignment.start,
        children: [
          Material(
            color: AppColors.surfaceContainerHigh,
            elevation: 3,
            shape: const StadiumBorder(),
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 4),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  for (final emoji in supportReactions)
                    Semantics(
                      button: true,
                      selected: emoji == current,
                      label: l.supportReactWith(emoji),
                      child: InkResponse(
                        onTap: () => navigator.pop(ReactAction(emoji)),
                        radius: 24,
                        child: Container(
                          width: 42,
                          height: 42,
                          alignment: Alignment.center,
                          decoration: emoji == current
                              ? BoxDecoration(
                                  shape: BoxShape.circle,
                                  color: AppColors.onSurface.withValues(
                                    alpha: 0.14,
                                  ),
                                )
                              : null,
                          child: ExcludeSemantics(
                            child: Text(
                              emoji,
                              style: const TextStyle(fontSize: 25),
                            ),
                          ),
                        ),
                      ),
                    ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 8),
          Material(
            color: AppColors.surfaceContainerHigh,
            elevation: 3,
            borderRadius: BorderRadius.circular(14),
            clipBehavior: Clip.antiAlias,
            child: SizedBox(
              width: 200,
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  _Item(
                    icon: Icons.reply,
                    label: l.supportReply,
                    onTap: () => navigator.pop(const ReplyAction()),
                  ),
                  Divider(
                    height: 1,
                    color: AppColors.outline.withValues(alpha: 0.25),
                  ),
                  _Item(
                    icon: Icons.copy_rounded,
                    label: l.supportCopy,
                    onTap: () => navigator.pop(const CopyAction()),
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

class _Item extends StatelessWidget {
  const _Item({required this.icon, required this.label, required this.onTap});

  final IconData icon;
  final String label;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 13),
        child: Row(
          children: [
            Expanded(
              child: Text(
                label,
                style: TextStyle(
                  fontFamily: AppFonts.sans,
                  fontSize: 15,
                  color: AppColors.onSurface,
                ),
              ),
            ),
            Icon(icon, size: 20, color: AppColors.onSurfaceVariant),
          ],
        ),
      ),
    );
  }
}

/// Puts the menu above the message when there is room, below it when not,
/// lined up with whichever side of the screen the message is on.
class _NextTo extends SingleChildLayoutDelegate {
  const _NextTo({required this.anchor, required this.padding});

  final Rect anchor;
  final EdgeInsets padding;

  static const _margin = 12.0;

  @override
  BoxConstraints getConstraintsForChild(BoxConstraints constraints) =>
      constraints.loosen().deflate(const EdgeInsets.all(_margin));

  @override
  Offset getPositionForChild(Size size, Size child) {
    final onRight = anchor.center.dx > size.width / 2;
    final x = (onRight ? anchor.right - child.width : anchor.left).clamp(
      _margin,
      size.width - child.width - _margin,
    );
    final top = padding.top + _margin;
    final bottom = size.height - padding.bottom - _margin - child.height;
    final above = anchor.top - 8 - child.height;
    final y = above >= top ? above : anchor.bottom + 8;
    return Offset(x, y.clamp(top, bottom < top ? top : bottom));
  }

  @override
  bool shouldRelayout(_NextTo old) =>
      old.anchor != anchor || old.padding != padding;
}
