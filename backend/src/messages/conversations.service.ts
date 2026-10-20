import { Injectable, NotFoundException } from '@nestjs/common';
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
import { RealtimeService } from '../realtime/realtime.service';
import {
  AttachmentInfo,
  ContactDto,
  ConversationDto,
  ConversationQueryDto,
  ConversationSummaryDto,
  MessageDto,
  preview,
  SupportChatDto,
  UpdateConversationDto,
} from './conversation.dto';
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
    select: { bodyText: true },
  },
} satisfies Prisma.ConversationInclude;

type ConversationWithLatest = Prisma.ConversationGetPayload<{ include: typeof withLatest }>;

const withThread = {
  user: { select: { id: true, fullName: true } },
  messages: {
    orderBy: { createdAt: 'asc' },
    include: {
      author: { select: { id: true, fullName: true } },
      outbox: { select: { lastError: true } },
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
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: AppConfig,
    private readonly realtime: RealtimeService,
    private readonly outbox: OutboxService,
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
      await this.queue(tx, conversation.id, email, ack.text, ack.text);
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
        data: { unreadByMember: false },
      }),
      this.prisma.message.findMany({
        where: { conversation: mine },
        orderBy: { createdAt: 'asc' },
        select: { id: true, direction: true, bodyText: true, createdAt: true },
      }),
    ]);
    if (read.count > 0) this.realtime.adminChanged('conversations');
    return {
      messages: messages.map((m) => ({
        id: m.id,
        fromSupport: m.direction === MessageDirection.outbound,
        text: m.bodyText,
        createdAt: m.createdAt,
      })),
    };
  }

  /**
   * The member writes to HCS support. Their open conversation takes it;
   * with none open, a new one starts in the Inbox and is answered at once,
   * in the member's language, to say the message arrived.
   */
  async writeToSupport(user: AuthUser, text: string): Promise<SupportChatDto> {
    const open = await this.openSupportConversation(user);
    if (open) {
      await this.prisma.$transaction([
        this.prisma.message.create({
          data: {
            conversationId: open,
            direction: MessageDirection.inbound,
            bodyText: text,
            deliveryStatus: DeliveryStatus.received,
          },
        }),
        this.prisma.conversation.update({
          where: { id: open },
          data: { unreadByAdmin: true, lastMessageAt: new Date() },
        }),
      ]);
    } else {
      const member = await this.prisma.user.findUniqueOrThrow({ where: { id: user.id } });
      const sentAt = new Date();
      await this.prisma.conversation.create({
        data: {
          contactEmail: normaliseEmail(member.email),
          contactName: member.fullName,
          subject: SUPPORT_SUBJECT,
          source: ConversationSource.app,
          userId: member.id,
          lastMessageAt: sentAt,
          messages: {
            create: [
              {
                direction: MessageDirection.inbound,
                bodyText: text,
                deliveryStatus: DeliveryStatus.received,
                createdAt: sentAt,
              },
              {
                direction: MessageDirection.outbound,
                bodyText: supportReceived(member.language),
                deliveryStatus: DeliveryStatus.delivered,
                // Just after the message, so it always reads as its answer.
                createdAt: new Date(sentAt.getTime() + 1),
              },
            ],
          },
        },
      });
    }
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

  // ── Admins ────────────────────────────────────────────────────────────

  async list(query: ConversationQueryDto): Promise<ConversationSummaryDto[]> {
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

  async unreadCount(): Promise<{ count: number }> {
    const count = await this.prisma.conversation.count({
      where: { unreadByAdmin: true, status: ConversationStatus.open },
    });
    return { count };
  }

  /** The whole thread; opening it marks it read. */
  async get(id: string): Promise<ConversationDto> {
    const found = await this.prisma.conversation.findUnique({ where: { id }, select: { unreadByAdmin: true } });
    if (!found) throw new NotFoundException('Conversation not found');
    const conversation = await this.prisma.conversation.update({
      where: { id },
      data: { unreadByAdmin: false },
      include: withThread,
    });
    if (found.unreadByAdmin) this.realtime.adminChanged('conversations');
    return toThread(conversation);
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
    return toThread(conversation);
  }

  /**
   * An admin's reply. In a member's support chat it goes to their app, and
   * nothing is emailed; anyone else gets it by email.
   */
  async reply(id: string, admin: AuthUser, text: string): Promise<ConversationDto> {
    const conversation = await this.prisma.conversation.findUnique({
      where: { id },
      include: {
        user: { select: { email: true } },
        messages: { orderBy: { createdAt: 'asc' } },
      },
    });
    if (!conversation) throw new NotFoundException('Conversation not found');

    if (isSupportChat(conversation)) {
      await this.prisma.$transaction([
        this.prisma.message.create({
          data: {
            conversationId: id,
            direction: MessageDirection.outbound,
            bodyText: text,
            authorAdminId: admin.id,
            deliveryStatus: DeliveryStatus.delivered,
          },
        }),
        // Answering it opens it again, so the member's next message joins it.
        this.prisma.conversation.update({
          where: { id },
          data: {
            status: ConversationStatus.open,
            lastMessageAt: new Date(),
            unreadByAdmin: false,
            unreadByMember: true,
          },
        }),
      ]);
      this.realtime.conversationChanged(conversation.userId);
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
      await this.queue(tx, id, to, text, email, admin.id);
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
    seenByMember: isSupportChat(c) ? !c.unreadByMember : null,
    // The latest message, for a list (toThread replaces it).
    preview: preview(c.messages[0]?.bodyText),
  };
}

function toThread(c: ConversationWithThread): ConversationDto {
  const messages = c.messages.map(
    (m): MessageDto => ({
      id: m.id,
      direction: m.direction,
      bodyText: m.bodyText,
      fullText: m.fullText,
      bodyHtml: m.bodyHtml,
      attachments: m.attachments as unknown as AttachmentInfo[],
      deliveryStatus: m.deliveryStatus,
      error: m.deliveryStatus === DeliveryStatus.failed ? m.outbox?.lastError ?? null : null,
      spam: m.spamVerdict === 'FAIL',
      author: m.author,
      createdAt: m.createdAt,
    }),
  );
  return {
    ...toSummary(c),
    preview: preview(messages.at(-1)?.bodyText),
    messages,
  };
}
