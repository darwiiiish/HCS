import 'package:flutter/material.dart';

import '../../l10n/labels.dart';
import '../../theme/app_colors.dart';
import 'chat_bubble.dart';
import 'chat_styles.dart';

/// The box to write in, with the message being answered above it.
class ChatComposer extends StatelessWidget {
  const ChatComposer({
    super.key,
    required this.controller,
    required this.focusNode,
    required this.replyTo,
    required this.onCancelReply,
    required this.onChanged,
    required this.onSend,
    this.onAttach,
  });

  final TextEditingController controller;
  final FocusNode focusNode;
  final ChatQuote? replyTo;
  final VoidCallback onCancelReply;
  final ValueChanged<String> onChanged;
  final VoidCallback onSend;

  /// Sends a photo or a video; no button without it.
  final VoidCallback? onAttach;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    return Padding(
      padding: const EdgeInsets.fromLTRB(12, 6, 12, 10),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.end,
        children: [
          if (onAttach case final onAttach?)
            Padding(
              padding: const EdgeInsetsDirectional.only(end: 4),
              child: IconButton(
                tooltip: l.supportAttach,
                onPressed: onAttach,
                color: AppColors.onSurfaceVariant,
                constraints: const BoxConstraints(minWidth: 44, minHeight: 48),
                icon: const Icon(Icons.add_photo_alternate_outlined),
              ),
            ),
          Expanded(
            child: DecoratedBox(
              decoration: BoxDecoration(
                color: AppColors.surfaceContainerLow,
                borderRadius: BorderRadius.circular(24),
                border: Border.all(color: AppColors.surfaceContainerHigh),
              ),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  AnimatedSize(
                    duration: const Duration(milliseconds: 160),
                    alignment: Alignment.bottomCenter,
                    child: replyTo == null
                        ? const SizedBox(width: double.infinity)
                        : Padding(
                            padding: const EdgeInsets.fromLTRB(6, 6, 6, 0),
                            child: Stack(
                              children: [
                                QuoteCard(quote: replyTo!),
                                PositionedDirectional(
                                  top: 0,
                                  end: 0,
                                  child: IconButton(
                                    tooltip: l.supportCancelReply,
                                    onPressed: onCancelReply,
                                    visualDensity: VisualDensity.compact,
                                    iconSize: 18,
                                    color: AppColors.onSurfaceVariant,
                                    icon: const Icon(Icons.close),
                                  ),
                                ),
                              ],
                            ),
                          ),
                  ),
                  TextField(
                    controller: controller,
                    focusNode: focusNode,
                    onChanged: onChanged,
                    minLines: 1,
                    maxLines: 5,
                    maxLength: 10000,
                    textCapitalization: TextCapitalization.sentences,
                    decoration: InputDecoration(
                      hintText: l.supportHint,
                      hintStyle: TextStyle(color: AppColors.outline),
                      counterText: '',
                      border: InputBorder.none,
                      contentPadding: const EdgeInsets.symmetric(
                        horizontal: 18,
                        vertical: 12,
                      ),
                    ),
                    style: chatInputStyle,
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(width: 8),
          IconButton.filled(
            tooltip: l.supportSend,
            onPressed: onSend,
            style: IconButton.styleFrom(
              backgroundColor: AppColors.primary,
              foregroundColor: AppColors.onPrimary,
              minimumSize: const Size(48, 48),
            ),
            icon: const Icon(Icons.send_rounded, size: 20),
          ),
        ],
      ),
    );
  }
}
