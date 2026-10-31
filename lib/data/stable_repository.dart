import '../models/camera_stream.dart';
import '../models/horse.dart';
import '../models/horse_day.dart';
import '../models/horse_report.dart';
import '../models/support_chat.dart';
import '../models/vital_guide.dart';
import 'stable_update.dart';

/// Where the screens get the member's stable from: their horses, what each
/// horse's stall recorded today, and each horse's history, plus word of
/// when any of that changes.
///
/// The screens depend on this, not on where the data lives:
/// [ApiStableRepository] reads HCS's API, and the tests use fixtures.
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

  /// The member's chat with HCS support. Reading it marks support's answers
  /// read.
  Future<SupportChat> supportChat();

  /// Writes [message] to HCS support, perhaps answering the earlier message
  /// [replyToId], and gives back the chat with it. The first message of a
  /// new conversation is answered at once, automatically, to say it arrived.
  Future<SupportChat> writeToSupport(String message, {String? replyToId});

  /// Sends HCS support the photo or video [file] (up to
  /// [maxSupportFileBytes]), with [message] under it, perhaps none, and
  /// gives back the chat with it.
  Future<SupportChat> sendFileToSupport(
    SupportFile file, {
    String message = '',
    String? replyToId,
  });

  /// Puts the member's [emoji] (one of [supportReactions]) on [messageId],
  /// in place of any they put before; null takes it off.
  Future<SupportChat> reactInSupport(String messageId, String? emoji);

  /// How many of support's answers the member has not read yet, and the
  /// newest. Reading this marks nothing read.
  Future<SupportUnread> supportUnread();

  /// Tells HCS support the member is writing; sent every few seconds while
  /// they type. Best effort: a failure is not worth telling them about.
  Future<void> typingToSupport();

  /// The four vitals as HCS sets them for the stable: goals and sources.
  Future<List<VitalGuide>> vitalGuides();

  /// Tells HCS to send its notifications about the member's horses to the
  /// phone with Firebase [token], on [platform] (`android` or `ios`), until
  /// they sign out of it. Registering it again changes nothing.
  Future<void> registerPhone(String token, String platform);

  /// Tells the screens what changed at HCS since they last read it, so
  /// they can read it again. Broadcast; never errors.
  Stream<StableUpdate> get updates;
}
