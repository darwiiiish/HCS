import { Role } from '@prisma/client';
import { OutgoingEmail, MailTransport, PermanentSendError, SentEmail } from '../src/messages/mail-transport';
import { SnsVerifier } from '../src/messages/sns';
import { bearer, createUser, Harness, login, startApp } from './harness';
import { signedSnsMessage, testSnsVerifier } from './sns-signing';

const INBOUND_TOPIC = 'arn:aws:sns:eu-west-1:123:hcs-inbound';
const EVENTS_TOPIC = 'arn:aws:sns:eu-west-1:123:hcs-ses-events';
const BUCKET = 'hcs-inbound-mail';

/** SES and S3, in memory. */
class FakeTransport extends MailTransport {
  sent: (OutgoingEmail & SentEmail)[] = [];
  objects = new Map<string, Buffer>();
  deleted: string[] = [];
  /** Thrown by the next send, if set. */
  failNext: Error | null = null;

  async send(email: OutgoingEmail): Promise<SentEmail> {
    if (this.failNext) {
      const error = this.failNext;
      this.failNext = null;
      throw error;
    }
    const sesMessageId = `0102-ses-${this.sent.length + 1}`;
    const result = { sesMessageId, smtpMessageId: `<${sesMessageId}@eu-west-1.amazonses.com>` };
    this.sent.push({ ...email, ...result });
    return result;
  }

  async readInbound(bucket: string, key: string): Promise<Buffer> {
    const object = this.objects.get(`${bucket}/${key}`);
    if (!object) throw new Error('NoSuchKey');
    return object;
  }

  async deleteInbound(bucket: string, key: string): Promise<void> {
    this.deleted.push(`${bucket}/${key}`);
    this.objects.delete(`${bucket}/${key}`);
  }
}

/** A raw email as SES would store it in S3. */
function rawEmail(fields: {
  from: string;
  subject: string;
  text: string;
  messageId: string;
  inReplyTo?: string;
  headers?: string[];
}): Buffer {
  return Buffer.from(
    [
      `From: ${fields.from}`,
      'To: HCS@horsecaresolutions.com',
      `Subject: ${fields.subject}`,
      `Message-ID: ${fields.messageId}`,
      ...(fields.inReplyTo ? [`In-Reply-To: ${fields.inReplyTo}`, `References: ${fields.inReplyTo}`] : []),
      ...(fields.headers ?? []),
      'Date: Sat, 18 Oct 2026 10:00:00 +0000',
      'MIME-Version: 1.0',
      'Content-Type: text/plain; charset=utf-8',
      'Content-Transfer-Encoding: 8bit',
      '',
      fields.text,
    ].join('\r\n'),
  );
}

