import 'package:hcs_app/models/horse_report.dart';

/// The folio for one horse, newest first, running back [days] days from
/// [today].
///
/// The same folio for every horse, as with [kFixtureHorseDay]. Two weeks of
/// days repeat back through it: the latest week averages 95.8%, the one
/// before it 94.6%, and the first entry is the day [kFixtureHorseDay] shows,
/// figure for figure, so the folio's "today" agrees with the dashboard.
List<DailyReport> fixtureFolio(DateTime today, {int days = 60}) {
  final midnight = DateTime(today.year, today.month, today.day);
  return [
    for (var i = 0; i < days; i++)
      _kFortnight[i % _kFortnight.length].on(
        // Built from the calendar date rather than by subtracting hours, so
        // a clock change never lands two reports on one day.
        DateTime(midnight.year, midnight.month, midnight.day - i),
      ),
  ];
}

/// A day of the fixture folio before it is given a date.
class _Day {
  const _Day({
    required this.title,
    required this.mood,
    required this.wellness,
    required this.litres,
    required this.kilograms,
    required this.eaten,
    required this.activeHours,
    this.careVisits = 5,
    this.drinkingSeconds = 540,
    this.eatingSeconds = 3600,
    required this.moments,
    this.videos = const [],
  });

  final String title;
  final String mood;
  final double wellness;
  final double litres;
  final double kilograms;
  final double eaten;
  final double activeHours;
  final int careVisits;
  final int drinkingSeconds;
  final int eatingSeconds;
  final List<_Moment> moments;
  final List<_Video> videos;

  DailyReport on(DateTime date) => DailyReport(
    date: date,
    title: title,
    mood: mood,
    wellness: wellness,
    litres: litres,
    litresTarget: 38.5,
    kilograms: kilograms,
    drinkingSeconds: drinkingSeconds,
    drinks: 5,
    eatingSeconds: eatingSeconds,
    meals: 3,
    eaten: eaten,
    activeHours: activeHours,
    activeGoalHours: 4,
    careVisits: careVisits,
    careScheduled: 5,
    moments: [for (final m in moments) m.on(date)],
    videos: [for (final v in videos) v.on(date)],
  );
}

/// A video of the fixture folio before it is given a date.
class _Video {
  const _Video(this.kind, this.hour, this.minute, this.seconds, this.file);

  final ReportVideoKind kind;
  final int hour;
  final int minute;
  final int? seconds;
  final String file;

  ReportVideo on(DateTime date) => ReportVideo(
    kind: kind,
    at: DateTime(date.year, date.month, date.day, hour, minute),
    seconds: seconds,
    url: '/recordings/$file?exp=1&sig=s',
  );
}

/// A moment of the fixture folio before it is given a date.
class _Moment {
  const _Moment(this.hour, this.minute, this.place, this.title);

  final int hour;
  final int minute;
  final String place;
  final String title;

  ReportMoment on(DateTime date) => ReportMoment(
    at: DateTime(date.year, date.month, date.day, hour, minute),
    place: place,
    title: title,
  );
}

