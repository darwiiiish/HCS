import { Module } from '@nestjs/common';
import { AppConfig } from '../core/app-config';
import { PushModule } from '../push/push.module';
import { AdminConversationsController } from './admin-conversations.controller';
import { ContactController } from './contact.controller';
import { ConversationsService } from './conversations.service';
import { InboundMailService } from './inbound-mail.service';
import { MailController } from './mail.controller';
import { MailEventsService } from './mail-events.service';
import { LogMailTransport, MailTransport, SmtpMailTransport } from './mail-transport';
import { MeMessagesController } from './me-messages.controller';
import { OutboxService } from './outbox.service';
import { SupportFilesController } from './support-files.controller';
import { SupportFilesService } from './support-files.service';

/**
 * The Inbox: whoever contacts the club, from the landing page, the app or
 * by email, in one place for admins to read and answer, with the answers
 * emailed through Brevo. See EMAIL_SETUP.md.
 */
@Module({
  imports: [PushModule],
  controllers: [
    ContactController,
    MeMessagesController,
    AdminConversationsController,
    MailController,
    SupportFilesController,
  ],
  providers: [
    ConversationsService,
    InboundMailService,
    MailEventsService,
    OutboxService,
    SupportFilesService,
    {
      provide: MailTransport,
      inject: [AppConfig],
      useFactory: (config: AppConfig) =>
        config.mailEnabled ? new SmtpMailTransport(config) : new LogMailTransport(),
    },
  ],
  // Other features send their own emails (a password reset code) through it.
  exports: [MailTransport],
})
export class MessagesModule {}
