'use client';

import Hls from 'hls.js';
import { ReactNode, RefObject, useEffect, useRef, useState } from 'react';
import { api, MEDIA_URL } from '@/lib/api';
import type { StreamTicket } from '@/lib/types';
import { ErrorText, Modal } from './ui';

/**
 * A camera's live feed, through the media relay, with [children] drawn over
 * it (filling the picture). The relay pulls the camera only while someone
 * watches, so the first picture takes a few seconds.
 */
export function LiveVideo({
  cameraId,
  children,
  renderOverlay,
  videoRef,
}: {
  cameraId: string;
  children?: ReactNode;
  /** Draws an overlay using the HLS timestamp of the frame being displayed. */
  renderOverlay?: (playbackTime: number | null) => ReactNode;
  /** The <video>, for a caller that grabs frames from it. */
  videoRef?: RefObject<HTMLVideoElement | null>;
}) {
  const own = useRef<HTMLVideoElement>(null);
  const video = videoRef ?? own;
  const relay = useRef<Hls | null>(null);
  const [playbackTime, setPlaybackTime] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    let hls: Hls | null = null;
    let cancelled = false;

    api<StreamTicket>(`/admin/cameras/${cameraId}/stream`)
      .then((ticket) => {
        if (cancelled || !video.current) return;
        if (!Hls.isSupported()) {
          setError('This browser cannot play the live feed.');
          return;
        }
        hls = new Hls({
          // The ticket goes with every request: the playlist and each segment.
          xhrSetup: (xhr) => xhr.setRequestHeader('Authorization', `Bearer ${ticket.token}`),
          manifestLoadingMaxRetry: 6,
          manifestLoadingRetryDelay: 1500,
        });
        hls.on(Hls.Events.ERROR, (_, data) => {
          if (data.fatal) {
            setError(
              data.response?.code === 401
                ? 'The relay refused the ticket.'
                : 'The camera did not answer. Check its RTSP address and that the relay can reach it.',
            );
          }
        });
        hls.loadSource(`${MEDIA_URL}${ticket.path}`);
        hls.attachMedia(video.current);
        relay.current = hls;
      })
      .catch((err: Error) => setError(err.message));

    return () => {
      cancelled = true;
      hls?.destroy();
      relay.current = null;
    };
  }, [cameraId]);

  return (
    <>
      <div className="relative aspect-video overflow-hidden rounded-[10px] bg-black">
        <video
          ref={video}
          muted
          autoPlay
          playsInline
          onPlaying={() => setPlaying(true)}
          onTimeUpdate={renderOverlay ? () => {
            setPlaybackTime(relay.current?.playingDate?.getTime() ?? null);
          } : undefined}
          className="h-full w-full object-fill"
        />
        {!playing && !error && (
          <p className="absolute inset-0 flex items-center justify-center gap-2 font-mono text-xs text-outline">
            <span className="size-3 animate-spin rounded-full border-2 border-white/15 border-t-gold" />
            Connecting to the camera…
          </p>
        )}
        {children}
        {renderOverlay?.(error ? null : playbackTime)}
      </div>
      {error && (
        <div className="mt-3">
          <ErrorText error={error} />
        </div>
      )}
    </>
  );
}

/** A camera's live feed in a window, for an admin to check it. */
export function LivePlayerModal({
  cameraId,
  name,
  onClose,
}: {
  cameraId: string;
  name: string;
  onClose: () => void;
}) {
  return (
    <Modal title={`${name} · live`} onClose={onClose} wide>
      <LiveVideo cameraId={cameraId} />
    </Modal>
  );
}
