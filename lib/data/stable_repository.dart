import '../models/camera_stream.dart';
import '../models/club_conversation.dart';
import '../models/horse.dart';
import '../models/horse_day.dart';
import '../models/horse_report.dart';
import 'stable_update.dart';

/// Where the screens get the member's stable from: their horses, what each
/// horse's stall recorded today, and each horse's history, plus word of
/// when any of that changes.
///
/// The screens depend on this, not on where the data lives:
/// [ApiStableRepository] reads the club's API, and the tests use fixtures.
abstract interface class StableRepository {
  /// The signed-in member's horses, in the order the stable ring shows them.
  /// May be empty, and has no fixed length.
  Future<List<Horse>> horses();

  /// Everything the stall's cameras recorded about [horse] today.
  Future<HorseDay> dayFor(Horse horse);

  /// The stall cameras [horse]'s owner can watch live, each with a ticket;
  /// empty when its stall has none. Tickets expire: read again for new ones.
  Future<List<CameraStream>> camerasFor(Horse horse);

  /// Where to play [clip], the recording of a visit to [horse]'s stall. The
  /// address works for a few minutes and needs no sign-in.
  Future<Uri> recordingFor(Horse horse, String clip);

  /// [horse]'s daily reports, newest first; today's, built live, leads.
  Future<List<DailyReport>> folioFor(Horse horse);

  /// The member's conversations with the club office, latest first, without
  /// their messages.
  Future<List<ClubConversation>> conversations();

  /// One of the member's conversations, with its messages. Reading it marks
  /// the club's answers read.
  Future<ClubConversation> conversation(String id);

  /// Writes to the club office about something new.
  Future<ClubConversation> startConversation({
    required String subject,
    required String message,
  });

  /// Writes again in conversation [id].
  Future<ClubConversation> reply(String id, String message);

  /// Tells the screens what changed at the club since they last read it, so
  /// they can read it again. Broadcast; never errors.
  Stream<StableUpdate> get updates;
}
