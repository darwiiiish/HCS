'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from './api';
import type {
  DailyReport,
  Horse,
  HorseDay,
  HorseEvent,
  Stall,
  User,
  VisionSource,
} from './types';

// Reads. Keys start with the entity the API names in `admin.changed`, so
// RealtimeSync can refetch them (lib/realtime.tsx).

export const useUsers = (search = '') =>
  useQuery({
    queryKey: ['users', { search }],
    queryFn: () => api<User[]>(`/admin/users${search ? `?search=${encodeURIComponent(search)}` : ''}`),
  });

export const useUser = (id: string) =>
  useQuery({ queryKey: ['users', id], queryFn: () => api<User>(`/admin/users/${id}`) });

export const useHorses = (filter: { ownerId?: string } = {}) =>
  useQuery({
    queryKey: ['horses', filter],
    queryFn: () =>
      api<Horse[]>(`/admin/horses${filter.ownerId ? `?ownerId=${filter.ownerId}` : ''}`),
  });

export const useHorse = (id: string) =>
  useQuery({ queryKey: ['horses', id], queryFn: () => api<Horse>(`/admin/horses/${id}`) });

export const useHorseDay = (id: string, date?: string) =>
  useQuery({
    queryKey: ['horse', id, 'day', date ?? 'today'],
    queryFn: () => api<HorseDay>(`/admin/horses/${id}/day${date ? `?date=${date}` : ''}`),
  });

export const useHorseEvents = (id: string, date?: string) =>
  useQuery({
    queryKey: ['horse', id, 'events', date ?? 'today'],
    queryFn: () =>
      api<HorseEvent[]>(`/admin/horses/${id}/events${date ? `?date=${date}` : ''}`),
  });

export const useHorseReports = (id: string) =>
  useQuery({
    queryKey: ['horse', id, 'reports'],
    queryFn: () => api<DailyReport[]>(`/admin/horses/${id}/reports`),
  });

export const useStalls = () =>
  useQuery({ queryKey: ['stalls'], queryFn: () => api<Stall[]>('/admin/stalls') });

export const useVisionSources = () =>
  useQuery({
    queryKey: ['vision-sources'],
    queryFn: () => api<VisionSource[]>('/admin/vision-sources'),
  });

/**
 * A write to the API that refetches [invalidates] when it succeeds. The
 * socket would refetch them too; doing it here makes this tab current
 * without waiting for the round trip.
 */
export function useApiMutation<TBody = unknown, TResult = unknown>(
  request: (body: TBody) => { path: string; method: string; body?: unknown },
  invalidates: string[][],
) {
  const queries = useQueryClient();
  return useMutation({
    mutationFn: (body: TBody) => {
      const { path, method, body: payload } = request(body);
      return api<TResult>(path, { method, body: payload });
    },
    onSuccess: () =>
      Promise.all(invalidates.map((queryKey) => queries.invalidateQueries({ queryKey }))),
  });
}
