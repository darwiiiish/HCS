import 'package:dio/dio.dart';

import 'api_session.dart';

/// HCS's API over HTTP. Every request carries the session's access
/// token; one that comes back 401 is retried once after a refresh.
class ApiClient {
  ApiClient({required String baseUrl, required this.session})
    : dio = Dio(baseOptionsFor(baseUrl)) {
    dio.interceptors.add(
      InterceptorsWrapper(onRequest: _authorise, onError: _refreshAndRetry),
    );
  }

  final ApiSession session;
  final Dio dio;

  static BaseOptions baseOptionsFor(String baseUrl) => BaseOptions(
    baseUrl: baseUrl,
    connectTimeout: const Duration(seconds: 10),
    receiveTimeout: const Duration(seconds: 20),
    contentType: Headers.jsonContentType,
  );

  static const _retried = 'hcs.retried';

  Future<T> get<T>(String path, {Map<String, dynamic>? query}) async {
    final response = await dio.get<T>(path, queryParameters: query);
    return response.data as T;
  }

  Future<T?> post<T>(String path, {Object? data}) async {
    final response = await dio.post<T>(path, data: data);
    return response.data;
  }

  /// Sends [form] as a multipart upload, given as long as a photo or a
  /// video takes to go up on a slow connection.
  Future<T?> upload<T>(String path, FormData form) async {
    final response = await dio.post<T>(
      path,
      data: form,
      options: Options(
        contentType: Headers.multipartFormDataContentType,
        sendTimeout: const Duration(minutes: 2),
        receiveTimeout: const Duration(minutes: 2),
      ),
    );
    return response.data;
  }

  Future<T?> put<T>(String path, {Object? data}) async {
    final response = await dio.put<T>(path, data: data);
    return response.data;
  }

  Future<T?> patch<T>(String path, {Object? data}) async {
    final response = await dio.patch<T>(path, data: data);
    return response.data;
  }

  Future<T?> delete<T>(String path, {Object? data}) async {
    final response = await dio.delete<T>(path, data: data);
    return response.data;
  }

  void _authorise(RequestOptions options, RequestInterceptorHandler handler) {
    final token = session.accessToken;
    if (token != null) options.headers['Authorization'] = 'Bearer $token';
    handler.next(options);
  }

  Future<void> _refreshAndRetry(
    DioException error,
    ErrorInterceptorHandler handler,
  ) async {
    final options = error.requestOptions;
    final expired =
        error.response?.statusCode == 401 &&
        options.extra[_retried] != true &&
        session.isOpen;
    if (!expired) return handler.next(error);

    try {
      if (!await session.refresh()) return handler.next(error);
      options.extra[_retried] = true;
      // A multipart form is read as it is sent, so it goes again afresh.
      if (options.data case final FormData form) options.data = form.clone();
      options.headers['Authorization'] = 'Bearer ${session.accessToken}';
      handler.resolve(await dio.fetch<dynamic>(options));
    } on DioException catch (retryError) {
      handler.next(retryError);
    }
  }
}
