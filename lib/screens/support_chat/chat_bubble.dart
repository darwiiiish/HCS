import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:intl/intl.dart' show Bidi;

import '../../l10n/labels.dart';
import '../../models/support_chat.dart';
import '../../theme/app_colors.dart';
import '../../theme/app_fonts.dart';

/// WhatsApp's blue, for ticks on a message someone at support has read.
const seenBlue = Color(0xFF53BDEB);

/// Where one of the member's messages stands, ticked as WhatsApp does.
enum BubbleTick {
  /// Still on its way to HCS: a clock.
  sending,

  /// On HCS's server: one tick.
  sent,

  /// Loaded by support's Inbox: two ticks.
  delivered,

  /// Read by someone at support: two blue ticks.
  seen,

  /// Could not be sent: a red mark; tapping the bubble tries again.
  failed;

  static BubbleTick of(ReceiptStatus? status) => switch (status) {
    ReceiptStatus.seen => seen,
    ReceiptStatus.delivered => delivered,
    ReceiptStatus.sent || null => sent,
  };
}

/// The message a bubble answers, shown at the top of it.
class ChatQuote {
  const ChatQuote({required this.name, required this.text, this.icon});

  final String name;
  final String text;

  /// Before [text], for a quote of a photo or a video.
  final IconData? icon;
}

/// One message in the support chat, laid out like WhatsApp: the member's on
/// the end side, support's on the start side under the name "HCS Support",
/// the time (and, on the member's own, the ticks) tucked into the bubble's
/// bottom corner, and any reactions on a pill hanging off its edge.
///
/// Swiping it towards the middle answers it ([onReply]); a long press opens
/// the reactions and actions ([onLongPress], given where the bubble is).
class ChatBubble extends StatelessWidget {
  const ChatBubble({
    super.key,
    required this.text,
    required this.mine,
    required this.time,
    this.tick,
    this.name,
    this.firstOfRun = true,
    this.quote,
    this.media,
    this.reactions = const [],
    this.highlighted = false,
    this.onTap,
    this.onLongPress,
    this.onReply,
    this.onQuoteTap,
    this.onReactionsTap,
  });

  final String text;

  /// Written by the member, rather than by support.
  final bool mine;

  /// When it was sent, as a clock time: the day is on the chip above.
  final String time;

  /// The member's own messages only.
  final BubbleTick? tick;

  /// Shown above the bubble: the sender, on the first of a run of theirs.
  final String? name;

  /// The first of several bubbles in a row from the same side, which has
  /// the pointed corner and a little more room above it.
  final bool firstOfRun;

  final ChatQuote? quote;

  /// A photo or video sent with it, above [text] (`ChatMedia`).
  final Widget? media;

  /// The emoji on it: the member's and support's.
  final List<String> reactions;

  /// Briefly lit, after the member tapped a quote of it.
  final bool highlighted;

  final VoidCallback? onTap;
  final ValueChanged<Rect>? onLongPress;
  final VoidCallback? onReply;
  final VoidCallback? onQuoteTap;
  final VoidCallback? onReactionsTap;

  @override
  Widget build(BuildContext context) {
    final maxWidth = math.min(MediaQuery.sizeOf(context).width * 0.78, 420.0);
    final meta = _Meta(time: time, tick: tick);
    final body = Padding(
      padding: const EdgeInsets.fromLTRB(9, 6, 8, 5),
      child: IntrinsicWidth(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          mainAxisSize: MainAxisSize.min,
          children: [
            if (quote case final quote?)
              Padding(
                padding: const EdgeInsets.only(bottom: 5),
                child: QuoteCard(quote: quote, onTap: onQuoteTap),
              ),
            if (media case final media?)
              Padding(padding: const EdgeInsets.only(bottom: 4), child: media),
            _TextWithMeta(
              text: text,
              meta: meta,
              metaWidth: meta.widthIn(context),
              // The bubble's padding is outside this.
              maxWidth: maxWidth - 17,
            ),
          ],
        ),
      ),
    );

