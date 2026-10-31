import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import {
  ConversationSource,
  ConversationStatus,
  DeliveryStatus,
  Language,
  MessageDirection,
  Prisma,
} from '@prisma/client';
import { AppConfig } from '../core/app-config';
import { AuthUser } from '../core/auth-user';
import { normaliseEmail } from '../core/email';
import { PrismaService } from '../core/prisma.service';
import { supportAnswerText } from '../push/push-text';
import { SUPPORT_CHANNEL, SUPPORT_TAG } from '../push/push-transport';
import { PushService } from '../push/push.service';
import { RealtimeService } from '../realtime/realtime.service';
import {
  AttachmentInfo,
  attachmentKind,
  ContactDto,
  ConversationDto,
  ConversationQueryDto,
  ConversationSummaryDto,
  MessageDto,
  preview,
  QuotedMessage,
  ReceiptStatus,
  SupportChatDto,
  shownText,
  SupportUnreadDto,
  UpdateConversationDto,
} from './conversation.dto';
import { SupportFilesService, withLinks } from './support-files.service';
import { acknowledgement, replyEmail, supportReceived } from './mail-templates';
import { referencesHeader } from './mail-text';
import { OutboxService } from './outbox.service';

/** What a member's support chat is called in the Inbox. */
const SUPPORT_SUBJECT = 'Support chat';

/** The latest message someone wrote: not the club's automatic replies. */
const withLatest = {
  user: { select: { id: true, fullName: true } },
  messages: {
    where: { OR: [{ direction: MessageDirection.inbound }, { authorAdminId: { not: null } }] },
    orderBy: { createdAt: 'desc' },
    take: 1,
    select: { bodyText: true, attachments: true },
  },
} satisfies Prisma.ConversationInclude;

type ConversationWithLatest = Prisma.ConversationGetPayload<{ include: typeof withLatest }>;

/** What a quoted message shows of the one it answers. */
const quoted = { id: true, direction: true, bodyText: true, attachments: true } satisfies Prisma.MessageSelect;

const withThread = {
  user: { select: { id: true, fullName: true } },
  messages: {
    orderBy: { createdAt: 'asc' },
    include: {
      author: { select: { id: true, fullName: true } },
      outbox: { select: { lastError: true } },
      replyTo: { select: quoted },
    },
  },
} satisfies Prisma.ConversationInclude;

type ConversationWithThread = Prisma.ConversationGetPayload<{ include: typeof withThread }>;

/**
 * The Inbox: every conversation with whoever contacted the club, from the
 * landing page, the app's support chat or by email (InboundMailService),
 * and the club's replies. A support chat is answered in the app; any other
 * reply is queued with the message in one transaction and emailed by
 * OutboxService.
 */
@Injectable()
export class ConversationsService {
  private readonly logger = new Logger(ConversationsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: AppConfig,
    private readonly realtime: RealtimeService,
    private readonly outbox: OutboxService,
    private readonly push: PushService,
    private readonly files: SupportFilesService,
  ) {}

  // ── The landing page ──────────────────────────────────────────────────

  /** A message from the contact form, and an email saying it arrived. */
  async fromContactForm(form: ContactDto): Promise<void> {
    // A bot filled in the hidden field: thank it, keep nothing.
    if (form.website) return;

    const email = normaliseEmail(form.email);
    const ack = acknowledgement(
      form.language ?? Language.en,
      form.name,
      form.subject,
      form.message,
      this.config.mailFromName,
    );
    await this.prisma.$transaction(async (tx) => {
      const conversation = await tx.conversation.create({
        data: {
          contactEmail: email,
          contactName: form.name,
          subject: form.subject,
          source: ConversationSource.form,
        },
      });
      await tx.message.create({
        data: {
          conversationId: conversation.id,
          direction: MessageDirection.inbound,
          bodyText: form.message,
          deliveryStatus: DeliveryStatus.received,
        },
      });
      await this.queue(tx, conversation.id, email, ack.text, ack.text, ack.html);
    });
    this.realtime.conversationChanged(null);
    this.outbox.kick();
  }

  // ── Members' support chat, from the app ───────────────────────────────

