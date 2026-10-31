import { Role } from '@prisma/client';
import { OutgoingEmail, MailTransport, PermanentSendError, SentEmail } from '../src/messages/mail-transport';
import { bearer, connect, createUser, Harness, login, next, startApp } from './harness';

const TOKEN = 'test-webhook-token-0123456789abcdef';

/** The SMTP relay, in memory. */
class FakeTransport extends MailTransport {
  sent: (OutgoingEmail & SentEmail)[] = [];
  /** Thrown by the next send, if set. */
  failNext: Error | null = null;

  async send(email: OutgoingEmail): Promise<SentEmail> {
    if (this.failNext) {
      const error = this.failNext;
      this.failNext = null;
      throw error;
    }
    const n = this.sent.length + 1;
    const result = { providerMessageId: `<relay-${n}@smtp-relay.mailin.fr>`, smtpMessageId: `<hcs-${n}@horsecaresolutions.com>` };
    this.sent.push({ ...email, ...result });
    return result;
  }
}

/** An email as Brevo's inbound webhook describes it. */
function inboundEmail(fields: {
  from: string;
  name?: string;
  subject: string;
  text: string;
  messageId: string;
  inReplyTo?: string;
  headers?: Record<string, string>;
  spamScore?: number;
}): Record<string, unknown> {
  return {
    Uuid: [`uuid-${fields.messageId}`],
    MessageId: fields.messageId.replace(/[<>]/g, ''),
    InReplyTo: fields.inReplyTo ?? null,
    From: { Address: fields.from, Name: fields.name ?? null },
    To: [{ Address: 'HCS@reply.horsecaresolutions.com', Name: null }],
    Subject: fields.subject,
    RawTextBody: fields.text,
    RawHtmlBody: null,
    Spam: { Score: fields.spamScore ?? 0.5 },
    Attachments: [],
    Headers: {
      'Message-ID': fields.messageId,
      ...(fields.inReplyTo ? { 'In-Reply-To': fields.inReplyTo, References: fields.inReplyTo } : {}),
      ...(fields.headers ?? {}),
    },
  };
}

