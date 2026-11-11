import type { CameraSight, SightBox } from './types';

const MAX_STATUS_AGE_MS = 90_000;
/**
 * A frame's boxes are drawn until the next frame, or this long. The pipeline
 * aims at a frame a second, but with many cameras on a busy server it gets to
 * each one only every 2-3 s (measured 2026-11-04: 6 cameras, 2.1-3.3 s).
 */
const MAX_SIGHT_AGE_MS = 6_000;
/** A person seen this recently still counts as in the stall (the model misses some frames). */
const PERSON_HOLD_MS = 6_000;

/** What the overlay shows at one moment of the video, from the pipeline's sights. */
export interface PlaybackSight {
  boxes: SightBox[];
  posture: 'standing' | 'lying_down' | null;
  confidence: number | null;
  person: boolean;
  horse: boolean;
  doing: 'eating' | 'drinking' | null;
}

/**
 * The sights' view of the frame captured at [playbackTime]. The boxes are
 * that frame's. The posture is taken from the sights received so far, which
 * run a little ahead of the video: a posture is settled a few frames after
 * it began, and says since when it holds, so it shows from that frame on.
 */
export function sightForPlayback(
  history: readonly CameraSight[],
  playbackTime: number | null,
): PlaybackSight | null {
  if (playbackTime === null || !Number.isFinite(playbackTime) || !history.length) return null;
  let frame: CameraSight | null = null;
  let person = false;
  for (const sight of history) {
    const at = Date.parse(sight.at);
    if (at > playbackTime) continue;
    if (playbackTime - at <= MAX_SIGHT_AGE_MS) frame = sight; // history is oldest first
    if (sight.person && playbackTime - at <= PERSON_HOLD_MS) person = true;
  }
  if (!frame) return null;
  let posture: PlaybackSight['posture'] = null;
  let confidence: number | null = null;
  for (let i = history.length - 1; i >= 0; i--) {
    const sight = history[i];
    if (!sight.posture || !sight.postureSince) continue;
    if (Date.parse(sight.postureSince) <= playbackTime) {
      posture = sight.posture;
      confidence = sight.confidence;
      break;
    }
  }
  return {
    boxes: frame.boxes,
    posture: frame.horse ? posture : null,
    confidence: frame.horse ? confidence : null,
    person,
    horse: frame.horse,
    doing: frame.doing,
  };
}

/** Pick a status that was already reported when this video frame was captured. */
export function statusForPlayback<T extends { at: string }>(
  history: readonly T[],
  playbackTime: number | null,
): T | null {
  if (playbackTime === null || !Number.isFinite(playbackTime)) return null;
  let matched: T | null = null;
  let latest = -Infinity;
  for (const status of history) {
    const at = Date.parse(status.at);
    if (at <= playbackTime && playbackTime - at <= MAX_STATUS_AGE_MS && at > latest) {
      latest = at;
      matched = status;
    }
  }
  return matched;
}