  /**
   * The member's chat with HCS support: every conversation they started
   * from the app, as one thread. Opening it marks support's answers read,
   * which the Inbox shows as seen.
   */
  async supportChat(user: AuthUser): Promise<SupportChatDto> {
    const mine = { userId: user.id, source: ConversationSource.app };
    const [read, messages] = await this.prisma.$transaction([
      this.prisma.conversation.updateMany({
        where: { ...mine, unreadByMember: true },
        data: { unreadByMember: false, memberReadAt: new Date() },
      }),
      this.prisma.message.findMany({
        where: { conversation: mine },
        orderBy: { createdAt: 'asc' },
        select: {
          id: true,
          direction: true,
          bodyText: true,
          attachments: true,
          createdAt: true,
          memberReaction: true,
          supportReaction: true,
          replyTo: { select: quoted },
          conversation: { select: { adminDeliveredAt: true, adminReadAt: true } },
        },
      }),
    ]);
    if (read.count > 0) {
      this.realtime.adminChanged('conversations');
      // Not waited for: the chat is read whatever Firebase says.
      void this.push.clearBadge(user.id);
    }
    return {
      messages: messages.map((m) => ({
        id: m.id,
        fromSupport: m.direction === MessageDirection.outbound,
        text: m.bodyText,
        createdAt: m.createdAt,
        status: m.direction === MessageDirection.inbound ? receipt(m.createdAt, m.conversation) : null,
        replyTo: toQuote(m.replyTo),
        reactions: { member: m.memberReaction, support: m.supportReaction },
        attachments: withLinks(m.attachments, this.files).flatMap((a) =>
          a.url
            ? [{ kind: attachmentKind([a])!, contentType: a.contentType, size: a.size, url: a.url }]
            : [],
        ),
      })),
    };
  }

  /**
   * The member writes to HCS support, perhaps answering [replyToId]. Their
   * open conversation takes it; with none open, a new one starts in the
   * Inbox and is answered at once, in the member's language, to say the
   * message arrived. [attachments] are the photo or video sent with it
   * (SupportFilesService), already kept.
   */
  async writeToSupport(
    user: AuthUser,
    text: string,
    replyToId?: string,
    attachments: AttachmentInfo[] = [],
  ): Promise<SupportChatDto> {
    const kept = attachments as unknown as Prisma.InputJsonValue;
    if (replyToId) await this.chatMessage(user.id, replyToId);
    const open = await this.openSupportConversation(user);
    // By this clock, the one receipts are stamped with.
    const sentAt = new Date();
    if (open) {
      await this.prisma.$transaction([
        this.prisma.message.create({
          data: {
            conversationId: open,
            direction: MessageDirection.inbound,
            bodyText: text,
            attachments: kept,
            replyToId,
            deliveryStatus: DeliveryStatus.received,
            createdAt: sentAt,
          },
        }),
        this.prisma.conversation.update({
          where: { id: open },
          data: { unreadByAdmin: true, lastMessageAt: sentAt },
        }),
      ]);
    } else {
      const member = await this.prisma.user.findUniqueOrThrow({ where: { id: user.id } });
      const answeredAt = new Date(sentAt.getTime() + 1);
      await this.prisma.conversation.create({
        data: {
          contactEmail: normaliseEmail(member.email),
          contactName: member.fullName,
          subject: SUPPORT_SUBJECT,
          source: ConversationSource.app,
          userId: member.id,
          lastMessageAt: sentAt,
          // The automatic answer comes back with this request, read.
          memberReadAt: answeredAt,
          messages: {
            create: [
              {
                direction: MessageDirection.inbound,
                bodyText: text,
                attachments: kept,
                replyToId,
                deliveryStatus: DeliveryStatus.received,
                createdAt: sentAt,
              },
              {
                direction: MessageDirection.outbound,
                bodyText: supportReceived(member.language),
                deliveryStatus: DeliveryStatus.delivered,
                // Just after the message, so it always reads as its answer.
                createdAt: answeredAt,
              },
            ],
          },
        },
      });
    }
    this.realtime.conversationChanged(user.id);
    return this.supportChat(user);
  }

  /**
   * Support's answers the member has not read: written by an admin after
   * the member last opened the chat.
   */
  async supportUnread(user: Pick<AuthUser, 'id'>): Promise<SupportUnreadDto> {
    const unread = await this.prisma.$queryRaw<{ id: string; bodyText: string; createdAt: Date }[]>`
      SELECT m.id, m.body_text AS "bodyText", m.created_at AS "createdAt"
      FROM messages m
      JOIN conversations c ON c.id = m.conversation_id
      WHERE c.user_id = ${user.id}::uuid
        AND c.source = 'app'
        AND m.direction = 'outbound'
        AND m.author_admin_id IS NOT NULL
        AND (c.member_read_at IS NULL OR m.created_at > c.member_read_at)
      ORDER BY m.created_at DESC`;
    const latest = unread[0];
    return {
      count: unread.length,
      latest: latest ? { id: latest.id, text: preview(latest.bodyText), createdAt: latest.createdAt } : null,
    };
  }

