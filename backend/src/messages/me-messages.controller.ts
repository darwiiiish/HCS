import { Body, Controller, Get, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { AuthUser } from '../core/auth-user';
import { CurrentUser } from '../core/decorators';
import { MemberMessageDto, NewMemberMessageDto } from './conversation.dto';
import { ConversationsService } from './conversations.service';

/**
 * The member's conversations with the club, from the app. Only ever the
 * caller's own; the club's replies are emailed to them too.
 */
@Controller('me/messages')
export class MeMessagesController {
  constructor(private readonly conversations: ConversationsService) {}

  @Get()
  list(@CurrentUser() user: AuthUser) {
    return this.conversations.listForMember(user);
  }

  @Post()
  start(@CurrentUser() user: AuthUser, @Body() body: NewMemberMessageDto) {
    return this.conversations.startForMember(user, body);
  }

  /** The whole conversation; reading it marks the club's replies read. */
  @Get(':id')
  get(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.conversations.getForMember(user, id);
  }

  @Post(':id')
  add(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: MemberMessageDto,
  ) {
    return this.conversations.addFromMember(user, id, body.message);
  }
}
