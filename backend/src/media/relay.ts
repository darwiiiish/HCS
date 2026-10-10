/**
 * Names shared with the media relay (MediaMTX, infra/mediamtx/mediamtx.yml).
 */

/** Who the API signs in to the relay's control API as, with MEDIA_SECRET. */
export const RELAY_USER = 'relay';

/** What every camera's relay path starts with; the relay's other paths are not ours. */
export const CAMERA_PATH_PREFIX = 'cam-';

/** The relay path a camera's feed is served on. */
export const cameraPath = (cameraId: string) => `${CAMERA_PATH_PREFIX}${cameraId}`;

/** A camera's relay path, capturing the camera id. */
export const CAMERA_PATH =
  /^cam-([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/;