  /**
   * Support's answer [text] on the member's phones, even with the app
   * closed, in place of support's notification before it, with how many
   * answers are unread on the app's icon.
   */
  private async notifyAnswer(userId: string, text: string): Promise<void> {
    try {
      const { count } = await this.supportUnread({ id: userId });
      await this.push.toUser(
        userId,
        (language) => supportAnswerText(language, preview(text)),
        { type: 'support' },
        undefined,
        { channel: SUPPORT_CHANNEL, tag: SUPPORT_TAG, badge: count },
      );
    } catch (error) {
      // The member still finds the answer in the app.
      this.logger.error(`Support's answer not notified to ${userId}`, error as Error);
    }
  }

  /** The member's emoji on a message in their chat, or none. */
  async memberReact(user: AuthUser, messageId: string, emoji: string | null): Promise<SupportChatDto> {
    await this.chatMessage(user.id, messageId);
    await this.prisma.message.update({ where: { id: messageId }, data: { memberReaction: emoji } });
    this.realtime.conversationChanged(user.id);
    return this.supportChat(user);
  }

  /** The member is writing in their support chat: the Inbox shows it. */
  async memberTyping(user: AuthUser): Promise<void> {
    const open = await this.openSupportConversation(user);
    if (open) this.realtime.conversationTyping(open);
  }

  /** The member's open support conversation, if they have one. */
  private async openSupportConversation(user: AuthUser): Promise<string | null> {
    const found = await this.prisma.conversation.findFirst({
      where: { userId: user.id, source: ConversationSource.app, status: ConversationStatus.open },
      orderBy: { lastMessageAt: 'desc' },
      select: { id: true },
    });
    return found?.id ?? null;
  }

  /** [messageId], if it is in [userId]'s support chat. */
  private async chatMessage(userId: string, messageId: string): Promise<void> {
    const found = await this.prisma.message.findFirst({
      where: { id: messageId, conversation: { userId, source: ConversationSource.app } },
      select: { id: true },
    });
    if (!found) throw new NotFoundException('Message not found');
  }

  /**
   * Support chats with member messages no admin's Inbox has loaded yet:
   * they are now, so the member sees two ticks.
   */
  private async markDelivered(): Promise<void> {
    const waiting = await this.prisma.conversation.findMany({
      where: {
        source: ConversationSource.app,
        userId: { not: null },
        unreadByAdmin: true,
        OR: [
          { adminDeliveredAt: null },
          { adminDeliveredAt: { lt: this.prisma.conversation.fields.lastMessageAt } },
        ],
      },
      select: { id: true, userId: true },
    });
    if (waiting.length === 0) return;
    await this.prisma.conversation.updateMany({
      where: { id: { in: waiting.map((c) => c.id) } },
      data: { adminDeliveredAt: new Date() },
    });
    for (const userId of new Set(waiting.map((c) => c.userId!))) this.realtime.messagesChanged(userId);
  }

  // ── Admins ────────────────────────────────────────────────────────────

  async list(query: ConversationQueryDto): Promise<ConversationSummaryDto[]> {
    await this.markDelivered();
    const search = query.search || undefined;
    const conversations = await this.prisma.conversation.findMany({
      where: {
        status: query.status,
        source: query.source,
        ...(search
          ? {
              OR: [
                { contactEmail: { contains: search, mode: 'insensitive' } },
                { contactName: { contains: search, mode: 'insensitive' } },
                { subject: { contains: search, mode: 'insensitive' } },
                { messages: { some: { bodyText: { contains: search, mode: 'insensitive' } } } },
              ],
            }
          : {}),
      },
      orderBy: { lastMessageAt: 'desc' },
      take: 200,
      include: withLatest,
    });
    return conversations.map(toSummary);
  }

  /** Every open Inbox reads this, so it also marks support chats delivered. */
  async unreadCount(): Promise<{ count: number }> {
    await this.markDelivered();
    const count = await this.prisma.conversation.count({
      where: { unreadByAdmin: true, status: ConversationStatus.open },
    });
    return { count };
  }

