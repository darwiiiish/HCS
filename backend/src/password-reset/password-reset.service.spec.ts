import { Language } from '@prisma/client';
import { PasswordResetService, RESEND_AFTER_SECONDS } from './password-reset.service';

/** The reset rows and the one member, in memory. */
function setup(ageSeconds?: number) {
  const user = { id: 'u1', email: 'a@club.test', fullName: 'A', language: Language.en, isActive: true };
  const upserts: unknown[] = [];
  const prisma = {
    user: { findUnique: jest.fn().mockResolvedValue(user) },
    passwordReset: {
      findUnique: jest.fn().mockResolvedValue(
        ageSeconds === undefined ? null : { createdAt: new Date(Date.now() - ageSeconds * 1000) },
      ),
      upsert: jest.fn((args: unknown) => upserts.push(args)),
    },
  };
  const mail = { send: jest.fn().mockResolvedValue({}) };
  const service = new PasswordResetService(prisma as never, mail as never, {} as never);
  return { service, prisma, mail, upserts };
}

describe('PasswordResetService.request', () => {
  it('emails a code to a member who has none', async () => {
    const { service, mail, upserts } = setup();
    await service.request('A@club.test');
    expect(upserts).toHaveLength(1);
    expect(mail.send).toHaveBeenCalledTimes(1);
  });

  it('leaves the code a member was just sent alone, and sends nothing', async () => {
    const { service, mail, upserts } = setup(RESEND_AFTER_SECONDS - 5);
    await service.request('a@club.test');
    expect(upserts).toEqual([]);
    expect(mail.send).not.toHaveBeenCalled();
  });

  it('sends a new code once the wait is over', async () => {
    const { service, mail, upserts } = setup(RESEND_AFTER_SECONDS + 1);
    await service.request('a@club.test');
    expect(upserts).toHaveLength(1);
    expect(mail.send).toHaveBeenCalledTimes(1);
  });
});
