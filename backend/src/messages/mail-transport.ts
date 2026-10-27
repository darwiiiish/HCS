import { randomUUID } from 'node:crypto';
import { Logger } from '@nestjs/common';
import { createTransport, Transporter } from 'nodemailer';
import { AppConfig } from '../core/app-config';
import { messageIdsIn } from './mail-text';

/** An email the club sends. */
export interface OutgoingEmail {
  to: string;
  subject: string;
  text: string;
  /** The same email as HTML, shown by mail apps that can; [text] by the rest. */
  html?: string;
  inReplyTo?: string;
  references?: string;
}

/** The ids a sent email goes by. */
export interface SentEmail {
  /** The relay's id for it, which its delivery reports carry. */
  providerMessageId: string;
  /** Its Message-ID header, which a reply's In-Reply-To names. */
  smtpMessageId: string;
}

/** Sends the club's email. The e2e tests swap in a fake. */
export abstract class MailTransport {
  abstract send(email: OutgoingEmail): Promise<SentEmail>;
}

/**
 * A send that will not work however often it is tried (an address the
 * relay refuses, a wrong login), as opposed to the relay being briefly busy
 * or out of reach.
 */
export class PermanentSendError extends Error {}

/** SMTP failures worth no retry: refused for good (5xx), or our own fault. */
function isPermanent(error: unknown): boolean {
  const { code, responseCode } = error as { code?: string; responseCode?: number };
  if (code === 'EAUTH' || code === 'EENVELOPE' || code === 'EMESSAGE') return true;
  return responseCode !== undefined && responseCode >= 500;
}

/**
 * An SMTP relay: Brevo's (smtp-relay.brevo.com) unless SMTP_HOST says
 * otherwise. SMTP rather than Brevo's HTTP API, because only SMTP lets the
 * club set In-Reply-To and References, which keep an answer in the same
 * thread in the person's mailbox.
 */
export class SmtpMailTransport extends MailTransport {
  private readonly smtp: Transporter;

  constructor(private readonly config: AppConfig) {
    super();
    const implicitTls = config.smtpPort === 465;
    this.smtp = createTransport({
      host: config.smtpHost,
      port: config.smtpPort,
      secure: implicitTls,
      requireTLS: !implicitTls,
      auth: { user: config.smtpUser!, pass: config.smtpPassword! },
      connectionTimeout: 20_000,
      greetingTimeout: 20_000,
      socketTimeout: 60_000,
    });
  }

  async send(email: OutgoingEmail): Promise<SentEmail> {
    const from = this.config.mailFrom!;
    const smtpMessageId = `<${randomUUID()}@${from.split('@')[1]}>`;
    try {
      const info = await this.smtp.sendMail({
        from: { name: this.config.mailFromName, address: from },
        replyTo: this.config.mailReplyTo,
        to: email.to,
        subject: email.subject,
        text: email.text,
        html: email.html,
        messageId: smtpMessageId,
        inReplyTo: email.inReplyTo,
        references: email.references,
      });
      // The relay names the email it queued in its reply ("250 ... <id>").
      const relayId = messageIdsIn(String(info.response ?? ''))[0];
      return { providerMessageId: relayId ?? smtpMessageId, smtpMessageId };
    } catch (error) {
      if (isPermanent(error)) throw new PermanentSendError((error as Error).message);
      throw error;
    }
  }
}

/**
 * Without MAIL_FROM (development): sends nothing, and logs who would have
 * been emailed.
 */
export class LogMailTransport extends MailTransport {
  private readonly logger = new Logger('Mail');
  private sent = 0;

  async send(email: OutgoingEmail): Promise<SentEmail> {
    this.logger.log(`Not sent (MAIL_FROM unset): to ${email.to}, "${email.subject}"`);
    const id = `<dev-${Date.now()}-${++this.sent}@localhost>`;
    return { providerMessageId: id, smtpMessageId: id };
  }
}
