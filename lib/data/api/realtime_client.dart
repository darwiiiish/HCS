import 'dart:async';

import 'package:socket_io_client/socket_io_client.dart' as io;

import '../stable_update.dart';
import 'api_session.dart';

/// HCS's push channel: a Socket.IO connection that is open for as long
/// as the member is signed in, and turns what the API emits into
/// [StableUpdate]s. It carries nothing else; the data is always read again
/// over HTTP.
///
/// The event names are the API's (backend/src/realtime/realtime.events.ts).
class RealtimeClient {
  RealtimeClient({required this.baseUrl, required this.session}) {
    _tokens = session.accessTokens.listen(_onToken);
  }

  final String baseUrl;
  final ApiSession session;

  final _updates = StreamController<StableUpdate>.broadcast();
  late final StreamSubscription<String?> _tokens;
  io.Socket? _socket;
  bool _connectedBefore = false;

  Stream<StableUpdate> get updates => _updates.stream;

  void _onToken(String? token) {
    if (token == null) {
      _close();
    } else if (_socket == null) {
      _open();
    }
    // A fresh token for an open socket needs nothing: the handshake reads
    // the current one each time it (re)connects.
  }

  void _open() {
    final socket = io.io(
      baseUrl,
      io.OptionBuilder()
          .setTransports(['websocket'])
          .enableForceNew()
          .enableReconnection()
          .disableAutoConnect()
          .setAuthFn((send) => send({'token': session.accessToken}))
          .build(),
    );
    socket
      ..on('stable.changed', (_) => _updates.add(const HorsesChanged()))
      ..on('horse.day.updated', (data) {
        final id = _horseId(data);
        if (id != null) _updates.add(HorseDayChanged(id));
      })
      ..on('report.updated', (data) {
        final id = _horseId(data);
        if (id != null) _updates.add(ReportsChanged(id));
      })
      ..on('profile.changed', (_) => _updates.add(const ProfileChanged()))
      ..on('messages.changed', (_) => _updates.add(const MessagesChanged()))
      ..on('vitals.changed', (_) => _updates.add(const VitalsChanged()))
      ..on('support.typing', (_) => _updates.add(const SupportTyping()))
      ..on('session.revoked', (_) => session.end())
      ..onConnect((_) {
        // Anything pushed while the connection was down is lost: have the
        // screens read again.
        if (_connectedBefore) _updates.add(const Resynced());
        _connectedBefore = true;
      })
      ..onDisconnect((reason) {
        // The server drops a socket whose token it no longer accepts, and
        // does not take it back on its own. Get a new token and knock again.
        if (reason == 'io server disconnect' && session.isOpen) {
          unawaited(_reauthenticate());
        }
      })
      ..connect();
    _socket = socket;
  }

  Future<void> _reauthenticate() async {
    try {
      if (await session.refresh()) _socket?.connect();
    } on Exception {
      // Offline: the next request that refreshes the session will bring a
      // token, and the member can pull the screen down to read it again
      // meanwhile.
    }
  }

  void _close() {
    _socket
      ?..clearListeners()
      ..dispose();
    _socket = null;
    _connectedBefore = false;
  }

  Future<void> dispose() async {
    await _tokens.cancel();
    _close();
    await _updates.close();
  }

  static String? _horseId(Object? data) =>
      data is Map ? data['horseId'] as String? : null;
}
