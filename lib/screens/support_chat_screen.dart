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
import '../utils/formatters.dart';
import '../widgets/live_read.dart';
import '../widgets/load_states.dart';
import 'support_chat/chat_attachments.dart';
import 'support_chat/chat_bubble.dart';
import 'support_chat/chat_composer.dart';
import 'support_chat/chat_frame.dart';
import 'support_chat/chat_styles.dart';
import 'support_chat/message_actions.dart';
import 'support_chat/support_outbox.dart';
import 'support_chat/typing_bubble.dart';

/// The member's chat with HCS support, straight from the menu, laid out like
/// WhatsApp: one thread split by day, newest at the bottom by the box to
/// write in. The member's messages carry ticks (sent, delivered, seen by
/// support); any message can be answered, by swiping it or from a long
/// press, and reacted to with an emoji. Support's answers arrive as they are
/// sent, and while someone there is writing, the header and a bubble of dots
/// say so. A photo or a video of up to 5 MB can be sent too, from the
/// phone's library or a photo from its camera, with a few words under it.
class SupportChatScreen extends StatefulWidget {
  const SupportChatScreen({
    super.key,
    required this.repository,
    this.picker = pickFromPhone,
  });

  final StableRepository repository;

  /// Asks the phone for a photo or video; tests give their own.
  final MediaPicker picker;

  @override
  State<SupportChatScreen> createState() => _SupportChatScreenState();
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
  late final SupportOutbox _outbox;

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
    _outbox = SupportOutbox(
      repository: widget.repository,
      onDelivered: (chat) {
        if (mounted) showLive(chat);
      },
    )..addListener(_rebuild);
    _typing = widget.repository.updates.listen(_onUpdate);
  }

  void _rebuild() {
    if (mounted) setState(() {});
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
    _outbox.dispose();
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
    final message = OutgoingMessage(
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
    setState(() => _replyTo = null);
    _outbox.send(message);
  }

  /// Picks a photo or video, checks the API will take it, and with a few
  /// words under it (what was in the box, to begin with) sends it.
  Future<void> _attach() async {
    final l = context.l10n;
    final messenger = ScaffoldMessenger.of(context);
    final source = await showAttachmentSources(context);
    if (source == null || !mounted) return;
    final SupportFile file;
    try {
      final picked = await widget.picker(source);
      if (picked == null || !mounted) return;
      final kind = kindOfPicked(picked);
      if (kind == null) {
        messenger.showSnackBar(chatSnack(l.supportFileNotMedia));
        return;
      }
      final size = await picked.length();
      if (size > maxSupportFileBytes) {
        messenger.showSnackBar(chatSnack(l.supportFileTooBig(megabytes(size))));
        return;
      }
      file = SupportFile(
        bytes: await picked.readAsBytes(),
        name: pickedName(picked, kind),
        kind: kind,
      );
    } catch (_) {
      // The picker refused (no permission), or the file would not read.
      messenger.showSnackBar(chatSnack(l.supportFileUnreadable));
      return;
    }
    if (!mounted) return;
    final caption = await showAttachmentPreview(
      context,
      file,
      caption: _draft.text.trim(),
    );
    if (caption == null || !mounted) return;
    HapticFeedback.selectionClick();
    final message = OutgoingMessage(
      text: caption,
      file: file,
      replyTo: switch (_replyTo) {
        final replyTo? => SupportQuote.of(replyTo),
        null => null,
      },
      queuedAt: DateTime.now(),
      known: liveValue?.messages.length ?? 0,
    );
    _draft.clear();
    _lastPing = null;
    setState(() => _replyTo = null);
    _outbox.send(message);
  }

  /// A message that could not be sent: send it again, or drop it.
  Future<void> _resolveFailed(OutgoingMessage message) async {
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
              child: Text(l.supportSendFailed, style: chatBodyStyle),
            ),
            ListTile(
              leading: Icon(Icons.refresh, color: AppColors.primary),
              title: Text(l.supportRetry, style: chatInputStyle),
              onTap: () => Navigator.of(context).pop(true),
            ),
            ListTile(
              leading: Icon(Icons.delete_outline, color: AppColors.error),
              title: Text(l.supportDelete, style: chatInputStyle),
              onTap: () => Navigator.of(context).pop(false),
            ),
          ],
        ),
      ),
    );
    if (!mounted || retry == null) return;
    if (retry) {
      _outbox.retry(message);
    } else {
      _outbox.drop(message);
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
      messenger.showSnackBar(chatSnack(failed));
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
              .showSnackBar(chatSnack(context.l10n.supportCopied));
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
    // A photo or video sent alone is named for what it is.
    text: quote.text.isNotEmpty
        ? quote.text
        : switch (quote.attachment) {
            AttachmentKind.image => context.l10n.supportPhoto,
            AttachmentKind.video => context.l10n.supportVideo,
            null => quote.text,
          },
    icon: switch (quote.attachment) {
      AttachmentKind.image => Icons.photo_outlined,
      AttachmentKind.video => Icons.videocam_outlined,
      null => null,
    },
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
      items.add(ChatDayChip(label: _dayLabel(context, date)));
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
          media: switch (message.attachments.firstOrNull) {
            final attachment? => ChatMedia(attachment: attachment),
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

    for (final message in _outbox.messages) {
      // Already in the chat, read again before the API answered this
      // request.
      final arrived = chat.messages
          .skip(message.known)
          .any(
            (m) =>
                !m.fromSupport &&
                m.text == message.text &&
                m.attachments.isNotEmpty == (message.file != null),
          );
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
          media: switch (message.file) {
            final file? => ChatMedia(pending: file),
            null => null,
          },
          onTap: message.failed ? () => _resolveFailed(message) : null,
        ),
      );
    }

    if (_supportTyping) items.add(const TypingBubble());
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
        child: ChatPage(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              ChatHeader(typing: _supportTyping),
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
                            ? const ChatEmpty()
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
              ChatComposer(
                controller: _draft,
                focusNode: _box,
                replyTo: switch (_replyTo) {
                  final replyTo? => _quote(SupportQuote.of(replyTo)),
                  null => null,
                },
                onCancelReply: () => setState(() => _replyTo = null),
                onChanged: _onDraftChanged,
                onSend: _send,
                onAttach: _attach,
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
