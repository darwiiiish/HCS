// This file deliberately reaches into flutter_3d_controller's src/ tree; see the
// class documentation for why, and why pubspec.yaml pins the package exactly.
// ignore_for_file: implementation_imports

import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter_3d_controller/flutter_3d_controller.dart';
import 'package:flutter_3d_controller/src/core/modules/model_viewer/model_viewer.dart';
import 'package:flutter_3d_controller/src/data/datasources/i_flutter_3d_datasource.dart';
import 'package:flutter_3d_controller/src/data/repositories/flutter_3d_repository.dart';
import 'package:flutter_3d_controller/src/utils/utils.dart';
import 'package:flutter_inappwebview/flutter_inappwebview.dart';

import '../../config/stable_rig.dart';
import '../../theme/stable_look.dart';
import 'horse_tap_bridge.dart';
import 'stable_page.dart';
import 'stable_stage.dart';
import 'stable_stage_script.dart';

export 'stable_stage.dart';

/// The 3D stage: `flutter_3d_controller`'s [Flutter3DViewer], plus the camera
/// attributes that widget does not let you set.
///
/// ### Why this exists
///
/// model-viewer refuses to place the camera closer to its target than
/// `2.2 × the bounding-sphere radius` unless `min-camera-orbit` says
/// otherwise, and clamps every `camera-orbit` write to that floor. The sphere
/// is measured from the camera target out to the farthest vertex, so on this
/// scene — a ring of stalls on a 12.8m ground disc — the floor is ≈20.7m. A
/// request for a camera 2m from a stall is silently answered with one 20.7m
/// away, which reads as "the zoom does nothing".
///
/// [Flutter3DViewer] hardcodes its model-viewer attributes and exposes no way
/// to lower that floor, and [Flutter3DController.setCameraOrbit] can only send
/// a percentage of the (equally inflated) framing distance, which the same
/// clamp then overrides. So this builds the same underlying [ModelViewer] the
/// same way [Flutter3DViewer] does — it is a straight copy of that widget's
/// build, with the same defaults and the same controller hand-off — and adds
/// the orbit limits from [camera], plus an initial
/// target and orbit so the very first frame is already framed on
/// the bay rather than gliding there.
///
/// ### Lighting
///
/// A .glb carries no world, so the ambient the yard sits in comes from
/// model-viewer: an image-based environment, an exposure, and the curve the
/// linear render is developed through. [Flutter3DViewer] sets none of the
/// three, which leaves the scene on model-viewer's stock studio environment
/// and its stock tone curve — the reason the yard reads flatter and cooler on
/// the phone than it does in a Blender render. They are [rendering] here,
/// and the screen owns their values.
///
/// The lamps themselves do come out of the .glb
/// (`tool/export_stable_source.py` exports them), but the two that light the
/// bay on the mark are rigged here once the model is in the scene — one moved
/// onto the mark, one cloned from it and stood in front of the mark; see
/// [StableStage].
///
/// ### Turning the ring
///
/// Stepping to another bay does not move the camera: it turns the ring under
/// it, and leaves the key light hanging where it is. Neither of those is
/// something model-viewer's attributes can do frame by frame, so both live in
/// a small piece of script this widget injects beside the element and the
/// screen drives through a [StableStage]. See that class.
///
/// ### Touch
///
/// The model is orbited by hand: a drag turns the camera round whatever
/// the [camera] is aimed at and a pinch moves it in and out, both inside the
/// [camera]'s orbit box, so the stall in front can be walked
/// around and looked at from any side. Panning stays off, because dragging the
/// aim point off the bay would leave the camera looking at empty yard; the
/// screen re-writes the target and orbit to put the shot back.
///
/// Because this depends on the package's internals, `pubspec.yaml` pins
/// flutter_3d_controller to an exact version. If it is ever upgraded, diff its
/// `Flutter3DViewer` against this file first.
class StableViewer extends StatefulWidget {
  const StableViewer({
    super.key,
    required this.src,
    required this.controller,
    required this.stage,
    required this.camera,
    required this.rendering,
    required this.look,
    required this.turntablePattern,
    required this.keyLight,
    required this.faceLight,
    this.onProgress,
    this.onLoad,
    this.onError,
  });

  /// Asset path of the GLB to show.
  final String src;

  /// Driven by the screen for animation and camera moves. This widget hands it
  /// the platform datasource once the underlying viewer exists, exactly as
  /// [Flutter3DViewer] does.
  final Flutter3DController controller;

  /// Driven by the screen to turn the ring. Attached to the same datasource as
  /// [controller], and to the id of the element the stage script is attached
  /// to. See [StableStage].
  final StableStage stage;

