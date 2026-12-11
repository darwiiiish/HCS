// This file deliberately reaches into flutter_3d_controller's src/ tree; see
// StablePage for why, and pubspec.yaml for why the package is pinned exactly.
// ignore_for_file: implementation_imports

import 'dart:async';
import 'dart:convert' show utf8;
import 'dart:io'
    show HttpRequest, HttpResponse, HttpServer, HttpStatus, InternetAddress;

import 'package:flutter/foundation.dart';
import 'package:flutter/gestures.dart';
import 'package:flutter/services.dart' show rootBundle;
import 'package:flutter/widgets.dart';
import 'package:flutter_3d_controller/src/core/modules/model_viewer/html_builder.dart';
import 'package:flutter_3d_controller/src/core/modules/model_viewer/model_viewer.dart';
import 'package:flutter_inappwebview/flutter_inappwebview.dart';

/// The phone's half of [ModelViewer]: the webview the yard is drawn in, and
/// the loopback server that hands it the page, model-viewer and the model.
///
/// ### Why this exists
///
/// flutter_3d_controller builds its [InAppWebView] with settings nobody can
/// change, and on Android those leave the webview on hybrid composition. That
/// mode puts the webview in the window as a real Android view, and for as
/// long as one is on screen Flutter moves its own rasterising onto Android's
/// main thread to keep the two in step. Everything Flutter draws over the
/// yard — the vignette, the chevrons, the stall card — was then drawn on the
/// thread that also delivers touches and runs every plugin call, and the
/// system log filled with "Skipped N frames! The application may be doing
/// too much work on its main thread".
///
/// Here [InAppWebViewSettings.useHybridComposition] is off, so the webview
/// renders into a texture Flutter composites like any other layer, and
/// Flutter keeps its raster thread.
///
/// ### What it is
///
/// The package's own mobile viewer, copied: the same page built by the same
/// [HTMLBuilder] from the same [ModelViewer] attributes, served the same way.
/// It takes the [ModelViewer] as its configuration, so the attributes are
/// written once, in StableViewer, for both the phone and the web.
///
/// What it leaves out is the package's gesture interceptor, which
/// StableViewer turns off (see `activeGestureInterceptor` there), and the
/// obfuscated scripts that went with it. The page reports progress, load and
/// failure itself — see the stage script in StableViewer — to the three
/// handlers registered here, with the same payloads the package used.
///
/// Because this copies the package's internals, `pubspec.yaml` pins
/// flutter_3d_controller exactly. If it is ever upgraded, diff its
/// `model_viewer_mobile.dart` against this file first.
class StablePage extends StatefulWidget {
  const StablePage({super.key, required this.viewer});

  /// Everything about the page: its attributes, its scripts, its model and
  /// its callbacks. Never built itself on the phone.
  final ModelViewer viewer;

  @override
  State<StablePage> createState() => _StablePageState();
}

class _StablePageState extends State<StablePage> {
  HttpServer? _server;
  String? _url;

  ModelViewer get _viewer => widget.viewer;

  @override
  void initState() {
    super.initState();
    unawaited(_serve());
  }

  @override
  void dispose() {
    unawaited(_server?.close(force: true));
    _server = null;
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final url = _url;
    if (url == null) return const SizedBox.shrink();
    return InAppWebView(
      initialSettings: InAppWebViewSettings(
        transparentBackground: true,
        useHybridComposition: false,
      ),
      initialUrlRequest: URLRequest(url: WebUri(url)),
      onWebViewCreated: (controller) {
        _registerHandlers(controller);
        _viewer.onWebViewCreated?.call(controller);
      },
      // Every touch on the yard is the camera's; nothing over it scrolls.
      gestureRecognizers: const <Factory<OneSequenceGestureRecognizer>>{
        Factory<OneSequenceGestureRecognizer>(EagerGestureRecognizer.new),
      },
    );
  }

  void _registerHandlers(InAppWebViewController controller) {
    controller.addJavaScriptHandler(
      handlerName: 'onProgressChannel',
      callback: (args) {
        final progress = double.tryParse('${_first(args)}') ?? 0;
        // 0 and 1 are the ends of every load; the screen is told of the end
        // by the load handler, once the model is actually in.
        if (progress > 0 && progress < 1) _viewer.onProgress?.call(progress);
      },
    );
    controller.addJavaScriptHandler(
      handlerName: 'onLoadChannel',
      callback: (args) {
        final address = '${_first(args)}';
        _viewer.onProgress?.call(1);
        _viewer.onLoad?.call(address == '/model' ? _viewer.src : address);
      },
    );
    controller.addJavaScriptHandler(
      handlerName: 'onErrorChannel',
      callback: (args) {
        final error = '${_first(args) ?? ''}';
        _viewer.onError?.call(
          error.isEmpty || error == '{}' ? 'Failed to load' : error,
        );
      },
    );
  }

  /// The one value a page handler is sent. The plugin hands handlers their
  /// arguments as `dynamic`, so an extension getter such as `firstOrNull`
  /// compiles against them and then throws at runtime.
  static Object? _first(dynamic args) =>
      args is List && args.isNotEmpty ? args.first : null;

