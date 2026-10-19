import '../../models/camera_stream.dart';
import '../../models/club_conversation.dart';
import '../../models/horse.dart';
import '../../models/horse_day.dart';
import '../../models/horse_report.dart';
import '../stable_repository.dart';
import '../stable_update.dart';
import 'api_client.dart';
import 'api_config.dart';
import 'realtime_client.dart';

/// The member's stable, read from the club's API, with updates pushed over
/// its socket.
class ApiStableRepository implements StableRepository {
  ApiStableRepository(this._api, this._realtime, {required this.mediaBaseUrl});

  final ApiClient _api;
  final RealtimeClient _realtime;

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
    return Uri.parse(apiBaseUrl()).resolve(body['url'] as String);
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
  Future<List<ClubConversation>> conversations() async {
    final body = await _api.get<List<dynamic>>('/me/messages');
    return [
      for (final c in body)
        ClubConversation.fromJson(c as Map<String, dynamic>),
    ];
  }

  @override
  Future<ClubConversation> conversation(String id) async =>
      ClubConversation.fromJson(
        await _api.get<Map<String, dynamic>>('/me/messages/$id'),
      );

  @override
  Future<ClubConversation> startConversation({
    required String subject,
    required String message,
  }) async => ClubConversation.fromJson(
    (await _api.post<Map<String, dynamic>>(
      '/me/messages',
      data: {'subject': subject, 'message': message},
    ))!,
  );

  @override
  Future<ClubConversation> reply(String id, String message) async =>
      ClubConversation.fromJson(
        (await _api.post<Map<String, dynamic>>(
          '/me/messages/$id',
          data: {'message': message},
        ))!,
      );

  @override
  Stream<StableUpdate> get updates => _realtime.updates;
}
