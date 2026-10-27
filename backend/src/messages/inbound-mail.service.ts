import { Injectable, Logger } from '@nestjs/common';
import {
  ConversationSource,
  ConversationStatus,
  DeliveryStatus,
  MessageDirection,
} from '@prisma/client';
import { AppConfig } from '../core/app-config';
import { normaliseEmail } from '../core/email';
import { isUniqueViolation } from '../core/prisma-errors';
import { PrismaService } from '../core/prisma.service';
import { RealtimeService } from '../realtime/realtime.service';
import { AttachmentInfo } from './conversation.dto';
import { messageIdsIn, normaliseSubject, sanitizeEmailHtml, stripQuotedReply } from './mail-text';

/** One email Brevo received for the club, as its inbound webhook posts it. */
export interface BrevoInboundEmail {
  Uuid?: string[];
  MessageId?: string | null;
  InReplyTo?: string | null;
  From?: { Address?: string | null; Name?: string | null } | null;
  Subject?: string | null;
  RawTextBody?: string | null;
  RawHtmlBody?: string | null;
  ExtractedMarkdownMessage?: string | null;
  SpamScore?: number | null;
  Spam?: { Score?: number | null } | null;
  Attachments?: { Name?: string | null; ContentType?: string | null; ContentLength?: number | null }[] | null;
  /** Headers seen once are strings; repeated ones are arrays. */
  Headers?: Record<string, string | string[]> | null;
}

/** Why an email was not added to the Inbox, or that it was. */
export type InboundOutcome = 'added' | 'duplicate' | 'spam' | 'automatic' | 'own' | 'ignored';

/** How long a conversation stays the one an unthreaded email joins. */
const THREAD_FALLBACK_DAYS = 30;

/** Brevo's spam score (rspamd) from which an email is dropped: rspamd's own "reject". */
const SPAM_SCORE = 15;

/**
 * An email someone sent the club: Brevo received it at the reply domain,
 * parsed it and posted it to /mail/inbound (MailController). It joins the
 * conversation it replies to, or starts one.
 */
@Injectable()
export class InboundMailService {
  private readonly logger = new Logger(InboundMailService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: AppConfig,
    private readonly realtime: RealtimeService,
  ) {}

  async receive(email: BrevoInboundEmail): Promise<InboundOutcome> {
    const smtpMessageId = asMessageId(email.MessageId);
    const providerMessageId = email.Uuid?.[0] ?? smtpMessageId;
    if (!providerMessageId) return 'ignored';
    const outcome = await this.add(email, providerMessageId, smtpMessageId);
    if (outcome !== 'added') this.logger.log(`Email ${providerMessageId} not added: ${outcome}`);
    return outcome;
  }

  private async add(
    email: BrevoInboundEmail,
    providerMessageId: string,
    smtpMessageId: string | null,
  ): Promise<InboundOutcome> {
    const spamScore = email.Spam?.Score ?? email.SpamScore ?? 0;
    if (spamScore >= SPAM_SCORE) return 'spam';
    if (await this.prisma.message.findUnique({ where: { providerMessageId }, select: { id: true } })) {
      return 'duplicate';
    }

    const from = email.From?.Address?.trim();
    if (!from) return 'ignored';
    const own = [this.config.mailFrom, this.config.mailReplyTo].filter(Boolean).map((a) => normaliseEmail(a!));
    if (own.includes(normaliseEmail(from))) return 'own';
    const headers = lowercaseKeys(email.Headers ?? {});
    if (isAutomatic(headers)) return 'automatic';

    if (smtpMessageId && (await this.prisma.message.findUnique({ where: { smtpMessageId }, select: { id: true } }))) {
      return 'duplicate';
    }

    const subject = (email.Subject ?? '').trim() || '(no subject)';
    const inReplyTo = asMessageId(email.InReplyTo);
    const references = messageIdsIn(headers['references']);
    const conversationId =
      (await this.threadOf([...(inReplyTo ? [inReplyTo] : []), ...references])) ??
      (await this.recentWith(from, subject));
    const text = (email.RawTextBody ?? email.ExtractedMarkdownMessage ?? '').trim();
    const html = email.RawHtmlBody ?? null;

    try {
      const userId = await this.prisma.$transaction(async (tx) => {
        const conversation = conversationId
          ? await tx.conversation.update({
              where: { id: conversationId },
              data: { status: ConversationStatus.open, unreadByAdmin: true, lastMessageAt: new Date() },
            })
          : await tx.conversation.create({
              data: {
                contactEmail: normaliseEmail(from),
                contactName: email.From?.Name?.trim() ?? '',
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
            bodyHtml: html ? sanitizeEmailHtml(html) : null,
            attachments: (email.Attachments ?? []).map(
              (a): AttachmentInfo => ({
                filename: a.Name || 'attachment',
                contentType: a.ContentType || 'application/octet-stream',
                size: a.ContentLength ?? 0,
              }),
            ) as object[],
            rawSize: Buffer.byteLength(text) + (html ? Buffer.byteLength(html) : 0),
            smtpMessageId,
            providerMessageId,
            inReplyTo,
            references: references.join(' ') || null,
            deliveryStatus: DeliveryStatus.received,
            spamVerdict: `score ${spamScore}`,
          },
        });
        return conversation.userId;
      });
      this.realtime.conversationChanged(userId);
      return 'added';
    } catch (error) {
      // Brevo delivered the same email twice at once; the other one won.
      if (isUniqueViolation(error)) return 'duplicate';
      throw error;
    }
  }

  /** The conversation holding a message one of [ids] names. */
  private async threadOf(ids: string[]): Promise<string | null> {
    if (!ids.length) return null;
    const message = await this.prisma.message.findFirst({
      where: { OR: [{ smtpMessageId: { in: ids } }, { providerMessageId: { in: ids } }] },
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

/** "<id@host>" from a Message-ID with or without its angle brackets. */
function asMessageId(value: string | null | undefined): string | null {
  const id = value?.trim();
  if (!id) return null;
  return id.startsWith('<') ? id : `<${id}>`;
}

function lowercaseKeys(headers: Record<string, string | string[]>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(headers)) {
    out[key.toLowerCase()] = Array.isArray(value) ? value.join(' ') : String(value);
  }
  return out;
}

/**
 * Out-of-office replies, mailing lists and other mail no person wrote:
 * answering them could start two robots replying to each other.
 */
function isAutomatic(headers: Record<string, string>): boolean {
  const header = (name: string) => (headers[name] ?? '').trim().toLowerCase();
  const autoSubmitted = header('auto-submitted');
  return (
    (autoSubmitted !== '' && autoSubmitted !== 'no') ||
    ['bulk', 'junk', 'list', 'auto_reply'].includes(header('precedence')) ||
    'x-autoreply' in headers ||
    'x-autorespond' in headers ||
    'list-id' in headers
  );
}
