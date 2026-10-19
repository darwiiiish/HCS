import { Module } from '@nestjs/common';
import { AppConfig } from '../core/app-config';
import { AdminConversationsController } from './admin-conversations.controller';
import { ContactController } from './contact.controller';
import { ConversationsService } from './conversations.service';
import { InboundMailService } from './inbound-mail.service';
import { MailController } from './mail.controller';
import { MailEventsService } from './mail-events.service';
import { LogMailTransport, MailTransport, SesMailTransport } from './mail-transport';
import { MeMessagesController } from './me-messages.controller';
import { OutboxService } from './outbox.service';
import { SnsVerifier } from './sns';

/**
 * The Inbox: whoever contacts the club, from the landing page, the app or
 * by email to MAIL_FROM, in one place for admins to read and answer, with
 * the answers emailed through Amazon SES. See DEPLOYMENT.md, "Email".
 */
@Module({
  controllers: [
    ContactController,
    MeMessagesController,
    AdminConversationsController,
    MailController,
  ],
  providers: [
    ConversationsService,
    InboundMailService,
    MailEventsService,
    OutboxService,
    {
      provide: MailTransport,
      inject: [AppConfig],
      useFactory: (config: AppConfig) =>
        config.mailEnabled ? new SesMailTransport(config) : new LogMailTransport(),
    },
    { provide: SnsVerifier, useFactory: () => new SnsVerifier() },
  ],
})
export class MessagesModule {}
