import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hcs_app/data/api/api_errors.dart';

DioException _notFound(String path) {
  final request = RequestOptions(path: path);
  return DioException(
    requestOptions: request,
    response: Response(requestOptions: request, statusCode: 404),
    type: DioExceptionType.badResponse,
  );
}

void main() {
  test('a 404 for one of the horses means it is no longer theirs', () {
    expect(loadProblem(_notFound('/me/horses/h-1/day')), LoadProblem.horseGone);
  });

  test('a 404 anywhere else is not about horses', () {
    expect(loadProblem(_notFound('/me/support')), LoadProblem.unknown);
    expect(loadProblem(_notFound('/me/horses')), LoadProblem.unknown);
  });
}
