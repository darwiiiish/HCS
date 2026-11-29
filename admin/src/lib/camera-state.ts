import type { Camera, Stall, VisionStatus } from './types';

/** A YOLO pipeline not heard from in this long is shown as offline. */
export const QUIET_AFTER_MS = 5 * 60 * 1000;

export type AiState =
  | { kind: 'watching'; camera: Camera; status: VisionStatus }
  | { kind: 'offline'; camera: Camera }
  | { kind: 'no-key'; camera: Camera }
  | { kind: 'no-camera' };

/** The camera's vision status, if its pipeline has reported recently. */
export function liveStatus(camera: Camera | undefined): VisionStatus | null {
  if (!camera?.visionStatus || !camera.lastSeenAt) return null;
  if (Date.now() - new Date(camera.lastSeenAt).getTime() > QUIET_AFTER_MS) return null;
  return camera.visionStatus;
}

/** Whether the AI is watching a stall, through which camera, and what it sees. */
export function aiState(stall: Pick<Stall, 'cameras'>): AiState {
  const streaming = stall.cameras.filter((c) => c.streamUrl);
  // The keyed camera is the one whose pipeline reports.
  const keyed = stall.cameras.find((c) => c.keyPrefix);
  if (keyed) {
    const status = liveStatus(keyed);
    return status ? { kind: 'watching', camera: keyed, status } : { kind: 'offline', camera: keyed };
  }
  if (streaming[0]) return { kind: 'no-key', camera: streaming[0] };
  return { kind: 'no-camera' };
}

/** What the AI sees the horse doing, in a few words. */
export function seenLabel(status: VisionStatus): string {
  if (status.horse === false) return 'Out of the stall';
  if (status.doing === 'eating') return 'Eating';
  if (status.doing === 'drinking') return 'Drinking';
  if (status.posture === 'lying_down') return 'Lying down';
  if (status.posture === 'standing') return 'Standing';
  return 'In view';
}
