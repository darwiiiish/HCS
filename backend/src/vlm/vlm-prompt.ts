import { DateTime } from 'luxon';
import type { VisionStatus } from '../cameras/camera.dto';

/**
 * What the VLM check tells the model and what it asks back: a stall
 * camera's frame (feeders and waterers drawn on it by the admin website),
 * plus what the server knows about the stall, read into a fixed verdict.
 * Kept apart from the service so the wording can be tested and tuned
 * without calling the API.
 */

export const POSTURES = [
  'standing',
  'lying_sternal',
  'lying_lateral',
  'rolling',
  'not_visible',
  'unclear',
] as const;

export const ACTIVITIES = [
  'eating',
  'drinking',
  'resting',
  'moving',
  'standing_idle',
  'being_handled',
  'other',
  'unclear',
] as const;

export const CONCERN_SIGNS = [
  'rolling',
  'pawing',
  'looking_at_flank',
  'kicking_at_belly',
  'lying_lateral',
  'stretched_out_stance',
  'sweating',
  'cast_against_wall',
  'restless_posture',
  'lip_curling',
  'injury_visible',
  'other',
] as const;

/** What the model answers about one frame. */
export interface VlmVerdict {
  image_quality: 'good' | 'poor' | 'unusable';
  horse_visible: boolean;
  posture: (typeof POSTURES)[number];
  activity: (typeof ACTIVITIES)[number];
  at_zone: 'feed' | 'water' | 'none' | 'unclear';
  /** The drawn area's label the head is in, or "" for none. */
  zone_label: string;
  person_present: boolean;
  /** What the person is doing, or "" when nobody is there. */
  person_activity: string;
  concern: 'none' | 'watch' | 'urgent';
  concern_signs: (typeof CONCERN_SIGNS)[number][];
  /** What in the picture supports the answer. */
  evidence: string;
  summary: string;
  confidence: 'low' | 'medium' | 'high';
}

const str = { type: 'string' } as const;
const oneOf = (values: readonly string[]) => ({ type: 'string', enum: [...values] });

/** The verdict as a JSON schema, for structured outputs. */
export const VERDICT_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: [
    'image_quality',
    'horse_visible',
    'posture',
    'activity',
    'at_zone',
    'zone_label',
    'person_present',
    'person_activity',
    'concern',
    'concern_signs',
    'evidence',
    'summary',
    'confidence',
  ],
  properties: {
    image_quality: oneOf(['good', 'poor', 'unusable']),
    horse_visible: { type: 'boolean' },
    posture: oneOf(POSTURES),
    activity: oneOf(ACTIVITIES),
    at_zone: oneOf(['feed', 'water', 'none', 'unclear']),
    zone_label: str,
    person_present: { type: 'boolean' },
    person_activity: str,
    concern: oneOf(['none', 'watch', 'urgent']),
    concern_signs: { type: 'array', items: oneOf(CONCERN_SIGNS) },
    evidence: str,
    summary: str,
    confidence: oneOf(['low', 'medium', 'high']),
  },
} as const;

export const SYSTEM_PROMPT = `You review single frames from a fixed camera inside a horse's stall at an equestrian club. The club runs a YOLO model on these cameras to log each horse's posture, eating, drinking, stall visits by people and time out of the stall; you are being tested as a second opinion, so describe what this frame actually shows, not what the logs lead you to expect.

How to read the frame:
- Rectangles drawn on the picture are areas an admin marked: gold/yellow rectangles are feeders (hay net, manger), blue rectangles are waterers. Each carries its label in its top-left corner. They are overlays, not objects in the stall.
- The horse is eating or drinking only when its muzzle or head is inside a feeder or waterer area and lowered into it, not when it merely stands next to one. Name the area's label in zone_label.
- Lying sternal: on its chest with legs folded, head up or resting. Lying lateral: flat on its side with legs out. Rolling: on its back or mid-roll.
- At night the camera may show a grey infrared picture; judge it the same way, but lower your confidence if detail is lost.
- A still frame cannot show movement. Signs such as pawing or repeated rolling can only be suspected from a posture caught mid-action; say so in evidence, and keep concern at "watch" unless the frame itself is alarming (cast against a wall, rolling, lying flat with a person attending, visible injury).
- Colic and distress signs you may see: rolling, looking or biting at the flank, kicking at the belly, lying flat for a long time (use the event history), a stretched-out stance, dark sweat patches, lip curling.
- If the horse is not in view, say so: posture "not_visible", activity "unclear".
- If the picture is too dark, blurred or blocked to judge, set image_quality accordingly and use "unclear" rather than guessing.

The context block gives the horse's profile, the local time, the drawn areas, what the YOLO pipeline currently reports and today's logged events. Use it to interpret the frame (for example, a horse logged lying down for three hours that is still lying flat matters more), but if the frame disagrees with YOLO, trust the frame and say why in evidence.

Write evidence and summary in plain English, one or two sentences each, for a stable manager.`;

export interface FrameContext {
  camera: { name: string; zones: Zone[] };
  stall: { code: string; label: string | null };
  horse: {
    name: string;
    breed: string;
    birthYear: number;
    heightHands: string;
    coatLabel: string;
    discipline: string;
  } | null;
  yolo: VisionStatus | null;
  events: ContextEvent[];
  /** "live": just grabbed from the feed; "upload": a picture the admin chose. */
  source: 'live' | 'upload';
  note?: string;
  now: Date;
  zone: string;
}

