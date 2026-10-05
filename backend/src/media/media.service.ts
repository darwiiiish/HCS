import { Injectable, NotFoundException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Role } from '@prisma/client';
import { timingSafeEqual } from 'node:crypto';
import { AuthUser } from '../common/auth-user';
import { sha256 } from '../common/crypto';
import { AppConfig } from '../config/app-config';
import { PrismaService } from '../prisma/prisma.service';

/** A ticket to watch one camera through the relay. */
export interface StreamTicket {
  cameraId: string;
  name: string;
  /** The HLS playlist, relative to the relay's address. */
  path: string;
  /** Sent as `Authorization: Bearer <token>` with every request. */
  token: string;
  expiresAt: string;
}

/** What the relay asks before letting anyone publish or read a path. */
export interface MediaAuthRequest {
  user?: string;
  password?: string;
  token?: string;
  action?: string;
  path?: string;
  protocol?: string;
  query?: string;
}

interface TicketPayload {
  sub: string;
  cam: string;
}

/** The user the relay itself publishes and reads as, with MEDIA_SECRET. */
export const RELAY_USER = 'relay';

const CAMERA_PATH = /^cam-([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/;

/** The relay path a camera's feed is served on. */
export const cameraPath = (cameraId: string) => `cam-${cameraId}`;

/**
 * Members watch their stall cameras through the media relay (MediaMTX,
 * see infra/mediamtx), never from the camera directly: the RTSP address may
 * carry the camera's password, and the camera sits on the club's network.
 *
 * The relay pulls a feed only while someone watches it, asking the API for
 * the camera's address ([sourceOf]), and asks the API whether each viewer
 * may watch ([authorize]). A viewer proves it with a short-lived ticket
 * ([ticket]) that names the camera, and is checked against who owns the
 * horse in that camera's stall at the time, so moving a horse or taking it
 * off a member ends their access straight away.
 */
@Injectable()
export class MediaService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: AppConfig,
  ) {}

  /** Tickets for every streaming camera in [horse]'s stall. */
  async ticketsForHorse(
    horse: { stallId: string | null },
    user: AuthUser,
  ): Promise<StreamTicket[]> {
    if (!horse.stallId) return [];
    const cameras = await this.prisma.camera.findMany({
      where: { stallId: horse.stallId, streamUrl: { not: null } },
      orderBy: { name: 'asc' },
    });
    return Promise.all(cameras.map((camera) => this.ticket(camera, user)));
  }

  async ticket(
    camera: { id: string; name: string; streamUrl: string | null },
    user: AuthUser,
  ): Promise<StreamTicket> {
    if (!camera.streamUrl) {
      throw new NotFoundException('This camera has no stream address');
    }
    const ttl = this.config.streamTicketTtlSeconds;
    const payload: TicketPayload = { sub: user.id, cam: camera.id };
    return {
      cameraId: camera.id,
      name: camera.name,
      path: `/${cameraPath(camera.id)}/index.m3u8`,
      token: await this.jwt.signAsync(payload, {
        secret: this.ticketSecret,
        expiresIn: ttl,
      }),
      expiresAt: new Date(Date.now() + ttl * 1000).toISOString(),
    };
  }

  /** The camera's RTSP address, for the relay alone. */
  async sourceOf(cameraId: string, secret: string | undefined): Promise<string | null> {
    if (!this.isRelaySecret(secret)) return null;
    const camera = await this.prisma.camera.findUnique({ where: { id: cameraId } });
    return camera?.streamUrl ?? null;
  }

  /**
   * Whether the relay should let [request] through:
   * - the relay itself (publishing a feed it pulled), with MEDIA_SECRET;
   * - a viewer reading a camera, with a ticket for it that is still good
   *   for who they are and what they own;
   * - the YOLO pipeline reading its own camera, with that camera's key.
   */
  async authorize(request: MediaAuthRequest): Promise<boolean> {
    if (request.user === RELAY_USER && this.isRelaySecret(request.password)) {
      return true;
    }
    if (request.action !== 'read') return false;

    const cameraId = CAMERA_PATH.exec(request.path ?? '')?.[1];
    if (!cameraId) return false;

    const ticket = request.token || new URLSearchParams(request.query ?? '').get('token');
    if (ticket && (await this.ticketAllows(ticket, cameraId))) return true;

    const key = request.password || ticket;
    if (key) {
      const camera = await this.prisma.camera.findUnique({ where: { id: cameraId } });
      return !!camera?.keyHash && camera.keyHash === sha256(key);
    }
    return false;
  }

  private async ticketAllows(token: string, cameraId: string): Promise<boolean> {
    let payload: TicketPayload;
    try {
      payload = await this.jwt.verifyAsync<TicketPayload>(token, {
        secret: this.ticketSecret,
      });
    } catch {
      return false;
    }
    if (payload.cam !== cameraId) return false;

    const [user, camera] = await Promise.all([
      this.prisma.user.findUnique({ where: { id: payload.sub } }),
      this.prisma.camera.findUnique({
        where: { id: cameraId },
        include: { stall: { include: { horse: { select: { ownerId: true } } } } },
      }),
    ]);
    if (!user?.isActive || !camera?.streamUrl) return false;
    return user.role === Role.admin || camera.stall.horse?.ownerId === user.id;
  }

  /** Signs tickets apart from access tokens, so neither passes for the other. */
  private get ticketSecret(): string {
    return `${this.config.jwtAccessSecret}:stream-ticket`;
  }

  private isRelaySecret(candidate: string | undefined): boolean {
    if (!candidate) return false;
    const expected = Buffer.from(this.config.mediaSecret);
    const given = Buffer.from(candidate);
    return given.length === expected.length && timingSafeEqual(given, expected);
  }
}
