import '../../models/horse_day.dart';

/// The same day for every horse, laid out to agree with itself: the stall
/// pacing in [activity] is the standing spell in [behaviour], nothing is
/// logged after the horse lay down, and the drinks, feeds and care visits
/// add up to the totals shown above them.
const HorseDay kDemoHorseDay = HorseDay(
  wellness: 0.96,
  hydration: Hydration(
    target: 38.5,
    events: [
      DrinkEvent(time: '14:22', seconds: 105, litres: 7.2),
      DrinkEvent(time: '13:05', seconds: 120, litres: 8.2),
      DrinkEvent(time: '11:15', seconds: 130, litres: 8.8),
      DrinkEvent(time: '08:30', seconds: 80, litres: 5.5),
      DrinkEvent(time: '06:05', seconds: 92, litres: 6.3),
    ],
  ),
  nutrition: Nutrition(
    consumed: 0.98,
    feeds: [
      FeedEvent(
        name: 'Evening Flake',
        time: '15:25',
        minutes: 15,
        kilograms: 2.1,
      ),
      FeedEvent(name: 'Midday Hay', time: '12:30', minutes: 28, kilograms: 4.2),
      FeedEvent(
        name: 'Morning Mash',
        time: '07:15',
        minutes: 18,
        kilograms: 2.8,
      ),
    ],
  ),
  activity: Activity(
    score: 0.85,
    goalHours: 4,
    sessions: [
      ActivitySession(
        name: 'Stall Pacing',
        time: '14:10',
        minutes: 100,
        place: ActivityPlace.stall,
      ),
      ActivitySession(
        name: 'Paddock Free Roam',
        time: '09:00',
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
        time: '15:20',
        minutes: 14,
      ),
      CareEntry(
        task: 'Hoof Pick & Coronet Check',
        note: 'Shoes firmly seated, no digital pulse',
        time: '13:30',
        minutes: 22,
      ),
      CareEntry(
        task: 'Curry Comb & Mane Detangling',
        note: 'Coat brushed to a high sheen',
        time: '11:00',
        minutes: 28,
      ),
      CareEntry(
        task: 'Morning Mash & Water Check',
        note: 'Waterer flow tested and clear',
        time: '07:10',
        minutes: 12,
      ),
      CareEntry(
        task: 'Muck-Out & Fresh Bedding',
        note: 'Straw laid deep along the walls',
        time: '06:40',
        minutes: 26,
      ),
    ],
  ),
  behaviour: [
    Posture(kind: PostureKind.standing, time: '14:10', minutes: 100),
    Posture(kind: PostureKind.rolling, time: '15:50', minutes: 8),
    Posture(kind: PostureKind.lyingDown, time: '16:00'),
  ],
);