    final bubble = Builder(
      builder: (bubbleContext) => GestureDetector(
        onTap: onTap,
        onLongPress: onLongPress == null
            ? null
            : () {
                final box = bubbleContext.findRenderObject()! as RenderBox;
                onLongPress!(box.localToGlobal(Offset.zero) & box.size);
              },
        child: ConstrainedBox(
          constraints: BoxConstraints(maxWidth: maxWidth),
          child: DecoratedBox(
            decoration: BoxDecoration(
              color: mine
                  ? Color.alphaBlend(
                      AppColors.primary.withValues(alpha: 0.2),
                      AppColors.surfaceContainerLow,
                    )
                  : AppColors.surfaceContainerLow,
              borderRadius: _corners,
              boxShadow: [
                BoxShadow(
                  color: AppColors.shadow(0.18),
                  blurRadius: 2,
                  offset: const Offset(0, 1),
                ),
              ],
            ),
            child: body,
          ),
        ),
      ),
    );

    return AnimatedContainer(
      duration: const Duration(milliseconds: 300),
      color: highlighted
          ? AppColors.primary.withValues(alpha: 0.16)
          : Colors.transparent,
      padding: EdgeInsets.only(top: firstOfRun ? 8 : 2),
      child: SwipeToReply(
        onReply: onReply,
        child: Align(
          alignment: mine
              ? AlignmentDirectional.centerEnd
              : AlignmentDirectional.centerStart,
          child: Column(
            crossAxisAlignment: mine
                ? CrossAxisAlignment.end
                : CrossAxisAlignment.start,
            mainAxisSize: MainAxisSize.min,
            children: [
              if (name case final name?)
                Padding(
                  padding: const EdgeInsetsDirectional.only(
                    start: 10,
                    end: 10,
                    bottom: 3,
                  ),
                  child: Text(
                    name,
                    style: TextStyle(
                      fontFamily: AppFonts.sans,
                      fontSize: 12.5,
                      fontWeight: FontWeight.w700,
                      color: AppColors.primary,
                    ),
                  ),
                ),
              if (reactions.isEmpty)
                bubble
              else
                Stack(
                  clipBehavior: Clip.none,
                  children: [
                    Padding(
                      padding: const EdgeInsets.only(bottom: 18),
                      child: bubble,
                    ),
                    PositionedDirectional(
                      bottom: 0,
                      start: mine ? null : 10,
                      end: mine ? 10 : null,
                      child: ReactionPill(
                        reactions: reactions,
                        onTap: onReactionsTap,
                      ),
                    ),
                  ],
                ),
            ],
          ),
        ),
      ),
    );
  }

  /// Round, with the corner by the sender pointed on the first of a run, as
  /// WhatsApp's tail.
  BorderRadiusDirectional get _corners {
    const round = Radius.circular(12);
    const pointed = Radius.circular(3);
    return BorderRadiusDirectional.only(
      topStart: !mine && firstOfRun ? pointed : round,
      topEnd: mine && firstOfRun ? pointed : round,
      bottomStart: round,
      bottomEnd: round,
    );
  }
}

/// Which way [text] reads, from its own letters rather than the app's
/// language, as WhatsApp does: English left to right in the Arabic app too.
TextDirection directionOf(String text) =>
    Bidi.detectRtlDirectionality(text) ? TextDirection.rtl : TextDirection.ltr;

/// The text with the time tucked into the end of its last line, or on a
/// line of its own when the last line is too long for it, as WhatsApp does.
class _TextWithMeta extends StatelessWidget {
  const _TextWithMeta({
    required this.text,
    required this.meta,
    required this.metaWidth,
    required this.maxWidth,
  });

  final String text;
  final Widget meta;
  final double metaWidth;
  final double maxWidth;

  static const _gap = 8.0;
  static const _metaHeight = 15.0;

