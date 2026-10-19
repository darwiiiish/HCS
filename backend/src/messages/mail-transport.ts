import { DeleteObjectCommand, GetObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { SendEmailCommand, SESv2Client } from '@aws-sdk/client-sesv2';
import { Logger } from '@nestjs/common';
import MailComposer from 'nodemailer/lib/mail-composer';
import { AppConfig } from '../core/app-config';
import { sesMessageIdHeader } from './mail-text';

/** An email the club sends. */
export interface OutgoingEmail {
  to: string;
  subject: string;
  text: string;
  inReplyTo?: string;
  references?: string;
}

/** What SES calls a sent email, and the Message-ID header it gave it. */
export interface SentEmail {
  sesMessageId: string;
  smtpMessageId: string;
}

/**
 * Everything the Inbox needs from AWS: sending through SES, and reading and
 * removing the emails SES received into S3. The e2e tests swap in a fake.
 */
export abstract class MailTransport {
  abstract send(email: OutgoingEmail): Promise<SentEmail>;
  abstract readInbound(bucket: string, key: string): Promise<Buffer>;
  abstract deleteInbound(bucket: string, key: string): Promise<void>;
}

/**
 * A send that will not work however often it is tried (an address SES
 * refuses, a setting that is wrong), as opposed to SES being briefly busy
 * or out of reach.
 */
export class PermanentSendError extends Error {}

const PERMANENT_SES_ERRORS = new Set([
  'MessageRejected',
  'MailFromDomainNotVerifiedException',
  'AccountSuspendedException',
  'SendingPausedException',
  'BadRequestException',
  'NotFoundException',
]);

/** SES, credentials from the EC2 instance role (or AWS_ACCESS_KEY_ID...). */
export class SesMailTransport extends MailTransport {
  private readonly ses: SESv2Client;
  private readonly s3: S3Client;

  constructor(private readonly config: AppConfig) {
    super();
    const region = config.awsRegion;
    this.ses = new SESv2Client({ region });
    this.s3 = new S3Client({ region });
  }

  async send(email: OutgoingEmail): Promise<SentEmail> {
    const from = this.config.mailFrom!;
    const raw = await new MailComposer({
      from: { name: this.config.mailFromName, address: from },
      to: email.to,
      subject: email.subject,
      text: email.text,
      inReplyTo: email.inReplyTo,
      references: email.references,
    })
      .compile()
      .build();
    try {
      const result = await this.ses.send(
        new SendEmailCommand({
          FromEmailAddress: from,
          Destination: { ToAddresses: [email.to] },
          Content: { Raw: { Data: raw } },
          ConfigurationSetName: this.config.sesConfigurationSet,
        }),
      );
      const sesMessageId = result.MessageId!;
      return {
        sesMessageId,
        smtpMessageId: sesMessageIdHeader(sesMessageId, this.config.awsRegion!),
      };
    } catch (error) {
      const { name, $metadata } = error as { name?: string; $metadata?: { httpStatusCode?: number } };
      const status = $metadata?.httpStatusCode ?? 0;
      if (
        PERMANENT_SES_ERRORS.has(name ?? '') ||
        (status >= 400 && status < 500 && status !== 429 && name !== 'TooManyRequestsException')
      ) {
        throw new PermanentSendError(`${name}: ${(error as Error).message}`);
      }
      throw error;
    }
  }

  async readInbound(bucket: string, key: string): Promise<Buffer> {
    const object = await this.s3.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
    return Buffer.from(await object.Body!.transformToByteArray());
  }

  async deleteInbound(bucket: string, key: string): Promise<void> {
    await this.s3.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
  }
}

/**
 * Without MAIL_FROM (development): sends nothing, and logs who would have
 * been emailed. Received email is never announced without AWS, so there is
 * nothing to read.
 */
export class LogMailTransport extends MailTransport {
  private readonly logger = new Logger('Mail');
  private sent = 0;

  async send(email: OutgoingEmail): Promise<SentEmail> {
    this.logger.log(`Not sent (MAIL_FROM unset): to ${email.to}, "${email.subject}"`);
    const id = `dev-${Date.now()}-${++this.sent}`;
    return { sesMessageId: id, smtpMessageId: `<${id}@localhost>` };
  }

  readInbound(): Promise<Buffer> {
    return Promise.reject(new Error('Receiving email needs AWS settings'));
  }

  deleteInbound(): Promise<void> {
    return Promise.resolve();
  }
}