describe('the Inbox', () => {
  let h: Harness;
  const mail = new FakeTransport();
  let admin: string;
  let alice: { id: string; token: string };
  let bob: string;
  const saved = { ...process.env };

  beforeAll(async () => {
    Object.assign(process.env, {
      MAIL_FROM: 'HCS@horsecaresolutions.com',
      MAIL_REPLY_TO: 'HCS@reply.horsecaresolutions.com',
      SMTP_USER: 'relay-login',
      SMTP_PASSWORD: 'relay-key',
      MAIL_WEBHOOK_TOKEN: TOKEN,
    });
    h = await startApp((builder) => builder.overrideProvider(MailTransport).useValue(mail));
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

  /** Brevo posting the emails it received. */
  function deliver(...emails: Record<string, unknown>[]) {
    return h.http().post('/mail/inbound').set('X-HCS-Webhook-Token', TOKEN).send({ items: emails });
  }

  function postEvent(event: object) {
    return h.http().post('/mail/events').set('X-HCS-Webhook-Token', TOKEN).send(event);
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

  });

  describe('email to the club', () => {
    let conversationId: string;

    it('starts a conversation', async () => {
      const res = await deliver(
        inboundEmail({
          from: 'omar@gmail.test',
          name: 'Omar Haddad',
          subject: 'Visiting on Friday',
          text: 'Can I visit my horse on Friday?',
          messageId: '<omar-1@gmail.test>',
        }),
      ).expect(200);
      expect(res.body).toEqual({ outcomes: ['added'] });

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

    it('takes each email once, however often Brevo posts it', async () => {
      const again = inboundEmail({
        from: 'omar@gmail.test',
        subject: 'Visiting on Friday',
        text: 'Can I visit my horse on Friday?',
        messageId: '<omar-1@gmail.test>',
      });
      expect((await deliver(again).expect(200)).body).toEqual({ outcomes: ['duplicate'] });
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
        inboundEmail({
          from: 'omar@gmail.test',
          name: 'Omar Haddad',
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

    it("threads a reply that names the relay's own Message-ID", async () => {
      const sent = mail.sent.at(-1)!;
      await deliver(
        inboundEmail({
          from: 'omar@gmail.test',
          subject: 'Something else entirely',
          text: 'Also, the farrier?',
          messageId: '<omar-2b@gmail.test>',
          inReplyTo: sent.providerMessageId,
        }),
      ).expect(200);
      expect(await h.prisma.conversation.count({ where: { contactEmail: 'omar@gmail.test' } })).toBe(1);
    });

    it('joins a reply without threading headers to the same subject', async () => {
      await deliver(
        inboundEmail({
          from: 'omar@gmail.test',
          subject: 'RE: Visiting on Friday',
          text: 'One more thing.',
          messageId: '<omar-3@gmail.test>',
        }),
      ).expect(200);
      expect(await h.prisma.conversation.count({ where: { contactEmail: 'omar@gmail.test' } })).toBe(1);
    });

    it('records delivery and bounces Brevo reports, once each', async () => {
      const sent = mail.sent.at(-1)!;
      const event = { event: 'delivered', email: 'omar@gmail.test', 'message-id': sent.smtpMessageId, ts_epoch: 1792317602000 };
      expect((await postEvent(event).expect(200)).body).toEqual({ recorded: 1 });
      expect((await postEvent(event).expect(200)).body).toEqual({ recorded: 0 });
      const message = await h.prisma.message.findUniqueOrThrow({ where: { smtpMessageId: sent.smtpMessageId } });
      expect(message.deliveryStatus).toBe('delivered');

      await postEvent({ event: 'hard_bounce', 'message-id': sent.providerMessageId, ts_epoch: 1792317900000, reason: 'unknown user' })
        .expect(200);
      const bounced = await h.prisma.message.findUniqueOrThrow({ where: { smtpMessageId: sent.smtpMessageId } });
      expect(bounced.deliveryStatus).toBe('bounced');

      // A delivery reported late changes nothing after a bounce.
      await postEvent({ ...event, ts_epoch: 1792318000000 }).expect(200);
      const still = await h.prisma.message.findUniqueOrThrow({ where: { smtpMessageId: sent.smtpMessageId } });
      expect(still.deliveryStatus).toBe('bounced');
    });

    it("drops spam, automatic replies and the club's own email", async () => {
      const spam = await deliver(
        inboundEmail({ from: 'x@spam.test', subject: 'Win', text: 'money', messageId: '<s@spam.test>', spamScore: 22 }),
      ).expect(200);
      expect(spam.body.outcomes).toEqual(['spam']);

      const away = await deliver(
        inboundEmail({
          from: 'omar@gmail.test',
          subject: 'Out of office',
          text: 'I am away.',
          messageId: '<ooo@gmail.test>',
          headers: { 'Auto-Submitted': 'auto-replied' },
        }),
      ).expect(200);
      expect(away.body.outcomes).toEqual(['automatic']);

      const own = await deliver(
        inboundEmail({ from: 'hcs@horsecaresolutions.com', subject: 'Loop', text: 'x', messageId: '<own@hcs.test>' }),
      ).expect(200);
      expect(own.body.outcomes).toEqual(['own']);
      expect(await h.prisma.conversation.count({ where: { contactEmail: 'x@spam.test' } })).toBe(0);
    });

    it('refuses webhooks without the right token', async () => {
      const email = inboundEmail({ from: 'eve@evil.test', subject: 'x', text: 'x', messageId: '<eve@evil.test>' });
      await h.http().post('/mail/inbound').send({ items: [email] }).expect(403);
      await h.http().post('/mail/inbound').set('X-HCS-Webhook-Token', 'wrong').send({ items: [email] }).expect(403);
      await h.http().post('/mail/events').set('X-HCS-Webhook-Token', `${TOKEN}x`).send({ event: 'delivered' }).expect(403);
      expect(await h.prisma.conversation.count({ where: { contactEmail: 'eve@evil.test' } })).toBe(0);
    });
  });

  describe("members' support chat, from the app", () => {
    let conversationId: string;
    const chat = (token: string) => h.http().get('/me/support').set(bearer(token));
    const write = (token: string, message: string) =>
      h.http().post('/me/support').set(bearer(token)).send({ message });

    it('starts a conversation in the Inbox, answered at once that it arrived', async () => {
      const res = await write(alice.token, 'When is the farrier coming?').expect(201);
      expect(res.body.messages).toEqual([
        expect.objectContaining({ fromSupport: false, text: 'When is the farrier coming?' }),
        expect.objectContaining({ fromSupport: true, text: expect.stringContaining('as soon as possible') }),
      ]);

      const list = await asAdmin.get('/admin/conversations?source=app').expect(200);
      expect(list.body[0]).toMatchObject({
        subject: 'Support chat',
        contactEmail: 'alice@club.test',
        member: { id: alice.id },
        unread: true,
        preview: 'When is the farrier coming?',
      });
      conversationId = list.body[0].id;
    });

    it('adds what the member writes next to the same conversation, without answering again', async () => {
      const res = await write(alice.token, 'In the morning, if possible.').expect(201);
      expect(res.body.messages.map((m: { fromSupport: boolean }) => m.fromSupport)).toEqual([false, true, false]);
      expect((await asAdmin.get('/admin/conversations?source=app').expect(200)).body).toHaveLength(1);
    });

    it('answers in the app and emails nothing', async () => {
      const before = mail.sent.length;
      await asAdmin.post(`/admin/conversations/${conversationId}/reply`, { message: 'Thursday morning.' }).expect(201);
      await settled();
      expect(mail.sent).toHaveLength(before);
      expect(await h.prisma.outboxJob.count({ where: { message: { conversationId } } })).toBe(0);

      let thread = await asAdmin.get(`/admin/conversations/${conversationId}`).expect(200);
      expect(thread.body).toMatchObject({ chat: true });
      const answered = new Date(thread.body.messages.at(-1).createdAt);
      expect(new Date(thread.body.memberReadAt) < answered).toBe(true);
      expect(thread.body.messages.at(-1)).toMatchObject({ deliveryStatus: 'delivered', author: { fullName: expect.any(String) } });

      const mine = await chat(alice.token).expect(200);
      expect(mine.body.messages.at(-1)).toMatchObject({ fromSupport: true, text: 'Thursday morning.', status: null });
      thread = await asAdmin.get(`/admin/conversations/${conversationId}`).expect(200);
      expect(new Date(thread.body.memberReadAt) >= answered).toBe(true);
    });

    it("ticks the member's messages delivered when an Inbox loads, and seen when an admin opens the chat", async () => {
      const sent = await write(alice.token, 'Also, the hay delivery?').expect(201);
      expect(sent.body.messages.at(-1)).toMatchObject({ text: 'Also, the hay delivery?', status: 'sent' });
      const member = await connect(h.url, alice.token);
      try {
        const delivered = next(member, 'messages.changed');
        await asAdmin.get('/admin/conversations/unread-count').expect(200);
        await delivered;
        expect((await chat(alice.token)).body.messages.at(-1).status).toBe('delivered');

        const seen = next(member, 'messages.changed');
        await asAdmin.get(`/admin/conversations/${conversationId}`).expect(200);
        await seen;
        const statuses = (await chat(alice.token)).body.messages
          .filter((m: { fromSupport: boolean }) => !m.fromSupport)
          .map((m: { status: string }) => m.status);
        expect(statuses).toEqual(['seen', 'seen', 'seen']);
      } finally {
        member.close();
      }
    });

    it('lets either side answer a particular message', async () => {
      const before = (await chat(alice.token)).body.messages;
      const question = before.find((m: { text: string }) => m.text === 'When is the farrier coming?');
      const res = await h
        .http()
        .post('/me/support')
        .set(bearer(alice.token))
        .send({ message: 'Any news on this?', replyToId: question.id })
        .expect(201);
      expect(res.body.messages.at(-1)).toMatchObject({
        text: 'Any news on this?',
        replyTo: { id: question.id, fromSupport: false, text: 'When is the farrier coming?' },
      });

      const mine = res.body.messages.at(-1);
      await asAdmin
        .post(`/admin/conversations/${conversationId}/reply`, { message: 'Tomorrow at 9.', replyToId: mine.id })
        .expect(201);
      const thread = await asAdmin.get(`/admin/conversations/${conversationId}`).expect(200);
      expect(thread.body.messages.at(-1)).toMatchObject({
        bodyText: 'Tomorrow at 9.',
        replyTo: { id: mine.id, fromSupport: false, text: 'Any news on this?' },
      });

      // Only messages from the member's own chat can be answered.
      const bobs = await write(bob, 'Hello from Bob').expect(201);
      await h
        .http()
        .post('/me/support')
        .set(bearer(alice.token))
        .send({ message: 'Sneaky', replyToId: bobs.body.messages[0].id })
        .expect(404);
    });

    it('takes one reaction from each side on any message, and takes it off again', async () => {
      const messages = (await chat(alice.token)).body.messages;
      const answer = messages.at(-1);
      const react = (id: string, emoji: string | null) =>
        h.http().put(`/me/support/messages/${id}/reaction`).set(bearer(alice.token)).send({ emoji });

      let res = await react(answer.id, '👍').expect(200);
      expect(res.body.messages.at(-1).reactions).toEqual({ member: '👍', support: null });
      res = await react(answer.id, '❤️').expect(200);
      expect(res.body.messages.at(-1).reactions).toEqual({ member: '❤️', support: null });
      await react(answer.id, '🦄').expect(400);

      const own = messages.at(-2);
      const thread = await h
        .http()
        .put(`/admin/conversations/${conversationId}/messages/${own.id}/reaction`)
        .set(bearer(admin))
        .send({ emoji: '🙏' })
        .expect(200);
      expect(thread.body.messages.find((m: { id: string }) => m.id === own.id).reactions).toEqual({
        member: null,
        support: '🙏',
      });
      expect((await chat(alice.token)).body.messages.at(-2).reactions.support).toBe('🙏');

      res = await react(answer.id, null).expect(200);
      expect(res.body.messages.at(-1).reactions).toEqual({ member: null, support: null });
      const bobs = (await chat(bob)).body.messages[0];
      await react(bobs.id, '👍').expect(404);
    });

    it('starts a new conversation once support has closed the last one, keeping one chat', async () => {
      await asAdmin.patch(`/admin/conversations/${conversationId}`, { status: 'closed' }).expect(200);
      const res = await write(alice.token, 'One more thing.').expect(201);
      expect(res.body.messages.map((m: { text: string }) => m.text).slice(-2)).toEqual([
        'One more thing.',
        expect.stringContaining('received your message'),
      ]);
      expect(res.body.messages).toHaveLength(9);

      const list = await asAdmin.get('/admin/conversations?source=app&status=open').expect(200);
      const alices = list.body.filter((c: { member: { id: string } }) => c.member.id === alice.id);
      expect(alices).toHaveLength(1);
      expect(alices[0].id).not.toBe(conversationId);
    });

    it('tells each side when the other is typing', async () => {
      const member = await connect(h.url, alice.token);
      const staff = await connect(h.url, admin);
      try {
        const open = (await asAdmin.get('/admin/conversations?source=app&status=open').expect(200)).body[0].id;
        const seen = next(staff, 'conversation.typing');
        await h.http().post('/me/support/typing').set(bearer(alice.token)).expect(204);
        expect(await seen).toEqual({ conversationId: open });

        const typing = next(member, 'support.typing');
        await asAdmin.post(`/admin/conversations/${open}/typing`, {}).expect(204);
        await typing;
      } finally {
        member.close();
        staff.close();
      }
    });

    it("counts support's unread answers for the app, until the member opens the chat", async () => {
      const unread = () => h.http().get('/me/support/unread').set(bearer(alice.token)).expect(200);
      await chat(alice.token).expect(200);
      // The automatic "we received it" never counts.
      expect((await unread()).body).toEqual({ count: 0, latest: null });

      const open = (await asAdmin.get('/admin/conversations?source=app&status=open').expect(200)).body.find(
        (c: { member: { id: string } }) => c.member.id === alice.id,
      ).id;
      await asAdmin.post(`/admin/conversations/${open}/reply`, { message: 'Noted.' }).expect(201);
      await asAdmin.post(`/admin/conversations/${open}/reply`, { message: 'He comes at 9.' }).expect(201);
      expect((await unread()).body).toEqual({
        count: 2,
        latest: { id: expect.any(String), text: 'He comes at 9.', createdAt: expect.any(String) },
      });

      await chat(alice.token).expect(200);
      expect((await unread()).body.count).toBe(0);
      await h.http().get('/me/support/unread').expect(401);
    });

    it("keeps each member to their own chat, and out of the Inbox", async () => {
      expect((await chat(bob).expect(200)).body.messages.map((m: { text: string }) => m.text)).toEqual([
        'Hello from Bob',
        expect.stringContaining('received your message'),
      ]);
      await h.http().post('/me/support/typing').set(bearer(bob)).expect(204);
      await h.http().post(`/admin/conversations/${conversationId}/typing`).set(bearer(alice.token)).expect(403);
      await h.http().get('/admin/conversations').set(bearer(alice.token)).expect(403);
      await h.http().get('/me/support').expect(401);
      await write(alice.token, '   ').expect(400);
    });

    describe('photos and videos', () => {
      /** The first bytes of a JPEG photo and of an MP4 video, as a phone writes them. */
      const jpeg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(2000, 7)]);
      const mp4 = Buffer.concat([Buffer.from('\x00\x00\x00\x18ftypmp42', 'latin1'), Buffer.alloc(4000, 1)]);
      const send = (token: string, file: Buffer, name: string, fields: Record<string, string> = {}) => {
        const req = h.http().post('/me/support/files').set(bearer(token));
        for (const [key, value] of Object.entries(fields)) req.field(key, value);
        return req.attach('file', file, name);
      };
      const bytes = (res: { body: unknown }) => res.body as Buffer;
      /** Alice's conversation now: an earlier one was closed. */
      const latest = async () =>
        (await asAdmin.get('/admin/conversations?source=app').expect(200)).body.find(
          (c: { member: { id: string } | null }) => c.member?.id === alice.id,
        );

      it('sends a photo with words under it, which both sides can open', async () => {
        const res = await send(alice.token, jpeg, 'IMG_0042.jpg', { message: 'His hoof this morning' }).expect(201);
        const sent = res.body.messages.at(-1);
        expect(sent).toMatchObject({
          fromSupport: false,
          text: 'His hoof this morning',
          attachments: [{ kind: 'image', contentType: 'image/jpeg', size: jpeg.length, url: expect.any(String) }],
        });
        const opened = await h.http().get(sent.attachments[0].url).buffer(true).expect(200);
        expect(opened.headers['content-type']).toBe('image/jpeg');
        expect(opened.headers['x-content-type-options']).toBe('nosniff');
        expect(opened.headers['cross-origin-resource-policy']).toBe('cross-origin');
        expect(bytes(opened).equals(jpeg)).toBe(true);

        const thread = await asAdmin.get(`/admin/conversations/${(await latest()).id}`).expect(200);
        expect(thread.body.messages.at(-1).attachments).toEqual([
          expect.objectContaining({ filename: 'IMG_0042.jpg', contentType: 'image/jpeg', url: sent.attachments[0].url }),
        ]);
      });

      it('sends a video alone, named in the Inbox and in a quote of it', async () => {
        const res = await send(alice.token, mp4, 'clip.mp4').expect(201);
        const sent = res.body.messages.at(-1);
        expect(sent).toMatchObject({ text: '', attachments: [{ kind: 'video', contentType: 'video/mp4' }] });
        const played = await h.http().get(sent.attachments[0].url).set('Range', 'bytes=0-99').expect(206);
        expect(played.headers['content-range']).toBe(`bytes 0-99/${mp4.length}`);

        expect((await latest()).preview).toBe('\u{1F3A5} Video');
        const quoting = await h
          .http()
          .post('/me/support')
          .set(bearer(alice.token))
          .send({ message: 'This one', replyToId: sent.id })
          .expect(201);
        expect(quoting.body.messages.at(-1).replyTo).toEqual({
          id: sent.id,
          fromSupport: false,
          text: '',
          attachment: 'video',
        });
      });

      it('refuses what is not a photo or a video, or is over 5 MB', async () => {
        await send(alice.token, Buffer.from('<html><script>alert(1)</script></html>'), 'photo.jpg').expect(400);
        const big = Buffer.concat([jpeg, Buffer.alloc(5 * 1024 * 1024)]);
        await send(alice.token, big, 'big.jpg').expect(413);
        await h.http().post('/me/support/files').set(bearer(alice.token)).field('message', 'no file').expect(400);
        await h.http().post('/me/support/files').attach('file', jpeg, 'a.jpg').expect(401);
      });

      it('opens a file only from a link the API signed, until it runs out', async () => {
        const res = await send(alice.token, jpeg, 'a.jpg').expect(201);
        const url: string = res.body.messages.at(-1).attachments[0].url;
        await h.http().get(url.replace(/sig=[^&]+/, 'sig=forged')).expect(401);
        const [, file] = url.match(/\/support-files\/([^?]+)/)!;
        await h.http().get(`/support-files/${file}?exp=1&sig=x`).expect(401);
      });
    });
  });

  describe('sending', () => {
    it('retries when the relay is briefly unavailable, and gives up on a refused address', async () => {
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

      mail.failNext = Object.assign(new Error('Throttled'), { responseCode: 421 });
      await asAdmin.post(`/admin/conversations/${conversation}/reply`, { message: 'First try' }).expect(201);
      await waitFor(async () => (await h.prisma.outboxJob.findFirst({ where: { attempts: 1, status: 'pending' } })) !== null);
      const retried = await h.prisma.outboxJob.findFirstOrThrow({ where: { attempts: 1, status: 'pending' } });
      expect(retried.nextAttemptAt.getTime()).toBeGreaterThan(Date.now());
      expect(retried.lastError).toBe('Throttled');

      mail.failNext = new PermanentSendError('550 Recipient address rejected');
      await asAdmin.post(`/admin/conversations/${conversation}/reply`, { message: 'Second' }).expect(201);
      await waitFor(async () => (await h.prisma.outboxJob.count({ where: { status: 'failed' } })) === 1);
      const thread = await asAdmin.get(`/admin/conversations/${conversation}`).expect(200);
      expect(thread.body.messages.at(-1)).toMatchObject({
        deliveryStatus: 'failed',
        error: '550 Recipient address rejected',
      });
    });
  });

  // Last: it uses up the test's whole allowance of contact forms.
  describe('the contact form limit', () => {
    it('limits how often one sender can use it, whoever they say they are', async () => {
      // A different email each time: counting by the email typed would let
      // one sender mail as many people as they like through HCS.
      let status = 204;
      for (let i = 0; i < 15 && status === 204; i++) {
        const form = { name: 'Flood', email: `flood${i}@example.com`, subject: 'x', message: 'y' };
        status = (await h.http().post('/contact').send(form)).status;
      }
      expect(status).toBe(429);
      await settled();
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
