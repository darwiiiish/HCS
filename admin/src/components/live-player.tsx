'use client';

import Hls from 'hls.js';
import { useEffect, useRef, useState } from 'react';
import { api, MEDIA_URL } from '@/lib/api';
import type { StreamTicket } from '@/lib/types';
import { ErrorText, Modal } from './ui';

/**
 * A camera's live feed, through the media relay, for an admin to check it.
 * The relay pulls the camera only while someone watches, so the first
 * picture takes a few seconds.
 */
export function LivePlayerModal({
  cameraId,
  name,
  onClose,
}: {
  cameraId: string;
  name: string;
  onClose: () => void;
}) {
  const video = useRef<HTMLVideoElement>(null);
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
      })
      .catch((err: Error) => setError(err.message));

    return () => {
      cancelled = true;
      hls?.destroy();
    };
  }, [cameraId]);

  return (
    <Modal title={`${name} · live`} onClose={onClose} wide>
      <div className="relative aspect-video overflow-hidden rounded-xl bg-black">
        <video
          ref={video}
          muted
          autoPlay
          playsInline
          onPlaying={() => setPlaying(true)}
          className="h-full w-full object-contain"
        />
        {!playing && !error && (
          <p className="absolute inset-0 flex items-center justify-center text-sm text-muted">
            Connecting to the camera…
          </p>
        )}
      </div>
      <div className="mt-3">
        <ErrorText error={error} />
      </div>
    </Modal>
  );
}
