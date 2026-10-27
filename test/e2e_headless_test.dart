// The end-to-end journeys (integration_test/), run on the machine alone: no
// phone, no emulator. `flutter test test/e2e_headless_test.dart`. The real 3D
// yard is left to the phone run.
import '../integration_test/app_journey_test.dart' as journeys;

void main() => journeys.main();
