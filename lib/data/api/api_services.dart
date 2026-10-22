import 'package:dio/dio.dart';

import '../../services/auth_service.dart';
import '../stable_repository.dart';
import 'api_auth_service.dart';
import 'api_client.dart';
import 'api_config.dart';
import 'api_phone.dart';
import 'api_session.dart';
import 'api_stable_repository.dart';
import 'realtime_client.dart';
import 'token_store.dart';

/// Everything the app needs from HCS's API, wired together once.
class ApiServices {
  factory ApiServices({String? baseUrl, TokenStore? tokenStore}) {
    final url = baseUrl ?? apiBaseUrl();
    final session = ApiSession(
      dio: Dio(ApiClient.baseOptionsFor(url)),
      store: tokenStore ?? const SecureTokenStore(),
    );
    final api = ApiClient(baseUrl: url, session: session);
    final realtime = RealtimeClient(baseUrl: url, session: session);
    final phone = ApiPhone(api);
    return ApiServices._(
      ApiAuthService(api, updates: realtime.updates, phone: phone),
      ApiStableRepository(
        api,
        realtime,
        mediaBaseUrl: mediaBaseUrl(),
        phone: phone,
      ),
    );
  }

  ApiServices._(this.auth, this.repository);

  final AuthService auth;
  final StableRepository repository;
}
