import { Injectable, Logger } from '@nestjs/common';
import {
  ConversationSource,
  ConversationStatus,
  DeliveryStatus,
  MessageDirection,
} from '@prisma/client';
import { AddressObject, ParsedMail, simpleParser } from 'mailparser';
import { AppConfig } from '../core/app-config';
import { normaliseEmail } from '../core/email';
import { isUniqueViolation } from '../core/prisma-errors';
import { PrismaService } from '../core/prisma.service';
import { RealtimeService } from '../realtime/realtime.service';
import { AttachmentInfo } from './conversation.dto';
import { messageIdsIn, normaliseSubject, sanitizeEmailHtml, stripQuotedReply } from './mail-text';
import { MailTransport } from './mail-transport';

/** What SES's receipt notification says about one email it received. */
export interface SesReceipt {
  notificationType: string;
  mail: { messageId: string };
  receipt: {
    spamVerdict?: { status: string };
    virusVerdict?: { status: string };
    action: { type: string; bucketName?: string; objectKey?: string };
  };
}

/** Why an email was not added to the Inbox, or that it was. */
export type InboundOutcome =
  | 'added'
  | 'duplicate'
  | 'virus'
  | 'spam'
  | 'automatic'
  | 'own'
  | 'ignored';

/** How long a conversation stays the one an unthreaded email joins. */
const THREAD_FALLBACK_DAYS = 30;

/**
 * An email someone sent the club's address: SES stored it in S3 and said so
 * over SNS (MailController). It joins the conversation it replies to, or
 * starts one, and is then deleted from S3; the bucket also deletes
 * anything left after a day.
 */
@Injectable()
export class InboundMailService {
  private readonly logger = new Logger(InboundMailService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: AppConfig,
    private readonly transport: MailTransport,
    private readonly realtime: RealtimeService,
  ) {}

  async receive(receipt: SesReceipt): Promise<InboundOutcome> {
    const { action } = receipt.receipt;
    const bucket = action.bucketName;
    const key = action.objectKey;
    if (
      receipt.notificationType !== 'Received' ||
      action.type !== 'S3' ||
      !bucket ||
      bucket !== this.config.mailInboundBucket ||
      !key
    ) {
      return 'ignored';
    }
    const sesMessageId = receipt.mail.messageId;

    const outcome = await this.add(receipt, sesMessageId, () => this.transport.readInbound(bucket, key));
    if (outcome !== 'added') this.logger.log(`Email ${sesMessageId} not added: ${outcome}`);
    await this.transport.deleteInbound(bucket, key);
    return outcome;
  }

  private async add(
    receipt: SesReceipt,
    sesMessageId: string,
    read: () => Promise<Buffer>,
  ): Promise<InboundOutcome> {
    if (receipt.receipt.virusVerdict?.status === 'FAIL') return 'virus';
    if (receipt.receipt.spamVerdict?.status === 'FAIL') return 'spam';
    if (await this.prisma.message.findUnique({ where: { sesMessageId }, select: { id: true } })) {
      return 'duplicate';
    }

    const raw = await read();
    const mail = await simpleParser(raw);
    const from = firstAddress(mail.from);
    if (!from) return 'ignored';
    if (normaliseEmail(from.address) === normaliseEmail(this.config.mailFrom ?? '')) return 'own';
    if (isAutomatic(mail)) return 'automatic';

    const smtpMessageId = mail.messageId ?? null;
    if (smtpMessageId && (await this.prisma.message.findUnique({ where: { smtpMessageId }, select: { id: true } }))) {
      return 'duplicate';
    }

    const subject = (mail.subject ?? '').trim() || '(no subject)';
    const conversationId =
      (await this.threadOf(mail)) ?? (await this.recentWith(from.address, subject));
    const text = (mail.text ?? '').trim();

    try {
      const userId = await this.prisma.$transaction(async (tx) => {
        const conversation = conversationId
          ? await tx.conversation.update({
              where: { id: conversationId },
              data: { status: ConversationStatus.open, unreadByAdmin: true, lastMessageAt: new Date() },
            })
          : await tx.conversation.create({
              data: {
                contactEmail: normaliseEmail(from.address),
                contactName: from.name,
                subject,
                source: ConversationSource.email,
              },
            });
        await tx.message.create({
          data: {
            conversationId: conversation.id,
            direction: MessageDirection.inbound,
            bodyText: stripQuotedReply(text) || '(no text)',
            fullText: text || null,
            bodyHtml: typeof mail.html === 'string' ? sanitizeEmailHtml(mail.html) : null,
            attachments: mail.attachments.map(
              (a): AttachmentInfo => ({
                filename: a.filename ?? 'attachment',
                contentType: a.contentType,
                size: a.size,
              }),
            ) as object[],
            rawSize: raw.length,
            smtpMessageId,
            sesMessageId,
            inReplyTo: mail.inReplyTo ?? null,
            references: messageIdsIn(mail.references).join(' ') || null,
            deliveryStatus: DeliveryStatus.received,
            spamVerdict: receipt.receipt.spamVerdict?.status ?? null,
          },
        });
        return conversation.userId;
      });
      this.realtime.conversationChanged(userId);
      return 'added';
    } catch (error) {
      // SNS delivered the same email twice at once; the other one won.
      if (isUniqueViolation(error)) return 'duplicate';
      throw error;
    }
  }

  /** The conversation holding a message this email replies to. */
  private async threadOf(mail: ParsedMail): Promise<string | null> {
    const ids = [...messageIdsIn(mail.inReplyTo), ...messageIdsIn(mail.references)];
    if (!ids.length) return null;
    const message = await this.prisma.message.findFirst({
      where: { smtpMessageId: { in: ids } },
      orderBy: { createdAt: 'desc' },
      select: { conversationId: true },
    });
    return message?.conversationId ?? null;
  }

  /**
   * For a reply whose mail app dropped the threading headers: the same
   * person's recent conversation with the same subject, "Re:" aside.
   */
  private async recentWith(address: string, subject: string): Promise<string | null> {
    const since = new Date(Date.now() - THREAD_FALLBACK_DAYS * 24 * 60 * 60_000);
    const wanted = normaliseSubject(subject);
    if (!wanted) return null;
    const candidates = await this.prisma.conversation.findMany({
      where: { contactEmail: normaliseEmail(address), lastMessageAt: { gte: since } },
      orderBy: { lastMessageAt: 'desc' },
      select: { id: true, subject: true },
      take: 20,
    });
    return candidates.find((c) => normaliseSubject(c.subject) === wanted)?.id ?? null;
  }
}

function firstAddress(
  from: AddressObject | AddressObject[] | undefined,
): { address: string; name: string } | null {
  const list = Array.isArray(from) ? from : from ? [from] : [];
  for (const group of list) {
    for (const entry of group.value) {
      if (entry.address) return { address: entry.address, name: entry.name ?? '' };
    }
  }
  return null;
}

/**
 * Out-of-office replies, mailing lists and other mail no person wrote:
 * answering them could start two robots replying to each other.
 */
function isAutomatic(mail: ParsedMail): boolean {
  const header = (name: string) => String(mail.headers.get(name) ?? '').toLowerCase();
  const autoSubmitted = header('auto-submitted');
  return (
    (autoSubmitted !== '' && autoSubmitted !== 'no') ||
    ['bulk', 'junk', 'list', 'auto_reply'].includes(header('precedence')) ||
    mail.headers.has('x-autoreply') ||
    mail.headers.has('x-autorespond') ||
    mail.headers.has('list-id')
  );
}
