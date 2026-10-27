import { Role } from '@prisma/client';
import { OutgoingPush, PushResult, PushTransport } from '../src/push/push-transport';
import { wordingsOf } from '../src/push/push-text';
import { ReportAlerts } from '../src/push/report-alerts';
import { ReportsService } from '../src/reports/reports.service';
import { VitalAlerts } from '../src/push/vital-alerts';
import { bearer, createUser, Harness, login, startApp } from './harness';

/** Firebase, as far as the API can tell: keeps what it was given. */
class FakePush extends PushTransport {
  sent: OutgoingPush[] = [];
  gone = new Set<string>();

  async send(push: OutgoingPush): Promise<PushResult> {
    this.sent.push(push);
    const gone = push.tokens.filter((t) => this.gone.has(t));
    return { sent: push.tokens.length - gone.length, gone };
  }
}

/** Today (UTC, the test zone) at [hh]:[mm]. */
function todayAt(hh: number, mm = 0): string {
  const d = new Date();
  d.setUTCHours(hh, mm, 0, 0);
  return d.toISOString();
}

describe('push notifications', () => {
  let h: Harness;
  const push = new FakePush();
  let admin: string;
  let member: string;
  let horseId: string;

  beforeAll(async () => {
    process.env.PUBLIC_API_URL = 'https://api.hcs.test/';
    h = await startApp((builder) => builder.overrideProvider(PushTransport).useValue(push));
    await createUser(h.prisma, 'admin@club.test', Role.admin);
    const owner = await createUser(h.prisma, 'owner@club.test');
    await h.prisma.user.update({ where: { id: owner.id }, data: { languages: ['en', 'ar'] } });
    admin = (
      await h
        .http()
        .post('/auth/admin/login')
        .send({ email: 'admin@club.test', password: 'password123' })
    ).body.accessToken;
    member = (await login(h, 'owner@club.test')).accessToken;
    horseId = (
      await h
        .http()
        .post('/admin/horses')
        .set(bearer(admin))
        .send({
          name: 'Saffron',
          breed: 'Thoroughbred',
          birthYear: 2018,
          heightHands: 16.2,
          discipline: 'Racing',
          coat: 'Chestnut',
          coatPreset: 'chestnut',
          ownerId: owner.id,
          dailyCareScheduled: 2,
        })
        .expect(201)
    ).body.id;
  });
  afterAll(async () => {
    delete process.env.PUBLIC_API_URL;
    await h.close();
  });
  beforeEach(() => (push.sent = []));

  const care = (mm: number) =>
    h
      .http()
      .post(`/admin/horses/${horseId}/events`)
      .set(bearer(admin))
      .send({ kind: 'care', startedAt: todayAt(0, mm), endedAt: todayAt(0, mm + 5), data: { task: 'Brush' } })
      .expect(201);

  it('registers the phone the member signs in on, and only theirs', async () => {
    await h.http().put('/me/devices').send({ token: 't1', platform: 'android' }).expect(401);
    await h
      .http()
      .put('/me/devices')
      .set(bearer(member))
      .send({ token: 't1', platform: 'watch' })
      .expect(400);
    await h
      .http()
      .put('/me/devices')
      .set(bearer(member))
      .send({ token: 't1', platform: 'android' })
      .expect(204);
    // Again, on a renewed sign-in: still one phone.
    await h
      .http()
      .put('/me/devices')
      .set(bearer(member))
      .send({ token: 't1', platform: 'android' })
      .expect(204);
    expect(await h.prisma.pushDevice.count()).toBe(1);
  });

  it('tells the owner once when a vital fills up, not before', async () => {
    await care(10);
    expect(push.sent).toHaveLength(0); // 1 of 2 visits

    await care(20);
    expect(push.sent).toHaveLength(1);
    const [sent] = push.sent;
    expect(sent.tokens).toEqual(['t1']);
    // One of care's wordings, with the horse's name in it.
    const careTitles = wordingsOf('care', 'en').map((w) => w.title.replace('{name}', 'Saffron'));
    expect(careTitles).toContain(sent.title);
    expect(sent.data).toEqual({
      type: 'vital',
      vital: 'care',
      horseId,
      date: todayAt(0).slice(0, 10),
      coat: 'chestnut',
    });
    // Its face beside it.
    expect(sent.image).toBe('https://api.hcs.test/faces/chestnut.jpg');

    // A third visit, and the sweep: told already today.
    push.sent = [];
    await care(30);
    await h.app.get(VitalAlerts).sweep();
    expect(push.sent).toHaveLength(0);
  });

  it("words it in the member's language", async () => {
    await h.prisma.vitalAlert.deleteMany();
    await h.http().patch('/me/language').set(bearer(member)).send({ language: 'ar' }).expect(200);
    await h.app.get(VitalAlerts).sweep();
    const careTitles = wordingsOf('care', 'ar').map((w) => w.title.replace('{name}', 'Saffron'));
    expect(push.sent).toHaveLength(1);
    expect(careTitles).toContain(push.sent[0].title);
    await h.http().patch('/me/language').set(bearer(member)).send({ language: 'en' }).expect(200);
  });

  it("tells the owner their horse's report is ready, once", async () => {
    const yesterday = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);
    await h.app.get(ReportsService).buildYesterday();
    expect(await h.app.get(ReportAlerts).announce(yesterday)).toBe(1);
    expect(push.sent).toHaveLength(1);
    expect(push.sent[0].title).toMatch(/Saffron/);
    expect(push.sent[0].title + push.sent[0].body).toMatch(/\w+day/);
    expect(push.sent[0].data).toEqual({ type: 'report', horseId, date: yesterday, coat: 'chestnut' });
    expect(push.sent[0].image).toBe('https://api.hcs.test/faces/chestnut.jpg');

    // Rebuilt later (a late detection): not announced again.
    await h.app.get(ReportsService).buildYesterday();
    expect(await h.app.get(ReportAlerts).announce(yesterday)).toBe(0);
    expect(push.sent).toHaveLength(1);
  });

  it("serves each coat's face to anyone, and nothing else", async () => {
    const res = await h.http().get('/faces/chestnut.jpg').expect(200);
    expect(res.headers['content-type']).toBe('image/jpeg');
    expect(res.headers['cache-control']).toMatch(/max-age=604800/);
    expect(res.body.length).toBeGreaterThan(5000);
    for (const coat of ['black', 'pinto', 'dapple_grey', 'grey', 'bay']) {
      await h.http().get(`/faces/${coat}.jpg`).expect(200);
    }
    await h.http().get('/faces/zebra.jpg').expect(404);
    await h.http().get('/faces/..%2Fpackage.json').expect(404);
    await h.http().get('/faces/chestnut.png').expect(404);
  });

  it('forgets a phone Firebase no longer reaches', async () => {
    await h.prisma.vitalAlert.deleteMany();
    push.gone.add('t1');
    await h.app.get(VitalAlerts).sweep();
    push.gone.clear();
    expect(await h.prisma.pushDevice.count()).toBe(0);
  });

  it('stops notifying a phone once its member signs out of it', async () => {
    await h
      .http()
      .put('/me/devices')
      .set(bearer(member))
      .send({ token: 't2', platform: 'ios' })
      .expect(204);
    await h
      .http()
      .delete('/me/devices')
      .set(bearer(member))
      .send({ token: 't2' })
      .expect(204);
    await h.prisma.vitalAlert.deleteMany();
    await h.app.get(VitalAlerts).sweep();
    expect(push.sent).toHaveLength(0);
  });

  it("forgets every phone of a member whose password HCS resets", async () => {
    await h
      .http()
      .put('/me/devices')
      .set(bearer(member))
      .send({ token: 't3', platform: 'android' })
      .expect(204);
    const owner = await h.prisma.user.findUniqueOrThrow({ where: { email: 'owner@club.test' } });
    await h
      .http()
      .post(`/admin/users/${owner.id}/reset-password`)
      .set(bearer(admin))
      .send({ password: 'new-password-1' })
      .expect((res) => expect(res.status).toBeLessThan(300));
    expect(await h.prisma.pushDevice.count()).toBe(0);
  });
});
