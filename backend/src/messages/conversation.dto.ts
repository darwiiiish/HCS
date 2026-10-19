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
  IsOptional,
  IsString,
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

/** A member starting a conversation from the app. */
export class NewMemberMessageDto {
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
}

/** A member writing again in one of their conversations. */
export class MemberMessageDto {
  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(MAX_MESSAGE_LENGTH)
  message: string;
}

/** An admin's reply, emailed to the person. */
export class ReplyDto {
  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(MAX_MESSAGE_LENGTH)
  message: string;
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
  attachments: AttachmentInfo[];
  deliveryStatus: DeliveryStatus;
  /** Why sending failed, when it did. */
  error: string | null;
  spam: boolean;
  /** The admin who wrote it; null for the club's automatic emails. */
  author: { id: string; fullName: string } | null;
  createdAt: Date;
}

export interface ConversationDto extends ConversationSummaryDto {
  messages: MessageDto[];
}

/** A member's own conversation, as the app shows it. */
export interface MemberConversationDto {
  id: string;
  subject: string;
  status: ConversationStatus;
  /** The club has replied since the member last opened it. */
  unread: boolean;
  lastMessageAt: Date;
  preview: string;
  messages?: { id: string; fromClub: boolean; text: string; createdAt: Date }[];
}

const PREVIEW_LENGTH = 140;

export function preview(text: string | undefined): string {
  const flat = (text ?? '').replace(/\s+/g, ' ').trim();
  return flat.length > PREVIEW_LENGTH ? `${flat.slice(0, PREVIEW_LENGTH - 1)}…` : flat;
}
