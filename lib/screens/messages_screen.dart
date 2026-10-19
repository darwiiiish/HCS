import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../data/stable_repository.dart';
import '../data/stable_update.dart';
import '../l10n/labels.dart';
import '../models/club_conversation.dart';
import '../navigation/app_routes.dart';
import '../theme/app_colors.dart';
import '../theme/app_fonts.dart';
import '../theme/type_face.dart';
import '../utils/formatters.dart';
import '../widgets/live_read.dart';
import '../widgets/load_states.dart';

/// The member's conversations with the club office, opened from the menu:
/// what they wrote from the app, and the office's answers, which reach
/// them by email too. Read again whenever the office answers.
class MessagesScreen extends StatefulWidget {
  const MessagesScreen({super.key, required this.repository});

  final StableRepository repository;

  @override
  State<MessagesScreen> createState() => _MessagesScreenState();
}

class _MessagesScreenState extends State<MessagesScreen>
    with LiveRead<MessagesScreen, List<ClubConversation>> {
  @override
  Future<List<ClubConversation>> fetch() => widget.repository.conversations();

  @override
  Stream<StableUpdate> get updates => widget.repository.updates;

  @override
  bool isStale(StableUpdate update) => update.touchesMessages;

  Future<void> _open(ClubConversation conversation) async {
    HapticFeedback.selectionClick();
    await Navigator.of(context).openConversation(conversation.id);
    // Opening it marked the answers read.
    if (mounted) reread();
  }

  Future<void> _write() async {
    HapticFeedback.selectionClick();
    await Navigator.of(context).writeNewMessage();
    if (mounted) reread();
  }

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final conversations = liveValue;
    final error = liveError;
    return Scaffold(
      backgroundColor: AppColors.surface,
      floatingActionButton: FloatingActionButton.extended(
        onPressed: _write,
        backgroundColor: AppColors.primary,
        foregroundColor: AppColors.onPrimary,
        icon: const Icon(Icons.edit_outlined),
        label: Text(l.newMessage, style: _button),
      ),
      body: SafeArea(
        bottom: false,
        child: _Page(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              _Header(title: l.messagesTitle),
              if (liveRefreshError case final refreshError?)
                RefreshFailedBanner(error: refreshError, onRetry: reread),
              Expanded(
                child: conversations != null
                    ? LiveRefresh(
                        onRefresh: reread,
                        child: conversations.isEmpty
                            ? ListView(
                                physics: LiveRefresh.physics,
                                padding: const EdgeInsets.all(32),
                                children: [
                                  Text(
                                    l.messagesEmpty,
                                    textAlign: TextAlign.center,
                                    style: _body,
                                  ),
                                ],
                              )
                            : ListView.separated(
                                physics: LiveRefresh.physics,
                                padding: const EdgeInsets.fromLTRB(
                                  16,
                                  8,
                                  16,
                                  96,
                                ),
                                itemCount: conversations.length,
                                separatorBuilder: (_, _) =>
                                    const SizedBox(height: 10),
                                itemBuilder: (context, i) => _ConversationTile(
                                  conversation: conversations[i],
                                  onTap: () => _open(conversations[i]),
                                ),
                              ),
                      )
                    : error != null
                    ? LoadFailureView(error: error, onRetry: reread)
                    : const LoadingView(),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// One conversation with the club office: its messages, oldest first, and
/// a box to write again.
class ConversationScreen extends StatefulWidget {
  const ConversationScreen({
    super.key,
    required this.id,
    required this.repository,
  });

  final String id;
  final StableRepository repository;

  @override
  State<ConversationScreen> createState() => _ConversationScreenState();
}

class _ConversationScreenState extends State<ConversationScreen>
    with LiveRead<ConversationScreen, ClubConversation> {
  final _reply = TextEditingController();
  bool _sending = false;

  @override
  Future<ClubConversation> fetch() => widget.repository.conversation(widget.id);

  @override
  Stream<StableUpdate> get updates => widget.repository.updates;

  @override
  bool isStale(StableUpdate update) => update.touchesMessages;

  @override
  void dispose() {
    _reply.dispose();
    super.dispose();
  }

  Future<void> _send() async {
    final text = _reply.text.trim();
    if (text.isEmpty || _sending) return;
    HapticFeedback.selectionClick();
    setState(() => _sending = true);
    final messenger = ScaffoldMessenger.of(context);
    final failed = context.l10n.messageSendFailed;
    try {
      await widget.repository.reply(widget.id, text);
      _reply.clear();
      await reread();
    } catch (_) {
      messenger.showSnackBar(_snack(failed));
    } finally {
      if (mounted) setState(() => _sending = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final conversation = liveValue;
    final error = liveError;
    return Scaffold(
      backgroundColor: AppColors.surface,
      body: SafeArea(
        child: _Page(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              _Header(title: conversation?.subject ?? l.messagesTitle),
              if (liveRefreshError case final refreshError?)
                RefreshFailedBanner(error: refreshError, onRetry: reread),
              Expanded(
                child: conversation != null
                    ? LiveRefresh(
                        onRefresh: reread,
                        child: ListView(
                          physics: LiveRefresh.physics,
                          // Newest at the bottom, by the box to answer it.
                          reverse: true,
                          padding: const EdgeInsets.fromLTRB(16, 8, 16, 8),
                          children: [
                            if (conversation.closed)
                              Padding(
                                padding: const EdgeInsets.only(top: 8),
                                child: Text(
                                  l.messageClosed,
                                  textAlign: TextAlign.center,
                                  style: _caption,
                                ),
                              ),
                            for (final message
                                in conversation.messages.reversed)
                              _Bubble(message: message),
                          ],
                        ),
                      )
                    : error != null
                    ? LoadFailureView(error: error, onRetry: reread)
                    : const LoadingView(),
              ),
              _Composer(
                controller: _reply,
                hint: l.messageReplyHint,
                sending: _sending,
                onSend: _send,
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// Writing to the club office about something new: a subject and the
/// message. Once sent, the conversation takes this page's place.
class NewMessageScreen extends StatefulWidget {
  const NewMessageScreen({super.key, required this.repository});

  final StableRepository repository;

  @override
  State<NewMessageScreen> createState() => _NewMessageScreenState();
}

class _NewMessageScreenState extends State<NewMessageScreen> {
  final _form = GlobalKey<FormState>();
  final _subject = TextEditingController();
  final _message = TextEditingController();
  bool _sending = false;

  @override
  void dispose() {
    _subject.dispose();
    _message.dispose();
    super.dispose();
  }

  Future<void> _send() async {
    if (_sending || !_form.currentState!.validate()) return;
    HapticFeedback.selectionClick();
    setState(() => _sending = true);
    final navigator = Navigator.of(context);
    final messenger = ScaffoldMessenger.of(context);
    final l = context.l10n;
    try {
      final started = await widget.repository.startConversation(
        subject: _subject.text.trim(),
        message: _message.text.trim(),
      );
      await navigator.showStartedConversation(started.id);
    } catch (_) {
      messenger.showSnackBar(_snack(l.messageSendFailed));
      if (mounted) setState(() => _sending = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    String? required(String? value) =>
        (value ?? '').trim().isEmpty ? l.messageRequired : null;
    return Scaffold(
      backgroundColor: AppColors.surface,
      body: SafeArea(
        child: _Page(
          child: Form(
            key: _form,
            child: ListView(
              padding: const EdgeInsets.fromLTRB(16, 0, 16, 24),
              children: [
                _Header(title: l.newMessage),
                const SizedBox(height: 8),
                Text(l.newMessageIntro, style: _body),
                const SizedBox(height: 20),
                TextFormField(
                  controller: _subject,
                  maxLength: 200,
                  textInputAction: TextInputAction.next,
                  textCapitalization: TextCapitalization.sentences,
                  decoration: _field(l.messageSubject),
                  style: _input,
                  validator: required,
                ),
                const SizedBox(height: 8),
                TextFormField(
                  controller: _message,
                  minLines: 6,
                  maxLines: 12,
                  maxLength: 10000,
                  textCapitalization: TextCapitalization.sentences,
                  decoration: _field(l.messageBody),
                  style: _input,
                  validator: required,
                ),
                const SizedBox(height: 16),
                FilledButton(
                  onPressed: _sending ? null : _send,
                  style: FilledButton.styleFrom(
                    backgroundColor: AppColors.primary,
                    foregroundColor: AppColors.onPrimary,
                    minimumSize: const Size.fromHeight(52),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(16),
                    ),
                  ),
                  child: Text(
                    _sending ? l.messageSending : l.messageSend,
                    style: _button,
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

/// Keeps the messages to a readable width on a tablet.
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

/// Back at the start, [title] beside it.
class _Header extends StatelessWidget {
  const _Header({required this.title});

  final String title;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(4, 8, 16, 8),
      child: Row(
        children: [
          IconButton(
            tooltip: MaterialLocalizations.of(context).backButtonTooltip,
            onPressed: () => Navigator.of(context).maybePop(),
            icon: const BackButtonIcon(),
            color: AppColors.onSurfaceVariant,
          ),
          const SizedBox(width: 4),
          Expanded(
            child: Text(
              title,
              maxLines: 2,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(
                fontFamily: AppFonts.serif,
                fontSize: 22,
                height: 1.2,
                fontWeight: FontWeight.w600,
                color: AppColors.onSurface,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _ConversationTile extends StatelessWidget {
  const _ConversationTile({required this.conversation, required this.onTap});

  final ClubConversation conversation;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final unread = conversation.unread;
    return Material(
      color: unread
          ? AppColors.primary.withValues(alpha: 0.08)
          : AppColors.surfaceContainerLow,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(18),
        side: BorderSide(
          color: unread
              ? AppColors.primary.withValues(alpha: 0.4)
              : AppColors.surfaceContainerHigh,
        ),
      ),
      child: InkWell(
        borderRadius: BorderRadius.circular(18),
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(16, 14, 16, 14),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  if (unread) ...[
                    Container(
                      width: 8,
                      height: 8,
                      decoration: BoxDecoration(
                        color: AppColors.primary,
                        shape: BoxShape.circle,
                      ),
                    ),
                    const SizedBox(width: 8),
                  ],
                  Expanded(
                    child: Text(
                      conversation.subject,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(
                        fontFamily: AppFonts.sans,
                        fontSize: 15,
                        fontWeight: unread ? FontWeight.w700 : FontWeight.w600,
                        color: AppColors.onSurface,
                      ),
                    ),
                  ),
                  const SizedBox(width: 8),
                  Text(
                    _when(context, conversation.lastMessageAt),
                    style: _caption,
                  ),
                ],
              ),
              const SizedBox(height: 4),
              Text(
                unread
                    ? l.messageNewAnswer(conversation.preview)
                    : conversation.preview,
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
                style: _body,
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _Bubble extends StatelessWidget {
  const _Bubble({required this.message});

  final ClubMessage message;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final mine = !message.fromClub;
    return Align(
      alignment: mine
          ? AlignmentDirectional.centerEnd
          : AlignmentDirectional.centerStart,
      child: ConstrainedBox(
        constraints: BoxConstraints(
          maxWidth: MediaQuery.sizeOf(context).width * 0.8,
        ),
        child: Padding(
          padding: const EdgeInsets.symmetric(vertical: 6),
          child: Column(
            crossAxisAlignment: mine
                ? CrossAxisAlignment.end
                : CrossAxisAlignment.start,
            children: [
              Text(
                '${mine ? l.messageFromYou : l.messageFromClub} · ${_when(context, message.createdAt)}',
                style: _caption,
              ),
              const SizedBox(height: 4),
              DecoratedBox(
                decoration: BoxDecoration(
                  color: mine
                      ? AppColors.primary.withValues(alpha: 0.14)
                      : AppColors.surfaceContainerLow,
                  borderRadius: BorderRadius.circular(18),
                  border: Border.all(
                    color: mine
                        ? AppColors.primary.withValues(alpha: 0.35)
                        : AppColors.surfaceContainerHigh,
                  ),
                ),
                child: Padding(
                  padding: const EdgeInsets.fromLTRB(14, 10, 14, 10),
                  child: SelectableText(
                    message.text,
                    style: _body.copyWith(color: AppColors.onSurface),
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _Composer extends StatelessWidget {
  const _Composer({
    required this.controller,
    required this.hint,
    required this.sending,
    required this.onSend,
  });

  final TextEditingController controller;
  final String hint;
  final bool sending;
  final VoidCallback onSend;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(12, 6, 12, 10),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.end,
        children: [
          Expanded(
            child: TextField(
              controller: controller,
              minLines: 1,
              maxLines: 5,
              maxLength: 10000,
              textCapitalization: TextCapitalization.sentences,
              decoration: _field(hint).copyWith(counterText: ''),
              style: _input,
            ),
          ),
          const SizedBox(width: 8),
          IconButton.filled(
            tooltip: context.l10n.messageSend,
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

/// "14:05" today, otherwise "Tue 14 Oct".
String _when(BuildContext context, DateTime at) {
  final now = DateTime.now();
  return DateUtils.isSameDay(at, now)
      ? clockLabel(at)
      : '${shortWeekday(at, context.localeTag)} ${dayShortMonth(at, context.localeTag)}';
}

SnackBar _snack(String text) => SnackBar(
  backgroundColor: AppColors.surfaceContainerHigh,
  content: Text(text, style: TextStyle(color: AppColors.onSurface)),
);

InputDecoration _field(String label) => InputDecoration(
  labelText: label,
  hintText: label,
  floatingLabelBehavior: FloatingLabelBehavior.never,
  filled: true,
  fillColor: AppColors.surfaceContainerLow,
  hintStyle: TextStyle(color: AppColors.outline),
  labelStyle: TextStyle(color: AppColors.outline),
  border: OutlineInputBorder(
    borderRadius: BorderRadius.circular(16),
    borderSide: BorderSide(color: AppColors.surfaceContainerHigh),
  ),
  enabledBorder: OutlineInputBorder(
    borderRadius: BorderRadius.circular(16),
    borderSide: BorderSide(color: AppColors.surfaceContainerHigh),
  ),
  focusedBorder: OutlineInputBorder(
    borderRadius: BorderRadius.circular(16),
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

TextStyle get _button => TextStyle(
  fontFamily: AppFonts.sans,
  fontSize: 15,
  fontWeight: FontWeight.w700,
);
