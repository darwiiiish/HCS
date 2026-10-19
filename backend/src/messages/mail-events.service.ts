import { Injectable } from '@nestjs/common';
import { DeliveryStatus, Prisma } from '@prisma/client';
import { isUniqueViolation } from '../core/prisma-errors';
import { PrismaService } from '../core/prisma.service';
import { RealtimeService } from '../realtime/realtime.service';
import { messageIdsIn } from './mail-text';

/** A Brevo transactional webhook event about an email the club sent. */
export interface BrevoEvent {
  event?: string;
  email?: string;
  'message-id'?: string;
  /** Milliseconds since the epoch. */
  ts_epoch?: number;
  /** Seconds since the epoch. */
  ts_event?: number;
  ts?: number;
  reason?: string;
}

/**
 * The status each event gives a sent email. A soft bounce or a deferral
 * changes nothing (Brevo keeps trying), and nothing replaces a bounce or
 * complaint.
 */
function statusFor(type: string): DeliveryStatus | null {
  switch (type.replace(/_/g, '').toLowerCase()) {
    case 'delivered':
      return DeliveryStatus.delivered;
    case 'hardbounce':
      return DeliveryStatus.bounced;
    case 'spam':
    case 'complaint':
      return DeliveryStatus.complained;
    case 'blocked':
    case 'invalid':
    case 'invalidemail':
    case 'error':
      return DeliveryStatus.failed;
    default:
      return null;
  }
}

const FINAL: DeliveryStatus[] = [DeliveryStatus.bounced, DeliveryStatus.complained];

/** What Brevo reported about the emails it sent: kept, and shown in the Inbox. */
@Injectable()
export class MailEventsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly realtime: RealtimeService,
  ) {}

  /** Records [event]; false if it was a repeat or names no email. */
  async record(event: BrevoEvent): Promise<boolean> {
    const type = event.event ?? 'unknown';
    const id = messageIdsIn(event['message-id'])[0];
    if (!id) return false;
    const occurredAt = new Date(
      event.ts_epoch ?? (event.ts_event ?? event.ts ?? Date.now() / 1000) * 1000,
    );
    try {
      await this.prisma.emailEvent.create({
        data: { providerMessageId: id, type, occurredAt, payload: event as unknown as Prisma.InputJsonValue },
      });
    } catch (error) {
      if (isUniqueViolation(error)) return false;
      throw error;
    }

    const status = statusFor(type);
    if (status) {
      // Brevo names the email by the Message-ID it went out with, which may
      // be ours or the relay's own.
      const { count } = await this.prisma.message.updateMany({
        where: {
          OR: [{ providerMessageId: id }, { smtpMessageId: id }],
          deliveryStatus: { notIn: FINAL },
        },
        data: { deliveryStatus: status },
      });
      if (count) this.realtime.adminChanged('conversations');
    }
    return true;
  }
}
