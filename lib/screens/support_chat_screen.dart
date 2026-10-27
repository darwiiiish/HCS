import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart' show ScrollCacheExtent;
import 'package:flutter/services.dart';

import '../data/stable_repository.dart';
import '../data/stable_update.dart';
import '../l10n/labels.dart';
import '../models/support_chat.dart';
import '../services/support_inbox.dart';
import '../theme/app_colors.dart';
import '../theme/app_fonts.dart';
import '../theme/type_face.dart';
import '../utils/formatters.dart';
import '../widgets/live_read.dart';
import '../widgets/load_states.dart';
import 'support_chat/chat_bubble.dart';
import 'support_chat/message_actions.dart';

/// The member's chat with HCS support, straight from the menu, laid out like
/// WhatsApp: one thread split by day, newest at the bottom by the box to
/// write in. The member's messages carry ticks (sent, delivered, seen by
/// support); any message can be answered, by swiping it or from a long
/// press, and reacted to with an emoji. Support's answers arrive as they are
/// sent, and while someone there is writing, the header and a bubble of dots
/// say so.
class SupportChatScreen extends StatefulWidget {
  const SupportChatScreen({super.key, required this.repository});

  final StableRepository repository;

  @override
  State<SupportChatScreen> createState() => _SupportChatScreenState();
}

/// A message the member sent that the API has not taken yet.
class _Outgoing {
  _Outgoing({
    required this.text,
    required this.replyTo,
    required this.queuedAt,
    required this.known,
  });

  final String text;
  final SupportQuote? replyTo;
  final DateTime queuedAt;

  /// How many messages the chat had when it was sent: one like it after
  /// those is this one, arrived by another way.
  final int known;

  /// It could not be sent; the member can try again or drop it.
  bool failed = false;
}

