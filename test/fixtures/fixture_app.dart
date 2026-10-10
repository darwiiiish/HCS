import 'package:hcs_app/data/stable_repository.dart';
import 'package:hcs_app/navigation/app_router.dart';
import 'package:hcs_app/services/auth_service.dart';

import 'fake_stable_viewer.dart';
import 'fixture_auth_service.dart';
import 'fixture_stable_repository.dart';

/// The app's router on the fixtures rather than the club's API.
AppRouter fixtureRouter({
  StableRepository? repository,
  AuthService? authService,
  DateTime Function()? today,
}) => AppRouter(
  repository: repository ?? FixtureStableRepository(today: today),
  authService: authService ?? FixtureAuthService(),
  stableViewer: fakeStableViewer,
);
