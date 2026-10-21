import 'package:hcs_app/models/horse_day.dart';

/// The day every fixture horse has had, laid out to agree with itself: the stall
/// pacing in [activity] is the standing spell in [behaviour], nothing is
/// logged after the horse lay down, and the drinks and feeds come to 94% of a
/// day's 6 minutes of drinking (5m 38s) and 98% of its 5 hours of eating
/// (4h 54m).
final HorseDay kFixtureHorseDay = HorseDay(
  // The average of the four figures below, as the API reckons it.
  wellness: 0.96,
  hydration: Hydration(
    events: [
      DrinkEvent(at: _at(14, 22), seconds: 70, clip: 'cam-1422-water.mp4'),
      DrinkEvent(at: _at(13, 5), seconds: 75, clip: 'cam-1305-water.mp4'),
      DrinkEvent(at: _at(11, 15), seconds: 80, clip: 'cam-1115-water.mp4'),
      DrinkEvent(at: _at(8, 30), seconds: 55, clip: 'cam-0830-water.mp4'),
      // Before the camera kept clips.
      DrinkEvent(at: _at(6, 5), seconds: 58),
    ],
  ),
  nutrition: Nutrition(
    feeds: [
      FeedEvent(
        name: 'Evening Flake',
        at: _at(15, 25),
        minutes: 15,
        clip: 'cam-1525-feed.mp4',
      ),
      FeedEvent(
        name: 'Midday Hay',
        at: _at(12, 30),
        minutes: 150,
        clip: 'cam-1230-feed.mp4',
      ),
      FeedEvent(name: 'Morning Mash', at: _at(7, 15), minutes: 129),
    ],
  ),
  activity: Activity(
    score: 0.92,
    goalHours: 4,
    sessions: [
      ActivitySession(
        name: 'Stall Pacing',
        at: _at(14, 10),
        minutes: 100,
        place: ActivityPlace.stall,
      ),
      ActivitySession(
        name: 'Paddock Free Roam',
        at: _at(9, 0),
        minutes: 150,
        place: ActivityPlace.paddock,
      ),
    ],
  ),
  care: DailyCare(
    groom: 'Antoine L.',
    scheduled: 5,
    entries: [
      CareEntry(
        task: 'Evening Hay & Blanket Fitting',
        note: 'Medium thermal turnout secured',
        at: _at(15, 20),
        minutes: 14,
        clip: 'cam-1520-care.mp4',
      ),
      CareEntry(
        task: 'Hoof Pick & Coronet Check',
        note: 'Shoes firmly seated, no digital pulse',
        at: _at(13, 30),
        minutes: 22,
        clip: 'cam-1330-care.mp4',
      ),
      CareEntry(
        task: 'Curry Comb & Mane Detangling',
        note: 'Coat brushed to a high sheen',
        at: _at(11, 0),
        minutes: 28,
        clip: 'cam-1100-care.mp4',
      ),
      CareEntry(
        task: 'Morning Mash & Water Check',
        note: 'Waterer flow tested and clear',
        at: _at(7, 10),
        minutes: 12,
        clip: 'cam-0710-care.mp4',
      ),
      CareEntry(
        task: 'Muck-Out & Fresh Bedding',
        note: 'Straw laid deep along the walls',
        at: _at(6, 40),
        minutes: 26,
      ),
    ],
  ),
  behaviour: [
    Posture(kind: PostureKind.standing, at: _at(14, 10), minutes: 100),
    Posture(kind: PostureKind.rolling, at: _at(15, 50), minutes: 8),
    Posture(kind: PostureKind.lyingDown, at: _at(16, 0)),
  ],
  // The day one thing at a time: out to the paddock and back in, the drink
  // at 14:22 and the evening flake cutting into the standing spell, and the
  // horse lying down at 16:00.
  timeline: [
    TimelineEntry(kind: BehaviourKind.out, at: _at(9, 0), seconds: 9000),
    TimelineEntry(kind: BehaviourKind.back, at: _at(11, 30), seconds: 0),
    TimelineEntry(
      kind: BehaviourKind.standing,
      at: _at(11, 30),
      seconds: 10320,
    ),
    TimelineEntry(
      kind: BehaviourKind.drinking,
      at: _at(14, 22),
      seconds: 105,
      clip: 'cam-1422-water.mp4',
    ),
    TimelineEntry(kind: BehaviourKind.standing, at: _at(14, 24), seconds: 3660),
    TimelineEntry(
      kind: BehaviourKind.eating,
      at: _at(15, 25),
      seconds: 900,
      clip: 'cam-1525-feed.mp4',
    ),
    TimelineEntry(kind: BehaviourKind.standing, at: _at(15, 40), seconds: 600),
    TimelineEntry(kind: BehaviourKind.rolling, at: _at(15, 50), seconds: 480),
    TimelineEntry(kind: BehaviourKind.lyingDown, at: _at(16, 0)),
  ],
  // Every clip the camera kept has its thumbnail.
  thumbnails: {
    'cam-0710-care.mp4': '/recordings/cam-0710-care.jpg?exp=1&sig=s',
    'cam-0830-water.mp4': '/recordings/cam-0830-water.jpg?exp=1&sig=s',
    'cam-1100-care.mp4': '/recordings/cam-1100-care.jpg?exp=1&sig=s',
    'cam-1115-water.mp4': '/recordings/cam-1115-water.jpg?exp=1&sig=s',
    'cam-1230-feed.mp4': '/recordings/cam-1230-feed.jpg?exp=1&sig=s',
    'cam-1305-water.mp4': '/recordings/cam-1305-water.jpg?exp=1&sig=s',
    'cam-1330-care.mp4': '/recordings/cam-1330-care.jpg?exp=1&sig=s',
    'cam-1422-water.mp4': '/recordings/cam-1422-water.jpg?exp=1&sig=s',
    'cam-1520-care.mp4': '/recordings/cam-1520-care.jpg?exp=1&sig=s',
    'cam-1525-feed.mp4': '/recordings/cam-1525-feed.jpg?exp=1&sig=s',
    'cam-9-away-returnClip.mp4':
        '/recordings/cam-9-away-returnClip.jpg?exp=1&sig=s',
    'cam-9-away.mp4': '/recordings/cam-9-away.jpg?exp=1&sig=s',
  },
  // The paddock spell in [activity], as the stall camera saw it go and come.
  outings: [
    Outing(
      at: _at(9, 0),
      until: _at(11, 30),
      minutes: 150,
      clip: 'cam-9-away.mp4',
      returnClip: 'cam-9-away-returnClip.mp4',
    ),
  ],
);

/// [hour]:[minute] on the fixture day, the day the dashboard tests' clock
/// stands in.
DateTime _at(int hour, int minute) => DateTime(2026, 9, 27, hour, minute);