export interface Zone {
  kind: 'feed' | 'water';
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface ContextEvent {
  kind: string;
  startedAt: Date;
  endedAt: Date | null;
  data: unknown;
  source: string;
}

const pct = (v: number) => `${Math.round(v * 100)}%`;

/** The text that goes with the frame: everything the server knows about it. */
export function contextText(ctx: FrameContext): string {
  const local = (d: Date) => DateTime.fromJSDate(d).setZone(ctx.zone).toFormat('HH:mm');
  const lines: string[] = [];

  lines.push(
    `Camera "${ctx.camera.name}" in stall ${ctx.stall.code}${ctx.stall.label ? ` (${ctx.stall.label})` : ''}.`,
  );
  lines.push(
    `Local time: ${DateTime.fromJSDate(ctx.now).setZone(ctx.zone).toFormat('cccc HH:mm')} (${ctx.zone}).`,
  );
  lines.push(
    ctx.source === 'live'
      ? 'The frame was taken from the live feed just now.'
      : 'The frame is a picture the admin uploaded; it may not be from now, so the YOLO status and events below may not match it.',
  );

  lines.push('');
  if (ctx.horse) {
    const h = ctx.horse;
    const age = DateTime.fromJSDate(ctx.now).year - h.birthYear;
    lines.push(
      `Horse: ${h.name}, ${h.breed}, ${age} years old, ${h.heightHands} hands, ${h.coatLabel} coat, ${h.discipline}.`,
    );
  } else {
    lines.push('No horse is assigned to this stall.');
  }

  lines.push('');
  if (ctx.camera.zones.length) {
    lines.push('Drawn areas (position from the top-left of the frame):');
    for (const z of ctx.camera.zones) {
      lines.push(
        `- "${z.label}": ${z.kind === 'water' ? 'waterer (blue)' : 'feeder (gold)'}, x ${pct(z.x)}–${pct(z.x + z.w)}, y ${pct(z.y)}–${pct(z.y + z.h)}`,
      );
    }
  } else {
    lines.push('No feeder or waterer areas are drawn for this camera.');
  }

  lines.push('');
  lines.push(`YOLO pipeline now: ${yoloText(ctx.yolo, ctx.now)}`);

  lines.push('');
  if (ctx.events.length) {
    lines.push("Today's logged events (oldest first):");
    for (const e of ctx.events) {
      const span = e.endedAt
        ? `${local(e.startedAt)}–${local(e.endedAt)}`
        : `since ${local(e.startedAt)}`;
      const detail = eventDetail(e);
      lines.push(`- ${span} ${e.kind}${detail ? ` (${detail})` : ''}${e.source === 'admin' ? ' [entered by admin]' : ''}`);
    }
  } else {
    lines.push('No events logged today.');
  }

  if (ctx.note?.trim()) {
    lines.push('');
    lines.push(`The admin adds: ${ctx.note.trim()}`);
  }
  return lines.join('\n');
}

function yoloText(s: VisionStatus | null, now: Date): string {
  if (!s) return 'no report yet.';
  const age = Math.round((now.getTime() - new Date(s.at).getTime()) / 1000);
  const parts: string[] = [];
  if (s.horse === false) parts.push('horse out of the stall');
  else if (s.posture)
    parts.push(
      `${s.posture === 'lying_down' ? 'lying down' : 'standing'}${s.confidence != null ? ` (${pct(s.confidence)})` : ''}`,
    );
  else parts.push('no horse seen');
  if (s.doing) parts.push(s.doing);
  parts.push(s.person ? 'person in stall' : 'no person');
  return `${parts.join(', ')}; reported ${age < 120 ? `${age} s` : `${Math.round(age / 60)} min`} ago.`;
}

function eventDetail(e: ContextEvent): string {
  const d = (e.data ?? {}) as Record<string, unknown>;
  const bits: string[] = [];
  for (const key of ['posture', 'name', 'liters', 'kilograms', 'label', 'note']) {
    if (d[key] !== undefined && d[key] !== null && d[key] !== '') bits.push(`${key} ${d[key]}`);
  }
  return bits.join(', ');
}

/** Whether the model and YOLO agree, where both say something comparable. */
export function agreement(verdict: VlmVerdict, yolo: VisionStatus | null) {
  if (!yolo) return { posture: null, person: null, doing: null };
  const vlmPosture =
    verdict.posture === 'standing'
      ? 'standing'
      : verdict.posture === 'lying_sternal' || verdict.posture === 'lying_lateral'
        ? 'lying_down'
        : verdict.posture === 'not_visible'
          ? 'away'
          : null;
  const yoloPosture = yolo.horse === false ? 'away' : yolo.posture ?? 'away';
  const vlmDoing =
    verdict.at_zone === 'feed' || verdict.activity === 'eating'
      ? 'eating'
      : verdict.at_zone === 'water' || verdict.activity === 'drinking'
        ? 'drinking'
        : null;
  return {
    posture: vlmPosture === null ? null : vlmPosture === yoloPosture,
    person: verdict.person_present === yolo.person,
    doing: yolo.doing === undefined ? null : vlmDoing === (yolo.doing ?? null),
  };
}
