import { INestApplicationContext, Logger } from '@nestjs/common';
import { IoAdapter } from '@nestjs/platform-socket.io';
import { createAdapter } from '@socket.io/redis-adapter';
import { createClient } from 'redis';
import { Server, ServerOptions } from 'socket.io';

/**
 * Socket.IO across several copies of the API. Each copy only holds the
 * sockets connected to it, so an emit made on one copy (a member's horse
 * changed) is published on Redis and every copy delivers it to its own
 * sockets in that room. Without REDIS_URL the API uses Socket.IO's default
 * in-memory adapter, which is right for a single copy (and the tests).
 *
 * Both clients use WebSocket only, so no sticky sessions are needed at the
 * gateway: a socket stays on whichever copy it first reached.
 */
export class RedisIoAdapter extends IoAdapter {
  private readonly log = new Logger(RedisIoAdapter.name);
  private readonly clients: ReturnType<typeof createClient>[] = [];
  private adapter?: ReturnType<typeof createAdapter>;

  constructor(app: INestApplicationContext) {
    super(app);
  }

  async connect(url: string): Promise<void> {
    const pub = createClient({ url });
    const sub = pub.duplicate();
    for (const client of [pub, sub]) {
      // Without a listener, a Redis hiccup would crash the process; the
      // client reconnects by itself.
      client.on('error', (error: Error) => this.log.warn(`redis: ${error.message}`));
      this.clients.push(client);
    }
    await Promise.all([pub.connect(), sub.connect()]);
    this.adapter = createAdapter(pub, sub);
    this.log.log('Socket.IO events are shared through Redis');
  }

  override createIOServer(port: number, options?: ServerOptions): Server {
    const server = super.createIOServer(port, options) as Server;
    if (this.adapter) server.adapter(this.adapter);
    return server;
  }

  override async dispose(): Promise<void> {
    await Promise.all(this.clients.map((client) => client.quit().catch(() => undefined)));
  }
}
