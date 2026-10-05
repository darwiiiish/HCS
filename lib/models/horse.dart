/// One of the six bays modelled in `assets/models/horse_stable_ring.glb`,
/// placed evenly around a circle: a bay's index is also its position on that
/// ring. Bay 0 sits on the +Z axis and each following bay is another
/// [RingBay.degreesApart] round it.
///
/// The ring is scenery, not the member's stable. However many horses a
/// member has, the selection screen shows them one at a time, turning the
/// next bay to the front and dressing its horse in the coat of whichever of
/// the member's horses comes next (see [HorseCoat]). So a bay says which
/// stall of the 3D model is in front, and never whose horse is in it.
class RingBay {
  const RingBay(this.index)
    : assert(index >= 0 && index < count, 'bay $index is not on the ring');

  /// The bay a running count of turns (which may be negative or run past
  /// [count]) has brought to the front.
  factory RingBay.afterTurns(int turns) => RingBay(turns % count);

  /// Number of stall units modelled in the ring GLB.
  static const int count = 6;

  /// Angular spacing between neighbouring bays, in degrees.
  static const double degreesApart = 360 / count;

  /// 0-based position around the ring.
  final int index;

  /// 1-based, as the GLB's node and clip names number the bays.
  int get number => index + 1;

  /// Name of this bay's idle animation inside the ring GLB — a minute of
  /// breathing, ear flicks, head movement and tail swish that loops back on
  /// itself, split per bay from the .blend's Idle_Loop action.
  ///
  /// `tool/build_stable_ring.py` emits one clip per bay, named by the bay's
  /// 1-based number, precisely so that only the horse being looked at has to
  /// move. test/stable_asset_test.dart keeps this and the asset in step.
  String get idleClip => 'Horse_Idle_Bay$number';

  /// Name of this bay's greeting inside the ring GLB — nine seconds of the
  /// horse stepping up to the door, neighing and nodding at its owner, played
  /// once when the bay is brought to the front and then handed back to
  /// [idleClip]. Split per bay from the .blend's Greeting_Owner action by the
  /// same script, for the same reason.
  String get greetingClip => 'Horse_Greeting_Bay$number';

  /// Name of this bay's nudge inside the ring GLB — two seconds of the horse
  /// answering a touch with a snort, played once when the member taps the
  /// horse and then handed back to [idleClip]. Split per bay from the
  /// .blend's Nudge action by the same script, for the same reason.
  String get nudgeClip => 'Horse_Nudge_Bay$number';

  /// Name of this bay's rear-up inside the ring GLB — two seconds of the
  /// horse rising onto its hind legs with a neigh, played once in place of a
  /// nudge when the member double-taps the horse or taps it a third time
  /// running, then handed back to [idleClip]. Split per bay from the
  /// .blend's Rear_Up action by the same script, for the same reason.
  String get rearUpClip => 'Horse_RearUp_Bay$number';

  @override
  bool operator ==(Object other) => other is RingBay && other.index == index;

  @override
  int get hashCode => index.hashCode;
}

/// The coats the ring GLB carries, one per bay as the artist built it. Every
/// horse in the model shares one mesh, so any bay's horse can wear any coat:
/// the stage swaps the material onto whichever bay is in front.
///
/// The API's `coatPreset` is one of these [apiName]s; an admin picks it for
/// each horse.
enum HorseCoat {
  black('black', 'Horse_Mobile_Mat', 1),
  chestnut('chestnut', 'Horse_Chestnut_Mat', 2),
  pinto('pinto', 'Horse_Pinto_Mat', 3),
  dappleGrey('dapple_grey', 'Horse_DappleGrey_Mat', 4),
  grey('grey', 'Horse_White_Mat', 5),
  bay('bay', 'Horse_Bay_Mat', 6);

  const HorseCoat(this.apiName, this.material, this.homeBay);

  /// How the API spells it.
  final String apiName;

  /// The coat's material in the ring GLB.
  final String material;

  /// The bay (1-based) whose horse the artist built in this coat, and so
  /// whose stall-camera stills show a horse wearing it.
  final int homeBay;

  static HorseCoat fromApi(String? name) => values.firstWhere(
    (coat) => coat.apiName == name,
    orElse: () => HorseCoat.bay,
  );
}

/// A horse belonging to the signed-in member.
class Horse {
  const Horse({
    required this.id,
    required this.name,
    required this.breed,
    required this.age,
    required this.height,
    required this.discipline,
    required this.coat,
    required this.coatPreset,
    required this.lineage,
    required this.status,
    this.stallCode,
    this.cameraCount = 0,
  });

  factory Horse.fromJson(Map<String, dynamic> json) {
    final stall = json['stall'] as Map<String, dynamic>?;
    return Horse(
      id: json['id'] as String,
      name: json['name'] as String,
      breed: json['breed'] as String,
      age: (json['age'] as num).toInt(),
      height: (json['heightHands'] as num).toDouble(),
      discipline: json['discipline'] as String,
      coat: json['coat'] as String,
      coatPreset: HorseCoat.fromApi(json['coatPreset'] as String?),
      lineage: json['lineage'] as String? ?? '',
      status: HorseStatus.fromApi(json['status'] as String?),
      stallCode: stall?['code'] as String?,
      cameraCount: (stall?['cameras'] as num?)?.toInt() ?? 0,
    );
  }

  final String id;
  final String name;
  final String breed;

  /// Age in years.
  final int age;

  /// Height at the withers, in hands.
  final double height;

  final String discipline;

  /// The coat as people describe it, e.g. "Dapple grey".
  final String coat;

  /// Which of the 3D model's coats the horse is drawn in.
  final HorseCoat coatPreset;

  /// The strain or sire line the horse is registered under, as its
  /// reports folio heads it.
  final String lineage;

  final HorseStatus status;

  /// The club stall the horse stands in, e.g. "A-12"; null if it has none.
  final String? stallCode;

  /// How many of its stall's cameras can be watched live; see
  /// [StableRepository.camerasFor].
  final int cameraCount;

  /// Where the horse is, as it is painted on a stable door.
  String get plate =>
      stallCode == null ? 'NO STALL' : 'BAY ${stallCode!.toUpperCase()}';

  @override
  bool operator ==(Object other) =>
      other is Horse &&
      other.id == id &&
      other.name == name &&
      other.breed == breed &&
      other.age == age &&
      other.height == height &&
      other.discipline == discipline &&
      other.coat == coat &&
      other.coatPreset == coatPreset &&
      other.lineage == lineage &&
      other.status == status &&
      other.stallCode == stallCode &&
      other.cameraCount == cameraCount;

  @override
  int get hashCode => Object.hash(
    id,
    name,
    breed,
    age,
    height,
    discipline,
    coat,
    coatPreset,
    lineage,
    status,
    stallCode,
    cameraCount,
  );
}

/// What the horse is currently doing, which drives the colour of the status
/// chip on the selection card.
enum HorseStatus {
  stabled('Stabled', 'stabled'),
  training('In Training', 'training'),
  turnedOut('Turned Out', 'turned_out'),
  veterinary('Veterinary', 'veterinary');

  const HorseStatus(this.label, this.apiName);

  final String label;

  /// How the API spells it.
  final String apiName;

  static HorseStatus fromApi(String? name) => values.firstWhere(
    (status) => status.apiName == name,
    orElse: () => HorseStatus.stabled,
  );
}