  @override
  Widget build(BuildContext context) {
    final style = messageStyle;
    final direction = directionOf(text);
    // Laid out here, the same way the Text below will be, to know where the
    // last line ends.
    final painter = TextPainter(
      text: TextSpan(text: text, style: style),
      textDirection: direction,
      textScaler: MediaQuery.textScalerOf(context),
    )..layout(maxWidth: maxWidth);
    final lines = painter.computeLineMetrics();
    final last = lines.isEmpty ? 0.0 : lines.last.width;
    final inline = last + _gap + metaWidth <= maxWidth;
    final width = inline
        ? math.max(painter.width, last + _gap + metaWidth)
        : math.max(painter.width, metaWidth);
    final height = inline ? painter.height : painter.height + _metaHeight;
    painter.dispose();

    // The time follows the text, at the end of its own last line.
    return Directionality(
      textDirection: direction,
      child: SizedBox(
        width: width.ceilToDouble(),
        height: height.ceilToDouble(),
        child: Stack(
          children: [
            Text(text, style: style),
            PositionedDirectional(end: 0, bottom: 0, child: meta),
          ],
        ),
      ),
    );
  }
}

TextStyle get messageStyle => TextStyle(
  fontFamily: AppFonts.sans,
  fontSize: 15,
  height: 20 / 15,
  color: AppColors.onSurface,
);

/// The time a message was sent, and on the member's own its ticks.
class _Meta extends StatelessWidget {
  const _Meta({required this.time, required this.tick});

  final String time;
  final BubbleTick? tick;

  static TextStyle get _style => TextStyle(
    fontFamily: AppFonts.sans,
    fontSize: 11,
    height: 1.2,
    color: AppColors.onSurfaceVariant.withValues(alpha: 0.8),
  );

  /// How much room it takes at the end of the last line.
  double widthIn(BuildContext context) {
    final painter = TextPainter(
      text: TextSpan(text: time, style: _style),
      textDirection: Directionality.of(context),
      textScaler: MediaQuery.textScalerOf(context),
    )..layout();
    final width = painter.width + (tick == null ? 0 : 3 + TickIcon.size);
    painter.dispose();
    return width;
  }

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Text(time, style: _style),
        if (tick case final tick?) ...[
          const SizedBox(width: 3),
          TickIcon(tick: tick),
        ],
      ],
    );
  }
}

class TickIcon extends StatelessWidget {
  const TickIcon({super.key, required this.tick});

  final BubbleTick tick;

  static const size = 16.0;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final grey = AppColors.onSurfaceVariant.withValues(alpha: 0.8);
    final (icon, color, label) = switch (tick) {
      BubbleTick.sending => (Icons.schedule, grey, l.supportStatusSending),
      BubbleTick.sent => (Icons.done, grey, l.supportStatusSent),
      BubbleTick.delivered => (Icons.done_all, grey, l.supportStatusDelivered),
      BubbleTick.seen => (Icons.done_all, seenBlue, l.supportStatusSeen),
      BubbleTick.failed => (
        Icons.error,
        AppColors.error,
        l.supportStatusFailed,
      ),
    };
    return Semantics(
      container: true,
      label: label,
      child: Icon(
        icon,
        size: tick == BubbleTick.sending ? size - 3 : size,
        color: color,
      ),
    );
  }
}

/// The start of the message being answered: who wrote it, and its first
/// lines, behind a coloured bar.
class QuoteCard extends StatelessWidget {
  const QuoteCard({super.key, required this.quote, this.onTap});

