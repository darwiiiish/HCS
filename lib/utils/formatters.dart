import 'package:intl/intl.dart';

/// `0.96` → `96%`.
String percentLabel(double fraction) => '${(fraction * 100).round()}%';

/// `BAY 05` → `Bay 05`. Scripts without case are left as they are.
String sentenceCase(String caps) =>
    caps.isEmpty ? caps : caps[0] + caps.substring(1).toLowerCase();

/// An instant on a 24-hour clock: `14:22`.
String clockLabel(DateTime time) =>
    '${time.hour.toString().padLeft(2, '0')}:'
    '${time.minute.toString().padLeft(2, '0')}';

// Dates, in the language of [locale] (a language tag such as `ar`). Month
// and weekday names come from the locale, so they are never English in an
// Arabic or Hebrew app.

/// `Mon`.
String shortWeekday(DateTime date, String locale) =>
    DateFormat.E(locale).format(date);

/// `Monday`.
String weekdayName(DateTime date, String locale) =>
    DateFormat.EEEE(locale).format(date);

/// `Sep`.
String shortMonth(DateTime date, String locale) =>
    DateFormat.MMM(locale).format(date);

/// `27 Sep`.
String dayShortMonth(DateTime date, String locale) =>
    DateFormat('d MMM', locale).format(date);

/// `12 September`.
String dayMonth(DateTime date, String locale) =>
    DateFormat('d MMMM', locale).format(date);

/// `September 2026`.
String monthYear(DateTime date, String locale) =>
    DateFormat.yMMMM(locale).format(date);
