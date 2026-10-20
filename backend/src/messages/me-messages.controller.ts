import { Body, Controller, Get, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { AuthUser } from '../core/auth-user';
import { CurrentUser } from '../core/decorators';
import { MemberMessageDto } from './conversation.dto';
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
    return this.conversations.writeToSupport(user, body.message);
  }

  /** The member is writing: sent every few seconds while they type. */
  @Post('typing')
  @HttpCode(HttpStatus.NO_CONTENT)
  typing(@CurrentUser() user: AuthUser) {
    return this.conversations.memberTyping(user);
  }
}