  Future<void> _serve() async {
    final server = await HttpServer.bind(InternetAddress.loopbackIPv4, 0);
    if (!mounted) {
      unawaited(server.close(force: true));
      return;
    }
    _server = server;
    server.listen(_respond);
    setState(() => _url = 'http://${server.address.address}:${server.port}/');
  }

  Future<void> _respond(HttpRequest request) async {
    final response = request.response;
    switch (request.uri.path) {
      case '/':
      case '/index.html':
        final template = await rootBundle.loadString(
          'packages/flutter_3d_controller/assets/model_viewer_template.html',
        );
        _send(
          response,
          utf8.encode(_html(template)),
          'text/html;charset=UTF-8',
        );
      case '/model_viewer.min.js':
        _send(
          response,
          await _asset(
            'packages/flutter_3d_controller/assets/model_viewer.min.js',
          ),
          'application/javascript;charset=UTF-8',
        );
      case '/model':
        _send(response, await _asset(_viewer.src), 'application/octet-stream');
      default:
        _send(
          response,
          utf8.encode("Resource '${request.uri}' not found"),
          'text/plain;charset=UTF-8',
          status: HttpStatus.notFound,
        );
    }
    await response.close();
  }

  static void _send(
    HttpResponse response,
    List<int> body,
    String contentType, {
    int status = HttpStatus.ok,
  }) {
    response
      ..statusCode = status
      ..headers.add('Content-Type', contentType)
      ..headers.add('Content-Length', body.length.toString())
      ..headers.add('Access-Control-Allow-Origin', '*')
      ..add(body);
  }

  static Future<Uint8List> _asset(String key) async {
    final data = await rootBundle.load(key);
    return data.buffer.asUint8List(data.offsetInBytes, data.lengthInBytes);
  }

  /// The package's own page for these attributes. The model is always served
  /// from this server's `/model`, whatever [ModelViewer.src] says.
  String _html(String template) {
    final v = _viewer;
    return HTMLBuilder.build(
      htmlTemplate: _unzoomable(template),
      src: '/model',
      alt: v.alt,
      poster: v.poster,
      loading: v.loading,
      reveal: v.reveal,
      withCredentials: v.withCredentials,
      ar: v.ar,
      arModes: v.arModes,
      arScale: v.arScale,
      arPlacement: v.arPlacement,
      iosSrc: v.iosSrc,
      xrEnvironment: v.xrEnvironment,
      cameraControls: v.cameraControls,
      disablePan: v.disablePan,
      disableTap: v.disableTap,
      touchAction: v.touchAction,
      disableZoom: v.disableZoom,
      orbitSensitivity: v.orbitSensitivity,
      autoRotate: v.autoRotate,
      autoRotateDelay: v.autoRotateDelay,
      rotationPerSecond: v.rotationPerSecond,
      interactionPrompt: v.interactionPrompt,
      interactionPromptStyle: v.interactionPromptStyle,
      interactionPromptThreshold: v.interactionPromptThreshold,
      cameraOrbit: v.cameraOrbit,
      cameraTarget: v.cameraTarget,
      fieldOfView: v.fieldOfView,
      maxCameraOrbit: v.maxCameraOrbit,
      minCameraOrbit: v.minCameraOrbit,
      maxFieldOfView: v.maxFieldOfView,
      minFieldOfView: v.minFieldOfView,
      interpolationDecay: v.interpolationDecay,
      skyboxImage: v.skyboxImage,
      environmentImage: v.environmentImage,
      exposure: v.exposure,
      shadowIntensity: v.shadowIntensity,
      shadowSoftness: v.shadowSoftness,
      animationName: v.animationName,
      animationCrossfadeDuration: v.animationCrossfadeDuration,
      autoPlay: v.autoPlay,
      variantName: v.variantName,
      orientation: v.orientation,
      scale: v.scale,
      backgroundColor: v.backgroundColor,
      progressBarColor: v.progressBarColor,
      minHotspotOpacity: v.minHotspotOpacity,
      maxHotspotOpacity: v.maxHotspotOpacity,
      innerModelViewerHtml: v.innerModelViewerHtml,
      relatedCss: v.relatedCss,
      relatedJs: v.relatedJs,
      id: v.id,
      debugLogging: v.debugLogging,
    );
  }

  /// The template with the page made unzoomable. Its viewport lets the page
  /// zoom, so the iPhone's webview holds every tap back until it knows it is
  /// not the first of a double tap to zoom, and only `<body>` has
  /// `touch-action: none`. The second of two quick taps on a horse then
  /// reached the stage script after the double-tap window (HorseTapStreak) had
  /// closed, and the horse nudged rather than reared. Android never zooms
  /// on a double tap, so it never waited.
  static String _unzoomable(String template) => template
      .replaceFirst(
        'initial-scale=1"',
        'initial-scale=1, maximum-scale=1, user-scalable=no"',
      )
      .replaceFirst('<style>', '<style>\n    html { touch-action: none; }');
}
