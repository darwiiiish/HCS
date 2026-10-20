import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../data/stable_repository.dart';
import '../data/stable_update.dart';
import '../l10n/labels.dart';
import '../models/support_chat.dart';
import '../theme/app_colors.dart';
import '../theme/app_fonts.dart';
import '../theme/type_face.dart';
import '../utils/formatters.dart';
import '../widgets/live_read.dart';
import '../widgets/load_states.dart';

/// The member's chat with HCS support, straight from the menu: one thread,
/// newest at the bottom by the box to write in. Support's answers arrive as
/// they are sent, and while someone there is writing, the header and a
/// bubble of dots say so.
class SupportChatScreen extends StatefulWidget {
  const SupportChatScreen({super.key, required this.repository});

  final StableRepository repository;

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
  late final StreamSubscription<StableUpdate> _typing;
  Timer? _typingEnds;
  bool _supportTyping = false;
  DateTime? _lastPing;

  /// What the member sent that the API has not taken yet.
  String? _sending;

  @override
  Future<SupportChat> fetch() => widget.repository.supportChat();

  @override
  Stream<StableUpdate> get updates => widget.repository.updates;

  @override
  bool isStale(StableUpdate update) => update.touchesMessages;

  @override
  void initState() {
    super.initState();
    _typing = widget.repository.updates.listen(_onUpdate);
  }

