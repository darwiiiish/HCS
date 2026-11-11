'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from './api';
import type {
  Conversation,
  ConversationSource,
  ConversationStatus,
  ConversationSummary,
  DailyReport,
  Horse,
  HorseDay,
  HorseEvent,
  Stall,
  User,
  VitalSetting,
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

export interface InboxFilter {
  status?: ConversationStatus;
  source?: ConversationSource;
  search?: string;
}

export const useConversations = (filter: InboxFilter = {}) =>
  useQuery({
    queryKey: ['conversations', filter],
    queryFn: () => {
      const params = new URLSearchParams(
        Object.entries(filter).filter((entry): entry is [string, string] => !!entry[1]),
      ).toString();
      return api<ConversationSummary[]>(`/admin/conversations${params ? `?${params}` : ''}`);
    },
  });

/** Reading a conversation marks it read, so the Inbox badge drops. */
export const useConversation = (id: string) =>
  useQuery({
    queryKey: ['conversations', id],
    queryFn: () => api<Conversation>(`/admin/conversations/${id}`),
  });

export const useUnreadCount = () =>
  useQuery({
    queryKey: ['conversations', 'unread-count'],
    queryFn: () => api<{ count: number }>('/admin/conversations/unread-count'),
  });

/** The four vitals' goals for the stable, and their sources. */
export const useVitals = () =>
  useQuery({ queryKey: ['vitals'], queryFn: () => api<VitalSetting[]>('/admin/vitals') });

export const useStalls = (refetchInterval?: number) =>
  useQuery({ queryKey: ['stalls'], queryFn: () => api<Stall[]>('/admin/stalls'), refetchInterval });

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
