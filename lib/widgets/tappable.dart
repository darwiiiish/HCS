import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';

/// The smallest a tap target is laid out, whatever is drawn in it: 48dp,
/// Android's minimum and over iOS's 44pt.
const double kMinTapTarget = 48;

/// What every custom-drawn button in the app is built on, so they all behave
/// like buttons: read out as one, reachable and pressable from a keyboard or
/// switch, dimmed under a finger, and never smaller to hit than
/// [kMinTapTarget], however small [child] is drawn.
///
/// The target is grown the way Material grows its own buttons: [child] keeps
/// its size and sits in the middle of the larger box, and a tap anywhere in
/// that box lands on it. The box takes up layout room, so a screen putting a
/// small button somewhere exact trims its own padding by the difference.
class Tappable extends StatefulWidget {
  const Tappable({
    super.key,
    required this.onTap,
    required this.child,
    this.label,
    this.minSize = const Size.square(kMinTapTarget),
  });

  /// Null disables it.
  final VoidCallback? onTap;
  final Widget child;

  /// What a screen reader calls it. Without one it reads out [child]'s text.
  final String? label;

  /// The smallest box it is laid out in.
  final Size minSize;

  @override
  State<Tappable> createState() => _TappableState();
}

class _TappableState extends State<Tappable> {
  bool _pressed = false;
  bool _focused = false;

  void _setPressed(bool pressed) {
    if (_pressed != pressed) setState(() => _pressed = pressed);
  }

  @override
  Widget build(BuildContext context) {
    final onTap = widget.onTap;
    final enabled = onTap != null;
    return _TapTargetPadding(
      minSize: widget.minSize,
      child: Semantics(
        button: true,
        enabled: enabled,
        label: widget.label,
        child: FocusableActionDetector(
          enabled: enabled,
          onShowFocusHighlight: (focused) => setState(() => _focused = focused),
          actions: {
            ActivateIntent: CallbackAction<ActivateIntent>(
              onInvoke: (_) => onTap?.call(),
            ),
          },
          child: GestureDetector(
            behavior: HitTestBehavior.opaque,
            onTap: onTap,
            onTapDown: enabled ? (_) => _setPressed(true) : null,
            onTapUp: enabled ? (_) => _setPressed(false) : null,
            onTapCancel: enabled ? () => _setPressed(false) : null,
            child: AnimatedOpacity(
              duration: Duration(milliseconds: _pressed ? 40 : 160),
              opacity: _pressed ? 0.6 : (_focused ? 0.8 : 1),
              child: widget.child,
            ),
          ),
        ),
      ),
    );
  }
}

/// Lays [child] out at its own size in a box at least [minSize], centred, and
/// sends a tap anywhere in the box to [child]'s centre.
class _TapTargetPadding extends SingleChildRenderObjectWidget {
  const _TapTargetPadding({required this.minSize, super.child});

  final Size minSize;

  @override
  RenderObject createRenderObject(BuildContext context) =>
      _RenderTapTargetPadding(minSize);

  @override
  void updateRenderObject(
    BuildContext context,
    _RenderTapTargetPadding renderObject,
  ) {
    renderObject.minSize = minSize;
  }
}

class _RenderTapTargetPadding extends RenderShiftedBox {
  _RenderTapTargetPadding(this._minSize) : super(null);

  Size _minSize;
  Size get minSize => _minSize;
  set minSize(Size value) {
    if (_minSize == value) return;
    _minSize = value;
    markNeedsLayout();
  }

  Size _sizeFor(Size childSize, BoxConstraints constraints) =>
      constraints.constrain(
        Size(
          math.max(childSize.width, minSize.width),
          math.max(childSize.height, minSize.height),
        ),
      );

  @override
  double computeMinIntrinsicWidth(double height) =>
      math.max(child?.getMinIntrinsicWidth(height) ?? 0, minSize.width);

  @override
  double computeMaxIntrinsicWidth(double height) =>
      math.max(child?.getMaxIntrinsicWidth(height) ?? 0, minSize.width);

  @override
  double computeMinIntrinsicHeight(double width) =>
      math.max(child?.getMinIntrinsicHeight(width) ?? 0, minSize.height);

  @override
  double computeMaxIntrinsicHeight(double width) =>
      math.max(child?.getMaxIntrinsicHeight(width) ?? 0, minSize.height);

  @override
  Size computeDryLayout(BoxConstraints constraints) {
    final child = this.child;
    if (child == null) return constraints.constrain(minSize);
    return _sizeFor(child.getDryLayout(constraints.loosen()), constraints);
  }

  @override
  void performLayout() {
    final child = this.child;
    if (child == null) {
      size = constraints.constrain(minSize);
      return;
    }
    child.layout(constraints.loosen(), parentUsesSize: true);
    size = _sizeFor(child.size, constraints);
    (child.parentData! as BoxParentData).offset = Alignment.center.alongOffset(
      size - child.size as Offset,
    );
  }

  @override
  bool hitTest(BoxHitTestResult result, {required Offset position}) {
    if (super.hitTest(result, position: position)) return true;
    final child = this.child;
    if (child == null || !size.contains(position)) return false;
    final centre = child.size.center(Offset.zero);
    return result.addWithRawTransform(
      transform: MatrixUtils.forceToPoint(centre),
      position: centre,
      hitTest: (result, position) => child.hitTest(result, position: centre),
    );
  }
}