/// Newest first. The first day is [kFixtureHorseDay]: 8m 47s at the waterer
/// over its five drinks, 1h 1m at the feeder over its three meals, 250
/// minutes on the move and five care visits, with the videos its camera kept.
const List<_Day> _kFortnight = [
  _Day(
    title: 'Vibrant & Calm',
    mood: 'vibrant, calm, and in peak form',
    wellness: 0.96,
    litres: 36.0,
    kilograms: 9.1,
    eaten: 0.98,
    activeHours: 250 / 60,
    drinkingSeconds: 527,
    eatingSeconds: 3660,
    moments: [
      _Moment(9, 0, 'Meadow Paddock', 'Morning Paddock Turnout'),
      _Moment(12, 30, 'Smart Stable', 'Midday Nutrition & Rest'),
    ],
    videos: [
      _Video(ReportVideoKind.drinking, 8, 30, 80, 'cam-0830-water.mp4'),
      _Video(ReportVideoKind.out, 9, 0, 9000, 'cam-9-away.mp4'),
      _Video(ReportVideoKind.back, 11, 30, null, 'cam-9-away-returnClip.mp4'),
      _Video(ReportVideoKind.eating, 12, 30, 1680, 'cam-1230-feed.mp4'),
      _Video(ReportVideoKind.care, 13, 30, 1320, 'cam-1330-care.mp4'),
      _Video(ReportVideoKind.drinking, 14, 22, 105, 'cam-1422-water.mp4'),
    ],
  ),
  _Day(
    title: 'Canter & High Energy',
    mood: 'full of running and eager on the track',
    wellness: 0.95,
    litres: 39.4,
    kilograms: 9.8,
    eaten: 0.96,
    activeHours: 5.1,
    moments: [
      _Moment(10, 15, 'Schooling Ring', 'Canter Sets'),
      _Moment(20, 40, 'Night Track', 'Floodlit Gallop'),
    ],
  ),
  _Day(
    title: 'Deep Rest & Cadence',
    mood: 'deeply rested and quiet in the box',
    wellness: 0.97,
    litres: 34.8,
    kilograms: 8.7,
    eaten: 0.99,
    activeHours: 2.2,
    moments: [
      _Moment(11, 5, 'Smart Stable', 'Long Lie-Down'),
      _Moment(16, 30, 'Smart Stable', 'Evening Hay Net'),
    ],
  ),
  _Day(
    title: 'Light Training & Grooming',
    mood: 'supple, settled and well groomed',
    wellness: 0.94,
    litres: 37.1,
    kilograms: 9.0,
    eaten: 0.94,
    activeHours: 3.4,
    moments: [
      _Moment(8, 45, 'Arena', 'Warmup Circuit'),
      _Moment(14, 10, 'Grooming Bay', 'Full Groom & Mane Pull'),
    ],
  ),
  _Day(
    title: 'Paddock Liberty & Sunlight',
    mood: 'bright and carefree out in the sun',
    wellness: 0.96,
    litres: 38.2,
    kilograms: 9.4,
    eaten: 0.97,
    activeHours: 5.6,
    careVisits: 4,
    moments: [
      _Moment(9, 30, 'Meadow Paddock', 'Liberty in the Pasture'),
      _Moment(15, 50, 'Meadow Paddock', 'A Roll in the Sun'),
    ],
  ),
  _Day(
    title: 'Farrier Visit & Stretch',
    mood: 'comfortable in new shoes and loose through the back',
    wellness: 0.962,
    litres: 35.5,
    kilograms: 8.9,
    eaten: 0.97,
    activeHours: 3.0,
    moments: [
      _Moment(10, 0, 'Forge', 'Farrier Visit'),
      _Moment(15, 20, 'Arena', 'Stretching on the Lunge'),
    ],
  ),
  _Day(
    title: 'Schooling & Settled Appetite',
    mood: 'attentive in schooling and cleared the manger',
    wellness: 0.964,
    litres: 36.9,
    kilograms: 9.6,
    eaten: 1.0,
    activeHours: 3.8,
    moments: [
      _Moment(9, 15, 'Arena', 'Flatwork Session'),
      _Moment(18, 5, 'Smart Stable', 'Clean Manger'),
    ],
  ),
  _Day(
    title: 'Long Walk & Easy Breathing',
    mood: 'relaxed and easy-breathing out on the trail',
    wellness: 0.95,
    litres: 37.6,
    kilograms: 9.2,
    eaten: 0.95,
    activeHours: 4.4,
    moments: [
      _Moment(8, 20, 'Hacking Trail', 'Long Walk Out'),
      _Moment(13, 40, 'Wash Bay', 'Cool-Down Hose'),
    ],
  ),
  _Day(
    title: 'Restless Evening',
    mood: 'a little unsettled, pacing late in the box',
    wellness: 0.92,
    litres: 31.2,
    kilograms: 7.6,
    eaten: 0.86,
    activeHours: 2.9,
    careVisits: 4,
    moments: [
      _Moment(17, 30, 'Smart Stable', 'Pacing the Box'),
      _Moment(19, 10, 'Smart Stable', 'Groom Settles Him'),
    ],
  ),
  _Day(
    title: 'Dressage Test & Focus',
    mood: 'focused and soft through the dressage test',
    wellness: 0.96,
    litres: 36.3,
    kilograms: 9.3,
    eaten: 0.97,
    activeHours: 3.6,
    moments: [
      _Moment(10, 30, 'Dressage Arena', 'Collected Trot'),
      _Moment(11, 10, 'Dressage Arena', 'Final Halt & Salute'),
    ],
  ),
  _Day(
    title: 'Hoof Care & Turnout',
    mood: 'sound on clean legs after hoof care',
    wellness: 0.94,
    litres: 35.0,
    kilograms: 9.0,
    eaten: 0.93,
    activeHours: 4.8,
    moments: [
      _Moment(8, 10, 'Grooming Bay', 'Hoof Pick & Coronet Check'),
      _Moment(11, 45, 'Meadow Paddock', 'Afternoon Turnout'),
    ],
  ),
  _Day(
    title: 'Hill Work & Hydration',
    mood: 'strong on the hills and drinking well',
    wellness: 0.95,
    litres: 41.3,
    kilograms: 9.9,
    eaten: 0.95,
    activeHours: 4.1,
    moments: [
      _Moment(9, 40, 'Hill Track', 'Gradient Intervals'),
      _Moment(12, 20, 'Smart Stable', 'Long Drink at the Waterer'),
    ],
  ),
  _Day(
    title: 'Rain Day in the Box',
    mood: 'content to rest indoors through the rain',
    wellness: 0.93,
    litres: 32.7,
    kilograms: 9.5,
    eaten: 0.99,
    activeHours: 1.6,
    moments: [
      _Moment(10, 50, 'Smart Stable', 'Watching the Rain'),
      _Moment(15, 15, 'Smart Stable', 'Hay Net Emptied'),
    ],
  ),
  _Day(
    title: 'Vet Check & Clear Bill',
    mood: 'sound and clear at the vet check',
    wellness: 0.972,
    litres: 36.4,
    kilograms: 9.2,
    eaten: 0.98,
    activeHours: 2.7,
    moments: [
      _Moment(9, 0, 'Vet Bay', 'Routine Examination'),
      _Moment(9, 35, 'Arena', 'Trot-Up on the Lunge'),
    ],
  ),
];
