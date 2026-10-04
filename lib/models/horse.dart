/// One bay of the stable ring, as shown on the horse selection screen.
///
/// The 3D model in `assets/models/horse_stable_ring.glb` carries exactly
/// [Stall.count] stall units, placed evenly around a circle, so a stall's
/// index here is also its position on that ring: stall 0 sits on the +Z axis
/// and each following stall is another [Stall.degreesApart] around it.
class Stall {
  const Stall({required this.index, this.horse});

  /// Number of stall units modelled in the ring GLB.
  static const int count = 6;

  /// Angular spacing between neighbouring stalls, in degrees.
  static const double degreesApart = 360 / count;

  /// 0-based position around the ring.
  final int index;

  /// The member's horse living in this stall, or null if the bay is vacant.
  final Horse? horse;

  bool get isVacant => horse == null;

  /// Human-facing bay number, as painted on a real stable door.
  String get plate => 'BAY ${(index + 1).toString().padLeft(2, '0')}';

  /// Name of this bay's idle animation inside the ring GLB — a minute of
  /// breathing, ear flicks, head movement and tail swish that loops back on
  /// itself, split per bay from the .blend's Idle_Loop action.
  ///
  /// `tool/build_stable_ring.py` emits one clip per *occupied* bay, named by
  /// the bay's 1-based plate number, precisely so that only the horse being
  /// looked at has to move. A vacant bay has no such clip.
  /// test/stable_asset_test.dart keeps this and the asset in step.
  String get idleClip => 'Horse_Idle_Bay${index + 1}';

  /// Name of this bay's greeting inside the ring GLB — nine seconds of the
  /// horse stepping up to the door, neighing and nodding at its owner, played
  /// once when the bay is brought to the front and then handed back to
  /// [idleClip]. Split per bay from the .blend's Greeting_Owner action by the
  /// same script, for the same reason.
  String get greetingClip => 'Horse_Greeting_Bay${index + 1}';

  /// Name of this bay's nudge inside the ring GLB — two seconds of the horse
  /// answering a touch with a snort, played once when the member taps the
  /// horse and then handed back to [idleClip]. Split per bay from the
  /// .blend's Nudge action by the same script, for the same reason.
  String get nudgeClip => 'Horse_Nudge_Bay${index + 1}';

  /// Name of this bay's rear-up inside the ring GLB — two seconds of the
  /// horse rising onto its hind legs with a neigh, played once in place of a
  /// nudge when the member double-taps the horse or taps it a third time
  /// running, then handed back to [idleClip]. Split per bay from the .blend's
  /// Rear_Up action by the same script, for the same reason.
  String get rearUpClip => 'Horse_RearUp_Bay${index + 1}';
}

/// A horse belonging to the signed-in member.
class Horse {
  const Horse({
    required this.name,
    required this.breed,
    required this.age,
    required this.height,
    required this.discipline,
    required this.coat,
    required this.lineage,
    required this.status,
  });

  final String name;
  final String breed;

  /// Age in years.
  final int age;

  /// Height at the withers, in hands.
  final double height;

  final String discipline;
  final String coat;

  /// The strain or sire line the horse is registered under, as its
  /// reports folio heads it.
  final String lineage;

  final HorseStatus status;
}

/// What the horse is currently doing, which drives the colour of the status
/// chip on the selection card.
enum HorseStatus {
  stabled('Stabled'),
  training('In Training'),
  turnedOut('Turned Out'),
  veterinary('Veterinary');

  const HorseStatus(this.label);

  final String label;
}
