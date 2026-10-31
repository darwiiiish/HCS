import { agreement, contextText, FrameContext, VlmVerdict } from './vlm-prompt';

const now = new Date('2026-10-25T10:30:00Z');

function ctx(over: Partial<FrameContext> = {}): FrameContext {
  return {
    camera: {
      name: 'A-1 cam',
      zones: [{ kind: 'water', label: 'Waterer 1', x: 0.1, y: 0.2, w: 0.1, h: 0.1 }],
    },
    stall: { code: 'A-1', label: 'North barn' },
    horse: {
      name: 'Zahra',
      breed: 'Arabian',
      birthYear: 2016,
      heightHands: '15.2',
      coatLabel: 'grey',
      discipline: 'endurance',
    },
    yolo: { posture: 'lying_down', confidence: 0.91, person: false, horse: true, doing: null, at: '2026-10-25T10:29:30Z' },
    events: [
      {
        kind: 'posture',
        startedAt: new Date('2026-10-25T07:00:00Z'),
        endedAt: null,
        data: { posture: 'lying_down' },
        source: 'vision',
      },
    ],
    source: 'live',
    now,
    zone: 'Africa/Cairo',
    ...over,
  };
}

const verdict = (over: Partial<VlmVerdict> = {}): VlmVerdict => ({
  image_quality: 'good',
  horse_visible: true,
  posture: 'lying_sternal',
  activity: 'resting',
  at_zone: 'none',
  zone_label: '',
  person_present: false,
  person_activity: '',
  concern: 'none',
  concern_signs: [],
  evidence: '',
  summary: '',
  confidence: 'high',
  ...over,
});

describe('contextText', () => {
  it('tells the model the horse, local time, areas, YOLO and the day so far', () => {
    const text = contextText(ctx({ note: 'Is she drinking?' }));
    expect(text).toContain('stall A-1 (North barn)');
    expect(text).toContain('Sunday 13:30 (Africa/Cairo)');
    expect(text).toContain('Zahra, Arabian, 10 years old, 15.2 hands, grey coat');
    expect(text).toContain('"Waterer 1": waterer (blue), x 10%–20%, y 20%–30%');
    expect(text).toContain('YOLO pipeline now: lying down (91%), no person; reported 30 s ago.');
    expect(text).toContain('- since 10:00 posture (posture lying_down)');
    expect(text).toContain('The admin adds: Is she drinking?');
  });

  it('warns that an uploaded picture may not match the live status', () => {
    expect(contextText(ctx({ source: 'upload' }))).toContain('may not be from now');
  });

  it('copes with an empty stall and no YOLO report', () => {
    const text = contextText(ctx({ horse: null, yolo: null, events: [], camera: { name: 'c', zones: [] } }));
    expect(text).toContain('No horse is assigned');
    expect(text).toContain('YOLO pipeline now: no report yet.');
    expect(text).toContain('No feeder or waterer areas');
  });
});

describe('agreement', () => {
  const yolo = ctx().yolo;

  it('counts sternal and lateral lying as YOLO lying_down', () => {
    expect(agreement(verdict(), yolo)).toEqual({ posture: true, person: true, doing: true });
    expect(agreement(verdict({ posture: 'lying_lateral' }), yolo).posture).toBe(true);
    expect(agreement(verdict({ posture: 'standing' }), yolo).posture).toBe(false);
  });

  it('does not score an unclear posture', () => {
    expect(agreement(verdict({ posture: 'unclear' }), yolo).posture).toBeNull();
  });

  it('compares eating and drinking with the zones', () => {
    expect(agreement(verdict({ at_zone: 'water' }), yolo).doing).toBe(false);
    expect(agreement(verdict({ at_zone: 'water' }), { ...yolo!, doing: 'drinking' }).doing).toBe(true);
  });

  it('has nothing to compare without a YOLO report', () => {
    expect(agreement(verdict(), null)).toEqual({ posture: null, person: null, doing: null });
  });
});
