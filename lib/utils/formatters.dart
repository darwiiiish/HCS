/// `0.96` → `96%`.
String percentLabel(double fraction) => '${(fraction * 100).round()}%';

/// `BAY 05` → `Bay 05`.
String sentenceCase(String caps) =>
    caps.isEmpty ? caps : caps[0] + caps.substring(1).toLowerCase();

/// `Monday` → `Mon`.
String shortWeekday(DateTime date) =>
    kWeekdayNames[date.weekday - 1].substring(0, 3);

/// `September` → `Sep`.
String shortMonth(DateTime date) => kMonthNames[date.month - 1].substring(0, 3);

/// An instant on a 24-hour clock: `14:22`.
String clockLabel(DateTime time) =>
    '${time.hour.toString().padLeft(2, '0')}:'
    '${time.minute.toString().padLeft(2, '0')}';

/// `100` → `1h 40m`, `8` → `8m`, `150` → `2h 30m`.
String minutesLabel(int minutes) {
  final h = minutes ~/ 60;
  final m = minutes % 60;
  if (h == 0) return '${m}m';
  if (m == 0) return '${h}h';
  return '${h}h ${m}m';
}

/// Month and weekday names, for the dates the folio prints. The app has no
/// localisation yet, so these are English.
const List<String> kMonthNames = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

/// Monday first, as [DateTime.weekday] counts.
const List<String> kWeekdayNames = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];
