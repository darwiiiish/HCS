import '../../models/horse.dart';

/// The member's stable, laid out onto the six bays of the ring.
///
/// Placeholder roster until the member's real string is fetched from the
/// club's API. It follows the .blend: every bay there has a horse in it, and
/// each entry's coat is the coat of the horse standing in that bay in
/// `assets/models/horse_stable_ring.glb` (bay 1 the Midnight black, then the
/// chestnut, the pinto, the dapple grey, the white grey and the bay), so the
/// card never names a horse the stage is not showing.
const List<Stall> kMemberStalls = [
  Stall(
    index: 0,
    horse: Horse(
      name: 'Obsidian Crown',
      breed: 'Friesian',
      age: 9,
      height: 16.3,
      discipline: 'Show Jumping',
      coat: 'Raven black',
      lineage: 'Friesch Stamboek',
      status: HorseStatus.training,
    ),
  ),
  Stall(
    index: 1,
    horse: Horse(
      name: 'Saffron',
      breed: 'Thoroughbred',
      age: 8,
      height: 16.1,
      discipline: 'Eventing',
      coat: 'Chestnut',
      lineage: 'Northern Dancer',
      status: HorseStatus.stabled,
    ),
  ),
  Stall(
    index: 2,
    horse: Horse(
      name: 'Cordoba',
      breed: 'American Paint Horse',
      age: 6,
      height: 15.2,
      discipline: 'Trail Riding',
      coat: 'Pinto',
      lineage: 'Tobiano Line',
      status: HorseStatus.turnedOut,
    ),
  ),
  Stall(
    index: 3,
    horse: Horse(
      name: 'Seraphine',
      breed: 'Pure Spanish Andalusian',
      age: 5,
      height: 15.3,
      discipline: 'Classical Dressage',
      coat: 'Dapple grey',
      lineage: 'Cartujano',
      status: HorseStatus.turnedOut,
    ),
  ),
  Stall(
    index: 4,
    horse: Horse(
      name: 'Marzouk',
      breed: 'Straight Egyptian Arabian',
      age: 7,
      height: 15.2,
      discipline: 'Dressage',
      coat: 'Grey',
      lineage: 'Al-Khamis',
      status: HorseStatus.stabled,
    ),
  ),
  Stall(
    index: 5,
    horse: Horse(
      name: 'Qasim',
      breed: 'Arabian',
      age: 11,
      height: 15.1,
      discipline: 'Endurance',
      coat: 'Bay',
      lineage: 'Kuhaylan',
      status: HorseStatus.veterinary,
    ),
  ),
];
