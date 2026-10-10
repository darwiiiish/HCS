import 'dart:async';

import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hcs_app/controllers/camera_player.dart';
import 'package:hcs_app/models/camera_stream.dart';
import 'package:video_player_platform_interface/video_player_platform_interface.dart';

/// A video engine that "plays" anything: each player starts at once, and
/// records how it was opened and when it was let go.
class _FakeVideoEngine extends VideoPlayerPlatform {
  final opened = <DataSource>[];
  final disposed = <int>[];
  final _events = <int, StreamController<VideoEvent>>{};

  /// Makes player [id] fail, as a dropped feed would.
  void fail(int id) => _events[id]!.addError(
    PlatformException(code: 'VideoError', message: 'feed lost'),
  );

  @override
  Future<void> init() async {}

  @override
  Future<int?> createWithOptions(VideoCreationOptions options) async {
    opened.add(options.dataSource);
    final id = opened.length;
    _events[id] = StreamController<VideoEvent>();
    return id;
  }

  @override
  Stream<VideoEvent> videoEventsFor(int playerId) {
    final events = _events[playerId]!;
    scheduleMicrotask(
      () => events.add(
        VideoEvent(
          eventType: VideoEventType.initialized,
          duration: Duration.zero,
          size: const Size(1280, 720),
        ),
      ),
    );
    return events.stream;
  }

  @override
  Future<void> play(int playerId) async => _events[playerId]!.add(
    VideoEvent(eventType: VideoEventType.isPlayingStateUpdate, isPlaying: true),
  );

  @override
  Future<void> pause(int playerId) async {}

  @override
  Future<void> seekTo(int playerId, Duration position) async {}

  @override
  Future<void> dispose(int playerId) async => disposed.add(playerId);

  @override
  Future<void> setVolume(int playerId, double volume) async {}

  @override
  Future<void> setLooping(int playerId, bool looping) async {}

  @override
  Future<void> setMixWithOthers(bool mixWithOthers) async {}

  @override
  Future<void> setPlaybackSpeed(int playerId, double speed) async {}

  @override
  Future<Duration> getPosition(int playerId) async => Duration.zero;

  @override
  Widget buildViewWithOptions(VideoViewOptions options) => const SizedBox();
}

CameraStream _stream(String camera, String ticket) => CameraStream(
  cameraId: camera,
  name: 'Stall cam',
  url: Uri.parse('http://relay.test/cam-$camera/index.m3u8'),
  token: ticket,
  expiresAt: DateTime(2026, 9, 27, 20),
);

void main() {
  // The video controller watches the app's lifecycle through the binding.
  TestWidgetsFlutterBinding.ensureInitialized();
  late _FakeVideoEngine engine;

  setUp(() => VideoPlayerPlatform.instance = engine = _FakeVideoEngine());

  Future<void> settle() => Future<void>.delayed(Duration.zero);

  test('plays the feed with its ticket', () async {
    final player = CameraPlayer(_stream('a', 't1'));
    await player.start();
    await settle();

    expect(player.state, CameraPlayerState.live);
    expect(engine.opened.single.uri, 'http://relay.test/cam-a/index.m3u8');
    expect(engine.opened.single.httpHeaders, {'Authorization': 'Bearer t1'});
    player.dispose();
  });

  test('a fresh ticket for the same camera does not interrupt it', () async {
    final player = CameraPlayer(_stream('a', 't1'));
    await player.start();
    await settle();

    player.replace(_stream('a', 't2'));
    await settle();

    expect(engine.opened, hasLength(1));
    expect(engine.disposed, isEmpty);
    expect(player.state, CameraPlayerState.live);
    player.dispose();
  });

  test('another camera starts over', () async {
    final player = CameraPlayer(_stream('a', 't1'));
    await player.start();
    await settle();

    player.replace(_stream('b', 't1'));
    await settle();

    expect(engine.opened.map((s) => s.uri), [
      'http://relay.test/cam-a/index.m3u8',
      'http://relay.test/cam-b/index.m3u8',
    ]);
    expect(engine.disposed, [1]);
    expect(player.state, CameraPlayerState.live);
    player.dispose();
  });

  test('stopping lets the feed go, and starting joins it afresh', () async {
    final player = CameraPlayer(_stream('a', 't1'));
    await player.start();
    await settle();

    player.stop();
    await settle();
    expect(player.state, CameraPlayerState.stopped);
    expect(engine.disposed, [1]);

    await player.start();
    await settle();
    expect(engine.opened, hasLength(2));
    expect(player.state, CameraPlayerState.live);
    player.dispose();
  });

  test('a lost feed says so, and a new ticket brings it back', () async {
    var failures = 0;
    final player = CameraPlayer(_stream('a', 't1'), onFailed: () => failures++);
    await player.start();
    await settle();

    engine.fail(1);
    await settle();
    expect(player.state, CameraPlayerState.offline);
    expect(failures, 1);

    player.replace(_stream('a', 't2'));
    await settle();
    expect(engine.opened, hasLength(2));
    expect(engine.opened.last.httpHeaders, {'Authorization': 'Bearer t2'});
    expect(player.state, CameraPlayerState.live);
    player.dispose();
  });
}
