import 'package:flutter/material.dart';
import 'package:flutter_3d_controller/flutter_3d_controller.dart';

/// Stands in for the stable's 3D viewer, which cannot build under
/// `flutter_test` because no `InAppWebViewPlatform` implementation is
/// registered there. Pass [fakeStableViewer] as a `StableViewerBuilder`.
///
/// It reproduces the one behaviour the screen depends on: the real viewer
/// flips `controller.onModelLoaded` before invoking `onLoad`, and without
/// that flag every controller call throws instead of quietly no-opping.
/// With [fails] it never loads, as a phone that cannot draw the yard.
class FakeStableViewer extends StatefulWidget {
  const FakeStableViewer({
    super.key,
    required this.controller,
    required this.onLoad,
    this.fails = false,
  });

  final Flutter3DController controller;
  final void Function(String modelAddress) onLoad;
  final bool fails;

  @override
  State<FakeStableViewer> createState() => _FakeStableViewerState();
}

class _FakeStableViewerState extends State<FakeStableViewer> {
  @override
  void initState() {
    super.initState();
    if (widget.fails) return;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      widget.controller.onModelLoaded.value = true;
      widget.onLoad('fake://horse_stable_ring.glb');
    });
  }

  @override
  Widget build(BuildContext context) {
    // The real viewer swallows drags on the stage and orbits the camera with
    // them; nothing here needs to stand in for that, so this only has to fill
    // the stage.
    return const SizedBox.expand();
  }
}

/// A `StableViewerBuilder` for [FakeStableViewer].
Widget fakeStableViewer(
  BuildContext context, {
  required Flutter3DController controller,
  required void Function(String modelAddress) onLoad,
  required void Function(double progress) onProgress,
}) => FakeStableViewer(controller: controller, onLoad: onLoad);

/// A `StableViewerBuilder` for a yard that never loads.
Widget failingStableViewer(
  BuildContext context, {
  required Flutter3DController controller,
  required void Function(String modelAddress) onLoad,
  required void Function(double progress) onProgress,
}) => FakeStableViewer(controller: controller, onLoad: onLoad, fails: true);