class _SupportChatScreenState extends State<SupportChatScreen>
    with LiveRead<SupportChatScreen, SupportChat> {
  /// How long support shows as typing after its last sign of it; the admin
  /// website repeats it every 3 seconds while they write.
  static const _typingShows = Duration(seconds: 6);

  /// How often support is told the member is still writing.
  static const _typingPing = Duration(seconds: 3);

  final _draft = TextEditingController();
  final _box = FocusNode();
  late final StreamSubscription<StableUpdate> _typing;
  Timer? _typingEnds;
  bool _supportTyping = false;
  DateTime? _lastPing;

  /// What the member sent and the API has not taken yet, in order. They go
  /// one at a time, so they arrive in the order they were written.
  final _outbox = <_Outgoing>[];
  Future<void> _sending = Future.value();

  /// The message the member is answering, shown above the box.
  SupportMessage? _replyTo;

  /// Reactions the member just picked, shown before the API confirms them.
  final _reacting = <String, String?>{};

  /// For finding a quoted message on screen.
  final _keys = <String, GlobalKey>{};
  String? _lit;
  Timer? _litEnds;

  @override
  Future<SupportChat> fetch() => widget.repository.supportChat();

  @override
  Stream<StableUpdate> get updates => widget.repository.updates;

  @override
  bool isStale(StableUpdate update) => update.touchesMessages;

  /// Told while this is open, so the counters and notifications hold off.
  SupportInbox? _inbox;

  @override
  void initState() {
    super.initState();
    _typing = widget.repository.updates.listen(_onUpdate);
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_inbox != null) return;
    _inbox = SupportInboxScope.read(context)?..chatOpened();
  }

  @override
  void dispose() {
    _inbox?.chatClosed();
    _typing.cancel();
    _typingEnds?.cancel();
    _litEnds?.cancel();
    _draft.dispose();
    _box.dispose();
    super.dispose();
  }

  void _onUpdate(StableUpdate update) {
    switch (update) {
      case SupportTyping():
        _typingEnds?.cancel();
        _typingEnds = Timer(_typingShows, () {
          if (mounted) setState(() => _supportTyping = false);
        });
        setState(() => _supportTyping = true);
      case MessagesChanged():
        // The answer they were writing has arrived.
        _typingEnds?.cancel();
        setState(() => _supportTyping = false);
      default:
    }
  }

  void _onDraftChanged(String text) {
    final now = DateTime.now();
    if (text.trim().isEmpty) return;
    if (_lastPing case final last? when now.difference(last) < _typingPing) {
      return;
    }
    _lastPing = now;
    unawaited(widget.repository.typingToSupport());
  }

  void _send() {
    final text = _draft.text.trim();
    if (text.isEmpty) return;
    HapticFeedback.selectionClick();
    final message = _Outgoing(
      text: text,
      replyTo: switch (_replyTo) {
        final replyTo? => SupportQuote.of(replyTo),
        null => null,
      },
      queuedAt: DateTime.now(),
      known: liveValue?.messages.length ?? 0,
    );
    _draft.clear();
    _lastPing = null;
    setState(() {
      _outbox.add(message);
      _replyTo = null;
    });
    _queue(message);
  }

  void _queue(_Outgoing message) {
    _sending = _sending.then((_) => _deliver(message));
  }

  Future<void> _deliver(_Outgoing message) async {
    try {
      final chat = await widget.repository.writeToSupport(
        message.text,
        replyToId: message.replyTo?.id,
      );
      if (!mounted) return;
      showLive(chat);
      setState(() => _outbox.remove(message));
    } catch (_) {
      if (mounted) setState(() => message.failed = true);
    }
  }

  /// A message that could not be sent: send it again, or drop it.
  Future<void> _resolveFailed(_Outgoing message) async {
    final l = context.l10n;
    final retry = await showModalBottomSheet<bool>(
      context: context,
      backgroundColor: AppColors.surfaceContainerLow,
      barrierColor: AppColors.scrim,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (context) => SafeArea(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(20, 18, 20, 8),
              child: Text(l.supportSendFailed, style: _body),
            ),
            ListTile(
              leading: Icon(Icons.refresh, color: AppColors.primary),
              title: Text(l.supportRetry, style: _input),
              onTap: () => Navigator.of(context).pop(true),
            ),
            ListTile(
              leading: Icon(Icons.delete_outline, color: AppColors.error),
              title: Text(l.supportDelete, style: _input),
              onTap: () => Navigator.of(context).pop(false),
            ),
          ],
        ),
      ),
    );
    if (!mounted || retry == null) return;
    if (retry) {
      setState(() => message.failed = false);
      _queue(message);
    } else {
      setState(() => _outbox.remove(message));
    }
  }

  void _answer(SupportMessage message) {
    HapticFeedback.selectionClick();
    setState(() => _replyTo = message);
    _box.requestFocus();
  }

  /// The member's emoji on [message], as shown: one just picked, or the
  /// one the API has.
  String? _reactionOf(SupportMessage message) =>
      _reacting.containsKey(message.id)
      ? _reacting[message.id]
      : message.memberReaction;

  /// Puts [emoji] on [message], or takes it off if it is already there.
  Future<void> _react(SupportMessage message, String emoji) async {
    final next = _reactionOf(message) == emoji ? null : emoji;
    final messenger = ScaffoldMessenger.of(context);
    final failed = context.l10n.supportReactFailed;
    setState(() => _reacting[message.id] = next);
    try {
      final chat = await widget.repository.reactInSupport(message.id, next);
      if (mounted) showLive(chat);
    } catch (_) {
      messenger.showSnackBar(_snack(failed));
    } finally {
      if (mounted) setState(() => _reacting.remove(message.id));
    }
  }

  Future<void> _openActions(SupportMessage message, Rect bubble) async {
    final action = await showMessageActions(
      context,
      anchor: bubble,
      current: _reactionOf(message),
    );
    if (!mounted) return;
    switch (action) {
      case ReplyAction():
        _answer(message);
      case CopyAction():
        await Clipboard.setData(ClipboardData(text: message.text));
        if (mounted) {
          ScaffoldMessenger.of(context)
              .showSnackBar(_snack(context.l10n.supportCopied));
        }
      case ReactAction(:final emoji):
        await _react(message, emoji);
      case null:
    }
  }

  /// Brings the message [id] into view, if it is on screen or near it, and
  /// lights it for a moment.
  void _showMessage(String id) {
    final target = _keys[id]?.currentContext;
    if (target == null) return;
    Scrollable.ensureVisible(
      target,
      alignment: 0.5,
      duration: const Duration(milliseconds: 300),
      curve: Curves.easeOut,
    );
    _litEnds?.cancel();
    setState(() => _lit = id);
    _litEnds = Timer(const Duration(milliseconds: 1400), () {
      if (mounted) setState(() => _lit = null);
    });
  }

  ChatQuote _quote(SupportQuote quote) => ChatQuote(
    name: quote.fromSupport
        ? context.l10n.supportTitle
        : context.l10n.supportYou,
    text: quote.text,
  );

  /// The thread, oldest first: a chip for each day, the messages, what is
  /// still on its way, and support's dots while they write.
  List<Widget> _items(SupportChat chat) {
    final l = context.l10n;
    final items = <Widget>[];
    DateTime? day;
    bool? lastFromSupport;

    void dayOf(DateTime at) {
      final date = DateUtils.dateOnly(at);
      if (date == day) return;
      day = date;
      lastFromSupport = null;
      items.add(_DayChip(label: _dayLabel(context, date)));
    }

    for (final message in chat.messages) {
      dayOf(message.createdAt);
      final first = lastFromSupport != message.fromSupport;
      lastFromSupport = message.fromSupport;
      final reaction = _reactionOf(message);
      items.add(
        ChatBubble(
          key: _keys.putIfAbsent(message.id, GlobalKey.new),
          text: message.text,
          mine: !message.fromSupport,
          time: clockLabel(message.createdAt),
          tick: message.fromSupport ? null : BubbleTick.of(message.status),
          name: message.fromSupport && first ? l.supportTitle : null,
          firstOfRun: first,
          quote: switch (message.replyTo) {
            final quote? => _quote(quote),
            null => null,
          },
          reactions: [?reaction, ?message.supportReaction],
          highlighted: _lit == message.id,
          onLongPress: (bubble) => _openActions(message, bubble),
          onReply: () => _answer(message),
          onQuoteTap: switch (message.replyTo) {
            final quote? => () => _showMessage(quote.id),
            null => null,
          },
          onReactionsTap: reaction == null
              ? null
              : () => _react(message, reaction),
        ),
      );
    }

    for (final message in _outbox) {
      // Already in the chat, read again before the API answered this
      // request.
      final arrived = chat.messages
          .skip(message.known)
          .any((m) => !m.fromSupport && m.text == message.text);
      if (arrived) continue;
      dayOf(message.queuedAt);
      final first = lastFromSupport != false;
      lastFromSupport = false;
      items.add(
        ChatBubble(
          text: message.text,
          mine: true,
          time: clockLabel(message.queuedAt),
          tick: message.failed ? BubbleTick.failed : BubbleTick.sending,
          firstOfRun: first,
          quote: switch (message.replyTo) {
            final quote? => _quote(quote),
            null => null,
          },
          onTap: message.failed ? () => _resolveFailed(message) : null,
        ),
      );
    }

    if (_supportTyping) items.add(const _TypingBubble());
    return items;
  }

  @override
  Widget build(BuildContext context) {
    final chat = liveValue;
    final error = liveError;
    final items = chat == null ? const <Widget>[] : _items(chat);
    return Scaffold(
      backgroundColor: AppColors.surface,
      body: SafeArea(
        child: _Page(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              _Header(typing: _supportTyping),
              Divider(
                height: 1,
                color: AppColors.surfaceContainerHigh.withValues(alpha: 0.8),
              ),
              if (liveRefreshError case final refreshError?)
                RefreshFailedBanner(error: refreshError, onRetry: reread),
              Expanded(
                child: chat != null
                    ? LiveRefresh(
                        onRefresh: reread,
                        child: items.isEmpty
                            ? const _Empty()
                            : ListView(
                                physics: LiveRefresh.physics,
                                // Newest at the bottom, by the box to answer
                                // it.
                                reverse: true,
                                // Keeps more of the thread built, so a
                                // tapped quote can find its message.
                                scrollCacheExtent:
                                    const ScrollCacheExtent.pixels(2000),
                                padding: const EdgeInsets.fromLTRB(
                                  12,
                                  6,
                                  12,
                                  10,
                                ),
                                children: items.reversed.toList(),
                              ),
                      )
                    : error != null
                    ? LoadFailureView(error: error, onRetry: reread)
                    : const LoadingView(),
              ),
              _Composer(
                controller: _draft,
                focusNode: _box,
                replyTo: switch (_replyTo) {
                  final replyTo? => _quote(SupportQuote.of(replyTo)),
                  null => null,
                },
                onCancelReply: () => setState(() => _replyTo = null),
                onChanged: _onDraftChanged,
                onSend: _send,
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// "Today", "Yesterday", otherwise "Tue 14 Oct".
String _dayLabel(BuildContext context, DateTime day) {
  final l = context.l10n;
  final today = DateUtils.dateOnly(DateTime.now());
  if (day == today) return l.today;
  if (day == today.subtract(const Duration(days: 1))) return l.supportYesterday;
  final locale = context.localeTag;
  return '${shortWeekday(day, locale)} ${dayShortMonth(day, locale)}';
}

/// Keeps the chat to a readable width on a tablet.
class _Page extends StatelessWidget {
  const _Page({required this.child});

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
class _Header extends StatelessWidget {
  const _Header({required this.typing});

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
                            style: _caption.copyWith(color: AppColors.primary),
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
class _Empty extends StatelessWidget {
  const _Empty();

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
          style: _body,
        ),
      ],
    );
  }
}

/// The day the messages below it were sent, centred in the thread.
class _DayChip extends StatelessWidget {
  const _DayChip({required this.label});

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

/// Support's three dots, rising in turn while they write.
class _TypingBubble extends StatefulWidget {
  const _TypingBubble();

  @override
  State<_TypingBubble> createState() => _TypingBubbleState();
}

class _TypingBubbleState extends State<_TypingBubble>
    with SingleTickerProviderStateMixin {
  late final _beat = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 1200),
  )..repeat();

  @override
  void dispose() {
    _beat.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Semantics(
      label: context.l10n.supportTypingLabel,
      liveRegion: true,
      child: Align(
        alignment: AlignmentDirectional.centerStart,
        child: Padding(
          padding: const EdgeInsets.only(top: 8),
          child: DecoratedBox(
            decoration: BoxDecoration(
              color: AppColors.surfaceContainerLow,
              borderRadius: BorderRadius.circular(12),
            ),
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
              child: SizedBox(
                height: 16,
                child: AnimatedBuilder(
                  animation: _beat,
                  builder: (context, _) => Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [for (var i = 0; i < 3; i++) _dot(i)],
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }

  Widget _dot(int i) {
    // Each dot lifts for a third of the beat, one after the other.
    final t = (_beat.value - i / 3) % 1;
    final lift = t < 1 / 3 ? 1 - (t * 6 - 1).abs() : 0.0;
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 2.5),
      child: Transform.translate(
        offset: Offset(0, -4 * lift),
        child: Container(
          width: 7,
          height: 7,
          decoration: BoxDecoration(
            shape: BoxShape.circle,
            color: AppColors.outline.withValues(alpha: 0.5 + 0.5 * lift),
          ),
        ),
      ),
    );
  }
}

/// The box to write in, with the message being answered above it.
class _Composer extends StatelessWidget {
  const _Composer({
    required this.controller,
    required this.focusNode,
    required this.replyTo,
    required this.onCancelReply,
    required this.onChanged,
    required this.onSend,
  });

  final TextEditingController controller;
  final FocusNode focusNode;
  final ChatQuote? replyTo;
  final VoidCallback onCancelReply;
  final ValueChanged<String> onChanged;
  final VoidCallback onSend;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    return Padding(
      padding: const EdgeInsets.fromLTRB(12, 6, 12, 10),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.end,
        children: [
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
                    style: _input,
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

SnackBar _snack(String text) => SnackBar(
  backgroundColor: AppColors.surfaceContainerHigh,
  content: Text(text, style: TextStyle(color: AppColors.onSurface)),
);

TextStyle get _body => TextStyle(
  fontFamily: AppFonts.sans,
  fontSize: 14,
  height: 20 / 14,
  color: AppColors.onSurfaceVariant,
);

TextStyle get _input => TextStyle(
  fontFamily: AppFonts.sans,
  fontSize: 15,
  color: AppColors.onSurface,
);

TextStyle get _caption => TextStyle(
  fontFamily: AppFonts.mono,
  fontSize: kMinFontSize,
  height: 1.3,
  letterSpacing: tracking(0.6),
  color: AppColors.outline,
);
