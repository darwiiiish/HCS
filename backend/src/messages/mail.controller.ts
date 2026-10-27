import { timingSafeEqual } from 'node:crypto';
import {
  Body,
  Controller,
  ForbiddenException,
  Headers,
  HttpCode,
  NotFoundException,
  Post,
} from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { AppConfig } from '../core/app-config';
import { Public } from '../core/decorators';
import { BrevoInboundEmail, InboundMailService, InboundOutcome } from './inbound-mail.service';
import { BrevoEvent, MailEventsService } from './mail-events.service';

/**
 * Where Brevo's webhooks post: emails it received for the club
 * (/mail/inbound), and what became of the ones the club sent
 * (/mail/events). Nobody else may post here: each request must carry
 * MAIL_WEBHOOK_TOKEN in the X-HCS-Webhook-Token header.
 */
@ApiExcludeController()
@Public()
@SkipThrottle()
@Controller('mail')
export class MailController {
  constructor(
    private readonly config: AppConfig,
    private readonly inbound: InboundMailService,
    private readonly events: MailEventsService,
  ) {}

  @Post('inbound')
  @HttpCode(200)
  async receive(
    @Headers('x-hcs-webhook-token') token: string | undefined,
    @Body() body: { items?: BrevoInboundEmail[] } | undefined,
  ): Promise<{ outcomes: InboundOutcome[] }> {
    this.authorise(token);
    const outcomes: InboundOutcome[] = [];
    for (const email of Array.isArray(body?.items) ? body.items : []) {
      outcomes.push(await this.inbound.receive(email));
    }
    return { outcomes };
  }

  @Post('events')
  @HttpCode(200)
  async event(
    @Headers('x-hcs-webhook-token') token: string | undefined,
    @Body() body: BrevoEvent | BrevoEvent[] | undefined,
  ): Promise<{ recorded: number }> {
    this.authorise(token);
    let recorded = 0;
    for (const event of Array.isArray(body) ? body : body ? [body] : []) {
      if (await this.events.record(event)) recorded++;
    }
    return { recorded };
  }

  private authorise(token: string | undefined): void {
    const expected = this.config.mailWebhookToken;
    // Not set up: as if the route did not exist.
    if (!expected) throw new NotFoundException();
    const given = Buffer.from(token ?? '');
    const wanted = Buffer.from(expected);
    if (given.length !== wanted.length || !timingSafeEqual(given, wanted)) {
      throw new ForbiddenException('Not a webhook from Brevo');
    }
  }
}
