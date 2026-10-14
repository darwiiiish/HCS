import { EventKind } from '@prisma/client';
import { checkEvent } from './event-check';

const at = (offsetMs: number) => new Date(Date.now() + offsetMs).toISOString();

describe('checkEvent', () => {
  it('accepts a drink and keeps only the fields it understands', () => {
    const checked = checkEvent(
      {
        kind: EventKind.drink,
        startedAt: at(-120_000),
        endedAt: at(-60_000),
        data: { litres: 4, extra: 'dropped' },
        confidence: 0.9,
      },
      0.5,
    );
    expect(checked).toMatchObject({ ok: true, data: { litres: 4 } });
  });

  it('keeps a clip on any kind of event, if it is a plain file name', () => {
    const drink = { kind: EventKind.drink, startedAt: at(-120_000), endedAt: at(-60_000) };
    expect(checkEvent({ ...drink, data: { litres: 4, clip: 'cam-1-w1.mp4' } }, 0.5)).toMatchObject({
      ok: true,
      data: { litres: 4, clip: 'cam-1-w1.mp4' },
    });
    const sneaky = checkEvent({ ...drink, data: { litres: 4, clip: '../.env' } }, 0.5);
    expect(sneaky).toMatchObject({ ok: true, data: { litres: 4 } });
    expect('clip' in (sneaky as { data: object }).data).toBe(false);
    const posture = checkEvent(
      { kind: EventKind.posture, startedAt: at(-60_000), data: { posture: 'rolling', clip: 'p.mp4' } },
      0.5,
    );
    expect(posture).toMatchObject({ ok: true, data: { posture: 'rolling', clip: 'p.mp4' } });
  });

  it('refuses what the pipeline was unsure of, or what has not happened yet', () => {
    const drink = { kind: EventKind.drink, data: { litres: 4 } };
    expect(
      checkEvent({ ...drink, startedAt: at(-60_000), endedAt: at(0), confidence: 0.4 }, 0.5),
    ).toEqual({ ok: false, reason: 'confidence below threshold' });
    expect(
      checkEvent({ ...drink, startedAt: at(10 * 60_000), endedAt: at(11 * 60_000) }, 0.5),
    ).toEqual({ ok: false, reason: 'startedAt is in the future' });
    expect(
      checkEvent({ ...drink, startedAt: at(-60_000), endedAt: at(-120_000) }, 0.5),
    ).toEqual({ ok: false, reason: 'endedAt is before startedAt' });
  });

  it('lets only a posture be open-ended', () => {
    expect(
      checkEvent({ kind: EventKind.posture, startedAt: at(-60_000), data: { posture: 'standing' } }, 0.5),
    ).toMatchObject({ ok: true, endedAt: null });
    expect(
      checkEvent({ kind: EventKind.feed, startedAt: at(-60_000), data: { kilograms: 2 } }, 0.5),
    ).toEqual({ ok: false, reason: 'feed needs endedAt' });
  });
});
