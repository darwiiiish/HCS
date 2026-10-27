'use client';

import Link from 'next/link';
import { useDeferredValue, useState } from 'react';
import {
  Badge,
  cx,
  dateTime,
  Empty,
  ErrorText,
  Input,
  Loading,
  PageHeader,
  Select,
} from '@/components/ui';
import { useConversations } from '@/lib/queries';
import { ConversationSource, ConversationStatus, SOURCE_LABELS } from '@/lib/types';

export default function InboxPage() {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<ConversationStatus | ''>('open');
  const [source, setSource] = useState<ConversationSource | ''>('');
  const deferred = useDeferredValue(search.trim());
  const conversations = useConversations({
    search: deferred || undefined,
    status: status || undefined,
    source: source || undefined,
  });

  return (
    <>
      <PageHeader
        title="Inbox"
        subtitle="Everyone who contacted the club: the website's form, email to the club's address, and members' support chats from the app. Chats are answered in the app; everything else by email."
      />
      <div className="mb-4 flex flex-wrap gap-2">
        <Input
          placeholder="Search names, emails, subjects and messages"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="max-w-sm"
        />
        <Select
          value={status}
          onChange={(e) => setStatus(e.target.value as ConversationStatus | '')}
          className="sm:w-48"
          aria-label="Status"
        >
          <option value="open">Open</option>
          <option value="closed">Closed</option>
          <option value="">Open and closed</option>
        </Select>
        <Select
          value={source}
          onChange={(e) => setSource(e.target.value as ConversationSource | '')}
          className="sm:w-48"
          aria-label="Came from"
        >
          <option value="">From anywhere</option>
          <option value="form">Website form</option>
          <option value="app">App support chat</option>
          <option value="email">Email</option>
        </Select>
      </div>
      <ErrorText error={conversations.error} />
      {conversations.isPending ? (
        <Loading />
      ) : conversations.data?.length === 0 ? (
        <Empty>
          {deferred || source ? 'Nothing matches that.' : status === 'closed' ? 'No closed conversations.' : 'Nothing waiting.'}
        </Empty>
      ) : (
        <ul className="divide-y divide-surface-high overflow-hidden rounded-2xl border border-surface-high">
          {conversations.data?.map((c) => (
            <li key={c.id}>
              <Link
                href={`/inbox/${c.id}`}
                className={cx(
                  'flex flex-col gap-1 px-4 py-3 hover:bg-surface-low sm:flex-row sm:items-start sm:gap-4',
                  c.unread && 'bg-gold/5',
                )}
              >
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <div className="flex flex-wrap items-center gap-2">
                    {c.unread && <span aria-label="Unread" className="h-2 w-2 rounded-full bg-gold" />}
                    <span className={cx('truncate', c.unread ? 'font-bold' : 'font-semibold')}>
                      {c.contactName || c.contactEmail}
                    </span>
                    {c.contactName && <span className="truncate text-xs text-muted">{c.contactEmail}</span>}
                    <Badge tone={c.source === 'email' ? 'neutral' : 'gold'}>{SOURCE_LABELS[c.source]}</Badge>
                    {c.member && <Badge tone="ok">Member</Badge>}
                    {c.status === 'closed' && <Badge>Closed</Badge>}
                  </div>
                  <p className={cx('truncate text-sm', c.unread ? 'text-on-surface' : 'text-muted')}>
                    <span className="font-semibold">{c.subject}</span>
                    {c.preview && <span className="text-muted"> — {c.preview}</span>}
                  </p>
                </div>
                <time className="shrink-0 text-xs text-outline" dateTime={c.lastMessageAt}>
                  {dateTime(c.lastMessageAt)}
                </time>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
