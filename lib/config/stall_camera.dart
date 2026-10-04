import '../models/horse.dart';

/// Where each bay's stall-camera stills live; see
/// tool/render_stall_cameras.py.
extension StallCamera on Stall {
  String get liveFrame => 'assets/images/stalls/bay${index + 1}_live.jpg';
  String get clipFrame => 'assets/images/stalls/bay${index + 1}_clip.jpg';
}
