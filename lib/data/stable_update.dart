/// Something that changed at the club, pushed to the app as it happens. Each
/// says what to read again, not what the new data is.
sealed class StableUpdate {
  const StableUpdate();
}

/// The member's horses changed: one was assigned, taken away, moved or
/// edited (name, status, coat…). Read [StableRepository.horses] again.
class HorsesChanged extends StableUpdate {
  const HorsesChanged();
}

/// New or corrected detections for the horse [horseId] today.
class HorseDayChanged extends StableUpdate {
  const HorseDayChanged(this.horseId);

  final String horseId;
}

/// One of the horse [horseId]'s daily reports was filed or edited.
class ReportsChanged extends StableUpdate {
  const ReportsChanged(this.horseId);

  final String horseId;
}

/// An admin changed the signed-in member themselves, e.g. which languages
/// they may use the app in. Read the member again.
class ProfileChanged extends StableUpdate {
  const ProfileChanged();
}

/// HCS support answered in the member's chat, or it changed. Read
/// [StableRepository.supportChat] again.
class MessagesChanged extends StableUpdate {
  const MessagesChanged();
}

/// HCS support is writing an answer in the member's chat right now. Unlike
/// the others, nothing is to be read again: it lasts a few seconds unless
/// repeated, and ends when the answer arrives as [MessagesChanged].
class SupportTyping extends StableUpdate {
  const SupportTyping();
}

/// The connection to the club came back after a gap in which updates may
/// have been missed: read everything on screen again.
class Resynced extends StableUpdate {
  const Resynced();
}

extension StableUpdateConcerns on StableUpdate {
  /// Whether this means the signed-in member should be read again.
  bool get touchesProfile => this is ProfileChanged || this is Resynced;

  /// Whether this means the member's support chat should be read again.
  bool get touchesMessages => this is MessagesChanged || this is Resynced;

  /// Whether this means the horse list should be read again.
  bool get touchesHorses => this is HorsesChanged || this is Resynced;

  /// Whether this means [horseId]'s day should be read again.
  bool touchesDayOf(String horseId) => switch (this) {
    HorseDayChanged(horseId: final id) => id == horseId,
    Resynced() => true,
    _ => false,
  };

  /// Whether this means [horseId]'s folio should be read again. Today's
  /// report is built from today's detections, so those count too.
  bool touchesReportsOf(String horseId) => switch (this) {
    ReportsChanged(horseId: final id) => id == horseId,
    HorseDayChanged(horseId: final id) => id == horseId,
    Resynced() => true,
    _ => false,
  };
}
