// ignore_for_file: implementation_imports

import 'package:flutter/widgets.dart';
import 'package:flutter_3d_controller/src/core/modules/model_viewer/model_viewer.dart';

/// Without dart:io there is no loopback server to serve the page from, and
/// nothing to serve it to: the web builds the package's own [ModelViewer].
class StablePage extends StatelessWidget {
  const StablePage({super.key, required this.viewer});

  final ModelViewer viewer;

  @override
  Widget build(BuildContext context) => throw UnsupportedError(
    'StablePage is the phone webview; see StableViewer',
  );
}