  @override
  void dispose() {
    _typing.cancel();
    _typingEnds?.cancel();
    _draft.dispose();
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

  Future<void> _send() async {
    final text = _draft.text.trim();
    if (text.isEmpty || _sending != null) return;
    HapticFeedback.selectionClick();
    final messenger = ScaffoldMessenger.of(context);
    final failed = context.l10n.supportSendFailed;
    _draft.clear();
    _lastPing = null;
    setState(() => _sending = text);
    try {
      final chat = await widget.repository.writeToSupport(text);
      if (mounted) showLive(chat);
    } catch (_) {
      if (!mounted) return;
      // Back in the box, to send again.
      if (_draft.text.isEmpty) _draft.text = text;
      messenger.showSnackBar(_snack(failed));
    } finally {
      if (mounted) setState(() => _sending = null);
    }
  }

  @override
  Widget build(BuildContext context) {
    final chat = liveValue;
    final error = liveError;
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
                        child: _Thread(
                          messages: chat.messages,
                          sending: _sending,
                          typing: _supportTyping,
                        ),
                      )
                    : error != null
                    ? LoadFailureView(error: error, onRetry: reread)
                    : const LoadingView(),
              ),
              _Composer(
                controller: _draft,
                sending: _sending != null,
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
                const SizedBox(height: 2),
                AnimatedSwitcher(
                  duration: const Duration(milliseconds: 200),
                  child: Text(
                    typing ? l.supportTyping : l.supportSubtitle,
                    key: ValueKey(typing),
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: _caption.copyWith(
                      color: typing ? AppColors.primary : AppColors.outline,
                    ),
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

/// The messages, newest at the bottom: then the one being sent, then
/// support's dots while they write.
class _Thread extends StatelessWidget {
  const _Thread({
    required this.messages,
    required this.sending,
    required this.typing,
  });

  final List<SupportMessage> messages;
  final String? sending;
  final bool typing;

  @override
  Widget build(BuildContext context) {
    if (messages.isEmpty && sending == null && !typing) {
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
    return ListView(
      physics: LiveRefresh.physics,
      // Newest at the bottom, by the box to answer it.
      reverse: true,
      padding: const EdgeInsets.fromLTRB(16, 8, 16, 8),
      children: [
        if (typing) const _TypingBubble(),
        if (sending case final text?) _Bubble(text: text, mine: true),
        for (final message in messages.reversed)
          _Bubble(
            text: message.text,
            mine: !message.fromSupport,
            at: message.createdAt,
          ),
      ],
    );
  }
}

/// One message. Without [at] it is still on its way.
class _Bubble extends StatelessWidget {
  const _Bubble({required this.text, required this.mine, this.at});

  final String text;
  final bool mine;
  final DateTime? at;

  @override
  Widget build(BuildContext context) {
    final at = this.at;
    return Align(
      alignment: mine
          ? AlignmentDirectional.centerEnd
          : AlignmentDirectional.centerStart,
      child: ConstrainedBox(
        constraints: BoxConstraints(
          maxWidth: MediaQuery.sizeOf(context).width * 0.8,
        ),
        child: Padding(
          padding: const EdgeInsets.symmetric(vertical: 5),
          child: Column(
            crossAxisAlignment: mine
                ? CrossAxisAlignment.end
                : CrossAxisAlignment.start,
            children: [
              _Bubbled(
                mine: mine,
                child: SelectableText(
                  text,
                  style: _body.copyWith(color: AppColors.onSurface),
                ),
              ),
              const SizedBox(height: 4),
              if (at != null)
                Text(
                  mine
                      ? _when(context, at)
                      : '${context.l10n.supportTitle} · ${_when(context, at)}',
                  style: _caption,
                )
              else
                Icon(Icons.schedule, size: 12, color: AppColors.outline),
            ],
          ),
        ),
      ),
    );
  }
}

/// A chat bubble's shape: the member's tinted, support's plain.
class _Bubbled extends StatelessWidget {
  const _Bubbled({required this.mine, required this.child});

  final bool mine;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    return DecoratedBox(
      decoration: BoxDecoration(
        color: mine
            ? AppColors.primary.withValues(alpha: 0.14)
            : AppColors.surfaceContainerLow,
        borderRadius: BorderRadiusDirectional.only(
          topStart: const Radius.circular(18),
          topEnd: const Radius.circular(18),
          bottomStart: Radius.circular(mine ? 18 : 4),
          bottomEnd: Radius.circular(mine ? 4 : 18),
        ),
        border: Border.all(
          color: mine
              ? AppColors.primary.withValues(alpha: 0.35)
              : AppColors.surfaceContainerHigh,
        ),
      ),
      child: Padding(
        padding: const EdgeInsets.fromLTRB(14, 10, 14, 10),
        child: child,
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
          padding: const EdgeInsets.symmetric(vertical: 5),
          child: _Bubbled(
            mine: false,
            child: SizedBox(
              height: 20,
              child: AnimatedBuilder(
                animation: _beat,
                builder: (context, _) => Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    for (var i = 0; i < 3; i++) _dot(i),
                  ],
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

class _Composer extends StatelessWidget {
  const _Composer({
    required this.controller,
    required this.sending,
    required this.onChanged,
    required this.onSend,
  });

  final TextEditingController controller;
  final bool sending;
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
            child: TextField(
              controller: controller,
              onChanged: onChanged,
              minLines: 1,
              maxLines: 5,
              maxLength: 10000,
              textCapitalization: TextCapitalization.sentences,
              decoration: _field(l.supportHint).copyWith(counterText: ''),
              style: _input,
            ),
          ),
          const SizedBox(width: 8),
          IconButton.filled(
            tooltip: l.supportSend,
            onPressed: sending ? null : onSend,
            style: IconButton.styleFrom(
              backgroundColor: AppColors.primary,
              foregroundColor: AppColors.onPrimary,
              minimumSize: const Size(48, 48),
            ),
            icon: sending
                ? SizedBox(
                    width: 18,
                    height: 18,
                    child: CircularProgressIndicator(
                      strokeWidth: 2,
                      color: AppColors.onPrimary,
                    ),
                  )
                : const Icon(Icons.send_rounded, size: 20),
          ),
        ],
      ),
    );
  }
}

/// "14:05" today, otherwise "Tue 14 Oct 14:05".
String _when(BuildContext context, DateTime at) {
  final now = DateTime.now();
  return DateUtils.isSameDay(at, now)
      ? clockLabel(at)
      : '${shortWeekday(at, context.localeTag)} ${dayShortMonth(at, context.localeTag)} ${clockLabel(at)}';
}

SnackBar _snack(String text) => SnackBar(
  backgroundColor: AppColors.surfaceContainerHigh,
  content: Text(text, style: TextStyle(color: AppColors.onSurface)),
);

InputDecoration _field(String label) => InputDecoration(
  hintText: label,
  filled: true,
  fillColor: AppColors.surfaceContainerLow,
  hintStyle: TextStyle(color: AppColors.outline),
  border: OutlineInputBorder(
    borderRadius: BorderRadius.circular(24),
    borderSide: BorderSide(color: AppColors.surfaceContainerHigh),
  ),
  enabledBorder: OutlineInputBorder(
    borderRadius: BorderRadius.circular(24),
    borderSide: BorderSide(color: AppColors.surfaceContainerHigh),
  ),
  focusedBorder: OutlineInputBorder(
    borderRadius: BorderRadius.circular(24),
    borderSide: BorderSide(color: AppColors.primary),
  ),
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
