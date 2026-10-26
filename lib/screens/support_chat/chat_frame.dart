import 'package:flutter/material.dart';

import '../../l10n/labels.dart';
import '../../theme/app_colors.dart';
import '../../theme/app_fonts.dart';
import '../../widgets/load_states.dart';
import 'chat_styles.dart';

/// Keeps the chat to a readable width on a tablet.
class ChatPage extends StatelessWidget {
  const ChatPage({super.key, required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) => Center(
    child: ConstrainedBox(
      constraints: const BoxConstraints(maxWidth: 560),
      child: child,
    ),
  );
}

/// Back, then who the member is talking to, and whether they are typing.
class ChatHeader extends StatelessWidget {
  const ChatHeader({super.key, required this.typing});

  final bool typing;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    return Padding(
      padding: const EdgeInsets.fromLTRB(4, 8, 16, 10),
      child: Row(
        children: [
          IconButton(
            tooltip: MaterialLocalizations.of(context).backButtonTooltip,
            onPressed: () => Navigator.of(context).maybePop(),
            icon: const BackButtonIcon(),
            color: AppColors.onSurfaceVariant,
          ),
          const SizedBox(width: 4),
          Container(
            width: 40,
            height: 40,
            decoration: BoxDecoration(
              shape: BoxShape.circle,
              color: AppColors.primary.withValues(alpha: 0.14),
              border: Border.all(
                color: AppColors.primary.withValues(alpha: 0.35),
              ),
            ),
            child: Icon(
              Icons.support_agent_outlined,
              size: 22,
              color: AppColors.primary,
            ),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  l.supportTitle,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    fontFamily: AppFonts.serif,
                    fontSize: 20,
                    height: 1.2,
                    fontWeight: FontWeight.w600,
                    color: AppColors.onSurface,
                  ),
                ),
                // Nothing under the name until support is writing.
                AnimatedSize(
                  duration: const Duration(milliseconds: 200),
                  alignment: Alignment.topLeft,
                  child: typing
                      ? Padding(
                          padding: const EdgeInsets.only(top: 2),
                          child: Text(
                            l.supportTyping,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: chatCaptionStyle.copyWith(
                              color: AppColors.primary,
                            ),
                          ),
                        )
                      : const SizedBox(width: double.infinity),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

/// Before the member has written anything.
class ChatEmpty extends StatelessWidget {
  const ChatEmpty({super.key});

  @override
  Widget build(BuildContext context) {
    return ListView(
      physics: LiveRefresh.physics,
      padding: const EdgeInsets.fromLTRB(32, 48, 32, 32),
      children: [
        Icon(Icons.forum_outlined, size: 40, color: AppColors.outline),
        const SizedBox(height: 16),
        Text(
          context.l10n.supportEmpty,
          textAlign: TextAlign.center,
          style: chatBodyStyle,
        ),
      ],
    );
  }
}

/// The day the messages below it were sent, centred in the thread.
class ChatDayChip extends StatelessWidget {
  const ChatDayChip({super.key, required this.label});

  final String label;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(top: 14, bottom: 6),
      child: Center(
        child: DecoratedBox(
          decoration: BoxDecoration(
            color: AppColors.surfaceContainerLow,
            borderRadius: BorderRadius.circular(8),
          ),
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
            child: Text(
              label,
              style: TextStyle(
                fontFamily: AppFonts.sans,
                fontSize: 12,
                fontWeight: FontWeight.w600,
                color: AppColors.onSurfaceVariant,
              ),
            ),
          ),
        ),
      ),
    );
  }
}
