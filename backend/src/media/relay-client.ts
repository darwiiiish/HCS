import { Injectable } from '@nestjs/common';
import { AppConfig } from '../core/app-config';
import { CAMERA_PATH_PREFIX, RELAY_USER } from './relay';

/** How a camera is pulled: over TCP, only while someone is watching. */
interface PathConf {
  source: string;
  sourceOnDemand: boolean;
  sourceOnDemandStartTimeout: string;
  sourceOnDemandCloseAfter: string;
  rtspTransport: 'tcp';
}

/**
 * The media relay's control API (MediaMTX, MEDIA_API_URL): which camera
 * paths it has, and adding, replacing and removing them. Only the HTTP
 * calls; what the relay ought to hold is MediaRelayService's business.
 */
@Injectable()
export class RelayClient {
  constructor(private readonly config: AppConfig) {}

  /** Whether there is a relay to talk to; unset in tests, or with no relay. */
  get enabled(): boolean {
    return !!this.config.mediaApiUrl;
  }

  /** The camera paths the relay has now, with their sources. */
  async cameraPaths(): Promise<Map<string, string>> {
    const paths = new Map<string, string>();
    for (let page = 0; ; page++) {
      const body = (await this.call('GET', `/v3/config/paths/list?page=${page}`)) as {
        pageCount: number;
        items: { name: string; source: string }[];
      };
      for (const item of body.items) {
        if (item.name.startsWith(CAMERA_PATH_PREFIX)) paths.set(item.name, item.source);
      }
      if (page + 1 >= body.pageCount) return paths;
    }
  }

  /** Points path [name] at [source], adding the path if it is new. */
  async put(name: string, source: string): Promise<void> {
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

  /** Removes path [name]; one that is already gone is fine. */
  async remove(name: string): Promise<void> {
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
