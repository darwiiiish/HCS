import { Injectable, Logger } from '@nestjs/common';
import { DevicePlatform, Language } from '@prisma/client';
import { PrismaService } from '../core/prisma.service';
import { PushText } from './push-text';
import { PushTransport } from './push-transport';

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
  ) {}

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

  /** Whether [userId] is an active member with a phone to tell. */
  async reachable(userId: string): Promise<boolean> {
    const phones = await this.prisma.pushDevice.count({
      where: { userId, user: { isActive: true } },
    });
    return phones > 0;
  }

  /**
   * Sends [text], in the member's language, to every phone of [userId];
   * how many phones it reached. A failure is logged, never thrown: a
   * notification is never worth failing the work that raised it.
   */
  async toUser(
    userId: string,
    text: (language: Language) => PushText,
    data: Record<string, string>,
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
        data,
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
