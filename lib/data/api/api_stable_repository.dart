import '../../models/horse.dart';
import '../../models/horse_day.dart';
import '../../models/horse_report.dart';
import '../stable_repository.dart';
import '../stable_update.dart';
import 'api_client.dart';
import 'realtime_client.dart';

/// The member's stable, read from the club's API, with updates pushed over
/// its socket.
class ApiStableRepository implements StableRepository {
  ApiStableRepository(this._api, this._realtime);

  final ApiClient _api;
  final RealtimeClient _realtime;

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
  Future<List<DailyReport>> folioFor(Horse horse) async {
    final body = await _api.get<List<dynamic>>(
      '/me/horses/${horse.id}/reports',
    );
    return [
      for (final r in body) DailyReport.fromJson(r as Map<String, dynamic>),
    ];
  }

  @override
  Stream<StableUpdate> get updates => _realtime.updates;
}
