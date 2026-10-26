import { Language, Role } from '@prisma/client';
import { MailTransport, OutgoingEmail, SentEmail } from '../src/messages/mail-transport';
import { RESEND_AFTER_SECONDS } from '../src/password-reset/password-reset.service';
import { createUser, Harness, login, startApp } from './harness';

/** The SMTP relay, in memory. */
class FakeTransport extends MailTransport {
  sent: OutgoingEmail[] = [];

  async send(email: OutgoingEmail): Promise<SentEmail> {
    this.sent.push(email);
    return { providerMessageId: `<relay-${this.sent.length}@test>`, smtpMessageId: `<hcs-${this.sent.length}@test>` };
  }
}

describe('forgot password', () => {
  let h: Harness;
  const mail = new FakeTransport();

  beforeAll(async () => {
    h = await startApp((builder) => builder.overrideProvider(MailTransport).useValue(mail));
    await createUser(h.prisma, 'gone@club.test');
    await h.prisma.user.update({ where: { email: 'gone@club.test' }, data: { isActive: false } });
    await createUser(h.prisma, 'admin@club.test', Role.admin);
  });
  afterAll(() => h.close());
  beforeEach(() => {
    mail.sent = [];
  });

  let members = 0;
  /** A member of their own, as asking for codes is limited per address. */
  async function member(): Promise<string> {
    const email = `rider${++members}@club.test`;
    await createUser(h.prisma, email);
    return email;
  }

  const ask = (email: string) => h.http().post('/auth/forgot-password').send({ email });

  /** Asks for a code and reads it out of the email that was sent. */
  async function codeFor(email: string): Promise<string> {
    await ask(email).expect(204);
    await until(() => mail.sent.length > 0);
    return /\b(\d{6})\b/.exec(mail.sent[mail.sent.length - 1].text)![1];
  }

  /** Past the wait before a member can be sent another code. */
  const letCodeBeReplaced = (email: string) =>
    h.prisma.passwordReset.updateMany({
      where: { user: { email } },
      data: { createdAt: new Date(Date.now() - (RESEND_AFTER_SECONDS + 1) * 1000) },
    });

  const wrongCode = (code: string) => (code === '000000' ? '111111' : '000000');

  it('emails a 6 digit code, in the member language, and takes no account of the address case', async () => {
    const email = await member();
    await ask(email.toUpperCase()).expect(204);
    await until(() => mail.sent.length === 1);
    expect(mail.sent[0]).toMatchObject({ to: email, subject: 'Your HCS password reset code' });
    expect(mail.sent[0].text).toMatch(/\b\d{6}\b/);

    // The same code in HCS's HTML design, beside the plain text.
    const code = /\b(\d{6})\b/.exec(mail.sent[0].text)![1];
    expect(mail.sent[0].html).toContain(`>${code}</p>`);
    expect(mail.sent[0].html).toContain('hcs-capital-horse-logo');

    // The code is stored hashed, never as typed.
    const row = await h.prisma.passwordReset.findFirstOrThrow({ where: { user: { email } } });
    expect(row.codeHash).not.toContain(/\b(\d{6})\b/.exec(mail.sent[0].text)![1]);
  });

  it('says nothing about addresses that are not active members', async () => {
    await ask('nobody@club.test').expect(204);
    await ask('gone@club.test').expect(204);
    await h.http().post('/auth/forgot-password').send({ email: 'not-an-email' }).expect(400);
    await new Promise((resolve) => setTimeout(resolve, 200));
    expect(mail.sent).toEqual([]);
  });

  it('writes to an Arabic speaking member in Arabic', async () => {
    const email = await member();
    await h.prisma.user.update({ where: { email }, data: { language: Language.ar } });
    await ask(email).expect(204);
    await until(() => mail.sent.length === 1);
    expect(mail.sent[0].subject).toBe('رمز إعادة تعيين كلمة المرور في HCS');
  });

  it('checks a code, then sets the new password and ends the old sessions', async () => {
    const email = await member();
    const before = await login(h, email);
    const code = await codeFor(email);

    await h.http().post('/auth/forgot-password/check').send({ email, code: wrongCode(code) }).expect(400);
    await h.http().post('/auth/forgot-password/check').send({ email, code }).expect(204);
    await h
      .http()
      .post('/auth/reset-password')
      .send({ email, code, password: 'a-brand-new-one' })
      .expect(204);

    await h.http().post('/auth/login').send({ email, password: 'password123' }).expect(401);
    await login(h, email, 'a-brand-new-one');
    await h.http().post('/auth/refresh').send({ refreshToken: before.refreshToken }).expect(401);

    // A code works once.
    await h
      .http()
      .post('/auth/reset-password')
      .send({ email, code, password: 'and-another-one' })
      .expect(400);
  });

  it('refuses a password that is too short, and keeps the code for another try', async () => {
    const email = await member();
    const code = await codeFor(email);
    await h
      .http()
      .post('/auth/reset-password')
      .send({ email, code, password: 'short' })
      .expect(400);
    await h
      .http()
      .post('/auth/reset-password')
      .send({ email, code, password: 'long-enough-now' })
      .expect(204);
  });

  it('replaces the code when a new one is asked for', async () => {
    const email = await member();
    const first = await codeFor(email);
    mail.sent = [];
    let second = first;
    while (second === first) {
      await letCodeBeReplaced(email);
      second = await codeFor(email);
      mail.sent = [];
    }
    await h.http().post('/auth/forgot-password/check').send({ email, code: first }).expect(400);
    await h.http().post('/auth/forgot-password/check').send({ email, code: second }).expect(204);
  });

  it('throws a code away after too many wrong tries, even the right one then', async () => {
    const email = await member();
    const code = await codeFor(email);
    for (let i = 0; i < 6; i++) {
      await h.http().post('/auth/forgot-password/check').send({ email, code: wrongCode(code) });
    }
    await h.http().post('/auth/forgot-password/check').send({ email, code }).expect(400);
    expect(await h.prisma.passwordReset.count({ where: { user: { email } } })).toBe(0);
  });

  it('does not replace a code, or send another, within a minute of the last', async () => {
    const email = await member();
    const code = await codeFor(email);
    mail.sent = [];

    await ask(email).expect(204);
    await new Promise((resolve) => setTimeout(resolve, 200));
    expect(mail.sent).toEqual([]);
    // The code the member was sent still works.
    await h.http().post('/auth/forgot-password/check').send({ email, code }).expect(204);
  });

  it('refuses an expired code', async () => {
    const email = await member();
    const code = await codeFor(email);
    await h.prisma.passwordReset.updateMany({ where: { user: { email } }, data: { expiresAt: new Date(Date.now() - 1000) } });
    await h
      .http()
      .post('/auth/reset-password')
      .send({ email, code, password: 'long-enough-now' })
      .expect(400);
  });

  it('slows down asking for codes for one address', async () => {
    let last = 204;
    for (let i = 0; i < 8 && last === 204; i++) last = (await ask('admin@club.test')).status;
    expect(last).toBe(429);
  });
});

/** Resolves once [condition] holds; the email goes out after the reply. */
async function until(condition: () => boolean): Promise<void> {
  for (let i = 0; i < 50; i++) {
    if (condition()) return;
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
  throw new Error('timed out');
}
