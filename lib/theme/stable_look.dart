import 'package:flutter/painting.dart';

/// Which half of the day the yard is standing in.
enum StableTime { day, night }

/// First and last hour of daylight. The yard is in daylight from 06:00 up to,
/// but not including, 19:00, and lit by its lamps for the rest of the clock.
const int kDayStartsAtHour = 6;
const int kNightStartsAtHour = 19;

/// What the yard is like at [now], read straight off the phone's clock.
StableTime stableTimeFor(DateTime now) =>
    now.hour >= kDayStartsAtHour && now.hour < kNightStartsAtHour
    ? StableTime.day
    : StableTime.night;

/// The light in the 3D yard at a time of day, and nothing else: the bar, the
/// card and the page around the stage look the same at every hour.
///
/// [night] is the yard exactly as it was before there was a day: every value
/// is 1, a scale of what the screen and the model already set. Only [day] is
/// new.
///
///  * [lampLevel] scales every lamp in the model (the six the .glb carries and
///    the fill stood in front of the mark) and the glow of the lantern
///    bulbs. 0 is every artificial light off.
///  * [exposureScale] scales the screen's base exposure.
///  * [environmentIntensity] scales the ambient the yard is lit by. In the
///    day that ambient is the only light there is, so it stands in for the sky.
class StableLook {
  const StableLook({
    required this.lampLevel,
    required this.exposureScale,
    required this.environmentIntensity,
  });

  final double lampLevel;
  final double exposureScale;
  final double environmentIntensity;

  /// The yard as it has always been: the lamps on.
  static const StableLook night = StableLook(
    lampLevel: 1,
    exposureScale: 1,
    environmentIntensity: 1,
  );

  /// Daylight and nothing else: every lamp off and the sky doing the lighting.
  static const StableLook day = StableLook(
    lampLevel: 0,
    exposureScale: 1.1,
    environmentIntensity: 3.5,
  );

  /// The sky seen above the yard's walls by day.
  static const Color skyTopDay = Color(0xFF6C9CC8);
  static const Color skyMiddleDay = Color(0xFF9CC1DE);
  static const Color skyBottomDay = Color(0xFFB9B39F);

  static StableLook of(StableTime time) => time == StableTime.day ? day : night;
}
