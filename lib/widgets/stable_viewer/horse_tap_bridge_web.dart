import 'dart:js_interop';
import 'dart:js_interop_unsafe';

/// Hangs [onTap] on the page as `window[name]`, which the stage script calls
/// with the bay number of a tapped horse. On the web the viewer is part of the
/// app's own page, so a plain function is all the bridge there is.
void listenForHorseTaps(String name, void Function(int bay) onTap) {
  globalContext.setProperty(
    name.toJS,
    ((JSNumber bay) => onTap(bay.toDartInt)).toJS,
  );
}

void stopListeningForHorseTaps(String name) {
  globalContext.delete(name.toJS);
}
