import { EventKind } from '@prisma/client';
import { EventData, parseEventData } from '../days/event-data';
import { IngestEventDto } from './event.dto';

/** How far ahead of the server's clock a detection may claim to be. */
const CLOCK_SKEW_MS = 5 * 60 * 1000;

export type CheckedEvent =
  | { ok: true; startedAt: Date; endedAt: Date | null; data: EventData }
  | { ok: false; reason: string };

/**
 * Whether [event] can be stored, with its parsed timing and data. Pure, so
 * a detection and an admin's hand-made event are judged the same way.
 * [minConfidence] is INGEST_MIN_CONFIDENCE.
 */
export function checkEvent(
  event: Pick<IngestEventDto, 'kind' | 'startedAt' | 'endedAt' | 'data' | 'confidence'>,
  minConfidence: number,
): CheckedEvent {
  const fail = (reason: string): CheckedEvent => ({ ok: false, reason });
  if (event.confidence !== undefined && event.confidence < minConfidence) {
    return fail('confidence below threshold');
  }
  const startedAt = new Date(event.startedAt);
  const endedAt = event.endedAt ? new Date(event.endedAt) : null;
  if (startedAt.getTime() > Date.now() + CLOCK_SKEW_MS) {
    return fail('startedAt is in the future');
  }
  if (endedAt && endedAt < startedAt) return fail('endedAt is before startedAt');
  if (!endedAt && event.kind !== EventKind.posture) {
    return fail(`${event.kind} needs endedAt`);
  }
  const parsed = parseEventData(event.kind, event.data);
  if ('error' in parsed) return fail(parsed.error);
  return { ok: true, startedAt, endedAt, data: parsed.data };
}
