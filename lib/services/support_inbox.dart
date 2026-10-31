import 'dart:async';

import 'package:flutter/widgets.dart';

import '../data/stable_repository.dart';
import '../data/stable_update.dart';
import '../l10n/app_localizations.dart';
import 'auth_service.dart';
import 'support_alerts.dart';

/// How many of HCS support's answers the signed-in member has not read,
/// for the red counters on the menu button and on Support in the menu, and
/// the phone's notification when a new one arrives.
///
/// It reads the count when the member signs in, whenever the API says the
/// chat changed, and when the app comes back to the front. While the member
/// has the chat open in front of them nothing is unread and nothing is
/// notified: they are reading it.
class SupportInbox extends ChangeNotifier with WidgetsBindingObserver {
  SupportInbox({
    required this.repository,
    required this.auth,
    required this.alerts,
    required this.strings,
    required this.openChat,
    this.phoneNotified = _never,
  });

  static bool _never() => false;

  final StableRepository repository;
  final AuthService auth;
  final SupportAlerts alerts;

  /// The app's words in its current language, for the notification.
  final AppLocalizations Function() strings;

  /// Opens the support chat, for a tapped notification.
  final VoidCallback openChat;

  /// Whether HCS notifies this phone of support's answers itself, through
  /// Firebase: the phone then shows them while the app is in the
  /// background or closed, and this shows them only while it is in front.
  final bool Function() phoneNotified;

  final _subscriptions = <StreamSubscription<Object?>>[];
  int _unread = 0;
  int _generation = 0;
  bool _chatOpen = false;
  bool _inFront = true;

  /// Who is signed in: the member stream also fires when they change
  /// language, which is not a new sign-in.
  String? _memberId;

  /// The newest unread answer already notified (or there when the member
  /// signed in), so it is not notified again.
  String? _notified;

  /// The first read since signing in only sets the counters: those answers
  /// came while the app was closed.
  bool _primed = false;

  /// Support's answers the member has not read; none while the chat is
  /// open.
  int get unread => _chatOpen ? 0 : _unread;

  /// The notification was tapped before anyone was signed in (it opened
  /// the app): the chat opens once the member is.
  bool _openOnSignIn = false;

  void start() {
    WidgetsBinding.instance.addObserver(this);
    alerts.onTap = _tapped;
    alerts.tappedAtLaunch().then((tapped) {
      if (tapped && !_disposed) _tapped();
    });
    _subscriptions
      ..add(
        auth.member.listen((member) {
          if (member.id == _memberId) return;
          _memberId = member.id;
          _signedIn();
        }),
      )
      ..add(auth.sessionEnded.listen((_) => _signedOut()))
      ..add(
        repository.updates
            .where((update) => update.touchesMessages)
            .listen((_) => refresh()),
      );
  }

  bool _disposed = false;

  @override
  void dispose() {
    _disposed = true;
    WidgetsBinding.instance.removeObserver(this);
    for (final subscription in _subscriptions) {
      subscription.cancel();
    }
    alerts.onTap = null;
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    _inFront = state == AppLifecycleState.resumed;
    if (_inFront) refresh();
  }

  /// One of support's answers that HCS sent the phone was tapped.
  void notificationTapped() => _tapped();

  /// The chat is for whoever is signed in: with no one yet, it waits for
  /// them.
  void _tapped() {
    if (_memberId == null) {
      _openOnSignIn = true;
    } else if (!_chatOpen) {
      openChat();
    }
  }

  void _signedIn() {
    if (_openOnSignIn) {
      _openOnSignIn = false;
      // After the frame, so it opens over the stable the sign-in leads to
      // rather than under it.
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (!_disposed && _memberId != null && !_chatOpen) openChat();
      });
    }
    _primed = false;
    _notified = null;
    _set(0);
    unawaited(alerts.clear());
    unawaited(alerts.askPermission());
    refresh();
  }

  void _signedOut() {
    _memberId = null;
    _generation++;
    _set(0);
    unawaited(alerts.clear());
  }

  /// The chat screen opened: everything in it is being read.
  void chatOpened() {
    if (_disposed) return;
    _chatOpen = true;
    unawaited(alerts.clear());
    _notifySoon();
  }

  /// The chat screen closed: read the count again, now that it was read.
  void chatClosed() {
    if (_disposed) return;
    _chatOpen = false;
    _notifySoon();
    refresh();
  }

  /// The chat opens and closes while pages are being built and taken down,
  /// when the counters cannot be rebuilt: they are, straight after.
  void _notifySoon() => scheduleMicrotask(() {
    if (!_disposed) notifyListeners();
  });

  /// Reads the count again; a newer answer than the last one notified is
  /// notified, unless the member is looking at the chat.
  Future<void> refresh() async {
    final generation = ++_generation;
    try {
      final unread = await repository.supportUnread();
      if (_disposed || generation != _generation) return;
      final latest = unread.latestId;
      final fresh = latest != null && latest != _notified;
      final shownByPhone = !_inFront && phoneNotified();
      if (fresh && _primed && !(_chatOpen && _inFront) && !shownByPhone) {
        final l = strings();
        unawaited(
          alerts.show(
            title: l.supportTitle,
            body: unread.latestText ?? '',
            count: unread.count,
            channelName: l.supportChannel,
          ),
        );
      }
      if (latest != null) _notified = latest;
      _primed = true;
      if (unread.count == 0) unawaited(alerts.clear());
      _set(unread.count);
    } catch (_) {
      // Offline, or signed out meanwhile: the counters stay as they are
      // until the next read.
    }
  }

  void _set(int count) {
    if (_unread == count) return;
    _unread = count;
    notifyListeners();
  }
}

/// Puts the [SupportInbox] where the menu button, the menu and the chat can
/// find it.
class SupportInboxScope extends InheritedNotifier<SupportInbox> {
  const SupportInboxScope({
    super.key,
    required SupportInbox inbox,
    required super.child,
  }) : super(notifier: inbox);

  /// The inbox, rebuilding [context] when the count changes.
  static SupportInbox? maybeOf(BuildContext context) =>
      context.dependOnInheritedWidgetOfExactType<SupportInboxScope>()?.notifier;

  /// The inbox, without rebuilding [context] when it changes.
  static SupportInbox? read(BuildContext context) =>
      context.getInheritedWidgetOfExactType<SupportInboxScope>()?.notifier;
}