  /**
   * The whole thread; opening it marks it read, and in a support chat the
   * member's messages turn seen.
   */
  async get(id: string): Promise<ConversationDto> {
    const found = await this.prisma.conversation.findUnique({
      where: { id },
      select: { unreadByAdmin: true, source: true, userId: true },
    });
    if (!found) throw new NotFoundException('Conversation not found');
    const now = new Date();
    const conversation = await this.prisma.conversation.update({
      where: { id },
      data: {
        unreadByAdmin: false,
        ...(isSupportChat(found) ? { adminReadAt: now, adminDeliveredAt: now } : {}),
      },
      include: withThread,
    });
    if (found.unreadByAdmin) {
      this.realtime.adminChanged('conversations');
      if (isSupportChat(found)) this.realtime.messagesChanged(found.userId);
    }
    return toThread(conversation, this.files);
  }

  async update(id: string, body: UpdateConversationDto): Promise<ConversationDto> {
    await this.exists(id);
    const conversation = await this.prisma.conversation.update({
      where: { id },
      data: {
        status: body.status,
        unreadByAdmin: body.unread,
      },
      include: withThread,
    });
    this.realtime.conversationChanged(null);
    return toThread(conversation, this.files);
  }

  /**
   * An admin's reply. In a member's support chat it goes to their app, and
   * nothing is emailed; anyone else gets it by email.
   */
  async reply(id: string, admin: AuthUser, text: string, replyToId?: string): Promise<ConversationDto> {
    const conversation = await this.prisma.conversation.findUnique({
      where: { id },
      include: {
        user: { select: { email: true } },
        messages: { orderBy: { createdAt: 'asc' } },
      },
    });
    if (!conversation) throw new NotFoundException('Conversation not found');

    if (isSupportChat(conversation)) {
      if (replyToId) await this.chatMessage(conversation.userId, replyToId);
      const sentAt = new Date();
      await this.prisma.$transaction([
        this.prisma.message.create({
          data: {
            conversationId: id,
            direction: MessageDirection.outbound,
            bodyText: text,
            replyToId,
            authorAdminId: admin.id,
            deliveryStatus: DeliveryStatus.delivered,
            createdAt: sentAt,
          },
        }),
        // Answering it opens it again, so the member's next message joins it.
        this.prisma.conversation.update({
          where: { id },
          data: {
            status: ConversationStatus.open,
            lastMessageAt: sentAt,
            unreadByAdmin: false,
            unreadByMember: true,
          },
        }),
      ]);
      this.realtime.conversationChanged(conversation.userId);
      void this.notifyAnswer(conversation.userId, text);
      return this.get(id);
    }

    const answering = conversation.messages.filter((m) => m.direction === MessageDirection.inbound).at(-1);
    const email = replyEmail(
      text,
      this.config.mailFromName,
      answering
        ? { name: conversation.contactName || conversation.contactEmail, at: answering.createdAt, text: answering.bodyText }
        : null,
    );
    const to = conversation.user?.email ?? conversation.contactEmail;
    await this.prisma.$transaction(async (tx) => {
      await this.queue(tx, id, to, text, email.text, email.html, admin.id);
      await tx.conversation.update({
        where: { id },
        data: { lastMessageAt: new Date(), unreadByAdmin: false },
      });
    });
    this.realtime.conversationChanged(null);
    this.outbox.kick();
    return this.get(id);
  }

  /** An admin is answering [id]: in a support chat, the member sees it. */
  async adminTyping(id: string): Promise<void> {
    const conversation = await this.prisma.conversation.findUnique({
      where: { id },
      select: { source: true, userId: true },
    });
    if (!conversation) throw new NotFoundException('Conversation not found');
    if (isSupportChat(conversation)) this.realtime.supportTyping(conversation.userId);
  }

  /** Support's emoji on a message in a member's chat, or none. */
  async adminReact(id: string, messageId: string, emoji: string | null): Promise<ConversationDto> {
    const message = await this.prisma.message.findFirst({
      where: { id: messageId, conversationId: id },
      select: { conversation: { select: { source: true, userId: true } } },
    });
    if (!message) throw new NotFoundException('Message not found');
    const { conversation } = message;
    if (!isSupportChat(conversation)) {
      throw new BadRequestException('Only messages in a support chat take reactions');
    }
    await this.prisma.message.update({ where: { id: messageId }, data: { supportReaction: emoji } });
    this.realtime.conversationChanged(conversation.userId);
    return this.get(id);
  }

