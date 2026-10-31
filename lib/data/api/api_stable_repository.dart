import 'package:dio/dio.dart' show FormData, MultipartFile;

import '../../models/camera_stream.dart';
import '../../models/horse.dart';
import '../../models/horse_day.dart';
import '../../models/horse_report.dart';
import '../../models/support_chat.dart';
import '../../models/vital_guide.dart';
import '../stable_repository.dart';
import '../stable_update.dart';
import 'api_client.dart';
import 'api_config.dart';
import 'api_phone.dart';
import 'realtime_client.dart';

/// The member's stable, read from HCS's API, with updates pushed over
/// its socket.
class ApiStableRepository implements StableRepository {
  ApiStableRepository(
    this._api,
    this._realtime, {
    required this.mediaBaseUrl,
    ApiPhone? phone,
  }) : _phone = phone ?? ApiPhone(_api);

  final ApiClient _api;
  final RealtimeClient _realtime;
  final ApiPhone _phone;

  /// Where the media relay is; camera tickets carry paths relative to it.
  final Uri mediaBaseUrl;

  @override
  Future<List<Horse>> horses() async {
    final body = await _api.get<List<dynamic>>('/me/horses');
    return [for (final h in body) Horse.fromJson(h as Map<String, dynamic>)];
  }

  @override
  Future<HorseDay> dayFor(Horse horse) async {
    final body = await _api.get<Map<String, dynamic>>(
      '/me/horses/${horse.id}/day',
    );
    return HorseDay.fromJson(body);
  }

  @override
  Future<Uri> recordingFor(Horse horse, String clip) async {
    final body = await _api.get<Map<String, dynamic>>(
      '/me/horses/${horse.id}/recordings/${Uri.encodeComponent(clip)}',
    );
    return Uri.parse(apiBaseUrl).resolve(body['url'] as String);
  }

  @override
  Future<List<CameraStream>> camerasFor(Horse horse) async {
    final body = await _api.get<List<dynamic>>(
      '/me/horses/${horse.id}/cameras',
    );
    return [
      for (final c in body)
        CameraStream.fromJson(c as Map<String, dynamic>, mediaBaseUrl),
    ];
  }

  @override
  Future<List<DailyReport>> folioFor(Horse horse) async {
    final body = await _api.get<List<dynamic>>(
      '/me/horses/${horse.id}/reports',
    );
    return [
      for (final r in body) DailyReport.fromJson(r as Map<String, dynamic>),
    ];
  }

  @override
  Future<SupportChat> supportChat() async =>
      SupportChat.fromJson(await _api.get<Map<String, dynamic>>('/me/support'));

  @override
  Future<SupportChat> writeToSupport(
    String message, {
    String? replyToId,
  }) async => SupportChat.fromJson(
    (await _api.post<Map<String, dynamic>>(
      '/me/support',
      data: {'message': message, 'replyToId': ?replyToId},
    ))!,
  );

  @override
  Future<SupportChat> sendFileToSupport(
    SupportFile file, {
    String message = '',
    String? replyToId,
  }) async => SupportChat.fromJson(
    (await _api.upload<Map<String, dynamic>>(
      '/me/support/files',
      FormData.fromMap({
        'file': MultipartFile.fromBytes(file.bytes, filename: file.name),
        if (message.isNotEmpty) 'message': message,
        'replyToId': ?replyToId,
      }),
    ))!,
  );

  @override
  Future<SupportChat> reactInSupport(String messageId, String? emoji) async =>
      SupportChat.fromJson(
        (await _api.put<Map<String, dynamic>>(
          '/me/support/messages/$messageId/reaction',
          data: {'emoji': emoji},
        ))!,
      );

  @override
  Future<SupportUnread> supportUnread() async => SupportUnread.fromJson(
    await _api.get<Map<String, dynamic>>('/me/support/unread'),
  );

  @override
  Future<void> typingToSupport() async {
    try {
      await _api.post<void>('/me/support/typing');
    } on Exception {
      // Only a hint for support; the message itself is what matters.
    }
  }

  @override
  Future<List<VitalGuide>> vitalGuides() async => [
    for (final v in await _api.get<List<dynamic>>('/me/vitals'))
      VitalGuide.fromJson(v as Map<String, dynamic>),
  ];

  @override
  Future<void> registerPhone(String token, String platform) =>
      _phone.register(token, platform);

  @override
  Stream<StableUpdate> get updates => _realtime.updates;
}
