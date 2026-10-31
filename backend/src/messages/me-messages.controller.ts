import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBody, ApiConsumes } from '@nestjs/swagger';
import { AuthUser } from '../core/auth-user';
import { CurrentUser } from '../core/decorators';
import { MemberFileDto, MemberMessageDto, ReactionDto } from './conversation.dto';
import { ConversationsService } from './conversations.service';
import { MAX_SUPPORT_FILE_BYTES, SupportFilesService, UploadedFile as Upload } from './support-files.service';

/**
 * The member's chat with HCS support, from the app: one thread, answered
 * in the app by the admins in the Inbox. Never emailed.
 */
@Controller('me/support')
export class MeMessagesController {
  constructor(
    private readonly conversations: ConversationsService,
    private readonly files: SupportFilesService,
  ) {}

  /** The whole chat; reading it marks support's answers read. */
  @Get()
  chat(@CurrentUser() user: AuthUser) {
    return this.conversations.supportChat(user);
  }

  @Post()
  write(@CurrentUser() user: AuthUser, @Body() body: MemberMessageDto) {
    return this.conversations.writeToSupport(user, body.message, body.replyToId);
  }

  /**
   * A photo or a video (up to 5 MB) for support, perhaps with a few words
   * under it, as a multipart form: `file`, and `message` and `replyToId` as
   * for a message.
   */
  @Post('files')
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file'],
      properties: {
        file: { type: 'string', format: 'binary' },
        message: { type: 'string' },
        replyToId: { type: 'string', format: 'uuid' },
      },
    },
  })
  @UseInterceptors(
    // Held in memory, as multer does with nowhere else given, and only
    // written out once it is known to be a photo or a video.
    FileInterceptor('file', {
      limits: { fileSize: MAX_SUPPORT_FILE_BYTES, files: 1 },
    }),
  )
  async send(
    @CurrentUser() user: AuthUser,
    @UploadedFile() file: Upload | undefined,
    @Body() body: MemberFileDto,
  ) {
    const attachment = await this.files.save(file);
    return this.conversations.writeToSupport(user, body.message ?? '', body.replyToId, [attachment]);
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