  /**
   * An outbound message and the job that emails it, in [tx]. It answers
   * the latest email in the thread, so mail apps keep it in the same thread.
   */
  private async queue(
    tx: Prisma.TransactionClient,
    conversationId: string,
    to: string,
    bodyText: string,
    emailText: string,
    emailHtml: string,
    authorAdminId?: string,
  ): Promise<void> {
    const thread = await tx.message.findMany({
      where: { conversationId, smtpMessageId: { not: null } },
      orderBy: { createdAt: 'asc' },
      select: { smtpMessageId: true },
    });
    const ids = thread.map((m) => m.smtpMessageId!);
    await tx.message.create({
      data: {
        conversationId,
        direction: MessageDirection.outbound,
        bodyText,
        fullText: emailText === bodyText ? null : emailText,
        bodyHtml: emailHtml,
        inReplyTo: ids.at(-1),
        references: referencesHeader(ids),
        authorAdminId,
        deliveryStatus: DeliveryStatus.queued,
        // Due by this clock, the one the outbox compares with, rather than
        // the database's: a database clock a little ahead would leave it
        // waiting for the next round.
        outbox: { create: { toAddress: to, nextAttemptAt: new Date() } },
      },
    });
  }

  private async exists(id: string): Promise<void> {
    const found = await this.prisma.conversation.findUnique({ where: { id }, select: { id: true } });
    if (!found) throw new NotFoundException('Conversation not found');
  }
}

/**
 * A member's support chat from the app, answered in the app and never by
 * email. One whose member has since been deleted is emailed like the rest.
 */
function isSupportChat<C extends { source: ConversationSource; userId: string | null }>(
  c: C,
): c is C & { userId: string } {
  return c.source === ConversationSource.app && c.userId !== null;
}

function toSummary(c: ConversationWithLatest | ConversationWithThread): ConversationSummaryDto {
  return {
    id: c.id,
    contactEmail: c.contactEmail,
    contactName: c.contactName,
    subject: c.subject,
    source: c.source,
    status: c.status,
    unread: c.unreadByAdmin,
    lastMessageAt: c.lastMessageAt,
    createdAt: c.createdAt,
    member: c.user,
    memberReadAt: isSupportChat(c) ? c.memberReadAt : null,
    chat: isSupportChat(c),
    // The latest message, for a list (toThread replaces it).
    preview: previewOf(c.messages[0]),
  };
}

function toThread(c: ConversationWithThread, files: SupportFilesService): ConversationDto {
  const messages = c.messages.map(
    (m): MessageDto => ({
      id: m.id,
      direction: m.direction,
      bodyText: m.bodyText,
      fullText: m.fullText,
      bodyHtml: m.bodyHtml,
      attachments: withLinks(m.attachments, files),
      deliveryStatus: m.deliveryStatus,
      error: m.deliveryStatus === DeliveryStatus.failed ? m.outbox?.lastError ?? null : null,
      spam: m.spamVerdict === 'FAIL',
      author: m.author,
      replyTo: toQuote(m.replyTo),
      reactions: { member: m.memberReaction, support: m.supportReaction },
      createdAt: m.createdAt,
    }),
  );
  return {
    ...toSummary(c),
    preview: previewOf(c.messages.at(-1)),
    messages,
  };
}

/** The start of [m], or what it carries when it has no words. */
function previewOf(m: { bodyText: string; attachments: Prisma.JsonValue } | undefined): string {
  return preview(m && shownText(m.bodyText, m.attachments));
}

function toQuote(
  m: { id: string; direction: MessageDirection; bodyText: string; attachments: Prisma.JsonValue } | null,
): QuotedMessage | null {
  return (
    m && {
      id: m.id,
      fromSupport: m.direction === MessageDirection.outbound,
      text: preview(m.bodyText),
      attachment: attachmentKind(m.attachments),
    }
  );
}

/** How far a member's message sent at [at] has got with support. */
function receipt(
  at: Date,
  c: { adminDeliveredAt: Date | null; adminReadAt: Date | null },
): ReceiptStatus {
  if (c.adminReadAt && at <= c.adminReadAt) return 'seen';
  if (c.adminDeliveredAt && at <= c.adminDeliveredAt) return 'delivered';
  return 'sent';
}
