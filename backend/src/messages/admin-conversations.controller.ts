import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { Role } from '@prisma/client';
import { AuthUser } from '../core/auth-user';
import { CurrentUser, Roles } from '../core/decorators';
import { ConversationQueryDto, ReplyDto, UpdateConversationDto } from './conversation.dto';
import { ConversationsService } from './conversations.service';

/** The admin website's Inbox. */
@Roles(Role.admin)
@Controller('admin/conversations')
export class AdminConversationsController {
  constructor(private readonly conversations: ConversationsService) {}

  @Get()
  list(@Query() query: ConversationQueryDto) {
    return this.conversations.list(query);
  }

  /** Open conversations with something new, for the Inbox badge. */
  @Get('unread-count')
  unreadCount() {
    return this.conversations.unreadCount();
  }

  /** The whole thread; opening it marks it read. */
  @Get(':id')
  get(@Param('id', ParseUUIDPipe) id: string) {
    return this.conversations.get(id);
  }

  @Post(':id/reply')
  reply(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: ReplyDto,
    @CurrentUser() admin: AuthUser,
  ) {
    return this.conversations.reply(id, admin, body.message);
  }

  /** The admin is writing a reply: sent every few seconds while they type. */
  @Post(':id/typing')
  @HttpCode(HttpStatus.NO_CONTENT)
  typing(@Param('id', ParseUUIDPipe) id: string) {
    return this.conversations.adminTyping(id);
  }

  /** Close or reopen it, or mark it unread again. */
  @Patch(':id')
  update(@Param('id', ParseUUIDPipe) id: string, @Body() body: UpdateConversationDto) {
    return this.conversations.update(id, body);
  }
}
