import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { Public } from '../core/decorators';
import { ContactDto } from './conversation.dto';
import { ConversationsService } from './conversations.service';

/** Messages per 10 minutes from one email address (see RateLimitGuard). */
const CONTACT_LIMIT = { default: { limit: 5, ttl: 10 * 60_000 } };

/** The landing page's contact form. */
@Public()
@Controller('contact')
export class ContactController {
  constructor(private readonly conversations: ConversationsService) {}

  @Throttle(CONTACT_LIMIT)
  @Post()
  @HttpCode(204)
  async contact(@Body() body: ContactDto): Promise<void> {
    await this.conversations.fromContactForm(body);
  }
}