  /// Where the camera starts, and the box a hand orbit is kept inside. Its
  /// [StableCameraRig.ringRadius] is also where the key light is hung and
  /// aimed, so it has to be the same figure the screen points the camera at.
  final StableCameraRig camera;

  /// The environment the scene is lit by, the exposure on it, and the curve
  /// the linear render is developed through.
  final StableRendering rendering;

  /// The time of day the yard is first drawn in. It is read once, when the
  /// page is built; every change after that goes through [StableStage.setLook],
  /// because the exposure and the lamps' wattages here are the ones the look
  /// scales, and changing an argument does not reach a page that is already up.
  final StableLook look;

  /// Which of the model's root nodes turn with the ring, as a regular
  /// expression matched against the name each node was authored under.
  ///
  /// Everything it does not match stands still. The split matters more than it
  /// looks — see [StableStage] — so it is a pattern rather than a list: a node
  /// added to the .blend falls on the side its name puts it on, rather than
  /// quietly joining the scenery because nobody updated a list.
  ///
  /// Only the model's direct children are considered, because turning a node
  /// turns everything under it: a horse is turned by its root, not by its
  /// forty bones.
  final String turntablePattern;

  /// The .glb light re-hung over the bay at the front.
  final KeyLightRig keyLight;

  /// The second lamp, made from [keyLight] and stood in front of the bay.
  final FaceLightRig faceLight;

  final void Function(double progress)? onProgress;
  final void Function(String modelAddress)? onLoad;
  final void Function(String error)? onError;

  @override
  State<StableViewer> createState() => _StableViewerState();
}

class _StableViewerState extends State<StableViewer> {
  final Utils _utils = Utils();
  late final String _id = _utils.generateId();

  /// The page functions the stage script reports horse taps, and the idle
  /// starting over, to on the web.
  String get _tapListener => 'hcsHorseTap_$_id';
  String get _idleListener => 'hcsIdleLoop_$_id';

  /// On the iPhone taps on a horse are told apart here, from Flutter's own
  /// touches, and the page only says which horse is under one. A touch on a
  /// webview there goes through Flutter's iOS workaround for WebKit, which
  /// resets the webview's touch recognizer as each touch starts
  /// (flutter/flutter#175099), and the second of two quick taps did not
  /// reliably reach the page, so a double tap never had the horse rear.
  /// Android's webview gets every touch, and the page tells taps apart there.
  static bool get _tapsFromApp =>
      !kIsWeb && defaultTargetPlatform == TargetPlatform.iOS;

  /// The same one-finger tap the stage script looks for: down and up within
  /// [_tapSlop] logical pixels (CSS pixels in the page) and [_tapLongest].
  static const double _tapSlop = 10;
  static const Duration _tapLongest = Duration(milliseconds: 450);

  InAppWebViewController? _webView;
  final Set<int> _fingers = {};
  ({int pointer, Offset at, Duration time})? _press;

  void _onPointerDown(PointerDownEvent event) {
    _fingers.add(event.pointer);
    _press = _fingers.length == 1
        ? (
            pointer: event.pointer,
            at: event.localPosition,
            time: event.timeStamp,
          )
        : null;
  }

  void _onPointerUp(PointerUpEvent event) {
    _fingers.remove(event.pointer);
    final press = _press;
    _press = null;
    if (press == null || press.pointer != event.pointer) return;
    if (event.timeStamp - press.time > _tapLongest) return;
    final moved = event.localPosition - press.at;
    if (moved.dx.abs() > _tapSlop || moved.dy.abs() > _tapSlop) return;
    unawaited(_aimTap(event.localPosition));
  }

  void _onPointerCancel(PointerCancelEvent event) {
    _fingers.remove(event.pointer);
    _press = null;
  }

  /// Asks the page which horse is at [at], and tells the stage if one is.
  Future<void> _aimTap(Offset at) async {
    final webView = _webView;
    if (webView == null) return;
    try {
      final bay = await webView.evaluateJavascript(
        source:
            'window.__hcsHorseAt ? window.__hcsHorseAt(${at.dx}, ${at.dy}) : 0',
      );
      if (bay is num && bay > 0) _onHorseTap(bay.toInt());
    } catch (_) {
      // The page is gone or not loaded yet: the tap meets no horse.
    }
  }

  @override
  void initState() {
    super.initState();
    if (kIsWeb) {
      _adopt(IFlutter3DDatasource(_id, null, false));
      listenForHorseTaps(_tapListener, _onHorseTap);
      listenForHorseTaps(_idleListener, _onIdleLoop);
    }
  }

