import 'package:dio/dio.dart';

import '../../services/auth_service.dart';

/// Why signing in failed, for the portal to say in the member's language.
AuthFailure signInFailure(DioException error) {
  switch (error.response?.statusCode) {
    case 401:
      return AuthFailure.wrongCredentials;
    case 400:
      return AuthFailure.badEmail;
    case 429:
      return AuthFailure.tooManyAttempts;
  }
  return switch (loadProblem(error)) {
    LoadProblem.unreachable => AuthFailure.unreachable,
    _ => AuthFailure.unknown,
  };
}

/// Why a forgot-password step failed. HCS answers 400 to a code that is
/// wrong or expired (the app has already checked the rest of what it sent).
AuthFailure resetFailure(DioException error) =>
    error.response?.statusCode == 400
    ? AuthFailure.badCode
    : signInFailure(error);

/// Why something could not be loaded, as far as the member needs to know.
enum LoadProblem {
  /// The phone could not reach HCS.
  unreachable,

  /// The horse asked about is no longer the member's.
  horseGone,

  /// Anything else.
  unknown,
}

/// `/me/horses/<id>/…`: something of one horse's.
final _oneHorse = RegExp(r'/me/horses/[^/]+');

LoadProblem loadProblem(Object error) {
  if (error is DioException) {
    switch (error.type) {
      case DioExceptionType.connectionError:
      case DioExceptionType.connectionTimeout:
      case DioExceptionType.receiveTimeout:
      case DioExceptionType.sendTimeout:
        return LoadProblem.unreachable;
      default:
        break;
    }
    // Only a horse's own address says so; a 404 anywhere else (an API
    // older than this app, say) is no reason to talk about horses.
    if (error.response?.statusCode == 404 &&
        _oneHorse.hasMatch(error.requestOptions.path)) {
      return LoadProblem.horseGone;
    }
  }
  return LoadProblem.unknown;
}
