import { RateLimitGuard } from './rate-limit.guard';

/** The guard's choice of who a request counts against. */
const trackerOf = (req: Record<string, unknown>): Promise<string> =>
  (RateLimitGuard.prototype as unknown as {
    getTracker(req: Record<string, unknown>): Promise<string>;
  }).getTracker(req);

describe('RateLimitGuard tracker', () => {
  it('counts a sign-in against the email tried, however many addresses it comes from', async () => {
    const req = { method: 'POST', route: { path: '/auth/login' }, ip: '1.1.1.1', body: { email: ' Me@Club.test ' } };
    expect(await trackerOf(req)).toBe('email:me@club.test');
  });

  it('counts the contact form against the sender’s address, not the email they type', async () => {
    const send = (email: string) =>
      trackerOf({ method: 'POST', route: { path: '/contact' }, ip: '2.2.2.2', body: { email } });
    expect(await send('victim1@club.test')).toBe('ip:2.2.2.2');
    expect(await send('victim2@club.test')).toBe('ip:2.2.2.2');
  });

  it('counts a signed-in request against the user', async () => {
    expect(await trackerOf({ user: { id: 'u1' }, ip: '3.3.3.3', body: {} })).toBe('user:u1');
  });
});
