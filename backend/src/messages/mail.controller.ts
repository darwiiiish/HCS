import {
  Body,
  Controller,
  ForbiddenException,
  HttpCode,
  Logger,
  NotFoundException,
  Post,
} from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { AppConfig } from '../core/app-config';
import { Public } from '../core/decorators';
import { InboundMailService, SesReceipt } from './inbound-mail.service';
import { MailEventsService, SesEvent } from './mail-events.service';
import { isSnsUrl, parseSnsMessage, SnsMessage, SnsVerifier } from './sns';

/**
 * Where Amazon SNS posts what SES has to say: an email arrived for the
 * club (/mail/inbound), or one the club sent was delivered, bounced or
 * complained about (/mail/events). Nobody else may post here: each message
 * must be signed by SNS and come from the topic set in the environment.
 */
@ApiExcludeController()
@Public()
@SkipThrottle()
@Controller('mail')
export class MailController {
  private readonly logger = new Logger(MailController.name);

  constructor(
    private readonly config: AppConfig,
    private readonly verifier: SnsVerifier,
    private readonly inbound: InboundMailService,
    private readonly events: MailEventsService,
  ) {}

  @Post('inbound')
  @HttpCode(200)
  async receive(@Body() body: unknown): Promise<{ outcome: string }> {
    const message = await this.verified(body, this.config.mailInboundTopicArn);
    if (message.Type !== 'Notification') return { outcome: await this.subscription(message) };
    const outcome = await this.inbound.receive(JSON.parse(message.Message) as SesReceipt);
    return { outcome };
  }

  @Post('events')
  @HttpCode(200)
  async event(@Body() body: unknown): Promise<{ outcome: string }> {
    const message = await this.verified(body, this.config.mailEventsTopicArn);
    if (message.Type !== 'Notification') return { outcome: await this.subscription(message) };
    const recorded = await this.events.record(JSON.parse(message.Message) as SesEvent);
    return { outcome: recorded ? 'recorded' : 'duplicate' };
  }

  /** The SNS message in [body], once it is known to be from [topicArn]. */
  private async verified(body: unknown, topicArn: string | undefined): Promise<SnsMessage> {
    // Not set up: as if the route did not exist.
    if (!topicArn) throw new NotFoundException();
    const message = parseSnsMessage(body);
    if (!message || message.TopicArn !== topicArn || !(await this.verifier.verify(message))) {
      throw new ForbiddenException('Not a message from the expected SNS topic');
    }
    return message;
  }

  /** SNS asks once whether this address wants the topic: it does. */
  private async subscription(message: SnsMessage): Promise<string> {
    if (message.Type !== 'SubscriptionConfirmation') return 'ignored';
    if (!message.SubscribeURL || !isSnsUrl(message.SubscribeURL)) {
      throw new ForbiddenException('Unexpected subscription address');
    }
    const response = await fetch(message.SubscribeURL, { signal: AbortSignal.timeout(10_000) });
    if (!response.ok) throw new Error(`Confirming the SNS subscription failed: HTTP ${response.status}`);
    this.logger.log(`Subscribed to ${message.TopicArn}`);
    return 'subscribed';
  }
}
