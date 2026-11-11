'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { API_URL, tokens } from './api';
import type { CameraSight } from './types';

/** `conversation.typing` from the socket: a CustomEvent per ping, detail the id. */
const typing = new EventTarget();

/** `camera.sight` from the socket: a CustomEvent named after the camera, detail the sight. */
const sights = new EventTarget();

/** How long a camera's sights are kept: more than the live video lags behind. */
const SIGHTS_KEPT_MS = 60_000;

/**
 * The last minute of what camera [cameraId]'s pipeline saw, frame by frame,
 * oldest first, for drawing over its live video at the frame being shown.
 */
export function useCameraSights(cameraId: string): CameraSight[] {
  const [history, setHistory] = useState<CameraSight[]>([]);

  useEffect(() => {
    setHistory([]);
    const onSight = (event: Event) => {
      const sight = (event as CustomEvent<CameraSight>).detail;
      const cutoff = Date.parse(sight.at) - SIGHTS_KEPT_MS;
      setHistory((previous) => [
        ...previous.filter((s) => Date.parse(s.at) >= cutoff && s.at < sight.at),
        sight,
      ]);
    };
    sights.addEventListener(cameraId, onSight);
    return () => sights.removeEventListener(cameraId, onSight);
  }, [cameraId]);

  return history;
}

/** How long a member counts as typing after their last ping (sent every 3 s). */
const TYPING_SHOWS_MS = 6_000;

/**
 * Whether the member is writing in conversation [id] right now. It clears
 * a few seconds after they stop, or as soon as [lastMessageAt] moves (their
 * message arrived).
 */
export function useMemberTyping(id: string, lastMessageAt: string | undefined): boolean {
  const [until, setUntil] = useState(0);

  useEffect(() => {
    const onTyping = (event: Event) => {
      if ((event as CustomEvent<string>).detail === id) setUntil(Date.now() + TYPING_SHOWS_MS);
    };
    typing.addEventListener('typing', onTyping);
    return () => typing.removeEventListener('typing', onTyping);
  }, [id]);

  useEffect(() => setUntil(0), [lastMessageAt]);

  useEffect(() => {
    if (!until) return;
    const timer = setTimeout(() => setUntil(0), until - Date.now());
    return () => clearTimeout(timer);
  }, [until]);

  return until > 0;
}

/**
 * Keeps every open admin page current: the API tells admins over Socket.IO
 * what changed (backend/src/realtime/realtime.events.ts), and the matching
 * queries are refetched. Mounted once, while signed in.
 */
export function RealtimeSync() {
  const queries = useQueryClient();

  useEffect(() => {
    const socket = io(API_URL, {
      transports: ['websocket'],
      // Read on every (re)connect, so a refreshed token is used.
      auth: (send) => send({ token: tokens.accessToken }),
    });
    const refresh = (...key: unknown[]) => queries.invalidateQueries({ queryKey: key });

    socket.on('admin.changed', ({ entity }: { entity: string }) => {
      // Cameras are listed under their stalls.
      refresh(entity === 'cameras' ? 'stalls' : entity);
      // A user's horse count and a stall's horse come along with horses.
      if (entity === 'horses') {
        refresh('users');
        refresh('stalls');
      }
      // Every horse's day is measured against the stable's goals.
      if (entity === 'vitals') refresh('horse');
    });
    socket.on('horse.day.updated', ({ horseId }: { horseId: string }) => {
      refresh('horse', horseId, 'day');
      refresh('horse', horseId, 'events');
      refresh('horse', horseId, 'reports');
    });
    socket.on('report.updated', ({ horseId }: { horseId: string }) =>
      refresh('horse', horseId, 'reports'),
    );
    socket.on('camera.sight', (sight: CameraSight) =>
      sights.dispatchEvent(new CustomEvent(sight.cameraId, { detail: sight })),
    );
    socket.on('conversation.typing', ({ conversationId }: { conversationId: string }) =>
      typing.dispatchEvent(new CustomEvent('typing', { detail: conversationId })),
    );
    // The server drops a socket whose token has expired; refresh and rejoin.
    socket.on('disconnect', async (reason) => {
      if (reason === 'io server disconnect' && (await tokens.refresh())) socket.connect();
    });
    socket.on('connect', () => queries.invalidateQueries());

    return () => {
      socket.close();
    };
  }, [queries]);

  return null;
}
