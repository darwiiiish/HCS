import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { Interval } from '@nestjs/schedule';
import { AppConfig } from '../config/app-config';
import { PrismaService } from '../prisma/prisma.service';
import { cameraPath, RELAY_USER } from './media.service';

/** How a camera is pulled: over TCP, only while someone is watching. */
interface PathConf {
  source: string;
  sourceOnDemand: boolean;
  sourceOnDemandStartTimeout: string;
  sourceOnDemandCloseAfter: string;
  rtspTransport: 'tcp';
}

/** How often the relay's cameras are checked against the database. */
const RECONCILE_EVERY_MS = 30_000;

/**
 * Keeps the media relay's list of cameras the same as the database's: every
 * camera with an RTSP address is a path the relay pulls itself (natively,
 * without transcoding), named cam-<id>.
 *
 * Each change is pushed as it is made ([sync]), and the whole list is
 * compared every [RECONCILE_EVERY_MS] ([reconcile]), so a relay that
 * restarted, or a push that failed, is put right within half a minute.
 */
@Injectable()
export class MediaRelayService implements OnApplicationBootstrap {
  private readonly logger = new Logger(MediaRelayService.name);
  private reconciling = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: AppConfig,
  ) {}

  onApplicationBootstrap(): void {
    if (this.config.mediaApiUrl) void this.reconcile();
  }

  /** Brings the relay's copy of one camera up to date. Never throws. */
  async sync(cameraId: string): Promise<void> {
    if (!this.config.mediaApiUrl) return;
    try {
      const camera = await this.prisma.camera.findUnique({ where: { id: cameraId } });
      if (camera?.streamUrl) {
        await this.put(cameraPath(cameraId), camera.streamUrl);
      } else {
        await this.remove(cameraPath(cameraId));
      }
    } catch (error) {
      this.logger.warn(`relay sync of camera ${cameraId} failed: ${(error as Error).message}`);
    }
  }

  @Interval(RECONCILE_EVERY_MS)
  async reconcile(): Promise<void> {
    if (!this.config.mediaApiUrl || this.reconciling) return;
    this.reconciling = true;
    try {
      const [cameras, onRelay] = await Promise.all([
        this.prisma.camera.findMany({
          where: { streamUrl: { not: null } },
          select: { id: true, streamUrl: true },
        }),
        this.list(),
      ]);
      const wanted = new Map(cameras.map((c) => [cameraPath(c.id), c.streamUrl!]));
      for (const [name, source] of wanted) {
        if (onRelay.get(name) !== source) await this.put(name, source);
      }
      for (const name of onRelay.keys()) {
        if (!wanted.has(name)) await this.remove(name);
      }
    } catch (error) {
      this.logger.warn(`relay reconcile failed: ${(error as Error).message}`);
    } finally {
      this.reconciling = false;
    }
  }

  /** The camera paths the relay has now, with their sources. */
  private async list(): Promise<Map<string, string>> {
    const paths = new Map<string, string>();
    for (let page = 0; ; page++) {
      const body = (await this.call('GET', `/v3/config/paths/list?page=${page}`)) as {
        pageCount: number;
        items: { name: string; source: string }[];
      };
      for (const item of body.items) {
        if (item.name.startsWith('cam-')) paths.set(item.name, item.source);
      }
      if (page + 1 >= body.pageCount) return paths;
    }
  }

  private async put(name: string, source: string): Promise<void> {
    const conf: PathConf = {
      source,
      sourceOnDemand: true,
      sourceOnDemandStartTimeout: '15s',
      // Kept a few minutes after the last viewer, so coming back to the
      // dashboard picks the feed up at once instead of reconnecting.
      sourceOnDemandCloseAfter: '5m',
      rtspTransport: 'tcp',
    };
    const replaced = await this.call('POST', `/v3/config/paths/replace/${name}`, conf, [404]);
    if (replaced === 404) await this.call('POST', `/v3/config/paths/add/${name}`, conf);
  }

  private async remove(name: string): Promise<void> {
    await this.call('DELETE', `/v3/config/paths/delete/${name}`, undefined, [404]);
  }

  /** Calls the relay's API; a status in [tolerate] is returned, not thrown. */
  private async call(
    method: string,
    path: string,
    body?: unknown,
    tolerate: number[] = [],
  ): Promise<unknown> {
    const credentials = Buffer.from(`${RELAY_USER}:${this.config.mediaSecret}`).toString('base64');
    const response = await fetch(`${this.config.mediaApiUrl}${path}`, {
      method,
      headers: {
        Authorization: `Basic ${credentials}`,
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(5_000),
    });
    if (tolerate.includes(response.status)) return response.status;
    if (!response.ok) {
      throw new Error(`${method} ${path} -> ${response.status} ${await response.text()}`);
    }
    const text = await response.text();
    return text ? JSON.parse(text) : undefined;
  }
}
