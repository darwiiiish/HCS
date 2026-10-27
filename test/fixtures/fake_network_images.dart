import 'dart:async';
import 'dart:io';

import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';

/// Answers every network image request with the same picture, a stall
/// still from the app's assets, so screens with clip thumbnails can be
/// seen (and their goldens drawn) as they look with real pictures.
///
///     setUp(() async => HttpOverrides.global = await FakeNetworkImages.load());
///     tearDown(() => HttpOverrides.global = null);
class FakeNetworkImages extends HttpOverrides {
  FakeNetworkImages._(this._bytes);

  final List<int> _bytes;

  static Future<FakeNetworkImages> load([
    String asset = 'assets/images/stalls/bay1_clip.jpg',
  ]) async {
    final data = await rootBundle.load(asset);
    return FakeNetworkImages._(data.buffer.asUint8List());
  }

  @override
  HttpClient createHttpClient(SecurityContext? context) => _Client(_bytes);
}

/// Lets the pictures on screen load and decode, which happens outside the
/// test's fake clock, and draws them.
Future<void> letPicturesLoad(WidgetTester tester) async {
  await tester.runAsync(
    () => Future<void>.delayed(const Duration(milliseconds: 400)),
  );
  await tester.pump();
}

class _Client implements HttpClient {
  _Client(this._bytes);

  final List<int> _bytes;

  @override
  bool autoUncompress = true;

  @override
  Future<HttpClientRequest> getUrl(Uri url) async => _Request(_bytes);

  @override
  Future<HttpClientRequest> openUrl(String method, Uri url) async =>
      _Request(_bytes);

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _Request implements HttpClientRequest {
  _Request(this._bytes);

  final List<int> _bytes;

  @override
  final HttpHeaders headers = _Headers();

  @override
  Future<HttpClientResponse> close() async => _Response(_bytes);

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _Response extends Stream<List<int>> implements HttpClientResponse {
  _Response(this._bytes);

  final List<int> _bytes;

  @override
  int get statusCode => HttpStatus.ok;

  @override
  int get contentLength => _bytes.length;

  @override
  HttpClientResponseCompressionState get compressionState =>
      HttpClientResponseCompressionState.notCompressed;

  @override
  StreamSubscription<List<int>> listen(
    void Function(List<int> event)? onData, {
    Function? onError,
    void Function()? onDone,
    bool? cancelOnError,
  }) => Stream.value(_bytes).listen(
    onData,
    onError: onError,
    onDone: onDone,
    cancelOnError: cancelOnError,
  );

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _Headers implements HttpHeaders {
  @override
  void add(String name, Object value, {bool preserveHeaderCase = false}) {}

  @override
  void set(String name, Object value, {bool preserveHeaderCase = false}) {}

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}