  final ChatQuote quote;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: onTap,
      child: ClipRRect(
        borderRadius: BorderRadius.circular(8),
        child: ColoredBox(
          color: AppColors.surface.withValues(alpha: 0.45),
          child: IntrinsicHeight(
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Container(width: 4, color: AppColors.primary),
                Flexible(
                  child: Padding(
                    padding: const EdgeInsets.fromLTRB(8, 5, 10, 6),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Text(
                          quote.name,
                          style: TextStyle(
                            fontFamily: AppFonts.sans,
                            fontSize: 12.5,
                            fontWeight: FontWeight.w700,
                            color: AppColors.primary,
                          ),
                        ),
                        const SizedBox(height: 1),
                        Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            if (quote.icon case final icon?)
                              Padding(
                                padding: const EdgeInsetsDirectional.only(
                                  end: 4,
                                ),
                                child: Icon(
                                  icon,
                                  size: 15,
                                  color: AppColors.onSurfaceVariant,
                                ),
                              ),
                            Flexible(
                              child: Text(
                                quote.text,
                                textDirection: directionOf(quote.text),
                                maxLines: 2,
                                overflow: TextOverflow.ellipsis,
                                style: TextStyle(
                                  fontFamily: AppFonts.sans,
                                  fontSize: 13,
                                  height: 17 / 13,
                                  color: AppColors.onSurfaceVariant,
                                ),
                              ),
                            ),
                          ],
                        ),
                      ],
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// The emoji on a message, on a small pill; the same one from both sides
/// shows once, with a 2.
class ReactionPill extends StatelessWidget {
  const ReactionPill({super.key, required this.reactions, this.onTap});

  final List<String> reactions;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final label = reactions.length == 2 && reactions[0] == reactions[1]
        ? '${reactions[0]} 2'
        : reactions.join(' ');
    return GestureDetector(
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
        decoration: BoxDecoration(
          color: AppColors.surfaceContainerHigh,
          borderRadius: BorderRadius.circular(12),
          border: Border.all(color: AppColors.surface, width: 1.5),
        ),
        child: Text(
          label,
          style: TextStyle(
            fontSize: 14,
            height: 1.2,
            color: AppColors.onSurfaceVariant,
          ),
        ),
      ),
    );
  }
}

/// Lets a message be swiped towards the middle of the chat to answer it,
/// with an arrow showing behind it, as WhatsApp does.
class SwipeToReply extends StatefulWidget {
  const SwipeToReply({super.key, required this.child, this.onReply});

  final Widget child;
  final VoidCallback? onReply;

  @override
  State<SwipeToReply> createState() => _SwipeToReplyState();
}

class _SwipeToReplyState extends State<SwipeToReply>
    with SingleTickerProviderStateMixin {
  /// How far it must go to answer.
  static const _threshold = 56.0;
  static const _furthest = 80.0;

  late final AnimationController _back = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 180),
  )..addListener(() => setState(() => _dx = _from * (1 - _back.value)));

  double _dx = 0;
  double _from = 0;

  @override
  void dispose() {
    _back.dispose();
    super.dispose();
  }

  /// Towards the end side: right in English, left in Arabic and Hebrew.
  double get _sign => Directionality.of(context) == TextDirection.rtl ? -1 : 1;

  void _update(DragUpdateDetails details) {
    final before = _dx;
    setState(() {
      _dx = (_dx + details.primaryDelta! * _sign).clamp(0, _furthest);
    });
    if (before < _threshold && _dx >= _threshold) {
      HapticFeedback.selectionClick();
    }
  }

  void _end(DragEndDetails _) {
    if (_dx >= _threshold) widget.onReply?.call();
    _from = _dx;
    _back.forward(from: 0);
  }

  @override
  Widget build(BuildContext context) {
    if (widget.onReply == null) return widget.child;
    return GestureDetector(
      onHorizontalDragUpdate: _update,
      onHorizontalDragEnd: _end,
      child: Stack(
        children: [
          PositionedDirectional(
            start: 8,
            top: 0,
            bottom: 0,
            child: Center(
              child: Opacity(
                opacity: (_dx / _threshold).clamp(0, 1),
                child: CircleAvatar(
                  radius: 15,
                  backgroundColor: AppColors.surfaceContainerHigh,
                  child: Icon(
                    Icons.reply,
                    size: 18,
                    color: AppColors.onSurfaceVariant,
                  ),
                ),
              ),
            ),
          ),
          Transform.translate(
            offset: Offset(_dx * _sign, 0),
            child: widget.child,
          ),
        ],
      ),
    );
  }
}
