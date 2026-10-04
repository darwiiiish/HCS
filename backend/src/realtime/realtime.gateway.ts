import { Logger } from '@nestjs/common';
import {
  OnGatewayConnection,
  OnGatewayInit,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Role } from '@prisma/client';
import { Server, Socket } from 'socket.io';
import { TokenService } from '../auth/token.service';
import { ADMINS_ROOM, userRoom } from './realtime.events';
import { RealtimeService } from './realtime.service';

/**
 * One socket per signed-in app or admin tab. The access token comes in the
 * handshake (`auth: { token }`); a socket without a valid one is dropped.
 * Each socket joins its user's room, and admins also join the admins room,
 * so the API can address a member or every admin without tracking sockets.
 *
 * Sockets carry no requests: everything is still done over REST, and this
 * only tells clients when to refetch.
 */
@WebSocketGateway({ cors: { origin: true, credentials: true } })
export class RealtimeGateway implements OnGatewayInit, OnGatewayConnection {
  private readonly logger = new Logger(RealtimeGateway.name);

  @WebSocketServer()
  server: Server;

  constructor(
    private readonly tokens: TokenService,
    private readonly realtime: RealtimeService,
  ) {}

  afterInit(server: Server): void {
    this.realtime.attach(server);
  }

  async handleConnection(socket: Socket): Promise<void> {
    const token =
      (socket.handshake.auth?.token as string | undefined) ??
      (socket.handshake.query?.token as string | undefined);
    const user = token ? await this.tokens.authenticate(token) : null;
    if (!user) {
      socket.disconnect(true);
      return;
    }
    await socket.join(userRoom(user.id));
    if (user.role === Role.admin) await socket.join(ADMINS_ROOM);
    this.logger.debug(`socket ${socket.id} joined as ${user.email}`);
  }
}
