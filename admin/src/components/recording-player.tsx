'use client';

import { useEffect, useState } from 'react';
import { api, API_URL } from '@/lib/api';
import { ErrorText, Loading, Modal } from './ui';

/**
 * The recording the YOLO pipeline made of a person's visit to the stall,
 * played from a short-lived link the API signs.
 */
export function RecordingModal({ file, title, onClose }: { file: string; title: string; onClose: () => void }) {
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<{ url: string }>(`/admin/recordings/${encodeURIComponent(file)}`)
      .then((link) => setUrl(`${API_URL}${link.url}`))
      .catch((err: Error) => setError(err.message));
  }, [file]);

  return (
    <Modal title={title} onClose={onClose} wide>
      {url ? (
        <video src={url} controls autoPlay muted playsInline className="aspect-video w-full rounded-xl bg-black" />
      ) : error ? null : (
        <Loading />
      )}
      <ErrorText error={error} />
    </Modal>
  );
}
