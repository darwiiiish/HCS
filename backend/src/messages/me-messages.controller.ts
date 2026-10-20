import { Body, Controller, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, Post, Put } from '@nestjs/common';
import { AuthUser } from '../core/auth-user';
import { CurrentUser } from '../core/decorators';
import { MemberMessageDto, ReactionDto } from './conversation.dto';
import { ConversationsService } from './conversations.service';

/**
 * The member's chat with HCS support, from the app: one thread, answered
 * in the app by the admins in the Inbox. Never emailed.
 */
@Controller('me/support')
export class MeMessagesController {
  constructor(private readonly conversations: ConversationsService) {}

  /** The whole chat; reading it marks support's answers read. */
  @Get()
  chat(@CurrentUser() user: AuthUser) {
    return this.conversations.supportChat(user);
  }

  @Post()
  write(@CurrentUser() user: AuthUser, @Body() body: MemberMessageDto) {
    return this.conversations.writeToSupport(user, body.message, body.replyToId);
  }

  /** The member's emoji on a message in the chat; null takes it off. */
  @Put('messages/:id/reaction')
  react(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: ReactionDto,
  ) {
    return this.conversations.memberReact(user, id, body.emoji ?? null);
  }

  /**
   * How many of support's answers the member has not read, and the newest:
   * for the app's red counters and its notification. Reading it changes
   * nothing.
   */
  @Get('unread')
  unread(@CurrentUser() user: AuthUser) {
    return this.conversations.supportUnread(user);
  }

  /** The member is writing: sent every few seconds while they type. */
  @Post('typing')
  @HttpCode(HttpStatus.NO_CONTENT)
  typing(@CurrentUser() user: AuthUser) {
    return this.conversations.memberTyping(user);
  }
}
