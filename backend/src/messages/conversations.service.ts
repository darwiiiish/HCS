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
  MemberConversationDto,
  MessageDto,
  NewMemberMessageDto,
  preview,
  UpdateConversationDto,
} from './conversation.dto';
import { acknowledgement, replyEmail } from './mail-templates';
import { referencesHeader } from './mail-text';
import { OutboxService } from './outbox.service';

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
 * landing page, the app or by email (InboundMailService), and the club's
 * replies. Replies are queued with the message in one transaction and
 * emailed by OutboxService.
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

  // ── Members, from the app ─────────────────────────────────────────────

  async startForMember(user: AuthUser, body: NewMemberMessageDto): Promise<MemberConversationDto> {
    const member = await this.prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    const conversation = await this.prisma.conversation.create({
      data: {
        contactEmail: normaliseEmail(member.email),
        contactName: member.fullName,
        subject: body.subject,
        source: ConversationSource.app,
        userId: member.id,
        messages: {
          create: {
            direction: MessageDirection.inbound,
            bodyText: body.message,
            deliveryStatus: DeliveryStatus.received,
          },
        },
      },
    });
    this.realtime.conversationChanged(user.id);
    return this.getForMember(user, conversation.id);
  }

  async addFromMember(user: AuthUser, id: string, text: string): Promise<MemberConversationDto> {
    await this.ownedBy(user, id);
    await this.prisma.$transaction([
      this.prisma.message.create({
        data: {
          conversationId: id,
          direction: MessageDirection.inbound,
          bodyText: text,
          deliveryStatus: DeliveryStatus.received,
        },
      }),
      this.prisma.conversation.update({
        where: { id },
        data: {
          status: ConversationStatus.open,
          unreadByAdmin: true,
          lastMessageAt: new Date(),
        },
      }),
    ]);
    this.realtime.conversationChanged(user.id);
    return this.getForMember(user, id);
  }

  async listForMember(user: AuthUser): Promise<MemberConversationDto[]> {
    const conversations = await this.prisma.conversation.findMany({
      where: { userId: user.id },
      orderBy: { lastMessageAt: 'desc' },
      include: withLatest,
    });
    return conversations.map((c) => ({
      id: c.id,
      subject: c.subject,
      status: c.status,
      unread: c.unreadByMember,
      lastMessageAt: c.lastMessageAt,
      preview: preview(c.messages[0]?.bodyText),
    }));
  }

  /**
   * One of the member's conversations; opening it marks it read, which the
   * member's other screens and devices are told so their lists catch up.
   */
  async getForMember(user: AuthUser, id: string): Promise<MemberConversationDto> {
    const wasUnread = (await this.ownedBy(user, id)).unreadByMember;
    const c = await this.prisma.conversation.update({
      where: { id },
      data: { unreadByMember: false },
      include: { messages: { orderBy: { createdAt: 'asc' } } },
    });
    if (wasUnread) this.realtime.messagesChanged(user.id);
    // All of it: the contact form's automatic acknowledgement never goes to
    // a member's conversation.
    const messages = c.messages;
    return {
      id: c.id,
      subject: c.subject,
      status: c.status,
      unread: false,
      lastMessageAt: c.lastMessageAt,
      preview: preview(messages.at(-1)?.bodyText),
      messages: messages.map((m) => ({
        id: m.id,
        fromClub: m.direction === MessageDirection.outbound,
        text: m.bodyText,
        createdAt: m.createdAt,
      })),
    };
  }

  /** 404 unless conversation [id] is the member's own. */
  private async ownedBy(user: AuthUser, id: string): Promise<{ unreadByMember: boolean }> {
    const found = await this.prisma.conversation.findFirst({
      where: { id, userId: user.id },
      select: { unreadByMember: true },
    });
    if (!found) throw new NotFoundException('Conversation not found');
    return found;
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
   * An admin's reply: emailed to the person (a member's to their account's
   * address), and shown in the app when the person is a member.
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

    const answering = conversation.messages.filter((m) => m.direction === MessageDirection.inbound).at(-1);
    const email = replyEmail(
      text,
      this.config.mailFromName,
      answering
        ? { name: conversation.contactName || conversation.contactEmail, at: answering.createdAt, text: answering.bodyText }
        : null,
      conversation.userId !== null,
    );
    const to = conversation.user?.email ?? conversation.contactEmail;
    await this.prisma.$transaction(async (tx) => {
      await this.queue(tx, id, to, text, email, admin.id);
      await tx.conversation.update({
        where: { id },
        data: {
          lastMessageAt: new Date(),
          unreadByAdmin: false,
          unreadByMember: conversation.userId !== null,
        },
      });
    });
    this.realtime.conversationChanged(conversation.userId);
    this.outbox.kick();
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
        outbox: { create: { toAddress: to } },
      },
    });
  }

  private async exists(id: string): Promise<void> {
    const found = await this.prisma.conversation.findUnique({ where: { id }, select: { id: true } });
    if (!found) throw new NotFoundException('Conversation not found');
  }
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
