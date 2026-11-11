/**
 * Every event the API pushes over Socket.IO, by name. The Flutter app
 * (lib/data/api/realtime_client.dart) and the admin website listen for these
 * exact strings.
 */
export const RealtimeEvent = {
  /** The member's horse list changed: assigned, unassigned, edited, moved. */
  stableChanged: 'stable.changed',
  /** New or corrected events for a horse today: refetch its day. */
  horseDayUpdated: 'horse.day.updated',
  /** A daily report was built, regenerated or edited. */
  reportUpdated: 'report.updated',
  /** An admin changed the member's profile (e.g. their languages): refetch it. */
  profileChanged: 'profile.changed',
  /** The member was deactivated or had their password reset: sign out. */
  sessionRevoked: 'session.revoked',
  /** The club replied to one of the member's messages: refetch them. */
  messagesChanged: 'messages.changed',
  /**
   * Everyone: an admin changed the stable's goals for the four vitals or
   * their sources: refetch the vitals, and any day measured against them.
   */
  vitalsChanged: 'vitals.changed',
  /** HCS support is writing an answer in the member's chat, right now. */
  supportTyping: 'support.typing',
  /** Admins only: the member is writing in conversation `conversationId`. */
  conversationTyping: 'conversation.typing',
  /** Admins only: an entity changed; refetch lists of that kind. */
  adminChanged: 'admin.changed',
  /** Admins only: a detection was ingested. */
  ingestEvent: 'ingest.event',
  /** Admins only: what one frame of camera `cameraId` showed, boxes and all (about 1 a second). */
  cameraSight: 'camera.sight',
} as const;

export type AdminEntity =
  | 'users'
  | 'horses'
  | 'stalls'
  | 'cameras'
  | 'events'
  | 'reports'
  | 'conversations'
  | 'vitals';

export const userRoom = (userId: string) => `user:${userId}`;
export const ADMINS_ROOM = 'admins';
