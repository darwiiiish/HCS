import { Injectable, Logger } from '@nestjs/common';
import { CoatPreset, DevicePlatform, Language } from '@prisma/client';
import { AppConfig } from '../core/app-config';
import { PrismaService } from '../core/prisma.service';
import { PushText } from './push-text';
import { OutgoingPush, PushTransport } from './push-transport';

/**
 * The phones each member is signed in on, and notifications to them. A
 * phone forgotten by Firebase (the app removed) is forgotten here too.
 */
@Injectable()
export class PushService {
  private readonly logger = new Logger(PushService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly transport: PushTransport,
    private readonly config: AppConfig,
  ) {}

  /** The face of a horse in [coat], beside its notifications; none without PUBLIC_API_URL. */
  faceOf(coat: CoatPreset): string | undefined {
    const api = this.config.publicApiUrl;
    return api ? `${api}/faces/${coat}.jpg` : undefined;
  }

  /** [token] is the member's phone now, whoever had it before. */
  async register(userId: string, token: string, platform: DevicePlatform): Promise<void> {
    await this.prisma.pushDevice.upsert({
      where: { token },
      create: { userId, token, platform },
      update: { userId, platform },
    });
  }

  /** The member signed out on the phone with [token]. */
  async unregister(userId: string, token: string): Promise<void> {
    await this.prisma.pushDevice.deleteMany({ where: { userId, token } });
  }

  /** The member's session ended everywhere: no phone of theirs hears more. */
  async forget(userId: string): Promise<void> {
    await this.prisma.pushDevice.deleteMany({ where: { userId } });
  }

  /**
   * Takes the number off the app's icon on [userId]'s iPhones: they have
   * read support's answers. Never throws.
   */
  async clearBadge(userId: string): Promise<void> {
    try {
      const phones = await this.prisma.pushDevice.findMany({
        where: { userId, platform: DevicePlatform.ios },
        select: { token: true },
      });
      if (!phones.length) return;
      const { gone } = await this.transport.setBadge(
        phones.map((p) => p.token),
        0,
      );
      if (gone.length) {
        await this.prisma.pushDevice.deleteMany({ where: { token: { in: gone } } });
      }
    } catch (error) {
      this.logger.error(`Clearing ${userId}'s badge failed`, error as Error);
    }
  }

  /** Whether [userId] is an active member with a phone to tell. */
  async reachable(userId: string): Promise<boolean> {
    const phones = await this.prisma.pushDevice.count({
      where: { userId, user: { isActive: true } },
    });
    return phones > 0;
  }

  /**
   * Sends [text], in the member's language, to every phone of [userId],
   * with the face of a horse in [coat] beside it; how many phones it
   * reached. [data] gains the coat, for the app to show the same face;
   * [options] say how the phone files it. A failure is logged, never
   * thrown: a notification is never worth failing the work that raised it.
   */
  async toUser(
    userId: string,
    text: (language: Language) => PushText,
    data: Record<string, string>,
    coat?: CoatPreset,
    options: Pick<OutgoingPush, 'channel' | 'tag' | 'badge'> = {},
  ): Promise<number> {
    try {
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
        select: { isActive: true, language: true, pushDevices: { select: { token: true } } },
      });
      if (!user?.isActive || !user.pushDevices.length) return 0;
      const { sent, gone } = await this.transport.send({
        ...text(user.language),
        tokens: user.pushDevices.map((d) => d.token),
        data: coat ? { ...data, coat } : data,
        image: coat ? this.faceOf(coat) : undefined,
        ...options,
      });
      if (gone.length) {
        await this.prisma.pushDevice.deleteMany({ where: { token: { in: gone } } });
      }
      return sent;
    } catch (error) {
      this.logger.error(`Notifying ${userId} failed`, error as Error);
      return 0;
    }
  }
}