describe('the Inbox', () => {
  let h: Harness;
  const mail = new FakeTransport();
  let admin: string;
  let alice: { id: string; token: string };
  let bob: string;
  const saved = { ...process.env };
  let received = 0;

  beforeAll(async () => {
    Object.assign(process.env, {
      AWS_REGION: 'eu-west-1',
      MAIL_FROM: 'HCS@horsecaresolutions.com',
      MAIL_INBOUND_BUCKET: BUCKET,
      MAIL_INBOUND_TOPIC_ARN: INBOUND_TOPIC,
      MAIL_EVENTS_TOPIC_ARN: EVENTS_TOPIC,
    });
    h = await startApp((builder) =>
      builder
        .overrideProvider(MailTransport)
        .useValue(mail)
        .overrideProvider(SnsVerifier)
        .useValue(testSnsVerifier()),
    );
    await createUser(h.prisma, 'admin@club.test', Role.admin);
    const a = await createUser(h.prisma, 'alice@club.test');
    await createUser(h.prisma, 'bob@club.test');
    admin = (
      await h.http().post('/auth/admin/login').send({ email: 'admin@club.test', password: 'password123' })
    ).body.accessToken;
    alice = { id: a.id, token: (await login(h, 'alice@club.test')).accessToken };
    bob = (await login(h, 'bob@club.test')).accessToken;
  });
  afterAll(async () => {
    await h.close();
    process.env = saved;
  });

  const asAdmin = {
    get: (path: string) => h.http().get(path).set(bearer(admin)),
    post: (path: string, body: object) => h.http().post(path).set(bearer(admin)).send(body),
    patch: (path: string, body: object) => h.http().patch(path).set(bearer(admin)).send(body),
  };

  /** Waits for the outbox to finish with every queued email. */
  async function settled(): Promise<void> {
    for (let i = 0; i < 100; i++) {
      const waiting = await h.prisma.outboxJob.count({
        where: { status: 'pending', nextAttemptAt: { lte: new Date() } },
      });
      if (!waiting) return;
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    throw new Error('the outbox did not send in time');
  }

  /** SES receiving [raw]: stored in S3, then announced over SNS. */
  function deliver(raw: Buffer, receipt: Record<string, unknown> = {}) {
    const id = `ses-in-${++received}`;
    mail.objects.set(`${BUCKET}/inbound/${id}`, raw);
    return postInbound(id, receipt);
  }

  function postInbound(id: string, receipt: Record<string, unknown> = {}) {
    const notification = {
      notificationType: 'Received',
      mail: { messageId: id },
      receipt: {
        spamVerdict: { status: 'PASS' },
        virusVerdict: { status: 'PASS' },
        action: { type: 'S3', bucketName: BUCKET, objectKey: `inbound/${id}` },
        ...receipt,
      },
    };
    const message = signedSnsMessage({ TopicArn: INBOUND_TOPIC, Message: JSON.stringify(notification) });
    // As SNS sends it: JSON, labelled text/plain.
    return h.http().post('/mail/inbound').set('Content-Type', 'text/plain; charset=UTF-8').send(JSON.stringify(message));
  }

  function postEvent(event: object) {
    const message = signedSnsMessage({ TopicArn: EVENTS_TOPIC, Message: JSON.stringify(event) });
    return h.http().post('/mail/events').set('Content-Type', 'text/plain; charset=UTF-8').send(JSON.stringify(message));
  }

  describe('the contact form', () => {
    it('opens a conversation and emails the person that it arrived', async () => {
      await h
        .http()
        .post('/contact')
        .send({ name: 'Sara', email: ' Sara@Example.com ', subject: 'Livery', message: 'Do you have room?', language: 'ar' })
        .expect(204);
      await settled();

      const list = await asAdmin.get('/admin/conversations').expect(200);
      expect(list.body).toHaveLength(1);
      expect(list.body[0]).toMatchObject({
        source: 'form',
        contactEmail: 'sara@example.com',
        contactName: 'Sara',
        subject: 'Livery',
        unread: true,
      });

      const ack = mail.sent.at(-1)!;
      expect(ack).toMatchObject({ to: 'sara@example.com', subject: 'Re: Livery' });
      expect(ack.text).toContain('مرحبًا Sara');
      expect(ack.text).toContain('> Do you have room?');

      const thread = await asAdmin.get(`/admin/conversations/${list.body[0].id}`).expect(200);
      expect(thread.body.unread).toBe(false);
      expect(thread.body.messages.map((m: { direction: string; deliveryStatus: string }) => [m.direction, m.deliveryStatus]))
        .toEqual([['inbound', 'received'], ['outbound', 'sent']]);
    });

    it('thanks bots that fill in the hidden field, and keeps nothing', async () => {
      const before = await h.prisma.conversation.count();
      await h
        .http()
        .post('/contact')
        .send({ name: 'Bot', email: 'bot@spam.test', subject: 'Buy', message: 'now', website: 'http://spam' })
        .expect(204);
      expect(await h.prisma.conversation.count()).toBe(before);
    });

    it('refuses a form that is not filled in properly', async () => {
      await h.http().post('/contact').send({ name: 'Sara', email: 'not-an-email', subject: 'x', message: 'y' }).expect(400);
      await h.http().post('/contact').send({ name: 'Sara', email: 'sara@example.com', subject: 'x', message: '   ' }).expect(400);
    });

    it('limits how often one address can use it', async () => {
      const form = { name: 'Flood', email: 'flood@example.com', subject: 'x', message: 'y' };
      for (let i = 0; i < 5; i++) await h.http().post('/contact').send(form).expect(204);
      await h.http().post('/contact').send(form).expect(429);
      await settled();
    });
  });

  describe('email to the club', () => {
    let conversationId: string;

    it('starts a conversation, and removes the email from S3', async () => {
      const res = await deliver(
        rawEmail({
          from: 'Omar Haddad <omar@gmail.test>',
          subject: 'Visiting on Friday',
          text: 'Can I visit my horse on Friday?',
          messageId: '<omar-1@gmail.test>',
        }),
      ).expect(200);
      expect(res.body).toEqual({ outcome: 'added' });
      expect(mail.deleted).toContain(`${BUCKET}/inbound/ses-in-${received}`);

      const list = await asAdmin.get('/admin/conversations?source=email').expect(200);
      expect(list.body).toHaveLength(1);
      expect(list.body[0]).toMatchObject({
        contactEmail: 'omar@gmail.test',
        contactName: 'Omar Haddad',
        subject: 'Visiting on Friday',
        unread: true,
        preview: 'Can I visit my horse on Friday?',
      });
      conversationId = list.body[0].id;
      const count = await asAdmin.get('/admin/conversations/unread-count').expect(200);
      expect(count.body.count).toBeGreaterThanOrEqual(1);
    });

    it('takes each email once, however often SNS announces it', async () => {
      const res = await postInbound(`ses-in-${received}`).expect(200);
      expect(res.body).toEqual({ outcome: 'duplicate' });
    });

    it('emails the reply in the same thread, and threads the answer back', async () => {
      const replied = await asAdmin
        .post(`/admin/conversations/${conversationId}/reply`, { message: 'Yes, any time after 10.' })
        .expect(201);
      expect(replied.body.messages.at(-1)).toMatchObject({
        direction: 'outbound',
        bodyText: 'Yes, any time after 10.',
        author: { fullName: 'admin' },
      });
      await settled();

      const sent = mail.sent.at(-1)!;
      expect(sent).toMatchObject({
        to: 'omar@gmail.test',
        subject: 'Re: Visiting on Friday',
        inReplyTo: '<omar-1@gmail.test>',
        references: '<omar-1@gmail.test>',
      });
      expect(sent.text).toContain('Omar Haddad wrote:\n> Can I visit my horse on Friday?');

      // Omar answers from Gmail, quoting the club.
      await deliver(
        rawEmail({
          from: 'Omar Haddad <omar@gmail.test>',
          subject: 'Re: Visiting on Friday',
          text: `Great, see you then.\r\n\r\nOn Sat, 18 Oct 2026, HCS <HCS@horsecaresolutions.com> wrote:\r\n> Yes, any time after 10.`,
          messageId: '<omar-2@gmail.test>',
          inReplyTo: sent.smtpMessageId,
        }),
      ).expect(200);

      const thread = await asAdmin.get(`/admin/conversations/${conversationId}`).expect(200);
      const last = thread.body.messages.at(-1);
      expect(last).toMatchObject({ direction: 'inbound', bodyText: 'Great, see you then.' });
      expect(last.fullText).toContain('> Yes, any time after 10.');
      expect(await h.prisma.conversation.count({ where: { contactEmail: 'omar@gmail.test' } })).toBe(1);
    });

    it('joins a reply without threading headers to the same subject', async () => {
      await deliver(
        rawEmail({
          from: 'omar@gmail.test',
          subject: 'RE: Visiting on Friday',
          text: 'One more thing.',
          messageId: '<omar-3@gmail.test>',
        }),
      ).expect(200);
      expect(await h.prisma.conversation.count({ where: { contactEmail: 'omar@gmail.test' } })).toBe(1);
    });

    it('records delivery and bounces SES reports, once each', async () => {
      const sent = mail.sent.at(-1)!;
      const event = {
        eventType: 'Delivery',
        mail: { messageId: sent.sesMessageId, timestamp: '2026-10-18T10:00:00Z' },
        delivery: { timestamp: '2026-10-18T10:00:02Z' },
      };
      expect((await postEvent(event).expect(200)).body).toEqual({ outcome: 'recorded' });
      expect((await postEvent(event).expect(200)).body).toEqual({ outcome: 'duplicate' });
      const message = await h.prisma.message.findUniqueOrThrow({ where: { sesMessageId: sent.sesMessageId } });
      expect(message.deliveryStatus).toBe('delivered');

      await postEvent({
        eventType: 'Bounce',
        mail: { messageId: sent.sesMessageId, timestamp: '2026-10-18T10:00:00Z' },
        bounce: { timestamp: '2026-10-18T10:05:00Z', bounceType: 'Permanent' },
      }).expect(200);
      expect(
        (await h.prisma.message.findUniqueOrThrow({ where: { sesMessageId: sent.sesMessageId } })).deliveryStatus,
      ).toBe('bounced');
    });

    it('drops spam, viruses and automatic replies, but still removes them', async () => {
      const spam = await deliver(
        rawEmail({ from: 'x@spam.test', subject: 'Win', text: 'money', messageId: '<s@spam.test>' }),
        { spamVerdict: { status: 'FAIL' } },
      ).expect(200);
      expect(spam.body.outcome).toBe('spam');
      expect(mail.deleted).toContain(`${BUCKET}/inbound/ses-in-${received}`);

      const virus = await deliver(
        rawEmail({ from: 'x@spam.test', subject: 'Invoice', text: 'open me', messageId: '<v@spam.test>' }),
        { virusVerdict: { status: 'FAIL' } },
      ).expect(200);
      expect(virus.body.outcome).toBe('virus');

      const away = await deliver(
        rawEmail({
          from: 'omar@gmail.test',
          subject: 'Out of office',
          text: 'I am away.',
          messageId: '<ooo@gmail.test>',
          headers: ['Auto-Submitted: auto-replied'],
        }),
      ).expect(200);
      expect(away.body.outcome).toBe('automatic');
      expect(await h.prisma.conversation.count({ where: { contactEmail: 'x@spam.test' } })).toBe(0);
    });

    it('refuses messages SNS did not sign, or from another topic', async () => {
      const notification = JSON.stringify({ notificationType: 'Received', mail: { messageId: 'x' }, receipt: {} });
      const forged = { ...signedSnsMessage({ TopicArn: INBOUND_TOPIC, Message: notification }), Message: '{}' };
      await h.http().post('/mail/inbound').set('Content-Type', 'text/plain').send(JSON.stringify(forged)).expect(403);

      const otherTopic = signedSnsMessage({ TopicArn: 'arn:aws:sns:eu-west-1:666:other', Message: notification });
      await h.http().post('/mail/inbound').set('Content-Type', 'text/plain').send(JSON.stringify(otherTopic)).expect(403);
      await h.http().post('/mail/events').set('Content-Type', 'text/plain').send('not json').expect(403);
    });
  });

  describe('members, from the app', () => {
    let conversationId: string;

    it('lets a member write to the club', async () => {
      const res = await h
        .http()
        .post('/me/messages')
        .set(bearer(alice.token))
        .send({ subject: 'Farrier', message: 'When is the farrier coming?' })
        .expect(201);
      conversationId = res.body.id;
      expect(res.body.messages).toEqual([
        expect.objectContaining({ fromClub: false, text: 'When is the farrier coming?' }),
      ]);

      const list = await asAdmin.get('/admin/conversations?source=app').expect(200);
      expect(list.body[0]).toMatchObject({ contactEmail: 'alice@club.test', member: { id: alice.id } });
    });

    it('shows the reply in the app and emails it too', async () => {
      await asAdmin.post(`/admin/conversations/${conversationId}/reply`, { message: 'Thursday morning.' }).expect(201);
      await settled();
      const sent = mail.sent.at(-1)!;
      expect(sent).toMatchObject({ to: 'alice@club.test', subject: 'Re: Farrier' });
      expect(sent.text).toContain('HCS app');

      const mine = await h.http().get('/me/messages').set(bearer(alice.token)).expect(200);
      expect(mine.body[0]).toMatchObject({ id: conversationId, unread: true, preview: 'Thursday morning.' });

      const thread = await h.http().get(`/me/messages/${conversationId}`).set(bearer(alice.token)).expect(200);
      expect(thread.body.messages.map((m: { fromClub: boolean }) => m.fromClub)).toEqual([false, true]);
      const after = await h.http().get('/me/messages').set(bearer(alice.token)).expect(200);
      expect(after.body[0].unread).toBe(false);
    });

    it('reopens a closed conversation when the member writes again', async () => {
      await asAdmin.patch(`/admin/conversations/${conversationId}`, { status: 'closed' }).expect(200);
      await h
        .http()
        .post(`/me/messages/${conversationId}`)
        .set(bearer(alice.token))
        .send({ message: 'Thanks!' })
        .expect(201);
      const thread = await asAdmin.get(`/admin/conversations/${conversationId}`).expect(200);
      expect(thread.body.status).toBe('open');
    });

    it("keeps each member to their own conversations, and out of the Inbox", async () => {
      await h.http().get(`/me/messages/${conversationId}`).set(bearer(bob)).expect(404);
      await h.http().post(`/me/messages/${conversationId}`).set(bearer(bob)).send({ message: 'hi' }).expect(404);
      expect((await h.http().get('/me/messages').set(bearer(bob)).expect(200)).body).toEqual([]);
      await h.http().get('/admin/conversations').set(bearer(alice.token)).expect(403);
      await h.http().get('/me/messages').expect(401);
    });
  });

  describe('sending', () => {
    it('retries when SES is briefly unavailable, and gives up on a refused address', async () => {
      await h
        .http()
        .post('/contact')
        .send({ name: 'Lina', email: 'lina@example.com', subject: 'Lessons', message: 'Hello' })
        .expect(204);
      await settled();
      const ack = await h.prisma.outboxJob.findFirstOrThrow({
        where: { toAddress: 'lina@example.com' },
        include: { message: true },
      });
      expect(ack.status).toBe('sent');
      const conversation = ack.message.conversationId;

      mail.failNext = Object.assign(new Error('Throttled'), { name: 'TooManyRequestsException' });
      await asAdmin.post(`/admin/conversations/${conversation}/reply`, { message: 'First try' }).expect(201);
      await waitFor(async () => (await h.prisma.outboxJob.findFirst({ where: { attempts: 1, status: 'pending' } })) !== null);
      const retried = await h.prisma.outboxJob.findFirstOrThrow({ where: { attempts: 1, status: 'pending' } });
      expect(retried.nextAttemptAt.getTime()).toBeGreaterThan(Date.now());
      expect(retried.lastError).toBe('Throttled');

      mail.failNext = new PermanentSendError('MessageRejected: Email address is not verified.');
      await asAdmin.post(`/admin/conversations/${conversation}/reply`, { message: 'Second' }).expect(201);
      await waitFor(async () => (await h.prisma.outboxJob.count({ where: { status: 'failed' } })) === 1);
      const thread = await asAdmin.get(`/admin/conversations/${conversation}`).expect(200);
      expect(thread.body.messages.at(-1)).toMatchObject({
        deliveryStatus: 'failed',
        error: 'MessageRejected: Email address is not verified.',
      });
    });
  });
});

async function waitFor(check: () => Promise<boolean>): Promise<void> {
  for (let i = 0; i < 100; i++) {
    if (await check()) return;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw new Error('timed out');
}
