import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { SchedulerRegistry } from '@nestjs/schedule';
import { DeliveryStatus, OutboxStatus, Prisma } from '@prisma/client';
import { JobLock } from '../core/job-lock';
import { PrismaService } from '../core/prisma.service';
import { RealtimeService } from '../realtime/realtime.service';
import { replySubject } from './mail-text';
import { MailTransport, PermanentSendError } from './mail-transport';

/** How often waiting emails are looked for, besides right after a reply. */
const EVERY_MS = 15_000;
/** Emails sent per round. */
const BATCH = 20;
/** Tries before an email is marked failed for good. */
export const MAX_ATTEMPTS = 8;

const withMessage = {
  message: { include: { conversation: true } },
} satisfies Prisma.OutboxJobInclude;

type DueJob = Prisma.OutboxJobGetPayload<{ include: typeof withMessage }>;

/** Wait before try [attempts] + 1: 30 s, 1 min, 2 min ... at most an hour. */
export function retryDelayMs(attempts: number): number {
  return Math.min(30_000 * 2 ** (attempts - 1), 60 * 60_000);
}

/**
 * Emails the messages ConversationsService queued. Each job was written
 * with its message, so a reply survives the mail relay being down or the API
 * restarting; a send that fails for a passing reason is retried with a
 * growing wait. With several copies of the API, one sends at a time
 * (JobLock), so nothing is emailed twice.
 */
@Injectable()
export class OutboxService implements OnApplicationBootstrap {
  private readonly logger = new Logger(OutboxService.name);
  /** This copy is sending, and was asked to again meanwhile (drain). */
  private draining = false;
  private again = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly transport: MailTransport,
    private readonly lock: JobLock,
    private readonly realtime: RealtimeService,
    private readonly scheduler: SchedulerRegistry,
  ) {}

  onApplicationBootstrap(): void {
    const timer = setInterval(() => void this.drain(), EVERY_MS);
    this.scheduler.addInterval('mail-outbox', timer);
  }

  /** Sends what is waiting now, without holding up the caller. */
  kick(): void {
    void this.drain();
  }

  /**
   * Sends every email that is due; resolves when done. Asked again while
   * this copy is already sending, it goes round once more at the end, so
   * an email queued mid-round is not left for the next timer.
   */
  async drain(): Promise<void> {
    if (this.draining) {
      this.again = true;
      return;
    }
    this.draining = true;
    try {
      do {
        this.again = false;
        await this.lock.run(
          'mail-outbox',
          async () => {
            for (;;) {
              const sent = await this.sendDue();
              if (sent < BATCH) break;
            }
          },
          { timeoutMs: 5 * 60_000 },
        );
      } while (this.again);
    } catch (error) {
      this.logger.error('Sending queued email failed', error as Error);
    } finally {
      this.draining = false;
    }
  }


  private async sendDue(): Promise<number> {
    const jobs = await this.prisma.outboxJob.findMany({
      where: { status: OutboxStatus.pending, nextAttemptAt: { lte: new Date() } },
      orderBy: { createdAt: 'asc' },
      take: BATCH,
      include: withMessage,
    });
    for (const job of jobs) await this.send(job);
    return jobs.length;
  }

  private async send(job: DueJob): Promise<void> {
    const { message } = job;
    const attempts = job.attempts + 1;
    try {
      const sent = await this.transport.send({
        to: job.toAddress,
        subject: replySubject(message.conversation.subject),
        text: message.fullText ?? message.bodyText,
        html: message.bodyHtml ?? undefined,
        inReplyTo: message.inReplyTo ?? undefined,
        references: message.references ?? undefined,
      });
      await this.prisma.$transaction([
        this.prisma.outboxJob.update({
          where: { id: job.id },
          data: { status: OutboxStatus.sent, attempts, lastError: null },
        }),
        this.prisma.message.update({
          where: { id: message.id },
          data: {
            deliveryStatus: DeliveryStatus.sent,
            providerMessageId: sent.providerMessageId,
            smtpMessageId: sent.smtpMessageId,
          },
        }),
      ]);
    } catch (error) {
      const permanent = error instanceof PermanentSendError || attempts >= MAX_ATTEMPTS;
      const reason = (error as Error).message ?? String(error);
      this.logger.warn(
        `Email ${message.id} ${permanent ? 'failed' : `will be retried (try ${attempts})`}: ${reason}`,
      );
      await this.prisma.$transaction([
        this.prisma.outboxJob.update({
          where: { id: job.id },
          data: permanent
            ? { status: OutboxStatus.failed, attempts, lastError: reason }
            : { attempts, lastError: reason, nextAttemptAt: new Date(Date.now() + retryDelayMs(attempts)) },
        }),
        ...(permanent
          ? [this.prisma.message.update({ where: { id: message.id }, data: { deliveryStatus: DeliveryStatus.failed } })]
          : []),
      ]);
    }
    this.realtime.conversationChanged(null);
  }
}