  @override
  void dispose() {
    if (kIsWeb) {
      stopListeningForHorseTaps(_tapListener);
      stopListeningForHorseTaps(_idleListener);
    }
    widget.stage.detach();
    super.dispose();
  }

  /// Read through [widget] at the moment of the tap, so a stage swapped in by
  /// a rebuild is the one told.
  void _onHorseTap(int bay) {
    if (mounted) widget.stage.onHorseTap?.call(bay);
  }

  void _onIdleLoop(int bay) {
    if (mounted) widget.stage.onIdleLoop?.call(bay);
  }

  /// Hands one datasource to both the package's controller and our own stage,
  /// so the two drive the same page through the same channel.
  void _adopt(IFlutter3DDatasource datasource) {
    widget.controller.init(Flutter3DRepository(datasource));
    widget.stage.attach(datasource.executeCustomJsCode, _id);
  }

  String get _stageJs => stableStageScript(
    viewerId: _id,
    capPixelDensity: !kIsWeb,
    capFrameRate: !kIsWeb,
    camera: widget.camera,
    turntablePattern: widget.turntablePattern,
    keyLight: widget.keyLight,
    faceLight: widget.faceLight,
    rendering: widget.rendering,
    look: widget.look,
    tapsFromApp: _tapsFromApp,
  );

  @override
  Widget build(BuildContext context) {
    // The page's whole configuration. The web builds it as it is; the phone
    // serves the same page from its own webview. See [StablePage].
    final viewer = ModelViewer(
      id: _id,
      src: widget.src,
      // The yard's lighting comes from Flutter behind this transparent view,
      // so the stock progress bar would fight it.
      progressBarColor: Colors.transparent,
      relatedJs: kIsWeb
          ? '${_utils.injectedJS(_id, 'flutter-3d-controller')}\n$_stageJs'
          : '$kCustomEvaluateJs\n$_stageJs',
      interactionPrompt: InteractionPrompt.none,
      // Off, and it has to stay off. The package's interceptor is a second
      // <model-viewer> — `cloneNode(true)` of this one, the whole yard loaded
      // again — laid over it at opacity 0 to take the touches, with its
      // camera copied across on every move. model-viewer still counts it as
      // on screen, so a drag drew the yard twice a frame, and with two
      // viewers visible every frame of this one went out through a 2D canvas
      // copy instead of straight from WebGL. Touches go to this element
      // itself instead.
      activeGestureInterceptor: false,
      cameraControls: true,
      // `pan-y`, model-viewer's default, gives the page a one-finger vertical
      // drag and leaves only horizontal drags to the camera. Nothing here
      // scrolls, so the camera takes both axes.
      touchAction: TouchAction.none,
      // Orbit and zoom only: the aim point belongs to the screen's rig.
      disablePan: true,
      ar: false,
      autoPlay: false,
      autoRotate: false,
      debugLogging: false,
      disableTap: true,
      minCameraOrbit: widget.camera.minOrbit,
      maxCameraOrbit: widget.camera.maxOrbit,
      cameraTarget: widget.camera.target,
      cameraOrbit: widget.camera.orbit,
      environmentImage: widget.rendering.environmentImage,
      exposure: widget.rendering.exposure,
      onProgress: widget.onProgress,
      onLoad: (modelAddress) {
        widget.controller.onModelLoaded.value = true;
        widget.onLoad?.call(modelAddress);
      },
      onError: (error) {
        widget.controller.onModelLoaded.value = false;
        widget.onError?.call(error);
      },
      onWebViewCreated: kIsWeb
          ? null
          : (webViewController) {
              // false: no interceptor for the camera calls to re-sync; see
              // activeGestureInterceptor above.
              _adopt(IFlutter3DDatasource(_id, webViewController, false));
              _webView = webViewController;
              webViewController.addJavaScriptHandler(
                handlerName: 'hcsHorseTap',
                callback: (args) {
                  final bay = args.isEmpty ? null : args.first;
                  if (bay is num) _onHorseTap(bay.toInt());
                },
              );
              webViewController.addJavaScriptHandler(
                handlerName: 'hcsIdleLoop',
                callback: (args) {
                  final bay = args.isEmpty ? null : args.first;
                  if (bay is num) _onIdleLoop(bay.toInt());
                },
              );
            },
    );
    if (kIsWeb) return viewer;
    final page = StablePage(viewer: viewer);
    if (!_tapsFromApp) return page;
    return Listener(
      behavior: HitTestBehavior.translucent,
      onPointerDown: _onPointerDown,
      onPointerUp: _onPointerUp,
      onPointerCancel: _onPointerCancel,
      child: page,
    );
  }
}
