import { Injectable } from '@nestjs/common';
import { Server } from 'socket.io';
import {
  ADMINS_ROOM,
  AdminEntity,
  RealtimeEvent,
  userRoom,
} from './realtime.events';

/**
 * What the rest of the API calls after a write commits, so open apps and
 * admin tabs refetch what changed. Emitting before the gateway is up (in a
 * test, say) is a no-op.
 */
@Injectable()
export class RealtimeService {
  private server: Server | null = null;

  attach(server: Server): void {
    this.server = server;
  }

  /** The horse list of each of [userIds] changed. Nulls are skipped. */
  stableChanged(...userIds: (string | null | undefined)[]): void {
    for (const id of new Set(userIds.filter((id): id is string => !!id))) {
      this.toUser(id, RealtimeEvent.stableChanged, {});
    }
  }

  horseDayUpdated(horseId: string, ownerId: string | null): void {
    this.toOwnerAndAdmins(ownerId, RealtimeEvent.horseDayUpdated, { horseId });
  }

  reportUpdated(horseId: string, ownerId: string | null, date: string): void {
    this.toOwnerAndAdmins(ownerId, RealtimeEvent.reportUpdated, { horseId, date });
  }

  /** The user's own profile changed: their devices read it again. */
  profileChanged(userId: string): void {
    this.toUser(userId, RealtimeEvent.profileChanged, {});
  }

  /** Tells the user's devices to sign out, then drops their sockets. */
  sessionRevoked(userId: string): void {
    this.toUser(userId, RealtimeEvent.sessionRevoked, {});
    this.server?.in(userRoom(userId)).disconnectSockets(true);
  }

  /**
   * A conversation in the Inbox changed: every admin refetches it, and the
   * member it belongs to (if any) refetches their messages.
   */
  conversationChanged(userId: string | null): void {
    this.adminChanged('conversations');
    if (userId) this.messagesChanged(userId);
  }

  /** Support answered in the member's chat: their app reads it again. */
  messagesChanged(userId: string): void {
    this.toUser(userId, RealtimeEvent.messagesChanged, {});
  }

  /** An admin is writing an answer in the member's support chat. */
  supportTyping(userId: string): void {
    this.toUser(userId, RealtimeEvent.supportTyping, {});
  }

  /** The member is writing in [conversationId], for every admin to see. */
  conversationTyping(conversationId: string): void {
    this.toAdmins(RealtimeEvent.conversationTyping, { conversationId });
  }

  /** The stable's vital goals or sources changed: every app and admin reads them anew. */
  vitalsChanged(): void {
    this.server?.emit(RealtimeEvent.vitalsChanged, {});
    this.adminChanged('vitals');
  }

  adminChanged(entity: AdminEntity): void {
    this.toAdmins(RealtimeEvent.adminChanged, { entity });
  }

  ingested(payload: { horseId: string; kind: string; startedAt: Date }): void {
    this.toAdmins(RealtimeEvent.ingestEvent, payload);
  }

  /** What a frame of [cameraId] showed, for the admins watching its live video. */
  cameraSight(cameraId: string, sight: object): void {
    // Volatile: a frame that cannot be delivered now is of no use later.
    this.server?.to(ADMINS_ROOM).volatile.emit(RealtimeEvent.cameraSight, { ...sight, cameraId });
  }

  /** To the horse's owner, if it has one, and to every admin. */
  private toOwnerAndAdmins(ownerId: string | null, event: string, payload: object): void {
    if (ownerId) this.toUser(ownerId, event, payload);
    this.toAdmins(event, payload);
  }

  private toUser(userId: string, event: string, payload: object): void {
    this.server?.to(userRoom(userId)).emit(event, payload);
  }

  private toAdmins(event: string, payload: object): void {
    this.server?.to(ADMINS_ROOM).emit(event, payload);
  }
}
