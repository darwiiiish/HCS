import '../models/horse.dart';

/// The stall-camera stills that stand in for a horse's camera until the
/// club's streams are wired to the app: tool/render_stall_cameras.py renders
/// each bay of the ring from the .blend, and each bay's horse wears one
/// coat, so a horse is shown through the bay whose horse wears its coat.
extension StallCamera on Horse {
  String get liveFrame =>
      'assets/images/stalls/bay${coatPreset.homeBay}_live.jpg';

  String get clipFrame =>
      'assets/images/stalls/bay${coatPreset.homeBay}_clip.jpg';
}
