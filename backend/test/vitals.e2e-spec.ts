import { Role } from '@prisma/client';
import { bearer, connect, createUser, Harness, login, next, startApp } from './harness';

/** A source as the admin website sends it. */
const source = (name: string) => ({
  name,
  url: 'https://doi.org/10.1000/example',
  summaryEn: `${name}, in English`,
  summaryAr: `${name}, بالعربية`,
  summaryHe: '',
});

describe('the four vitals', () => {
  let h: Harness;
  let admin: string;
  let member: string;
  let horseId: string;

  beforeAll(async () => {
    h = await startApp();
    await createUser(h.prisma, 'admin@club.test', Role.admin);
    const owner = await createUser(h.prisma, 'owner@club.test');
    admin = (
      await h.http().post('/auth/admin/login').send({ email: 'admin@club.test', password: 'password123' })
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
        })
        .expect(201)
    ).body.id;
  });
  afterAll(() => h.close());

  const day = async () =>
    (await h.http().get(`/me/horses/${horseId}/day`).set(bearer(member)).expect(200)).body;
  const put = (vital: string, body: object, token = admin) =>
    h.http().put(`/admin/vitals/${vital}`).set(bearer(token)).send(body);

  it('starts every vital at the standard goal, which a new horse follows', async () => {
    const list = (await h.http().get('/admin/vitals').set(bearer(admin)).expect(200)).body;
    expect(list.map((v: { vital: string; target: number; unit: string }) => [v.vital, v.target, v.unit])).toEqual([
      ['hydration', 6, 'minutes'],
      ['nutrition', 5, 'hours'],
      ['activity', 4, 'hours'],
      ['care', 5, 'visits'],
    ]);
    const horse = (await h.http().get(`/admin/horses/${horseId}`).set(bearer(admin)).expect(200)).body;
    expect(horse.goals).toEqual({ drinkingMinutes: null, eatingHours: null, activeHours: null, careVisits: null });
    const today = await day();
    expect(today.hydration.targetSeconds).toBe(360);
    expect(today.nutrition.targetSeconds).toBe(5 * 3600);
    expect(today.activity.goalHours).toBe(4);
    expect(today.care.scheduled).toBe(5);
  });

  it("sets a vital's goal and sources for the stable, telling every app at once", async () => {
    const app = await connect(h.url, member);
    try {
      const told = next(app, 'vitals.changed');
      const res = await put('hydration', {
        target: 8,
        whyEn: 'Horses drink about {goal} minutes a day.',
        whyAr: 'تشرب الخيول نحو {goal} دقائق يوميًا.',
        sources: [source('Second'), source('First')],
      }).expect(200);
      await told;
      expect(res.body[0]).toMatchObject({
        vital: 'hydration',
        target: 8,
        why: { en: 'Horses drink about {goal} minutes a day.', ar: 'تشرب الخيول نحو {goal} دقائق يوميًا.', he: '' },
        sources: [
          { name: 'Second', summary: { en: 'Second, in English', ar: 'Second, بالعربية', he: '' } },
          { name: 'First' },
        ],
      });
    } finally {
      app.close();
    }
    const mine = (await h.http().get('/me/vitals').set(bearer(member)).expect(200)).body;
    expect(mine[0].sources.map((s: { name: string }) => s.name)).toEqual(['Second', 'First']);
    expect((await day()).hydration.targetSeconds).toBe(480);

    // Saving again replaces the list: one taken off, the order as sent; with
    // no English words, the app goes back to its own.
    await put('hydration', { target: 8, whyAr: 'وحدها', sources: [source('First')] }).expect(200);
    const again = (await h.http().get('/me/vitals').set(bearer(member)).expect(200)).body[0];
    expect(again.sources).toHaveLength(1);
    expect(again.why).toEqual({ en: '', ar: '', he: '' });
  });

  it("measures a horse against its own goal where it has one, and the stable's again once cleared", async () => {
    await put('care', { target: 3, sources: [] }).expect(200);
    await h
      .http()
      .patch(`/admin/horses/${horseId}`)
      .set(bearer(admin))
      .send({
        drinkingGoalMinutes: 5,
        dailyCareScheduled: 0,
        goalNotes: { hydration: { en: 'Saffron drinks little: {goal} minutes.', he: 'מעט: {goal} דקות.' }, care: null },
      })
      .expect(200);
    let today = await day();
    expect(today.hydration.targetSeconds).toBe(300);
    expect(today.care.scheduled).toBe(0);
    expect(today.goalNotes).toEqual({
      hydration: { en: 'Saffron drinks little: {goal} minutes.', ar: '', he: 'מעט: {goal} דקות.' },
    });

    const cleared = await h
      .http()
      .patch(`/admin/horses/${horseId}`)
      .set(bearer(admin))
      .send({ drinkingGoalMinutes: null, dailyCareScheduled: null, goalNotes: { hydration: null } })
      .expect(200);
    expect(cleared.body.goals).toMatchObject({ drinkingMinutes: null, careVisits: null });
    expect(cleared.body.goalNotes).toEqual({});
    today = await day();
    expect(today.hydration.targetSeconds).toBe(480);
    expect(today.care.scheduled).toBe(3);
  });

  it('refuses goals out of range, bad sources, and anyone but an admin', async () => {
    await put('hydration', { target: 0, sources: [] }).expect(400);
    await put('nutrition', { target: 25, sources: [] }).expect(400);
    await put('activity', { target: 4, sources: [{ ...source('X'), url: 'not a link' }] }).expect(400);
    await put('activity', { target: 4, sources: [{ ...source('X'), summaryEn: '' }] }).expect(400);
    await put('activity', { target: 4, sources: Array(13).fill(source('X')) }).expect(400);
    await put('sleep', { target: 4, sources: [] }).expect(400);
    await put('activity', { target: 4, sources: [] }, member).expect(403);
    await h.http().get('/me/vitals').expect(401);
    await put('activity', { target: 4, whyEn: 'x'.repeat(2001), sources: [] }).expect(400);
    await h
      .http()
      .patch(`/admin/horses/${horseId}`)
      .set(bearer(admin))
      .send({ goalNotes: { activity: { en: '' } } })
      .expect(400);
    await h
      .http()
      .patch(`/admin/horses/${horseId}`)
      .set(bearer(admin))
      .send({ drinkingGoalMinutes: 0 })
      .expect(400);
  });
});
