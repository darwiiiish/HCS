import { Injectable } from '@nestjs/common';
import { DeliveryStatus, Prisma } from '@prisma/client';
import { isUniqueViolation } from '../core/prisma-errors';
import { PrismaService } from '../core/prisma.service';
import { RealtimeService } from '../realtime/realtime.service';

/** An SES sending event, as its configuration set publishes it to SNS. */
export interface SesEvent {
  eventType?: string;
  /** The older "notification" form of the same events. */
  notificationType?: string;
  mail: { messageId: string; timestamp: string };
  delivery?: { timestamp: string };
  bounce?: { timestamp: string; bounceType: string };
  complaint?: { timestamp: string };
}

/**
 * The status each event gives a sent email. A temporary bounce changes
 * nothing (SES keeps trying), and nothing replaces a bounce or complaint.
 */
function statusFor(event: SesEvent, type: string): DeliveryStatus | null {
  switch (type) {
    case 'Delivery':
      return DeliveryStatus.delivered;
    case 'Bounce':
      return event.bounce?.bounceType === 'Permanent' ? DeliveryStatus.bounced : null;
    case 'Complaint':
      return DeliveryStatus.complained;
    case 'Reject':
    case 'Rendering Failure':
      return DeliveryStatus.failed;
    default:
      return null;
  }
}

const FINAL: DeliveryStatus[] = [DeliveryStatus.bounced, DeliveryStatus.complained];

/** What SES reported about the emails it sent: kept, and shown in the Inbox. */
@Injectable()
export class MailEventsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly realtime: RealtimeService,
  ) {}

  /** Records [event]; false if it was a repeat. */
  async record(event: SesEvent): Promise<boolean> {
    const type = event.eventType ?? event.notificationType ?? 'Unknown';
    const sesMessageId = event.mail.messageId;
    const occurredAt = new Date(
      event.delivery?.timestamp ?? event.bounce?.timestamp ?? event.complaint?.timestamp ?? event.mail.timestamp,
    );
    try {
      await this.prisma.emailEvent.create({
        data: { sesMessageId, type, occurredAt, payload: event as unknown as Prisma.InputJsonValue },
      });
    } catch (error) {
      if (isUniqueViolation(error)) return false;
      throw error;
    }

    const status = statusFor(event, type);
    if (status) {
      const { count } = await this.prisma.message.updateMany({
        where: { sesMessageId, deliveryStatus: { notIn: FINAL } },
        data: { deliveryStatus: status },
      });
      if (count) this.realtime.adminChanged('conversations');
    }
    return true;
  }
}
