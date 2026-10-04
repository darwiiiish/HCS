import 'package:dio/dio.dart';

/// What to tell the member when signing in failed.
String signInFailure(DioException error) {
  switch (error.response?.statusCode) {
    case 401:
      return 'That email and password do not match a member.';
    case 400:
      return 'Enter the email address the club has on file.';
    case 429:
      return 'Too many attempts. Wait a minute and try again.';
  }
  return loadFailure(error);
}

/// What to tell the member when something could not be loaded.
String loadFailure(Object error) {
  if (error is DioException) {
    switch (error.type) {
      case DioExceptionType.connectionError:
      case DioExceptionType.connectionTimeout:
      case DioExceptionType.receiveTimeout:
      case DioExceptionType.sendTimeout:
        return 'Cannot reach the stable. Check your connection.';
      default:
        break;
    }
    if (error.response?.statusCode == 404) {
      return 'This horse is no longer in your stable.';
    }
  }
  return 'Something went wrong at the stable. Try again.';
}
