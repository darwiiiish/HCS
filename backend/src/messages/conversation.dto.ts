import {
  ConversationSource,
  ConversationStatus,
  DeliveryStatus,
  Language,
  MessageDirection,
} from '@prisma/client';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsEmail,
  IsEnum,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

/** Longest message anyone can type, in characters. */
export const MAX_MESSAGE_LENGTH = 10_000;

/** The landing page's contact form. */
export class ContactDto {
  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  name: string;

  @Transform(trim)
  @IsEmail()
  @MaxLength(254)
  email: string;

  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  subject: string;

  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(MAX_MESSAGE_LENGTH)
  message: string;

  /**
   * A field people cannot see and bots fill in. Anything in it, and the
   * form is thanked and ignored.
   */
  @IsOptional()
  @IsString()
  @MaxLength(500)
  website?: string;

  /** The page's language, for the confirmation email. */
  @IsOptional()
  @IsEnum(Language)
  language?: Language;
}

/** The emoji anyone can react to a support chat message with. */
export const REACTIONS = ['👍', '❤️', '😂', '😮', '😢', '🙏'] as const;

/** A member writing in their support chat. */
export class MemberMessageDto {
  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(MAX_MESSAGE_LENGTH)
  message: string;

  /** The earlier message in the chat this one answers. */
  @IsOptional()
  @IsUUID()
  replyToId?: string;
}

/**
 * A photo or a video the member sends support (the multipart's `file`),
 * perhaps with a few words under it.
 */
export class MemberFileDto {
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(MAX_MESSAGE_LENGTH)
  message?: string;

  /** The earlier message in the chat this one answers. */
  @IsOptional()
  @IsUUID()
  replyToId?: string;
}

/** An admin's reply: in the app for a support chat, emailed otherwise. */
export class ReplyDto {
  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(MAX_MESSAGE_LENGTH)
  message: string;

  /** Support chats: the earlier message this one answers. */
  @IsOptional()
  @IsUUID()
  replyToId?: string;
}

/** An emoji on a support chat message, or null to take it off. */
export class ReactionDto {
  @IsOptional()
  @IsIn(REACTIONS)
  emoji?: string | null;
}

export class UpdateConversationDto {
  @IsOptional()
  @IsEnum(ConversationStatus)
  status?: ConversationStatus;

  /** Puts a read conversation back as unread. */
  @IsOptional()
  @IsBoolean()
  unread?: boolean;
}

export class ConversationQueryDto {
  @IsOptional()
  @IsEnum(ConversationStatus)
  status?: ConversationStatus;

  @IsOptional()
  @IsEnum(ConversationSource)
  source?: ConversationSource;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(200)
  search?: string;
}

export interface AttachmentInfo {
  filename: string;
  contentType: string;
  size: number;
  /**
   * Where it is kept (SupportFilesService), for a photo or a video sent
   * from the app's chat; an email's attachments are only listed.
   */
  file?: string;
}

/** A kept attachment, with a signed link to it. */
export interface LinkedAttachment extends AttachmentInfo {
  /** Null for an email's, which are not kept. */
  url: string | null;
}

export type AttachmentKind = 'image' | 'video';

/** Whether a message's kept attachment is a photo or a video; null without one. */
export function attachmentKind(attachments: unknown): AttachmentKind | null {
  const kept = (attachments as AttachmentInfo[] | null)?.find((a) => a.file);
  if (!kept) return null;
  return kept.contentType.startsWith('video/') ? 'video' : 'image';
}

/** A message's words, or for a photo or video sent alone, what it is. */
export function shownText(bodyText: string, attachments: unknown): string {
  if (bodyText.trim()) return bodyText;
  const kind = attachmentKind(attachments);
  return kind === 'video' ? '🎥 Video' : kind === 'image' ? '📷 Photo' : bodyText;
}

/** A conversation in the Inbox list. */
export interface ConversationSummaryDto {
  id: string;
  contactEmail: string;
  contactName: string;
  subject: string;
  source: ConversationSource;
  status: ConversationStatus;
  unread: boolean;
  lastMessageAt: Date;
  createdAt: Date;
  /** Set when the person is a member of the club. */
  member: { id: string; fullName: string } | null;
  /**
   * A member's support chat from the app: when they last opened it, so
   * support's messages from before then are seen. Null for conversations
   * answered by email, and for a chat the member has not opened since.
   */
  memberReadAt: Date | null;
  /** Answered in the member's app rather than by email. */
  chat: boolean;
  /** The start of the latest message. */
  preview: string;
}

export interface MessageDto {
  id: string;
  direction: MessageDirection;
  bodyText: string;
  /** The whole email, quoted history included, when it differs. */
  fullText: string | null;
  bodyHtml: string | null;
  attachments: LinkedAttachment[];
  deliveryStatus: DeliveryStatus;
  /** Why sending failed, when it did. */
  error: string | null;
  spam: boolean;
  /** The admin who wrote it; null for the club's automatic emails. */
  author: { id: string; fullName: string } | null;
  /** Support chats: the earlier message this one answers. */
  replyTo: QuotedMessage | null;
  /** Support chats: the member's emoji on it, and support's. */
  reactions: Reactions;
  createdAt: Date;
}

/** The start of a message being answered, shown above the answer. */
export interface QuotedMessage {
  id: string;
  fromSupport: boolean;
  text: string;
  /** What it carries, for a quote of a photo or video with no words. */
  attachment: AttachmentKind | null;
}

export interface Reactions {
  member: string | null;
  support: string | null;
}

/**
 * How far the member's own message has got, as WhatsApp shows it: on the
 * server (sent), loaded by an admin's Inbox (delivered), opened by an admin
 * (seen).
 */
export type ReceiptStatus = 'sent' | 'delivered' | 'seen';

export interface ConversationDto extends ConversationSummaryDto {
  messages: MessageDto[];
}

/**
 * The member's chat with HCS support, as the app shows it: every
 * conversation they started from the app, as one thread, oldest first.
 */
export interface SupportChatDto {
  messages: {
    id: string;
    fromSupport: boolean;
    text: string;
    createdAt: Date;
    /** The member's own messages only; null on support's. */
    status: ReceiptStatus | null;
    replyTo: QuotedMessage | null;
    reactions: Reactions;
    /** The photos and videos sent with it. */
    attachments: { kind: AttachmentKind; contentType: string; size: number; url: string }[];
  }[];
}

/**
 * What the app shows outside the chat: how many of support's answers the
 * member has not read, for the red counters, and the newest of them, for
 * the phone's notification. The automatic "we received it" never counts.
 */
export interface SupportUnreadDto {
  count: number;
  latest: { id: string; text: string; createdAt: Date } | null;
}

const PREVIEW_LENGTH = 140;

export function preview(text: string | undefined): string {
  const flat = (text ?? '').replace(/\s+/g, ' ').trim();
  return flat.length > PREVIEW_LENGTH ? `${flat.slice(0, PREVIEW_LENGTH - 1)}…` : flat;
}
