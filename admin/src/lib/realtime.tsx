'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { io } from 'socket.io-client';
import { API_URL, tokens } from './api';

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
    });
    socket.on('horse.day.updated', ({ horseId }: { horseId: string }) => {
      refresh('horse', horseId, 'day');
      refresh('horse', horseId, 'events');
      refresh('horse', horseId, 'reports');
    });
    socket.on('report.updated', ({ horseId }: { horseId: string }) =>
      refresh('horse', horseId, 'reports'),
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
